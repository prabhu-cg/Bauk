import { useEffect, type ReactNode } from 'react'
import { SiteFooter, SiteHeader } from './SiteChrome'

function InfoPage({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  useEffect(() => { document.title = `${title} — Bauk`; window.scrollTo({ top: 0 }) }, [title])
  return (
    <div className="landing min-h-dvh">
      <SiteHeader />
      <main>
        <section className="band-cream !pb-12"><div className="wrap text-center"><h1 className="landing-display !text-[clamp(36px,5vw,56px)]">{title}</h1><p className="mx-auto mt-4 mb-0 max-w-xl text-[18px] leading-[28px] text-ink">{lead}</p></div></section>
        <section className="band-white"><div className="wrap"><div className="mx-auto max-w-2xl text-[16px] leading-[26px] text-ink [&_h2]:mt-10 [&_h2]:mb-2 [&_h2]:text-[22px] [&_p]:my-3">{children}</div></div></section>
      </main>
      <SiteFooter />
    </div>
  )
}

export function AboutPage() {
  return (
    <InfoPage title="About Bauk" lead="A free, browser-based tool for documenting design-system components.">
      <h2>What it does</h2>
      <p>Bauk turns what you know about a component into a structured spec: anatomy, variants, properties, states, behaviour and accessibility. It shows what is still missing and exports Markdown, JSON or YAML that developers and coding agents can follow.</p>
      <h2>What it does not do</h2>
      <p>Bauk uses no AI. It never writes, guesses or fills in documentation, and it does not read screenshots. Its checks confirm that something is documented. They do not certify accessibility or correctness.</p>
      <h2>Where your work lives</h2>
      <p>Everything is stored in your browser. There is no account and no server holding your components.</p>
    </InfoPage>
  )
}

export function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" lead="Short version: your work stays on your device.">
      <h2>Data you create</h2>
      <p>Components, screenshots and preferences are stored in your browser using IndexedDB and local storage. Bauk has no backend and does not upload them.</p>
      <h2>Accounts and tracking</h2>
      <p>There are no accounts. Bauk does not include advertising or analytics scripts and does not set tracking cookies.</p>
      <h2>Your control</h2>
      <p>You can export a backup ZIP or clear everything from Settings. Clearing your browser data also removes your Bauk data, so keep a backup of anything you need.</p>
      <h2>Changes</h2>
      <p>If this policy changes, the updated version will appear on this page.</p>
    </InfoPage>
  )
}

export function TermsPage() {
  return (
    <InfoPage title="Terms" lead="Plain terms for using a free, local tool.">
      <h2>Use of Bauk</h2>
      <p>Bauk is free to use. You own the documentation you create and the files you export.</p>
      <h2>No warranty</h2>
      <p>Bauk is provided as is, without warranty. Its checks are a aid for completeness, not a guarantee of accessibility, correctness or fitness for any purpose. Test your components with real assistive technology.</p>
      <h2>Your data</h2>
      <p>Because your work is stored only in your browser, you are responsible for keeping backups. We cannot recover data that you or your browser has cleared.</p>
      <h2>Changes</h2>
      <p>These terms may be updated. Continued use means you accept the current version.</p>
    </InfoPage>
  )
}
