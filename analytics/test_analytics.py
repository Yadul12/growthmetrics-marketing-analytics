"""Unit tests for the GrowthMetrics Python analytics engine."""

import unittest
from pathlib import Path

import pandas as pd

from run_analysis import (
    allocate_weights,
    compute_economics,
    compute_funnel,
    deduplicate_leads,
    evaluate_ab_experiment,
    safe_div,
    safe_pct,
)


class TestGrowthMetricsPythonAnalytics(unittest.TestCase):
    def test_zero_denominator_safety(self) -> None:
        self.assertIsNone(safe_div(100, 0))
        self.assertIsNone(safe_pct(10, 0))
        econ = compute_economics(
            {"leads": 0, "mqls": 0, "sqls": 0, "customers": 0, "won_revenue": 0.0},
            total_spend=0.0,
        )
        self.assertIsNone(econ["cpl"])
        self.assertIsNone(econ["marketing_cac"])
        self.assertIsNone(econ["fully_loaded_cac"])
        self.assertIsNone(econ["gross_profit_roi_pct"])
        self.assertIsNone(econ["revenue_roi_pct"])

    def test_attribution_weights_sum_to_one(self) -> None:
        for model in ("first_touch", "last_touch", "linear", "position_based"):
            for n in (1, 2, 3, 4, 7, 15):
                weights = allocate_weights(n, model)
                self.assertEqual(len(weights), n)
                self.assertAlmostEqual(sum(weights), 1.0, places=12)

        self.assertEqual(allocate_weights(1, "position_based"), [1.0])
        self.assertEqual(allocate_weights(2, "position_based"), [0.5, 0.5])
        w4 = allocate_weights(4, "position_based")
        self.assertAlmostEqual(w4[0], 0.4)
        self.assertAlmostEqual(w4[-1], 0.4)
        self.assertAlmostEqual(w4[1], 0.1)
        self.assertAlmostEqual(w4[2], 0.1)

    def test_roi_separation(self) -> None:
        econ = compute_economics(
            {"leads": 100, "mqls": 50, "sqls": 25, "customers": 5, "won_revenue": 200000.0},
            total_spend=100000.0,
            gross_margin=0.80,
            sales_overhead_ratio=0.40,
        )
        # Gross profit = 160,000 -> GP ROI = (160k - 100k) / 100k * 100 = 60%
        self.assertAlmostEqual(econ["gross_profit_roi_pct"], 60.0, places=2)
        # Revenue ROI = (200k - 100k) / 100k * 100 = 100%
        self.assertAlmostEqual(econ["revenue_roi_pct"], 100.0, places=2)
        self.assertAlmostEqual(econ["marketing_cac"], 20000.0, places=2)
        self.assertAlmostEqual(econ["fully_loaded_cac"], 28000.0, places=2)

    def test_duplicate_lead_handling(self) -> None:
        raw = pd.DataFrame(
            [
                {
                    "lead_id": "LD-1",
                    "creation_date": "2026-05-01T10:00:00Z",
                    "mql_date": "2026-05-03T10:00:00Z",
                    "sql_date": None,
                    "opportunity_date": None,
                    "customer_conversion_date": None,
                },
                {
                    "lead_id": "LD-1",
                    "creation_date": "2026-05-02T10:00:00Z",
                    "mql_date": "2026-05-03T10:00:00Z",
                    "sql_date": None,
                    "opportunity_date": None,
                    "customer_conversion_date": None,
                },
            ]
        )
        clean, dup_count = deduplicate_leads(raw)
        self.assertEqual(len(clean), 1)
        self.assertEqual(dup_count, 1)

    def test_ab_testing_statistics_and_warnings(self) -> None:
        # Clear significant winner
        win = evaluate_ab_experiment(2480, 92, 2510, 134, min_sample_size=1200, alpha=0.05)
        self.assertTrue(win["sample_size_sufficient"])
        self.assertTrue(win["assumptions_met"])
        self.assertTrue(win["statistically_significant"])
        self.assertLess(win["p_value"], 0.01)

        # Underpowered test MUST NOT claim significance even if raw p < 0.05
        under = evaluate_ab_experiment(165, 68, 170, 83, min_sample_size=350, alpha=0.05)
        self.assertFalse(under["sample_size_sufficient"])
        self.assertFalse(under["statistically_significant"])
        self.assertIsNotNone(under["warning"])

        # Zero denominator safe
        zero = evaluate_ab_experiment(0, 0, 0, 0, min_sample_size=500, alpha=0.05)
        self.assertIsNone(zero["p_value"])
        self.assertFalse(zero["statistically_significant"])

    def test_synthetic_csvs_exist_and_validate(self) -> None:
        data_dir = Path(__file__).resolve().parent.parent / "data" / "synthetic"
        leads = pd.read_csv(data_dir / "leads.csv")
        clean, _ = deduplicate_leads(leads)
        self.assertGreaterEqual(len(clean), 500)


if __name__ == "__main__":
    unittest.main()
