import type { Component } from '@/schema/component'
import { download, exportAs, fileNameFor, FORMAT_META, type ExportFormat } from '@/io/export'
import type { ExportPrefs } from '@/storage/prefs'

export function downloadComponent(c: Component, format: ExportFormat, prefs: ExportPrefs) {
  download(fileNameFor(c, format), exportAs(c, format, prefs), FORMAT_META[format].mime)
}
