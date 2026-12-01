-- ============================================================================
-- GrowthMetrics – Production Analytical SQL Views
-- ============================================================================
-- All views enforce:
--   1. Deduplication on unique lead_id (earliest valid record kept)
--   2. Safe zero-denominator handling via NULLIF(..., 0)
--   3. Strict separation of Gross-Profit ROI vs Revenue-Based ROI
--   4. Multi-touch attribution weights summing strictly to 1.0 (100%) per lead
-- ============================================================================

-- ----------------------------------------------------------------------------
-- VIEW 1: Deduplicated Clean Leads
-- Keeps a single canonical row per unique lead_id to prevent double-counting.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_clean_leads AS
SELECT DISTINCT ON (lead_id)
    lead_id,
    company_id,
    company_name,
    industry,
    geography,
    creation_date,
    DATE_TRUNC('month', creation_date)::DATE AS acquisition_month,
    DATE_TRUNC('week', creation_date)::DATE  AS acquisition_week,
    acquisition_source,
    channel,
    campaign_id,
    utm_source,
    utm_medium,
    utm_campaign,
    CASE WHEN mql_date >= creation_date THEN mql_date ELSE NULL END AS mql_date,
    CASE WHEN sql_date >= COALESCE(mql_date, creation_date) THEN sql_date ELSE NULL END AS sql_date,
    CASE WHEN opportunity_date >= COALESCE(sql_date, creation_date) THEN opportunity_date ELSE NULL END AS opportunity_date,
    CASE WHEN customer_conversion_date >= COALESCE(opportunity_date, creation_date) THEN customer_conversion_date ELSE NULL END AS customer_conversion_date
FROM public.leads_raw
ORDER BY lead_id, creation_date ASC, ingested_at ASC;

-- ----------------------------------------------------------------------------
-- VIEW 2: B2B Acquisition Funnel by Channel
-- Numerator/Denominator are cohort-aligned on unique lead_ids.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_channel_funnel AS
WITH visitor_agg AS (
    SELECT
        channel,
        SUM(visitors) AS visitors
    FROM public.traffic_metrics
    GROUP BY channel
),
lead_agg AS (
    SELECT
        l.channel,
        COUNT(DISTINCT l.lead_id) AS leads,
        COUNT(DISTINCT l.lead_id) FILTER (WHERE l.mql_date IS NOT NULL) AS mqls,
        COUNT(DISTINCT l.lead_id) FILTER (WHERE l.sql_date IS NOT NULL) AS sqls,
        COUNT(DISTINCT l.lead_id) FILTER (WHERE l.opportunity_date IS NOT NULL) AS opp_leads,
        COUNT(DISTINCT l.lead_id) FILTER (WHERE l.customer_conversion_date IS NOT NULL) AS customers
    FROM public.v_clean_leads l
    GROUP BY l.channel
),
opp_agg AS (
    SELECT
        l.channel,
        COUNT(DISTINCT o.opportunity_id) AS opportunities,
        COUNT(DISTINCT o.opportunity_id) FILTER (WHERE o.status = 'Won') AS won_opportunities,
        COUNT(DISTINCT o.opportunity_id) FILTER (WHERE o.status IN ('Won', 'Lost')) AS closed_opportunities,
        COALESCE(SUM(o.opportunity_value), 0) AS pipeline_value,
        COALESCE(SUM(o.opportunity_value) FILTER (WHERE o.status = 'Won'), 0) AS won_revenue
    FROM public.opportunities o
    INNER JOIN public.v_clean_leads l ON l.lead_id = o.lead_id
    GROUP BY l.channel
),
spend_agg AS (
    SELECT
        channel,
        COALESCE(SUM(budget), 0) AS total_budget,
        COALESCE(SUM(actual_expenditure), 0) AS total_spend
    FROM public.campaigns
    GROUP BY channel
)
SELECT
    s.channel,
    s.total_budget,
    s.total_spend,
    COALESCE(v.visitors, 0) AS visitors,
    COALESCE(la.leads, 0) AS leads,
    COALESCE(la.mqls, 0) AS mqls,
    COALESCE(la.sqls, 0) AS sqls,
    COALESCE(oa.opportunities, 0) AS opportunities,
    COALESCE(oa.won_opportunities, 0) AS won_opportunities,
    COALESCE(oa.closed_opportunities, 0) AS closed_opportunities,
    COALESCE(la.customers, 0) AS customers,
    COALESCE(oa.pipeline_value, 0) AS pipeline_value,
    COALESCE(oa.won_revenue, 0) AS won_revenue,
    -- Conversion Rates (%)
    ROUND(100.0 * COALESCE(la.leads, 0) / NULLIF(COALESCE(v.visitors, 0), 0), 2) AS visitor_to_lead_pct,
    ROUND(100.0 * COALESCE(la.mqls, 0) / NULLIF(COALESCE(la.leads, 0), 0), 2) AS lead_to_mql_pct,
    ROUND(100.0 * COALESCE(la.sqls, 0) / NULLIF(COALESCE(la.mqls, 0), 0), 2) AS mql_to_sql_pct,
    ROUND(100.0 * COALESCE(oa.opportunities, 0) / NULLIF(COALESCE(la.sqls, 0), 0), 2) AS sql_to_opp_pct,
    ROUND(100.0 * COALESCE(oa.won_opportunities, 0) / NULLIF(COALESCE(oa.closed_opportunities, 0), 0), 2) AS opp_win_rate_pct,
    ROUND(100.0 * COALESCE(la.customers, 0) / NULLIF(COALESCE(la.leads, 0), 0), 2) AS customer_conversion_pct,
    -- Acquisition Economics (Zero-denominator safe)
    ROUND(s.total_spend / NULLIF(COALESCE(la.leads, 0), 0), 2) AS cpl,
    ROUND(s.total_spend / NULLIF(COALESCE(la.mqls, 0), 0), 2) AS cost_per_mql,
    ROUND(s.total_spend / NULLIF(COALESCE(la.sqls, 0), 0), 2) AS cost_per_sql,
    ROUND(s.total_spend / NULLIF(COALESCE(la.customers, 0), 0), 2) AS marketing_cac,
    -- Separate Gross-Profit ROI (80% SaaS Gross Margin) vs Revenue ROI
    ROUND(100.0 * ((COALESCE(oa.won_revenue, 0) * 0.80) - s.total_spend) / NULLIF(s.total_spend, 0), 2) AS gross_profit_roi_pct,
    ROUND(100.0 * (COALESCE(oa.won_revenue, 0) - s.total_spend) / NULLIF(s.total_spend, 0), 2) AS revenue_roi_pct
FROM spend_agg s
LEFT JOIN visitor_agg v ON v.channel = s.channel
LEFT JOIN lead_agg la ON la.channel = s.channel
LEFT JOIN opp_agg oa ON oa.channel = s.channel;

-- ----------------------------------------------------------------------------
-- VIEW 3: Multi-Touch Attribution Weights per Touchpoint (All 4 Models)
-- Guarantees SUM(weight) = 1.0 per lead for each attribution model.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_attribution_weights AS
WITH ordered_touches AS (
    SELECT
        t.touchpoint_id,
        t.lead_id,
        t.campaign_id,
        t.channel,
        t.timestamp,
        ROW_NUMBER() OVER (PARTITION BY t.lead_id ORDER BY t.timestamp ASC, t.touchpoint_id ASC) AS touch_rank,
        COUNT(*) OVER (PARTITION BY t.lead_id) AS total_touches
    FROM public.touchpoints t
    INNER JOIN public.v_clean_leads l ON l.lead_id = t.lead_id
)
SELECT
    touchpoint_id,
    lead_id,
    campaign_id,
    channel,
    timestamp,
    touch_rank,
    total_touches,
    -- 1. First-Touch
    CASE WHEN touch_rank = 1 THEN 1.0 ELSE 0.0 END AS weight_first_touch,
    -- 2. Last-Touch
    CASE WHEN touch_rank = total_touches THEN 1.0 ELSE 0.0 END AS weight_last_touch,
    -- 3. Linear
    1.0 / total_touches::NUMERIC AS weight_linear,
    -- 4. Position-Based (40% / 20% / 40%; edge cases: N=1 => 1.0, N=2 => 0.5/0.5)
    CASE
        WHEN total_touches = 1 THEN 1.0
        WHEN total_touches = 2 THEN 0.5
        WHEN touch_rank = 1 OR touch_rank = total_touches THEN 0.4
        ELSE 0.2 / (total_touches - 2)::NUMERIC
    END AS weight_position_based
FROM ordered_touches;

-- ----------------------------------------------------------------------------
-- VIEW 4: Campaign Multi-Touch Attribution Rollup
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_campaign_attribution AS
WITH lead_outcomes AS (
    SELECT
        l.lead_id,
        1 AS is_lead,
        CASE WHEN l.mql_date IS NOT NULL THEN 1 ELSE 0 END AS is_mql,
        CASE WHEN l.sql_date IS NOT NULL THEN 1 ELSE 0 END AS is_sql,
        CASE WHEN l.opportunity_date IS NOT NULL THEN 1 ELSE 0 END AS is_opp,
        COALESCE(SUM(o.opportunity_value), 0) AS pipeline_value,
        COALESCE(SUM(o.opportunity_value) FILTER (WHERE o.status = 'Won'), 0) AS won_revenue
    FROM public.v_clean_leads l
    LEFT JOIN public.opportunities o ON o.lead_id = l.lead_id
    GROUP BY l.lead_id, l.mql_date, l.sql_date, l.opportunity_date
)
SELECT
    c.campaign_id,
    c.campaign_name,
    c.channel,
    c.actual_expenditure,
    -- First-touch
    ROUND(SUM(w.weight_first_touch * lo.is_lead), 2) AS ft_leads,
    ROUND(SUM(w.weight_first_touch * lo.is_mql), 2) AS ft_mqls,
    ROUND(SUM(w.weight_first_touch * lo.is_sql), 2) AS ft_sqls,
    ROUND(SUM(w.weight_first_touch * lo.is_opp), 2) AS ft_opportunities,
    ROUND(SUM(w.weight_first_touch * lo.pipeline_value), 2) AS ft_pipeline,
    ROUND(SUM(w.weight_first_touch * lo.won_revenue), 2) AS ft_revenue,
    -- Last-touch
    ROUND(SUM(w.weight_last_touch * lo.won_revenue), 2) AS lt_revenue,
    -- Linear
    ROUND(SUM(w.weight_linear * lo.won_revenue), 2) AS linear_revenue,
    -- Position-based
    ROUND(SUM(w.weight_position_based * lo.won_revenue), 2) AS position_based_revenue
FROM public.v_attribution_weights w
INNER JOIN lead_outcomes lo ON lo.lead_id = w.lead_id
INNER JOIN public.campaigns c ON c.campaign_id = w.campaign_id
GROUP BY c.campaign_id, c.campaign_name, c.channel, c.actual_expenditure;

-- ----------------------------------------------------------------------------
-- VIEW 5: Acquisition Cohort Progression (Monthly)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_cohort_monthly AS
SELECT
    l.acquisition_month,
    COUNT(DISTINCT l.lead_id) AS cohort_size,
    COUNT(DISTINCT l.lead_id) FILTER (WHERE l.mql_date IS NOT NULL) AS mqls,
    COUNT(DISTINCT l.lead_id) FILTER (WHERE l.sql_date IS NOT NULL) AS sqls,
    COUNT(DISTINCT l.lead_id) FILTER (WHERE l.opportunity_date IS NOT NULL) AS opportunities,
    COUNT(DISTINCT l.lead_id) FILTER (WHERE l.customer_conversion_date IS NOT NULL) AS customers,
    ROUND(100.0 * COUNT(DISTINCT l.lead_id) FILTER (WHERE l.mql_date IS NOT NULL) / NULLIF(COUNT(DISTINCT l.lead_id), 0), 2) AS mql_rate_pct,
    ROUND(100.0 * COUNT(DISTINCT l.lead_id) FILTER (WHERE l.sql_date IS NOT NULL) / NULLIF(COUNT(DISTINCT l.lead_id), 0), 2) AS sql_rate_pct,
    ROUND(100.0 * COUNT(DISTINCT l.lead_id) FILTER (WHERE l.customer_conversion_date IS NOT NULL) / NULLIF(COUNT(DISTINCT l.lead_id), 0), 2) AS customer_rate_pct,
    ROUND(AVG(EXTRACT(EPOCH FROM (l.customer_conversion_date - l.creation_date)) / 86400.0) FILTER (WHERE l.customer_conversion_date IS NOT NULL), 1) AS avg_days_to_customer,
    COALESCE(SUM(o.opportunity_value), 0) AS cohort_pipeline_value
FROM public.v_clean_leads l
LEFT JOIN public.opportunities o ON o.lead_id = l.lead_id
GROUP BY l.acquisition_month
ORDER BY l.acquisition_month ASC;

-- ----------------------------------------------------------------------------
-- VIEW 6: Automated Data Quality Audit Findings
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_data_quality_issues AS
-- 1. Duplicate Lead IDs
SELECT
    'DUPLICATE_LEAD' AS rule_code,
    'Critical' AS severity,
    'leads_raw' AS table_name,
    lead_id AS record_id,
    'Duplicate lead_id detected (' || COUNT(*) || ' rows in raw ingestion)' AS description
FROM public.leads_raw
GROUP BY lead_id
HAVING COUNT(*) > 1

UNION ALL

-- 2. Missing UTM Parameters
SELECT
    'MISSING_UTM' AS rule_code,
    'Warning' AS severity,
    'leads_raw' AS table_name,
    lead_id AS record_id,
    'Missing utm_source, utm_medium, or utm_campaign on acquired lead' AS description
FROM public.leads_raw
WHERE COALESCE(TRIM(utm_source), '') = ''
   OR COALESCE(TRIM(utm_medium), '') = ''
   OR COALESCE(TRIM(utm_campaign), '') = ''

UNION ALL

-- 3. Invalid Funnel Timestamps
SELECT
    'INVALID_TIMESTAMP' AS rule_code,
    'Critical' AS severity,
    'leads_raw' AS table_name,
    lead_id AS record_id,
    'Chronologically impossible stage timestamp sequence detected' AS description
FROM public.leads_raw
WHERE (mql_date IS NOT NULL AND mql_date < creation_date)
   OR (sql_date IS NOT NULL AND mql_date IS NOT NULL AND sql_date < mql_date)
   OR (opportunity_date IS NOT NULL AND sql_date IS NOT NULL AND opportunity_date < sql_date)
   OR (customer_conversion_date IS NOT NULL AND opportunity_date IS NOT NULL AND customer_conversion_date < opportunity_date)

UNION ALL

-- 4. Missing Conversion Events (Stage Skips)
SELECT
    'MISSING_CONVERSION_EVENT' AS rule_code,
    'Warning' AS severity,
    'leads_raw' AS table_name,
    lead_id AS record_id,
    'Downstream funnel stage recorded without prerequisite stage timestamp' AS description
FROM public.leads_raw
WHERE (sql_date IS NOT NULL AND mql_date IS NULL)
   OR (opportunity_date IS NOT NULL AND sql_date IS NULL)
   OR (customer_conversion_date IS NOT NULL AND opportunity_date IS NULL)

UNION ALL

-- 5. Missing Campaign Costs on Paid Campaigns
SELECT
    'MISSING_CAMPAIGN_COST' AS rule_code,
    'Critical' AS severity,
    'campaigns' AS table_name,
    campaign_id AS record_id,
    'Paid campaign has zero or missing actual expenditure' AS description
FROM public.campaigns
WHERE is_paid = TRUE AND (actual_expenditure IS NULL OR actual_expenditure <= 0)

UNION ALL

-- 6. Incomplete Opportunity Records
SELECT
    'INCOMPLETE_OPPORTUNITY' AS rule_code,
    'Warning' AS severity,
    'opportunities' AS table_name,
    opportunity_id AS record_id,
    'Opportunity missing value, expected_close_date, or actual_close_date for closed status' AS description
FROM public.opportunities
WHERE opportunity_value IS NULL
   OR opportunity_value <= 0
   OR expected_close_date IS NULL
   OR (status IN ('Won', 'Lost') AND actual_close_date IS NULL);
