import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SiteFooter, SiteHeader } from './SiteChrome'
import { Icon, Logo } from '@/components/ui/icons'
import { LevelBadge } from '@/components/ui/badges'
import { Tabs } from '@/components/ui/Tabs'
import { demoIssues, demoJson, demoMd, demoYaml } from './demo'
import { useState } from 'react'

const GAP = /accessible name/i

/** Code block that marks the one gap the page follows from sheet to sheet. */
function Highlighted({ text }: { text: string }) {
  return <code style={{ background: 'none', padding: 0 }}>{text.split('\n').map((l, i) => (GAP.test(l) ? <mark key={i} className="gap-line">{l}{'\n'}</mark> : l + '\n'))}</code>
}

export function Landing() {
  useEffect(() => { document.title = 'Bauk — Your design system, ready for AI.' }, [])

  return (
    <div className="landing min-h-dvh">
      <a href="#story" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('story')?.focus() }}>Skip to content</a>

      <SiteHeader anchors />

      <main id="story" tabIndex={-1} className="outline-none">
        {/* ── Hero: cream ─────────────────────────────────────────── */}
        <section aria-labelledby="hero-h" className="band-cream pt-16 sm:pt-24">
          <div className="wrap flex flex-col items-center text-center">
            <h1 id="hero-h" className="landing-display max-w-4xl">Your design system, <span className="text-ochre">ready for AI.</span></h1>
            <p className="mt-6 max-w-2xl text-[18px] leading-[28px] text-ink">
              Document a component once. Bauk shows what is still missing, then exports a structured spec that developers and coding agents can follow without guessing.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/app/create" className="btn btn-primary btn-lg">Start documenting</Link>
              <Link to="/app/import" className="btn btn-outline btn-lg">Import existing docs</Link>
            </div>
            <p className="t-caption mt-5 mb-0 text-muted">Free. No account. Everything stays in your browser.</p>
            <div className="mt-14 w-full max-w-[900px] text-left"><Laptop /></div>
          </div>
        </section>

        {/* ── The relay ────────────────────────────────────────────── */}
        <>
          <Leg id="document" tint="white" tag="Document" title="Write down what is true." side="left"
            text={<>Guided sections for anatomy, variants, properties, states, behaviour, accessibility and more. Work in any order, start from a template that suggests names only, or import Markdown, JSON or YAML you already have.<br /><br />Anything you do not know can be marked <strong>unknown</strong>. Anything that does not apply can be marked <strong>not applicable</strong>. Bauk never fills a gap for you.</>}>
            <FormSheet />
          </Leg>

          <Leg id="check" tint="cream" tag="Check" title="See the gaps before an agent does." side="right"
            text={<>Deterministic checks list errors, warnings and suggestions: duplicate property names, an enum without values, a missing keyboard note, a broken screenshot reference. These are the real checks run on the example component.<br /><br />They tell you what is undocumented. They do not certify accessibility or readiness, and Bauk never claims they do.</>}>
            <ChecksSheet />
          </Leg>

          <Leg id="export" tint="white" tag="Export" title="One schema. Three open formats." side="left"
            text={<>Every export is generated from the same versioned schema. Copy it or download it. Markdown for humans and prompts, JSON and YAML for tooling. Gaps stay visible in the output as “Not provided”, “Unknown” and “Not applicable”.<br /><br />No proprietary format. Backups are a plain ZIP you can open anywhere.</>}>
            <ExportSheet />
          </Leg>

          <Leg id="handoff" tint="cream" tag="Hand off" title="A marked gap is a question. A silent gap is a guess." side="right" last
            text={<>Give the spec to your team or your coding agent. When the document says “Accessible name: Not provided”, the reader knows to ask. When it says nothing, they invent something plausible.<br /><br />Bauk uses no AI and reads no screenshots. It only structures what you write.</>}>
            <HandoffSheet />
          </Leg>
        </>

        {/* ── Facts, plainly ───────────────────────────────────────── */}
        <section aria-labelledby="facts-h" className="band-white"><div className="wrap">
          <h2 id="facts-h" className="landing-h2 max-w-xl">Built to stay out of your way.</h2>
          <dl className="mt-10 grid gap-x-12 gap-y-0 md:grid-cols-2">
            {[
              ['Free', 'The whole tool. No tiers, no trial.'],
              ['No account', 'Open it and start. Nothing to sign up for.'],
              ['Local-first', 'Components and screenshots are stored in your browser’s IndexedDB. No server holds them.'],
              ['No AI inside', 'No language model, no image analysis. The same input always produces the same output.'],
              ['Open formats', 'Markdown, JSON and YAML out. The same three in. Backup is a ZIP.'],
              ['Versioned schema', 'Every export carries its schema version, so tools know what they are reading.'],
            ].map(([k, v]) => (
              <div key={k} className="border-t hair py-5"><dt className="t-title">{k}</dt><dd className="m-0 mt-1 text-ink">{v}</dd></div>
            ))}
          </dl>
        </div></section>

        <section id="faq" aria-labelledby="faq-h" className="band-cream scroll-mt-16"><div className="wrap">
          <h2 id="faq-h" className="landing-h2 text-center">Questions</h2>
          <div className="mx-auto mt-10 max-w-3xl">
            {[
              ['Does Bauk use AI?', 'No. It is a deterministic tool. It never writes or guesses documentation, and it does not interpret screenshots. Screenshots are visual references you describe yourself.'],
              ['Where is my data?', 'In your browser, on your device. Use Settings to export a backup ZIP or clear everything. Clearing your browser data also clears Bauk, so keep a backup.'],
              ['Does it make my component accessible?', 'No. The accessibility section is a place to document intent, and the checks only confirm that documentation exists. Test with real assistive technology.'],
              ['Can I bring my existing docs?', 'Yes. Import Markdown, JSON or YAML. You preview what was recognised before anything is saved, and anything that could not be mapped is kept as a note, not dropped.'],
            ].map(([q, a]) => (
              <details key={q} className="faq group border-t hair py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                  {q}<Icon name="plus" size={16} className="shrink-0 text-muted transition-transform group-open:rotate-45" />
                </summary>
                <p className="mt-2 mb-0 max-w-2xl text-ink">{a}</p>
              </details>
            ))}
            <div className="border-t hair" />
          </div>
        </div></section>

        {/* ── Close ───────────────────────────────────────────────── */}
        <section aria-labelledby="close-h" className="band-white border-t hair">
          <div className="wrap flex flex-col items-center gap-6 text-center">
            <Logo size={72} />
            <h2 id="close-h" className="landing-h2">Document your first component.</h2>
            <p className="m-0 text-ink">It takes a template and a few honest sentences.</p>
            <Link to="/app/create" className="btn btn-primary btn-lg">Start documenting</Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

/* ──────────────── relay plumbing ──────────────── */
function Leg({ id, tint, tag, title, text, side, children }: { id: string; tint: 'white' | 'cream'; tag: string; title: string; text: ReactNode; side: 'left' | 'right'; last?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`leg-${tag}`} className={`leg scroll-mt-16 ${tint === 'cream' ? 'band-cream' : 'band-white'}`} data-side={side}>
      <div className="wrap grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={`leg-text min-w-0 ${side === 'right' ? 'lg:order-2' : ''}`}>
          <p className="t-label m-0 mb-3 font-semibold text-ochre">{tag}</p>
          <h2 id={`leg-${tag}`} className="landing-h2">{title}</h2>
          <p className="mt-4 mb-0 max-w-[30rem] text-[16px] leading-[26px] text-ink">{text}</p>
        </div>
        <div className={`leg-sheet min-w-0 ${side === 'right' ? 'lg:order-1' : ''}`}>{children}</div>
      </div>
    </section>
  )
}

const Caption = ({ children }: { children: ReactNode }) => <p className="t-caption m-0 border-t hair px-5 py-2.5 text-muted">{children}</p>

/* ──────────────── sheets: real output of the real exporter/validator ──────────────── */
function Laptop() {
  return (
    <figure className="laptop m-0" aria-label="Bauk open on a component being documented">
      <div className="laptop-lid">
        <div className="laptop-notch" aria-hidden="true" />
        <img src={`${import.meta.env.BASE_URL}app-screen.jpg`} width={2000} height={1250} alt="The Bauk editor on the Properties section of a Tabs component, with a progress rail of sections and one still marked unknown." className="laptop-screen laptop-light" />
        <img src={`${import.meta.env.BASE_URL}app-screen-dark.jpg`} width={2000} height={1250} alt="" aria-hidden="true" className="laptop-screen laptop-dark" />
      </div>
      <div className="laptop-base" aria-hidden="true" />
    </figure>
  )
}

function FormSheet() {
  const f = (label: string, value: string, wide?: boolean) => (
    <div className={wide ? 'col-span-2' : ''}><p className="label">{label}</p><div className="field !min-h-0 !whitespace-pre-line !py-2 !text-foreground">{value}</div></div>
  )
  return (
    <div className="sheet" aria-label="Illustration of the Properties editor" role="img">
      <div className="flex items-center justify-between border-b hair px-5 py-3"><p className="t-title m-0">Properties</p><span className="badge badge-success">Provided</span></div>
      <div className="grid grid-cols-2 gap-4 p-5" aria-hidden="true">
        {f('Name', 'variant')}{f('Type', 'Enum')}{f('Default value', 'primary')}{f('Required', 'Optional')}
        {f('Description', 'Visual weight of the button.', true)}{f('Allowed values', 'primary\nsecondary\ndestructive', true)}
      </div>
      <Caption>Illustration of the editor, using the example component.</Caption>
    </div>
  )
}

function ChecksSheet() {
  // lead with the gap that the hero sheet called out, so the eye follows it through the relay
  const shown = [...demoIssues].sort((a, b) => Number(GAP.test(b.message)) - Number(GAP.test(a.message))).slice(0, 6)
  return (
    <div className="sheet">
      <div className="flex items-center justify-between border-b hair px-5 py-3">
        <p className="t-title m-0">Checks</p>
        <p className="t-caption tnum m-0 text-muted">{demoIssues.filter((i) => i.level === 'error').length} errors · {demoIssues.filter((i) => i.level === 'warning').length} warnings · {demoIssues.filter((i) => i.level === 'suggestion').length} suggestions</p>
      </div>
      <ul className="m-0 list-none divide-y divide-[var(--border)] p-0">
        {shown.map((i, k) => (<li key={k} className={`flex items-start gap-3 px-5 py-3 ${GAP.test(i.message) ? 'gap-line' : ''}`}><LevelBadge level={i.level} /><span className="t-caption pt-px text-foreground">{i.message}</span></li>))}
      </ul>
      <Caption>Showing {shown.length} of {demoIssues.length}. Run by Bauk on the example component.</Caption>
    </div>
  )
}

function ExportSheet() {
  const [fmt, setFmt] = useState<'md' | 'json' | 'yaml'>('md')
  const text = fmt === 'md' ? demoMd : fmt === 'json' ? demoJson : demoYaml
  return (
    <div className="sheet overflow-hidden">
      <Tabs label="Export format" value={fmt} onChange={setFmt} tabs={[{ id: 'md', label: 'Markdown' }, { id: 'json', label: 'JSON' }, { id: 'yaml', label: 'YAML' }]}>
        <pre className="code !whitespace-pre-wrap !break-words !rounded-none !border-0 !border-t max-h-[22rem]" tabIndex={0} aria-label={`Example ${fmt === 'md' ? 'Markdown' : fmt.toUpperCase()} export`}><Highlighted text={text} /></pre>
      </Tabs>
      <Caption>Generated by Bauk from the example component.</Caption>
    </div>
  )
}

function HandoffSheet() {
  const lines = demoMd.split('\n')
  const start = lines.findIndex((l) => l.startsWith('## Accessibility'))
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '))
  const excerpt = lines.slice(start, end).filter((l) => l.trim() !== '' && !l.startsWith('_Documented')).slice(0, 8).join('\n')
  return (
    <div className="sheet">
      <div className="border-b hair px-5 py-3"><p className="t-title m-0">Prompt to your coding agent</p></div>
      <div className="px-5 py-4">
        <p className="t-caption m-0 text-muted">Illustration</p>
        <p className="mt-1 mb-3 text-foreground">Implement the Button component from <code>button.md</code>. Follow the spec exactly and list anything it does not specify.</p>
        <pre className="code !whitespace-pre-wrap !text-[12px]" tabIndex={0} aria-label="Excerpt of the Markdown export"><Highlighted text={excerpt} /></pre>
        <p className="t-caption mt-3 mb-0 text-foreground"><Icon name="info" size={13} className="mr-1 inline text-info" />Accessibility is not fully documented, and the spec says where. That is a question to ask, not a blank to fill.</p>
      </div>
      <Caption>Excerpt of the real Markdown export. No agent was run for this illustration.</Caption>
    </div>
  )
}
