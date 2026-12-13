import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icons'
import { ConfirmDialog } from '@/components/ui/overlays'
import { TextArea, TextField } from '@/components/ui/fields'
import { SectionIssues, SectionShell } from './blocks'
import type { SectionProps } from './sections'
import { uid, type Attachment } from '@/schema/component'
import * as db from '@/storage/db'
import { copyText } from '@/io/export'
import { useLibrary } from '@/app/store'

export const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'] as const
const MAX_BYTES = 10 * 1024 * 1024

/** Resolve a stored screenshot into an object URL (revoked on cleanup). */
export function useAttachmentUrl(id: string, version = 0): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let revoked = false
    let made: string | null = null
    db.getAttachment(id).then((r) => {
      if (revoked || !r) return
      made = URL.createObjectURL(r.blob)
      setUrl(made)
    }).catch(() => setUrl(null))
    return () => { revoked = true; if (made) URL.revokeObjectURL(made) }
  }, [id, version])
  return url
}

function mimeOf(f: File): Attachment['mimeType'] | null {
  if ((ACCEPTED as readonly string[]).includes(f.type)) return f.type as Attachment['mimeType']
  const ext = f.name.toLowerCase().split('.').pop()
  return ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : null
}

function Shot({ a, i, componentId, update, onRemove, onReplace, version, onCopy }: {
  a: Attachment; i: number; componentId: string; version: number
  update: SectionProps['update']; onRemove: () => void; onReplace: (f: File) => void; onCopy: () => void
}) {
  const url = useAttachmentUrl(a.id, version)
  const replaceInput = useRef<HTMLInputElement>(null)
  void componentId
  return (
    <li className="rounded-xl border hair bg-card p-4">
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border hair bg-secondary">
          {url ? <img src={url} alt={a.caption || a.description || a.fileName} className="max-h-full max-w-full object-contain" /> : <Icon name="image" className="text-muted" />}
        </div>
        <div className="flex flex-col gap-3">
          <TextField label="Caption" value={a.caption} onChange={(e) => update((d) => { d.attachments[i].caption = e.target.value })} />
          <TextArea label="Description" rows={2} value={a.description} onChange={(e) => update((d) => { d.attachments[i].description = e.target.value })}
            hint="Describe what this image shows. Bauk does not read images, so the description is what agents get." />
          <div className="flex flex-wrap items-center gap-2">
            <code className="tnum">[[screenshot:{a.id}]]</code>
            <button type="button" className="btn btn-outline btn-xs" onClick={onCopy}><Icon name="copy" size={13} />Copy reference</button>
            <button type="button" className="btn btn-outline btn-xs" onClick={() => replaceInput.current?.click()}>Replace image</button>
            <button type="button" className="btn btn-danger btn-xs" onClick={onRemove}><Icon name="trash" size={13} />Remove</button>
            <input ref={replaceInput} type="file" accept={ACCEPTED.join(',')} className="sr-only" tabIndex={-1} aria-label={`Replacement image for ${a.caption || a.fileName}`}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onReplace(f); e.target.value = '' }} />
          </div>
          <p className="t-caption tnum m-0 text-muted">{a.fileName} · {(a.size / 1024).toFixed(0)} KB · {a.mimeType}</p>
        </div>
      </div>
    </li>
  )
}

export function ScreenshotsSection({ c, update, issues, toast }: SectionProps & { toast: (m: string, k?: 'success' | 'error' | 'info') => void }) {
  const { project } = useLibrary()
  const [over, setOver] = useState(false)
  const [remove, setRemove] = useState<number | null>(null)
  const [versions, setVersions] = useState<Record<string, number>>({})
  const input = useRef<HTMLInputElement>(null)

  const add = useCallback(async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      const mime = mimeOf(f)
      if (!mime) { toast(`“${f.name}” is not a PNG, JPEG or WebP image.`, 'error'); continue }
      if (f.size > MAX_BYTES) { toast(`“${f.name}” is larger than 10 MB. Resize it and try again.`, 'error'); continue }
      const id = uid('img')
      try {
        await db.putAttachment({ id, componentId: c.id, projectId: project.id, blob: f, mimeType: mime })
      } catch (e) { toast((e as Error).message, 'error'); continue }
      update((d) => { d.attachments.push({ id, fileName: f.name, mimeType: mime, size: f.size, caption: '', description: '', addedAt: new Date().toISOString() }) })
    }
  }, [c.id, update, toast])

  const replace = async (i: number, f: File) => {
    const mime = mimeOf(f)
    if (!mime) return toast(`“${f.name}” is not a PNG, JPEG or WebP image.`, 'error')
    if (f.size > MAX_BYTES) return toast('Image is larger than 10 MB.', 'error')
    const a = c.attachments[i]
    try { await db.putAttachment({ id: a.id, componentId: c.id, projectId: project.id, blob: f, mimeType: mime }) } catch (e) { return toast((e as Error).message, 'error') }
    update((d) => { d.attachments[i].fileName = f.name; d.attachments[i].mimeType = mime; d.attachments[i].size = f.size })
    setVersions((v) => ({ ...v, [a.id]: (v[a.id] ?? 0) + 1 }))
    toast('Image replaced.')
  }

  async function confirmRemove() {
    if (remove === null) return
    const a = c.attachments[remove]
    try { await db.deleteAttachment(a.id) } catch (e) { toast((e as Error).message, 'error') }
    update((d) => { d.attachments.splice(remove, 1) })
    setRemove(null)
  }

  return (
    <SectionShell title="Screenshots" description="Reference images stored in this browser. They are visual references only; document what they show in the other sections.">
      <SectionIssues issues={issues} />
      <div className="dropzone p-6 text-center" data-over={over}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files) }}>
        <Icon name="image" size={24} className="mx-auto text-muted" />
        <p className="mt-2 mb-0 text-foreground font-medium">Drop PNG, JPEG or WebP images here</p>
        <p className="hint !mt-1">Up to 10 MB each. Images never leave your device.</p>
        <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => input.current?.click()}>Choose images</button>
        <input ref={input} type="file" multiple accept={ACCEPTED.join(',')} className="sr-only" tabIndex={-1} aria-label="Choose screenshot images"
          onChange={(e) => { if (e.target.files) void add(e.target.files); e.target.value = '' }} />
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {c.attachments.map((a, i) => (
          <Shot key={a.id} a={a} i={i} componentId={c.id} update={update} version={versions[a.id] ?? 0}
            onRemove={() => setRemove(i)} onReplace={(f) => void replace(i, f)}
            onCopy={async () => toast((await copyText(`[[screenshot:${a.id}]]`)) ? 'Reference copied. Paste it into any text field.' : 'Copy failed.', 'info')} />
        ))}
      </ul>
      {c.attachments.length > 0 && <p className="hint !mt-0">Paste <code>[[screenshot:ID]]</code> into any description to reference an image from the documentation.</p>}
      <ConfirmDialog open={remove !== null} onClose={() => setRemove(null)} onConfirm={confirmRemove} title="Remove screenshot?"
        description="The image is deleted from this browser. References to it in your text will be flagged as invalid." confirmLabel="Remove" />
    </SectionShell>
  )
}
