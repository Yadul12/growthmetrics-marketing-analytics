import { NextRequest, NextResponse } from "next/server";
import { generateWeeklyReport, weeklyReportToCsv } from "@/lib/analytics/reports";
import { getActiveDataset } from "@/lib/store";

export async function GET(request: NextRequest) {
  const { dataset } = await getActiveDataset();
  const sp = request.nextUrl.searchParams;
  const periodStart = sp.get("startDate") || "2026-11-24";
  const periodEnd = sp.get("endDate") || "2026-11-30";
  const format = sp.get("format") || "json";

  const report = generateWeeklyReport({
    dataset,
    periodStart,
    periodEnd,
    grossMargin: sp.get("grossMargin") ? Number(sp.get("grossMargin")) : 0.80,
    salesOverheadRatio: sp.get("salesOverheadRatio") ? Number(sp.get("salesOverheadRatio")) : 0.35,
  });

  if (format === "csv") {
    const csv = weeklyReportToCsv(report);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="growthmetrics-weekly-report-${periodStart}-to-${periodEnd}.csv"`,
      },
    });
  }

  return NextResponse.json(report);
}
