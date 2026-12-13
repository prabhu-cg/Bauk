import { componentSchema, SCHEMA_VERSION, uid, slugify, type Component } from './component'

/**
 * Migration registry. Each entry upgrades a raw record from `from` to the next
 * version. Migrations must be additive/lossless: unknown keys are never dropped.
 *
 * To change the schema in future: bump SCHEMA_VERSION, add `{ from: '1.0.0', to: '1.1.0', up }`.
 */
interface Migration {
  from: string
  to: string
  up: (raw: Record<string, unknown>) => Record<string, unknown>
}

export const migrations: Migration[] = [
  // v1.1 adds `principleIds` (links to project-level design principles). Lossless: nothing is removed.
  { from: '1.0.0', to: '1.1.0', up: (raw) => ({ ...raw, principleIds: Array.isArray(raw.principleIds) ? raw.principleIds : [] }) },
]

function cmp(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}

export class SchemaVersionError extends Error {}

/** Bring any stored/imported record up to the current schema and validate it. */
export function migrateComponent(input: unknown): Component {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new SchemaVersionError('Component record must be an object')
  let raw = { ...(input as Record<string, unknown>) }
  let version = typeof raw.schemaVersion === 'string' ? raw.schemaVersion : '1.0.0'
  if (cmp(version, SCHEMA_VERSION) > 0) {
    throw new SchemaVersionError(
      `This record uses schema ${version}, which is newer than this version of Bauk (${SCHEMA_VERSION}). Update Bauk to open it.`,
    )
  }
  for (let guard = 0; guard < 50 && version !== SCHEMA_VERSION; guard++) {
    const m = migrations.find((x) => x.from === version)
    if (!m) break
    raw = m.up(raw)
    version = m.to
    raw.schemaVersion = version
  }
  raw.schemaVersion = SCHEMA_VERSION
  const now = new Date().toISOString()
  if (typeof raw.name === 'string' && (!raw.id || typeof raw.id !== 'string')) raw.id = slugify(raw.name) || uid('cmp')
  if (!raw.id) raw.id = uid('cmp')
  if (!raw.createdAt) raw.createdAt = now
  if (!raw.updatedAt) raw.updatedAt = raw.createdAt
  return componentSchema.parse(raw)
}
