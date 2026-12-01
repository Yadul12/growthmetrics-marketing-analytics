"use client";

import React from "react";
import { ExplainabilityButton } from "./ExplainabilityDialog";
import { Badge, type BadgeVariant } from "@/components/ui/primitives";

export function KpiCard({
  label,
  value,
  subtext,
  metricId,
  badge,
  badgeVariant = "default",
  accent = "navy",
}: {
  label: string;
  value: string;
  subtext?: string;
  metricId?: string;
  badge?: string;
  badgeVariant?: BadgeVariant;
  accent?: "navy" | "blue" | "emerald" | "amber" | "red";
}) {
  const topBorder: Record<string, string> = {
    navy: "border-t-navy-900",
    blue: "border-t-blue-600",
    emerald: "border-t-emerald-600",
    amber: "border-t-amber-600",
    red: "border-t-red-600",
  };

  return (
    <div
      className={`rounded-lg border border-slate-200 border-t-2 ${topBorder[accent]} bg-white p-4 shadow-[0_1px_2px_rgba(11,22,44,0.03)] transition-shadow hover:shadow-sm`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {metricId ? <ExplainabilityButton metricId={metricId} /> : null}
      </div>
      <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">
        {value}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
        {subtext ? (
          <span className="text-[11px] text-slate-500">{subtext}</span>
        ) : (
          <span />
        )}
        {badge ? <Badge variant={badgeVariant}>{badge}</Badge> : null}
      </div>
    </div>
  );
}
