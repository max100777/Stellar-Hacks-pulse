"use client";

import { Search } from "lucide-react";

const CATEGORIES = ["ALL", "Football", "Cricket", "Basketball", "General"] as const;
export type CategoryFilter = (typeof CATEGORIES)[number];
export type SortOption = "volume" | "popular" | "closing";

interface MarketFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
}

export function MarketFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  sortBy,
  onSortChange,
}: MarketFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-400/15 bg-[#0c1222] p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search matches, teams, or questions..."
          aria-label="Search markets"
          className="w-full rounded-lg border border-slate-400/20 bg-[#121b31] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onCategoryChange(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              category === cat
                ? "bg-blue-600 text-white"
                : "bg-[#121b31] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            {cat}
          </button>
        ))}

        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          aria-label="Sort markets"
          className="rounded-lg border border-slate-400/20 bg-[#121b31] px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="volume">Sort: Highest Volume</option>
          <option value="popular">Sort: Most Popular</option>
          <option value="closing">Sort: Closing Soon</option>
        </select>
      </div>
    </div>
  );
}
