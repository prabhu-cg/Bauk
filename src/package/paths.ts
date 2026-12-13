/** Path helpers for package files. Everything is relative to the package root, with forward slashes. */

export const ROOT_FOLDER = 'bauk-design-system'

/** A safe file stem from an arbitrary component ID. */
export function fileSlug(id: string): string {
  const s = id.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '')
  return s || 'component'
}

export const dirname = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')

/** Resolve `href` against the directory of `fromPath`. Returns null if it escapes the package root. */
export function resolveLink(fromPath: string, href: string): string | null {
  const parts = href.startsWith('/') ? [] : dirname(fromPath).split('/').filter(Boolean)
  for (const seg of href.split('/')) {
    if (seg === '' || seg === '.') continue
    if (seg === '..') { if (!parts.length) return null; parts.pop() } else parts.push(seg)
  }
  return parts.join('/')
}

/** Relative link from one package file to another. */
export function relLink(fromPath: string, toPath: string): string {
  const from = dirname(fromPath).split('/').filter(Boolean)
  const to = toPath.split('/')
  let i = 0
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++
  return [...Array(from.length - i).fill('..'), ...to.slice(i)].join('/')
}

const BAD = /[\u0000-\u001f\\:*?"<>|]/
/** Reasons a package path is unsafe or unusable, if any. */
export function pathProblem(p: string): string | null {
  if (!p) return 'is empty'
  if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return 'is absolute'
  if (BAD.test(p)) return 'contains characters that are not portable across systems'
  const segs = p.split('/')
  if (segs.some((s) => s === '..')) return 'escapes the package root with “..”'
  if (segs.some((s) => s === '' || s === '.')) return 'has an empty or “.” segment'
  if (segs.some((s) => s.length > 120) || p.length > 240) return 'is too long'
  if (segs.some((s) => /[. ]$/.test(s))) return 'has a segment ending in a dot or space'
  return null
}
