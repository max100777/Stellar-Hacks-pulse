import * as React from "react";
import { cn } from "./card";

type ButtonVariant = "primary" | "secondary" | "yes" | "no" | "ghost";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-500 border border-blue-500/40",
  secondary:
    "bg-[#121b31] text-slate-100 hover:bg-slate-800 border border-slate-400/20",
  yes: "bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/40",
  no: "bg-red-600/20 text-red-400 hover:bg-red-600/30 border border-red-500/40",
  ghost: "bg-transparent text-slate-300 hover:bg-slate-800/60",
};

export function Button({
  className,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
