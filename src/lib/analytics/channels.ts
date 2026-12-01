import {
  ALL_CHANNELS,
  type CacMode,
  type ChannelName,
  type LeadRecord,
  type Opportunity,
  type TrafficMetric,
} from "@/lib/types";
import { roundTo, safeDiv, safePct } from "./utils";

export interface ChannelPerformanceRow {
  channel: ChannelName;
  spend: number;
  budget: number;
  visitors: number;
  leads: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  wonOpportunities: number;
  closedOpportunities: number;
  customers: number;
  pipeline: number;
  wonRevenue: number;
  attributedRevenue: number;
  visitorToLeadPct: number | null;
  leadToMqlPct: number | null;
  mqlToSqlPct: number | null;
  sqlToOppPct: number | null;
  oppWinRatePct: number | null;
  customerConversionPct: number | null;
  cpl: number | null;
  costPerMql: number | null;
  costPerSql: number | null;
  marketingCac: number | null;
  fullyLoadedCac: number | null;
  activeCac: number | null;
  grossProfitRoiPct: number | null;
  revenueRoiPct: number | null;
  pipelineSharePct: number;
  compositeScore: number;
  classification: "Best Performing" | "High Efficiency" | "High Conversion" | "Healthy" | "Underperforming";
  rationale: string;
}

export interface ChannelDiagnosticSummary {
  bestPerforming: ChannelPerformanceRow | null;
  mostCostEfficient: ChannelPerformanceRow | null;
  highestConversion: ChannelPerformanceRow | null;
  highestRawLeadVolume: ChannelPerformanceRow | null;
  underperforming: ChannelPerformanceRow[];
  rawVolumeTrapNote: string | null;
}

export function computeChannelPerformance(params: {
  cleanLeads: LeadRecord[];
  opportunities: Opportunity[];
  traffic: TrafficMetric[];
  channelSpendMap: Map<ChannelName, number>;
  channelBudgetMap: Map<ChannelName, number>;
  attributedRevenueByChannel?: Map<ChannelName, number>;
  grossMargin: number;
  salesOverheadRatio: number;
  cacMode: CacMode;
}): { rows: ChannelPerformanceRow[]; summary: ChannelDiagnosticSummary } {
  const oppByLead = new Map<
    string,
    { count: number; won: number; closed: number; pipeline: number; wonRev: number }
  >();
  for (const o of params.opportunities) {
    const cur = oppByLead.get(o.lead_id) ?? {
      count: 0,
      won: 0,
      closed: 0,
      pipeline: 0,
      wonRev: 0,
    };
    cur.count += 1;
    cur.pipeline += o.opportunity_value || 0;
    if (o.status === "Won") {
      cur.won += 1;
      cur.closed += 1;
      cur.wonRev += o.opportunity_value || 0;
    } else if (o.status === "Lost") {
      cur.closed += 1;
    }
    oppByLead.set(o.lead_id, cur);
  }

  const visitorsByChannel = new Map<ChannelName, number>();
  for (const t of params.traffic) {
    visitorsByChannel.set(t.channel, (visitorsByChannel.get(t.channel) ?? 0) + t.visitors);
  }

  const baseRows = ALL_CHANNELS.map((channel) => {
    const cLeads = params.cleanLeads.filter((l) => l.channel === channel);
    const leads = cLeads.length;
    const mqls = cLeads.filter((l) => Boolean(l.mql_date)).length;
    const sqls = cLeads.filter((l) => Boolean(l.sql_date)).length;
    const customers = cLeads.filter((l) => Boolean(l.customer_conversion_date)).length;

    let opportunities = 0;
    let wonOpportunities = 0;
    let closedOpportunities = 0;
    let pipeline = 0;
    let wonRevenue = 0;
    for (const l of cLeads) {
      const o = oppByLead.get(l.lead_id);
      if (o) {
        opportunities += o.count;
        wonOpportunities += o.won;
        closedOpportunities += o.closed;
        pipeline += o.pipeline;
        wonRevenue += o.wonRev;
      }
    }

    const spend = Math.round((params.channelSpendMap.get(channel) ?? 0) * 100) / 100;
    const budget = Math.round((params.channelBudgetMap.get(channel) ?? 0) * 100) / 100;
    const visitors = visitorsByChannel.get(channel) ?? 0;
    const attributedRevenue =
      params.attributedRevenueByChannel?.get(channel) ?? wonRevenue;

    const grossProfit = attributedRevenue * params.grossMargin;
    const marketingCac = roundTo(safeDiv(spend, customers), 2);
    const fullyLoadedCac = roundTo(safeDiv(spend * (1 + params.salesOverheadRatio), customers), 2);
    const activeCac = params.cacMode === "fully_loaded" ? fullyLoadedCac : marketingCac;

    return {
      channel,
      spend,
      budget,
      visitors,
      leads,
      mqls,
      sqls,
      opportunities,
      wonOpportunities,
      closedOpportunities,
      customers,
      pipeline: Math.round(pipeline * 100) / 100,
      wonRevenue: Math.round(wonRevenue * 100) / 100,
      attributedRevenue: Math.round(attributedRevenue * 100) / 100,
      visitorToLeadPct: roundTo(safePct(leads, visitors), 2),
      leadToMqlPct: roundTo(safePct(mqls, leads), 1),
      mqlToSqlPct: roundTo(safePct(sqls, mqls), 1),
      sqlToOppPct: roundTo(safePct(opportunities, sqls), 1),
      oppWinRatePct: roundTo(safePct(wonOpportunities, closedOpportunities), 1),
      customerConversionPct: roundTo(safePct(customers, leads), 2),
      cpl: roundTo(safeDiv(spend, leads), 2),
      costPerMql: roundTo(safeDiv(spend, mqls), 2),
      costPerSql: roundTo(safeDiv(spend, sqls), 2),
      marketingCac,
      fullyLoadedCac,
      activeCac,
      grossProfitRoiPct: roundTo(safePct(grossProfit - spend, spend), 1),
      revenueRoiPct: roundTo(safePct(attributedRevenue - spend, spend), 1),
      pipelineSharePct: 0,
      compositeScore: 0,
      classification: "Healthy" as ChannelPerformanceRow["classification"],
      rationale: "",
    };
  });

  const totalPipeline = baseRows.reduce((s, r) => s + r.pipeline, 0);

  // Normalize multi-factor metrics across active channels (NEVER rewards raw lead count!)
  const active = baseRows.filter((r) => r.leads > 0);
  const maxRoi = Math.max(...active.map((r) => r.grossProfitRoiPct ?? 0), 1);
  const minRoi = Math.min(...active.map((r) => r.grossProfitRoiPct ?? 0), 0);
  const maxCustConv = Math.max(...active.map((r) => r.customerConversionPct ?? 0), 1);
  const maxPipeEff = Math.max(
    ...active.map((r) => (r.spend > 0 ? r.pipeline / r.spend : 0)),
    1
  );
  const validCacs = active.map((r) => r.activeCac).filter((v): v is number => v !== null && v > 0);
  const minCac = validCacs.length > 0 ? Math.min(...validCacs) : 1;
  const maxCac = validCacs.length > 0 ? Math.max(...validCacs) : 1;

  const scoredRows: ChannelPerformanceRow[] = baseRows.map((r) => {
    const pipelineSharePct =
      totalPipeline > 0 ? roundTo((r.pipeline / totalPipeline) * 100, 1) ?? 0 : 0;

    if (r.leads === 0) {
      return {
        ...r,
        pipelineSharePct,
        compositeScore: 0,
        classification: "Underperforming",
        rationale: "No acquired leads in the selected filter window.",
      };
    }

    // Multi-factor quantitative score (0–100):
    // 35% Gross-Profit ROI + 25% CAC Efficiency + 25% Lead-to-Customer Conversion + 15% Pipeline-to-Spend Multiple
    const roiNorm =
      maxRoi > minRoi ? ((r.grossProfitRoiPct ?? minRoi) - minRoi) / (maxRoi - minRoi) : 0.5;
    const cacNorm =
      r.activeCac !== null && maxCac > minCac
        ? 1 - (r.activeCac - minCac) / (maxCac - minCac)
        : r.activeCac !== null
        ? 1
        : 0;
    const convNorm = (r.customerConversionPct ?? 0) / maxCustConv;
    const pipeEffNorm =
      r.spend > 0 ? Math.min(1, r.pipeline / r.spend / maxPipeEff) : 0;

    const compositeScore = Math.round(
      (roiNorm * 0.35 + cacNorm * 0.25 + convNorm * 0.25 + pipeEffNorm * 0.15) * 100
    );

    return {
      ...r,
      pipelineSharePct,
      compositeScore,
    };
  });

  // Identify diagnostic leaders (with volume threshold so 1-lead noise doesn't win)
  const qualified = scoredRows.filter((r) => r.leads >= 5);
  const bestPerforming =
    [...qualified].sort((a, b) => b.compositeScore - a.compositeScore)[0] ?? null;

  const mostCostEfficient =
    [...qualified]
      .filter((r) => r.activeCac !== null && r.customers > 0)
      .sort((a, b) => (a.activeCac ?? Infinity) - (b.activeCac ?? Infinity))[0] ?? null;

  const highestConversion =
    [...qualified]
      .filter((r) => r.customerConversionPct !== null)
      .sort((a, b) => (b.customerConversionPct ?? 0) - (a.customerConversionPct ?? 0))[0] ??
    null;

  const highestRawLeadVolume =
    [...scoredRows].sort((a, b) => b.leads - a.leads)[0] ?? null;

  const medianCac =
    validCacs.length > 0
      ? [...validCacs].sort((a, b) => a - b)[Math.floor(validCacs.length / 2)]
      : null;

  // Assign classifications & transparent rationales
  for (const r of scoredRows) {
    const isUnder =
      r.leads > 0 &&
      ((r.grossProfitRoiPct !== null && r.grossProfitRoiPct < 25) ||
        (r.customers === 0 && r.spend > 25000) ||
        (medianCac !== null &&
          r.activeCac !== null &&
          r.activeCac > medianCac * 1.85 &&
          (r.mqlToSqlPct ?? 0) < 45));

    if (isUnder) {
      r.classification = "Underperforming";
      const parts: string[] = [];
      if (r.grossProfitRoiPct !== null && r.grossProfitRoiPct < 25) {
        parts.push(`low Gross-Profit ROI (${r.grossProfitRoiPct.toFixed(1)}%)`);
      }
      if (r.activeCac !== null && medianCac !== null && r.activeCac > medianCac * 1.85) {
        parts.push(`elevated CAC ($${Math.round(r.activeCac).toLocaleString()})`);
      }
      if (r.customers === 0 && r.spend > 0) {
        parts.push(`zero closed customers on $${Math.round(r.spend).toLocaleString()} spend`);
      }
      r.rationale = `Flagged for ${parts.join(" and ")}. Reallocate or tighten targeting.`;
    } else if (bestPerforming && r.channel === bestPerforming.channel) {
      r.classification = "Best Performing";
      r.rationale = `Highest multi-factor score (${r.compositeScore}/100) balancing Gross-Profit ROI (${r.grossProfitRoiPct ?? 0}%), CAC efficiency, and downstream conversion.`;
    } else if (highestConversion && r.channel === highestConversion.channel) {
      r.classification = "High Conversion";
      r.rationale = `Top Lead-to-Customer conversion (${r.customerConversionPct ?? 0}%) and MQL-to-SQL quality (${r.mqlToSqlPct ?? 0}%).`;
    } else if (mostCostEfficient && r.channel === mostCostEfficient.channel) {
      r.classification = "High Efficiency";
      r.rationale = `Lowest valid CAC ($${Math.round(r.activeCac ?? 0).toLocaleString()}) with strong pipeline yield per dollar spent.`;
    } else if (r.leads > 0) {
      r.classification = "Healthy";
      r.rationale = `Positive contribution (Score ${r.compositeScore}/100, Gross-Profit ROI ${r.grossProfitRoiPct ?? "N/A"}%).`;
    }
  }

  const underperforming = scoredRows.filter((r) => r.classification === "Underperforming" && r.leads > 0);

  let rawVolumeTrapNote: string | null = null;
  if (
    highestRawLeadVolume &&
    bestPerforming &&
    highestRawLeadVolume.channel !== bestPerforming.channel
  ) {
    rawVolumeTrapNote = `${highestRawLeadVolume.channel} generated the highest raw lead count (${highestRawLeadVolume.leads} leads), but is NOT ranked Best Performing because its Lead-to-MQL (${highestRawLeadVolume.leadToMqlPct ?? 0}%) and Gross-Profit ROI (${highestRawLeadVolume.grossProfitRoiPct ?? 0}%) trail ${bestPerforming.channel} (Score ${bestPerforming.compositeScore}/100, GP ROI ${bestPerforming.grossProfitRoiPct ?? 0}%).`;
  }

  return {
    rows: scoredRows.sort((a, b) => b.compositeScore - a.compositeScore),
    summary: {
      bestPerforming,
      mostCostEfficient,
      highestConversion,
      highestRawLeadVolume,
      underperforming,
      rawVolumeTrapNote,
    },
  };
}
