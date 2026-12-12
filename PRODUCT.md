# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: design-system designers and front-end developers who own component documentation and hand it to engineers and AI coding agents (Cursor, Claude Code, Copilot and similar). They are mid-task: a component exists in Figma or code and its behaviour lives in people's heads. They want a spec an agent can follow without guessing.

## Product Purpose
Bauk is a free, browser-based, local-first tool that turns human-provided component knowledge into structured, machine-readable documentation (Markdown, JSON, YAML). It is deterministic: no AI, no screenshot interpretation, no account, no backend. Success: a user documents a component, sees what is still missing, and exports a spec that developers and agents can rely on.

## Positioning
Bauk is a deterministic instruction builder, not an AI chatbot or generic docs site. It never invents properties, behaviours or accessibility claims, and it makes gaps visible (provided / not provided / unknown / not applicable) instead of filling them. Everything stays in the browser.

## Operating Context
- Components are documented across 13 areas: identity, purpose, anatomy, variants, properties, states, behaviour, accessibility, usage, responsive, tokens, implementation, screenshots.
- Starts from 15 built-in templates (names only), a blank component, or an import of Markdown / JSON / YAML.
- Data lives in IndexedDB; backup/restore is a plain ZIP. Deployed as a static site at getbauk.vercel.app; source at github.com/prabhu-cg/Bauk.
- Routing is hash-based so it works on any static host.

## Capabilities and Constraints
- Free core; no paid APIs, LLMs, Figma API, registration or backend.
- Validation reports errors, warnings, suggestions; never certifies accessibility or production-readiness. Completeness is a count of documented sections, not a score.
- Screenshots are visual references only.
- Stack: React, Vite, TypeScript, Tailwind v4, Zod, IndexedDB. Future phases: v1.1, v2.0 Design System Studio (not started).
- Landing at `/`, app under `/#/app/...` (confirmed by the user).

## Brand Commitments
- Name: Bauk. Tagline: "Your design system, ready for AI."
- Logo: isometric cube, `public/bauk-logo.svg` (supplied by the user), also the favicon.
- Visual language is binding: Ordo's "White Paper on a Butter Desk" (DESIGN.md at github.com/prabhu-cg/Ordo): amber primary fill with charcoal text, ochre accent text, Newsreader display 500, DM Sans UI, pill buttons, 20px cards/drawers, flat surfaces, no gradients, no glows, one accent, user-selected light/dark theme, print always white.

## Evidence on Hand
Real: the working app, its exports, the test suites. Absent, and must not be fabricated: customer testimonials, logos of users, download or usage numbers, pricing tiers, benchmarks, press.

## Product Principles
1. Never invent. Gaps are shown, not filled.
2. Local and free by construction: no account, no server, no AI.
3. One schema, many exports: everything derives from the canonical record.
4. Guide, don't gate: any section can be skipped, marked unknown or not applicable.
5. Honest about limits: checks verify documentation exists, not that it is correct.

## Accessibility & Inclusion
WCAG AA contrast, 3:1 field outlines, visible keyboard focus (3px ochre ring at 40%, 2px offset), skip link, focus restoration on dialogs and drawers, reduced-motion respected, status never conveyed by colour alone.
