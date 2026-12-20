/**
 * Specimen data for the styleguide. Every provider, model and figure here is
 * fictional, so no real model is ever shown next to an invented number.
 */
import type { DatasheetRow, DatasheetSource } from "@/components/ui/datasheet";
import type { SentenceOption } from "@/components/ui/sentence-select";
import type { TickerItem } from "@/components/ui/ticker";

export const SPECIMEN_DATE = "2026-12-20";

export const TICKER_ITEMS: TickerItem[] = [
  { id: "t1", kind: "price", slug: "halcyon/hx-2.5", text: "$12.00 → $10.00 out", direction: "down", at: "2026-12-19" },
  { id: "t2", kind: "launch", slug: "meridian/orion-4-pro", text: "1M ctx · $3.00 / $15.00", at: "2026-12-18" },
  { id: "t3", kind: "price", slug: "meridian/orion-4-mini", text: "$0.30 → $0.25 in", direction: "down", at: "2026-12-17" },
  { id: "t4", kind: "launch", slug: "kestrel/k3-70b-instruct", text: "Open weights · 128K ctx", at: "2026-12-16" },
  { id: "t5", kind: "price", slug: "osprey/glide-1-flash", text: "$0.25 → $0.30 out", direction: "up", at: "2026-12-15" },
  { id: "t6", kind: "launch", slug: "halcyon/hx-2.5", text: "400K ctx · $1.25 / $12.00", at: "2026-12-12" },
];

export const DATASHEET_SOURCES: DatasheetSource[] = [
  { name: "Provider model card (specimen)", href: "#specimen-note", asOf: "2026-12-18" },
  { name: "Provider price list (specimen)", asOf: "2026-12-18" },
  { name: "Benchmark run (specimen)", asOf: SPECIMEN_DATE, note: "Median of 5 runs" },
];

export const DATASHEET_ROWS: DatasheetRow[] = [
  { group: "Context" },
  { label: "Context window", value: "1,000,000", unit: "tok", source: 1 },
  { label: "Max output", value: "128,000", unit: "tok", source: 1 },
  { group: "Pricing" },
  { label: "Input", value: "$3.00", unit: "/ 1M tok", source: 2 },
  { label: "Output", value: "$15.00", unit: "/ 1M tok", source: 2 },
  { label: "Cached input", value: "$0.30", unit: "/ 1M tok", source: 2 },
  { group: "Speed" },
  { label: "Output speed", value: "78.4", unit: "tok/s", source: 3 },
  { label: "Time to first token", value: "0.62", unit: "s", source: 3 },
  { group: "Benchmarks" },
  { label: "SWE-bench Verified", value: "74.2", unit: "%", source: 3 },
  { label: "GPQA Diamond", value: "81.0", unit: "%", source: 3 },
  { group: "Model" },
  { label: "Released", value: "04 NOV 2026", source: 1 },
  { label: "Weights", value: "Closed", source: 1 },
];

export const SWE_BENCH = [
  { key: "orion-4-pro", slug: "meridian/orion-4-pro", value: 74.2 },
  { key: "hx-2.5", slug: "halcyon/hx-2.5", value: 71.8 },
  { key: "orion-4-mini", slug: "meridian/orion-4-mini", value: 61.3 },
  { key: "k3-70b", slug: "kestrel/k3-70b-instruct", value: 52.6 },
  { key: "glide-1-flash", slug: "osprey/glide-1-flash", value: 48.9 },
];

export const PRICES = [
  { slug: "meridian/orion-4-pro", input: 3, output: 15 },
  { slug: "halcyon/hx-2.5", input: 1.25, output: 10 },
  { slug: "meridian/orion-4-mini", input: 0.25, output: 1.25 },
  { slug: "osprey/glide-1-flash", input: 0.075, output: 0.3 },
  { slug: "kestrel/k3-8b", input: 0, output: 0 },
];

/** Same order and slugs as the tasks table seed. */
export const TASK_OPTIONS: SentenceOption[] = [
  { value: "coding", label: "coding" },
  { value: "refactoring", label: "refactoring" },
  { value: "debugging", label: "debugging" },
  { value: "writing", label: "writing" },
  { value: "editing", label: "editing" },
  { value: "image-generation", label: "image generation" },
  { value: "ui-design", label: "UI design" },
  { value: "data-analysis", label: "data analysis" },
  { value: "long-documents", label: "long documents" },
  { value: "agents", label: "agents" },
];

export const CONTEXT_OPTIONS: SentenceOption[] = [
  { value: "32000", label: "32K", detail: "32,000" },
  { value: "128000", label: "128K", detail: "128,000" },
  { value: "200000", label: "200K", detail: "200,000" },
  { value: "400000", label: "400K", detail: "400,000" },
  { value: "1000000", label: "1M", detail: "1,000,000" },
];

export const BUDGET_OPTIONS: SentenceOption[] = [
  { value: "1", label: "$1", detail: "per 1M out" },
  { value: "5", label: "$5", detail: "per 1M out" },
  { value: "15", label: "$15", detail: "per 1M out" },
  { value: "30", label: "$30", detail: "per 1M out" },
  { value: "75", label: "$75", detail: "per 1M out" },
];
