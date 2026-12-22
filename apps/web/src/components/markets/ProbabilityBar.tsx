export function ProbabilityBar({
  yesProbability,
  noProbability,
}: {
  yesProbability: number;
  noProbability: number;
}) {
  const safeYes = Math.max(0, Math.min(100, yesProbability));
  const safeNo = Math.max(0, Math.min(100, noProbability));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-emerald-400">YES {safeYes}%</span>
        <span className="text-red-400">NO {safeNo}%</span>
      </div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="bg-emerald-500 transition-all duration-300"
          style={{ width: `${safeYes}%` }}
        />
        <div
          className="bg-red-500/90 transition-all duration-300"
          style={{ width: `${safeNo}%` }}
        />
      </div>
    </div>
  );
}
