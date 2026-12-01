"""
GrowthMetrics – Deterministic Synthetic B2B SaaS Dataset Generator
==================================================================
Generates a realistic, reproducible synthetic marketing dataset modeled on an
enterprise B2B SaaS GTM motion (Salescode.ai: AI Sales Force Automation,
Retail Execution & eB2B Commerce for global CPG/FMCG/Retail enterprises).

Outputs:
  - data/synthetic/*.csv         (Canonical CSV tables for SQL & Python)
  - src/data/synthetic-dataset.json  (Exact mirror loaded by Next.js app)

ALL RECORDS ARE EXPLICITLY SYNTHETIC (is_synthetic = True).
"""

from __future__ import annotations

import csv
import json
import math
import random
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

SEED = 20261201
START_DATE = date(2026, 4, 1)
END_DATE = date(2026, 11, 30)
TOTAL_DAYS = (END_DATE - START_DATE).days + 1  # 244 days (8 full months)

ROOT = Path(__file__).resolve().parent.parent
CSV_DIR = ROOT / "data" / "synthetic"
JSON_OUT = ROOT / "src" / "data" / "synthetic-dataset.json"

INDUSTRIES = [
    "FMCG & CPG",
    "Retail & E-Commerce",
    "Consumer Electronics",
    "Manufacturing",
    "Logistics & Supply Chain",
    "Enterprise Distribution",
]
INDUSTRY_WEIGHTS = [0.30, 0.22, 0.12, 0.14, 0.10, 0.12]

GEOGRAPHIES = ["North America", "Europe", "APAC", "India", "LATAM"]
GEO_WEIGHTS = [0.32, 0.24, 0.18, 0.16, 0.10]

COMPANY_PREFIXES = [
    "Apex", "Vanguard", "Crestline", "Meridian", "Northstar", "Helios", "Solstice",
    "Pinnacle", "Veritas", "Kestrel", "Boreal", "Harbor", "Stratos", "Caliber",
    "Summit", "Atlas", "Aurora", "Canyon", "Cobalt", "Evergreen", "Foundry",
    "Glacier", "Horizon", "Keystone", "Lumen", "Monarch", "Nexus", "Oakhaven",
    "Pacific", "Quantum", "Redwood", "Sequoia", "Titan", "Valiant", "Westbrook",
]
COMPANY_SUFFIXES = [
    "Consumer Goods", "Foods Corp", "Retail Group", "Distribution", "Beverages",
    "Industries", "Logistics", "Supply Co", "Brands Global", "Enterprises",
    "Commerce", "Holdings", "CPG Partners", "Manufacturing", "Merchandising",
]

# 19 Campaigns (18 active/completed + 1 intentionally missing-cost paid campaign for Data Quality)
CAMPAIGN_SPECS: list[dict[str, Any]] = [
    # LinkedIn (High raw leads driven by CMP-002 broad ebook, mixed quality)
    {
        "campaign_id": "CMP-001",
        "campaign_name": "Enterprise CPG AI ABM – NA & EU",
        "channel": "LinkedIn",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 95000.0,
        "actual_expenditure": 98400.0,
        "objective": "Account-Based Marketing",
        "is_paid": True,
        "utm_source": "linkedin",
        "utm_medium": "paid_social",
        "utm_campaign": "linkedin_cpg_abm_2026",
        "acquisition_source": "Paid Social",
        "target_leads": 74,
        "visitors_per_lead": 95,
        "p_mql": 0.56,
        "p_sql": 0.52,
        "p_opp": 0.68,
        "p_win": 0.40,
        "acv_range": (68000, 145000),
    },
    {
        "campaign_id": "CMP-002",
        "campaign_name": "LinkedIn Broad Ebook Lead-Gen Blast",
        "channel": "LinkedIn",
        "start_date": "2026-04-15",
        "end_date": "2026-11-30",
        "budget": 72000.0,
        "actual_expenditure": 86500.0,
        "objective": "Brand Awareness",
        "is_paid": True,
        "utm_source": "linkedin",
        "utm_medium": "paid_social",
        "utm_campaign": "linkedin_broad_ebook_2026",
        "acquisition_source": "Paid Social",
        "target_leads": 116,
        "visitors_per_lead": 78,
        "p_mql": 0.22,
        "p_sql": 0.18,
        "p_opp": 0.40,
        "p_win": 0.20,
        "acv_range": (28000, 52000),
    },
    {
        "campaign_id": "CMP-003",
        "campaign_name": "LinkedIn Retargeting – Demo Offer",
        "channel": "LinkedIn",
        "start_date": "2026-05-01",
        "end_date": "2026-11-30",
        "budget": 38000.0,
        "actual_expenditure": 36200.0,
        "objective": "Pipeline Acceleration",
        "is_paid": True,
        "utm_source": "linkedin",
        "utm_medium": "paid_social",
        "utm_campaign": "linkedin_retarget_demo",
        "acquisition_source": "Paid Social",
        "target_leads": 28,
        "visitors_per_lead": 85,
        "p_mql": 0.60,
        "p_sql": 0.54,
        "p_opp": 0.65,
        "p_win": 0.36,
        "acv_range": (52000, 108000),
    },
    # Search (High intent, major pipeline contributor)
    {
        "campaign_id": "CMP-004",
        "campaign_name": "High-Intent SFA & Retail Execution SEM",
        "channel": "Search",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 110000.0,
        "actual_expenditure": 114200.0,
        "objective": "Demand Generation",
        "is_paid": True,
        "utm_source": "google",
        "utm_medium": "cpc",
        "utm_campaign": "sem_sfa_retail_exec",
        "acquisition_source": "Paid Search",
        "target_leads": 76,
        "visitors_per_lead": 140,
        "p_mql": 0.62,
        "p_sql": 0.56,
        "p_opp": 0.72,
        "p_win": 0.42,
        "acv_range": (62000, 138000),
    },
    {
        "campaign_id": "CMP-005",
        "campaign_name": "Global eB2B Commerce Competitor Search",
        "channel": "Search",
        "start_date": "2026-04-10",
        "end_date": "2026-11-30",
        "budget": 68000.0,
        "actual_expenditure": 71800.0,
        "objective": "Demand Generation",
        "is_paid": True,
        "utm_source": "google",
        "utm_medium": "cpc",
        "utm_campaign": "sem_eb2b_competitor",
        "acquisition_source": "Paid Search",
        "target_leads": 44,
        "visitors_per_lead": 155,
        "p_mql": 0.54,
        "p_sql": 0.50,
        "p_opp": 0.66,
        "p_win": 0.38,
        "acv_range": (55000, 125000),
    },
    {
        "campaign_id": "CMP-006",
        "campaign_name": "Bing Generic Sales Automation Terms",
        "channel": "Search",
        "start_date": "2026-05-15",
        "end_date": "2026-10-31",
        "budget": 28000.0,
        "actual_expenditure": 33900.0,
        "objective": "Demand Generation",
        "is_paid": True,
        "utm_source": "bing",
        "utm_medium": "cpc",
        "utm_campaign": "bing_generic_sfa",
        "acquisition_source": "Paid Search",
        "target_leads": 18,
        "visitors_per_lead": 210,
        "p_mql": 0.28,
        "p_sql": 0.25,
        "p_opp": 0.45,
        "p_win": 0.20,
        "acv_range": (30000, 58000),
    },
    # SEO (Most cost-efficient, high organic ROI)
    {
        "campaign_id": "CMP-007",
        "campaign_name": "FMCG Route-to-Market SEO Pillar Hub",
        "channel": "SEO",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 30000.0,
        "actual_expenditure": 28400.0,
        "objective": "Product-Led Content",
        "is_paid": False,
        "utm_source": "google",
        "utm_medium": "organic",
        "utm_campaign": "seo_fmcg_rtm_hub",
        "acquisition_source": "Organic Search",
        "target_leads": 64,
        "visitors_per_lead": 230,
        "p_mql": 0.58,
        "p_sql": 0.54,
        "p_opp": 0.68,
        "p_win": 0.44,
        "acv_range": (58000, 128000),
    },
    {
        "campaign_id": "CMP-008",
        "campaign_name": "SFA Buyer Comparison & ROI Calculator SEO",
        "channel": "SEO",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 20000.0,
        "actual_expenditure": 18900.0,
        "objective": "Demand Generation",
        "is_paid": False,
        "utm_source": "google",
        "utm_medium": "organic",
        "utm_campaign": "seo_sfa_comparison_calc",
        "acquisition_source": "Organic Search",
        "target_leads": 44,
        "visitors_per_lead": 185,
        "p_mql": 0.64,
        "p_sql": 0.58,
        "p_opp": 0.70,
        "p_win": 0.46,
        "acv_range": (64000, 134000),
    },
    # Webinars (Highest conversion channel!)
    {
        "campaign_id": "CMP-009",
        "campaign_name": "AI-Driven Order Prediction Executive Webinar",
        "channel": "Webinars",
        "start_date": "2026-04-05",
        "end_date": "2026-11-25",
        "budget": 42000.0,
        "actual_expenditure": 40500.0,
        "objective": "Pipeline Acceleration",
        "is_paid": True,
        "utm_source": "webinar",
        "utm_medium": "virtual_event",
        "utm_campaign": "webinar_ai_order_prediction",
        "acquisition_source": "Webinar Registration",
        "target_leads": 46,
        "visitors_per_lead": 62,
        "p_mql": 0.72,
        "p_sql": 0.66,
        "p_opp": 0.76,
        "p_win": 0.48,
        "acv_range": (72000, 165000),
    },
    {
        "campaign_id": "CMP-010",
        "campaign_name": "Global CPG CFO & VP Sales Roundtable Series",
        "channel": "Webinars",
        "start_date": "2026-05-01",
        "end_date": "2026-11-20",
        "budget": 30000.0,
        "actual_expenditure": 28800.0,
        "objective": "Account-Based Marketing",
        "is_paid": True,
        "utm_source": "webinar",
        "utm_medium": "virtual_event",
        "utm_campaign": "webinar_cpg_exec_roundtable",
        "acquisition_source": "Webinar Registration",
        "target_leads": 30,
        "visitors_per_lead": 55,
        "p_mql": 0.76,
        "p_sql": 0.68,
        "p_opp": 0.78,
        "p_win": 0.50,
        "acv_range": (82000, 178000),
    },
    # Email (Efficient nurture & outbound)
    {
        "campaign_id": "CMP-011",
        "campaign_name": "Enterprise CPG Account Outbound Sequence",
        "channel": "Email",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 26000.0,
        "actual_expenditure": 25100.0,
        "objective": "Account-Based Marketing",
        "is_paid": True,
        "utm_source": "email",
        "utm_medium": "outbound",
        "utm_campaign": "email_cpg_outbound_seq",
        "acquisition_source": "Email Outbound",
        "target_leads": 42,
        "visitors_per_lead": 68,
        "p_mql": 0.52,
        "p_sql": 0.48,
        "p_opp": 0.62,
        "p_win": 0.38,
        "acv_range": (54000, 118000),
    },
    {
        "campaign_id": "CMP-012",
        "campaign_name": "Mid-Funnel Lifecycle ROI Case Study Nurture",
        "channel": "Email",
        "start_date": "2026-04-15",
        "end_date": "2026-11-30",
        "budget": 18000.0,
        "actual_expenditure": 17600.0,
        "objective": "Pipeline Acceleration",
        "is_paid": False,
        "utm_source": "email",
        "utm_medium": "nurture",
        "utm_campaign": "email_roi_nurture_2026",
        "acquisition_source": "Email Nurture",
        "target_leads": 32,
        "visitors_per_lead": 74,
        "p_mql": 0.56,
        "p_sql": 0.52,
        "p_opp": 0.64,
        "p_win": 0.40,
        "acv_range": (48000, 102000),
    },
    # Events (High upfront cost; includes an over-budget underperforming expo!)
    {
        "campaign_id": "CMP-013",
        "campaign_name": "Global CPG & RetailTech Summit Flagship Booth",
        "channel": "Events",
        "start_date": "2026-05-10",
        "end_date": "2026-10-20",
        "budget": 115000.0,
        "actual_expenditure": 124500.0,
        "objective": "Account-Based Marketing",
        "is_paid": True,
        "utm_source": "event",
        "utm_medium": "field_event",
        "utm_campaign": "event_global_cpg_summit",
        "acquisition_source": "Field Event Scan",
        "target_leads": 28,
        "visitors_per_lead": 42,
        "p_mql": 0.46,
        "p_sql": 0.42,
        "p_opp": 0.58,
        "p_win": 0.34,
        "acv_range": (78000, 165000),
    },
    {
        "campaign_id": "CMP-014",
        "campaign_name": "Regional Retail Expo Sponsorship (Over-Budget)",
        "channel": "Events",
        "start_date": "2026-06-01",
        "end_date": "2026-09-30",
        "budget": 70000.0,
        "actual_expenditure": 94800.0,
        "objective": "Brand Awareness",
        "is_paid": True,
        "utm_source": "event",
        "utm_medium": "field_event",
        "utm_campaign": "event_regional_retail_expo",
        "acquisition_source": "Field Event Scan",
        "target_leads": 22,
        "visitors_per_lead": 48,
        "p_mql": 0.24,
        "p_sql": 0.20,
        "p_opp": 0.35,
        "p_win": 0.15,
        "acv_range": (32000, 60000),
    },
    # Organic content (Strong mid-funnel assist + steady organic capture)
    {
        "campaign_id": "CMP-015",
        "campaign_name": "2026 State of AI in CPG Distribution Report",
        "channel": "Organic content",
        "start_date": "2026-04-01",
        "end_date": "2026-11-30",
        "budget": 24000.0,
        "actual_expenditure": 22800.0,
        "objective": "Product-Led Content",
        "is_paid": False,
        "utm_source": "organic_content",
        "utm_medium": "benchmark_report",
        "utm_campaign": "content_state_of_ai_cpg",
        "acquisition_source": "Content Download",
        "target_leads": 38,
        "visitors_per_lead": 165,
        "p_mql": 0.54,
        "p_sql": 0.48,
        "p_opp": 0.62,
        "p_win": 0.38,
        "acv_range": (54000, 118000),
    },
    {
        "campaign_id": "CMP-016",
        "campaign_name": "Customer Case Study & Architecture Playbooks",
        "channel": "Organic content",
        "start_date": "2026-04-20",
        "end_date": "2026-11-30",
        "budget": 16000.0,
        "actual_expenditure": 15200.0,
        "objective": "Pipeline Acceleration",
        "is_paid": False,
        "utm_source": "organic_content",
        "utm_medium": "case_study",
        "utm_campaign": "content_architecture_playbooks",
        "acquisition_source": "Content Download",
        "target_leads": 26,
        "visitors_per_lead": 145,
        "p_mql": 0.58,
        "p_sql": 0.52,
        "p_opp": 0.66,
        "p_win": 0.42,
        "acv_range": (60000, 126000),
    },
    # Additional targeted campaigns
    {
        "campaign_id": "CMP-017",
        "campaign_name": "APAC & India FMCG Mobile eB2B Launch",
        "channel": "LinkedIn",
        "start_date": "2026-06-01",
        "end_date": "2026-11-30",
        "budget": 44000.0,
        "actual_expenditure": 42100.0,
        "objective": "Demand Generation",
        "is_paid": True,
        "utm_source": "linkedin",
        "utm_medium": "paid_social",
        "utm_campaign": "linkedin_apac_eb2b_launch",
        "acquisition_source": "Paid Social",
        "target_leads": 34,
        "visitors_per_lead": 105,
        "p_mql": 0.50,
        "p_sql": 0.46,
        "p_opp": 0.60,
        "p_win": 0.36,
        "acv_range": (46000, 96000),
    },
    {
        "campaign_id": "CMP-018",
        "campaign_name": "Q3-Q4 Partner Co-Marketing Syndication (Unreconciled Cost)",
        "channel": "Email",
        "start_date": "2026-08-01",
        "end_date": "2026-11-30",
        "budget": 22000.0,
        "actual_expenditure": 0.0,  # Intentional Data Quality issue: paid campaign missing actual cost!
        "objective": "Demand Generation",
        "is_paid": True,
        "utm_source": "partner_email",
        "utm_medium": "syndication",
        "utm_campaign": "partner_q3_syndication",
        "acquisition_source": "Email Outbound",
        "target_leads": 12,
        "visitors_per_lead": 90,
        "p_mql": 0.42,
        "p_sql": 0.35,
        "p_opp": 0.50,
        "p_win": 0.25,
        "acv_range": (40000, 82000),
    },
]

INTERACTION_TYPES_BY_CHANNEL = {
    "LinkedIn": ["Ad Click", "Lead Gen Form", "Sponsored Post View", "ABM Landing Page"],
    "Email": ["Email Click", "Nurture Reply", "Case Study Download", "Demo Link Click"],
    "Search": ["Paid Search Click", "Demo Request Page", "Pricing Page Visit", "Competitor Comparison"],
    "SEO": ["Organic Blog Visit", "ROI Calculator Use", "Pillar Guide Read", "Product Page Visit"],
    "Webinars": ["Webinar Registration", "Live Webinar Attendance", "Q&A Participation", "Replay Watch"],
    "Events": ["Booth Badge Scan", "Executive Dinner", "Keynote Check-in", "1:1 Booth Demo"],
    "Organic content": ["Whitepaper Download", "Case Study View", "Architecture Guide", "Benchmark Report"],
}

OPEN_STAGES = ["Discovery", "Solution Design", "Technical Evaluation", "Commercial Proposal", "Negotiation"]


def random_date_between(rng: random.Random, d1: date, d2: date) -> date:
    span = max(0, (d2 - d1).days)
    return d1 + timedelta(days=rng.randint(0, span))


def iso_ts(d: date, rng: random.Random) -> str:
    h = rng.randint(7, 20)
    m = rng.randint(0, 59)
    s = rng.randint(0, 59)
    return f"{d.isoformat()}T{h:02d}:{m:02d}:{s:02d}Z"


def generate_all() -> dict[str, Any]:
    rng = random.Random(SEED)

    # 1. Campaigns table
    campaigns: list[dict[str, Any]] = []
    camp_map: dict[str, dict[str, Any]] = {}
    for spec in CAMPAIGN_SPECS:
        row = {
            "campaign_id": spec["campaign_id"],
            "campaign_name": spec["campaign_name"],
            "channel": spec["channel"],
            "start_date": spec["start_date"],
            "end_date": spec["end_date"],
            "budget": spec["budget"],
            "actual_expenditure": spec["actual_expenditure"],
            "objective": spec["objective"],
            "is_paid": spec["is_paid"],
            "is_synthetic": True,
        }
        campaigns.append(row)
        camp_map[spec["campaign_id"]] = spec

    # Assist campaigns for multi-touch journeys
    assist_campaign_ids = [
        "CMP-007", "CMP-008", "CMP-012", "CMP-015", "CMP-016",
        "CMP-001", "CMP-003", "CMP-004", "CMP-009", "CMP-010", "CMP-011",
    ]
    assist_weights = [0.16, 0.12, 0.13, 0.14, 0.12, 0.08, 0.06, 0.07, 0.05, 0.04, 0.03]

    # 2. Leads, Touchpoints, Opportunities
    leads_raw: list[dict[str, Any]] = []
    touchpoints: list[dict[str, Any]] = []
    opportunities: list[dict[str, Any]] = []

    lead_counter = 1
    tp_counter = 1
    opp_counter = 1

    # Track per-month/channel/campaign/geo/industry lead counts to derive coherent visitor traffic
    traffic_buckets: dict[tuple[str, str, str, str, str], int] = {}

    for spec in CAMPAIGN_SPECS:
        c_start = date.fromisoformat(spec["start_date"])
        c_end = date.fromisoformat(spec["end_date"])

        for _ in range(spec["target_leads"]):
            lead_id = f"LD-{lead_counter:04d}"
            company_num = rng.randint(100, 999)
            company_id = f"COMP-{company_num:04d}"
            company_name = f"{rng.choice(COMPANY_PREFIXES)} {rng.choice(COMPANY_SUFFIXES)}"
            industry = rng.choices(INDUSTRIES, weights=INDUSTRY_WEIGHTS, k=1)[0]
            if spec["campaign_id"] == "CMP-017":
                geography = rng.choices(["APAC", "India"], weights=[0.55, 0.45], k=1)[0]
            elif spec["campaign_id"] == "CMP-001":
                geography = rng.choices(["North America", "Europe"], weights=[0.58, 0.42], k=1)[0]
            else:
                geography = rng.choices(GEOGRAPHIES, weights=GEO_WEIGHTS, k=1)[0]

            # Slight upward growth trend across Apr -> Nov
            u = rng.random()
            biased_u = u ** 0.85  # gently weights later months
            span_days = max(1, (c_end - c_start).days)
            creation_d = c_start + timedelta(days=int(biased_u * span_days))
            creation_ts = iso_ts(creation_d, rng)

            # Accumulate traffic bucket by week start (Monday)
            week_start = creation_d - timedelta(days=creation_d.weekday())
            if week_start < START_DATE:
                week_start = START_DATE
            t_key = (week_start.isoformat(), spec["channel"], spec["campaign_id"], geography, industry)
            traffic_buckets[t_key] = traffic_buckets.get(t_key, 0) + 1

            # Funnel progression (realistic enterprise B2B SaaS sales cycle)
            mql_d: date | None = None
            sql_d: date | None = None
            opp_d: date | None = None
            cust_d: date | None = None

            # Recent cohorts have right-censoring (cannot close after END_DATE)
            if rng.random() < spec["p_mql"]:
                cand_mql = creation_d + timedelta(days=rng.randint(1, 14))
                if cand_mql <= END_DATE:
                    mql_d = cand_mql
                    if rng.random() < spec["p_sql"]:
                        cand_sql = mql_d + timedelta(days=rng.randint(3, 21))
                        if cand_sql <= END_DATE:
                            sql_d = cand_sql
                            if rng.random() < spec["p_opp"]:
                                cand_opp = sql_d + timedelta(days=rng.randint(4, 24))
                                if cand_opp <= END_DATE:
                                    opp_d = cand_opp

            # Opportunity creation & outcome
            opp_status: str | None = None
            opp_val: float = 0.0
            if opp_d is not None:
                lo, hi = spec["acv_range"]
                opp_val = round(rng.uniform(lo, hi) / 500.0) * 500.0
                expected_close = opp_d + timedelta(days=rng.randint(25, 75))
                days_since_opp = (END_DATE - opp_d).days

                if days_since_opp >= 32 and rng.random() < 0.78:
                    # Closed opportunity (Won or Lost)
                    close_offset = rng.randint(18, min(68, days_since_opp))
                    actual_close = opp_d + timedelta(days=close_offset)
                    if rng.random() < spec["p_win"]:
                        opp_status = "Won"
                        cust_d = actual_close
                        stage = "Closed Won"
                    else:
                        opp_status = "Lost"
                        stage = "Closed Lost"
                    actual_close_str: str | None = actual_close.isoformat()
                else:
                    opp_status = "Open"
                    stage = rng.choice(OPEN_STAGES)
                    actual_close_str = None

                opportunities.append(
                    {
                        "opportunity_id": f"OPP-{opp_counter:04d}",
                        "lead_id": lead_id,
                        "stage": stage,
                        "opportunity_value": opp_val,
                        "expected_close_date": expected_close.isoformat(),
                        "actual_close_date": actual_close_str,
                        "status": opp_status,
                        "is_synthetic": True,
                    }
                )
                opp_counter += 1

            lead_row: dict[str, Any] = {
                "lead_id": lead_id,
                "company_id": company_id,
                "company_name": company_name,
                "industry": industry,
                "geography": geography,
                "creation_date": creation_ts,
                "acquisition_source": spec["acquisition_source"],
                "channel": spec["channel"],
                "campaign_id": spec["campaign_id"],
                "utm_source": spec["utm_source"],
                "utm_medium": spec["utm_medium"],
                "utm_campaign": spec["utm_campaign"],
                "utm_term": f"{industry.split()[0].lower()}_saas" if spec["channel"] == "Search" else "",
                "utm_content": f"v{rng.randint(1, 3)}_{spec['channel'].lower().replace(' ', '_')}",
                "mql_date": iso_ts(mql_d, rng) if mql_d else None,
                "sql_date": iso_ts(sql_d, rng) if sql_d else None,
                "opportunity_date": iso_ts(opp_d, rng) if opp_d else None,
                "customer_conversion_date": iso_ts(cust_d, rng) if cust_d else None,
                "is_synthetic": True,
            }
            leads_raw.append(lead_row)

            # Generate Multi-Touch Journey (1 to 7 touchpoints)
            # Higher-stage leads naturally accumulate more marketing touchpoints across channels
            if opp_d is not None:
                num_touches = rng.choices([2, 3, 4, 5, 6, 7], weights=[0.10, 0.24, 0.28, 0.20, 0.12, 0.06], k=1)[0]
            elif mql_d is not None:
                num_touches = rng.choices([1, 2, 3, 4, 5], weights=[0.14, 0.28, 0.30, 0.18, 0.10], k=1)[0]
            else:
                num_touches = rng.choices([1, 2, 3], weights=[0.48, 0.36, 0.16], k=1)[0]

            # Build chronological touchpoints anchored around creation_d up to conversion/opp/mql
            anchor_end = cust_d or opp_d or sql_d or mql_d or creation_d
            touch_dates: list[date] = []

            # First touch is on or up to 18 days before creation_d (anonymous pre-capture browse)
            pre_days = rng.randint(0, 14) if num_touches >= 2 else 0
            first_d = max(START_DATE, creation_d - timedelta(days=pre_days))
            touch_dates.append(first_d)

            if num_touches > 1:
                for idx in range(1, num_touches):
                    frac = idx / (num_touches - 1)
                    span = max(0, (anchor_end - first_d).days)
                    td = first_d + timedelta(days=int(round(frac * span)))
                    if td < touch_dates[-1]:
                        td = touch_dates[-1]
                    touch_dates.append(min(END_DATE, td))

            for idx, td in enumerate(touch_dates):
                if idx == 0:
                    # First touch: 65% primary acquisition campaign, 35% discovery assist (SEO / Organic / LinkedIn)
                    if rng.random() < 0.65:
                        t_spec = spec
                    else:
                        aid = rng.choices(["CMP-007", "CMP-008", "CMP-015", "CMP-001", "CMP-004"], weights=[0.28, 0.20, 0.26, 0.14, 0.12], k=1)[0]
                        t_spec = camp_map[aid]
                elif idx == num_touches - 1:
                    # Last touch: 60% primary campaign, 40% high-intent closer (Webinar / Search / Case Study / Email Nurture)
                    if rng.random() < 0.60:
                        t_spec = spec
                    else:
                        aid = rng.choices(["CMP-009", "CMP-010", "CMP-004", "CMP-012", "CMP-016", "CMP-003"], weights=[0.22, 0.16, 0.22, 0.18, 0.12, 0.10], k=1)[0]
                        t_spec = camp_map[aid]
                else:
                    # Mid-funnel assist touchpoint
                    aid = rng.choices(assist_campaign_ids, weights=assist_weights, k=1)[0]
                    t_spec = camp_map[aid]

                # Ensure strictly monotonic timestamps within the same day
                base_hour = min(23, 8 + idx * 2)
                ts_str = f"{td.isoformat()}T{base_hour:02d}:{rng.randint(10, 55):02d}:{rng.randint(10, 55):02d}Z"

                touchpoints.append(
                    {
                        "touchpoint_id": f"TP-{tp_counter:05d}",
                        "lead_id": lead_id,
                        "timestamp": ts_str,
                        "channel": t_spec["channel"],
                        "campaign_id": t_spec["campaign_id"],
                        "interaction_type": rng.choice(INTERACTION_TYPES_BY_CHANNEL[t_spec["channel"]]),
                        "utm_source": t_spec["utm_source"],
                        "utm_medium": t_spec["utm_medium"],
                        "utm_campaign": t_spec["utm_campaign"],
                        "is_synthetic": True,
                    }
                )
                tp_counter += 1

            lead_counter += 1

    # 3. Inject Realistic, Controlled Data Quality Anomalies (~3% of raw rows)
    #    so Module 12 (Data Quality Panel) detects authentic real-world issues
    #    while deduplication & clean analytics handle them safely.
    total_unique = len(leads_raw)

    # (a) 14 Duplicate lead_id rows (CRM / webhook double-ingestion)
    dup_indices = rng.sample(range(total_unique), 14)
    for idx in dup_indices:
        dup_copy = dict(leads_raw[idx])
        # Slight timestamp drift on duplicate sync
        leads_raw.append(dup_copy)

    # (b) 16 Missing UTM parameter anomalies on clean leads
    missing_utm_indices = rng.sample(range(total_unique), 16)
    for i, idx in enumerate(missing_utm_indices):
        if i % 3 == 0:
            leads_raw[idx]["utm_source"] = ""
        elif i % 3 == 1:
            leads_raw[idx]["utm_medium"] = ""
        else:
            leads_raw[idx]["utm_campaign"] = ""

    # (c) 6 Inconsistent campaign names in utm_campaign (casing/trailing space/alias drift)
    inconsistent_indices = [i for i in range(10, 90, 13) if i not in missing_utm_indices][:6]
    for idx in inconsistent_indices:
        orig = leads_raw[idx]["utm_campaign"]
        if orig:
            leads_raw[idx]["utm_campaign"] = f" {orig.upper().replace('_', '-')} "

    # (d) 5 Invalid timestamps on non-customer early leads (e.g., mql_date before creation_date)
    mql_only_indices = [
        i for i in range(total_unique)
        if leads_raw[i]["mql_date"] and not leads_raw[i]["sql_date"]
    ]
    for idx in mql_only_indices[:5]:
        c_date = date.fromisoformat(leads_raw[idx]["creation_date"][:10])
        bad_mql = c_date - timedelta(days=3)
        leads_raw[idx]["mql_date"] = f"{bad_mql.isoformat()}T09:15:00Z"

    # (e) 4 Missing conversion event anomalies (sql_date set while mql_date missing)
    sql_only_indices = [
        i for i in range(total_unique)
        if leads_raw[i]["sql_date"] and not leads_raw[i]["opportunity_date"]
    ]
    for idx in sql_only_indices[:4]:
        leads_raw[idx]["mql_date"] = None

    # (f) 4 Incomplete opportunity records (missing expected_close_date or closed without actual_close_date)
    open_opps = [o for o in opportunities if o["status"] == "Open"]
    lost_opps = [o for o in opportunities if o["status"] == "Lost"]
    for o in open_opps[:2]:
        o["expected_close_date"] = None
    for o in lost_opps[:2]:
        o["actual_close_date"] = None

    # 4. Generate Weekly Traffic / Visitors Table matching active campaigns, channels, geos, industries
    traffic_metrics: list[dict[str, Any]] = []
    tr_counter = 1
    # Ensure every campaign also has baseline weekly spend allocation across its active dates
    camp_bucket_totals: dict[str, int] = {}
    for (_, _, cid, _, _), cnt in traffic_buckets.items():
        camp_bucket_totals[cid] = camp_bucket_totals.get(cid, 0) + cnt

    for (wk_date, channel, cid, geo, ind), lead_cnt in sorted(traffic_buckets.items()):
        spec = camp_map[cid]
        vpl = spec["visitors_per_lead"]
        visitors = max(12, int(round(lead_cnt * vpl * rng.uniform(0.84, 1.18))))
        sessions = int(round(visitors * rng.uniform(1.18, 1.42)))
        total_c_leads = max(1, camp_bucket_totals.get(cid, 1))
        spend_share = round(spec["actual_expenditure"] * (lead_cnt / total_c_leads), 2)
        traffic_metrics.append(
            {
                "traffic_id": f"TRF-{tr_counter:05d}",
                "date": wk_date,
                "channel": channel,
                "campaign_id": cid,
                "geography": geo,
                "industry": ind,
                "visitors": visitors,
                "sessions": sessions,
                "spend_daily": spend_share,
                "is_synthetic": True,
            }
        )
        tr_counter += 1

    # 5. A/B Experiments (Module 8) — All 6 categories & all 6 statuses represented!
    experiments: list[dict[str, Any]] = [
        {
            "experiment_id": "EXP-001",
            "name": "Hero Headline: AI Order Uplift Quantified vs Generic SFA",
            "category": "Landing page headlines",
            "hypothesis": "Replacing generic SFA positioning with a quantified '+14% Field Order Uplift with AI' headline on enterprise landing pages will increase demo request conversion among VP Sales & Commercial Ops buyers.",
            "primary_metric": "Demo Request Conversion Rate",
            "guardrail_metric": "Landing Page Bounce Rate (< 48%)",
            "guardrail_direction": "lower_is_better",
            "guardrail_threshold": 0.48,
            "audience": "Paid Search & LinkedIn ABM Enterprise Visitors (NA, EU)",
            "decision_rule": "Two-sided z-test p < 0.05, minimum 1,200 visitors/variant, relative lift >= +15%, and bounce rate guardrail <= 48%.",
            "min_sample_size": 1200,
            "alpha": 0.05,
            "status": "Winner",
            "start_date": "2026-05-04",
            "end_date": "2026-06-15",
            "control": {
                "variant": "Control",
                "variant_label": "Modernize Your Sales Force Automation",
                "exposure": 2480,
                "conversion": 92,
                "guardrail_value": 0.432,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "Drive +14% Field Order Uplift with AI Retail Execution",
                "exposure": 2510,
                "conversion": 134,
                "guardrail_value": 0.398,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-002",
            "name": "2-Step Progressive Enterprise Form vs 9-Field Static Form",
            "category": "Forms",
            "hypothesis": "Splitting the 9-field enterprise demo form into a 2-step progressive flow (work email first, company enrichment second) will increase form completion without reducing MQL qualification rate.",
            "primary_metric": "Form Submission Rate",
            "guardrail_metric": "MQL Qualification Rate (>= 45%)",
            "guardrail_direction": "higher_is_better",
            "guardrail_threshold": 0.45,
            "audience": "All Demo Request Page Visitors (Global)",
            "decision_rule": "Two-sided z-test p < 0.05, min 1,000 sessions/variant, AND MQL Qualification Rate must remain >= 45%.",
            "min_sample_size": 1000,
            "alpha": 0.05,
            "status": "Stopped",
            "start_date": "2026-06-18",
            "end_date": "2026-07-28",
            "control": {
                "variant": "Control",
                "variant_label": "9-Field Enterprise Demo Form",
                "exposure": 1820,
                "conversion": 88,
                "guardrail_value": 0.562,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "2-Step Email-First Progressive Form",
                "exposure": 1845,
                "conversion": 129,
                "guardrail_value": 0.364,  # Guardrail breached! Lower MQL quality!
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-003",
            "name": "CTA Copy: 'Calculate Your CPG ROI' vs 'Book a Demo'",
            "category": "Calls to action",
            "hypothesis": "Offering an interactive value-first CTA ('Calculate Your CPG ROI') on SEO pillar pages will capture higher mid-funnel lead intent than a high-friction 'Book a Demo' button.",
            "primary_metric": "CTA Click-to-Lead Conversion Rate",
            "guardrail_metric": "Lead-to-SQL Conversion Rate (>= 20%)",
            "guardrail_direction": "higher_is_better",
            "guardrail_threshold": 0.20,
            "audience": "Organic Search & SEO Pillar Hub Readers",
            "decision_rule": "Two-sided z-test p < 0.05, min 1,500 visitors/variant, Lead-to-SQL >= 20%.",
            "min_sample_size": 1500,
            "alpha": 0.05,
            "status": "Winner",
            "start_date": "2026-07-06",
            "end_date": "2026-08-24",
            "control": {
                "variant": "Control",
                "variant_label": "Book a Demo",
                "exposure": 3120,
                "conversion": 78,
                "guardrail_value": 0.274,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "Calculate Your CPG ROI",
                "exposure": 3180,
                "conversion": 119,
                "guardrail_value": 0.258,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-004",
            "name": "Executive Outbound Subject Line: Peer Benchmark vs Product Pitch",
            "category": "Email subject lines",
            "hypothesis": "Leading outbound enterprise email subject lines with a CPG peer benchmark metric will lift qualified meeting reply rate compared to a feature-led subject line.",
            "primary_metric": "Positive Reply / Meeting Booked Rate",
            "guardrail_metric": "Unsubscribe & Spam Rate (<= 1.5%)",
            "guardrail_direction": "lower_is_better",
            "guardrail_threshold": 0.015,
            "audience": "VP Sales & Chief Commercial Officers in Target CPG Accounts",
            "decision_rule": "Two-sided z-test p < 0.05, min 1,000 delivered emails/variant, unsubscribe <= 1.5%.",
            "min_sample_size": 1000,
            "alpha": 0.05,
            "status": "Completed",
            "start_date": "2026-08-03",
            "end_date": "2026-09-14",
            "control": {
                "variant": "Control",
                "variant_label": "Automate Retail Execution Across Distributors",
                "exposure": 1460,
                "conversion": 41,
                "guardrail_value": 0.011,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "How Top-20 FMCG Teams Cut Stockouts 19%",
                "exposure": 1485,
                "conversion": 67,
                "guardrail_value": 0.009,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-005",
            "name": "Pricing Page Messaging: Enterprise ROI Proof vs Module Grid",
            "category": "Messaging",
            "hypothesis": "Adding a 3-customer verified payback proof strip above the enterprise module matrix will improve pricing-to-contact conversion.",
            "primary_metric": "Pricing Page Contact Conversion Rate",
            "guardrail_metric": "Time on Page Degradation (>= 65 sec)",
            "guardrail_direction": "higher_is_better",
            "guardrail_threshold": 65.0,
            "audience": "All Pricing Page Visitors",
            "decision_rule": "Two-sided z-test p < 0.05, min 900 visitors/variant, no time-on-page drop below 65s.",
            "min_sample_size": 900,
            "alpha": 0.05,
            "status": "Inconclusive",
            "start_date": "2026-09-01",
            "end_date": "2026-10-15",
            "control": {
                "variant": "Control",
                "variant_label": "Standard Enterprise Module Matrix",
                "exposure": 1120,
                "conversion": 51,
                "guardrail_value": 84.5,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "Verified Payback Strip + Module Matrix",
                "exposure": 1105,
                "conversion": 57,
                "guardrail_value": 88.2,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-006",
            "name": "LinkedIn ABM Ad Creative: Interactive Architecture Carousel vs Static Stat",
            "category": "Campaign creatives",
            "hypothesis": "Replacing static graphic ads with a 4-card AI route-to-market workflow carousel will improve LinkedIn click-to-MQL conversion.",
            "primary_metric": "Click-to-MQL Conversion Rate",
            "guardrail_metric": "CPC Efficiency (<= $16.00)",
            "guardrail_direction": "lower_is_better",
            "guardrail_threshold": 16.0,
            "audience": "LinkedIn Enterprise CPG ABM List (NA, EU, APAC)",
            "decision_rule": "Two-sided z-test p < 0.05, min 1,000 ad clicks/variant, CPC <= $16.00.",
            "min_sample_size": 1000,
            "alpha": 0.05,
            "status": "Running",
            "start_date": "2026-11-10",
            "end_date": None,
            "control": {
                "variant": "Control",
                "variant_label": "Static Stat Banner Creative",
                "exposure": 410,  # Intentionally under min_sample_size -> triggers insufficient sample warning!
                "conversion": 19,
                "guardrail_value": 13.8,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "4-Card AI Workflow Carousel",
                "exposure": 425,
                "conversion": 31,
                "guardrail_value": 14.4,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-007",
            "name": "Webinar Reminder Sequence: 1-Hour SMS + Calendar vs Email Only",
            "category": "Messaging",
            "hypothesis": "Adding an opt-in 1-hour calendar/SMS reminder for enterprise webinar registrants will boost live attendance rate.",
            "primary_metric": "Registrant-to-Attendee Rate",
            "guardrail_metric": "Opt-Out Rate (<= 2.0%)",
            "guardrail_direction": "lower_is_better",
            "guardrail_threshold": 0.02,
            "audience": "Q4 Executive Roundtable Registrants",
            "decision_rule": "Two-sided z-test p < 0.05, min 350 registrants/variant, opt-out <= 2%.",
            "min_sample_size": 350,
            "alpha": 0.05,
            "status": "Running",
            "start_date": "2026-11-18",
            "end_date": None,
            "control": {
                "variant": "Control",
                "variant_label": "Email Reminders Only",
                "exposure": 165,  # Underpowered running test!
                "conversion": 68,
                "guardrail_value": 0.006,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "Email + 1h Calendar/SMS Reminder",
                "exposure": 170,
                "conversion": 83,
                "guardrail_value": 0.012,
            },
            "is_synthetic": True,
        },
        {
            "experiment_id": "EXP-008",
            "name": "Interactive eB2B Distributor Portal Sandbox Embed on Product Page",
            "category": "Calls to action",
            "hypothesis": "Embedding a guided 90-second interactive product tour above the fold will raise enterprise SQL intent on product pages.",
            "primary_metric": "Product Page to SQL Rate",
            "guardrail_metric": "Page Load LCP (<= 2.5s)",
            "guardrail_direction": "lower_is_better",
            "guardrail_threshold": 2.5,
            "audience": "Enterprise Retail & CPG Product Page Visitors",
            "decision_rule": "Two-sided z-test p < 0.05, min 1,500 visitors/variant, LCP <= 2.5s.",
            "min_sample_size": 1500,
            "alpha": 0.05,
            "status": "Planned",
            "start_date": "2026-12-07",
            "end_date": None,
            "control": {
                "variant": "Control",
                "variant_label": "Static Product Screenshots",
                "exposure": 0,
                "conversion": 0,
                "guardrail_value": 1.6,
            },
            "treatment": {
                "variant": "Treatment",
                "variant_label": "Guided 90s Interactive Portal Tour",
                "exposure": 0,
                "conversion": 0,
                "guardrail_value": 1.9,
            },
            "is_synthetic": True,
        },
    ]

    # 6. Growth Experiment Backlog (Module 9)
    experiment_backlog: list[dict[str, Any]] = [
        {
            "backlog_id": "BKL-001",
            "title": "Quantified Hero Headline on CPG Landing Pages",
            "channel": "Search",
            "hypothesis": "Leading with '+14% Field Order Uplift' boosts enterprise demo conversion by >= 15%.",
            "expected_impact": 9,
            "confidence": 8,
            "effort": 2,
            "status": "Shipped",
            "start_date": "2026-05-04",
            "end_date": "2026-06-15",
            "result": "+43.8% relative lift (p = 0.0046), bounce rate improved.",
            "learning": "VP Sales & Ops personas strongly respond to concrete commercial uplift benchmarks.",
            "next_action": "Roll out quantified vertical-specific headlines to EU & APAC landing pages.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-002",
            "title": "ROI Calculator Value-First CTA on SEO Pillar Pages",
            "channel": "SEO",
            "hypothesis": "Mid-funnel readers convert better to an interactive ROI calculator than 'Book a Demo'.",
            "expected_impact": 9,
            "confidence": 8,
            "effort": 3,
            "status": "Shipped",
            "start_date": "2026-07-06",
            "end_date": "2026-08-24",
            "result": "+49.7% relative lift (p = 0.0041), SQL guardrail held at 25.8%.",
            "learning": "Self-serve commercial sizing builds internal champion business cases before sales contact.",
            "next_action": "Add automated PDF ROI business-case email follow-up triggered on calculator submit.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-003",
            "title": "Executive CPG Peer-Benchmark Email Subject Lines",
            "channel": "Email",
            "hypothesis": "Peer stockout-reduction benchmark lifts executive reply rate vs generic SFA copy.",
            "expected_impact": 8,
            "confidence": 8,
            "effort": 2,
            "status": "Completed",
            "start_date": "2026-08-03",
            "end_date": "2026-09-14",
            "result": "+60.7% relative lift (p = 0.0135), unsubscribe improved to 0.9%.",
            "learning": "Peer benchmarks outperform product descriptions across C-level FMCG cohorts.",
            "next_action": "Build industry-specific benchmark snippets for Retail & Manufacturing cadences.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-004",
            "title": "2-Step Progressive Demo Form (Email First)",
            "channel": "Search",
            "hypothesis": "Lowering initial form friction raises conversion without harming lead quality.",
            "expected_impact": 8,
            "confidence": 6,
            "effort": 3,
            "status": "Stopped",
            "start_date": "2026-06-18",
            "end_date": "2026-07-28",
            "result": "Raw form fills +44.6%, BUT MQL qualification fell from 56.2% to 36.4% (guardrail fail).",
            "learning": "Removing company size/role qualification fields invites non-ICP submissions and clogs SDR queues.",
            "next_action": "Test Clearbit/firmographic auto-enrichment behind a 4-field business-email-only form.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-005",
            "title": "LinkedIn ABM 4-Card AI Workflow Carousel",
            "channel": "LinkedIn",
            "hypothesis": "Visualizing distributor-to-retailer AI workflow lifts click-to-MQL over static banners.",
            "expected_impact": 8,
            "confidence": 7,
            "effort": 3,
            "status": "Running",
            "start_date": "2026-11-10",
            "end_date": None,
            "result": "In progress (410 vs 425 clicks; under required 1,000/variant power threshold).",
            "learning": "Pending full sample accrual — do not peek or call early.",
            "next_action": "Continue running until 1,000 clicks/variant (~Dec 14) before decision.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-006",
            "title": "Reallocate Broad Ebook Budget to Executive Roundtables",
            "channel": "Webinars",
            "hypothesis": "Shifting $25k/qtr from low-SQL LinkedIn broad ebooks to targeted CPG roundtables cuts blended CAC by 18%.",
            "expected_impact": 10,
            "confidence": 9,
            "effort": 4,
            "status": "Prioritized",
            "start_date": None,
            "end_date": None,
            "result": None,
            "learning": "Broad ebook leads convert at <4% to SQL vs 49% for Executive Roundtables.",
            "next_action": "Launch Q1 2027 geo-split holdout test in NA and Europe.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-007",
            "title": "Guided 90s Interactive eB2B Portal Product Tour",
            "channel": "SEO",
            "hypothesis": "Interactive product tour increases high-intent demo bookings on top SEO pages.",
            "expected_impact": 9,
            "confidence": 7,
            "effort": 5,
            "status": "Planned",
            "start_date": "2026-12-07",
            "end_date": None,
            "result": None,
            "learning": "Prospects frequently ask to see distributor ordering UX during first discovery call.",
            "next_action": "Finalize sandbox embed performance test (LCP <= 2.5s) and launch.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-008",
            "title": "1-Hour Calendar/SMS Reminder for Executive Webinars",
            "channel": "Webinars",
            "hypothesis": "Opt-in 1-hour reminder lifts live show rate by +8–10pp without rising opt-outs.",
            "expected_impact": 7,
            "confidence": 8,
            "effort": 2,
            "status": "Running",
            "start_date": "2026-11-18",
            "end_date": None,
            "result": "Collecting sample across November–December sessions (165 vs 170 registrants).",
            "learning": "Pending minimum 350 registrants/variant.",
            "next_action": "Evaluate after December 18 executive roundtable.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-009",
            "title": "Competitor Migration Comparison Hub (SEO + Paid Search)",
            "channel": "Search",
            "hypothesis": "Dedicated legacy SFA migration landing pages lower Cost per SQL on competitor keywords.",
            "expected_impact": 8,
            "confidence": 8,
            "effort": 4,
            "status": "Prioritized",
            "start_date": None,
            "end_date": None,
            "result": None,
            "learning": "Competitor keywords currently land on generic homepage with 12% lower MQL rate.",
            "next_action": "Publish 3 migration comparison pages and route CMP-005 ad groups.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-010",
            "title": "Firmographic Auto-Enrichment on Enterprise Forms",
            "channel": "LinkedIn",
            "hypothesis": "Auto-populating company headcount/industry preserves MQL quality with only 4 visible fields.",
            "expected_impact": 8,
            "confidence": 7,
            "effort": 4,
            "status": "Prioritized",
            "start_date": None,
            "end_date": None,
            "result": None,
            "learning": "Follow-up to stopped EXP-002 to capture conversion lift without sacrificing ICP filtering.",
            "next_action": "Integrate work-email enrichment webhook and stage A/B test.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-011",
            "title": "Pricing Page Verified Payback Proof Strip",
            "channel": "Organic content",
            "hypothesis": "Social proof of 4-month payback increases pricing page contact submissions.",
            "expected_impact": 6,
            "confidence": 6,
            "effort": 2,
            "status": "Completed",
            "start_date": "2026-09-01",
            "end_date": "2026-10-15",
            "result": "Inconclusive (+13.3% observed lift, p = 0.51; 95% CI spans zero).",
            "learning": "Visitors already on pricing seek transparent tier scope rather than extra logos.",
            "next_action": "Archive variant; test interactive seat/outlet pricing estimator instead.",
            "is_synthetic": True,
        },
        {
            "backlog_id": "BKL-012",
            "title": "Post-Event 48-Hour Personalized Video Follow-Up",
            "channel": "Events",
            "hypothesis": "Segmented 48h video recaps for badge scans improve field-event Lead-to-MQL rate from 35% to 50%.",
            "expected_impact": 7,
            "confidence": 7,
            "effort": 4,
            "status": "Backlog",
            "start_date": None,
            "end_date": None,
            "result": None,
            "learning": "Regional trade show leads currently wait 7+ days for generic SDR outreach.",
            "next_action": "Deploy pre-event CRM routing SLA before next flagship conference.",
            "is_synthetic": True,
        },
    ]

    # 7. SEO & Content Performance (Module 10 — clearly tagged as synthetic demo import!)
    seo_specs = [
        ("sales force automation fmcg", "Commercial", "/solutions/fmcg-sfa", "Solution Page", 4820, 68400, 3910, 2.4, 24, 16),
        ("ai retail execution software", "Commercial", "/solutions/ai-retail-execution", "Solution Page", 3940, 52100, 3180, 2.8, 21, 15),
        ("eb2b ordering app for distributors", "Transactional", "/platform/eb2b-commerce", "Product Page", 3410, 41200, 2890, 2.1, 22, 16),
        ("route to market optimization cpg", "Informational", "/guides/fmcg-route-to-market", "Pillar Guide", 5640, 94500, 4420, 3.2, 18, 10),
        ("sfa software roi calculator", "Transactional", "/tools/sfa-roi-calculator", "Interactive Tool", 2790, 29800, 2410, 1.9, 27, 19),
        ("distributor management system comparison", "Commercial", "/compare/dms-sfa-platforms", "Comparison Page", 3120, 46300, 2560, 3.4, 19, 13),
        ("ai order prediction cpg", "Commercial", "/platform/ai-order-prediction", "Product Page", 2480, 34900, 2040, 2.6, 17, 12),
        ("field sales tracking app enterprise", "Commercial", "/solutions/field-sales-app", "Solution Page", 4150, 78200, 3310, 4.1, 15, 9),
        ("fmcg distribution analytics dashboard", "Informational", "/guides/distribution-analytics", "Pillar Guide", 3620, 61900, 2870, 3.7, 14, 8),
        ("perfect store execution checklist", "Informational", "/resources/perfect-store-playbook", "Playbook", 4980, 89400, 3740, 2.9, 16, 8),
        ("b2b commerce for consumer goods", "Commercial", "/solutions/cpg-b2b-commerce", "Solution Page", 2890, 44100, 2290, 3.5, 16, 11),
        ("van sales software enterprise", "Transactional", "/platform/van-sales-automation", "Product Page", 1960, 26700, 1640, 2.3, 14, 10),
        ("trade promotion optimization ai", "Commercial", "/solutions/trade-promotion-ai", "Solution Page", 2310, 39800, 1820, 4.3, 11, 7),
        ("how to reduce retail out of stocks", "Informational", "/blog/reduce-retail-stockouts-ai", "Blog Post", 6120, 118400, 4680, 3.1, 13, 6),
        ("cpg sales rep productivity kpis", "Informational", "/blog/cpg-sales-rep-kpis", "Blog Post", 4380, 82600, 3290, 3.8, 11, 5),
        ("legacy sfa migration guide", "Commercial", "/guides/legacy-sfa-migration", "Migration Guide", 1840, 22900, 1520, 2.2, 15, 11),
        ("global beverage distribution software", "Transactional", "/industries/beverages-sfa", "Industry Page", 1620, 19400, 1380, 2.0, 12, 9),
        ("outlet coverage optimization model", "Informational", "/resources/outlet-coverage-benchmark", "Benchmark Report", 2950, 48700, 2240, 3.6, 13, 7),
        ("salescode ai platform", "Navigational", "/", "Homepage", 3240, 18900, 3020, 1.1, 20, 14),
        ("salescode retail execution case study", "Navigational", "/customers/global-cpg-case-study", "Case Study", 1510, 11400, 1390, 1.3, 14, 11),
        ("shelf image recognition retail cpg", "Commercial", "/platform/image-recognition", "Product Page", 2180, 37600, 1710, 4.6, 10, 6),
        ("distributor inventory visibility software", "Commercial", "/solutions/distributor-visibility", "Solution Page", 2420, 36200, 1950, 3.3, 13, 9),
        ("whatsapp b2b ordering bot fmcg", "Transactional", "/platform/conversational-eb2b", "Product Page", 2740, 33800, 2260, 2.5, 16, 11),
        ("state of ai in cpg distribution 2026", "Informational", "/reports/state-of-ai-cpg-2026", "Benchmark Report", 5210, 74300, 4120, 1.8, 23, 13),
    ]
    seo_content: list[dict[str, Any]] = []
    for i, row in enumerate(seo_specs, start=1):
        seo_content.append(
            {
                "seo_id": f"SEO-{i:03d}",
                "keyword": row[0],
                "search_intent": row[1],
                "landing_page": row[2],
                "content_type": row[3],
                "organic_traffic": row[4],
                "search_impressions": row[5],
                "clicks": row[6],
                "avg_position": row[7],
                "leads_generated": row[8],
                "mqls_generated": row[9],
                "data_source": "Synthetic Demo Import (Not Live Search Data)",
                "import_date": "2026-11-30",
                "is_synthetic": True,
            }
        )

    return {
        "metadata": {
            "dataset_name": "GrowthMetrics Enterprise B2B SaaS Synthetic Dataset (Salescode.ai Modeled)",
            "is_synthetic": True,
            "seed": SEED,
            "date_range": {"start": START_DATE.isoformat(), "end": END_DATE.isoformat()},
            "generated_at": "2026-12-01T00:00:00Z",
            "note": "All records are synthetically generated for quantitative analytics demonstration. No real customer, search ranking, or financial data is represented.",
        },
        "campaigns": campaigns,
        "leads_raw": leads_raw,
        "touchpoints": touchpoints,
        "opportunities": opportunities,
        "traffic_metrics": traffic_metrics,
        "experiments": experiments,
        "experiment_backlog": experiment_backlog,
        "seo_content": seo_content,
    }


def write_csv(path: Path, rows: list[dict[str, Any]], fieldnames: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            writer.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in fieldnames})


def main() -> None:
    data = generate_all()

    write_csv(
        CSV_DIR / "campaigns.csv",
        data["campaigns"],
        [
            "campaign_id", "campaign_name", "channel", "start_date", "end_date",
            "budget", "actual_expenditure", "objective", "is_paid", "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "leads.csv",
        data["leads_raw"],
        [
            "lead_id", "company_id", "company_name", "industry", "geography",
            "creation_date", "acquisition_source", "channel", "campaign_id",
            "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
            "mql_date", "sql_date", "opportunity_date", "customer_conversion_date",
            "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "touchpoints.csv",
        data["touchpoints"],
        [
            "touchpoint_id", "lead_id", "timestamp", "channel", "campaign_id",
            "interaction_type", "utm_source", "utm_medium", "utm_campaign",
            "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "opportunities.csv",
        data["opportunities"],
        [
            "opportunity_id", "lead_id", "stage", "opportunity_value",
            "expected_close_date", "actual_close_date", "status", "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "traffic.csv",
        data["traffic_metrics"],
        [
            "traffic_id", "date", "channel", "campaign_id", "geography",
            "industry", "visitors", "sessions", "spend_daily", "is_synthetic",
        ],
    )

    # Flatten experiments to variant-level rows matching Module 2 spec
    exp_flat: list[dict[str, Any]] = []
    for e in data["experiments"]:
        for v_key in ("control", "treatment"):
            v = e[v_key]
            exp_flat.append(
                {
                    "experiment_id": e["experiment_id"],
                    "name": e["name"],
                    "category": e["category"],
                    "hypothesis": e["hypothesis"],
                    "primary_metric": e["primary_metric"],
                    "guardrail_metric": e["guardrail_metric"],
                    "decision_rule": e["decision_rule"],
                    "status": e["status"],
                    "variant": v["variant"],
                    "variant_label": v["variant_label"],
                    "audience": e["audience"],
                    "exposure": v["exposure"],
                    "conversion": v["conversion"],
                    "guardrail_value": v["guardrail_value"],
                    "min_sample_size": e["min_sample_size"],
                    "alpha": e["alpha"],
                    "start_date": e["start_date"],
                    "end_date": e["end_date"],
                    "is_synthetic": True,
                }
            )
    write_csv(
        CSV_DIR / "experiments.csv",
        exp_flat,
        [
            "experiment_id", "name", "category", "hypothesis", "primary_metric",
            "guardrail_metric", "decision_rule", "status", "variant", "variant_label",
            "audience", "exposure", "conversion", "guardrail_value", "min_sample_size",
            "alpha", "start_date", "end_date", "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "experiment_backlog.csv",
        data["experiment_backlog"],
        [
            "backlog_id", "title", "channel", "hypothesis", "expected_impact",
            "confidence", "effort", "status", "start_date", "end_date",
            "result", "learning", "next_action", "is_synthetic",
        ],
    )
    write_csv(
        CSV_DIR / "seo_content.csv",
        data["seo_content"],
        [
            "seo_id", "keyword", "search_intent", "landing_page", "content_type",
            "organic_traffic", "search_impressions", "clicks", "avg_position",
            "leads_generated", "mqls_generated", "data_source", "import_date",
            "is_synthetic",
        ],
    )

    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    with JSON_OUT.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    unique_lead_ids = len({l["lead_id"] for l in data["leads_raw"]})
    won_opps = [o for o in data["opportunities"] if o["status"] == "Won"]
    total_spend = sum(c["actual_expenditure"] for c in data["campaigns"])
    total_rev = sum(o["opportunity_value"] for o in won_opps)
    print(f"Generated synthetic dataset successfully:")
    print(f"  Campaigns:      {len(data['campaigns'])}")
    print(f"  Leads (raw):    {len(data['leads_raw'])} ({unique_lead_ids} unique)")
    print(f"  Touchpoints:    {len(data['touchpoints'])}")
    print(f"  Opportunities:  {len(data['opportunities'])} ({len(won_opps)} won)")
    print(f"  Traffic rows:   {len(data['traffic_metrics'])}")
    print(f"  Total Spend:    ${total_spend:,.2f}")
    print(f"  Won Revenue:    ${total_rev:,.2f}")


if __name__ == "__main__":
    main()
