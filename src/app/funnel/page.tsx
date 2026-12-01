"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Clock, ShieldCheck } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { GlobalFilterBar } from "@/components/dashboard/GlobalFilterBar";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { ExplainabilityButton } from "@/components/dashboard/ExplainabilityDialog";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
} from "@/components/ui/primitives";
import { formatNumber, formatPercent } from "@/lib/analytics/utils";

const STAGE_COLORS = ["#0B162C", "#162E57", "#1D4ED8", "#0284C7", "#0D9488", "#059669"];

export default function FunnelAnalyticsPage() {
  const { analytics, filters } = useGrowthMetrics();
  const { funnel, deduplicationStats } = analytics;

  const postLeadStages = funnel.stages.filter((s) => s.stage !== "Visitors");

  const rateDefinitions = [
    {
      name: "Visitor-to-Lead Conversion",
      metricId: "visitor_to_lead",
      value: funnel.visitorToLeadPct,
      formula: "Leads / Visitors × 100",
      numerator: `${formatNumber(funnel.leads)} unique leads created`,
      denominator: `${formatNumber(funnel.visitors)} website visitors`,
    },
    {
      name: "Lead-to-MQL Conversion",
      metricId: "lead_to_mql",
      value: funnel.leadToMqlPct,
      formula: "MQLs / Leads × 100",
      numerator: `${formatNumber(funnel.mqls)} cohort MQLs`,
      denominator: `${formatNumber(funnel.leads)} unique cohort leads`,
    },
    {
      name: "MQL-to-SQL Conversion",
      metricId: "mql_to_sql",
      value: funnel.mqlToSqlPct,
      formula: "SQLs / MQLs × 100",
      numerator: `${formatNumber(funnel.sqls)} cohort SQLs`,
      denominator: `${formatNumber(funnel.mqls)} cohort MQLs`,
    },
    {
      name: "SQL-to-Opportunity Conversion",
      metricId: "sql_to_opp",
      value: funnel.sqlToOppPct,
      formula: "Opportunities / SQLs × 100",
      numerator: `${formatNumber(funnel.opportunities)} unique CRM opportunities`,
      denominator: `${formatNumber(funnel.sqls)} cohort SQLs`,
    },
    {
      name: "Opportunity Win Rate",
      metricId: "opp_win_rate",
      value: funnel.oppWinRatePct,
      formula: "Won Opportunities / Closed Opportunities × 100",
      numerator: `${formatNumber(funnel.wonOpportunities)} Closed-Won opportunities`,
      denominator: `${formatNumber(funnel.closedOpportunities)} Closed opportunities (${funnel.wonOpportunities} Won + ${funnel.lostOpportunities} Lost; ${funnel.openOpportunities} Open excluded)`,
    },
    {
      name: "Overall Customer Conversion",
      metricId: "customer_conversion",
      value: funnel.customerConversionPct,
      formula: "Customers / Leads × 100",
      numerator: `${formatNumber(funnel.customers)} won enterprise customers`,
      denominator: `${formatNumber(funnel.leads)} unique cohort leads`,
    },
  ];

  return (
    <div>
      <SectionHeader
        title="Marketing Funnel Analytics"
        description="End-to-end B2B conversion funnel from Visitors to Paying Customers using deduplicated lead IDs and transparent cohort definitions."
      />

      <GlobalFilterBar />

      {/* Methodology & Deduplication Banner */}
      <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-xs text-navy-900">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <div className="font-semibold">
              Cohort &amp; Deduplication Governance ({filters.startDate} to {filters.endDate})
            </div>
            <p className="mt-1 leading-relaxed text-slate-700">{funnel.cohortDefinition}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="navy">
                Unique Lead IDs Enforced: {deduplicationStats.filteredLeadsCount}
              </Badge>
              <Badge variant="outline">
                Raw Duplicates Excluded Globally: {deduplicationStats.duplicatesRemoved}
              </Badge>
              <Badge variant="outline">
                Invalid Stage Timestamps Sanitized: {deduplicationStats.sanitizedTimestamps}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* All 6 Required Conversion Rate Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          label="Visitor → Lead"
          value={formatPercent(funnel.visitorToLeadPct, 2)}
          subtext={`${formatNumber(funnel.leads)} / ${formatNumber(funnel.visitors)}`}
          metricId="visitor_to_lead"
          accent="navy"
        />
        <KpiCard
          label="Lead → MQL"
          value={formatPercent(funnel.leadToMqlPct, 1)}
          subtext={`${formatNumber(funnel.mqls)} / ${formatNumber(funnel.leads)}`}
          metricId="lead_to_mql"
          accent="blue"
        />
        <KpiCard
          label="MQL → SQL"
          value={formatPercent(funnel.mqlToSqlPct, 1)}
          subtext={`${formatNumber(funnel.sqls)} / ${formatNumber(funnel.mqls)}`}
          metricId="mql_to_sql"
          accent="blue"
        />
        <KpiCard
          label="SQL → Opp"
          value={formatPercent(funnel.sqlToOppPct, 1)}
          subtext={`${formatNumber(funnel.opportunities)} / ${formatNumber(funnel.sqls)}`}
          metricId="sql_to_opp"
          accent="blue"
        />
        <KpiCard
          label="Opp Win Rate"
          value={formatPercent(funnel.oppWinRatePct, 1)}
          subtext={`${funnel.wonOpportunities} Won / ${funnel.closedOpportunities} Closed`}
          metricId="opp_win_rate"
          accent="emerald"
        />
        <KpiCard
          label="Customer Conv."
          value={formatPercent(funnel.customerConversionPct, 2)}
          subtext={`${funnel.customers} / ${funnel.leads} leads`}
          metricId="customer_conversion"
          accent="emerald"
        />
      </div>

      {/* Funnel Visualization + Stage Velocity */}
      <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Interactive B2B Conversion Funnel (Post-Capture Progression)</CardTitle>
            <CardDescription>
              Unique Leads → MQLs → SQLs → Opportunities → Customers (Visitors = {formatNumber(funnel.visitors)} at top of funnel)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={postLeadStages}
                  layout="vertical"
                  margin={{ top: 8, right: 32, left: 20, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    tick={{ fontSize: 12, fill: "#0F2040", fontWeight: 600 }}
                    width={100}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }}
                    formatter={(val: number) => [formatNumber(val), "Unique Count"]}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {postLeadStages.map((_, i) => (
                      <Cell key={i} fill={STAGE_COLORS[i + 1]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-blue-700" />
              Funnel Stage Velocity
            </CardTitle>
            <CardDescription>
              Median elapsed calendar days between validated lifecycle timestamps
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: "Lead → MQL", days: funnel.velocity.leadToMqlMedianDays },
              { label: "MQL → SQL", days: funnel.velocity.mqlToSqlMedianDays },
              { label: "SQL → Opportunity", days: funnel.velocity.sqlToOppMedianDays },
              { label: "Opportunity → Won", days: funnel.velocity.oppToCustomerMedianDays },
              { label: "Full Cycle (Lead → Customer, Median)", days: funnel.velocity.leadToCustomerMedianDays },
              { label: "Full Cycle (Lead → Customer, Mean)", days: funnel.velocity.leadToCustomerMeanDays },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono font-semibold text-navy-900">
                  {item.days !== null ? `${item.days} days` : "N/A"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Explicit Numerator, Denominator, Formula & Cohort Table */}
      <Card>
        <CardHeader>
          <CardTitle>Conversion Rate Specification &amp; Audit Table</CardTitle>
          <CardDescription>
            Exact numerator, denominator, and formula documentation for every funnel conversion metric ({filters.startDate} to {filters.endDate})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5">Metric</th>
                  <th className="px-3 py-2.5 text-right">Calculated Rate</th>
                  <th className="px-3 py-2.5">Formula</th>
                  <th className="px-3 py-2.5">Numerator</th>
                  <th className="px-3 py-2.5">Denominator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rateDefinitions.map((r) => (
                  <tr key={r.name} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-semibold text-navy-900">
                      <span className="inline-flex items-center gap-1">
                        {r.name}
                        <ExplainabilityButton metricId={r.metricId} />
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-blue-800 tabular-nums">
                      {formatPercent(r.value, 2)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                      {r.formula}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{r.numerator}</td>
                    <td className="px-3 py-2.5 text-slate-600">{r.denominator}</td>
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
