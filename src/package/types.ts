import type { Component } from '@/schema/component'
import type { ExportProfile, Project } from '@/schema/project'
import type { ExportPrefs } from '@/storage/prefs'

export type FileKind = 'readme' | 'manifest' | 'agents' | 'skill' | 'doc' | 'component' | 'data' | 'tokens' | 'schema'

export interface PackageFile {
  /** Path relative to the package root. Always forward slashes. */
  path: string
  content: string
  kind: FileKind
  /** One line for the structure preview and README index. */
  description: string
}

export type IssueLevel = 'error' | 'warning' | 'info'
export interface PackageIssue {
  level: IssueLevel
  code: string
  message: string
  path?: string
}

export interface PackageInput {
  project: Project
  components: Component[]
  profile: ExportProfile
  /** Injected so output is deterministic in tests. */
  now?: Date
  prefs?: ExportPrefs
}

export interface BuiltPackage {
  profile: ExportProfile
  files: PackageFile[]
  issues: PackageIssue[]
  counts: { errors: number; warnings: number; info: number }
  /** Components left out because they have no documented sections. */
  excluded: string[]
  /** Root folder name used inside the ZIP. */
  rootFolder: string
}
