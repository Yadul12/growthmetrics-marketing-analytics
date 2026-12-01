-- ============================================================================
-- GrowthMetrics – Marketing Attribution, Experimentation & Revenue Intelligence
-- Supabase PostgreSQL Relational Schema (DDL)
-- ============================================================================
-- Compatible with PostgreSQL 15+ / Supabase.
-- Includes primary keys, foreign keys, data integrity checks, performance
-- indexes, and Row Level Security (RLS) policies for Supabase Auth.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. CAMPAIGNS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campaigns (
    campaign_id        TEXT PRIMARY KEY,
    campaign_name      TEXT NOT NULL,
    channel            TEXT NOT NULL CHECK (
        channel IN ('LinkedIn', 'Email', 'Search', 'SEO', 'Webinars', 'Events', 'Organic content')
    ),
    start_date         DATE NOT NULL,
    end_date           DATE NOT NULL,
    budget             NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
    actual_expenditure NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (actual_expenditure >= 0),
    objective          TEXT NOT NULL,
    is_paid            BOOLEAN NOT NULL DEFAULT TRUE,
    is_synthetic       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_campaign_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_campaigns_channel ON public.campaigns (channel);
CREATE INDEX IF NOT EXISTS idx_campaigns_dates ON public.campaigns (start_date, end_date);

-- ----------------------------------------------------------------------------
-- 2. LEADS (Unique entity table + raw staging table for deduplication audits)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads_raw (
    ingest_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id                  TEXT NOT NULL,
    company_id               TEXT NOT NULL,
    company_name             TEXT,
    industry                 TEXT NOT NULL,
    geography                TEXT NOT NULL,
    creation_date            TIMESTAMPTZ NOT NULL,
    acquisition_source       TEXT NOT NULL,
    channel                  TEXT NOT NULL,
    campaign_id              TEXT REFERENCES public.campaigns(campaign_id) ON DELETE SET NULL,
    utm_source               TEXT,
    utm_medium               TEXT,
    utm_campaign             TEXT,
    utm_term                 TEXT,
    utm_content              TEXT,
    mql_date                 TIMESTAMPTZ,
    sql_date                 TIMESTAMPTZ,
    opportunity_date         TIMESTAMPTZ,
    customer_conversion_date TIMESTAMPTZ,
    is_synthetic             BOOLEAN NOT NULL DEFAULT TRUE,
    ingested_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_raw_lead_id ON public.leads_raw (lead_id);
CREATE INDEX IF NOT EXISTS idx_leads_raw_creation_date ON public.leads_raw (creation_date);
CREATE INDEX IF NOT EXISTS idx_leads_raw_channel ON public.leads_raw (channel);
CREATE INDEX IF NOT EXISTS idx_leads_raw_geo_ind ON public.leads_raw (geography, industry);

-- ----------------------------------------------------------------------------
-- 3. TOUCHPOINTS (Multi-touch interaction log per lead)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.touchpoints (
    touchpoint_id    TEXT PRIMARY KEY,
    lead_id          TEXT NOT NULL,
    timestamp        TIMESTAMPTZ NOT NULL,
    channel          TEXT NOT NULL,
    campaign_id      TEXT REFERENCES public.campaigns(campaign_id) ON DELETE SET NULL,
    interaction_type TEXT NOT NULL,
    utm_source       TEXT,
    utm_medium       TEXT,
    utm_campaign     TEXT,
    is_synthetic     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_touchpoints_lead_ts ON public.touchpoints (lead_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_touchpoints_campaign ON public.touchpoints (campaign_id);
CREATE INDEX IF NOT EXISTS idx_touchpoints_channel ON public.touchpoints (channel);

-- ----------------------------------------------------------------------------
-- 4. OPPORTUNITIES (CRM pipeline and closed revenue outcomes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.opportunities (
    opportunity_id      TEXT PRIMARY KEY,
    lead_id             TEXT NOT NULL,
    stage               TEXT NOT NULL,
    opportunity_value   NUMERIC(14, 2) CHECK (opportunity_value >= 0),
    expected_close_date DATE,
    actual_close_date   DATE,
    status              TEXT NOT NULL CHECK (status IN ('Open', 'Won', 'Lost')),
    is_synthetic        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_opportunities_lead ON public.opportunities (lead_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_status ON public.opportunities (status);

-- ----------------------------------------------------------------------------
-- 5. WEBSITE & CHANNEL TRAFFIC (Visitors denominator for funnel analytics)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.traffic_metrics (
    traffic_id    TEXT PRIMARY KEY,
    date          DATE NOT NULL,
    channel       TEXT NOT NULL,
    campaign_id   TEXT REFERENCES public.campaigns(campaign_id) ON DELETE SET NULL,
    geography     TEXT NOT NULL,
    industry      TEXT NOT NULL,
    visitors      INTEGER NOT NULL DEFAULT 0 CHECK (visitors >= 0),
    sessions      INTEGER NOT NULL DEFAULT 0 CHECK (sessions >= 0),
    spend_daily   NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (spend_daily >= 0),
    is_synthetic  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_traffic_date_channel ON public.traffic_metrics (date, channel);

-- ----------------------------------------------------------------------------
-- 6. EXPERIMENTS & VARIANTS (A/B Testing Lab)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experiments (
    experiment_id        TEXT PRIMARY KEY,
    name                 TEXT NOT NULL,
    category             TEXT NOT NULL CHECK (
        category IN (
            'Landing page headlines',
            'Calls to action',
            'Email subject lines',
            'Messaging',
            'Forms',
            'Campaign creatives'
        )
    ),
    hypothesis           TEXT NOT NULL,
    primary_metric       TEXT NOT NULL,
    guardrail_metric     TEXT NOT NULL,
    guardrail_threshold  NUMERIC(8, 4) NOT NULL DEFAULT 0.05,
    audience             TEXT NOT NULL,
    decision_rule        TEXT NOT NULL,
    min_sample_size      INTEGER NOT NULL DEFAULT 500,
    alpha                NUMERIC(6, 4) NOT NULL DEFAULT 0.05,
    status               TEXT NOT NULL CHECK (
        status IN ('Planned', 'Running', 'Completed', 'Inconclusive', 'Winner', 'Stopped')
    ),
    start_date           DATE NOT NULL,
    end_date             DATE,
    is_synthetic         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.experiment_variants (
    variant_row_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id    TEXT NOT NULL REFERENCES public.experiments(experiment_id) ON DELETE CASCADE,
    variant          TEXT NOT NULL CHECK (variant IN ('Control', 'Treatment')),
    variant_label    TEXT NOT NULL,
    exposure         INTEGER NOT NULL DEFAULT 0 CHECK (exposure >= 0),
    conversion       INTEGER NOT NULL DEFAULT 0 CHECK (conversion >= 0),
    guardrail_value  NUMERIC(10, 4),
    UNIQUE (experiment_id, variant)
);

-- ----------------------------------------------------------------------------
-- 7. GROWTH EXPERIMENT BACKLOG (ICE Prioritization Tracker)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experiment_backlog (
    backlog_id       TEXT PRIMARY KEY,
    title            TEXT NOT NULL,
    channel          TEXT NOT NULL,
    hypothesis       TEXT NOT NULL,
    expected_impact  INTEGER NOT NULL CHECK (expected_impact BETWEEN 1 AND 10),
    confidence       INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 10),
    effort           INTEGER NOT NULL CHECK (effort BETWEEN 1 AND 10),
    ice_score        NUMERIC(8, 2) GENERATED ALWAYS AS (
        ROUND((expected_impact::NUMERIC * confidence::NUMERIC) / NULLIF(effort::NUMERIC, 0), 2)
    ) STORED,
    status           TEXT NOT NULL DEFAULT 'Backlog',
    start_date       DATE,
    end_date         DATE,
    result           TEXT,
    learning         TEXT,
    next_action      TEXT,
    is_synthetic     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. SEO & CONTENT PERFORMANCE (External CSV Imports / Synthetic Demo)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seo_content_performance (
    seo_id             TEXT PRIMARY KEY,
    keyword            TEXT NOT NULL,
    search_intent      TEXT NOT NULL CHECK (
        search_intent IN ('Informational', 'Commercial', 'Transactional', 'Navigational')
    ),
    landing_page       TEXT NOT NULL,
    content_type       TEXT NOT NULL,
    organic_traffic    INTEGER NOT NULL DEFAULT 0 CHECK (organic_traffic >= 0),
    search_impressions INTEGER NOT NULL DEFAULT 0 CHECK (search_impressions >= 0),
    clicks             INTEGER NOT NULL DEFAULT 0 CHECK (clicks >= 0),
    avg_position       NUMERIC(6, 2),
    leads_generated    INTEGER NOT NULL DEFAULT 0 CHECK (leads_generated >= 0),
    mqls_generated     INTEGER NOT NULL DEFAULT 0 CHECK (mqls_generated >= 0),
    data_source        TEXT NOT NULL DEFAULT 'Synthetic Demo Import',
    import_date        DATE NOT NULL DEFAULT CURRENT_DATE,
    is_synthetic       BOOLEAN NOT NULL DEFAULT TRUE
);

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) FOR SUPABASE AUTH
-- ----------------------------------------------------------------------------
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.touchpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffic_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiment_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiment_backlog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_content_performance ENABLE ROW LEVEL SECURITY;

-- Authenticated workspace users can read and manage analytics tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'campaigns', 'leads_raw', 'touchpoints', 'opportunities',
        'traffic_metrics', 'experiments', 'experiment_variants',
        'experiment_backlog', 'seo_content_performance'
    ]
    LOOP
        EXECUTE format(
            'DROP POLICY IF EXISTS "authenticated_read_%1$s" ON public.%1$s;
             CREATE POLICY "authenticated_read_%1$s" ON public.%1$s
             FOR SELECT TO authenticated USING (true);',
            tbl
        );
        EXECUTE format(
            'DROP POLICY IF EXISTS "authenticated_write_%1$s" ON public.%1$s;
             CREATE POLICY "authenticated_write_%1$s" ON public.%1$s
             FOR ALL TO authenticated USING (true) WITH CHECK (true);',
            tbl
        );
    END LOOP;
END $$;
