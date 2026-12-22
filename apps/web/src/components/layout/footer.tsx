import Link from "next/link";
import { Activity } from "lucide-react";
import { ENV } from "@/config/env";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-400/15 bg-[#060913] py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 text-sm text-slate-400">
          <Activity className="h-4 w-4 text-blue-400" />
          <span className="font-semibold text-slate-200">PULSE</span>
          <span>— Decentralized Sports Prediction Exchange on Stellar</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
          <span>
            Mode:{" "}
            <strong className="text-slate-200">
              {ENV.dataMode === "live" ? "LIVE" : "MOCK DEMO"}
            </strong>
          </span>
          <span>Network: {ENV.stellarNetwork.toUpperCase()}</span>
          <Link href="/markets" className="hover:text-white">
            Markets
          </Link>
          <Link href="/portfolio" className="hover:text-white">
            Portfolio
          </Link>
          <Link href="/history" className="hover:text-white">
            History
          </Link>
        </div>
      </div>
    </footer>
  );
}
