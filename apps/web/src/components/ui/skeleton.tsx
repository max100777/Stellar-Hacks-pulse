import { cn } from "@/components/ui/card";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-800/70", className)} />;
}
