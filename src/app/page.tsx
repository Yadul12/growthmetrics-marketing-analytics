"use client";

import React from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { GlobalFilterBar } from "@/components/dashboard/GlobalFilterBar";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { ExplainabilityButton } from "@/components/dashboard/ExplainabilityDialog";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
} from "@/components/ui/primitives";
import { ATTRIBUTION_MODEL_META } from "@/lib/analytics/attribution";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/analytics/utils";

const CHART_COLORS = {
  navy: "#0F2040",
  blue: "#2563EB",
  teal: "#0D9488",
  slate: "#64748B",
  amber: "#D97706",
  red: "#DC2626",
  indigo: "#4F46E5",
  sky: "#0284C7",
};

const PALETTE = ["#0F2040", "#1D4ED8", "#0D9488", "#475569", "#0284C7", "#B45309", "#64748B"];

export default function ExecutiveDashboardPage() {
  const { analytics, filters } = useGrowthMetrics();
  const { funnel, economics, timeSeries, channelPerformance, campaignEconomics, attribution } =
    analytics;

  const modelMeta = ATTRIBUTION_MODEL_META[filters.attributionModel];
  const topCampaigns = [...campaignEconomics]
    .sort((a, b) => b.pipeline - a.pipeline)
    .slice(0, 8)
    .map((c) => ({
      name: c.campaignId,
      fullName: c.campaignName,
      spend: c.actualSpend,
      pipeline: c.pipeline,
      revenue: c.attributedRevenue,
      gpRoi: c.grossProfitRoiPct ?? 0,
    }));

  return (
    <div>
      <SectionHeader
        title="Executive Performance Dashboard"
        description="Quantitative B2B SaaS growth intelligence across acquisition channels, conversion funnel, multi-touch revenue attribution, and unit economics."
        actions={
          <>
            <Link href="/reports">
              <Button variant="outline" size="sm">
                Weekly PDF Report
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Link href="/attribution">
              <Button variant="primary" size="sm">
                Attribution Engine
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      <GlobalFilterBar />

      {/* Executive Diagnostic Strip */}
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <div>
            <div className="font-semibold text-navy-900">
              Best Multi-Factor Channel:{" "}
              {channelPerformance.summary.bestPerforming?.channel ?? "N/A"}
            </div>
            <p className="mt-0.5 text-slate-600">
              {channelPerformance.summary.bestPerforming
                ? `Composite Score ${channelPerformance.summary.bestPerforming.compositeScore}/100 · GP ROI ${formatPercent(channelPerformance.summary.bestPerforming.grossProfitRoiPct)} · CAC ${formatCurrency(channelPerformance.summary.bestPerforming.activeCac)}.`
                : "Adjust filters to inspect channel diagnostics."}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <div className="font-semibold text-navy-900">
              Raw Lead Volume vs Quality Check
            </div>
            <p className="mt-0.5 text-slate-600">
              {channelPerformance.summary.rawVolumeTrapNote ??
                "All active channels aligned on efficiency and volume within the selected slice."}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <div className="font-semibold text-navy-900">
              Attribution Conservation ({modelMeta.shortName})
            </div>
            <p className="mt-0.5 text-slate-600">
              {attribution.attributedLeadCount} leads attributed · Max weight error{" "}
              <span className="font-mono">{attribution.maxLeadWeightDeviation.toFixed(6)}</span>{" "}
              (strict 100% conservation). Observational credit only.
            </p>
          </div>
        </div>
      </div>

      {/* 12 Required Executive KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Marketing Spend"
          value={formatCurrency(economics.marketingSpend, true)}
          subtext={`Budget: ${formatCurrency(economics.totalBudget, true)}`}
          metricId="marketing_spend"
          badge={
            economics.budgetUtilizationPct !== null
              ? `${economics.budgetUtilizationPct}% used`
              : undefined
          }
          badgeVariant={
            (economics.budgetUtilizationPct ?? 0) > 105 ? "warning" : "default"
          }
          accent="navy"
        />
        <KpiCard
          label="Visitors"
          value={formatNumber(funnel.visitors)}
          subtext={`V→L: ${formatPercent(funnel.visitorToLeadPct, 2)}`}
          metricId="visitors"
          accent="navy"
        />
        <KpiCard
          label="Unique Leads"
          value={formatNumber(funnel.leads)}
          subtext={`L→MQL: ${formatPercent(funnel.leadToMqlPct)}`}
          metricId="leads"
          accent="blue"
        />
        <KpiCard
          label="MQLs"
          value={formatNumber(funnel.mqls)}
          subtext={`Cost/MQL: ${formatCurrency(economics.costPerMql)}`}
          metricId="mqls"
          accent="blue"
        />
        <KpiCard
          label="SQLs"
          value={formatNumber(funnel.sqls)}
          subtext={`MQL→SQL: ${formatPercent(funnel.mqlToSqlPct)}`}
          metricId="sqls"
          accent="blue"
        />
        <KpiCard
          label="Opportunities"
          value={formatNumber(funnel.opportunities)}
          subtext={`Win Rate: ${formatPercent(funnel.oppWinRatePct)}`}
          metricId="opportunities"
          accent="blue"
        />
        <KpiCard
          label="Customers"
          value={formatNumber(funnel.customers)}
          subtext={`Lead→Cust: ${formatPercent(funnel.customerConversionPct, 2)}`}
          metricId="customers"
          accent="emerald"
        />
        <KpiCard
          label="Pipeline Generated"
          value={formatCurrency(funnel.pipelineValue, true)}
          subtext={
            economics.marketingSpend > 0
              ? `${(funnel.pipelineValue / economics.marketingSpend).toFixed(1)}x spend multiple`
              : "Spend N/A"
          }
          metricId="pipeline_generated"
          accent="emerald"
        />
        <KpiCard
          label="Attributed Revenue"
          value={formatCurrency(attribution.totalAttributedRevenue, true)}
          subtext={`${modelMeta.shortName} model`}
          metricId="attributed_revenue"
          accent="emerald"
        />
        <KpiCard
          label={filters.cacMode === "fully_loaded" ? "Fully Loaded CAC" : "Marketing CAC"}
          value={formatCurrency(economics.activeCac)}
          subtext={
            economics.activePaybackMonths !== null
              ? `Payback: ${economics.activePaybackMonths} mo`
              : "Zero closed customers"
          }
          metricId="cac"
          badge={filters.cacMode === "fully_loaded" ? "Loaded" : "Mkt-Only"}
          badgeVariant="blue"
          accent="amber"
        />
        <KpiCard
          label="CPL"
          value={formatCurrency(economics.cpl)}
          subtext={`Cost/SQL: ${formatCurrency(economics.costPerSql)}`}
          metricId="cpl"
          accent="navy"
        />
        <KpiCard
          label="Campaign ROI (GP)"
          value={formatPercent(economics.grossProfitRoiPct, 1, true)}
          subtext={`Rev ROI (sep.): ${formatPercent(economics.revenueRoiPct, 1, true)}`}
          metricId="campaign_roi"
          badge={`${Math.round(filters.grossMargin * 100)}% GM`}
          badgeVariant={
            (economics.grossProfitRoiPct ?? 0) >= 0 ? "success" : "danger"
          }
          accent={(economics.grossProfitRoiPct ?? 0) >= 0 ? "emerald" : "red"}
        />
      </div>

      {/* Charts Row 1: Weekly Lead Generation + Monthly Acquisition Trends */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Weekly Lead Generation</CardTitle>
              <CardDescription>
                Deduplicated Leads, MQLs, and SQLs by acquisition week (ISO Monday)
              </CardDescription>
            </div>
            <ExplainabilityButton metricId="leads" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries.weekly} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: string) => v.slice(5)}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="leads"
                    name="Leads"
                    stroke={CHART_COLORS.navy}
                    fill="#0F2040"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="mqls"
                    name="MQLs"
                    stroke={CHART_COLORS.blue}
                    fill="#2563EB"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="sqls"
                    name="SQLs"
                    stroke={CHART_COLORS.teal}
                    fill="#0D9488"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Monthly Acquisition Trends</CardTitle>
              <CardDescription>
                Monthly volume progression across Leads, MQLs, Opportunities, and Won Customers
              </CardDescription>
            </div>
            <ExplainabilityButton metricId="customers" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={timeSeries.monthly} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="leads" name="Leads" fill={CHART_COLORS.navy} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="mqls" name="MQLs" fill={CHART_COLORS.blue} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="opportunities" name="Opportunities" fill={CHART_COLORS.sky} radius={[3, 3, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="customers"
                    name="Customers"
                    stroke={CHART_COLORS.teal}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Channel-wise Conversion + MQL-to-SQL Conversion Trend */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Channel-Wise Conversion Rates (%)</CardTitle>
              <CardDescription>
                Lead→MQL, MQL→SQL, and Opportunity Win Rate across acquisition channels
              </CardDescription>
            </div>
            <ExplainabilityButton metricId="lead_to_mql" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={channelPerformance.rows}
                  margin={{ top: 6, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="channel" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748B" }} unit="%" />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => `${v?.toFixed(1)}%`}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="leadToMqlPct" name="Lead→MQL %" fill={CHART_COLORS.navy} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="mqlToSqlPct" name="MQL→SQL %" fill={CHART_COLORS.blue} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="oppWinRatePct" name="Opp Win %" fill={CHART_COLORS.teal} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>MQL-to-SQL Conversion Rate Trend</CardTitle>
              <CardDescription>
                Monthly Marketing-to-Sales qualification handoff rate (45% enterprise benchmark)
              </CardDescription>
            </div>
            <ExplainabilityButton metricId="mql_to_sql" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeSeries.monthly} margin={{ top: 6, right: 16, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748B" }} unit="%" />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => `${v?.toFixed(1)}%`}
                  />
                  <ReferenceLine
                    y={45}
                    stroke={CHART_COLORS.amber}
                    strokeDasharray="4 4"
                    label={{ value: "45% Target", position: "right", fontSize: 10, fill: "#B45309" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="mqlToSqlPct"
                    name="MQL→SQL Rate"
                    stroke={CHART_COLORS.blue}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#1D4ED8" }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3: Pipeline Contribution + Revenue Attribution + Campaign Performance */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Pipeline Contribution by Channel</CardTitle>
              <CardDescription>Total CRM opportunity value generated</CardDescription>
            </div>
            <ExplainabilityButton metricId="pipeline_generated" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...channelPerformance.rows].sort((a, b) => b.pipeline - a.pipeline)}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: number) => `$${(v / 1_000_000).toFixed(1)}M`}
                  />
                  <YAxis
                    type="category"
                    dataKey="channel"
                    tick={{ fontSize: 10, fill: "#334155" }}
                    width={86}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Bar dataKey="pipeline" name="Pipeline" radius={[0, 3, 3, 0]}>
                    {channelPerformance.rows.map((_, idx) => (
                      <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Revenue Attribution ({modelMeta.shortName})</CardTitle>
              <CardDescription>
                Closed-won revenue allocated across multi-touch journeys
              </CardDescription>
            </div>
            <ExplainabilityButton metricId="attributed_revenue" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attribution.channels}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: number) => `$${(v / 1_000).toFixed(0)}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="channel"
                    tick={{ fontSize: 10, fill: "#334155" }}
                    width={86}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Bar dataKey="attributedRevenue" name="Attributed Revenue" fill={CHART_COLORS.teal} radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle>Top Campaign Performance</CardTitle>
              <CardDescription>Spend vs Pipeline (top 8 campaigns)</CardDescription>
            </div>
            <ExplainabilityButton metricId="campaign_roi" />
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCampaigns} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    tickFormatter={(v: number) => `$${(v / 1_000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    labelFormatter={(label) =>
                      topCampaigns.find((c) => c.name === label)?.fullName ?? String(label)
                    }
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="spend" name="Spend" fill={CHART_COLORS.slate} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="pipeline" name="Pipeline" fill={CHART_COLORS.navy} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Executive Campaign Decision Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Campaign Performance &amp; Attribution Ledger</CardTitle>
            <CardDescription>
              Ranked by attributed revenue under {modelMeta.name}. Gross-Profit ROI ({Math.round(filters.grossMargin * 100)}% margin) and Revenue ROI shown strictly separately.
            </CardDescription>
          </div>
          <Badge variant="outline">{campaignEconomics.length} campaigns</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Campaign</th>
                  <th className="px-3 py-2.5">Channel</th>
                  <th className="px-3 py-2.5 text-right">Spend</th>
                  <th className="px-3 py-2.5 text-right">Attr. Leads</th>
                  <th className="px-3 py-2.5 text-right">Attr. SQLs</th>
                  <th className="px-3 py-2.5 text-right">Pipeline</th>
                  <th className="px-3 py-2.5 text-right">Attr. Revenue</th>
                  <th className="px-3 py-2.5 text-right">GP ROI</th>
                  <th className="px-3 py-2.5 text-right">Rev ROI</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {campaignEconomics.map((c) => (
                  <tr key={c.campaignId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-sans">
                      <div className="font-medium text-navy-900">{c.campaignName}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.campaignId} · {c.objective}
                      </div>
                    </td>
                    <td className="px-3 py-2 font-sans text-slate-700">{c.channel}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.actualSpend)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(c.leads, 1)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(c.sqls, 1)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.pipeline)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-navy-900">
                      {formatCurrency(c.attributedRevenue)}
                    </td>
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
                    <td className="px-3 py-2 font-sans">
                      {c.isUnderperforming ? (
                        <Badge variant="danger">Flagged</Badge>
                      ) : (
                        <Badge variant="success">Healthy</Badge>
                      )}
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
