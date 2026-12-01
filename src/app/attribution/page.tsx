"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, GitBranch } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { GlobalFilterBar } from "@/components/dashboard/GlobalFilterBar";
import {
  ATTRIBUTION_MODEL_META,
  CAUSAL_DISCLAIMER,
} from "@/lib/analytics/attribution";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
  SelectInput,
} from "@/components/ui/primitives";
import type { AttributionModel } from "@/lib/types";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/analytics/utils";

const MODELS: AttributionModel[] = [
  "first_touch",
  "last_touch",
  "linear",
  "position_based",
];

export default function AttributionPage() {
  const { analytics, filters, updateFilters } = useGrowthMetrics();
  const { attribution, attributionComparison } = analytics;
  const activeMeta = ATTRIBUTION_MODEL_META[filters.attributionModel];

  return (
    <div>
      <SectionHeader
        title="Multi-Touch Attribution Engine"
        description="Compare First-Touch, Last-Touch, Linear, and Position-Based (40/20/40) campaign and channel credit allocation with configurable lookback windows."
      />

      <GlobalFilterBar compact />

      {/* Causal Disclaimer Banner (Mandatory) */}
      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-semibold">Non-Causal Methodology Disclosure:</span>{" "}
          {CAUSAL_DISCLAIMER}
        </div>
      </div>

      {/* Model Selector + Lookback Window Controls */}
      <Card className="mb-5">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Select Attribution Methodology
              </div>
              <div className="flex flex-wrap gap-2">
                {MODELS.map((m) => {
                  const meta = ATTRIBUTION_MODEL_META[m];
                  const active = filters.attributionModel === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateFilters({ attributionModel: m })}
                      className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "border-navy-900 bg-navy-900 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {meta.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Lookback Window
                </span>
                <SelectInput
                  value={filters.lookbackDays === null ? "all" : String(filters.lookbackDays)}
                  onChange={(e) =>
                    updateFilters({
                      lookbackDays: e.target.value === "all" ? null : Number(e.target.value),
                    })
                  }
                >
                  <option value="30">30 Days</option>
                  <option value="60">60 Days</option>
                  <option value="90">90 Days</option>
                  <option value="180">180 Days</option>
                  <option value="365">365 Days</option>
                  <option value="all">All Time (Unlimited)</option>
                </SelectInput>
              </label>

              <div className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                <span>
                  100% Weight Invariant Verified (max err:{" "}
                  <span className="font-mono">{attribution.maxLeadWeightDeviation.toFixed(6)}</span>)
                </span>
              </div>
            </div>
          </div>

          {/* Active Model Explanation */}
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs md:grid-cols-3">
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                <GitBranch className="h-3.5 w-3.5 text-blue-700" />
                {activeMeta.name}
              </div>
              <p className="mt-1 text-slate-600">{activeMeta.methodology}</p>
            </div>
            <div>
              <div className="font-semibold text-navy-900">Best Analytical Use Case</div>
              <p className="mt-1 text-slate-600">{activeMeta.bestUsedFor}</p>
            </div>
            <div>
              <div className="font-semibold text-navy-900">Known Bias / Limitation</div>
              <p className="mt-1 text-slate-600">{activeMeta.caveat}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cross-Model Channel Comparison Chart & Matrix */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cross-Model Revenue Attribution Comparison</CardTitle>
            <CardDescription>
              How closed-won revenue credit shifts between First-Touch, Last-Touch, Linear, and Position-Based models
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attributionComparison.channelComparison}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="channel" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: number) => `$${(v / 1_000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="first_touch" name="First-Touch" fill="#0F2040" />
                  <Bar dataKey="last_touch" name="Last-Touch" fill="#64748B" />
                  <Bar dataKey="linear" name="Linear" fill="#2563EB" />
                  <Bar dataKey="position_based" name="Position-Based" fill="#0D9488" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Model Shift Sensitivity Matrix (Attributed Revenue)</CardTitle>
            <CardDescription>
              Delta shows revenue credit gained/lost moving from naive Last-Touch to Position-Based
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-2.5 py-2">Channel</th>
                    <th className="px-2.5 py-2 text-right">First-Touch</th>
                    <th className="px-2.5 py-2 text-right">Last-Touch</th>
                    <th className="px-2.5 py-2 text-right">Linear</th>
                    <th className="px-2.5 py-2 text-right">Position-Based</th>
                    <th className="px-2.5 py-2 text-right">Pos vs Last</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {attributionComparison.channelComparison.map((row) => (
                    <tr key={row.channel} className="hover:bg-slate-50/70">
                      <td className="px-2.5 py-2 font-sans font-medium text-navy-900">
                        {row.channel}
                      </td>
                      <td className="px-2.5 py-2 text-right">{formatCurrency(row.first_touch)}</td>
                      <td className="px-2.5 py-2 text-right">{formatCurrency(row.last_touch)}</td>
                      <td className="px-2.5 py-2 text-right">{formatCurrency(row.linear)}</td>
                      <td className="px-2.5 py-2 text-right font-semibold text-navy-900">
                        {formatCurrency(row.position_based)}
                      </td>
                      <td
                        className={`px-2.5 py-2 text-right font-semibold ${
                          row.deltaPositionVsLast >= 0 ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {row.deltaPositionVsLast >= 0 ? "+" : ""}
                        {formatCurrency(row.deltaPositionVsLast)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Campaign Contribution Under Selected Model */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>
              Campaign Attribution Breakdown — {activeMeta.name}
            </CardTitle>
            <CardDescription>
              Fractional campaign-attributed Leads, MQLs, SQLs, Opportunities, Opportunity Value, and Customer Revenue
            </CardDescription>
          </div>
          <Badge variant="navy">
            Total Attributed Revenue: {formatCurrency(attribution.totalAttributedRevenue)}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Campaign</th>
                  <th className="px-3 py-2.5">Channel</th>
                  <th className="px-3 py-2.5 text-right">Attr. Leads</th>
                  <th className="px-3 py-2.5 text-right">Attr. MQLs</th>
                  <th className="px-3 py-2.5 text-right">Attr. SQLs</th>
                  <th className="px-3 py-2.5 text-right">Attr. Opps</th>
                  <th className="px-3 py-2.5 text-right">Attr. Pipeline</th>
                  <th className="px-3 py-2.5 text-right">Attr. Revenue</th>
                  <th className="px-3 py-2.5 text-right">GP ROI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {attribution.campaigns.map((row) => (
                  <tr key={row.campaignId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-sans">
                      <div className="font-medium text-navy-900">{row.campaignName}</div>
                      <div className="text-[11px] text-slate-500">{row.campaignId}</div>
                    </td>
                    <td className="px-3 py-2 font-sans text-slate-700">{row.channel}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(row.attributedLeads, 2)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(row.attributedMqls, 2)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(row.attributedSqls, 2)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(row.attributedOpportunities, 2)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(row.attributedPipeline)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-navy-900">
                      {formatCurrency(row.attributedRevenue)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-semibold ${
                        row.grossProfitRoiPct === null
                          ? "text-slate-400"
                          : row.grossProfitRoiPct >= 0
                          ? "text-emerald-700"
                          : "text-red-700"
                      }`}
                    >
                      {formatPercent(row.grossProfitRoiPct, 1, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
