import type { CacMode, Campaign } from "@/lib/types";
import type { FunnelMetrics, MonthlyTrendPoint } from "./funnel";
import { roundTo, safeDiv, safePct } from "./utils";

export interface EconomicsMetrics {
  marketingSpend: number;
  salesOverheadAllocation: number;
  fullyLoadedSpend: number;
  totalBudget: number;
  budgetVariance: number;
  budgetUtilizationPct: number | null;
  grossMargin: number;
  salesOverheadRatio: number;
  activeCacMode: CacMode;
  attributedRevenue: number;
  attributedGrossProfit: number;
  cpl: number | null;
  costPerMql: number | null;
  costPerSql: number | null;
  marketingCac: number | null;
  fullyLoadedCac: number | null;
  activeCac: number | null;
  grossProfitRoiPct: number | null;
  revenueRoiPct: number | null;
  roas: number | null;
  arpaAnnual: number | null;
  monthlyGrossProfitPerCustomer: number | null;
  paybackMonthsMarketing: number | null;
  paybackMonthsFullyLoaded: number | null;
  activePaybackMonths: number | null;
  estimatedLtv: number | null;
  ltvToCacRatio: number | null;
}

export interface CampaignEconomicsRow {
  campaignId: string;
  campaignName: string;
  channel: string;
  objective: string;
  budget: number;
  actualSpend: number;
  budgetVariance: number;
  budgetUtilizationPct: number | null;
  leads: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  customers: number;
  pipeline: number;
  attributedRevenue: number;
  attributedGrossProfit: number;
  cpl: number | null;
  costPerMql: number | null;
  costPerSql: number | null;
  marketingCac: number | null;
  fullyLoadedCac: number | null;
  grossProfitRoiPct: number | null;
  revenueRoiPct: number | null;
  isUnderperforming: boolean;
  underperformanceReason: string | null;
}

export interface MonthlyCacPoint {
  month: string;
  spend: number;
  customers: number;
  marketingCac: number | null;
  fullyLoadedCac: number | null;
  cpl: number | null;
  grossProfitRoiPct: number | null;
}

export function computeEconomics(params: {
  funnel: FunnelMetrics;
  totalSpend: number;
  totalBudget: number;
  attributedRevenue?: number;
  grossMargin?: number;
  salesOverheadRatio?: number;
  cacMode?: CacMode;
  assumedAnnualChurnRate?: number;
}): EconomicsMetrics {
  const grossMargin = params.grossMargin ?? 0.80;
  const salesOverheadRatio = params.salesOverheadRatio ?? 0.35;
  const cacMode = params.cacMode ?? "marketing_only";
  const annualChurn = params.assumedAnnualChurnRate ?? 0.08; // 8% enterprise SaaS logo churn -> 12.5yr lifetime cap at 5yr conservative LTV

  const marketingSpend = Math.round(params.totalSpend * 100) / 100;
  const salesOverheadAllocation = Math.round(marketingSpend * salesOverheadRatio * 100) / 100;
  const fullyLoadedSpend = Math.round((marketingSpend + salesOverheadAllocation) * 100) / 100;

  const revenue =
    params.attributedRevenue !== undefined ? params.attributedRevenue : params.funnel.wonRevenue;
  const attributedGrossProfit = Math.round(revenue * grossMargin * 100) / 100;

  const cpl = roundTo(safeDiv(marketingSpend, params.funnel.leads), 2);
  const costPerMql = roundTo(safeDiv(marketingSpend, params.funnel.mqls), 2);
  const costPerSql = roundTo(safeDiv(marketingSpend, params.funnel.sqls), 2);
  const marketingCac = roundTo(safeDiv(marketingSpend, params.funnel.customers), 2);
  const fullyLoadedCac = roundTo(safeDiv(fullyLoadedSpend, params.funnel.customers), 2);
  const activeCac = cacMode === "fully_loaded" ? fullyLoadedCac : marketingCac;

  // STRICT SEPARATION: Gross-Profit ROI vs Revenue-Based ROI
  const grossProfitRoiPct = roundTo(
    safePct(attributedGrossProfit - marketingSpend, marketingSpend),
    2
  );
  const revenueRoiPct = roundTo(safePct(revenue - marketingSpend, marketingSpend), 2);
  const roas = roundTo(safeDiv(revenue, marketingSpend), 2);

  const arpaAnnual = roundTo(safeDiv(revenue, params.funnel.customers), 2);
  const monthlyGrossProfitPerCustomer =
    arpaAnnual !== null ? roundTo((arpaAnnual / 12) * grossMargin, 2) : null;

  const paybackMonthsMarketing =
    marketingCac !== null && monthlyGrossProfitPerCustomer !== null && monthlyGrossProfitPerCustomer > 0
      ? roundTo(marketingCac / monthlyGrossProfitPerCustomer, 1)
      : null;

  const paybackMonthsFullyLoaded =
    fullyLoadedCac !== null && monthlyGrossProfitPerCustomer !== null && monthlyGrossProfitPerCustomer > 0
      ? roundTo(fullyLoadedCac / monthlyGrossProfitPerCustomer, 1)
      : null;

  const activePaybackMonths =
    cacMode === "fully_loaded" ? paybackMonthsFullyLoaded : paybackMonthsMarketing;

  // Conservative Enterprise LTV = (ARPA * Gross Margin) / max(annualChurn, 0.20) [capped at 5-year horizon]
  const effectiveChurn = Math.max(annualChurn, 0.20);
  const estimatedLtv =
    arpaAnnual !== null ? roundTo((arpaAnnual * grossMargin) / effectiveChurn, 0) : null;

  const ltvToCacRatio =
    estimatedLtv !== null && activeCac !== null && activeCac > 0
      ? roundTo(estimatedLtv / activeCac, 2)
      : null;

  return {
    marketingSpend,
    salesOverheadAllocation,
    fullyLoadedSpend,
    totalBudget: Math.round(params.totalBudget * 100) / 100,
    budgetVariance: Math.round((marketingSpend - params.totalBudget) * 100) / 100,
    budgetUtilizationPct: roundTo(safePct(marketingSpend, params.totalBudget), 1),
    grossMargin,
    salesOverheadRatio,
    activeCacMode: cacMode,
    attributedRevenue: Math.round(revenue * 100) / 100,
    attributedGrossProfit,
    cpl,
    costPerMql,
    costPerSql,
    marketingCac,
    fullyLoadedCac,
    activeCac,
    grossProfitRoiPct,
    revenueRoiPct,
    roas,
    arpaAnnual,
    monthlyGrossProfitPerCustomer,
    paybackMonthsMarketing,
    paybackMonthsFullyLoaded,
    activePaybackMonths,
    estimatedLtv,
    ltvToCacRatio,
  };
}

export function computeMonthlyCacTrends(
  monthly: MonthlyTrendPoint[],
  grossMargin: number,
  salesOverheadRatio: number
): MonthlyCacPoint[] {
  return monthly.map((m) => {
    const fullyLoaded = m.spend * (1 + salesOverheadRatio);
    const gp = m.revenue * grossMargin;
    return {
      month: m.month,
      spend: m.spend,
      customers: m.customers,
      marketingCac: roundTo(safeDiv(m.spend, m.customers), 0),
      fullyLoadedCac: roundTo(safeDiv(fullyLoaded, m.customers), 0),
      cpl: roundTo(safeDiv(m.spend, m.leads), 2),
      grossProfitRoiPct: roundTo(safePct(gp - m.spend, m.spend), 1),
    };
  });
}

export function buildCampaignEconomics(params: {
  campaigns: Campaign[];
  campaignSpendMap: Map<string, number>;
  campaignBudgetMap: Map<string, number>;
  campaignStatsMap: Map<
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
  >;
  grossMargin: number;
  salesOverheadRatio: number;
}): CampaignEconomicsRow[] {
  const rows: CampaignEconomicsRow[] = [];

  for (const camp of params.campaigns) {
    const actualSpend = params.campaignSpendMap.get(camp.campaign_id) ?? 0;
    const budget = params.campaignBudgetMap.get(camp.campaign_id) ?? camp.budget;
    const stats = params.campaignStatsMap.get(camp.campaign_id) ?? {
      leads: 0,
      mqls: 0,
      sqls: 0,
      opportunities: 0,
      customers: 0,
      pipeline: 0,
      attributedRevenue: 0,
    };

    const attributedGrossProfit = stats.attributedRevenue * params.grossMargin;
    const grossProfitRoiPct = roundTo(
      safePct(attributedGrossProfit - actualSpend, actualSpend),
      1
    );
    const revenueRoiPct = roundTo(
      safePct(stats.attributedRevenue - actualSpend, actualSpend),
      1
    );
    const cpl = roundTo(safeDiv(actualSpend, stats.leads), 2);
    const costPerMql = roundTo(safeDiv(actualSpend, stats.mqls), 2);
    const costPerSql = roundTo(safeDiv(actualSpend, stats.sqls), 2);
    const marketingCac = roundTo(safeDiv(actualSpend, stats.customers), 2);
    const fullyLoadedCac = roundTo(
      safeDiv(actualSpend * (1 + params.salesOverheadRatio), stats.customers),
      2
    );

    const reasons: string[] = [];
    if (grossProfitRoiPct !== null && grossProfitRoiPct < 0 && actualSpend > 10000) {
      reasons.push(`Negative Gross-Profit ROI (${grossProfitRoiPct.toFixed(1)}%)`);
    }
    const mqlRate = safePct(stats.mqls, stats.leads);
    if (stats.leads >= 15 && mqlRate !== null && mqlRate < 30) {
      reasons.push(`Low Lead-to-MQL conversion (${mqlRate.toFixed(1)}%)`);
    }
    if (budget > 0 && actualSpend > budget * 1.15) {
      reasons.push(`Over budget by ${(((actualSpend - budget) / budget) * 100).toFixed(0)}%`);
    }

    rows.push({
      campaignId: camp.campaign_id,
      campaignName: camp.campaign_name,
      channel: camp.channel,
      objective: camp.objective,
      budget: Math.round(budget * 100) / 100,
      actualSpend: Math.round(actualSpend * 100) / 100,
      budgetVariance: Math.round((actualSpend - budget) * 100) / 100,
      budgetUtilizationPct: roundTo(safePct(actualSpend, budget), 1),
      leads: roundTo(stats.leads, 2) ?? 0,
      mqls: roundTo(stats.mqls, 2) ?? 0,
      sqls: roundTo(stats.sqls, 2) ?? 0,
      opportunities: roundTo(stats.opportunities, 2) ?? 0,
      customers: roundTo(stats.customers, 2) ?? 0,
      pipeline: Math.round(stats.pipeline * 100) / 100,
      attributedRevenue: Math.round(stats.attributedRevenue * 100) / 100,
      attributedGrossProfit: Math.round(attributedGrossProfit * 100) / 100,
      cpl,
      costPerMql,
      costPerSql,
      marketingCac,
      fullyLoadedCac,
      grossProfitRoiPct,
      revenueRoiPct,
      isUnderperforming: reasons.length > 0,
      underperformanceReason: reasons.length > 0 ? reasons.join("; ") : null,
    });
  }

  return rows.sort((a, b) => b.attributedRevenue - a.attributedRevenue);
}
