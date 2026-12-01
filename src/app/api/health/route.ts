import { NextResponse } from "next/server";
import { getActiveDataset } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { deduplicateLeads } from "@/lib/analytics/utils";

export async function GET() {
  const { dataset, source } = await getActiveDataset();
  const { cleanLeads, duplicateCount } = deduplicateLeads(dataset.leads_raw);

  return NextResponse.json({
    status: "ok",
    application: "GrowthMetrics – Marketing Attribution, Experimentation & Revenue Intelligence Platform",
    dataSource: source,
    supabaseConfigured: isSupabaseConfigured,
    isSynthetic: dataset.metadata.is_synthetic,
    counts: {
      campaigns: dataset.campaigns.length,
      leadsRaw: dataset.leads_raw.length,
      uniqueLeads: cleanLeads.length,
      duplicatesDetected: duplicateCount,
      touchpoints: dataset.touchpoints.length,
      opportunities: dataset.opportunities.length,
      experiments: dataset.experiments.length,
      backlogItems: dataset.experiment_backlog.length,
      seoRecords: dataset.seo_content.length,
    },
    dateRange: dataset.metadata.date_range,
  });
}
