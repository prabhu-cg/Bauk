import JSZip from 'jszip'
import { migrateComponent } from '@/schema/migrate'
import { SCHEMA_VERSION, type Component } from '@/schema/component'
import { migrateProject, newProject, type Project } from '@/schema/project'
import { exportAs, FORMAT_META, type ExportFormat } from './export'
import type { ExportPrefs } from '@/storage/prefs'
import * as db from '@/storage/db'

/**
 * Backup = a plain ZIP: manifest.json, components/<id>.json (canonical schema),
 * attachments/<id>.<ext> (original image bytes). Open standards only — you can
 * unzip and read everything without Bauk.
 */
const MANIFEST = 'bauk-backup'
async function toBuffer(b: Blob): Promise<ArrayBuffer> {
  if (typeof b.arrayBuffer === 'function') return b.arrayBuffer()
  return new Response(b as BodyInit).arrayBuffer()
}
const extOf = (mime: string) => (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg')

export async function createBackup(): Promise<Blob> {
  await db.ensureDefaultProject()
  const projects = await db.listProjects(true)
  const zip = new JSZip()
  let nComps = 0, nAtts = 0
  for (const p of projects) {
    const base = `projects/${p.id}`
    zip.file(`${base}/project.json`, JSON.stringify(p, null, 2))
    const comps = await db.listComponents(p.id)
    for (const c of comps) { zip.file(`${base}/components/${c.id}.json`, JSON.stringify(c, null, 2)); nComps++ }
    for (const a of await db.listAllAttachments(p.id)) { zip.file(`${base}/attachments/${a.componentId}__${a.id}.${extOf(a.mimeType)}`, await toBuffer(a.blob)); nAtts++ }
  }
  zip.file('manifest.json', JSON.stringify({
    format: MANIFEST, backupVersion: 2, schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(), projects: projects.length, components: nComps, attachments: nAtts,
  }, null, 2))
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export interface RestoreSummary { components: number; attachments: number; projects: number; skipped: string[] }

const ATT = /^(?:projects\/([^/]+)\/)?attachments\/(.+?)__(.+)\.(png|jpg|webp)$/
const COMP = /^(?:projects\/([^/]+)\/)?components\/(.+)\.json$/

/** Reads both layouts: v1 (components/… for the single default project) and v2 (projects/<id>/…). */
export async function restoreBackup(file: Blob, mode: 'merge' | 'replace'): Promise<RestoreSummary> {
  let zip: JSZip
  try { zip = await JSZip.loadAsync(file) } catch { throw new Error('This file is not a valid Bauk backup (could not read ZIP).') }
  const manifestFile = zip.file('manifest.json')
  if (!manifestFile) throw new Error('This ZIP has no manifest.json — it does not look like a Bauk backup.')
  const manifest = JSON.parse(await manifestFile.async('string'))
  if (manifest.format !== MANIFEST) throw new Error('This ZIP is not a Bauk backup.')

  const skipped: string[] = []
  const projects = new Map<string, Project>()
  for (const f of zip.file(/^projects\/[^/]+\/project\.json$/)) {
    try { const p = migrateProject(JSON.parse(await f.async('string'))); projects.set(p.id, p) }
    catch (e) { skipped.push(`${f.name}: ${(e as Error).message}`) }
  }
  const comps: Array<{ projectId: string; c: Component }> = []
  for (const f of zip.file(/components\/.+\.json$/)) {
    const m = COMP.exec(f.name); if (!m) continue
    try { comps.push({ projectId: m[1] ?? db.DEFAULT_PROJECT_ID, c: migrateComponent(JSON.parse(await f.async('string'))) }) }
    catch (e) { skipped.push(`${f.name}: ${(e as Error).message}`) }
  }
  const attRecords: db.AttachmentRecord[] = []
  for (const f of zip.file(/attachments\/.+/)) {
    const m = ATT.exec(f.name)
    if (!m) { skipped.push(`${f.name}: unrecognised attachment name`); continue }
    const mimeType = m[4] === 'png' ? 'image/png' : m[4] === 'webp' ? 'image/webp' : 'image/jpeg'
    attRecords.push({ id: m[3], componentId: m[2], projectId: m[1] ?? db.DEFAULT_PROJECT_ID, mimeType, blob: new Blob([await f.async('arraybuffer')], { type: mimeType }) })
  }

  if (mode === 'replace') await db.clearAll()
  await db.ensureDefaultProject()
  for (const p of projects.values()) await db.putProject(p)
  for (const pid of new Set(comps.map((x) => x.projectId))) if (!projects.has(pid) && !(await db.getProject(pid))) await db.putProject(newProject({ id: pid, name: pid === db.DEFAULT_PROJECT_ID ? 'My components' : pid }))
  for (const { projectId, c } of comps) await db.putComponent(c, projectId)
  const have = new Set(comps.map((x) => `${x.projectId}::${x.c.id}`))
  let a = 0
  for (const r of attRecords) {
    if (!have.has(`${r.projectId}::${r.componentId}`)) { skipped.push(`attachment ${r.id}: component ${r.componentId} not in backup`); continue }
    await db.putAttachment(r); a++
  }
  return { components: comps.length, attachments: a, projects: projects.size || (comps.length ? 1 : 0), skipped }
}

/** A documentation package: one folder per component in the chosen formats. */
export async function createPackage(comps: Component[], formats: ExportFormat[], prefs: ExportPrefs, projectId = db.DEFAULT_PROJECT_ID): Promise<Blob> {
  const zip = new JSZip()
  for (const c of comps) for (const f of formats) zip.file(`${c.id}/${c.id}.${FORMAT_META[f].ext}`, exportAs(c, f, prefs))
  for (const c of comps) {
    const atts = await db.listAttachments(c.id, projectId)
    for (const a of atts) zip.file(`${c.id}/screenshots/${a.id}.${extOf(a.mimeType)}`, await toBuffer(a.blob))
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
