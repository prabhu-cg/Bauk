import JSZip from 'jszip'
import { migrateComponent } from '@/schema/migrate'
import { SCHEMA_VERSION, type Component } from '@/schema/component'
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
  const comps = await db.listComponents()
  const atts = await db.listAllAttachments()
  const zip = new JSZip()
  zip.file('manifest.json', JSON.stringify({
    format: MANIFEST, backupVersion: 1, schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(), components: comps.length, attachments: atts.length,
  }, null, 2))
  for (const c of comps) zip.file(`components/${c.id}.json`, JSON.stringify(c, null, 2))
  for (const a of atts) zip.file(`attachments/${a.componentId}__${a.id}.${extOf(a.mimeType)}`, await toBuffer(a.blob))
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export interface RestoreSummary { components: number; attachments: number; skipped: string[] }

export async function restoreBackup(file: Blob, mode: 'merge' | 'replace'): Promise<RestoreSummary> {
  let zip: JSZip
  try { zip = await JSZip.loadAsync(file) } catch { throw new Error('This file is not a valid Bauk backup (could not read ZIP).') }
  const manifestFile = zip.file('manifest.json')
  if (!manifestFile) throw new Error('This ZIP has no manifest.json — it does not look like a Bauk backup.')
  const manifest = JSON.parse(await manifestFile.async('string'))
  if (manifest.format !== MANIFEST) throw new Error('This ZIP is not a Bauk backup.')

  const comps: Component[] = []
  const skipped: string[] = []
  for (const f of zip.file(/^components\/.+\.json$/)) {
    try { comps.push(migrateComponent(JSON.parse(await f.async('string')))) }
    catch (e) { skipped.push(`${f.name}: ${(e as Error).message}`) }
  }
  const attRecords: db.AttachmentRecord[] = []
  for (const f of zip.file(/^attachments\/.+/)) {
    const m = /^attachments\/(.+?)__(.+)\.(png|jpg|webp)$/.exec(f.name)
    if (!m) { skipped.push(`${f.name}: unrecognised attachment name`); continue }
    const mimeType = m[3] === 'png' ? 'image/png' : m[3] === 'webp' ? 'image/webp' : 'image/jpeg'
    attRecords.push({ id: m[2], componentId: m[1], mimeType, blob: new Blob([await f.async('arraybuffer')], { type: mimeType }) })
  }

  if (mode === 'replace') await db.clearAll()
  await db.ensureDefaultProject()
  for (const c of comps) await db.putComponent(c)
  const ids = new Set(comps.map((c) => c.id))
  let a = 0
  for (const r of attRecords) {
    if (!ids.has(r.componentId)) { skipped.push(`attachment ${r.id}: component ${r.componentId} not in backup`); continue }
    await db.putAttachment(r); a++
  }
  return { components: comps.length, attachments: a, skipped }
}

/** A documentation package: one folder per component in the chosen formats. */
export async function createPackage(comps: Component[], formats: ExportFormat[], prefs: ExportPrefs): Promise<Blob> {
  const zip = new JSZip()
  for (const c of comps) for (const f of formats) zip.file(`${c.id}/${c.id}.${FORMAT_META[f].ext}`, exportAs(c, f, prefs))
  for (const c of comps) {
    const atts = await db.listAttachments(c.id)
    for (const a of atts) zip.file(`${c.id}/screenshots/${a.id}.${extOf(a.mimeType)}`, await toBuffer(a.blob))
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
