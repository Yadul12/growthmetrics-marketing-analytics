import type { LeadRecord, Opportunity, TrafficMetric } from "@/lib/types";
import { daysBetween, mean, median, roundTo, safePct, toIsoWeekStart, toMonthKey } from "./utils";

export interface FunnelStageMetric {
  stage: string;
  count: number;
  conversionFromPreviousPct: number | null;
  cumulativeFromLeadsPct: number | null;
  dropOffCount: number | null;
  dropOffPct: number | null;
  numeratorLabel: string;
  denominatorLabel: string;
}

export interface FunnelVelocity {
  leadToMqlMedianDays: number | null;
  mqlToSqlMedianDays: number | null;
  sqlToOppMedianDays: number | null;
  oppToCustomerMedianDays: number | null;
  leadToCustomerMedianDays: number | null;
  leadToCustomerMeanDays: number | null;
}

export interface FunnelMetrics {
  visitors: number;
  leads: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  wonOpportunities: number;
  lostOpportunities: number;
  openOpportunities: number;
  closedOpportunities: number;
  customers: number;
  pipelineValue: number;
  wonRevenue: number;
  visitorToLeadPct: number | null;
  leadToMqlPct: number | null;
  mqlToSqlPct: number | null;
  sqlToOppPct: number | null;
  oppWinRatePct: number | null;
  customerConversionPct: number | null;
  stages: FunnelStageMetric[];
  velocity: FunnelVelocity;
  cohortDefinition: string;
}

export function computeFunnel(
  cleanLeads: LeadRecord[],
  opportunities: Opportunity[],
  traffic: TrafficMetric[],
  dateRange?: { startDate: string; endDate: string }
): FunnelMetrics {
  const visitors = traffic.reduce((acc, t) => acc + (t.visitors || 0), 0);

  // Enforce unique lead IDs even if caller passed non-deduplicated array
  const uniqueMap = new Map<string, LeadRecord>();
  for (const lead of cleanLeads) {
    if (!uniqueMap.has(lead.lead_id)) {
      uniqueMap.set(lead.lead_id, lead);
    }
  }
  const leadsArr = Array.from(uniqueMap.values());
  const leads = leadsArr.length;
  const mqls = leadsArr.filter((l) => Boolean(l.mql_date)).length;
  const sqls = leadsArr.filter((l) => Boolean(l.sql_date)).length;
  const customers = leadsArr.filter((l) => Boolean(l.customer_conversion_date)).length;

  // Deduplicate opportunities by opportunity_id & restrict to active unique lead cohort
  const oppMap = new Map<string, Opportunity>();
  for (const opp of opportunities) {
    if (uniqueMap.has(opp.lead_id) && !oppMap.has(opp.opportunity_id)) {
      oppMap.set(opp.opportunity_id, opp);
    }
  }
  const cohortOpps = Array.from(oppMap.values());
  const oppCount = cohortOpps.length;
  const wonOpportunities = cohortOpps.filter((o) => o.status === "Won").length;
  const lostOpportunities = cohortOpps.filter((o) => o.status === "Lost").length;
  const openOpportunities = cohortOpps.filter((o) => o.status === "Open").length;
  const closedOpportunities = wonOpportunities + lostOpportunities;

  const pipelineValue = cohortOpps.reduce((sum, o) => sum + (o.opportunity_value || 0), 0);
  const wonRevenue = cohortOpps
    .filter((o) => o.status === "Won")
    .reduce((sum, o) => sum + (o.opportunity_value || 0), 0);

  const visitorToLeadPct = roundTo(safePct(leads, visitors), 2);
  const leadToMqlPct = roundTo(safePct(mqls, leads), 2);
  const mqlToSqlPct = roundTo(safePct(sqls, mqls), 2);
  const sqlToOppPct = roundTo(safePct(oppCount, sqls), 2);
  const oppWinRatePct = roundTo(safePct(wonOpportunities, closedOpportunities), 2);
  const customerConversionPct = roundTo(safePct(customers, leads), 2);

  // Stage velocity
  const dLeadMql: number[] = [];
  const dMqlSql: number[] = [];
  const dSqlOpp: number[] = [];
  const dOppCust: number[] = [];
  const dLeadCust: number[] = [];

  for (const l of leadsArr) {
    const lm = daysBetween(l.creation_date, l.mql_date);
    if (lm !== null) dLeadMql.push(lm);
    const ms = daysBetween(l.mql_date, l.sql_date);
    if (ms !== null) dMqlSql.push(ms);
    const so = daysBetween(l.sql_date, l.opportunity_date);
    if (so !== null) dSqlOpp.push(so);
    const oc = daysBetween(l.opportunity_date, l.customer_conversion_date);
    if (oc !== null) dOppCust.push(oc);
    const lc = daysBetween(l.creation_date, l.customer_conversion_date);
    if (lc !== null) dLeadCust.push(lc);
  }

  const stages: FunnelStageMetric[] = [
    {
      stage: "Visitors",
      count: visitors,
      conversionFromPreviousPct: 100,
      cumulativeFromLeadsPct: null,
      dropOffCount: null,
      dropOffPct: null,
      numeratorLabel: "Total unique visitors in window",
      denominatorLabel: "Top of funnel",
    },
    {
      stage: "Leads",
      count: leads,
      conversionFromPreviousPct: visitorToLeadPct,
      cumulativeFromLeadsPct: leads > 0 ? 100 : null,
      dropOffCount: visitors >= leads ? visitors - leads : null,
      dropOffPct: visitors > 0 ? roundTo(((visitors - leads) / visitors) * 100, 2) : null,
      numeratorLabel: "Unique leads created (deduplicated lead_id)",
      denominatorLabel: "Total visitors in reporting window",
    },
    {
      stage: "MQLs",
      count: mqls,
      conversionFromPreviousPct: leadToMqlPct,
      cumulativeFromLeadsPct: leadToMqlPct,
      dropOffCount: Math.max(0, leads - mqls),
      dropOffPct: leads > 0 ? roundTo(((leads - mqls) / leads) * 100, 2) : null,
      numeratorLabel: "Cohort leads reaching MQL stage",
      denominatorLabel: "Unique leads in cohort",
    },
    {
      stage: "SQLs",
      count: sqls,
      conversionFromPreviousPct: mqlToSqlPct,
      cumulativeFromLeadsPct: roundTo(safePct(sqls, leads), 2),
      dropOffCount: Math.max(0, mqls - sqls),
      dropOffPct: mqls > 0 ? roundTo(((mqls - sqls) / mqls) * 100, 2) : null,
      numeratorLabel: "Cohort leads reaching SQL stage",
      denominatorLabel: "Cohort MQLs",
    },
    {
      stage: "Opportunities",
      count: oppCount,
      conversionFromPreviousPct: sqlToOppPct,
      cumulativeFromLeadsPct: roundTo(safePct(oppCount, leads), 2),
      dropOffCount: Math.max(0, sqls - oppCount),
      dropOffPct: sqls > 0 ? roundTo(((sqls - oppCount) / sqls) * 100, 2) : null,
      numeratorLabel: "Unique CRM opportunities from SQL cohort",
      denominatorLabel: "Cohort SQLs",
    },
    {
      stage: "Customers",
      count: customers,
      conversionFromPreviousPct: oppWinRatePct,
      cumulativeFromLeadsPct: customerConversionPct,
      dropOffCount: Math.max(0, closedOpportunities - wonOpportunities),
      dropOffPct:
        closedOpportunities > 0
          ? roundTo(((closedOpportunities - wonOpportunities) / closedOpportunities) * 100, 2)
          : null,
      numeratorLabel: "Won customers (Opportunity Win Rate = Won / Closed Opportunities)",
      denominatorLabel: "Closed opportunities (Won + Lost) for Win Rate; Total Leads for Customer Conversion",
    },
  ];

  const windowLabel = dateRange
    ? `${dateRange.startDate} to ${dateRange.endDate}`
    : "Selected reporting window";

  return {
    visitors,
    leads,
    mqls,
    sqls,
    opportunities: oppCount,
    wonOpportunities,
    lostOpportunities,
    openOpportunities,
    closedOpportunities,
    customers,
    pipelineValue: Math.round(pipelineValue * 100) / 100,
    wonRevenue: Math.round(wonRevenue * 100) / 100,
    visitorToLeadPct,
    leadToMqlPct,
    mqlToSqlPct,
    sqlToOppPct,
    oppWinRatePct,
    customerConversionPct,
    stages,
    velocity: {
      leadToMqlMedianDays: roundTo(median(dLeadMql), 1),
      mqlToSqlMedianDays: roundTo(median(dMqlSql), 1),
      sqlToOppMedianDays: roundTo(median(dSqlOpp), 1),
      oppToCustomerMedianDays: roundTo(median(dOppCust), 1),
      leadToCustomerMedianDays: roundTo(median(dLeadCust), 1),
      leadToCustomerMeanDays: roundTo(mean(dLeadCust), 1),
    },
    cohortDefinition: `Acquisition-cohort funnel anchored on unique lead_id created during ${windowLabel}. Repeated touchpoints and duplicate CRM rows are excluded before counting. Opportunity Win Rate divides Won by Closed (Won + Lost) opportunities, excluding Open pipeline.`,
  };
}

export interface WeeklyLeadPoint {
  week: string;
  leads: number;
  mqls: number;
  sqls: number;
  visitors: number;
}

export interface MonthlyTrendPoint {
  month: string;
  visitors: number;
  leads: number;
  mqls: number;
  sqls: number;
  opportunities: number;
  customers: number;
  mqlToSqlPct: number | null;
  spend: number;
  pipeline: number;
  revenue: number;
}

export function computeTimeSeries(
  cleanLeads: LeadRecord[],
  opportunities: Opportunity[],
  traffic: TrafficMetric[]
): { weekly: WeeklyLeadPoint[]; monthly: MonthlyTrendPoint[] } {
  const oppByLead = new Map<string, { count: number; pipeline: number; revenue: number }>();
  for (const o of opportunities) {
    const cur = oppByLead.get(o.lead_id) ?? { count: 0, pipeline: 0, revenue: 0 };
    cur.count += 1;
    cur.pipeline += o.opportunity_value || 0;
    if (o.status === "Won") cur.revenue += o.opportunity_value || 0;
    oppByLead.set(o.lead_id, cur);
  }

  const weeklyMap = new Map<string, WeeklyLeadPoint>();
  const monthlyMap = new Map<string, MonthlyTrendPoint>();

  const ensureWeek = (wk: string) => {
    let pt = weeklyMap.get(wk);
    if (!pt) {
      pt = { week: wk, leads: 0, mqls: 0, sqls: 0, visitors: 0 };
      weeklyMap.set(wk, pt);
    }
    return pt;
  };

  const ensureMonth = (m: string) => {
    let pt = monthlyMap.get(m);
    if (!pt) {
      pt = {
        month: m,
        visitors: 0,
        leads: 0,
        mqls: 0,
        sqls: 0,
        opportunities: 0,
        customers: 0,
        mqlToSqlPct: null,
        spend: 0,
        pipeline: 0,
        revenue: 0,
      };
      monthlyMap.set(m, pt);
    }
    return pt;
  };

  for (const t of traffic) {
    const wk = toIsoWeekStart(t.date);
    const mo = toMonthKey(t.date);
    ensureWeek(wk).visitors += t.visitors;
    const mPt = ensureMonth(mo);
    mPt.visitors += t.visitors;
    mPt.spend += t.spend_daily;
  }

  for (const l of cleanLeads) {
    const wk = toIsoWeekStart(l.creation_date);
    const mo = toMonthKey(l.creation_date);
    const wPt = ensureWeek(wk);
    const mPt = ensureMonth(mo);

    wPt.leads += 1;
    mPt.leads += 1;
    if (l.mql_date) {
      wPt.mqls += 1;
      mPt.mqls += 1;
    }
    if (l.sql_date) {
      wPt.sqls += 1;
      mPt.sqls += 1;
    }
    if (l.customer_conversion_date) {
      mPt.customers += 1;
    }
    const oInfo = oppByLead.get(l.lead_id);
    if (oInfo) {
      mPt.opportunities += oInfo.count;
      mPt.pipeline += oInfo.pipeline;
      mPt.revenue += oInfo.revenue;
    }
  }

  const weekly = Array.from(weeklyMap.values()).sort((a, b) => a.week.localeCompare(b.week));
  const monthly = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      spend: Math.round(m.spend * 100) / 100,
      pipeline: Math.round(m.pipeline * 100) / 100,
      revenue: Math.round(m.revenue * 100) / 100,
      mqlToSqlPct: roundTo(safePct(m.sqls, m.mqls), 2),
    }));

  return { weekly, monthly };
}
