import type {
  Experiment,
  MarketingDataset,
} from "@/lib/types";
import { computeChannelPerformance, type ChannelPerformanceRow } from "./channels";
import { computeEconomics, buildCampaignEconomics, type CampaignEconomicsRow } from "./economics";
import { evaluateExperiment, type ExperimentEvaluation } from "./experiments";
import { computeFunnel } from "./funnel";
import { deduplicateLeads, formatCurrency, formatPercent, parseDateMs, roundTo, toCsvString } from "./utils";

export interface WeeklyGrowthReport {
  reportTitle: string;
  generatedAt: string;
  periodStart: string;
  periodEnd: string;
  priorPeriodStart: string;
  priorPeriodEnd: string;
  isSyntheticData: boolean;
  // Sections 1-7: Core KPIs + Period-over-Period deltas
  metrics: {
    spend: number;
    priorSpend: number;
    leads: number;
    priorLeads: number;
    mqls: number;
    priorMqls: number;
    sqls: number;
    priorSqls: number;
    opportunities: number;
    priorOpportunities: number;
    pipelineContribution: number;
    priorPipeline: number;
    wonRevenue: number;
    customers: number;
    marketingCac: number | null;
    fullyLoadedCac: number | null;
    cpl: number | null;
    mqlToSqlPct: number | null;
    grossProfitRoiPct: number | null;
    revenueRoiPct: number | null;
  };
  // Section 8: Channel performance
  channelPerformance: ChannelPerformanceRow[];
  // Section 9: Experiment outcomes
  experimentOutcomes: Array<{
    experiment: Experiment;
    evaluation: ExperimentEvaluation;
  }>;
  // Section 10: Underperforming campaigns
  underperformingCampaigns: CampaignEconomicsRow[];
  // Section 11: Key insights (STRICTLY factual observations from computed data)
  observations: string[];
  // Section 12: Recommended next actions (STRICTLY separated from observations)
  recommendations: Array<{
    priority: "P0" | "P1" | "P2";
    action: string;
    expectedImpact: string;
    owner: string;
  }>;
}

export function generateWeeklyReport(params: {
  dataset: MarketingDataset;
  periodStart: string;
  periodEnd: string;
  grossMargin?: number;
  salesOverheadRatio?: number;
}): WeeklyGrowthReport {
  const grossMargin = params.grossMargin ?? 0.80;
  const salesOverheadRatio = params.salesOverheadRatio ?? 0.35;

  const startMs = parseDateMs(`${params.periodStart}T00:00:00Z`) ?? 0;
  const endMs = parseDateMs(`${params.periodEnd}T23:59:59Z`) ?? Date.now();
  const durationMs = Math.max(86_400_000, endMs - startMs + 1000);
  const priorEndMs = startMs - 1000;
  const priorStartMs = priorEndMs - durationMs + 1000;

  const priorPeriodStart = new Date(priorStartMs).toISOString().slice(0, 10);
  const priorPeriodEnd = new Date(priorEndMs).toISOString().slice(0, 10);

  const { cleanLeads } = deduplicateLeads(params.dataset.leads_raw);

  const inRange = (iso: string, sMs: number, eMs: number) => {
    const ms = parseDateMs(iso);
    return ms !== null && ms >= sMs && ms <= eMs;
  };

  const curLeads = cleanLeads.filter((l) => inRange(l.creation_date, startMs, endMs));
  const prevLeads = cleanLeads.filter((l) => inRange(l.creation_date, priorStartMs, priorEndMs));

  const curTraffic = params.dataset.traffic_metrics.filter((t) =>
    inRange(`${t.date}T12:00:00Z`, startMs, endMs)
  );
  const prevTraffic = params.dataset.traffic_metrics.filter((t) =>
    inRange(`${t.date}T12:00:00Z`, priorStartMs, priorEndMs)
  );

  const curLeadIds = new Set(curLeads.map((l) => l.lead_id));
  const prevLeadIds = new Set(prevLeads.map((l) => l.lead_id));

  const curOpps = params.dataset.opportunities.filter((o) => curLeadIds.has(o.lead_id));
  const prevOpps = params.dataset.opportunities.filter((o) => prevLeadIds.has(o.lead_id));

  const curFunnel = computeFunnel(curLeads, curOpps, curTraffic, {
    startDate: params.periodStart,
    endDate: params.periodEnd,
  });
  const prevFunnel = computeFunnel(prevLeads, prevOpps, prevTraffic, {
    startDate: priorPeriodStart,
    endDate: priorPeriodEnd,
  });

  // Spend in window from prorated traffic spend_daily (exact match to campaign total over full range)
  const fullRangeStart = params.dataset.metadata.date_range.start;
  const fullRangeEnd = params.dataset.metadata.date_range.end;
  const isFullRange = params.periodStart <= fullRangeStart && params.periodEnd >= fullRangeEnd;

  const campSpendMap = new Map<string, number>();
  const campBudgetMap = new Map<string, number>();
  const chanSpendMap = new Map<string, number>();
  const chanBudgetMap = new Map<string, number>();

  if (isFullRange) {
    for (const c of params.dataset.campaigns) {
      campSpendMap.set(c.campaign_id, c.actual_expenditure);
      campBudgetMap.set(c.campaign_id, c.budget);
      chanSpendMap.set(c.channel, (chanSpendMap.get(c.channel) ?? 0) + c.actual_expenditure);
      chanBudgetMap.set(c.channel, (chanBudgetMap.get(c.channel) ?? 0) + c.budget);
    }
  } else {
    for (const t of curTraffic) {
      campSpendMap.set(t.campaign_id, (campSpendMap.get(t.campaign_id) ?? 0) + t.spend_daily);
      chanSpendMap.set(t.channel, (chanSpendMap.get(t.channel) ?? 0) + t.spend_daily);
    }
    const windowDays = Math.max(1, durationMs / 86_400_000);
    for (const c of params.dataset.campaigns) {
      const cDays = Math.max(
        1,
        ((parseDateMs(c.end_date) ?? endMs) - (parseDateMs(c.start_date) ?? startMs)) / 86_400_000
      );
      const proratedBudget = Math.round(c.budget * Math.min(1, windowDays / cDays) * 100) / 100;
      campBudgetMap.set(c.campaign_id, proratedBudget);
      chanBudgetMap.set(c.channel, (chanBudgetMap.get(c.channel) ?? 0) + proratedBudget);
    }
  }

  const curSpend = Array.from(campSpendMap.values()).reduce((s, v) => s + v, 0);
  const curBudget = Array.from(campBudgetMap.values()).reduce((s, v) => s + v, 0);
  const prevSpend = prevTraffic.reduce((s, t) => s + t.spend_daily, 0);

  const curEcon = computeEconomics({
    funnel: curFunnel,
    totalSpend: curSpend,
    totalBudget: curBudget,
    grossMargin,
    salesOverheadRatio,
  });

  const channelPerf = computeChannelPerformance({
    cleanLeads: curLeads,
    opportunities: curOpps,
    traffic: curTraffic,
    channelSpendMap: chanSpendMap as Map<ChannelPerformanceRow["channel"], number>,
    channelBudgetMap: chanBudgetMap as Map<ChannelPerformanceRow["channel"], number>,
    grossMargin,
    salesOverheadRatio,
    cacMode: "marketing_only",
  });

  // Campaign-level stats for underperforming detection
  const oppByLead = new Map<string, { count: number; pipeline: number; wonRev: number }>();
  for (const o of curOpps) {
    const cur = oppByLead.get(o.lead_id) ?? { count: 0, pipeline: 0, wonRev: 0 };
    cur.count += 1;
    cur.pipeline += o.opportunity_value || 0;
    if (o.status === "Won") cur.wonRev += o.opportunity_value || 0;
    oppByLead.set(o.lead_id, cur);
  }
  const campStats = new Map<
    string,
    {
      leads: number;
      mqls: number;
      sqls: number;
      opportunities: number;
      customers: number;
      pipeline: number;
      attributedRevenue: number;
    }
  >();
  for (const l of curLeads) {
    const s = campStats.get(l.campaign_id) ?? {
      leads: 0,
      mqls: 0,
      sqls: 0,
      opportunities: 0,
      customers: 0,
      pipeline: 0,
      attributedRevenue: 0,
    };
    s.leads += 1;
    if (l.mql_date) s.mqls += 1;
    if (l.sql_date) s.sqls += 1;
    if (l.customer_conversion_date) s.customers += 1;
    const o = oppByLead.get(l.lead_id);
    if (o) {
      s.opportunities += o.count;
      s.pipeline += o.pipeline;
      s.attributedRevenue += o.wonRev;
    }
    campStats.set(l.campaign_id, s);
  }

  const campaignEcon = buildCampaignEconomics({
    campaigns: params.dataset.campaigns,
    campaignSpendMap: campSpendMap,
    campaignBudgetMap: campBudgetMap,
    campaignStatsMap: campStats,
    grossMargin,
    salesOverheadRatio,
  });
  const underperformingCampaigns = campaignEcon.filter((c) => c.isUnderperforming);

  const experimentOutcomes = params.dataset.experiments.map((experiment) => ({
    experiment,
    evaluation: evaluateExperiment(experiment),
  }));

  // Section 11: STRICTLY DATA-GROUNDED OBSERVATIONS
  const observations: string[] = [];
  const leadDelta = curFunnel.leads - prevFunnel.leads;
  const leadDeltaStr =
    prevFunnel.leads > 0
      ? `${leadDelta >= 0 ? "+" : ""}${roundTo((leadDelta / prevFunnel.leads) * 100, 1)}% vs prior period`
      : "no prior period baseline";

  observations.push(
    `Marketing invested ${formatCurrency(curEcon.marketingSpend)} generating ${curFunnel.leads} unique leads (${leadDeltaStr}), ${curFunnel.mqls} MQLs (${formatPercent(curFunnel.leadToMqlPct)}), ${curFunnel.sqls} SQLs (MQL-to-SQL: ${formatPercent(curFunnel.mqlToSqlPct)}), and ${formatCurrency(curFunnel.pipelineValue)} in qualified pipeline.`
  );

  if (curEcon.marketingCac !== null) {
    observations.push(
      `Marketing-only CAC stands at ${formatCurrency(curEcon.marketingCac)} (Fully Loaded CAC: ${formatCurrency(curEcon.fullyLoadedCac)}), with Gross-Profit Campaign ROI of ${formatPercent(curEcon.grossProfitRoiPct)} (separate Revenue-based ROI: ${formatPercent(curEcon.revenueRoiPct)}).`
    );
  } else {
    observations.push(
      `Zero closed-won customers matured strictly within ${params.periodStart}–${params.periodEnd} (typical enterprise sales cycles require 45–90 days); CPL is ${formatCurrency(curEcon.cpl)} and Cost per SQL is ${formatCurrency(curEcon.costPerSql)}.`
    );
  }

  if (channelPerf.summary.bestPerforming) {
    const bp = channelPerf.summary.bestPerforming;
    observations.push(
      `Top multi-factor performing channel is ${bp.channel} (Score ${bp.compositeScore}/100, GP ROI ${formatPercent(bp.grossProfitRoiPct)}, Pipeline ${formatCurrency(bp.pipeline)}).`
    );
  }
  if (channelPerf.summary.rawVolumeTrapNote) {
    observations.push(channelPerf.summary.rawVolumeTrapNote);
  }

  const winners = experimentOutcomes.filter(
    (e) => e.evaluation.statisticallySignificant && (e.evaluation.absoluteDiffPctPts ?? 0) > 0 && e.evaluation.guardrailPassed
  );
  const guardrailFails = experimentOutcomes.filter((e) => !e.evaluation.guardrailPassed);
  const underpowered = experimentOutcomes.filter(
    (e) => e.experiment.status === "Running" && !e.evaluation.sampleSizeSufficient
  );
  observations.push(
    `Experimentation Lab: ${winners.length} statistically significant winner(s) passed all guardrails; ${guardrailFails.length} test(s) stopped due to guardrail breach; ${underpowered.length} running test(s) remain below minimum sample size and cannot be called yet.`
  );

  if (underperformingCampaigns.length > 0) {
    const worst = underperformingCampaigns[0];
    observations.push(
      `${underperformingCampaigns.length} underperforming campaign(s) flagged — led by "${worst.campaignName}" (${formatCurrency(worst.actualSpend)} spent; ${worst.underperformanceReason}).`
    );
  }

  // Section 12: RECOMMENDED NEXT ACTIONS (Strictly separated from observations)
  const recommendations: WeeklyGrowthReport["recommendations"] = [];
  if (underperformingCampaigns.length > 0) {
    const worst = underperformingCampaigns[0];
    recommendations.push({
      priority: "P0",
      action: `Pause or cap spend on "${worst.campaignName}" and reallocate 50% of its remaining budget toward ${channelPerf.summary.bestPerforming?.channel ?? "Webinars/SEO"}.`,
      expectedImpact: "Reduce blended CPL/CAC and improve MQL-to-SQL acceptance rate within 30 days.",
      owner: "Demand Generation Lead",
    });
  }
  if (guardrailFails.length > 0) {
    recommendations.push({
      priority: "P0",
      action: `Keep "${guardrailFails[0].experiment.name}" stopped; launch firmographic auto-enrichment follow-up test to recover conversion lift without violating MQL quality guardrails.`,
      expectedImpact: "Protect SDR capacity while capturing +15–25% qualified demo conversions.",
      owner: "Growth Product & RevOps",
    });
  }
  if (winners.length > 0) {
    recommendations.push({
      priority: "P1",
      action: `Scale winning treatment from "${winners[0].experiment.name}" (${formatPercent(winners[0].evaluation.relativeLiftPct, 1, true)} lift) to EU and APAC regional landing pages.`,
      expectedImpact: "Compound visitor-to-lead conversion across international paid & organic traffic.",
      owner: "Web Growth Marketing",
    });
  }
  if (underpowered.length > 0) {
    recommendations.push({
      priority: "P2",
      action: `Maintain traffic allocation on "${underpowered[0].experiment.name}" until reaching >= ${underpowered[0].experiment.min_sample_size.toLocaleString()} exposures per variant before making a ship/no-ship call.`,
      expectedImpact: "Prevent false-positive peeking errors and preserve statistical rigor.",
      owner: "Growth Analytics",
    });
  }
  recommendations.push({
    priority: "P2",
    action: "Reconcile missing actual media costs and normalize UTM naming flagged in the Data Quality Audit before monthly board reporting.",
    expectedImpact: "Eliminate attribution blind spots and restore 100% spend-to-pipeline accuracy.",
    owner: "Marketing Operations",
  });

  return {
    reportTitle: `GrowthMetrics Executive Growth Report (${params.periodStart} to ${params.periodEnd})`,
    generatedAt: new Date().toISOString(),
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    priorPeriodStart,
    priorPeriodEnd,
    isSyntheticData: params.dataset.metadata.is_synthetic,
    metrics: {
      spend: curEcon.marketingSpend,
      priorSpend: Math.round(prevSpend * 100) / 100,
      leads: curFunnel.leads,
      priorLeads: prevFunnel.leads,
      mqls: curFunnel.mqls,
      priorMqls: prevFunnel.mqls,
      sqls: curFunnel.sqls,
      priorSqls: prevFunnel.sqls,
      opportunities: curFunnel.opportunities,
      priorOpportunities: prevFunnel.opportunities,
      pipelineContribution: curFunnel.pipelineValue,
      priorPipeline: prevFunnel.pipelineValue,
      wonRevenue: curFunnel.wonRevenue,
      customers: curFunnel.customers,
      marketingCac: curEcon.marketingCac,
      fullyLoadedCac: curEcon.fullyLoadedCac,
      cpl: curEcon.cpl,
      mqlToSqlPct: curFunnel.mqlToSqlPct,
      grossProfitRoiPct: curEcon.grossProfitRoiPct,
      revenueRoiPct: curEcon.revenueRoiPct,
    },
    channelPerformance: channelPerf.rows,
    experimentOutcomes,
    underperformingCampaigns,
    observations,
    recommendations,
  };
}

export function weeklyReportToCsv(report: WeeklyGrowthReport): string {
  const rows: Array<Record<string, unknown>> = [
    { section: "Executive Summary", item: "Reporting Period", value: `${report.periodStart} to ${report.periodEnd}`, notes: report.isSyntheticData ? "SYNTHETIC DEMO DATA" : "Live Data" },
    { section: "Executive Summary", item: "Marketing Spend", value: report.metrics.spend, notes: `Prior: ${report.metrics.priorSpend}` },
    { section: "Executive Summary", item: "Leads Generated", value: report.metrics.leads, notes: `Prior: ${report.metrics.priorLeads}` },
    { section: "Executive Summary", item: "MQLs", value: report.metrics.mqls, notes: `Prior: ${report.metrics.priorMqls}` },
    { section: "Executive Summary", item: "SQLs", value: report.metrics.sqls, notes: `Prior: ${report.metrics.priorSqls}` },
    { section: "Executive Summary", item: "Opportunities", value: report.metrics.opportunities, notes: `Prior: ${report.metrics.priorOpportunities}` },
    { section: "Executive Summary", item: "Pipeline Contribution", value: report.metrics.pipelineContribution, notes: `Prior: ${report.metrics.priorPipeline}` },
    { section: "Executive Summary", item: "Marketing-Only CAC", value: report.metrics.marketingCac ?? "N/A", notes: `Fully Loaded CAC: ${report.metrics.fullyLoadedCac ?? "N/A"}` },
    { section: "Executive Summary", item: "Gross-Profit ROI (%)", value: report.metrics.grossProfitRoiPct ?? "N/A", notes: `Revenue ROI (%): ${report.metrics.revenueRoiPct ?? "N/A"}` },
  ];

  for (const ch of report.channelPerformance) {
    rows.push({
      section: "Channel Performance",
      item: ch.channel,
      value: ch.pipeline,
      notes: `Spend: ${ch.spend} | Leads: ${ch.leads} | SQLs: ${ch.sqls} | CAC: ${ch.marketingCac ?? "N/A"} | GP ROI: ${ch.grossProfitRoiPct ?? "N/A"}% | Class: ${ch.classification}`,
    });
  }
  for (const uc of report.underperformingCampaigns) {
    rows.push({
      section: "Underperforming Campaigns",
      item: `${uc.campaignId} - ${uc.campaignName}`,
      value: uc.actualSpend,
      notes: uc.underperformanceReason ?? "",
    });
  }
  for (const obs of report.observations) {
    rows.push({ section: "Key Insights (Observations)", item: "Observation", value: "", notes: obs });
  }
  for (const rec of report.recommendations) {
    rows.push({
      section: "Recommended Next Actions",
      item: `[${rec.priority}] ${rec.owner}`,
      value: rec.expectedImpact,
      notes: rec.action,
    });
  }
  return toCsvString(["section", "item", "value", "notes"], rows);
}
