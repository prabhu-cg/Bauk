import type { ReactNode } from 'react'
import { StatusBadge } from '@/components/ui/badges'
import { useAttachmentUrl } from '@/components/editor/Screenshots'
import { sectionStatus, TOKEN_GROUPS, type Component, type SectionKey } from '@/schema/component'
import { SCREENSHOT_REF } from '@/schema/validate'

const has = (s: string) => s.trim() !== ''

function Shot({ c, id }: { c: Component; id: string }) {
  const a = c.attachments.find((x) => x.id === id)
  const url = useAttachmentUrl(id)
  if (!a) return <span className="badge badge-danger">Missing screenshot “{id}”</span>
  return (
    <figure className="my-3 max-w-md">
      {url ? <img src={url} alt={a.description || a.caption || a.fileName} className="max-h-72 rounded-lg border hair" /> : <div className="h-24 rounded-lg bg-secondary" />}
      {(a.caption || a.description) && <figcaption className="t-caption mt-1 text-muted">{a.caption}{a.caption && a.description ? ' — ' : ''}{a.description}</figcaption>}
    </figure>
  )
}

/** Plain text with [[screenshot:id]] references expanded to images. */
export function RichText({ c, text }: { c: Component; text: string }) {
  const parts: ReactNode[] = []
  let last = 0
  let k = 0
  for (const m of text.matchAll(SCREENSHOT_REF)) {
    if (m.index! > last) parts.push(<span key={k++}>{text.slice(last, m.index)}</span>)
    parts.push(<Shot key={k++} c={c} id={m[1]} />)
    last = m.index! + m[0].length
  }
  if (last < text.length) parts.push(<span key={k++}>{text.slice(last)}</span>)
  return <div className="prose-doc whitespace-pre-wrap">{parts}</div>
}

function Sec({ c, k, title, children }: { c: Component; k: SectionKey; title: string; children: ReactNode }) {
  const st = sectionStatus(c, k)
  return (
    <section aria-labelledby={`d-${k}`} className="border-t hair py-6 break-inside-avoid">
      <div className="mb-3 flex items-center gap-3"><h2 id={`d-${k}`}>{title}</h2>{st !== 'provided' && <StatusBadge status={st} />}</div>
      {st === 'provided' ? <div className="flex flex-col gap-4">{children}</div> : null}
    </section>
  )
}

function F({ c, label, v }: { c: Component; label: string; v: string }) {
  if (!has(v)) return null
  return <div><h3 className="t-label mb-1 text-muted !font-semibold">{label}</h3><RichText c={c} text={v} /></div>
}
function L({ label, v }: { label: string; v: string[] }) {
  const items = v.filter(has)
  if (!items.length) return null
  return <div><h3 className="t-label mb-1 text-muted">{label}</h3><ul className="m-0 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
}
const Tok = ({ v }: { v: string[] }) => <span className="inline-flex flex-wrap gap-1">{v.filter(has).map((t, i) => <code key={i}>{t}</code>)}</span>

export function DocView({ c }: { c: Component }) {
  const p = c.purpose, b = c.behaviour, a = c.accessibility, u = c.usage, r = c.responsive, im = c.implementation
  return (
    <article className="sheet p-8 max-sm:p-5">
      <header className="mb-6">
        {has(c.description) ? <div className="text-[16px] leading-6 text-ink"><RichText c={c} text={c.description} /></div> : <p className="mt-2 text-muted">No description provided.</p>}
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          {([['ID', c.id], ['Category', c.category], ['Version', c.version], ['Tags', c.tags.join(', ')]] as const).filter(([, v]) => has(v)).map(([k, v]) => (
            <div key={k}><dt className="t-label text-muted">{k}</dt><dd className="m-0 tnum">{k === 'ID' ? <code>{v}</code> : v}</dd></div>
          ))}
        </dl>
      </header>

      <Sec c={c} k="purpose" title="Purpose">
        <F c={c} label="Problem" v={p.problem} /><F c={c} label="Primary purpose" v={p.primaryPurpose} /><F c={c} label="Intended users" v={p.intendedUsers} />
        <L label="When to use" v={p.whenToUse} /><L label="When not to use" v={p.whenNotToUse} />
      </Sec>

      <Sec c={c} k="anatomy" title="Anatomy">
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {c.anatomy.filter((x) => has(x.name)).map((x) => (
            <li key={x.id}><strong className="text-foreground">{x.name}</strong>{x.optional !== 'unknown' && <span className="text-muted"> ({x.optional})</span>}{has(x.description) && <> — {x.description}</>}</li>
          ))}
        </ul>
      </Sec>

      <Sec c={c} k="variants" title="Variants">
        <div className="flex flex-col divide-y divide-[var(--border)]">
          {c.variants.filter((x) => has(x.name)).map((v) => (
            <div key={v.id} className="py-3 first:pt-0">
              <h3>{v.name}</h3>
              {has(v.description) && <p className="mt-1 mb-0">{v.description}</p>}
              {has(v.intendedUsage) && <p className="t-caption mt-2 mb-0"><strong>Intended usage:</strong> {v.intendedUsage}</p>}
              {v.tokens.some(has) && <p className="mt-2 mb-0"><Tok v={v.tokens} /></p>}
              {v.customProperties.filter((k) => has(k.key)).map((k) => <p key={k.id} className="t-caption mt-1 mb-0"><strong>{k.key}:</strong> {k.value}</p>)}
            </div>
          ))}
        </div>
      </Sec>

      <Sec c={c} k="properties" title="Properties">
        <div className="overflow-x-auto"><table className="data">
          <thead><tr>{['Name', 'Type', 'Required', 'Default', 'Allowed values', 'Description'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{c.properties.filter((x) => has(x.name)).map((x) => (
            <tr key={x.id}>
              <td><code>{x.name}</code></td>
              <td>{x.type === 'custom' && has(x.customType) ? x.customType : x.type}</td>
              <td>{x.required === 'unknown' ? <span className="text-muted">Not stated</span> : x.required}</td>
              <td>{has(x.defaultValue) ? <code>{x.defaultValue}</code> : <span className="text-muted">—</span>}</td>
              <td>{x.allowedValues.some(has) ? <Tok v={x.allowedValues} /> : <span className="text-muted">—</span>}</td>
              <td>{x.description || <span className="text-muted">—</span>}{has(x.validation) && <div className="t-caption text-muted">Validation: {x.validation}</div>}{has(x.example) && <div className="t-caption text-muted">Example: <code>{x.example}</code></div>}</td>
            </tr>))}
          </tbody>
        </table></div>
      </Sec>

      <Sec c={c} k="states" title="States">
        <div className="flex flex-col divide-y divide-[var(--border)]">
          {c.states.filter((x) => has(x.name)).map((s) => (
            <div key={s.id} className="py-3 first:pt-0">
              <h3>{s.name}</h3>
              <div className="mt-2 flex flex-col gap-2">
                <F c={c} label="Trigger" v={s.trigger} /><F c={c} label="Visual" v={s.visual} /><F c={c} label="Interaction" v={s.interaction} /><F c={c} label="Accessibility" v={s.accessibility} />
                {s.tokens.some(has) && <Tok v={s.tokens} />}
              </div>
            </div>
          ))}
        </div>
      </Sec>

      <Sec c={c} k="behaviour" title="Behaviour">
        <F c={c} label="User interactions" v={b.userInteractions} /><F c={c} label="Keyboard" v={b.keyboard} /><F c={c} label="Mouse" v={b.mouse} /><F c={c} label="Touch" v={b.touch} />
        <F c={c} label="Events" v={b.events} /><F c={c} label="Validation" v={b.validation} /><F c={c} label="Loading" v={b.loading} /><F c={c} label="Error handling" v={b.errorHandling} />
        <F c={c} label="Empty" v={b.empty} /><F c={c} label="Form integration" v={b.formIntegration} /><F c={c} label="Other" v={b.other} />
      </Sec>

      <Sec c={c} k="accessibility" title="Accessibility">
        <F c={c} label="Semantic element" v={a.semanticElement} /><F c={c} label="Accessible name" v={a.accessibleName} /><F c={c} label="Accessible description" v={a.accessibleDescription} />
        <F c={c} label="Keyboard navigation" v={a.keyboardNavigation} /><F c={c} label="Focus management" v={a.focusManagement} /><F c={c} label="Screen-reader behaviour" v={a.screenReader} />
        <F c={c} label="ARIA attributes" v={a.aria} /><F c={c} label="Contrast considerations" v={a.contrast} /><F c={c} label="Reduced motion" v={a.reducedMotion} /><F c={c} label="Error announcements" v={a.errorAnnouncements} />
        <p className="t-caption m-0 text-muted">Author-documented intent. This is not a conformance statement.</p>
      </Sec>

      <Sec c={c} k="usage" title="Usage guidelines">
        <F c={c} label="Recommended usage" v={u.recommended} /><F c={c} label="Incorrect usage" v={u.incorrect} /><L label="Do" v={u.dos} /><L label="Don’t" v={u.donts} />
        <F c={c} label="Content guidelines" v={u.content} /><F c={c} label="Design consistency rules" v={u.consistency} />
      </Sec>

      <Sec c={c} k="responsive" title="Responsive behaviour">
        <F c={c} label="Desktop" v={r.desktop} /><F c={c} label="Tablet" v={r.tablet} /><F c={c} label="Mobile" v={r.mobile} />
        {r.breakpoints.some((x) => has(x.name) || has(x.value)) && <div><h3 className="t-label mb-1 text-muted">Breakpoints</h3><ul className="m-0 pl-5">{r.breakpoints.map((x) => <li key={x.id}><strong>{x.name}</strong>{has(x.value) && <> ({x.value})</>}{has(x.changes) && <> — {x.changes}</>}</li>)}</ul></div>}
        <F c={c} label="Layout changes" v={r.layoutChanges} /><F c={c} label="Visibility changes" v={r.visibilityChanges} /><F c={c} label="Touch considerations" v={r.touch} />
      </Sec>

      <Sec c={c} k="tokens" title="Design tokens">
        {TOKEN_GROUPS.filter((g) => c.tokens[g].some(has)).map((g) => <div key={g}><h3 className="t-label mb-1 text-muted capitalize">{g}</h3><Tok v={c.tokens[g]} /></div>)}
        {c.tokens.custom.filter((t) => has(t.name)).length > 0 && <div><h3 className="t-label mb-1 text-muted">Other</h3><span className="inline-flex flex-wrap gap-1">{c.tokens.custom.filter((t) => has(t.name)).map((t) => <code key={t.id}>{t.name}{has(t.group) && ` (${t.group})`}</code>)}</span></div>}
      </Sec>

      <Sec c={c} k="implementation" title="Implementation notes">
        {im.framework !== 'unspecified' && <F c={c} label="Framework" v={im.framework} />}
        <F c={c} label="Implementation notes" v={im.notes} /><L label="API references" v={im.apiReferences} /><L label="Dependencies" v={im.dependencies} /><F c={c} label="Developer notes" v={im.developerNotes} />
        {c.relationships.filter((x) => has(x.target)).length > 0 && <div><h3 className="t-label mb-1 text-muted">Related components</h3><ul className="m-0 pl-5">{c.relationships.filter((x) => has(x.target)).map((x) => <li key={x.id}><strong>{x.target}</strong>{has(x.type) && <> ({x.type})</>}{has(x.note) && <> — {x.note}</>}</li>)}</ul></div>}
      </Sec>

      {c.codeExamples.some((e) => has(e.code)) && (
        <section aria-labelledby="d-examples" className="border-t hair py-6">
          <h2 id="d-examples" className="mb-3">Examples</h2>
          <div className="flex flex-col gap-4">{c.codeExamples.filter((e) => has(e.code)).map((e) => (
            <div key={e.id}><h3>{e.title || 'Example'}{has(e.language) && <span className="t-caption ml-2 text-muted">{e.language}</span>}</h3>{has(e.description) && <p className="my-1">{e.description}</p>}<pre className="code mt-2"><code style={{ background: 'none', padding: 0 }}>{e.code}</code></pre></div>
          ))}</div>
        </section>
      )}

      {c.attachments.length > 0 && (
        <section aria-labelledby="d-shots" className="border-t hair py-6">
          <h2 id="d-shots" className="mb-3">Screenshots</h2>
          <p className="hint !mt-0 mb-3">Visual references. Bauk does not interpret images; what they show must be documented in text.</p>
          <div className="grid gap-4 sm:grid-cols-2">{c.attachments.map((a) => <Shot key={a.id} c={c} id={a.id} />)}</div>
        </section>
      )}

      {c.importedNotes.length > 0 && (
        <section aria-labelledby="d-notes" className="border-t hair py-6">
          <h2 id="d-notes" className="mb-3">Imported notes</h2>
          <div className="flex flex-col gap-3">{c.importedNotes.map((n) => (
            <details key={n.id} className="rounded-xl border hair p-3"><summary className="cursor-pointer font-semibold text-foreground">{n.resolved ? '✓ ' : ''}{n.title || 'Note'} <span className="t-caption font-normal text-muted">· {n.origin}</span></summary><pre className="code mt-3 whitespace-pre-wrap">{n.content}</pre></details>
          ))}</div>
        </section>
      )}
    </article>
  )
}
