import { cn } from "@/lib/cn";
import { formatUsd } from "@/lib/format";

type PriceTagProps = {
  /** USD per 1M input tokens. */
  input: number;
  /** USD per 1M output tokens. */
  output: number;
  /**
   * Marks the price as good when the blended price (3 input : 1 output, the
   * Artificial Analysis convention) is under this many USD per 1M tokens.
   */
  goodBelow?: number;
  size?: "sm" | "md";
  className?: string;
};

export function blendedPrice(input: number, output: number): number {
  return (3 * input + output) / 4;
}

/**
 * "$3.00 / $15.00 per 1M tok". The good state is a green frame and square,
 * not green text: the green is under 4.5:1 on paper for 13px type.
 */
export function PriceTag({ input, output, goodBelow, size = "md", className }: PriceTagProps) {
  const free = input === 0 && output === 0;
  const good = free || (goodBelow !== undefined && blendedPrice(input, output) < goodBelow);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap border px-1.5 py-0.5 font-mono leading-none",
        size === "sm" ? "text-mono-sm" : "text-mono",
        good ? "border-good" : "border-transparent",
        className,
      )}
    >
      {good ? <span aria-hidden className="size-1.5 shrink-0 bg-good" /> : null}
      {free ? (
        <span className="font-medium">Free</span>
      ) : (
        <>
          <span>
            <span className="sr-only">Input </span>
            {formatUsd(input)}
          </span>
          <span className="text-muted" aria-hidden>
            /
          </span>
          <span>
            <span className="sr-only">, output </span>
            {formatUsd(output)}
          </span>
          <span className="text-muted">per 1M tok</span>
        </>
      )}
      {good && !free ? <span className="sr-only">, good price</span> : null}
    </span>
  );
}
