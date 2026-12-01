import { NextRequest, NextResponse } from "next/server";
import {
  validateImportedCampaigns,
  validateImportedLeads,
  validateImportedOpportunities,
} from "@/lib/analytics/data-quality";
import { getActiveDataset, mutateActiveDataset } from "@/lib/store";
import type { SeoContentRecord } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      entity: "leads" | "campaigns" | "opportunities" | "seo_content";
      rows: Record<string, string>[];
      autoDeduplicate?: boolean;
    };

    if (!body.entity || !Array.isArray(body.rows)) {
      return NextResponse.json({ error: "Missing entity or rows array." }, { status: 400 });
    }

    const { dataset } = await getActiveDataset();
    const autoDedup = body.autoDeduplicate ?? true;

    if (body.entity === "leads") {
      const existingIds = new Set(dataset.leads_raw.map((l) => l.lead_id));
      const res = validateImportedLeads(body.rows, existingIds, autoDedup);
      mutateActiveDataset((ds) => ({
        ...ds,
        leads_raw: [...ds.leads_raw, ...res.validRows],
      }));
      return NextResponse.json({
        entity: "leads",
        imported: res.validRows.length,
        duplicatesSkipped: autoDedup ? res.duplicateRows : 0,
        duplicatesDetected: res.duplicateRows,
        errors: res.errors,
      });
    }

    if (body.entity === "campaigns") {
      const existingIds = new Set(dataset.campaigns.map((c) => c.campaign_id));
      const res = validateImportedCampaigns(body.rows, existingIds);
      mutateActiveDataset((ds) => ({
        ...ds,
        campaigns: [...ds.campaigns, ...res.validRows],
      }));
      return NextResponse.json({
        entity: "campaigns",
        imported: res.validRows.length,
        duplicatesSkipped: res.duplicateRows,
        errors: res.errors,
      });
    }

    if (body.entity === "opportunities") {
      const existingIds = new Set(dataset.opportunities.map((o) => o.opportunity_id));
      const res = validateImportedOpportunities(body.rows, existingIds);
      mutateActiveDataset((ds) => ({
        ...ds,
        opportunities: [...ds.opportunities, ...res.validRows],
      }));
      return NextResponse.json({
        entity: "opportunities",
        imported: res.validRows.length,
        duplicatesSkipped: res.duplicateRows,
        errors: res.errors,
      });
    }

    if (body.entity === "seo_content") {
      const newRecords: SeoContentRecord[] = [];
      const errors: Array<{ row: number; message: string }> = [];
      body.rows.forEach((raw, idx) => {
        const keyword = (raw.keyword || "").trim();
        const landingPage = (raw.landing_page || "").trim();
        if (!keyword || !landingPage) {
          errors.push({ row: idx + 2, message: "Missing keyword or landing_page." });
          return;
        }
        newRecords.push({
          seo_id: raw.seo_id?.trim() || `SEO-IMP-${Date.now()}-${idx}`,
          keyword,
          search_intent: (["Informational", "Commercial", "Transactional", "Navigational"].includes(
            raw.search_intent
          )
            ? raw.search_intent
            : "Commercial") as SeoContentRecord["search_intent"],
          landing_page: landingPage,
          content_type: raw.content_type?.trim() || "Landing Page",
          organic_traffic: Math.max(0, Number(raw.organic_traffic || 0) || 0),
          search_impressions: Math.max(0, Number(raw.search_impressions || 0) || 0),
          clicks: Math.max(0, Number(raw.clicks || 0) || 0),
          avg_position: Math.max(1, Number(raw.avg_position || 10) || 10),
          leads_generated: Math.max(0, Number(raw.leads_generated || 0) || 0),
          mqls_generated: Math.max(0, Number(raw.mqls_generated || 0) || 0),
          data_source: raw.data_source?.trim() || "User CSV Import",
          import_date: new Date().toISOString().slice(0, 10),
          is_synthetic: false,
        });
      });

      mutateActiveDataset((ds) => ({
        ...ds,
        seo_content: [...ds.seo_content, ...newRecords],
      }));
      return NextResponse.json({
        entity: "seo_content",
        imported: newRecords.length,
        duplicatesSkipped: 0,
        errors,
      });
    }

    return NextResponse.json({ error: "Unsupported entity type" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to parse import request" }, { status: 400 });
  }
}
