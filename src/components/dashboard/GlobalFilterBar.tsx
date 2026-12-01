"use client";

import React from "react";
import { Filter, RotateCcw } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { Button, SelectInput, TextInput } from "@/components/ui/primitives";
import type { AttributionModel, CacMode } from "@/lib/types";

export function GlobalFilterBar({ compact = false }: { compact?: boolean }) {
  const { filters, filterOptions, updateFilters, resetFilters, analytics } =
    useGrowthMetrics();

  const hasActiveFilter =
    filters.industry !== "All" ||
    filters.geography !== "All" ||
    filters.campaignId !== "All" ||
    filters.channel !== "All" ||
    filters.leadSource !== "All" ||
    filters.startDate !== "2026-04-01" ||
    filters.endDate !== "2026-11-30";

  return (
    <div className="mb-5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(11,22,44,0.03)]">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
          <Filter className="h-3.5 w-3.5 text-blue-700" />
          <span>Global Analytical Filters</span>
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-normal text-slate-600">
            {analytics.deduplicationStats.filteredLeadsCount} / {analytics.deduplicationStats.uniqueLeadsAll} unique leads
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Date Presets */}
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5">
            {[
              { label: "Full 8M", start: "2026-04-01", end: "2026-11-30" },
              { label: "Q3", start: "2026-07-01", end: "2026-09-30" },
              { label: "Q4 TD", start: "2026-10-01", end: "2026-11-30" },
              { label: "Last 30d", start: "2026-11-01", end: "2026-11-30" },
            ].map((p) => {
              const active = filters.startDate === p.start && filters.endDate === p.end;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => updateFilters({ startDate: p.start, endDate: p.end })}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "bg-navy-900 text-white"
                      : "text-slate-600 hover:bg-white hover:text-navy-900"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilter ? (
            <Button variant="outline" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-3 w-3" />
              Clear Filters
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Start Date
          </span>
          <TextInput
            type="date"
            value={filters.startDate}
            min="2026-04-01"
            max={filters.endDate}
            onChange={(e) => updateFilters({ startDate: e.target.value })}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            End Date
          </span>
          <TextInput
            type="date"
            value={filters.endDate}
            min={filters.startDate}
            max="2026-12-31"
            onChange={(e) => updateFilters({ endDate: e.target.value })}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Acquisition Channel
          </span>
          <SelectInput
            value={filters.channel}
            onChange={(e) => updateFilters({ channel: e.target.value })}
          >
            <option value="All">All Channels (7)</option>
            {filterOptions.channels.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </SelectInput>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Campaign
          </span>
          <SelectInput
            value={filters.campaignId}
            onChange={(e) => updateFilters({ campaignId: e.target.value })}
          >
            <option value="All">All Campaigns ({filterOptions.campaigns.length})</option>
            {filterOptions.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.name}
              </option>
            ))}
          </SelectInput>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Industry
          </span>
          <SelectInput
            value={filters.industry}
            onChange={(e) => updateFilters({ industry: e.target.value })}
          >
            <option value="All">All Industries</option>
            {filterOptions.industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </SelectInput>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Geography
          </span>
          <SelectInput
            value={filters.geography}
            onChange={(e) => updateFilters({ geography: e.target.value })}
          >
            <option value="All">All Geographies</option>
            {filterOptions.geographies.map((geo) => (
              <option key={geo} value={geo}>
                {geo}
              </option>
            ))}
          </SelectInput>
        </label>
      </div>

      {!compact ? (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Lead Source
            </span>
            <SelectInput
              value={filters.leadSource}
              onChange={(e) => updateFilters({ leadSource: e.target.value })}
            >
              <option value="All">All Lead Sources</option>
              {filterOptions.leadSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </SelectInput>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Active Attribution Model
            </span>
            <SelectInput
              value={filters.attributionModel}
              onChange={(e) =>
                updateFilters({ attributionModel: e.target.value as AttributionModel })
              }
            >
              <option value="position_based">Position-Based (40 / 20 / 40)</option>
              <option value="first_touch">First-Touch (100% Initiator)</option>
              <option value="last_touch">Last-Touch (100% Closer)</option>
              <option value="linear">Linear (Equal 1/N Credit)</option>
            </SelectInput>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              CAC Definition Mode
            </span>
            <SelectInput
              value={filters.cacMode}
              onChange={(e) => updateFilters({ cacMode: e.target.value as CacMode })}
            >
              <option value="marketing_only">Marketing-Only CAC</option>
              <option value="fully_loaded">
                Fully Loaded CAC (+{Math.round(filters.salesOverheadRatio * 100)}% Sales/RevOps)
              </option>
            </SelectInput>
          </label>
        </div>
      ) : null}
    </div>
  );
}
