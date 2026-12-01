import type {
  ChannelName,
  CohortDimension,
  FilterState,
  MarketingDataset,
} from "@/lib/types";
import { computeAttribution, computeModelComparison } from "./attribution";
import { computeChannelPerformance } from "./channels";
import { computeCohorts } from "./cohorts";
import { runDataQualityAudit } from "./data-quality";
import {
  buildCampaignEconomics,
  computeEconomics,
  computeMonthlyCacTrends,
} from "./economics";
import { evaluateExperiment, rankBacklog } from "./experiments";
import { computeFunnel, computeTimeSeries } from "./funnel";
import { deduplicateLeads, parseDateMs } from "./utils";

export function getDefaultFilters(dataset: MarketingDataset): FilterState {
  return {
    startDate: dataset.metadata.date_range.start,
    endDate: dataset.metadata.date_range.end,
    industry: "All",
    geography: "All",
    campaignId: "All",
    channel: "All",
    leadSource: "All",
    attributionModel: "position_based",
    lookbackDays: 180,
    cacMode: "marketing_only",
    grossMargin: 0.80,
    salesOverheadRatio: 0.35,
  };
}

export function getFilterOptions(dataset: MarketingDataset) {
  const { cleanLeads } = deduplicateLeads(dataset.leads_raw);
  const industries = Array.from(new Set(cleanLeads.map((l) => l.industry))).sort();
  const geographies = Array.from(new Set(cleanLeads.map((l) => l.geography))).sort();
  const channels = Array.from(new Set(dataset.campaigns.map((c) => c.channel))).sort();
  const leadSources = Array.from(new Set(cleanLeads.map((l) => l.acquisition_source))).sort();
  const campaigns = dataset.campaigns.map((c) => ({
    id: c.campaign_id,
    name: c.campaign_name,
    channel: c.channel,
  }));

  return { industries, geographies, channels, leadSources, campaigns };
}

export function runFullAnalytics(
  dataset: MarketingDataset,
  filters: FilterState,
  cohortDimension: CohortDimension = "acquisition_month"
) {
  const { cleanLeads: allCleanLeads, duplicateCount, sanitizedTimestampCount } =
    deduplicateLeads(dataset.leads_raw);

  const startMs = parseDateMs(`${filters.startDate}T00:00:00Z`) ?? 0;
  const endMs = parseDateMs(`${filters.endDate}T23:59:59Z`) ?? Number.MAX_SAFE_INTEGER;

  // Filter leads by ALL 6 global filters
  const filteredLeads = allCleanLeads.filter((l) => {
    const cMs = parseDateMs(l.creation_date);
    if (cMs === null || cMs < startMs || cMs > endMs) return false;
    if (filters.industry !== "All" && l.industry !== filters.industry) return false;
    if (filters.geography !== "All" && l.geography !== filters.geography) return false;
    if (filters.campaignId !== "All" && l.campaign_id !== filters.campaignId) return false;
    if (filters.channel !== "All" && l.channel !== filters.channel) return false;
    if (filters.leadSource !== "All" && l.acquisition_source !== filters.leadSource) return false;
    return true;
  });

  const activeLeadIds = new Set(filteredLeads.map((l) => l.lead_id));
  const activeCampaignIdsFromLeads = new Set(filteredLeads.map((l) => l.campaign_id));

  // Filter traffic coherently
  const filteredTraffic = dataset.traffic_metrics.filter((t) => {
    const tMs = parseDateMs(`${t.date}T12:00:00Z`);
    if (tMs === null || tMs < startMs || tMs > endMs) return false;
    if (filters.industry !== "All" && t.industry !== filters.industry) return false;
    if (filters.geography !== "All" && t.geography !== filters.geography) return false;
    if (filters.campaignId !== "All" && t.campaign_id !== filters.campaignId) return false;
    if (filters.channel !== "All" && t.channel !== filters.channel) return false;
    if (filters.leadSource !== "All" && !activeCampaignIdsFromLeads.has(t.campaign_id)) return false;
    return true;
  });

  const filteredOpps = dataset.opportunities.filter((o) => activeLeadIds.has(o.lead_id));
  const filteredTouchpoints = dataset.touchpoints.filter((tp) => activeLeadIds.has(tp.lead_id));

  // Spend calculation: exact campaign actual_expenditure when unfiltered on full range,
  // or dynamically filtered via traffic.spend_daily when sliced by date/geo/industry/source
  const isUnfilteredDimensions =
    filters.startDate <= dataset.metadata.date_range.start &&
    filters.endDate >= dataset.metadata.date_range.end &&
    filters.industry === "All" &&
    filters.geography === "All" &&
    filters.leadSource === "All";

  const filteredCampaigns = dataset.campaigns.filter((c) => {
    if (filters.channel !== "All" && c.channel !== filters.channel) return false;
    if (filters.campaignId !== "All" && c.campaign_id !== filters.campaignId) return false;
    return true;
  });

  const campaignSpendMap = new Map<string, number>();
  const campaignBudgetMap = new Map<string, number>();
  const channelSpendMap = new Map<ChannelName, number>();
  const channelBudgetMap = new Map<ChannelName, number>();

  if (isUnfilteredDimensions) {
    for (const c of filteredCampaigns) {
      campaignSpendMap.set(c.campaign_id, c.actual_expenditure);
      campaignBudgetMap.set(c.campaign_id, c.budget);
      channelSpendMap.set(c.channel, (channelSpendMap.get(c.channel) ?? 0) + c.actual_expenditure);
      channelBudgetMap.set(c.channel, (channelBudgetMap.get(c.channel) ?? 0) + c.budget);
    }
  } else {
    // Prorate spend cleanly by matching traffic slices so every filter updates spend accurately
    for (const t of filteredTraffic) {
      campaignSpendMap.set(t.campaign_id, (campaignSpendMap.get(t.campaign_id) ?? 0) + t.spend_daily);
      channelSpendMap.set(t.channel, (channelSpendMap.get(t.channel) ?? 0) + t.spend_daily);
    }
    for (const c of filteredCampaigns) {
      const sp = campaignSpendMap.get(c.campaign_id) ?? 0;
      const ratio = c.actual_expenditure > 0 ? sp / c.actual_expenditure : 0;
      const proratedBudget = Math.round(c.budget * ratio * 100) / 100;
      campaignBudgetMap.set(c.campaign_id, proratedBudget);
      channelBudgetMap.set(c.channel, (channelBudgetMap.get(c.channel) ?? 0) + proratedBudget);
    }
  }

  const totalSpend = Array.from(campaignSpendMap.values()).reduce((s, v) => s + v, 0);
  const totalBudget = Array.from(campaignBudgetMap.values()).reduce((s, v) => s + v, 0);

  // 1. Funnel & Time-Series
  const funnel = computeFunnel(filteredLeads, filteredOpps, filteredTraffic, {
    startDate: filters.startDate,
    endDate: filters.endDate,
  });
  const timeSeries = computeTimeSeries(filteredLeads, filteredOpps, filteredTraffic);

  // 2. Multi-Touch Attribution
  const attribution = computeAttribution({
    cleanLeads: filteredLeads,
    touchpoints: filteredTouchpoints,
    opportunities: filteredOpps,
    campaigns: dataset.campaigns,
    model: filters.attributionModel,
    lookbackDays: filters.lookbackDays,
    grossMargin: filters.grossMargin,
    campaignSpendMap,
  });

  const attributionComparison = computeModelComparison({
    cleanLeads: filteredLeads,
    touchpoints: filteredTouchpoints,
    opportunities: filteredOpps,
    campaigns: dataset.campaigns,
    lookbackDays: filters.lookbackDays,
    grossMargin: filters.grossMargin,
  });

  // 3. Economics
  const economics = computeEconomics({
    funnel,
    totalSpend,
    totalBudget,
    attributedRevenue: attribution.totalAttributedRevenue,
    grossMargin: filters.grossMargin,
    salesOverheadRatio: filters.salesOverheadRatio,
    cacMode: filters.cacMode,
  });

  const monthlyCacTrends = computeMonthlyCacTrends(
    timeSeries.monthly,
    filters.grossMargin,
    filters.salesOverheadRatio
  );

  // Build attributed stats map per campaign for campaign economics table
  const campaignStatsMap = new Map<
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
  for (const cAttr of attribution.campaigns) {
    campaignStatsMap.set(cAttr.campaignId, {
      leads: cAttr.attributedLeads,
      mqls: cAttr.attributedMqls,
      sqls: cAttr.attributedSqls,
      opportunities: cAttr.attributedOpportunities,
      customers: cAttr.attributedCustomers,
      pipeline: cAttr.attributedPipeline,
      attributedRevenue: cAttr.attributedRevenue,
    });
  }

  const campaignEconomics = buildCampaignEconomics({
    campaigns: filteredCampaigns,
    campaignSpendMap,
    campaignBudgetMap,
    campaignStatsMap,
    grossMargin: filters.grossMargin,
    salesOverheadRatio: filters.salesOverheadRatio,
  });

  // 4. Channel Performance
  const attrRevByChannel = new Map<ChannelName, number>();
  for (const ch of attribution.channels) {
    attrRevByChannel.set(ch.channel, ch.attributedRevenue);
  }
  const channelPerformance = computeChannelPerformance({
    cleanLeads: filteredLeads,
    opportunities: filteredOpps,
    traffic: filteredTraffic,
    channelSpendMap,
    channelBudgetMap,
    attributedRevenueByChannel: attrRevByChannel,
    grossMargin: filters.grossMargin,
    salesOverheadRatio: filters.salesOverheadRatio,
    cacMode: filters.cacMode,
  });

  // 5. Cohort Analysis
  const cohorts = computeCohorts({
    cleanLeads: filteredLeads,
    opportunities: filteredOpps,
    campaigns: dataset.campaigns,
    dimension: cohortDimension,
    observationEndDate: filters.endDate,
  });

  // 6. Experiments & Backlog
  const experiments = dataset.experiments.map((exp) => ({
    experiment: exp,
    evaluation: evaluateExperiment(exp),
  }));
  const backlog = rankBacklog(dataset.experiment_backlog);

  // 7. Data Quality (always audited on full raw dataset so issues are never hidden!)
  const dataQuality = runDataQualityAudit(dataset);

  return {
    deduplicationStats: {
      rawRows: dataset.leads_raw.length,
      uniqueLeadsAll: allCleanLeads.length,
      duplicatesRemoved: duplicateCount,
      sanitizedTimestamps: sanitizedTimestampCount,
      filteredLeadsCount: filteredLeads.length,
    },
    funnel,
    timeSeries,
    economics,
    monthlyCacTrends,
    campaignEconomics,
    attribution,
    attributionComparison,
    channelPerformance,
    cohorts,
    experiments,
    backlog,
    seoContent: dataset.seo_content,
    dataQuality,
  };
}
