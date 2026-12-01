import { NextRequest, NextResponse } from "next/server";
import { getDefaultFilters, getFilterOptions, runFullAnalytics } from "@/lib/analytics/engine";
import { getActiveDataset } from "@/lib/store";
import type { AttributionModel, CacMode, CohortDimension, FilterState } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { dataset, source } = await getActiveDataset();
  const defaults = getDefaultFilters(dataset);
  const sp = request.nextUrl.searchParams;

  const lookbackParam = sp.get("lookbackDays");
  const lookbackDays =
    lookbackParam === "all" || lookbackParam === ""
      ? null
      : lookbackParam !== null
      ? Number(lookbackParam)
      : defaults.lookbackDays;

  const filters: FilterState = {
    startDate: sp.get("startDate") || defaults.startDate,
    endDate: sp.get("endDate") || defaults.endDate,
    industry: sp.get("industry") || defaults.industry,
    geography: sp.get("geography") || defaults.geography,
    campaignId: sp.get("campaignId") || defaults.campaignId,
    channel: sp.get("channel") || defaults.channel,
    leadSource: sp.get("leadSource") || defaults.leadSource,
    attributionModel: (sp.get("attributionModel") as AttributionModel) || defaults.attributionModel,
    lookbackDays: Number.isNaN(lookbackDays) ? defaults.lookbackDays : lookbackDays,
    cacMode: (sp.get("cacMode") as CacMode) || defaults.cacMode,
    grossMargin: sp.get("grossMargin") ? Number(sp.get("grossMargin")) : defaults.grossMargin,
    salesOverheadRatio: sp.get("salesOverheadRatio")
      ? Number(sp.get("salesOverheadRatio"))
      : defaults.salesOverheadRatio,
  };

  const cohortDimension = (sp.get("cohortDimension") as CohortDimension) || "acquisition_month";
  const analytics = runFullAnalytics(dataset, filters, cohortDimension);
  const filterOptions = getFilterOptions(dataset);

  return NextResponse.json({
    source,
    metadata: dataset.metadata,
    filters,
    filterOptions,
    analytics,
  });
}
