# AIforMe

The permanent brief for this project. Follow it in every session.

AIforMe tells developers and tech-savvy users which AI model to use for a specific job: coding, refactoring, debugging, writing, editing, image generation, UI design, data analysis, long-document work and agents. It answers "which model, and why" with one clear verdict, backed by benchmarks, pricing, speed, context window and real side-by-side outputs. The audience knows technical terms (tokens, context window, parameters, benchmarks, TTFT, tok/s); use them freely.

## Product rules

- Task first, model second. Every flow starts from what the user wants to do.
- One verdict, not a table dump. Lead with the pick, the runner-up and the budget pick, then the evidence.
- Every number shows its source and as-of date. Data from Artificial Analysis carries a visible attribution link to https://artificialanalysis.ai/.
- Data updates itself daily; a human approves anything new before it is published.
- Zero running cost: Vercel Hobby, Neon free plan and free API tiers only. Never add a paid service or SDK without asking first.

## Stack

- Next.js (App Router, latest stable), TypeScript strict, Tailwind CSS, Drizzle ORM, Neon Postgres (serverless driver), Vercel Cron, pnpm.
- Framer Motion only where a prompt asks for it.
- No component library that brings its own look (no default shadcn styling, MUI or Chakra). We build our own primitives.
- Check the current docs for Next.js, Drizzle, Neon, OpenRouter and Artificial Analysis before using their APIs. Do not rely on memory.

## Design direction: "The Datasheet"

An electronic component datasheet crossed with the markets page of a financial newspaper. Dense, precise, confident, printed-feeling. The information is the decoration.

- **Palette** (no other colours):
  - Paper `#F3F0E8` background, ink `#111111` text, graphite `#6B6B6B` secondary text, hairline rules `#D8D3C7`.
  - Signal: vermilion `#E4572E`, only for the verdict and new/live markers.
  - Muted green `#2F7D4F`, only for free and good-price states.
  - Dark mode is the "night edition": ink `#0E0E0C` background, paper-coloured text, same signal colours.
- **Type:**
  - Headlines and verdicts: high-contrast serif (Instrument Serif or Fraunces).
  - UI text: grotesk (Geist or Inter Tight, never plain Inter).
  - Every number, model ID, price and spec: monospace (JetBrains Mono or IBM Plex Mono).
  - Numbers use tabular figures and are right-aligned in tables.
- **Layout:** a visible 12-column grid. Separate sections with 1px hairline rules and 3px ink rules, not cards. Small-caps mono margin labels such as "FIG. 1" or "§2 PRICING". Density is fine; whitespace groups things, it never pads.
- **Shapes:** square corners everywhere (radius 0, at most 2px on inputs). No drop shadows, blur, glassmorphism or gradients of any kind.
- **Motion:** fast and mechanical, 120–200ms ease-out, like a split-flap board or stock ticker. Numbers flip into place, rows slide in by 4px, rules draw left to right. Nothing floats, bounces, glows or pulses, except one live dot. Respect `prefers-reduced-motion`.
- **Signature elements:** a ticker tape of new model launches and price changes; spec tables styled as datasheets; the verdict set as a newspaper headline; thin score bars; model slugs shown like component part numbers.
- **Keyboard first:** `/` focuses the task finder, Cmd/Ctrl+K opens a command palette, arrow keys move through results, `c` adds a model to compare.

## Banned (these make a site look AI-generated)

- Purple, blue or indigo gradients; gradient text; glowing borders; glassmorphism; blurred blobs or aurora backgrounds.
- Big rounded cards with soft shadows; `rounded-2xl` or rounder; pill buttons everywhere.
- Sparkle, robot or rocket emoji and icons; stock illustrations; decorative icon sets.
- A centred hero with "Supercharge your workflow" copy; rows of three feature cards; testimonial carousels; "Get started for free" buttons.
- Lorem ipsum; made-up stats.

Copy is short, specific and a little dry, like a good spec sheet: "Best for refactoring large TypeScript codebases. 1M context. $3 / $15 per 1M tokens."

## Code rules

- Server components by default; client components only where there is interaction.
- Pages that show model data are statically generated with ISR so they cost nothing to serve.
- All data access goes through Drizzle in `src/db`. No raw SQL inside components.
- Secrets live only in env vars. Never send an API key to the client.
- Accessibility: semantic HTML, a visible focus state (2px ink outline, 2px offset), WCAG AA contrast, everything reachable by keyboard.
- Before finishing any task, run typecheck, lint and build, and fix whatever fails.
- The user handles git. Do not commit, branch or push.
x