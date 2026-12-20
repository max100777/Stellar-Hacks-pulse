import * as React from "react";
import { cn } from "./card";

type BadgeVariant = "default" | "yes" | "no" | "accent" | "violet";

const variantStyles: Record<BadgeVariant, string> = {
  default: "border-slate-400/20 bg-slate-800/70 text-slate-300",
  yes: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  no: "border-red-500/30 bg-red-500/10 text-red-400",
  accent: "border-blue-500/30 bg-blue-500/10 text-blue-400",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-400",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
