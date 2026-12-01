"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, SlidersHorizontal } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { GlobalFilterBar } from "@/components/dashboard/GlobalFilterBar";
import { KpiCard } from "@/components/dashboard/KpiCard";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
} from "@/components/ui/primitives";
import { formatCurrency, formatPercent } from "@/lib/analytics/utils";

export default function EconomicsPage() {
  const { analytics, filters, updateFilters } = useGrowthMetrics();
  const { economics, monthlyCacTrends, channelPerformance, campaignEconomics } = analytics;

  const channelProfitData = channelPerformance.rows.map((r) => {
    const gp = r.attributedRevenue * filters.grossMargin;
    return {
      channel: r.channel,
      spend: r.spend,
      budget: r.budget,
      grossProfit: Math.round(gp),
      netContribution: Math.round(gp - r.spend),
      paybackMonths:
        r.activeCac !== null && r.customers > 0 && r.attributedRevenue > 0
          ? Math.round(
              (r.activeCac / (((r.attributedRevenue / r.customers) / 12) * filters.grossMargin)) * 10
            ) / 10
          : null,
    };
  });

  return (
    <div>
      <SectionHeader
        title="Customer Acquisition Economics"
        description="Unit economics, configurable Marketing-Only vs Fully Loaded CAC, Gross-Profit ROI separated from Revenue ROI, budget variance, and payback analysis."
      />

      <GlobalFilterBar compact />

      {/* Interactive Financial Assumptions Panel */}
      <Card className="mb-5 border-navy-200 bg-navy-50/40">
        <CardContent className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
              <SlidersHorizontal className="h-4 w-4 text-blue-700" />
              Configurable Financial &amp; CAC Model Parameters
            </div>
            <Badge variant="blue">
              Gross-Profit ROI and Revenue ROI strictly separated
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="mb-1 text-[11px] font-semibold text-slate-600">
                Active CAC Definition
              </div>
              <div className="flex rounded-md border border-slate-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => updateFilters({ cacMode: "marketing_only" })}
                  className={`flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    filters.cacMode === "marketing_only"
                      ? "bg-navy-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Marketing-Only CAC
                </button>
                <button
                  type="button"
                  onClick={() => updateFilters({ cacMode: "fully_loaded" })}
                  className={`flex-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    filters.cacMode === "fully_loaded"
                      ? "bg-navy-900 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Fully Loaded CAC
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                <span>Sales &amp; RevOps Overhead Allocation</span>
                <span className="font-mono text-navy-900">
                  +{Math.round(filters.salesOverheadRatio * 100)}% of Mkt Spend (
                  {formatCurrency(economics.salesOverheadAllocation, true)})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(filters.salesOverheadRatio * 100)}
                onChange={(e) =>
                  updateFilters({ salesOverheadRatio: Number(e.target.value) / 100 })
                }
                className="w-full accent-navy-900"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                <span>SaaS Gross Margin Assumption</span>
                <span className="font-mono text-navy-900">
                  {Math.round(filters.grossMargin * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={1}
                value={Math.round(filters.grossMargin * 100)}
                onChange={(e) =>
                  updateFilters({ grossMargin: Number(e.target.value) / 100 })
                }
                className="w-full accent-blue-700"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Core Economics KPIs */}
      <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-4 xl:grid-cols-4">
        <KpiCard
          label="Cost Per Lead (CPL)"
          value={formatCurrency(economics.cpl)}
          subtext={`Spend ${formatCurrency(economics.marketingSpend, true)}`}
          metricId="cpl"
          accent="navy"
        />
        <KpiCard
          label="Cost Per MQL"
          value={formatCurrency(economics.costPerMql)}
          subtext="Marketing spend / MQLs"
          metricId="cost_per_mql"
          accent="navy"
        />
        <KpiCard
          label="Cost Per SQL"
          value={formatCurrency(economics.costPerSql)}
          subtext="Marketing spend / SQLs"
          metricId="cost_per_sql"
          accent="blue"
        />
        <KpiCard
          label="Marketing-Only CAC"
          value={formatCurrency(economics.marketingCac)}
          subtext={`Payback: ${economics.paybackMonthsMarketing ?? "N/A"} mo`}
          metricId="cac"
          badge={filters.cacMode === "marketing_only" ? "Active" : undefined}
          badgeVariant="blue"
          accent="blue"
        />
        <KpiCard
          label="Fully Loaded CAC"
          value={formatCurrency(economics.fullyLoadedCac)}
          subtext={`Total Acq Cost: ${formatCurrency(economics.fullyLoadedSpend, true)}`}
          metricId="cac"
          badge={filters.cacMode === "fully_loaded" ? "Active" : undefined}
          badgeVariant="navy"
          accent="amber"
        />
        <KpiCard
          label="Gross-Profit Campaign ROI"
          value={formatPercent(economics.grossProfitRoiPct, 1, true)}
          subtext={`Attr. GP: ${formatCurrency(economics.attributedGrossProfit, true)}`}
          metricId="campaign_roi"
          badge="Gross Profit Basis"
          badgeVariant="success"
          accent="emerald"
        />
        <KpiCard
          label="Revenue-Based ROI (Separate)"
          value={formatPercent(economics.revenueRoiPct, 1, true)}
          subtext={`ROAS: ${economics.roas !== null ? `${economics.roas}x` : "N/A"}`}
          metricId="revenue_roi"
          badge="Top-Line Basis"
          badgeVariant="outline"
          accent="navy"
        />
        <KpiCard
          label="CAC Payback & LTV:CAC"
          value={
            economics.activePaybackMonths !== null
              ? `${economics.activePaybackMonths} mo`
              : "N/A"
          }
          subtext={`LTV:CAC ${economics.ltvToCacRatio !== null ? `${economics.ltvToCacRatio}x` : "N/A"} · ARPA ${formatCurrency(economics.arpaAnnual, true)}`}
          metricId="payback_period"
          accent="emerald"
        />
      </div>

      {/* Zero-denominator & ROI Separation Note */}
      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-700">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
        <div>
          <span className="font-semibold text-navy-900">Accounting Methodology:</span>{" "}
          Campaign ROI is computed strictly as{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
            (Attributed Gross Profit − Campaign Cost) / Campaign Cost × 100
          </code>{" "}
          using {Math.round(filters.grossMargin * 100)}% SaaS gross margin. Revenue-Based ROI is
          isolated in its own column and never blended with Gross Profit. Zero denominators safely
          render as <span className="font-mono font-semibold">N/A</span>.
        </div>
      </div>

      {/* Charts Row: Budget vs Actual + Monthly CAC Trends */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Channel Budget vs Actual Expenditure &amp; Gross Profit</CardTitle>
            <CardDescription>
              Capital deployment efficiency and gross-margin profitability by channel
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelProfitData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                  <Bar dataKey="budget" name="Budget" fill="#94A3B8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="spend" name="Actual Spend" fill="#0F2040" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="grossProfit" name="Attributed Gross Profit" fill="#0D9488" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly CAC Trends (Marketing-Only vs Fully Loaded)</CardTitle>
            <CardDescription>
              Months with zero matured customers omit CAC safely instead of plotting infinity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyCacTrends} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: number) => `$${(v / 1_000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="marketingCac"
                    name="Marketing-Only CAC"
                    stroke="#1D4ED8"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="fullyLoadedCac"
                    name="Fully Loaded CAC"
                    stroke="#B45309"
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                    dot={{ r: 4 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Budget Variance & Campaign Economics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Campaign Budget vs Actual, Cost Efficiency &amp; Dual ROI Breakdown</CardTitle>
          <CardDescription>
            Complete financial audit across all filtered campaigns
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Campaign</th>
                  <th className="px-3 py-2.5 text-right">Budget</th>
                  <th className="px-3 py-2.5 text-right">Actual Spend</th>
                  <th className="px-3 py-2.5 text-right">Variance</th>
                  <th className="px-3 py-2.5 text-right">CPL</th>
                  <th className="px-3 py-2.5 text-right">Cost/SQL</th>
                  <th className="px-3 py-2.5 text-right">Mkt CAC</th>
                  <th className="px-3 py-2.5 text-right">Loaded CAC</th>
                  <th className="px-3 py-2.5 text-right">GP ROI</th>
                  <th className="px-3 py-2.5 text-right">Rev ROI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {campaignEconomics.map((c) => (
                  <tr key={c.campaignId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-sans">
                      <div className="font-medium text-navy-900">{c.campaignName}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.campaignId} · {c.channel}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.budget)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatCurrency(c.actualSpend)}</td>
                    <td
                      className={`px-3 py-2 text-right ${
                        c.budgetVariance > 0 ? "text-amber-700" : "text-emerald-700"
                      }`}
                    >
                      {c.budgetVariance > 0 ? "+" : ""}
                      {formatCurrency(c.budgetVariance)}
                    </td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.cpl)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.costPerSql)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.marketingCac)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.fullyLoadedCac)}</td>
                    <td
                      className={`px-3 py-2 text-right font-semibold ${
                        c.grossProfitRoiPct === null
                          ? "text-slate-400"
                          : c.grossProfitRoiPct >= 0
                          ? "text-emerald-700"
                          : "text-red-700"
                      }`}
                    >
                      {formatPercent(c.grossProfitRoiPct, 1, true)}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatPercent(c.revenueRoiPct, 1, true)}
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
