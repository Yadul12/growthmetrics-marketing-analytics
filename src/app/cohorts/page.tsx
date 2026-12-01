"use client";

import React, { useState } from "react";
import { Grid3X3, Info } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { GlobalFilterBar } from "@/components/dashboard/GlobalFilterBar";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
} from "@/components/ui/primitives";
import type { CohortDimension } from "@/lib/types";
import { formatCurrency, formatPercent } from "@/lib/analytics/utils";

const DIMENSIONS: Array<{ id: CohortDimension; label: string }> = [
  { id: "acquisition_month", label: "Acquisition Month" },
  { id: "channel", label: "Channel" },
  { id: "campaign", label: "Campaign" },
  { id: "industry", label: "Industry" },
  { id: "geography", label: "Geography" },
];

function heatCellClass(val: number | null, maxScale: number): string {
  if (val === null) return "bg-slate-50 text-slate-400";
  const ratio = Math.min(1, val / Math.max(1, maxScale));
  if (ratio >= 0.75) return "bg-navy-900 text-white font-semibold";
  if (ratio >= 0.55) return "bg-navy-700 text-white font-medium";
  if (ratio >= 0.35) return "bg-blue-100 text-navy-900 font-medium";
  if (ratio >= 0.15) return "bg-blue-50 text-slate-800";
  return "bg-slate-50 text-slate-600";
}

export default function CohortAnalysisPage() {
  const { analytics, cohortDimension, setCohortDimension } = useGrowthMetrics();
  const { cohorts } = analytics;
  const [maturityMetric, setMaturityMetric] = useState<"sql" | "customer">("sql");

  const horizons = ["Month 0 (≤30d)", "Month +1 (≤60d)", "Month +2 (≤90d)", "Month +3 (≤120d)", "Month +4 (≤150d)", "Month +5 (≤180d)"];

  return (
    <div>
      <SectionHeader
        title="Lead Acquisition Cohort Analysis"
        description="Track MQL, SQL, Opportunity, and Customer progression, time-to-conversion, and cohort pipeline value across 5 grouping dimensions."
      />

      <GlobalFilterBar compact />

      {/* Dimension Selector + Cohort Definition */}
      <Card className="mb-5">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Cohort Grouping Dimension
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DIMENSIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setCohortDimension(d.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      cohortDimension === d.id
                        ? "border-navy-900 bg-navy-900 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <Badge variant="outline">{cohorts.rows.length} cohorts</Badge>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50/60 p-3 text-xs text-slate-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <div className="space-y-1">
              <div>
                <span className="font-semibold text-navy-900">Cohort Definition:</span>{" "}
                {cohorts.definition}
              </div>
              <div className="text-slate-600">
                <span className="font-semibold text-navy-900">Observation Window &amp; Maturity:</span>{" "}
                {cohorts.timeWindowNote}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stage Progression Heatmap */}
      <Card className="mb-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <Grid3X3 className="h-4 w-4 text-blue-700" />
            Cohort Stage Progression Heatmap &amp; Time-to-Conversion
          </CardTitle>
          <CardDescription>
            Color intensity reflects conversion progression from initial cohort lead capture; median elapsed days shown alongside pipeline value
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Cohort</th>
                  <th className="px-2.5 py-2.5 text-right">Leads</th>
                  <th className="px-2.5 py-2.5 text-center">MQL %</th>
                  <th className="px-2.5 py-2.5 text-center">SQL %</th>
                  <th className="px-2.5 py-2.5 text-center">Opp %</th>
                  <th className="px-2.5 py-2.5 text-center">Cust %</th>
                  <th className="px-2.5 py-2.5 text-right">Med Days→SQL</th>
                  <th className="px-2.5 py-2.5 text-right">Med Days→Cust</th>
                  <th className="px-2.5 py-2.5 text-right">Cohort Pipeline</th>
                  <th className="px-2.5 py-2.5 text-right">Pipeline / Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {cohorts.rows.map((row) => (
                  <tr key={row.cohortKey} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-sans">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-navy-900">{row.cohortLabel}</span>
                        {row.isRightCensored ? (
                          <Badge variant="warning">Maturing</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold">{row.leads}</td>
                    <td className={`px-2.5 py-2 text-center ${heatCellClass(row.mqlRatePct, 80)}`}>
                      {formatPercent(row.mqlRatePct)}
                    </td>
                    <td className={`px-2.5 py-2 text-center ${heatCellClass(row.sqlRatePct, 55)}`}>
                      {formatPercent(row.sqlRatePct)}
                    </td>
                    <td className={`px-2.5 py-2 text-center ${heatCellClass(row.oppRatePct, 35)}`}>
                      {formatPercent(row.oppRatePct)}
                    </td>
                    <td className={`px-2.5 py-2 text-center ${heatCellClass(row.customerRatePct, 14)}`}>
                      {formatPercent(row.customerRatePct)}
                    </td>
                    <td className="px-2.5 py-2 text-right text-slate-700">
                      {row.medianDaysToSql !== null ? `${row.medianDaysToSql}d` : "—"}
                    </td>
                    <td className="px-2.5 py-2 text-right text-slate-700">
                      {row.medianDaysToCustomer !== null ? `${row.medianDaysToCustomer}d` : "—"}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-navy-900">
                      {formatCurrency(row.pipelineValue)}
                    </td>
                    <td className="px-2.5 py-2 text-right text-slate-700">
                      {formatCurrency(row.pipelinePerLead)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Time-Window Maturity Cohort Heatmap (M0..M5) */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Cumulative Conversion Maturity Curve Heatmap (Months Since Acquisition)</CardTitle>
            <CardDescription>
              Cumulative percentage of eligible cohort leads converting within 30, 60, 90, 120, 150, and 180 days
            </CardDescription>
          </div>
          <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setMaturityMetric("sql")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                maturityMetric === "sql" ? "bg-navy-900 text-white" : "text-slate-600"
              }`}
            >
              Cumulative SQL %
            </button>
            <button
              type="button"
              onClick={() => setMaturityMetric("customer")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                maturityMetric === "customer" ? "bg-navy-900 text-white" : "text-slate-600"
              }`}
            >
              Cumulative Customer %
            </button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Cohort</th>
                  <th className="px-2.5 py-2.5 text-right">Size</th>
                  {horizons.map((h) => (
                    <th key={h} className="px-2.5 py-2.5 text-center">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {cohorts.rows.map((row) => {
                  const series =
                    maturityMetric === "sql"
                      ? row.monthlyCumulativeSqlPct
                      : row.monthlyCumulativeCustPct;
                  const maxScale = maturityMetric === "sql" ? 50 : 12;
                  return (
                    <tr key={row.cohortKey}>
                      <td className="px-3 py-2 font-sans font-medium text-navy-900">
                        {row.cohortLabel}
                      </td>
                      <td className="px-2.5 py-2 text-right">{row.leads}</td>
                      {series.map((val, idx) => (
                        <td
                          key={idx}
                          className={`border border-white px-2.5 py-2 text-center ${heatCellClass(
                            val,
                            maxScale
                          )}`}
                        >
                          {val !== null ? `${val.toFixed(1)}%` : "—"}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
