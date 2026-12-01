export type ChannelName =
  | "LinkedIn"
  | "Email"
  | "Search"
  | "SEO"
  | "Webinars"
  | "Events"
  | "Organic content";

export const ALL_CHANNELS: ChannelName[] = [
  "LinkedIn",
  "Email",
  "Search",
  "SEO",
  "Webinars",
  "Events",
  "Organic content",
];

export type AttributionModel =
  | "first_touch"
  | "last_touch"
  | "linear"
  | "position_based";

export type CacMode = "marketing_only" | "fully_loaded";

export type CohortDimension =
  | "acquisition_month"
  | "campaign"
  | "channel"
  | "industry"
  | "geography";

export type ExperimentCategory =
  | "Landing page headlines"
  | "Calls to action"
  | "Email subject lines"
  | "Messaging"
  | "Forms"
  | "Campaign creatives";

export type ExperimentStatus =
  | "Planned"
  | "Running"
  | "Completed"
  | "Inconclusive"
  | "Winner"
  | "Stopped";

export interface Campaign {
  campaign_id: string;
  campaign_name: string;
  channel: ChannelName;
  start_date: string;
  end_date: string;
  budget: number;
  actual_expenditure: number;
  objective: string;
  is_paid: boolean;
  is_synthetic?: boolean;
}

export interface LeadRecord {
  lead_id: string;
  company_id: string;
  company_name?: string;
  industry: string;
  geography: string;
  creation_date: string;
  acquisition_source: string;
  channel: ChannelName;
  campaign_id: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term?: string;
  utm_content?: string;
  mql_date: string | null;
  sql_date: string | null;
  opportunity_date: string | null;
  customer_conversion_date: string | null;
  is_synthetic?: boolean;
}

export interface Touchpoint {
  touchpoint_id: string;
  lead_id: string;
  timestamp: string;
  channel: ChannelName;
  campaign_id: string;
  interaction_type: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  is_synthetic?: boolean;
}

export interface Opportunity {
  opportunity_id: string;
  lead_id: string;
  stage: string;
  opportunity_value: number;
  expected_close_date: string | null;
  actual_close_date: string | null;
  status: "Open" | "Won" | "Lost";
  is_synthetic?: boolean;
}

export interface TrafficMetric {
  traffic_id: string;
  date: string;
  channel: ChannelName;
  campaign_id: string;
  geography: string;
  industry: string;
  visitors: number;
  sessions: number;
  spend_daily: number;
  is_synthetic?: boolean;
}

export interface ExperimentVariant {
  variant: "Control" | "Treatment";
  variant_label: string;
  exposure: number;
  conversion: number;
  guardrail_value: number;
}

export interface Experiment {
  experiment_id: string;
  name: string;
  category: ExperimentCategory;
  hypothesis: string;
  primary_metric: string;
  guardrail_metric: string;
  guardrail_direction: "higher_is_better" | "lower_is_better";
  guardrail_threshold: number;
  audience: string;
  decision_rule: string;
  min_sample_size: number;
  alpha: number;
  status: ExperimentStatus;
  start_date: string;
  end_date: string | null;
  control: ExperimentVariant;
  treatment: ExperimentVariant;
  is_synthetic?: boolean;
}

export interface BacklogItem {
  backlog_id: string;
  title: string;
  channel: string;
  hypothesis: string;
  expected_impact: number;
  confidence: number;
  effort: number;
  status: string;
  start_date: string | null;
  end_date: string | null;
  result: string | null;
  learning: string | null;
  next_action: string | null;
  is_synthetic?: boolean;
}

export interface SeoContentRecord {
  seo_id: string;
  keyword: string;
  search_intent: "Informational" | "Commercial" | "Transactional" | "Navigational";
  landing_page: string;
  content_type: string;
  organic_traffic: number;
  search_impressions: number;
  clicks: number;
  avg_position: number;
  leads_generated: number;
  mqls_generated: number;
  data_source: string;
  import_date: string;
  is_synthetic?: boolean;
}

export interface DatasetMetadata {
  dataset_name: string;
  is_synthetic: boolean;
  seed: number;
  date_range: { start: string; end: string };
  generated_at: string;
  note: string;
}

export interface MarketingDataset {
  metadata: DatasetMetadata;
  campaigns: Campaign[];
  leads_raw: LeadRecord[];
  touchpoints: Touchpoint[];
  opportunities: Opportunity[];
  traffic_metrics: TrafficMetric[];
  experiments: Experiment[];
  experiment_backlog: BacklogItem[];
  seo_content: SeoContentRecord[];
}

export interface FilterState {
  startDate: string;
  endDate: string;
  industry: string; // "All" or value
  geography: string;
  campaignId: string;
  channel: string;
  leadSource: string;
  attributionModel: AttributionModel;
  lookbackDays: number | null; // null = All Time
  cacMode: CacMode;
  grossMargin: number; // default 0.80
  salesOverheadRatio: number; // default 0.35
}

export interface MetricExplainability {
  id: string;
  name: string;
  category: string;
  definition: string;
  formula: string;
  dataSource: string;
  reportingWindow: string;
  interpretation: string;
  limitations: string;
}
