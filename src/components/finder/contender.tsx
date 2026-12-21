/** Pick, runner-up and budget-pick pieces, shared by the finder result and the task page. */
import type { ReactNode } from "react";

import { PartNumber } from "@/components/ui/part-number";
import { PriceTag } from "@/components/ui/price-tag";
import { SectionLabel } from "@/components/ui/section-label";
import { SplitFlapNumber } from "@/components/ui/split-flap-number";
import { cn } from "@/lib/cn";
import { formatPlanPrice, formatTokens } from "@/lib/format";
import type { FinderCandidate, SourceRef } from "@/lib/home-data";
import { isFreePlan } from "@/lib/recommend";
import { GOOD_BLENDED_PRICE } from "@/lib/site";

export function primarySource(pick: FinderCandidate, sourceBy: Map<string, SourceRef>) {
  const slug = pick.scores[0]?.source ?? pick.speedProvenance?.source ?? pick.priceProvenance?.source ?? pick.modelProvenance.source;
  const source = sourceBy.get(slug);
  return source ? { name: source.name, href: source.url } : { name: slug };
}

export function Contender({
  label,
  model,
  empty,
  className,
}: {
  label: string;
  model: FinderCandidate | null;
  empty: string;
  className?: string;
}) {
  return (
    <section aria-label={label} className={cn("border-t-(length:--rule-ink) border-fg pt-3", className)}>
      <SectionLabel tone="ink">{label}</SectionLabel>
      {model ? (
        <>
          <h3 className="mt-3 font-serif text-d3 text-balance">{model.name}</h3>
          <PartNumber slug={model.slug} size="sm" className="mt-3" />
          <p className="mt-3 text-ui-sm text-pretty">{model.reason}</p>
          {model.tradeoffs ? <p className="mt-2 text-ui-sm text-pretty text-muted">Tradeoff: {model.tradeoffs}</p> : null}
          <dl className="mt-4 grid grid-cols-[auto_1fr] items-baseline border-t border-rule">
            <Stat label="Price">
              <ModelPrice model={model} />
            </Stat>
            <Stat label="Speed">
              {model.outputTokensPerSecond !== null ? (
                <>
                  <SplitFlapNumber value={model.outputTokensPerSecond} decimals={0} />
                  <span className="ml-1 text-muted">tok/s</span>
                </>
              ) : (
                <Pending />
              )}
            </Stat>
            <Stat label="Context">
              {model.contextWindow !== null ? (
                <>
                  {formatTokens(model.contextWindow)}
                  <span className="ml-1 text-muted">tok</span>
                </>
              ) : (
                <Pending />
              )}
            </Stat>
          </dl>
        </>
      ) : (
        <p className="mt-5 font-mono text-mono-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="label border-b border-rule py-2 pr-3 text-muted">{label}</dt>
      <dd className="border-b border-rule py-2 text-right font-mono text-mono-sm">{children}</dd>
    </>
  );
}

function Pending() {
  return <span className="text-muted">pending</span>;
}

/** Token price if sold per token, else the cheapest app plan, else pending. */
export function ModelPrice({ model }: { model: FinderCandidate }) {
  if (model.inputUsdPerMtok !== null && model.outputUsdPerMtok !== null) {
    return (
      <PriceTag
        input={model.inputUsdPerMtok}
        output={model.outputUsdPerMtok}
        goodBelow={GOOD_BLENDED_PRICE}
        size="sm"
      />
    );
  }
  const plan = model.plans.find(isFreePlan) ?? model.plans[0];
  if (plan) {
    return isFreePlan(plan) ? (
      <span className="inline-flex items-center gap-1.5 border border-good px-1.5 py-0.5">
        <span aria-hidden className="size-1.5 bg-good" />
        Free in {plan.app}
      </span>
    ) : (
      <span>
        {formatPlanPrice(plan)} in {plan.app} {plan.plan}
      </span>
    );
  }
  return <Pending />;
}
