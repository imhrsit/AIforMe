import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export type ButtonVariant = "solid" | "text";

const VARIANTS: Record<ButtonVariant, string> = {
  solid:
    "h-9 border border-fg bg-fg px-4 text-bg hover:bg-bg hover:text-fg active:translate-y-px disabled:hover:bg-fg disabled:hover:text-bg",
  text: "h-9 px-0 text-fg underline decoration-1 underline-offset-4 hover:decoration-2",
};

/** Class string for either variant, for links that should look like buttons. */
export function buttonClasses(variant: ButtonVariant = "solid", className?: string): string {
  return cn(
    "inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-ui-sm font-medium transition-[color,background-color,text-decoration-thickness,translate] duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:opacity-45",
    VARIANTS[variant],
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({ variant = "solid", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, className)} {...props} />;
}
