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
import { AlertTriangle, Award, DollarSign, Target, TrendingDown } from "lucide-react";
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
import { formatCurrency, formatNumber, formatPercent } from "@/lib/analytics/utils";

export default function ChannelPerformancePage() {
  const { analytics } = useGrowthMetrics();
  const { rows, summary } = analytics.channelPerformance;

  const badgeForClass = (cls: string) => {
    if (cls === "Best Performing") return "success" as const;
    if (cls === "High Efficiency" || cls === "High Conversion") return "blue" as const;
    if (cls === "Underperforming") return "danger" as const;
    return "default" as const;
  };

  return (
    <div>
      <SectionHeader
        title="Channel Performance Analysis"
        description="Multi-factor evaluation across LinkedIn, Email, Search, SEO, Webinars, Events, and Organic content — optimizing for profit, CAC, and SQL quality rather than raw lead volume."
      />

      <GlobalFilterBar compact />

      {/* Explicit Anti-Vanity-Metric Callout */}
      {summary.rawVolumeTrapNote ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-navy-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <span className="font-semibold">Quantitative Ranking Guardrail (Anti-Volume Trap): </span>
            {summary.rawVolumeTrapNote}
          </div>
        </div>
      ) : null}

      {/* 4 Diagnostic Leader Cards */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-t-2 border-t-emerald-600">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Best Performing Channel</span>
              <Award className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="mt-2 text-lg font-semibold text-navy-900">
              {summary.bestPerforming?.channel ?? "N/A"}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {summary.bestPerforming
                ? `Composite Score ${summary.bestPerforming.compositeScore}/100 · GP ROI ${formatPercent(summary.bestPerforming.grossProfitRoiPct)} · Pipeline ${formatCurrency(summary.bestPerforming.pipeline, true)}`
                : "No qualifying channels"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-t-2 border-t-blue-600">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Most Cost-Efficient Channel</span>
              <DollarSign className="h-4 w-4 text-blue-700" />
            </div>
            <div className="mt-2 text-lg font-semibold text-navy-900">
              {summary.mostCostEfficient?.channel ?? "N/A"}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {summary.mostCostEfficient
                ? `CAC ${formatCurrency(summary.mostCostEfficient.activeCac)} · CPL ${formatCurrency(summary.mostCostEfficient.cpl)} · Cost/SQL ${formatCurrency(summary.mostCostEfficient.costPerSql)}`
                : "No closed customers in slice"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-t-2 border-t-navy-800">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Highest Conversion Channel</span>
              <Target className="h-4 w-4 text-navy-800" />
            </div>
            <div className="mt-2 text-lg font-semibold text-navy-900">
              {summary.highestConversion?.channel ?? "N/A"}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {summary.highestConversion
                ? `Lead→Customer ${formatPercent(summary.highestConversion.customerConversionPct, 2)} · MQL→SQL ${formatPercent(summary.highestConversion.mqlToSqlPct)}`
                : "Insufficient volume"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-t-2 border-t-red-600">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Underperforming Channels</span>
              <TrendingDown className="h-4 w-4 text-red-700" />
            </div>
            <div className="mt-2 text-lg font-semibold text-navy-900">
              {summary.underperforming.length > 0
                ? summary.underperforming.map((u) => u.channel).join(", ")
                : "None Flagged"}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {summary.underperforming.length > 0
                ? summary.underperforming[0].rationale
                : "All active channels meet ROI & CAC guardrails."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Visual Comparisons */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Spend vs Pipeline Contribution by Channel</CardTitle>
            <CardDescription>
              Direct capital efficiency across all 7 B2B acquisition channels
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                  <Bar dataKey="spend" name="Spend" fill="#64748B" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="pipeline" name="Pipeline" fill="#0F2040" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="attributedRevenue" name="Attributed Rev" fill="#0D9488" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Composite Performance Score vs Gross-Profit ROI</CardTitle>
            <CardDescription>
              Score weights: 35% GP ROI · 25% CAC Efficiency · 25% Customer Conversion · 15% Pipeline/Spend
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="channel" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="compositeScore" name="Composite Score (0-100)" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="leadToMqlPct" name="Lead→MQL %" fill="#0F2040" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="mqlToSqlPct" name="MQL→SQL %" fill="#0D9488" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Complete 7-Channel Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Full Channel Performance Matrix</CardTitle>
          <CardDescription>
            Every required acquisition, conversion, cost, and profitability metric across all 7 channels
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-2.5 py-2.5">Channel</th>
                  <th className="px-2.5 py-2.5 text-right">Spend</th>
                  <th className="px-2.5 py-2.5 text-right">Visitors</th>
                  <th className="px-2.5 py-2.5 text-right">Leads</th>
                  <th className="px-2.5 py-2.5 text-right">MQLs</th>
                  <th className="px-2.5 py-2.5 text-right">SQLs</th>
                  <th className="px-2.5 py-2.5 text-right">Opps</th>
                  <th className="px-2.5 py-2.5 text-right">Cust</th>
                  <th className="px-2.5 py-2.5 text-right">CPL</th>
                  <th className="px-2.5 py-2.5 text-right">CAC</th>
                  <th className="px-2.5 py-2.5 text-right">GP ROI</th>
                  <th className="px-2.5 py-2.5 text-right">Pipeline</th>
                  <th className="px-2.5 py-2.5 text-right">Score</th>
                  <th className="px-2.5 py-2.5">Assessment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {rows.map((r) => (
                  <tr key={r.channel} className="hover:bg-slate-50/70">
                    <td className="px-2.5 py-2.5 font-sans">
                      <div className="font-semibold text-navy-900">{r.channel}</div>
                      <div className="max-w-[200px] truncate text-[10px] text-slate-500" title={r.rationale}>
                        {r.rationale}
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-right">{formatCurrency(r.spend)}</td>
                    <td className="px-2.5 py-2.5 text-right">{formatNumber(r.visitors)}</td>
                    <td className="px-2.5 py-2.5 text-right font-medium">{r.leads}</td>
                    <td className="px-2.5 py-2.5 text-right">{r.mqls}</td>
                    <td className="px-2.5 py-2.5 text-right">{r.sqls}</td>
                    <td className="px-2.5 py-2.5 text-right">{r.opportunities}</td>
                    <td className="px-2.5 py-2.5 text-right font-semibold">{r.customers}</td>
                    <td className="px-2.5 py-2.5 text-right">{formatCurrency(r.cpl)}</td>
                    <td className="px-2.5 py-2.5 text-right">{formatCurrency(r.activeCac)}</td>
                    <td
                      className={`px-2.5 py-2.5 text-right font-semibold ${
                        r.grossProfitRoiPct === null
                          ? "text-slate-400"
                          : r.grossProfitRoiPct >= 0
                          ? "text-emerald-700"
                          : "text-red-700"
                      }`}
                    >
                      {formatPercent(r.grossProfitRoiPct, 1, true)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right">
                      <div>{formatCurrency(r.pipeline, true)}</div>
                      <div className="text-[10px] text-slate-400">{r.pipelineSharePct}% share</div>
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-bold text-navy-900">
                      {r.compositeScore}
                    </td>
                    <td className="px-2.5 py-2.5 font-sans">
                      <Badge variant={badgeForClass(r.classification)}>{r.classification}</Badge>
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
