import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type KbdProps = {
  children: ReactNode;
  className?: string;
};

/** One key. Compose several for a chord: <Kbd>⌘</Kbd><Kbd>K</Kbd>. */
export function Kbd({ children, className }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center border border-muted px-1 font-mono text-mono-sm leading-none text-fg",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
