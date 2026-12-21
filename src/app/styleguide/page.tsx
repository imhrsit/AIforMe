import type { Metadata } from "next";

import { TaskFinder } from "@/components/finder/task-finder";
import { CompareTable } from "@/components/model/compare-table";
import { ModelDatasheet, NewStamp, PlansTable, RankList } from "@/components/model/model-sheet";
import { PriceHistoryChart } from "@/components/model/price-history-chart";
import { OutputMarkdown } from "@/components/task/output-markdown";
import { OutputsViewer, type ViewerPrompt } from "@/components/task/outputs-viewer";
import { RankingTable } from "@/components/task/ranking-table";
import { buttonClasses, Button } from "@/components/ui/button";
import { Datasheet } from "@/components/ui/datasheet";
import { Kbd } from "@/components/ui/kbd";
import { PartNumber } from "@/components/ui/part-number";
import { blendedPrice, PriceTag } from "@/components/ui/price-tag";
import { Rule } from "@/components/ui/rule";
import { ScoreBar, ScoreBarGroup } from "@/components/ui/score-bar";
import { SectionLabel } from "@/components/ui/section-label";
import { SentenceSelect } from "@/components/ui/sentence-select";
import { SplitFlapNumber } from "@/components/ui/split-flap-number";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Ticker } from "@/components/ui/ticker";
import { Verdict } from "@/components/ui/verdict";
import { cn } from "@/lib/cn";
import { COLOR_ROLES, contrastRatio, MOTION, SPACING_STEPS, TYPE_SCALE, type Edition } from "@/lib/design-tokens";
import { extractCode } from "@/lib/diff";
import { formatDate, formatUsd } from "@/lib/format";
import { standing } from "@/lib/standing";
import { approxTokens, countWords } from "@/lib/text-stats";

import { GRID, GridOverlay, Plates, Section } from "./_components/layout";
import { Replay } from "./_components/replay";
import {
  BUDGET_OPTIONS,
  COMPARE_MODELS,
  CONTEXT_OPTIONS,
  DATASHEET_ROWS,
  DATASHEET_SOURCES,
  FINDER_SOURCES,
  FINDER_TASKS,
  PRICES,
  RANKING_BENCHMARKS,
  RANKING_ROWS,
  SPECIMEN_DATE,
  SPECIMEN_PROMPTS,
  SWE_BENCH,
  TASK_OPTIONS,
  TICKER_ITEMS,
} from "./_data";

export const metadata: Metadata = {
  title: "Styleguide",
  description: "The Datasheet: tokens and primitives for AIforMe, in paper and night edition.",
  robots: { index: false, follow: true },
};

const CONTENTS = [
  ["tokens", "Tokens"],
  ["rule", "Rule"],
  ["section-label", "SectionLabel"],
  ["ticker", "Ticker"],
  ["datasheet", "Datasheet"],
  ["score-bar", "ScoreBar"],
  ["part-number", "PartNumber"],
  ["price-tag", "PriceTag"],
  ["verdict", "Verdict"],
  ["sentence-select", "SentenceSelect"],
  ["split-flap-number", "SplitFlapNumber"],
  ["kbd", "Kbd"],
  ["button", "Button"],
  ["theme-toggle", "ThemeToggle"],
  ["task-finder", "TaskFinder"],
  ["outputs-viewer", "OutputsViewer"],
  ["ranking-table", "RankingTable"],
  ["price-history", "PriceHistoryChart"],
  ["model-sheet", "Model sheet"],
  ["compare-table", "CompareTable"],
] as const;

const PRICE_THRESHOLD = 1;

const VIEWER_PROMPTS: ViewerPrompt[] = SPECIMEN_PROMPTS.map((p) => ({
  key: p.key,
  title: p.title,
  body: p.body,
  outputs: p.samples.map((s) => ({
    slug: s.slug,
    name: s.name,
    capturedVia: s.capturedVia,
    generatedAt: s.generatedAt,
    words: countWords(s.output),
    tokens: s.outputTokens ?? approxTokens(s.output),
    tokensExact: s.outputTokens !== null,
    code: extractCode(s.output, s.format),
    body: <OutputMarkdown source={s.output} format={s.format} />,
  })),
}));

export default function StyleguidePage() {
  return (
    <div className="relative mx-auto max-w-[90rem] px-4 pb-24 md:px-8">
      <GridOverlay />

      <main id="main" tabIndex={-1} className="relative outline-none">
        {/* Masthead */}
        <header className="flex items-center justify-between gap-4 border-b border-fg py-3">
          <p className="flex items-baseline gap-3">
            <span className="font-mono text-mono font-semibold">AIforMe</span>
            <span className="label text-muted">Styleguide</span>
          </p>
          <ThemeToggle />
        </header>

        {/* Title block */}
        <div className={cn(GRID, "gap-y-6 pt-24")}>
          <div className="col-span-4 md:col-span-8">
            <SectionLabel tone="ink">Design system · Rev. A</SectionLabel>
            <h1 className="mt-4 font-serif text-[2.75rem] leading-none tracking-[-0.015em] md:text-d1">The Datasheet</h1>
            <p className="mt-5 max-w-[56ch] text-ui text-pretty">
              Tokens and primitives for AIforMe. Every specimen is printed twice: paper edition on the left, night
              edition on the right. Square corners, hairline rules, numbers in mono.
            </p>
          </div>
          <dl className="col-span-4 grid grid-cols-[auto_1fr] content-end gap-x-4 gap-y-1 border-t border-fg pt-3 md:col-span-4">
            {[
              ["Revision", "A"],
              ["Printed", formatDate(SPECIMEN_DATE)],
              ["Primitives", "13"],
              ["Grid", "12 col · 24 px gutter"],
              ["Base unit", "4 px"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="label py-1 text-muted">{k}</dt>
                <dd className="py-1 text-right font-mono text-mono">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className={cn(GRID, "mt-10 gap-y-6")}>
          <nav aria-label="Contents" className="col-span-4 md:col-span-8">
            <SectionLabel as="h2" className="mb-2">
              Contents
            </SectionLabel>
            <ol className="grid grid-cols-2 gap-x-6 border-t border-rule sm:grid-cols-3 lg:grid-cols-4">
              {CONTENTS.map(([id, name], i) => (
                <li key={id} className="border-b border-rule">
                  <a href={`#${id}`} className="flex items-baseline gap-2 py-1.5 text-ui-sm hover:underline">
                    <span className="w-6 font-mono text-mono-sm text-muted">§{i + 1}</span>
                    {name}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <aside
            id="specimen-note"
            className="col-span-4 self-start border border-fg bg-bg p-3 md:col-span-4"
            aria-label="About the data on this page"
          >
            <SectionLabel tone="ink">Note: specimen data</SectionLabel>
            <p className="mt-2 text-ui-sm">
              Providers, models and figures on this page are fictional, for layout only. Real pages show sourced,
              dated numbers.
            </p>
          </aside>
        </div>

        {/* §1 Tokens */}
        <Section
          id="tokens"
          n={1}
          title="Tokens"
          file="src/app/globals.css"
          summary="Colour roles are CSS variables, so any subtree can switch edition with data-theme. Tailwind's default palette, radii and shadows are removed: only these values exist."
        >
          <SectionLabel className="mb-3">Fig. 1 · Colour roles, contrast against the ground</SectionLabel>
          <Plates fig={1}>{(edition) => <Swatches edition={edition} />}</Plates>

          <SectionLabel className="mt-10 mb-3">Fig. 2 · Type scale</SectionLabel>
          <div className="border-t border-fg">
            {TYPE_SCALE.map((t) => (
              <div key={t.token} className={cn(GRID, "items-baseline gap-y-1 border-b border-rule py-3")}>
                <p className="col-span-4 flex gap-3 font-mono text-mono-sm text-muted md:col-span-2">
                  <span className="text-fg">{t.token}</span>
                  <span>
                    {t.family} {t.size}
                  </span>
                </p>
                <p
                  className={cn(
                    "col-span-4 min-w-0 md:col-span-10",
                    t.family === "serif" && "font-serif break-words",
                    t.family === "mono" && "font-mono",
                    t.token === "text-d1" && "text-d3 md:text-d1",
                    t.token === "text-d2" && "text-d3 md:text-d2",
                    t.token === "text-d3" && "text-d3",
                    t.token === "text-ui" && "text-ui",
                    t.token === "text-ui-sm" && "text-ui-sm",
                    t.token === "text-mono" && "text-mono",
                    t.token === "text-mono-sm" && "text-mono-sm",
                    t.token === "label" && "label",
                  )}
                >
                  {t.sample}
                </p>
              </div>
            ))}
          </div>

          <div className={cn(GRID, "mt-10 gap-y-10")}>
            <div className="col-span-4 md:col-span-6">
              <SectionLabel className="mb-3">Fig. 3 · Spacing, 4 px base</SectionLabel>
              <ol className="border-t border-fg">
                {SPACING_STEPS.map((step) => (
                  <li key={step} className="grid grid-cols-[4rem_4rem_1fr] items-center border-b border-rule py-1.5">
                    <span className="font-mono text-mono-sm">{step}</span>
                    <span className="text-right font-mono text-mono-sm text-muted">{step * 4} px</span>
                    <span className="ml-4 block h-2 bg-fg" style={{ width: step * 4 }} />
                  </li>
                ))}
              </ol>
            </div>
            <div className="col-span-4 md:col-span-6">
              <SectionLabel className="mb-3">Fig. 4 · Rules, shape, motion</SectionLabel>
              <table className="w-full border-collapse border-t border-fg">
                <caption className="sr-only">Rule weights, corner radius and motion durations</caption>
                <tbody className="text-ui-sm">
                  <tr className="border-b border-rule">
                    <th scope="row" className="py-2 text-left font-normal">
                      Hairline
                    </th>
                    <td className="w-1/2 py-2">
                      <span className="block h-px bg-rule" />
                    </td>
                    <td className="py-2 text-right font-mono text-mono-sm">1 px</td>
                  </tr>
                  <tr className="border-b border-rule">
                    <th scope="row" className="py-2 text-left font-normal">
                      Ink rule
                    </th>
                    <td className="py-2">
                      <span className="block h-[3px] bg-fg" />
                    </td>
                    <td className="py-2 text-right font-mono text-mono-sm">3 px</td>
                  </tr>
                  <tr className="border-b border-rule">
                    <th scope="row" className="py-2 text-left font-normal">
                      Radius
                    </th>
                    <td className="py-2 text-muted">Square everywhere; inputs at most 2 px</td>
                    <td className="py-2 text-right font-mono text-mono-sm">0</td>
                  </tr>
                  {MOTION.map((m) => (
                    <tr key={m.token} className="border-b border-rule">
                      <th scope="row" className="py-2 text-left font-normal">
                        <code className="font-mono text-mono-sm">{m.token}</code>
                      </th>
                      <td className="py-2 text-muted">{m.use}</td>
                      <td className="py-2 text-right font-mono text-mono-sm">{m.ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-ui-sm text-muted">
                Ease-out, no bounce. Under reduced motion, rules and bars render drawn, numbers render settled and the
                tape becomes a list.
              </p>
            </div>
          </div>
        </Section>

        {/* §2 Rule */}
        <Section
          id="rule"
          n={2}
          title="Rule"
          file="src/components/ui/rule.tsx"
          summary="Sections are separated by rules, not cards. Hairline between rows, 3 px ink between sections. Draws left to right on mount."
        >
          <Plates fig={5}>
            {() => (
              <div className="space-y-8">
                <Rule />
                <Rule weight="ink" />
                <Rule weight="ink" label="§2 Pricing" aside="Fig. 3" />
                <Rule label="Table 4 · Speed" />
              </div>
            )}
          </Plates>
        </Section>

        {/* §3 SectionLabel */}
        <Section
          id="section-label"
          n={3}
          title="SectionLabel"
          file="src/components/ui/section-label.tsx"
          summary="Small-caps mono margin label. Graphite by default, ink when the label carries the meaning."
        >
          <Plates fig={6}>
            {() => (
              <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <SectionLabel>Fig. 1</SectionLabel>
                <SectionLabel tone="ink">§2 Pricing</SectionLabel>
                <SectionLabel>Table 4 · Speed</SectionLabel>
                <SectionLabel tone="ink">The pick</SectionLabel>
                <SectionLabel>As of 20 Dec 2026</SectionLabel>
                <SectionLabel tone="ink">Context · 1M tok</SectionLabel>
              </div>
            )}
          </Plates>
        </Section>

        {/* §4 Ticker */}
        <Section
          id="ticker"
          n={4}
          title="Ticker"
          file="src/components/ui/ticker.tsx"
          summary="Tape of launches and price changes. Pauses on hover and with the Pause button. With reduced motion it is a static list. The blinking square is the site's one live dot."
        >
          <Plates fig={7} layout="stack">
            {() => <Ticker items={TICKER_ITEMS} />}
          </Plates>
        </Section>

        {/* §5 Datasheet */}
        <Section
          id="datasheet"
          n={5}
          title="Datasheet"
          file="src/components/ui/datasheet.tsx"
          summary="Two-column spec table. Values in mono, right-aligned, units in graphite. Superscript markers link to the sources list, which carries the as-of date."
        >
          <Plates fig={8}>
            {(edition) => (
              <>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
                  <PartNumber slug="meridian/orion-4-pro" />
                  <SectionLabel>Rev. 2026-12-20</SectionLabel>
                </div>
                <Datasheet
                  id={`ds-${edition}`}
                  caption="Specifications for meridian/orion-4-pro"
                  rows={DATASHEET_ROWS}
                  sources={DATASHEET_SOURCES}
                />
              </>
            )}
          </Plates>
        </Section>

        {/* §6 ScoreBar */}
        <Section
          id="score-bar"
          n={6}
          title="ScoreBar"
          file="src/components/ui/score-bar.tsx"
          summary="Thin 0–100 bar with the number in mono. In a group, only the top value takes vermilion; ties share it."
        >
          <Plates fig={9}>
            {() => (
              <div className="space-y-8">
                <ScoreBarGroup
                  caption="SWE-bench Verified · % resolved"
                  items={SWE_BENCH.map((s) => ({
                    key: s.key,
                    value: s.value,
                    label: <PartNumber slug={s.slug} size="sm" />,
                  }))}
                />
                <div>
                  <SectionLabel className="mb-3">Single, no label</SectionLabel>
                  <ScoreBar value={64.5} />
                </div>
              </div>
            )}
          </Plates>
        </Section>

        {/* §7 PartNumber */}
        <Section
          id="part-number"
          n={7}
          title="PartNumber"
          file="src/components/ui/part-number.tsx"
          summary="A model slug set like a component part number. Vendor prefix in graphite, part in ink, boxed in 1 px ink."
        >
          <Plates fig={10}>
            {() => (
              <div className="flex flex-wrap items-center gap-3">
                <PartNumber slug="meridian/orion-4-pro" />
                <PartNumber slug="kestrel/k3-70b-instruct" />
                <PartNumber slug="halcyon/hx-2.5" size="sm" />
                <PartNumber slug="osprey/glide-1-flash" size="sm" />
                <PartNumber slug="local-model-q4" size="sm" />
              </div>
            )}
          </Plates>
        </Section>

        {/* §8 PriceTag */}
        <Section
          id="price-tag"
          n={8}
          title="PriceTag"
          file="src/components/ui/price-tag.tsx"
          summary={
            <>
              Input / output per 1M tokens. Marked good below a threshold on the blended price (3 in : 1 out). Here the
              threshold is {formatUsd(PRICE_THRESHOLD)}. The good state is a green frame and square, because green text
              at this size would fail AA.
            </>
          }
        >
          <Plates fig={11}>
            {() => (
              <table className="w-full border-collapse border-t border-fg">
                <caption className="sr-only">Prices with blended price</caption>
                <thead>
                  <tr className="border-b border-rule">
                    <th scope="col" className="label py-2 text-left font-normal text-muted">
                      Model
                    </th>
                    <th scope="col" className="label hidden py-2 text-right font-normal text-muted lg:table-cell">
                      Price
                    </th>
                    <th scope="col" className="label hidden py-2 text-right font-normal text-muted xl:table-cell">
                      Blended
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PRICES.map((p) => (
                    <tr key={p.slug} className="border-b border-rule">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        <PartNumber slug={p.slug} size="sm" />
                        {/* Phones: price stacks under the part number. Only one copy is ever displayed. */}
                        <div className="mt-1.5 -ml-1.5 lg:hidden">
                          <PriceTag input={p.input} output={p.output} goodBelow={PRICE_THRESHOLD} size="sm" />
                        </div>
                      </th>
                      <td className="hidden py-2 text-right lg:table-cell">
                        <PriceTag input={p.input} output={p.output} goodBelow={PRICE_THRESHOLD} size="sm" />
                      </td>
                      <td className="hidden py-2 pl-3 text-right font-mono text-mono-sm text-muted xl:table-cell">
                        {formatUsd(blendedPrice(p.input, p.output))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Plates>
        </Section>

        {/* §9 Verdict */}
        <Section
          id="verdict"
          n={9}
          title="Verdict"
          file="src/components/ui/verdict.tsx"
          summary="The verdict set as a newspaper headline. Kicker, serif headline, one-line deck, byline with the update date and the data source. Vermilion marks it as the verdict."
        >
          <Plates fig={12}>
            {() => (
              <Verdict
                kicker="The pick · Refactoring"
                headline="Orion 4 Pro, for refactors that span the whole repo"
                deck="Best for refactoring large TypeScript codebases. 1M context. $3 / $15 per 1M tokens."
                updated={SPECIMEN_DATE}
                source={{ name: "Benchmark run (specimen)", href: "#specimen-note" }}
              >
                <dl className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[6.5rem_1fr] sm:gap-y-2 border-t border-rule pt-3 text-ui-sm">
                  <dt className="label pt-1 text-muted">Runner-up</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <PartNumber slug="halcyon/hx-2.5" size="sm" />
                    <span className="text-muted">2.4 pts behind, a third of the price</span>
                  </dd>
                  <dt className="label pt-1 text-muted">Budget pick</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <PartNumber slug="meridian/orion-4-mini" size="sm" />
                    <PriceTag input={0.25} output={1.25} goodBelow={PRICE_THRESHOLD} size="sm" />
                  </dd>
                </dl>
              </Verdict>
            )}
          </Plates>
        </Section>

        {/* §10 SentenceSelect */}
        <Section
          id="sentence-select"
          n={10}
          title="SentenceSelect"
          file="src/components/ui/sentence-select.tsx"
          summary="An inline dropdown inside a sentence, on the WAI-ARIA select-only combobox pattern. Focus stays on the trigger; the list follows with aria-activedescendant."
        >
          <Plates fig={13}>
            {() => (
              <>
                <p className="font-serif text-[1.75rem] leading-[1.35] md:text-d3 md:leading-[1.3]">
                  I need a model for <SentenceSelect label="Task" options={TASK_OPTIONS} defaultValue="refactoring" />,
                  with at least <SentenceSelect label="Context window" options={CONTEXT_OPTIONS} defaultValue="1000000" />{" "}
                  tokens of context, under{" "}
                  <SentenceSelect label="Output price limit" options={BUDGET_OPTIONS} defaultValue="15" /> per 1M output
                  tokens.
                </p>
                <dl className="mt-6 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 border-t border-rule pt-3 text-ui-sm text-muted">
                  <dt className="flex gap-1">
                    <Kbd>↑</Kbd>
                    <Kbd>↓</Kbd>
                  </dt>
                  <dd>Open, then move through options</dd>
                  <dt className="flex gap-1">
                    <Kbd>Enter</Kbd>
                    <Kbd>Tab</Kbd>
                  </dt>
                  <dd>Choose. Tab also moves to the next slot</dd>
                  <dt className="flex gap-1">
                    <Kbd>Esc</Kbd>
                  </dt>
                  <dd>Close without changing</dd>
                  <dt className="flex gap-1">
                    <Kbd>a</Kbd>
                    <Kbd>–</Kbd>
                    <Kbd>z</Kbd>
                  </dt>
                  <dd>Jump to an option by its first letters</dd>
                </dl>
              </>
            )}
          </Plates>
        </Section>

        {/* §11 SplitFlapNumber */}
        <Section
          id="split-flap-number"
          n={11}
          title="SplitFlapNumber"
          file="src/components/ui/split-flap-number.tsx"
          summary="Flips digit by digit, left to right, on mount. Every character is one mono cell wide, so the width is reserved and nothing shifts."
        >
          <Plates fig={14}>
            {() => (
              <Replay>
                <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-4">
                  <dt className="text-ui-sm">Context window</dt>
                  <dd className="text-right text-d3 leading-none">
                    <SplitFlapNumber value={1000000} />
                  </dd>
                  <dt className="text-ui-sm">Output speed, tok/s</dt>
                  <dd className="text-right text-d3 leading-none">
                    <SplitFlapNumber value={78.4} decimals={1} />
                  </dd>
                  <dt className="text-ui-sm">Output price, board</dt>
                  <dd className="text-right text-d3 leading-none">
                    <SplitFlapNumber value={15} decimals={2} prefix="$" variant="board" />
                  </dd>
                </dl>
              </Replay>
            )}
          </Plates>
        </Section>

        {/* §12 Kbd */}
        <Section
          id="kbd"
          n={12}
          title="Kbd"
          file="src/components/ui/kbd.tsx"
          summary="Keyboard hint. The site is keyboard first; these are its shortcuts."
        >
          <Plates fig={15}>
            {() => (
              <table className="w-full border-collapse border-t border-fg">
                <caption className="sr-only">Keyboard shortcuts</caption>
                <tbody className="text-ui-sm">
                  {(
                    [
                      [["/"], "Focus the task finder"],
                      [["⌘", "K"], "Command palette (Ctrl K elsewhere)"],
                      [["↑", "↓"], "Move through results"],
                      [["c"], "Add the model to compare"],
                      [["Esc"], "Close a popover or palette"],
                    ] as const
                  ).map(([keys, what]) => (
                    <tr key={what} className="border-b border-rule">
                      <th scope="row" className="w-28 py-2 text-left font-normal">
                        <span className="flex gap-1">
                          {keys.map((k) => (
                            <Kbd key={k}>{k}</Kbd>
                          ))}
                        </span>
                      </th>
                      <td className="py-2">{what}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Plates>
        </Section>

        {/* §13 Button */}
        <Section
          id="button"
          n={13}
          title="Button"
          file="src/components/ui/button.tsx"
          summary="Two variants only: solid ink and underlined text. Square. buttonClasses() styles a link the same way."
        >
          <Plates fig={16}>
            {() => (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Button>Compare 3 models</Button>
                  <Button variant="text">View all sources</Button>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Button disabled>Compare</Button>
                  <span className="inline-flex items-center gap-2">
                    <Button variant="text">Add to compare</Button>
                    <Kbd>c</Kbd>
                  </span>
                  <a href="#datasheet" className={buttonClasses("text")}>
                    Open datasheet
                  </a>
                </div>
              </div>
            )}
          </Plates>
        </Section>

        {/* §14 ThemeToggle */}
        <Section
          id="theme-toggle"
          n={14}
          title="ThemeToggle"
          file="src/components/ui/theme-toggle.tsx"
          summary="Switches the page between paper and night edition. The choice is saved; with none saved, the OS setting decides. An inline script applies it before first paint, so there is no flash."
        >
          <Plates fig={17}>
            {() => (
              <div className="flex flex-wrap items-center gap-4">
                <ThemeToggle />
                <span className="text-ui-sm text-muted">Both plates control the whole page.</span>
              </div>
            )}
          </Plates>
        </Section>

        {/* §15 TaskFinder */}
        <Section
          id="task-finder"
          n={15}
          title="TaskFinder"
          file="src/components/finder/task-finder.tsx"
          summary="The homepage finder, composed from the primitives above, on specimen data. Defaults are refactoring, quality, free, so the editorial pick is pushed out by the budget. Try speed, then image generation for the empty state."
        >
          <Plates fig={18} layout="stack">
            {(edition) => (
              <TaskFinder
                tasks={FINDER_TASKS}
                sources={FINDER_SOURCES}
                syncUrl={false}
                shortcuts={false}
                idPrefix={`specimen-${edition}`}
              />
            )}
          </Plates>
        </Section>

        {/* §16 OutputsViewer */}
        <Section
          id="outputs-viewer"
          n={16}
          title="OutputsViewer"
          file="src/components/task/outputs-viewer.tsx"
          summary="Same prompt, two or three models, side by side. Markdown and Shiki highlighting are rendered on the server in palette colours. Columns scroll together; Diff marks lines that differ from the first column. Under 768px the columns become a swipeable strip."
        >
          <Plates fig={19} layout="stack">
            {() => <OutputsViewer prompts={VIEWER_PROMPTS} />}
          </Plates>
        </Section>

        {/* §17 RankingTable */}
        <Section
          id="ranking-table"
          n={17}
          title="RankingTable"
          file="src/components/task/ranking-table.tsx"
          summary="Every published model for a task. Headers are buttons: click or press Enter to sort, again to reverse. Missing values sort last. Press c on a row to add the model to compare."
        >
          <Plates fig={20} layout="stack">
            {() => <RankingTable rows={RANKING_ROWS} benchmarks={RANKING_BENCHMARKS} caption="Specimen ranking for refactoring" />}
          </Plates>
        </Section>

        {/* §18 PriceHistoryChart */}
        <Section
          id="price-history"
          n={18}
          title="PriceHistoryChart"
          file="src/components/model/price-history-chart.tsx"
          summary="Hand-built SVG step chart. Each price holds until the next reading; the last holds to the edition date. Output in ink, input in dashed graphite. The readings are repeated in a table for screen readers."
        >
          <Plates fig={21}>
            {() => (
              <div className="space-y-8">
                <PriceHistoryChart readings={COMPARE_MODELS[0].priceHistory} until={SPECIMEN_DATE} source="Provider price list (specimen)" />
                <PriceHistoryChart readings={COMPARE_MODELS[0].priceHistory.slice(-1)} until={SPECIMEN_DATE} />
              </div>
            )}
          </Plates>
        </Section>

        {/* §19 Model sheet */}
        <Section
          id="model-sheet"
          n={19}
          title="Model sheet"
          file="src/components/model/model-sheet.tsx"
          summary="The model page's parts: NEW stamp under 14 days, BEST FOR and AVOID FOR, the datasheet with every figure's source, and plans in USD and INR."
        >
          <Plates fig={22} layout="stack">
            {() => {
              const model = COMPARE_MODELS[0];
              const { best, avoid } = standing(model.ranks);
              return (
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                  <div className="space-y-8">
                    <p className="flex items-center gap-3">
                      <span className="font-serif text-d3">{model.name}</span>
                      <NewStamp />
                    </p>
                    <RankList title="Best for" ranks={best} empty="Not in the top three for any task yet." />
                    <RankList title="Avoid for" ranks={avoid} empty="Not in the bottom third of any shortlist." />
                    <PlansTable plans={model.plans} />
                  </div>
                  <ModelDatasheet model={model} sources={FINDER_SOURCES} />
                </div>
              );
            }}
          </Plates>
        </Section>

        {/* §20 CompareTable */}
        <Section
          id="compare-table"
          n={20}
          title="CompareTable"
          file="src/components/model/compare-table.tsx"
          summary="Up to three models in aligned datasheet columns. A small vermilion tick marks the better value in each row, only when at least two models have one."
        >
          <Plates fig={23} layout="stack">
            {() => <CompareTable models={COMPARE_MODELS} removeHref={() => "#compare-table"} />}
          </Plates>
        </Section>

        {/* Colophon */}
        <footer className="mt-24">
          <Rule weight="ink" />
          <div className={cn(GRID, "mt-3 gap-y-3 text-ui-sm text-muted")}>
            <p className="label col-span-4 text-fg md:col-span-3">Colophon</p>
            <p className="col-span-4 md:col-span-6">
              Headlines in Instrument Serif. Interface in Geist. Figures in JetBrains Mono with tabular numerals. Paper{" "}
              <code className="font-mono text-mono-sm text-fg">#F3F0E8</code>, ink{" "}
              <code className="font-mono text-mono-sm text-fg">#111111</code>.
            </p>
            <p className="col-span-4 md:col-span-3 md:text-right">
              <a href="#tokens" className="text-fg underline underline-offset-2">
                Back to §1
              </a>
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}

function Swatches({ edition }: { edition: Edition }) {
  const ground = COLOR_ROLES.find((c) => c.role === "bg")!.hex[edition];

  return (
    <table className="w-full border-collapse border-t border-fg">
      <caption className="sr-only">Colour roles in the {edition} edition</caption>
      <thead>
        <tr className="border-b border-rule">
          <th scope="col" className="label py-2 text-left font-normal text-muted">
            Role
          </th>
          <th scope="col" className="label py-2 text-right font-normal text-muted">
            Hex
          </th>
          <th scope="col" className="label py-2 text-right font-normal text-muted">
            Contrast
          </th>
        </tr>
      </thead>
      <tbody>
        {COLOR_ROLES.map((c) => {
          const hex = c.hex[edition];
          const ratio = c.role === "bg" ? null : contrastRatio(hex, ground);
          const grade = ratio === null ? "Ground" : ratio >= 4.5 ? "AA text" : ratio >= 3 ? "Large, marks" : "Rules only";
          return (
            <tr key={c.role} className="border-b border-rule align-top">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                <span className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-0.5 size-6 shrink-0 border border-fg"
                    style={{ backgroundColor: hex }}
                  />
                  <span>
                    <span className="block text-ui-sm">{c.name}</span>
                    <span className="block text-ui-sm text-muted">{c.use}</span>
                  </span>
                </span>
              </th>
              <td className="py-2 text-right font-mono text-mono-sm">{hex}</td>
              <td className="py-2 pl-3 text-right whitespace-nowrap">
                <span className="block font-mono text-mono-sm">{ratio === null ? "—" : `${ratio.toFixed(2)}:1`}</span>
                <span className="label mt-1 block text-muted">{grade}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
