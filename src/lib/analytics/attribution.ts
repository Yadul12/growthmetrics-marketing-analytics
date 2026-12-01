import type {
  AttributionModel,
  Campaign,
  ChannelName,
  LeadRecord,
  Opportunity,
  Touchpoint,
} from "@/lib/types";
import { parseDateMs, roundTo } from "./utils";

export interface AttributionModelMeta {
  id: AttributionModel;
  name: string;
  shortName: string;
  ruleSummary: string;
  methodology: string;
  bestUsedFor: string;
  caveat: string;
}

export const ATTRIBUTION_MODEL_META: Record<AttributionModel, AttributionModelMeta> = {
  first_touch: {
    id: "first_touch",
    name: "First-Touch Attribution",
    shortName: "First-Touch",
    ruleSummary: "100% credit to the earliest qualifying touchpoint in the lookback window.",
    methodology:
      "Assigns weight 1.0 to touchpoint #1 chronologically within the configured lookback window and 0.0 to all subsequent touches. Every attributed lead's weights sum strictly to 100%.",
    bestUsedFor: "Measuring top-of-funnel demand creation and initial brand discovery channels.",
    caveat: "Ignores mid-funnel nurturing and closing touchpoints that convert interest into pipeline.",
  },
  last_touch: {
    id: "last_touch",
    name: "Last-Touch Attribution",
    shortName: "Last-Touch",
    ruleSummary: "100% credit to the final qualifying touchpoint before conversion.",
    methodology:
      "Assigns weight 1.0 to the most recent touchpoint prior to the lead's furthest conversion milestone within the lookback window and 0.0 to earlier touches.",
    bestUsedFor: "Evaluating high-intent capture and late-stage conversion offers (demos, webinars).",
    caveat: "Systematically undervalues upstream discovery (SEO, ABM awareness, content) that created intent.",
  },
  linear: {
    id: "linear",
    name: "Linear Attribution",
    shortName: "Linear",
    ruleSummary: "Equal weight (1 / N) distributed across all N qualifying touchpoints.",
    methodology:
      "Each of the N recorded touchpoints within the lookback window receives weight 1/N. Sum of weights per lead equals N × (1/N) = 100%.",
    bestUsedFor: "Long enterprise B2B buying cycles where sustained multi-channel touch frequency matters.",
    caveat: "Treats low-intent passive impressions identically to high-intent executive demo interactions.",
  },
  position_based: {
    id: "position_based",
    name: "Position-Based (U-Shaped) Attribution",
    shortName: "Position-Based",
    ruleSummary: "40% First-Touch, 40% Last-Touch, 20% split across middle touches.",
    methodology:
      "Allocates 40% to the initiating touch, 40% to the closing touch, and 20%/(N-2) to each intermediate touch when N >= 3. Edge cases preserve exact 100% conservation: N=1 receives 100%; N=2 receives 50%/50%.",
    bestUsedFor: "Balanced B2B SaaS reporting that credits both demand creation and conversion capture plus nurture assists.",
    caveat: "The 40/20/40 split is a heuristic weighting convention, not an empirically estimated causal elasticity.",
  },
};

export const CAUSAL_DISCLAIMER =
  "Observational Attribution Notice: Multi-touch attribution allocates credit across recorded marketing touchpoints using deterministic rules. It does NOT prove causal incrementality. Validate budget reallocations with controlled A/B tests, holdouts, or geo-lift experiments.";

/**
 * Pure deterministic weight allocator.
 * Guarantees sum(weights) === 1.0 (within floating-point epsilon) for all n >= 1.
 */
export function allocateWeights(n: number, model: AttributionModel): number[] {
  if (n <= 0) return [];
  switch (model) {
    case "first_touch":
      return Array.from({ length: n }, (_, i) => (i === 0 ? 1 : 0));
    case "last_touch":
      return Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : 0));
    case "linear": {
      const w = 1 / n;
      return Array.from({ length: n }, () => w);
    }
    case "position_based": {
      if (n === 1) return [1];
      if (n === 2) return [0.5, 0.5];
      const mid = 0.2 / (n - 2);
      return Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 ? 0.4 : mid));
    }
  }
}

export interface CampaignAttributionRow {
  campaignId: string;
  campaignName: string;
  channel: ChannelName;
  spend: number;
  attributedLeads: number;
  attributedMqls: number;
  attributedSqls: number;
  attributedOpportunities: number;
  attributedCustomers: number;
  attributedPipeline: number;
  attributedRevenue: number;
  attributedGrossProfit: number;
  grossProfitRoiPct: number | null;
  revenueRoiPct: number | null;
}

export interface ChannelAttributionRow {
  channel: ChannelName;
  attributedLeads: number;
  attributedMqls: number;
  attributedSqls: number;
  attributedOpportunities: number;
  attributedCustomers: number;
  attributedPipeline: number;
  attributedRevenue: number;
  revenueSharePct: number;
}

export interface AttributionResult {
  model: AttributionModel;
  lookbackDays: number | null;
  attributedLeadCount: number;
  maxLeadWeightDeviation: number;
  weightsStrictlyConserved: boolean;
  totalAttributedLeads: number;
  totalAttributedPipeline: number;
  totalAttributedRevenue: number;
  campaigns: CampaignAttributionRow[];
  channels: ChannelAttributionRow[];
}

export interface ModelComparisonRow {
  channel: ChannelName;
  first_touch: number;
  last_touch: number;
  linear: number;
  position_based: number;
  deltaPositionVsLast: number;
}

export function computeAttribution(params: {
  cleanLeads: LeadRecord[];
  touchpoints: Touchpoint[];
  opportunities: Opportunity[];
  campaigns: Campaign[];
  model: AttributionModel;
  lookbackDays: number | null;
  grossMargin?: number;
  campaignSpendMap?: Map<string, number>;
}): AttributionResult {
  const grossMargin = params.grossMargin ?? 0.80;

  // Group opportunities by lead_id
  const oppByLead = new Map<
    string,
    { oppCount: number; pipeline: number; wonRevenue: number; isCustomer: boolean }
  >();
  for (const o of params.opportunities) {
    const cur = oppByLead.get(o.lead_id) ?? {
      oppCount: 0,
      pipeline: 0,
      wonRevenue: 0,
      isCustomer: false,
    };
    cur.oppCount += 1;
    cur.pipeline += o.opportunity_value || 0;
    if (o.status === "Won") {
      cur.wonRevenue += o.opportunity_value || 0;
      cur.isCustomer = true;
    }
    oppByLead.set(o.lead_id, cur);
  }

  // Group & chronologically sort touchpoints by lead_id
  const tpByLead = new Map<string, Touchpoint[]>();
  for (const tp of params.touchpoints) {
    const list = tpByLead.get(tp.lead_id) ?? [];
    list.push(tp);
    tpByLead.set(tp.lead_id, list);
  }
  for (const list of tpByLead.values()) {
    list.sort((a, b) => {
      const aMs = parseDateMs(a.timestamp) ?? 0;
      const bMs = parseDateMs(b.timestamp) ?? 0;
      if (aMs !== bMs) return aMs - bMs;
      return a.touchpoint_id.localeCompare(b.touchpoint_id);
    });
  }

  const campaignLookup = new Map<string, Campaign>();
  for (const c of params.campaigns) {
    campaignLookup.set(c.campaign_id, c);
  }

  const campAgg = new Map<
    string,
    {
      leads: number;
      mqls: number;
      sqls: number;
      opportunities: number;
      customers: number;
      pipeline: number;
      revenue: number;
    }
  >();

  const chanAgg = new Map<
    ChannelName,
    {
      leads: number;
      mqls: number;
      sqls: number;
      opportunities: number;
      customers: number;
      pipeline: number;
      revenue: number;
    }
  >();

  let maxWeightDev = 0;
  let attributedLeadCount = 0;

  for (const lead of params.cleanLeads) {
    const allTouches = tpByLead.get(lead.lead_id);
    // Fallback: if a lead has zero touchpoints, credit its primary acquisition campaign at 100%
    const effectiveTouches: Array<{ campaign_id: string; channel: ChannelName; timestamp: string }> =
      allTouches && allTouches.length > 0
        ? allTouches
        : [
            {
              campaign_id: lead.campaign_id,
              channel: lead.channel,
              timestamp: lead.creation_date,
            },
          ];

    const anchorIso =
      lead.customer_conversion_date ||
      lead.opportunity_date ||
      lead.sql_date ||
      lead.mql_date ||
      lead.creation_date;
    const anchorMs = parseDateMs(anchorIso);

    let qualifying = effectiveTouches;
    if (params.lookbackDays !== null && anchorMs !== null) {
      const lookbackMs = params.lookbackDays * 86_400_000;
      const filtered = effectiveTouches.filter((t) => {
        const tMs = parseDateMs(t.timestamp);
        if (tMs === null) return true;
        return tMs >= anchorMs - lookbackMs && tMs <= anchorMs + 86_400_000;
      });
      qualifying = filtered.length > 0 ? filtered : effectiveTouches;
    }

    const weights = allocateWeights(qualifying.length, params.model);
    const wSum = weights.reduce((acc, w) => acc + w, 0);
    maxWeightDev = Math.max(maxWeightDev, Math.abs(wSum - 1));
    attributedLeadCount += 1;

    const isMql = lead.mql_date ? 1 : 0;
    const isSql = lead.sql_date ? 1 : 0;
    const isCust = lead.customer_conversion_date ? 1 : 0;
    const oppInfo = oppByLead.get(lead.lead_id) ?? {
      oppCount: 0,
      pipeline: 0,
      wonRevenue: 0,
      isCustomer: false,
    };

    for (let i = 0; i < qualifying.length; i++) {
      const t = qualifying[i];
      const w = weights[i];

      const cRow = campAgg.get(t.campaign_id) ?? {
        leads: 0,
        mqls: 0,
        sqls: 0,
        opportunities: 0,
        customers: 0,
        pipeline: 0,
        revenue: 0,
      };
      cRow.leads += w;
      cRow.mqls += w * isMql;
      cRow.sqls += w * isSql;
      cRow.opportunities += w * oppInfo.oppCount;
      cRow.customers += w * isCust;
      cRow.pipeline += w * oppInfo.pipeline;
      cRow.revenue += w * oppInfo.wonRevenue;
      campAgg.set(t.campaign_id, cRow);

      const chRow = chanAgg.get(t.channel) ?? {
        leads: 0,
        mqls: 0,
        sqls: 0,
        opportunities: 0,
        customers: 0,
        pipeline: 0,
        revenue: 0,
      };
      chRow.leads += w;
      chRow.mqls += w * isMql;
      chRow.sqls += w * isSql;
      chRow.opportunities += w * oppInfo.oppCount;
      chRow.customers += w * isCust;
      chRow.pipeline += w * oppInfo.pipeline;
      chRow.revenue += w * oppInfo.wonRevenue;
      chanAgg.set(t.channel, chRow);
    }
  }

  const campaignRows: CampaignAttributionRow[] = Array.from(campAgg.entries())
    .map(([cid, vals]) => {
      const meta = campaignLookup.get(cid);
      const spend = params.campaignSpendMap?.get(cid) ?? meta?.actual_expenditure ?? 0;
      const gp = vals.revenue * grossMargin;
      return {
        campaignId: cid,
        campaignName: meta?.campaign_name ?? cid,
        channel: (meta?.channel ?? "LinkedIn") as ChannelName,
        spend: Math.round(spend * 100) / 100,
        attributedLeads: roundTo(vals.leads, 2) ?? 0,
        attributedMqls: roundTo(vals.mqls, 2) ?? 0,
        attributedSqls: roundTo(vals.sqls, 2) ?? 0,
        attributedOpportunities: roundTo(vals.opportunities, 2) ?? 0,
        attributedCustomers: roundTo(vals.customers, 2) ?? 0,
        attributedPipeline: Math.round(vals.pipeline * 100) / 100,
        attributedRevenue: Math.round(vals.revenue * 100) / 100,
        attributedGrossProfit: Math.round(gp * 100) / 100,
        grossProfitRoiPct: spend > 0 ? roundTo(((gp - spend) / spend) * 100, 1) : null,
        revenueRoiPct: spend > 0 ? roundTo(((vals.revenue - spend) / spend) * 100, 1) : null,
      };
    })
    .sort((a, b) => b.attributedRevenue - a.attributedRevenue);

  const totalRevenue = campaignRows.reduce((s, r) => s + r.attributedRevenue, 0);
  const totalPipeline = campaignRows.reduce((s, r) => s + r.attributedPipeline, 0);
  const totalLeads = campaignRows.reduce((s, r) => s + r.attributedLeads, 0);

  const channelRows: ChannelAttributionRow[] = Array.from(chanAgg.entries())
    .map(([channel, vals]) => ({
      channel,
      attributedLeads: roundTo(vals.leads, 2) ?? 0,
      attributedMqls: roundTo(vals.mqls, 2) ?? 0,
      attributedSqls: roundTo(vals.sqls, 2) ?? 0,
      attributedOpportunities: roundTo(vals.opportunities, 2) ?? 0,
      attributedCustomers: roundTo(vals.customers, 2) ?? 0,
      attributedPipeline: Math.round(vals.pipeline * 100) / 100,
      attributedRevenue: Math.round(vals.revenue * 100) / 100,
      revenueSharePct: totalRevenue > 0 ? roundTo((vals.revenue / totalRevenue) * 100, 1) ?? 0 : 0,
    }))
    .sort((a, b) => b.attributedRevenue - a.attributedRevenue);

  return {
    model: params.model,
    lookbackDays: params.lookbackDays,
    attributedLeadCount,
    maxLeadWeightDeviation: maxWeightDev,
    weightsStrictlyConserved: maxWeightDev < 1e-9,
    totalAttributedLeads: roundTo(totalLeads, 2) ?? 0,
    totalAttributedPipeline: Math.round(totalPipeline * 100) / 100,
    totalAttributedRevenue: Math.round(totalRevenue * 100) / 100,
    campaigns: campaignRows,
    channels: channelRows,
  };
}

export function computeModelComparison(params: {
  cleanLeads: LeadRecord[];
  touchpoints: Touchpoint[];
  opportunities: Opportunity[];
  campaigns: Campaign[];
  lookbackDays: number | null;
  grossMargin?: number;
}): {
  byModel: Record<AttributionModel, AttributionResult>;
  channelComparison: ModelComparisonRow[];
} {
  const models: AttributionModel[] = ["first_touch", "last_touch", "linear", "position_based"];
  const byModel = {} as Record<AttributionModel, AttributionResult>;
  for (const m of models) {
    byModel[m] = computeAttribution({ ...params, model: m });
  }

  const allChannels = new Set<ChannelName>();
  for (const m of models) {
    for (const ch of byModel[m].channels) allChannels.add(ch.channel);
  }

  const channelComparison: ModelComparisonRow[] = Array.from(allChannels)
    .map((ch) => {
      const getRev = (m: AttributionModel) =>
        byModel[m].channels.find((r) => r.channel === ch)?.attributedRevenue ?? 0;
      const ft = getRev("first_touch");
      const lt = getRev("last_touch");
      const lin = getRev("linear");
      const pos = getRev("position_based");
      return {
        channel: ch,
        first_touch: ft,
        last_touch: lt,
        linear: lin,
        position_based: pos,
        deltaPositionVsLast: Math.round((pos - lt) * 100) / 100,
      };
    })
    .sort((a, b) => b.position_based - a.position_based);

  return { byModel, channelComparison };
}
