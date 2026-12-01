# GrowthMetrics – Marketing Attribution, Experimentation & Revenue Intelligence Platform

An enterprise B2B SaaS quantitative marketing analytics, multi-touch attribution, unit economics, cohort progression, and A/B experimentation platform modeled around **Salescode.ai's** global enterprise Growth Marketing requirements.

> **Synthetic Demonstration Data Notice:** All demonstration records shipped in `data/synthetic/` and `src/data/synthetic-dataset.json` are deterministically generated synthetic records (`is_synthetic = true`). No real customer records, financial results, or live search engine rankings are represented.

## Live Links

- **Vercel Production App:** https://growthmetrics-marketing-analytics.vercel.app
- **GitHub Repository:** Pending `gh auth login` & push — run `gh repo create growthmetrics-marketing-analytics --public --source=. --remote=origin --push` after installing/authenticating GitHub CLI (`gh`).

---

## Key Capabilities (14 Enterprise Modules)

| # | Module | Route | Highlights |
|---|---|---|---|
| 1 | **Executive Performance Dashboard** | `/` | 12 KPI cards with explainability modals, 7 interactive Recharts visualizations, 6-dimension global filter bar updating every metric & chart in real time. |
| 2 | **Marketing Data Layer & CSV Ingestion** | `/data-layer` | Structured relational schema (`campaigns`, `leads_raw`, `touchpoints`, `opportunities`, `traffic_metrics`, `experiments`), live CSV upload with schema validation & deduplication, resettable demo state. |
| 3 | **Marketing Funnel Analytics** | `/funnel` | Full B2B funnel (`Visitors → Leads → MQLs → SQLs → Opportunities → Customers`), unique `lead_id` deduplication, explicit numerator/denominator/cohort definitions, and stage velocity medians. |
| 4 | **Customer Acquisition Economics** | `/economics` | CPL, Cost/MQL, Cost/SQL, configurable Marketing-Only vs Fully Loaded CAC, Gross-Profit Campaign ROI strictly separated from Revenue-Based ROI, budget variance, monthly CAC trends, and CAC payback analysis. |
| 5 | **Multi-Touch Attribution Engine** | `/attribution` | First-Touch, Last-Touch, Linear, and Position-Based (40/20/40) models, configurable lookback windows, strict 100% weight conservation check per lead, model sensitivity matrix, and explicit non-causal disclaimer. |
| 6 | **Channel Performance Analysis** | `/channels` | Compares LinkedIn, Email, Search, SEO, Webinars, Events, and Organic content using a multi-factor composite score (Gross-Profit ROI, CAC efficiency, conversion, pipeline yield) rather than raw lead volume. |
| 7 | **Cohort Analysis** | `/cohorts` | Groups leads by Acquisition Month, Campaign, Channel, Industry, or Geography; stage progression heatmaps, M0–M5 cumulative maturity heatmaps, time-to-conversion, and right-censoring indicators. |
| 8 | **A/B Testing & Experimentation Lab** | `/experiments` | Records Hypothesis, Primary & Guardrail metrics, Audience, Variants, Sample Size, and Decision Rule; two-proportion z-test, 95% CI, power calculator, automatic insufficient-sample & guardrail-breach alerts. |
| 9 | **Growth Experiment Tracker (ICE)** | `/backlog` | Prioritized experiment backlog (`ICE = (Impact × Confidence) / Effort`), inline score tuning, learning repository, CSV export, and executive summary generator. |
| 10 | **SEO & Content Performance** | `/seo` | Target keywords, search intent, organic traffic, impressions, CTR, content-to-MQL conversion, and external CSV import (GSC/Ahrefs/Semrush); strictly avoids fabricating live search rankings. |
| 11 | **Weekly Growth Report Generator** | `/reports` | 12-section executive growth briefing from live computed data, strictly separating factual **Observations** from **Recommended Next Actions**, with one-click **PDF** and **CSV** export. |
| 12 | **Data Quality & Validation** | `/data-quality` | Automated 7-rule audit (Missing UTMs, Duplicate Leads, Inconsistent Campaign Names, Invalid Timestamps, Missing Conversion Events, Missing Campaign Costs, Incomplete Opportunities) with downloadable CSV/JSON error reports. |
| 13 | **Synthetic B2B SaaS Dataset** | `data/synthetic/` | 774 unique leads (788 raw rows incl. 14 duplicates), 18 campaigns, 7 channels, 6 industries, 5 geographies, 8 months (Apr–Nov 2026), 1,861 multi-touch touchpoints, 118 opportunities, and 8 A/B experiments. |
| 14 | **Metric Explainability & Governance** | `/methodology` | Interactive `(i)` modals on every KPI card plus searchable governance glossary detailing Definition, Formula, Data Source, Reporting Window, Interpretation, and Limitations. |

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn-style UI primitives, Recharts, Lucide Icons, jsPDF + jspdf-autotable, PapaParse
- **Backend & Database:** Next.js API Routes (`/api/analytics`, `/api/data`, `/api/import`, `/api/experiments`, `/api/reports/weekly`, `/api/health`), Supabase PostgreSQL (`sql/schema.sql`, `sql/views.sql`) with Row Level Security (RLS) and graceful zero-config Synthetic Demo Mode fallback
- **Python Analytics & Verification:** Python 3, Pandas, NumPy (`analytics/generate_dataset.py`, `analytics/run_analysis.py`, `analytics/test_analytics.py`)
- **Testing:** Vitest (unit tests + Python-to-TypeScript cross-validation parity suite) & Python `unittest`
- **Deployment:** GitHub & Vercel

---

## Project Structure

```text
growthmetrics-marketing-analytics/
├── analytics/
│   ├── generate_dataset.py          # Deterministic synthetic B2B SaaS generator
│   ├── run_analysis.py              # Reproducible Pandas/NumPy verification script
│   ├── test_analytics.py            # Python unittest validation suite
│   ├── requirements.txt
│   └── outputs/
│       └── verification_report.json # Machine-readable parity baseline
├── data/synthetic/                  # Canonical CSV tables for SQL & Python
├── sql/
│   ├── schema.sql                   # Supabase PostgreSQL DDL + RLS policies
│   ├── views.sql                    # Analytical SQL views (v_clean_leads, attribution, cohorts, DQ)
│   └── seed_instructions.sql
├── src/
│   ├── app/                         # Next.js App Router pages & API routes
│   ├── components/                  # Design system, layout shell, filters, explainability modals
│   ├── data/synthetic-dataset.json  # Synchronized JSON snapshot of data/synthetic/*.csv
│   └── lib/
│       ├── analytics/               # Pure TypeScript analytical modules
│       ├── supabase/                # Supabase client & environment detection
│       ├── store.ts                 # Dual Supabase / resettable demo data store
│       └── __tests__/               # Vitest unit & cross-validation test suite
├── .env.example
└── .gitignore
```

---

## Local Development & Verification

### 1. Install Dependencies
```bash
npm install
```

### 2. Optional: Connect Supabase PostgreSQL & Auth
Copy `.env.example` to `.env.local` and supply your Supabase project credentials:
```bash
cp .env.example .env.local
```
Execute `sql/schema.sql` and `sql/views.sql` in the Supabase SQL Editor, then import the CSVs in `data/synthetic/` per `sql/seed_instructions.sql`. Without `.env.local`, the application runs cleanly out-of-the-box in Synthetic Demo Mode.

### 3. Run the Application
```bash
npm run dev
```

### 4. Run Automated Validation & Cross-Verification
```bash
# Regenerate & validate with Python (Pandas + NumPy)
npm run python:analyze
npm run python:test

# Run TypeScript unit tests (including Python vs TS parity check)
npm test

# Type check, lint, and production build
npm run typecheck
npm run lint
npm run build
```

---

## Quantitative & Analytical Guardrails

1. **Unique Lead Deduplication:** Repeated CRM syncs and multi-touch interactions are never counted as separate leads (`v_clean_leads` & `deduplicateLeads`).
2. **Strict ROI Separation:** Gross-Profit Campaign ROI (`(Attributed Gross Profit − Spend) / Spend × 100`) is strictly separated from Revenue-Based ROI (`(Attributed Revenue − Spend) / Spend × 100`).
3. **Zero-Denominator Safety:** All divisions safely return `null` / `N/A` rather than `NaN` or `Infinity`.
4. **100% Attribution Weight Conservation:** Every attributed lead's weights across First-Touch, Last-Touch, Linear, and Position-Based models sum strictly to `1.0` (`max deviation < 1e-9`).
5. **Non-Causal Attribution Disclosure:** Multi-touch attribution is clearly framed as observational credit allocation, not proof of causal incrementality.
6. **Experimentation Rigor:** Statistical significance is never declared without meeting pre-specified minimum sample sizes, normal-approximation assumptions, decision rules, and guardrail thresholds.
