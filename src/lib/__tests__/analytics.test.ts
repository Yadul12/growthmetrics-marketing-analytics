import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import rawSyntheticDataset from "@/data/synthetic-dataset.json";
import { allocateWeights, computeAttribution } from "@/lib/analytics/attribution";
import { computeCohorts } from "@/lib/analytics/cohorts";
import { runDataQualityAudit } from "@/lib/analytics/data-quality";
import { computeEconomics } from "@/lib/analytics/economics";
import { getDefaultFilters, runFullAnalytics } from "@/lib/analytics/engine";
import {
  calculateRequiredSampleSize,
  computeIceScore,
  evaluateExperiment,
} from "@/lib/analytics/experiments";
import { computeFunnel } from "@/lib/analytics/funnel";
import { deduplicateLeads, safeDiv, safePct } from "@/lib/analytics/utils";
import type {
  Experiment,
  LeadRecord,
  MarketingDataset,
  Opportunity,
  TrafficMetric,
} from "@/lib/types";

const DATASET = rawSyntheticDataset as unknown as MarketingDataset;

describe("GrowthMetrics Quantitative Analytics Suite", () => {
  describe("1. Zero Denominator Safety", () => {
    it("returns null instead of NaN or Infinity for zero denominators across all calculators", () => {
      expect(safeDiv(500, 0)).toBeNull();
      expect(safePct(10, 0)).toBeNull();

      const emptyFunnel = computeFunnel([], [], []);
      expect(emptyFunnel.visitorToLeadPct).toBeNull();
      expect(emptyFunnel.leadToMqlPct).toBeNull();
      expect(emptyFunnel.mqlToSqlPct).toBeNull();
      expect(emptyFunnel.sqlToOppPct).toBeNull();
      expect(emptyFunnel.oppWinRatePct).toBeNull();
      expect(emptyFunnel.customerConversionPct).toBeNull();

      const zeroEcon = computeEconomics({
        funnel: emptyFunnel,
        totalSpend: 0,
        totalBudget: 0,
      });
      expect(zeroEcon.cpl).toBeNull();
      expect(zeroEcon.costPerMql).toBeNull();
      expect(zeroEcon.costPerSql).toBeNull();
      expect(zeroEcon.marketingCac).toBeNull();
      expect(zeroEcon.fullyLoadedCac).toBeNull();
      expect(zeroEcon.grossProfitRoiPct).toBeNull();
      expect(zeroEcon.revenueRoiPct).toBeNull();
      expect(zeroEcon.paybackMonthsMarketing).toBeNull();
    });
  });

  describe("2. Funnel Conversion Calculations", () => {
    it("computes all 6 funnel conversion rates accurately and excludes open deals from win rate", () => {
      const leads: LeadRecord[] = [
        {
          lead_id: "L1",
          company_id: "C1",
          industry: "FMCG & CPG",
          geography: "North America",
          creation_date: "2026-05-01T10:00:00Z",
          acquisition_source: "Paid Search",
          channel: "Search",
          campaign_id: "CMP-1",
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "c1",
          mql_date: "2026-05-03T10:00:00Z",
          sql_date: "2026-05-08T10:00:00Z",
          opportunity_date: "2026-05-12T10:00:00Z",
          customer_conversion_date: "2026-06-15T10:00:00Z",
        },
        {
          lead_id: "L2",
          company_id: "C2",
          industry: "FMCG & CPG",
          geography: "North America",
          creation_date: "2026-05-02T10:00:00Z",
          acquisition_source: "Paid Search",
          channel: "Search",
          campaign_id: "CMP-1",
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "c1",
          mql_date: "2026-05-04T10:00:00Z",
          sql_date: "2026-05-09T10:00:00Z",
          opportunity_date: "2026-05-15T10:00:00Z",
          customer_conversion_date: null,
        },
        {
          lead_id: "L3",
          company_id: "C3",
          industry: "FMCG & CPG",
          geography: "North America",
          creation_date: "2026-05-03T10:00:00Z",
          acquisition_source: "Paid Search",
          channel: "Search",
          campaign_id: "CMP-1",
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "c1",
          mql_date: "2026-05-06T10:00:00Z",
          sql_date: "2026-05-10T10:00:00Z",
          opportunity_date: "2026-05-20T10:00:00Z",
          customer_conversion_date: null,
        },
        {
          lead_id: "L4",
          company_id: "C4",
          industry: "FMCG & CPG",
          geography: "North America",
          creation_date: "2026-05-04T10:00:00Z",
          acquisition_source: "Paid Search",
          channel: "Search",
          campaign_id: "CMP-1",
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "c1",
          mql_date: null,
          sql_date: null,
          opportunity_date: null,
          customer_conversion_date: null,
        },
      ];

      const opps: Opportunity[] = [
        {
          opportunity_id: "O1",
          lead_id: "L1",
          stage: "Closed Won",
          opportunity_value: 100000,
          expected_close_date: "2026-06-15",
          actual_close_date: "2026-06-15",
          status: "Won",
        },
        {
          opportunity_id: "O2",
          lead_id: "L2",
          stage: "Closed Lost",
          opportunity_value: 80000,
          expected_close_date: "2026-06-20",
          actual_close_date: "2026-06-18",
          status: "Lost",
        },
        {
          opportunity_id: "O3",
          lead_id: "L3",
          stage: "Negotiation",
          opportunity_value: 90000,
          expected_close_date: "2026-07-01",
          actual_close_date: null,
          status: "Open",
        },
      ];

      const traffic: TrafficMetric[] = [
        {
          traffic_id: "T1",
          date: "2026-05-01",
          channel: "Search",
          campaign_id: "CMP-1",
          geography: "North America",
          industry: "FMCG & CPG",
          visitors: 200,
          sessions: 250,
          spend_daily: 10000,
        },
      ];

      const f = computeFunnel(leads, opps, traffic);
      expect(f.visitorToLeadPct).toBe(2); // 4 / 200 * 100
      expect(f.leadToMqlPct).toBe(75); // 3 / 4 * 100
      expect(f.mqlToSqlPct).toBe(100); // 3 / 3 * 100
      expect(f.sqlToOppPct).toBe(100); // 3 / 3 * 100
      // Win Rate = 1 Won / (1 Won + 1 Lost) = 50%, NOT 1/3!
      expect(f.oppWinRatePct).toBe(50);
      expect(f.customerConversionPct).toBe(25); // 1 / 4 * 100
      expect(f.pipelineValue).toBe(270000);
      expect(f.wonRevenue).toBe(100000);
    });
  });

  describe("3. CAC, CPL & Strict ROI Separation", () => {
    it("computes Marketing-Only vs Fully Loaded CAC and separates Gross-Profit ROI from Revenue ROI", () => {
      const dummyFunnel = computeFunnel([], [], []);
      const mockFunnel = {
        ...dummyFunnel,
        leads: 100,
        mqls: 50,
        sqls: 20,
        customers: 4,
        wonRevenue: 200000,
      };

      const econ = computeEconomics({
        funnel: mockFunnel,
        totalSpend: 80000,
        totalBudget: 75000,
        grossMargin: 0.80,
        salesOverheadRatio: 0.50,
        cacMode: "fully_loaded",
      });

      expect(econ.cpl).toBe(800);
      expect(econ.costPerMql).toBe(1600);
      expect(econ.costPerSql).toBe(4000);
      expect(econ.marketingCac).toBe(20000); // 80k / 4
      expect(econ.fullyLoadedCac).toBe(30000); // (80k * 1.5) / 4
      expect(econ.activeCac).toBe(30000);

      // Gross Profit = 200k * 0.8 = 160k => GP ROI = (160k - 80k)/80k * 100 = 100%
      expect(econ.grossProfitRoiPct).toBe(100);
      // Revenue ROI = (200k - 80k)/80k * 100 = 150%
      expect(econ.revenueRoiPct).toBe(150);
      expect(econ.grossProfitRoiPct).not.toBe(econ.revenueRoiPct);
    });
  });

  describe("4. Multi-Touch Attribution Weight Allocation & Conservation", () => {
    it("guarantees weights sum strictly to 1.0 (100%) across all 4 models and edge cases", () => {
      const models = ["first_touch", "last_touch", "linear", "position_based"] as const;
      for (const m of models) {
        for (const n of [1, 2, 3, 4, 5, 7, 12]) {
          const w = allocateWeights(n, m);
          expect(w).toHaveLength(n);
          const sum = w.reduce((acc, v) => acc + v, 0);
          expect(sum).toBeCloseTo(1.0, 10);
        }
      }

      // Specific position-based edge cases
      expect(allocateWeights(1, "position_based")).toEqual([1]);
      expect(allocateWeights(2, "position_based")).toEqual([0.5, 0.5]);
      const w4 = allocateWeights(4, "position_based");
      expect(w4[0]).toBeCloseTo(0.4, 10);
      expect(w4[3]).toBeCloseTo(0.4, 10);
      expect(w4[1]).toBeCloseTo(0.1, 10);
      expect(w4[2]).toBeCloseTo(0.1, 10);
    });

    it("conserves total won revenue identically across all 4 attribution models on synthetic dataset", () => {
      const { cleanLeads } = deduplicateLeads(DATASET.leads_raw);
      const expectedWonRev = DATASET.opportunities
        .filter((o) => o.status === "Won")
        .reduce((s, o) => s + o.opportunity_value, 0);

      for (const model of ["first_touch", "last_touch", "linear", "position_based"] as const) {
        const res = computeAttribution({
          cleanLeads,
          touchpoints: DATASET.touchpoints,
          opportunities: DATASET.opportunities,
          campaigns: DATASET.campaigns,
          model,
          lookbackDays: null,
        });
        expect(res.weightsStrictlyConserved).toBe(true);
        expect(res.maxLeadWeightDeviation).toBeLessThan(1e-9);
        expect(res.totalAttributedRevenue).toBeCloseTo(expectedWonRev, 0);
      }
    });
  });

  describe("5. Duplicate Lead Handling & Invalid Timestamp Sanitization", () => {
    it("deduplicates repeated lead_id rows and nullifies chronologically impossible stage dates", () => {
      const raw: LeadRecord[] = [
        {
          lead_id: "LD-DUP",
          company_id: "COMP-1",
          industry: "FMCG & CPG",
          geography: "Europe",
          creation_date: "2026-06-10T10:00:00Z",
          acquisition_source: "Paid Social",
          channel: "LinkedIn",
          campaign_id: "CMP-001",
          utm_source: "linkedin",
          utm_medium: "paid_social",
          utm_campaign: "abm",
          mql_date: "2026-06-05T10:00:00Z", // Invalid: precedes creation_date!
          sql_date: null,
          opportunity_date: null,
          customer_conversion_date: null,
        },
        {
          lead_id: "LD-DUP",
          company_id: "COMP-1",
          industry: "FMCG & CPG",
          geography: "Europe",
          creation_date: "2026-06-12T10:00:00Z",
          acquisition_source: "Paid Social",
          channel: "LinkedIn",
          campaign_id: "CMP-001",
          utm_source: "linkedin",
          utm_medium: "paid_social",
          utm_campaign: "abm",
          mql_date: "2026-06-13T10:00:00Z",
          sql_date: null,
          opportunity_date: null,
          customer_conversion_date: null,
        },
      ];

      const { cleanLeads, duplicateCount, sanitizedTimestampCount } = deduplicateLeads(raw);
      expect(cleanLeads).toHaveLength(1);
      expect(duplicateCount).toBe(1);
      expect(sanitizedTimestampCount).toBe(1);
      expect(cleanLeads[0].mql_date).toBeNull();
    });
  });

  describe("6. Cohort Calculations", () => {
    it("computes lead cohorts across all 5 dimensions without losing any unique leads", () => {
      const { cleanLeads } = deduplicateLeads(DATASET.leads_raw);
      const dims = [
        "acquisition_month",
        "campaign",
        "channel",
        "industry",
        "geography",
      ] as const;

      for (const dim of dims) {
        const res = computeCohorts({
          cleanLeads,
          opportunities: DATASET.opportunities,
          campaigns: DATASET.campaigns,
          dimension: dim,
          observationEndDate: "2026-11-30",
        });
        const totalInCohorts = res.rows.reduce((s, r) => s + r.leads, 0);
        expect(totalInCohorts).toBe(cleanLeads.length);
        expect(res.rows.length).toBeGreaterThan(0);
      }
    });
  });

  describe("7. A/B Experiment Statistics & Guardrail Enforcement", () => {
    it("identifies a significant winner, blocks significance when underpowered, and flags guardrail breach", () => {
      const winnerExp = DATASET.experiments.find((e) => e.experiment_id === "EXP-001")!;
      const evWin = evaluateExperiment(winnerExp);
      expect(evWin.sampleSizeSufficient).toBe(true);
      expect(evWin.assumptionsMet).toBe(true);
      expect(evWin.guardrailPassed).toBe(true);
      expect(evWin.statisticallySignificant).toBe(true);
      expect(evWin.pValue).toBeLessThan(0.01);
      expect(evWin.relativeLiftPct).toBeGreaterThan(40);

      // EXP-002 breaches MQL quality guardrail despite lift in form fills
      const guardrailExp = DATASET.experiments.find((e) => e.experiment_id === "EXP-002")!;
      const evGuard = evaluateExperiment(guardrailExp);
      expect(evGuard.guardrailPassed).toBe(false);
      expect(evGuard.recommendedVerdict).toContain("Guardrail Deteriorated");

      // EXP-006 is underpowered (410 vs 425 < 1000 min_sample_size) -> MUST NOT declare significance
      const underExp = DATASET.experiments.find((e) => e.experiment_id === "EXP-006")!;
      const evUnder = evaluateExperiment(underExp);
      expect(evUnder.sampleSizeSufficient).toBe(false);
      expect(evUnder.statisticallySignificant).toBe(false);
      expect(evUnder.warnings.length).toBeGreaterThan(0);

      // Zero exposures handled safely
      const plannedExp = DATASET.experiments.find((e) => e.experiment_id === "EXP-008")!;
      const evPlanned = evaluateExperiment(plannedExp);
      expect(evPlanned.pValue).toBeNull();
      expect(evPlanned.statisticallySignificant).toBe(false);

      // Power calculator & ICE score
      const reqN = calculateRequiredSampleSize(0.04, 0.20, 0.05, 0.80);
      expect(reqN).toBeGreaterThan(5000);
      expect(computeIceScore(9, 8, 2)).toBe(36);
      expect(computeIceScore(9, 8, 0)).toBe(0);

      // Edge test: tiny sample where normal approximation fails
      const tinyExp: Experiment = {
        ...winnerExp,
        min_sample_size: 10,
        control: { variant: "Control", variant_label: "C", exposure: 20, conversion: 1, guardrail_value: 0.4 },
        treatment: { variant: "Treatment", variant_label: "T", exposure: 20, conversion: 2, guardrail_value: 0.4 },
      };
      const evTiny = evaluateExperiment(tinyExp);
      expect(evTiny.assumptionsMet).toBe(false);
      expect(evTiny.statisticallySignificant).toBe(false);
    });
  });

  describe("8. Python vs TypeScript Cross-Validation Parity", () => {
    it("matches analytics/outputs/verification_report.json exactly across funnel, economics, attribution, and data quality", () => {
      const reportPath = path.resolve(
        process.cwd(),
        "analytics/outputs/verification_report.json"
      );
      const pyReport = JSON.parse(fs.readFileSync(reportPath, "utf-8"));

      const defaults = getDefaultFilters(DATASET);
      const tsAnalytics = runFullAnalytics(DATASET, {
        ...defaults,
        lookbackDays: null,
      });

      expect(tsAnalytics.deduplicationStats.uniqueLeadsAll).toBe(pyReport.unique_leads);
      expect(tsAnalytics.deduplicationStats.duplicatesRemoved).toBe(
        pyReport.duplicate_leads_removed
      );

      expect(tsAnalytics.funnel.visitors).toBe(pyReport.funnel.visitors);
      expect(tsAnalytics.funnel.leads).toBe(pyReport.funnel.leads);
      expect(tsAnalytics.funnel.mqls).toBe(pyReport.funnel.mqls);
      expect(tsAnalytics.funnel.sqls).toBe(pyReport.funnel.sqls);
      expect(tsAnalytics.funnel.opportunities).toBe(pyReport.funnel.opportunities);
      expect(tsAnalytics.funnel.customers).toBe(pyReport.funnel.customers);
      expect(tsAnalytics.funnel.wonRevenue).toBeCloseTo(pyReport.funnel.won_revenue, 1);

      expect(tsAnalytics.economics.marketingSpend).toBeCloseTo(
        pyReport.economics.total_spend,
        1
      );
      expect(tsAnalytics.economics.cpl).toBeCloseTo(pyReport.economics.cpl, 2);
      expect(tsAnalytics.economics.marketingCac).toBeCloseTo(
        pyReport.economics.marketing_cac,
        2
      );
      expect(tsAnalytics.economics.fullyLoadedCac).toBeCloseTo(
        pyReport.economics.fully_loaded_cac,
        2
      );
      expect(tsAnalytics.economics.grossProfitRoiPct).toBeCloseTo(
        pyReport.economics.gross_profit_roi_pct,
        1
      );
      expect(tsAnalytics.economics.revenueRoiPct).toBeCloseTo(
        pyReport.economics.revenue_roi_pct,
        1
      );

      const dq = runDataQualityAudit(DATASET);
      expect(dq.totalIssues).toBe(pyReport.data_quality.total_issues);
    });
  });
});
