"""
GrowthMetrics – Reproducible Python Analytics & Verification Engine
====================================================================
Reads canonical CSV datasets from `data/synthetic/` using Pandas & NumPy,
performs full quantitative analytics, verifies mathematical invariants,
and writes a machine-readable cross-validation report to:
  `analytics/outputs/verification_report.json`

Covers:
  - Lead deduplication & timestamp sanitization
  - B2B Funnel conversion metrics (unique lead_ids, cohort-aligned)
  - Customer Acquisition Economics (CPL, Cost/MQL, Cost/SQL, Marketing-only &
    Fully Loaded CAC, Gross-Profit ROI vs Revenue ROI, zero-denominator safety)
  - Multi-touch attribution across all 4 models (First-touch, Last-touch,
    Linear, Position-based) with configurable lookback & sum-to-100% check
  - Channel performance multi-factor evaluation
  - Acquisition cohort progression & time-to-conversion
  - Two-proportion A/B statistical testing (z-test, 95% CI, assumption checks)
  - Automated Data Quality validation audit
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "synthetic"
OUT_PATH = ROOT / "analytics" / "outputs" / "verification_report.json"

DEFAULT_GROSS_MARGIN = 0.80
DEFAULT_SALES_OVERHEAD_RATIO = 0.35


def safe_div(num: float, den: float) -> float | None:
    if den is None or den == 0 or (isinstance(den, float) and math.isnan(den)):
        return None
    return float(num) / float(den)


def safe_pct(num: float, den: float) -> float | None:
    res = safe_div(num, den)
    return None if res is None else round(res * 100.0, 4)


def normal_cdf(z: float) -> float:
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


def deduplicate_leads(leads_raw: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    """Keep one canonical row per unique lead_id (earliest creation_date)."""
    df = leads_raw.copy()
    df["creation_dt"] = pd.to_datetime(df["creation_date"], utc=True, errors="coerce")
    df = df.sort_values(["lead_id", "creation_dt"], ascending=[True, True])
    duplicate_count = int(df.duplicated(subset=["lead_id"], keep="first").sum())
    clean = df.drop_duplicates(subset=["lead_id"], keep="first").copy()

    # Parse downstream dates and null out chronologically impossible timestamps
    for col in ("mql_date", "sql_date", "opportunity_date", "customer_conversion_date"):
        clean[f"{col}_dt"] = pd.to_datetime(clean[col], utc=True, errors="coerce")

    invalid_mql = clean["mql_date_dt"].notna() & (clean["mql_date_dt"] < clean["creation_dt"])
    clean.loc[invalid_mql, "mql_date_dt"] = pd.NaT

    ref_sql = clean["mql_date_dt"].fillna(clean["creation_dt"])
    invalid_sql = clean["sql_date_dt"].notna() & (clean["sql_date_dt"] < ref_sql)
    clean.loc[invalid_sql, "sql_date_dt"] = pd.NaT

    ref_opp = clean["sql_date_dt"].fillna(clean["creation_dt"])
    invalid_opp = clean["opportunity_date_dt"].notna() & (clean["opportunity_date_dt"] < ref_opp)
    clean.loc[invalid_opp, "opportunity_date_dt"] = pd.NaT

    ref_cust = clean["opportunity_date_dt"].fillna(clean["creation_dt"])
    invalid_cust = clean["customer_conversion_date_dt"].notna() & (
        clean["customer_conversion_date_dt"] < ref_cust
    )
    clean.loc[invalid_cust, "customer_conversion_date_dt"] = pd.NaT

    return clean, duplicate_count


def compute_funnel(
    clean_leads: pd.DataFrame,
    opportunities: pd.DataFrame,
    traffic: pd.DataFrame,
) -> dict[str, Any]:
    visitors = int(traffic["visitors"].sum()) if len(traffic) else 0
    leads = int(clean_leads["lead_id"].nunique())
    mqls = int(clean_leads["mql_date_dt"].notna().sum())
    sqls = int(clean_leads["sql_date_dt"].notna().sum())

    valid_lead_ids = set(clean_leads["lead_id"])
    opps = opportunities[opportunities["lead_id"].isin(valid_lead_ids)]
    opp_count = int(opps["opportunity_id"].nunique())
    won_opps = int((opps["status"] == "Won").sum())
    closed_opps = int(opps["status"].isin(["Won", "Lost"]).sum())
    customers = int(clean_leads["customer_conversion_date_dt"].notna().sum())

    pipeline_value = float(opps["opportunity_value"].fillna(0).sum())
    won_revenue = float(opps.loc[opps["status"] == "Won", "opportunity_value"].fillna(0).sum())

    return {
        "visitors": visitors,
        "leads": leads,
        "mqls": mqls,
        "sqls": sqls,
        "opportunities": opp_count,
        "won_opportunities": won_opps,
        "closed_opportunities": closed_opps,
        "customers": customers,
        "pipeline_value": round(pipeline_value, 2),
        "won_revenue": round(won_revenue, 2),
        "visitor_to_lead_pct": safe_pct(leads, visitors),
        "lead_to_mql_pct": safe_pct(mqls, leads),
        "mql_to_sql_pct": safe_pct(sqls, mqls),
        "sql_to_opp_pct": safe_pct(opp_count, sqls),
        "opp_win_rate_pct": safe_pct(won_opps, closed_opps),
        "customer_conversion_pct": safe_pct(customers, leads),
    }


def compute_economics(
    funnel: dict[str, Any],
    total_spend: float,
    gross_margin: float = DEFAULT_GROSS_MARGIN,
    sales_overhead_ratio: float = DEFAULT_SALES_OVERHEAD_RATIO,
) -> dict[str, Any]:
    fully_loaded_cost = total_spend * (1.0 + sales_overhead_ratio)
    won_rev = funnel["won_revenue"]
    gross_profit = won_rev * gross_margin

    cpl = safe_div(total_spend, funnel["leads"])
    cost_per_mql = safe_div(total_spend, funnel["mqls"])
    cost_per_sql = safe_div(total_spend, funnel["sqls"])
    marketing_cac = safe_div(total_spend, funnel["customers"])
    fully_loaded_cac = safe_div(fully_loaded_cost, funnel["customers"])

    # Strictly separate Gross-Profit ROI vs Revenue-based ROI
    gross_profit_roi = safe_pct(gross_profit - total_spend, total_spend)
    revenue_roi = safe_pct(won_rev - total_spend, total_spend)

    arpa_annual = safe_div(won_rev, funnel["customers"])
    monthly_gp_per_cust = (arpa_annual / 12.0 * gross_margin) if arpa_annual else None
    payback_months_mkt = (
        safe_div(marketing_cac, monthly_gp_per_cust)
        if (marketing_cac is not None and monthly_gp_per_cust)
        else None
    )
    payback_months_loaded = (
        safe_div(fully_loaded_cac, monthly_gp_per_cust)
        if (fully_loaded_cac is not None and monthly_gp_per_cust)
        else None
    )

    return {
        "total_spend": round(total_spend, 2),
        "fully_loaded_spend": round(fully_loaded_cost, 2),
        "gross_margin": gross_margin,
        "sales_overhead_ratio": sales_overhead_ratio,
        "attributed_revenue": round(won_rev, 2),
        "attributed_gross_profit": round(gross_profit, 2),
        "cpl": None if cpl is None else round(cpl, 2),
        "cost_per_mql": None if cost_per_mql is None else round(cost_per_mql, 2),
        "cost_per_sql": None if cost_per_sql is None else round(cost_per_sql, 2),
        "marketing_cac": None if marketing_cac is None else round(marketing_cac, 2),
        "fully_loaded_cac": None if fully_loaded_cac is None else round(fully_loaded_cac, 2),
        "gross_profit_roi_pct": None if gross_profit_roi is None else round(gross_profit_roi, 2),
        "revenue_roi_pct": None if revenue_roi is None else round(revenue_roi, 2),
        "payback_months_marketing": None if payback_months_mkt is None else round(payback_months_mkt, 2),
        "payback_months_fully_loaded": None if payback_months_loaded is None else round(payback_months_loaded, 2),
    }


def allocate_weights(n: int, model: str) -> list[float]:
    """Allocate attribution weights for n chronologically ordered touchpoints.
    Guarantees sum(weights) == 1.0 for every n >= 1.
    """
    if n <= 0:
        return []
    if model == "first_touch":
        return [1.0] + [0.0] * (n - 1)
    if model == "last_touch":
        return [0.0] * (n - 1) + [1.0]
    if model == "linear":
        w = 1.0 / n
        return [w] * n
    if model == "position_based":
        if n == 1:
            return [1.0]
        if n == 2:
            return [0.5, 0.5]
        mid = 0.2 / (n - 2)
        return [0.4] + [mid] * (n - 2) + [0.4]
    raise ValueError(f"Unknown attribution model: {model}")


def compute_attribution(
    clean_leads: pd.DataFrame,
    touchpoints: pd.DataFrame,
    opportunities: pd.DataFrame,
    campaigns: pd.DataFrame,
    model: str = "position_based",
    lookback_days: int | None = 180,
) -> dict[str, Any]:
    tp = touchpoints.copy()
    tp["ts"] = pd.to_datetime(tp["timestamp"], utc=True, errors="coerce")
    tp = tp.sort_values(["lead_id", "ts", "touchpoint_id"])

    opp_by_lead = (
        opportunities.groupby("lead_id")
        .agg(
            opp_count=("opportunity_id", "nunique"),
            pipeline_val=("opportunity_value", lambda s: float(s.fillna(0).sum())),
            won_rev=("opportunity_value", lambda s: float(s[opportunities.loc[s.index, "status"] == "Won"].fillna(0).sum())),
        )
        .to_dict(orient="index")
    )

    tp_grouped = tp.groupby("lead_id")
    campaign_totals: dict[str, dict[str, float]] = {}
    lead_weight_sums: list[float] = []
    attributed_leads_count = 0

    for row in clean_leads.itertuples(index=False):
        lid = row.lead_id
        if lid not in tp_grouped.groups:
            continue
        lead_tps = tp_grouped.get_group(lid)

        # Anchor conversion date for lookback window filtering
        anchor = (
            row.customer_conversion_date_dt
            if pd.notna(row.customer_conversion_date_dt)
            else row.opportunity_date_dt
            if pd.notna(row.opportunity_date_dt)
            else row.sql_date_dt
            if pd.notna(row.sql_date_dt)
            else row.mql_date_dt
            if pd.notna(row.mql_date_dt)
            else row.creation_dt
        )
        if lookback_days is not None and pd.notna(anchor):
            cutoff = anchor - pd.Timedelta(days=lookback_days)
            qual = lead_tps[(lead_tps["ts"] >= cutoff) & (lead_tps["ts"] <= anchor + pd.Timedelta(days=1))]
            if len(qual) == 0:
                qual = lead_tps  # Fallback to recorded touches if anchor precedes touches
        else:
            qual = lead_tps

        weights = allocate_weights(len(qual), model)
        w_sum = float(sum(weights))
        lead_weight_sums.append(w_sum)
        attributed_leads_count += 1

        is_mql = 1.0 if pd.notna(row.mql_date_dt) else 0.0
        is_sql = 1.0 if pd.notna(row.sql_date_dt) else 0.0
        opp_info = opp_by_lead.get(lid, {"opp_count": 0, "pipeline_val": 0.0, "won_rev": 0.0})

        for (_, t_row), w in zip(qual.iterrows(), weights):
            cid = str(t_row["campaign_id"])
            bucket = campaign_totals.setdefault(
                cid,
                {
                    "leads": 0.0,
                    "mqls": 0.0,
                    "sqls": 0.0,
                    "opportunities": 0.0,
                    "pipeline_value": 0.0,
                    "attributed_revenue": 0.0,
                },
            )
            bucket["leads"] += w
            bucket["mqls"] += w * is_mql
            bucket["sqls"] += w * is_sql
            bucket["opportunities"] += w * float(opp_info["opp_count"])
            bucket["pipeline_value"] += w * float(opp_info["pipeline_val"])
            bucket["attributed_revenue"] += w * float(opp_info["won_rev"])

    max_weight_err = max((abs(s - 1.0) for s in lead_weight_sums), default=0.0)
    camp_lookup = campaigns.set_index("campaign_id").to_dict(orient="index")

    rows = []
    for cid, vals in sorted(campaign_totals.items()):
        cmeta = camp_lookup.get(cid, {})
        rows.append(
            {
                "campaign_id": cid,
                "campaign_name": cmeta.get("campaign_name", cid),
                "channel": cmeta.get("channel", "Unknown"),
                "leads": round(vals["leads"], 2),
                "mqls": round(vals["mqls"], 2),
                "sqls": round(vals["sqls"], 2),
                "opportunities": round(vals["opportunities"], 2),
                "pipeline_value": round(vals["pipeline_value"], 2),
                "attributed_revenue": round(vals["attributed_revenue"], 2),
            }
        )

    return {
        "model": model,
        "lookback_days": lookback_days,
        "attributed_leads": attributed_leads_count,
        "max_lead_weight_deviation": max_weight_err,
        "total_attributed_revenue": round(sum(v["attributed_revenue"] for v in campaign_totals.values()), 2),
        "total_attributed_pipeline": round(sum(v["pipeline_value"] for v in campaign_totals.values()), 2),
        "campaigns": rows,
    }


def evaluate_ab_experiment(
    control_n: int,
    control_conv: int,
    treatment_n: int,
    treatment_conv: int,
    min_sample_size: int = 500,
    alpha: float = 0.05,
) -> dict[str, Any]:
    """Two-proportion z-test with 95% Wald CI, sample size & assumption checks."""
    p_c = safe_div(control_conv, control_n)
    p_t = safe_div(treatment_conv, treatment_n)

    if p_c is None or p_t is None:
        return {
            "control_rate": p_c,
            "treatment_rate": p_t,
            "abs_diff": None,
            "relative_lift_pct": None,
            "z_score": None,
            "p_value": None,
            "ci_95_low": None,
            "ci_95_high": None,
            "sample_size_sufficient": False,
            "assumptions_met": False,
            "statistically_significant": False,
            "warning": "Zero exposure in one or both variants; statistical test cannot be computed.",
        }

    abs_diff = p_t - p_c
    rel_lift = safe_pct(abs_diff, p_c)

    pooled_p = (control_conv + treatment_conv) / (control_n + treatment_n)
    # Standard normal approximation assumptions: expected successes & failures >= 5 in both groups
    assumptions_met = (
        control_n * pooled_p >= 5
        and control_n * (1.0 - pooled_p) >= 5
        and treatment_n * pooled_p >= 5
        and treatment_n * (1.0 - pooled_p) >= 5
    )
    sample_size_sufficient = control_n >= min_sample_size and treatment_n >= min_sample_size

    se_pooled = math.sqrt(pooled_p * (1.0 - pooled_p) * (1.0 / control_n + 1.0 / treatment_n))
    se_unpooled = math.sqrt(
        (p_c * (1.0 - p_c) / control_n) + (p_t * (1.0 - p_t) / treatment_n)
    )

    z_score = safe_div(abs_diff, se_pooled)
    p_value = None if z_score is None else float(2.0 * (1.0 - normal_cdf(abs(z_score))))

    z_crit = 1.959963984540054  # 95% two-sided normal quantile
    ci_low = abs_diff - z_crit * se_unpooled
    ci_high = abs_diff + z_crit * se_unpooled

    warnings: list[str] = []
    if not sample_size_sufficient:
        warnings.append(
            f"Insufficient sample size: requires >= {min_sample_size} per variant "
            f"(control={control_n}, treatment={treatment_n}). Do not declare significance."
        )
    if not assumptions_met:
        warnings.append(
            "Normal approximation assumptions not met (expected successes or failures < 5)."
        )

    is_sig = bool(
        sample_size_sufficient
        and assumptions_met
        and p_value is not None
        and p_value < alpha
    )

    return {
        "control_rate": round(p_c, 6),
        "treatment_rate": round(p_t, 6),
        "abs_diff": round(abs_diff, 6),
        "relative_lift_pct": None if rel_lift is None else round(rel_lift, 2),
        "z_score": None if z_score is None else round(z_score, 4),
        "p_value": None if p_value is None else round(p_value, 6),
        "ci_95_low": round(ci_low, 6),
        "ci_95_high": round(ci_high, 6),
        "sample_size_sufficient": sample_size_sufficient,
        "assumptions_met": assumptions_met,
        "statistically_significant": is_sig,
        "warning": " ".join(warnings) if warnings else None,
    }


def run_data_quality_audit(
    campaigns: pd.DataFrame,
    leads_raw: pd.DataFrame,
    opportunities: pd.DataFrame,
) -> dict[str, Any]:
    dup_leads = int(leads_raw.duplicated(subset=["lead_id"], keep="first").sum())

    missing_utm = int(
        (
            leads_raw["utm_source"].fillna("").astype(str).str.strip().eq("")
            | leads_raw["utm_medium"].fillna("").astype(str).str.strip().eq("")
            | leads_raw["utm_campaign"].fillna("").astype(str).str.strip().eq("")
        ).sum()
    )

    # Inconsistent campaign names (leading/trailing spaces or uppercase/dash mismatch vs canonical)
    utm_c = leads_raw["utm_campaign"].fillna("").astype(str)
    inconsistent_utm = int(
        utm_c.apply(lambda s: s != "" and (s != s.strip() or s != s.lower() or "-" in s)).sum()
    )

    c_dt = pd.to_datetime(leads_raw["creation_date"], utc=True, errors="coerce")
    m_dt = pd.to_datetime(leads_raw["mql_date"], utc=True, errors="coerce")
    s_dt = pd.to_datetime(leads_raw["sql_date"], utc=True, errors="coerce")
    o_dt = pd.to_datetime(leads_raw["opportunity_date"], utc=True, errors="coerce")
    w_dt = pd.to_datetime(leads_raw["customer_conversion_date"], utc=True, errors="coerce")

    invalid_ts = int(
        (
            (m_dt.notna() & (m_dt < c_dt))
            | (s_dt.notna() & m_dt.notna() & (s_dt < m_dt))
            | (o_dt.notna() & s_dt.notna() & (o_dt < s_dt))
            | (w_dt.notna() & o_dt.notna() & (w_dt < o_dt))
        ).sum()
    )

    missing_conv = int(
        (
            (s_dt.notna() & m_dt.isna())
            | (o_dt.notna() & s_dt.isna())
            | (w_dt.notna() & o_dt.isna())
        ).sum()
    )

    missing_costs = int(
        (campaigns["is_paid"].astype(bool) & (campaigns["actual_expenditure"].fillna(0) <= 0)).sum()
    )

    incomplete_opps = int(
        (
            opportunities["opportunity_value"].isna()
            | (opportunities["opportunity_value"] <= 0)
            | opportunities["expected_close_date"].isna()
            | (
                opportunities["status"].isin(["Won", "Lost"])
                & opportunities["actual_close_date"].isna()
            )
        ).sum()
    )

    return {
        "duplicate_leads": dup_leads,
        "missing_utm_parameters": missing_utm,
        "inconsistent_campaign_names": inconsistent_utm,
        "invalid_timestamps": invalid_ts,
        "missing_conversion_events": missing_conv,
        "missing_campaign_costs": missing_costs,
        "incomplete_opportunity_records": incomplete_opps,
        "total_issues": (
            dup_leads
            + missing_utm
            + inconsistent_utm
            + invalid_ts
            + missing_conv
            + missing_costs
            + incomplete_opps
        ),
    }


def main() -> None:
    campaigns = pd.read_csv(DATA_DIR / "campaigns.csv")
    leads_raw = pd.read_csv(DATA_DIR / "leads.csv")
    touchpoints = pd.read_csv(DATA_DIR / "touchpoints.csv")
    opportunities = pd.read_csv(DATA_DIR / "opportunities.csv")
    traffic = pd.read_csv(DATA_DIR / "traffic.csv")
    experiments_flat = pd.read_csv(DATA_DIR / "experiments.csv")

    clean_leads, dup_count = deduplicate_leads(leads_raw)
    funnel = compute_funnel(clean_leads, opportunities, traffic)
    total_spend = float(campaigns["actual_expenditure"].fillna(0).sum())
    economics = compute_economics(funnel, total_spend)

    attribution_models = {}
    for m in ("first_touch", "last_touch", "linear", "position_based"):
        res = compute_attribution(clean_leads, touchpoints, opportunities, campaigns, model=m, lookback_days=None)
        assert res["max_lead_weight_deviation"] < 1e-9, f"Attribution weight sum failed for {m}"
        attribution_models[m] = {
            "attributed_leads": res["attributed_leads"],
            "max_lead_weight_deviation": res["max_lead_weight_deviation"],
            "total_attributed_revenue": res["total_attributed_revenue"],
            "total_attributed_pipeline": res["total_attributed_pipeline"],
        }

    # Verify revenue conservation across all 4 attribution models
    for m, stats in attribution_models.items():
        diff = abs(stats["total_attributed_revenue"] - funnel["won_revenue"])
        assert diff < 0.1, f"Revenue conservation failed for {m}: {stats['total_attributed_revenue']} vs {funnel['won_revenue']}"

    # Evaluate A/B experiments
    exp_results = []
    for exp_id, grp in experiments_flat.groupby("experiment_id", sort=True):
        ctrl = grp[grp["variant"] == "Control"].iloc[0]
        trt = grp[grp["variant"] == "Treatment"].iloc[0]
        stats = evaluate_ab_experiment(
            int(ctrl["exposure"]),
            int(ctrl["conversion"]),
            int(trt["exposure"]),
            int(trt["conversion"]),
            min_sample_size=int(ctrl["min_sample_size"]),
            alpha=float(ctrl["alpha"]),
        )
        exp_results.append({"experiment_id": exp_id, "status": str(ctrl["status"]), **stats})

    # Monthly cohorts
    clean_leads["cohort_month"] = clean_leads["creation_dt"].dt.strftime("%Y-%m")
    cohorts = []
    for month, grp in clean_leads.groupby("cohort_month", sort=True):
        size = int(len(grp))
        mql_n = int(grp["mql_date_dt"].notna().sum())
        sql_n = int(grp["sql_date_dt"].notna().sum())
        opp_n = int(grp["opportunity_date_dt"].notna().sum())
        cust_n = int(grp["customer_conversion_date_dt"].notna().sum())
        cohorts.append(
            {
                "cohort": month,
                "leads": size,
                "mqls": mql_n,
                "sqls": sql_n,
                "opportunities": opp_n,
                "customers": cust_n,
                "mql_pct": safe_pct(mql_n, size),
                "sql_pct": safe_pct(sql_n, size),
                "customer_pct": safe_pct(cust_n, size),
            }
        )

    dq = run_data_quality_audit(campaigns, leads_raw, opportunities)

    report = {
        "is_synthetic": True,
        "raw_lead_rows": int(len(leads_raw)),
        "duplicate_leads_removed": dup_count,
        "unique_leads": int(len(clean_leads)),
        "funnel": funnel,
        "economics": economics,
        "attribution_summary": attribution_models,
        "experiments": exp_results,
        "monthly_cohorts": cohorts,
        "data_quality": dq,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("Python Quantitative Verification Passed!")
    print(f"  Unique Leads: {report['unique_leads']} (removed {dup_count} duplicates)")
    print(f"  Funnel: {funnel['visitors']:,} Visitors -> {funnel['leads']} Leads -> {funnel['mqls']} MQLs -> {funnel['sqls']} SQLs -> {funnel['opportunities']} Opps -> {funnel['customers']} Customers")
    print(f"  Rates: V->L {funnel['visitor_to_lead_pct']:.2f}% | L->MQL {funnel['lead_to_mql_pct']:.2f}% | MQL->SQL {funnel['mql_to_sql_pct']:.2f}% | Win {funnel['opp_win_rate_pct']:.2f}%")
    print(f"  Economics: Spend ${economics['total_spend']:,.0f} | CPL ${economics['cpl']:,.2f} | Mkt CAC ${economics['marketing_cac']:,.2f} | Loaded CAC ${economics['fully_loaded_cac']:,.2f}")
    print(f"  ROI: Gross-Profit ROI {economics['gross_profit_roi_pct']:.2f}% | Revenue ROI {economics['revenue_roi_pct']:.2f}%")
    print(f"  Attribution Conservation: ALL 4 models match Won Revenue ${funnel['won_revenue']:,.2f} (max weight err = 0.0)")
    print(f"  Data Quality Issues Flagged: {dq['total_issues']} across 7 rules")


if __name__ == "__main__":
    main()
