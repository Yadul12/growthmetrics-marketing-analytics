import type {
  Campaign,
  CohortDimension,
  LeadRecord,
  Opportunity,
} from "@/lib/types";
import { daysBetween, mean, median, roundTo, safePct, toMonthKey } from "./utils";

export interface CohortRow {
  cohortKey: string;
  cohortLabel: string;
  leads: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  customers: number;
  mqlRatePct: number | null;
  sqlRatePct: number | null;
  oppRatePct: number | null;
  customerRatePct: number | null;
  medianDaysToMql: number | null;
  medianDaysToSql: number | null;
  medianDaysToOpp: number | null;
  medianDaysToCustomer: number | null;
  meanDaysToCustomer: number | null;
  pipelineValue: number;
  wonRevenue: number;
  pipelinePerLead: number | null;
  /** Cumulative Customer conversion % by month offset from acquisition (M0..M5) */
  monthlyCumulativeCustPct: Array<number | null>;
  /** Cumulative SQL progression % by month offset from acquisition (M0..M5) */
  monthlyCumulativeSqlPct: Array<number | null>;
  isRightCensored: boolean;
}

export interface CohortAnalysisResult {
  dimension: CohortDimension;
  definition: string;
  timeWindowNote: string;
  rows: CohortRow[];
}

export function computeCohorts(params: {
  cleanLeads: LeadRecord[];
  opportunities: Opportunity[];
  campaigns: Campaign[];
  dimension: CohortDimension;
  observationEndDate: string;
}): CohortAnalysisResult {
  const campMap = new Map<string, string>();
  for (const c of params.campaigns) {
    campMap.set(c.campaign_id, c.campaign_name);
  }

  const oppByLead = new Map<string, { count: number; pipeline: number; wonRev: number }>();
  for (const o of params.opportunities) {
    const cur = oppByLead.get(o.lead_id) ?? { count: 0, pipeline: 0, wonRev: 0 };
    cur.count += 1;
    cur.pipeline += o.opportunity_value || 0;
    if (o.status === "Won") cur.wonRev += o.opportunity_value || 0;
    oppByLead.set(o.lead_id, cur);
  }

  const groups = new Map<string, { label: string; leads: LeadRecord[] }>();

  for (const lead of params.cleanLeads) {
    let key: string;
    let label: string;
    switch (params.dimension) {
      case "acquisition_month":
        key = toMonthKey(lead.creation_date);
        label = key;
        break;
      case "campaign":
        key = lead.campaign_id;
        label = campMap.get(lead.campaign_id) ?? lead.campaign_id;
        break;
      case "channel":
        key = lead.channel;
        label = lead.channel;
        break;
      case "industry":
        key = lead.industry;
        label = lead.industry;
        break;
      case "geography":
        key = lead.geography;
        label = lead.geography;
        break;
    }

    const bucket = groups.get(key) ?? { label, leads: [] };
    bucket.leads.push(lead);
    groups.set(key, bucket);
  }

  const obsEndMs = Date.parse(`${params.observationEndDate}T23:59:59Z`);

  const rows: CohortRow[] = Array.from(groups.entries()).map(([key, bucket]) => {
    const leads = bucket.leads.length;
    const mqls = bucket.leads.filter((l) => Boolean(l.mql_date)).length;
    const sqls = bucket.leads.filter((l) => Boolean(l.sql_date)).length;
    const customers = bucket.leads.filter((l) => Boolean(l.customer_conversion_date)).length;

    let oppCount = 0;
    let pipeline = 0;
    let wonRev = 0;
    const dMql: number[] = [];
    const dSql: number[] = [];
    const dOpp: number[] = [];
    const dCust: number[] = [];

    // Monthly maturity windows: Month 0 (0-30d), M1 (<=60d), M2 (<=90d), M3 (<=120d), M4 (<=150d), M5 (<=180d)
    const offsets = [30, 60, 90, 120, 150, 180];
    const custByOffset = offsets.map(() => 0);
    const sqlByOffset = offsets.map(() => 0);
    const eligibleByOffset = offsets.map(() => 0);

    for (const l of bucket.leads) {
      const o = oppByLead.get(l.lead_id);
      if (o) {
        oppCount += o.count;
        pipeline += o.pipeline;
        wonRev += o.wonRev;
      }

      const dm = daysBetween(l.creation_date, l.mql_date);
      if (dm !== null) dMql.push(dm);
      const ds = daysBetween(l.creation_date, l.sql_date);
      if (ds !== null) dSql.push(ds);
      const doDays = daysBetween(l.creation_date, l.opportunity_date);
      if (doDays !== null) dOpp.push(doDays);
      const dc = daysBetween(l.creation_date, l.customer_conversion_date);
      if (dc !== null) dCust.push(dc);

      const createdMs = Date.parse(l.creation_date);
      const elapsedDays = Number.isNaN(createdMs) ? 0 : (obsEndMs - createdMs) / 86_400_000;

      offsets.forEach((horizon, idx) => {
        // Only count as mature for horizon if at least (horizon - 30) days have elapsed
        if (elapsedDays >= Math.max(0, horizon - 30)) {
          eligibleByOffset[idx] += 1;
          if (dc !== null && dc <= horizon) custByOffset[idx] += 1;
          if (ds !== null && ds <= horizon) sqlByOffset[idx] += 1;
        }
      });
    }

    const monthlyCumulativeCustPct = offsets.map((_, idx) =>
      eligibleByOffset[idx] > 0
        ? roundTo((custByOffset[idx] / eligibleByOffset[idx]) * 100, 1)
        : null
    );

    const monthlyCumulativeSqlPct = offsets.map((_, idx) =>
      eligibleByOffset[idx] > 0
        ? roundTo((sqlByOffset[idx] / eligibleByOffset[idx]) * 100, 1)
        : null
    );

    // Flag recent acquisition months (< 60 days maturity) as right-censored
    let isRightCensored = false;
    if (params.dimension === "acquisition_month") {
      const cohortStartMs = Date.parse(`${key}-01T00:00:00Z`);
      if (!Number.isNaN(cohortStartMs) && (obsEndMs - cohortStartMs) / 86_400_000 < 65) {
        isRightCensored = true;
      }
    }

    return {
      cohortKey: key,
      cohortLabel: bucket.label,
      leads,
      mqls,
      sqls,
      opportunities: oppCount,
      customers,
      mqlRatePct: roundTo(safePct(mqls, leads), 1),
      sqlRatePct: roundTo(safePct(sqls, leads), 1),
      oppRatePct: roundTo(safePct(oppCount, leads), 1),
      customerRatePct: roundTo(safePct(customers, leads), 1),
      medianDaysToMql: roundTo(median(dMql), 1),
      medianDaysToSql: roundTo(median(dSql), 1),
      medianDaysToOpp: roundTo(median(dOpp), 1),
      medianDaysToCustomer: roundTo(median(dCust), 1),
      meanDaysToCustomer: roundTo(mean(dCust), 1),
      pipelineValue: Math.round(pipeline * 100) / 100,
      wonRevenue: Math.round(wonRev * 100) / 100,
      pipelinePerLead: leads > 0 ? Math.round((pipeline / leads) * 100) / 100 : null,
      monthlyCumulativeCustPct,
      monthlyCumulativeSqlPct,
      isRightCensored,
    };
  });

  if (params.dimension === "acquisition_month") {
    rows.sort((a, b) => a.cohortKey.localeCompare(b.cohortKey));
  } else {
    rows.sort((a, b) => b.pipelineValue - a.pipelineValue);
  }

  const dimLabels: Record<CohortDimension, string> = {
    acquisition_month: "Lead Acquisition Month (YYYY-MM of creation_date)",
    campaign: "Primary Acquisition Campaign",
    channel: "Primary Acquisition Channel",
    industry: "Account Industry Vertical",
    geography: "Account Geography Region",
  };

  return {
    dimension: params.dimension,
    definition: `Unique deduplicated leads grouped by ${dimLabels[params.dimension]}. All stage percentages divide cohort converters by the fixed starting cohort size (unique leads in that cohort).`,
    timeWindowNote: `Conversions observed through ${params.observationEndDate}. Enterprise B2B sales cycles typically require 45–90 days; cohorts acquired within the last 60 days are marked as right-censored (maturing pipeline) and should not be misread as permanent drop-offs.`,
    rows,
  };
}
