import JSZip from 'jszip'
import type { BuiltPackage } from './types'

/** ZIP with every file under one root folder. File dates are fixed so the same input yields the same bytes. */
export async function createPackageZip(pkg: BuiltPackage, date = new Date(0)): Promise<Blob> {
  const zip = new JSZip()
  for (const f of pkg.files) zip.file(`${pkg.rootFolder}/${f.path}`, f.content, { date, createFolders: false })
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export function packageFileName(projectId: string, profile: string, now = new Date()) {
  return `bauk-design-system-${projectId}-${profile}-${now.toISOString().slice(0, 10)}.zip`
}
