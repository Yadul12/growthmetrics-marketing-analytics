import type {
  Campaign,
  LeadRecord,
  MarketingDataset,
  Opportunity,
} from "@/lib/types";
import { parseDateMs } from "./utils";

export type QualityRuleCode =
  | "MISSING_UTM"
  | "DUPLICATE_LEAD"
  | "INCONSISTENT_CAMPAIGN_NAME"
  | "INVALID_TIMESTAMP"
  | "MISSING_CONVERSION_EVENT"
  | "MISSING_CAMPAIGN_COST"
  | "INCOMPLETE_OPPORTUNITY";

export interface DataQualityIssue {
  issueId: string;
  ruleCode: QualityRuleCode;
  ruleLabel: string;
  severity: "Critical" | "Warning" | "Info";
  tableName: "leads_raw" | "campaigns" | "opportunities" | "touchpoints";
  recordId: string;
  field: string;
  details: string;
  remediation: string;
}

export interface DataQualityRuleSummary {
  ruleCode: QualityRuleCode;
  ruleLabel: string;
  severity: "Critical" | "Warning" | "Info";
  count: number;
  status: "Pass" | "Warn" | "Fail";
}

export interface DataQualityReport {
  healthScore: number;
  totalRecordsAudited: number;
  totalIssues: number;
  criticalCount: number;
  warningCount: number;
  ruleSummaries: DataQualityRuleSummary[];
  issues: DataQualityIssue[];
}

export function runDataQualityAudit(dataset: MarketingDataset): DataQualityReport {
  const issues: DataQualityIssue[] = [];
  let seq = 1;
  const push = (
    ruleCode: QualityRuleCode,
    ruleLabel: string,
    severity: "Critical" | "Warning" | "Info",
    tableName: DataQualityIssue["tableName"],
    recordId: string,
    field: string,
    details: string,
    remediation: string
  ) => {
    issues.push({
      issueId: `DQ-${String(seq++).padStart(4, "0")}`,
      ruleCode,
      ruleLabel,
      severity,
      tableName,
      recordId,
      field,
      details,
      remediation,
    });
  };

  // Build valid campaign lookup
  const validCampaignIds = new Set(dataset.campaigns.map((c) => c.campaign_id));

  // 1. Duplicate Leads
  const leadCounts = new Map<string, number>();
  for (const l of dataset.leads_raw) {
    leadCounts.set(l.lead_id, (leadCounts.get(l.lead_id) ?? 0) + 1);
  }
  for (const [leadId, cnt] of leadCounts.entries()) {
    if (cnt > 1) {
      for (let i = 1; i < cnt; i++) {
        push(
          "DUPLICATE_LEAD",
          "Duplicate Leads",
          "Critical",
          "leads_raw",
          leadId,
          "lead_id",
          `Lead ${leadId} appears ${cnt} times in raw ingestion (duplicate #${i}).`,
          "Deduplicate on unique lead_id keeping earliest creation_date (enforced automatically by v_clean_leads)."
        );
      }
    }
  }

  // Track unique lead records for remaining row-level checks (also checking all raw rows)
  for (const l of dataset.leads_raw) {
    // 2. Missing UTM Parameters
    const missingUtms: string[] = [];
    if (!l.utm_source || l.utm_source.trim() === "") missingUtms.push("utm_source");
    if (!l.utm_medium || l.utm_medium.trim() === "") missingUtms.push("utm_medium");
    if (!l.utm_campaign || l.utm_campaign.trim() === "") missingUtms.push("utm_campaign");
    if (missingUtms.length > 0) {
      push(
        "MISSING_UTM",
        "Missing UTM Parameters",
        "Warning",
        "leads_raw",
        l.lead_id,
        missingUtms.join(", "),
        `Missing required tracking parameters: ${missingUtms.join(", ")}.`,
        "Enforce UTM builder templates across paid/email links and require non-null hidden form fields."
      );
    }

    // 3. Inconsistent Campaign Names
    const uc = l.utm_campaign ?? "";
    if (
      uc !== "" &&
      (uc !== uc.trim() || uc !== uc.toLowerCase() || uc.includes("-") || !validCampaignIds.has(l.campaign_id))
    ) {
      push(
        "INCONSISTENT_CAMPAIGN_NAME",
        "Inconsistent Campaign Names",
        "Warning",
        "leads_raw",
        l.lead_id,
        "utm_campaign",
        `Non-canonical campaign tag "${uc}" (whitespace, uppercase, or delimiter drift).`,
        "Normalize UTM campaign names to lowercase snake_case at ingestion."
      );
    }

    // 4. Invalid Timestamps
    const cMs = parseDateMs(l.creation_date);
    const mMs = parseDateMs(l.mql_date);
    const sMs = parseDateMs(l.sql_date);
    const oMs = parseDateMs(l.opportunity_date);
    const wMs = parseDateMs(l.customer_conversion_date);

    let invalidReason: string | null = null;
    if (cMs === null) {
      invalidReason = "Unparseable creation_date timestamp.";
    } else if (mMs !== null && mMs < cMs) {
      invalidReason = `mql_date (${l.mql_date?.slice(0, 10)}) precedes creation_date (${l.creation_date.slice(0, 10)}).`;
    } else if (sMs !== null && mMs !== null && sMs < mMs) {
      invalidReason = `sql_date (${l.sql_date?.slice(0, 10)}) precedes mql_date (${l.mql_date?.slice(0, 10)}).`;
    } else if (oMs !== null && sMs !== null && oMs < sMs) {
      invalidReason = `opportunity_date (${l.opportunity_date?.slice(0, 10)}) precedes sql_date (${l.sql_date?.slice(0, 10)}).`;
    } else if (wMs !== null && oMs !== null && wMs < oMs) {
      invalidReason = `customer_conversion_date precedes opportunity_date.`;
    }
    if (invalidReason) {
      push(
        "INVALID_TIMESTAMP",
        "Invalid Timestamps",
        "Critical",
        "leads_raw",
        l.lead_id,
        "stage_timestamps",
        invalidReason,
        "Audit CRM timezone & workflow trigger order; nullified in clean velocity calculations."
      );
    }

    // 5. Missing Conversion Events (Stage skips)
    if (
      (l.sql_date && !l.mql_date) ||
      (l.opportunity_date && !l.sql_date) ||
      (l.customer_conversion_date && !l.opportunity_date)
    ) {
      push(
        "MISSING_CONVERSION_EVENT",
        "Missing Conversion Events",
        "Warning",
        "leads_raw",
        l.lead_id,
        "funnel_progression",
        "Downstream funnel stage recorded without prerequisite stage timestamp (stage skip).",
        "Backfill prerequisite CRM lifecycle dates via workflow automation to prevent funnel rate distortion."
      );
    }
  }

  // 6. Missing Campaign Costs
  for (const c of dataset.campaigns) {
    if (c.is_paid && (!Number.isFinite(c.actual_expenditure) || c.actual_expenditure <= 0)) {
      push(
        "MISSING_CAMPAIGN_COST",
        "Missing Campaign Costs",
        "Critical",
        "campaigns",
        c.campaign_id,
        "actual_expenditure",
        `Paid campaign "${c.campaign_name}" has actual_expenditure = $${c.actual_expenditure ?? 0} against $${c.budget.toLocaleString()} budget.`,
        "Reconcile ad platform invoice or media spend feed before publishing channel CAC/ROI."
      );
    }
  }

  // 7. Incomplete Opportunity Records
  const validLeadSet = new Set(dataset.leads_raw.map((l) => l.lead_id));
  for (const o of dataset.opportunities) {
    const missing: string[] = [];
    if (!Number.isFinite(o.opportunity_value) || o.opportunity_value <= 0) {
      missing.push("opportunity_value");
    }
    if (!o.expected_close_date) {
      missing.push("expected_close_date");
    }
    if ((o.status === "Won" || o.status === "Lost") && !o.actual_close_date) {
      missing.push("actual_close_date");
    }
    if (!validLeadSet.has(o.lead_id)) {
      missing.push("orphan lead_id");
    }
    if (missing.length > 0) {
      push(
        "INCOMPLETE_OPPORTUNITY",
        "Incomplete Opportunity Records",
        "Warning",
        "opportunities",
        o.opportunity_id,
        missing.join(", "),
        `Opportunity ${o.opportunity_id} (${o.status}) missing: ${missing.join(", ")}.`,
        "Enforce CRM stage-exit validation rules for deal amount and close dates."
      );
    }
  }

  const ruleOrder: Array<{
    code: QualityRuleCode;
    label: string;
    severity: "Critical" | "Warning" | "Info";
  }> = [
    { code: "DUPLICATE_LEAD", label: "Duplicate Leads", severity: "Critical" },
    { code: "INVALID_TIMESTAMP", label: "Invalid Timestamps", severity: "Critical" },
    { code: "MISSING_CAMPAIGN_COST", label: "Missing Campaign Costs", severity: "Critical" },
    { code: "MISSING_UTM", label: "Missing UTM Parameters", severity: "Warning" },
    { code: "INCONSISTENT_CAMPAIGN_NAME", label: "Inconsistent Campaign Names", severity: "Warning" },
    { code: "MISSING_CONVERSION_EVENT", label: "Missing Conversion Events", severity: "Warning" },
    { code: "INCOMPLETE_OPPORTUNITY", label: "Incomplete Opportunity Records", severity: "Warning" },
  ];

  const ruleSummaries: DataQualityRuleSummary[] = ruleOrder.map((r) => {
    const count = issues.filter((i) => i.ruleCode === r.code).length;
    return {
      ruleCode: r.code,
      ruleLabel: r.label,
      severity: r.severity,
      count,
      status: count === 0 ? "Pass" : r.severity === "Critical" ? "Fail" : "Warn",
    };
  });

  const criticalCount = issues.filter((i) => i.severity === "Critical").length;
  const warningCount = issues.filter((i) => i.severity === "Warning").length;
  const totalRecordsAudited =
    dataset.leads_raw.length + dataset.campaigns.length + dataset.opportunities.length;

  // Health score: starts at 100, penalizes critical issues harder than warnings
  const penalty = Math.min(60, criticalCount * 1.1 + warningCount * 0.45);
  const healthScore = Math.max(0, Math.round((100 - penalty) * 10) / 10);

  return {
    healthScore,
    totalRecordsAudited,
    totalIssues: issues.length,
    criticalCount,
    warningCount,
    ruleSummaries,
    issues,
  };
}

export interface CsvImportValidationResult<T> {
  validRows: T[];
  duplicateRows: number;
  errors: Array<{ row: number; message: string }>;
}

export function validateImportedLeads(
  rows: Record<string, string>[],
  existingLeadIds: Set<string>,
  autoDeduplicate: boolean
): CsvImportValidationResult<LeadRecord> {
  const validRows: LeadRecord[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  const seenInUpload = new Set<string>();
  let duplicateRows = 0;

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const leadId = (raw.lead_id || "").trim();
    if (!leadId) {
      errors.push({ row: rowNum, message: "Missing required lead_id." });
      return;
    }
    const isDup = existingLeadIds.has(leadId) || seenInUpload.has(leadId);
    if (isDup) {
      duplicateRows += 1;
      if (autoDeduplicate) return;
    }
    seenInUpload.add(leadId);

    const creationDate = (raw.creation_date || "").trim();
    if (!creationDate || parseDateMs(creationDate) === null) {
      errors.push({ row: rowNum, message: `Invalid creation_date "${creationDate}" for ${leadId}.` });
      return;
    }

    validRows.push({
      lead_id: leadId,
      company_id: (raw.company_id || `COMP-IMP-${rowNum}`).trim(),
      company_name: (raw.company_name || "Imported Enterprise Account").trim(),
      industry: (raw.industry || "FMCG & CPG").trim(),
      geography: (raw.geography || "North America").trim(),
      creation_date: creationDate,
      acquisition_source: (raw.acquisition_source || "Paid Search").trim(),
      channel: ((raw.channel || "Search").trim() as LeadRecord["channel"]),
      campaign_id: (raw.campaign_id || "CMP-004").trim(),
      utm_source: (raw.utm_source || "").trim().toLowerCase(),
      utm_medium: (raw.utm_medium || "").trim().toLowerCase(),
      utm_campaign: (raw.utm_campaign || "").trim().toLowerCase(),
      utm_term: (raw.utm_term || "").trim(),
      utm_content: (raw.utm_content || "").trim(),
      mql_date: raw.mql_date?.trim() ? raw.mql_date.trim() : null,
      sql_date: raw.sql_date?.trim() ? raw.sql_date.trim() : null,
      opportunity_date: raw.opportunity_date?.trim() ? raw.opportunity_date.trim() : null,
      customer_conversion_date: raw.customer_conversion_date?.trim()
        ? raw.customer_conversion_date.trim()
        : null,
      is_synthetic: false,
    });
  });

  return { validRows, duplicateRows, errors };
}

export function validateImportedCampaigns(
  rows: Record<string, string>[],
  existingIds: Set<string>
): CsvImportValidationResult<Campaign> {
  const validRows: Campaign[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  let duplicateRows = 0;

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const cid = (raw.campaign_id || "").trim();
    if (!cid || !raw.campaign_name?.trim()) {
      errors.push({ row: rowNum, message: "Missing campaign_id or campaign_name." });
      return;
    }
    if (existingIds.has(cid)) {
      duplicateRows += 1;
      return;
    }
    const budget = Number(raw.budget ?? 0);
    const spend = Number(raw.actual_expenditure ?? 0);
    if (Number.isNaN(budget) || Number.isNaN(spend) || budget < 0 || spend < 0) {
      errors.push({ row: rowNum, message: `Negative or non-numeric cost for ${cid}.` });
      return;
    }
    validRows.push({
      campaign_id: cid,
      campaign_name: raw.campaign_name.trim(),
      channel: ((raw.channel || "LinkedIn").trim() as Campaign["channel"]),
      start_date: (raw.start_date || "2026-10-01").trim(),
      end_date: (raw.end_date || "2026-11-30").trim(),
      budget,
      actual_expenditure: spend,
      objective: (raw.objective || "Demand Generation").trim(),
      is_paid: String(raw.is_paid ?? "true").toLowerCase() !== "false",
      is_synthetic: false,
    });
  });

  return { validRows, duplicateRows, errors };
}

export function validateImportedOpportunities(
  rows: Record<string, string>[],
  existingIds: Set<string>
): CsvImportValidationResult<Opportunity> {
  const validRows: Opportunity[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  let duplicateRows = 0;

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const oid = (raw.opportunity_id || "").trim();
    const lid = (raw.lead_id || "").trim();
    if (!oid || !lid) {
      errors.push({ row: rowNum, message: "Missing opportunity_id or lead_id." });
      return;
    }
    if (existingIds.has(oid)) {
      duplicateRows += 1;
      return;
    }
    const val = Number(raw.opportunity_value ?? 0);
    const status = (raw.status || "Open").trim() as Opportunity["status"];
    if (!["Open", "Won", "Lost"].includes(status)) {
      errors.push({ row: rowNum, message: `Invalid status "${status}" for ${oid}.` });
      return;
    }
    validRows.push({
      opportunity_id: oid,
      lead_id: lid,
      stage: (raw.stage || "Discovery").trim(),
      opportunity_value: Number.isNaN(val) ? 0 : val,
      expected_close_date: raw.expected_close_date?.trim() || null,
      actual_close_date: raw.actual_close_date?.trim() || null,
      status,
      is_synthetic: false,
    });
  });

  return { validRows, duplicateRows, errors };
}
