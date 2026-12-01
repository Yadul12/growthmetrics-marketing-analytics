"use client";

import React, { useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, Lightbulb, Telescope } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { generateWeeklyReport, weeklyReportToCsv } from "@/lib/analytics/reports";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
  SelectInput,
} from "@/components/ui/primitives";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/analytics/utils";

const PERIOD_PRESETS = [
  { label: "Latest Full Week (Nov 24 – Nov 30, 2026)", start: "2026-11-24", end: "2026-11-30" },
  { label: "Prior Week (Nov 17 – Nov 23, 2026)", start: "2026-11-17", end: "2026-11-23" },
  { label: "Last 30 Days (Nov 1 – Nov 30, 2026)", start: "2026-11-01", end: "2026-11-30" },
  { label: "Q4 To Date (Oct 1 – Nov 30, 2026)", start: "2026-10-01", end: "2026-11-30" },
  { label: "Full 8-Month Executive Window (Apr 1 – Nov 30, 2026)", start: "2026-04-01", end: "2026-11-30" },
];

export default function WeeklyReportsPage() {
  const { dataset, filters } = useGrowthMetrics();
  const [presetIdx, setPresetIdx] = useState(4); // Default to full executive window so all 12 metrics including CAC are populated; user can switch to any weekly slice!
  const [exportingPdf, setExportingPdf] = useState(false);

  const selectedPreset = PERIOD_PRESETS[presetIdx];

  const report = useMemo(
    () =>
      generateWeeklyReport({
        dataset,
        periodStart: selectedPreset.start,
        periodEnd: selectedPreset.end,
        grossMargin: filters.grossMargin,
        salesOverheadRatio: filters.salesOverheadRatio,
      }),
    [dataset, selectedPreset, filters.grossMargin, filters.salesOverheadRatio]
  );

  const handleDownloadCsv = () => {
    const csv = weeklyReportToCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `growthmetrics-weekly-report-${report.periodStart}-to-${report.periodEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      doc.setFillColor(11, 22, 44);
      doc.rect(0, 0, 595, 76, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text("GrowthMetrics — Executive Growth Report", 40, 34);
      doc.setFontSize(9.5);
      doc.text(
        `Reporting Window: ${report.periodStart} to ${report.periodEnd}  |  ${
          report.isSyntheticData ? "SYNTHETIC DEMO DATASET" : "LIVE DATA"
        }`,
        40,
        54
      );

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.text("1–7. Executive Funnel & Acquisition KPIs", 40, 102);

      autoTable(doc, {
        startY: 110,
        head: [["Metric", "Current Period", "Prior Period", "Notes"]],
        body: [
          ["Marketing Spend", formatCurrency(report.metrics.spend), formatCurrency(report.metrics.priorSpend), "Actual campaign spend"],
          ["Leads Generated", String(report.metrics.leads), String(report.metrics.priorLeads), `CPL: ${formatCurrency(report.metrics.cpl)}`],
          ["MQLs", String(report.metrics.mqls), String(report.metrics.priorMqls), "Deduplicated cohort MQLs"],
          ["SQLs", String(report.metrics.sqls), String(report.metrics.priorSqls), `MQL->SQL: ${formatPercent(report.metrics.mqlToSqlPct)}`],
          ["Opportunities", String(report.metrics.opportunities), String(report.metrics.priorOpportunities), "Unique CRM opportunities"],
          ["Pipeline Contribution", formatCurrency(report.metrics.pipelineContribution), formatCurrency(report.metrics.priorPipeline), `Won Rev: ${formatCurrency(report.metrics.wonRevenue)}`],
          ["CAC (Mkt-Only / Loaded)", formatCurrency(report.metrics.marketingCac), formatCurrency(report.metrics.fullyLoadedCac), `GP ROI: ${formatPercent(report.metrics.grossProfitRoiPct)}`],
        ],
        styles: { fontSize: 8.5, cellPadding: 4 },
        headStyles: { fillColor: [15, 32, 64] },
      });

      const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 280;
      doc.setFontSize(11);
      doc.text("8. Channel Performance Summary", 40, afterKpiY + 22);

      autoTable(doc, {
        startY: afterKpiY + 30,
        head: [["Channel", "Spend", "Leads", "SQLs", "Pipeline", "CAC", "GP ROI", "Class"]],
        body: report.channelPerformance.map((c) => [
          c.channel,
          formatCurrency(c.spend),
          String(c.leads),
          String(c.sqls),
          formatCurrency(c.pipeline, true),
          formatCurrency(c.marketingCac),
          formatPercent(c.grossProfitRoiPct),
          c.classification,
        ]),
        styles: { fontSize: 8, cellPadding: 3.5 },
        headStyles: { fillColor: [15, 32, 64] },
      });

      doc.addPage();
      doc.setFontSize(11);
      doc.text("9–10. Experiment Outcomes & Underperforming Campaigns", 40, 46);

      autoTable(doc, {
        startY: 54,
        head: [["Experiment", "Status", "Rel. Lift", "p-value", "Verdict"]],
        body: report.experimentOutcomes.map(({ experiment, evaluation }) => [
          `${experiment.experiment_id}: ${experiment.name.slice(0, 42)}`,
          experiment.status,
          formatPercent(evaluation.relativeLiftPct, 1, true),
          evaluation.pValue !== null ? evaluation.pValue.toFixed(4) : "N/A",
          evaluation.recommendedVerdict,
        ]),
        styles: { fontSize: 8, cellPadding: 3.5 },
        headStyles: { fillColor: [15, 32, 64] },
      });

      const afterExpY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
      doc.setFontSize(11);
      doc.text("11. Key Quantitative Observations (Factual)", 40, afterExpY + 24);
      doc.setFontSize(8.5);
      let cursorY = afterExpY + 40;
      for (const obs of report.observations) {
        const lines = doc.splitTextToSize(`• ${obs}`, 515);
        doc.text(lines, 40, cursorY);
        cursorY += lines.length * 12 + 4;
      }

      doc.setFontSize(11);
      doc.text("12. Recommended Next Actions (Distinct from Observations)", 40, cursorY + 12);
      autoTable(doc, {
        startY: cursorY + 20,
        head: [["Priority", "Owner", "Recommended Action", "Expected Impact"]],
        body: report.recommendations.map((r) => [r.priority, r.owner, r.action, r.expectedImpact]),
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [29, 78, 216] },
      });

      doc.save(`growthmetrics-executive-report-${report.periodStart}-to-${report.periodEnd}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Weekly Growth Report Generator"
        description="Automated 12-section executive growth briefing calculated strictly from live application data, with clear separation between factual Observations and Recommendations."
        actions={
          <>
            <SelectInput
              value={String(presetIdx)}
              onChange={(e) => setPresetIdx(Number(e.target.value))}
            >
              {PERIOD_PRESETS.map((p, idx) => (
                <option key={p.label} value={idx}>
                  {p.label}
                </option>
              ))}
            </SelectInput>
            <Button variant="outline" size="sm" onClick={handleDownloadCsv}>
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? "Building PDF..." : "Download PDF"}
            </Button>
          </>
        }
      />

      {/* Sections 1-7: Core Executive Metrics */}
      <Card className="mb-5">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-700" />
              {report.reportTitle}
            </CardTitle>
            <CardDescription>
              Prior baseline comparison: {report.priorPeriodStart} to {report.priorPeriodEnd} · All figures derived from deduplicated analytics store
            </CardDescription>
          </div>
          {report.isSyntheticData ? (
            <Badge variant="warning">SYNTHETIC DEMO DATA</Badge>
          ) : (
            <Badge variant="success">LIVE DATA</Badge>
          )}
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            {[
              { n: "1. Spend", v: formatCurrency(report.metrics.spend, true), p: `Prior: ${formatCurrency(report.metrics.priorSpend, true)}` },
              { n: "2. Leads", v: formatNumber(report.metrics.leads), p: `Prior: ${formatNumber(report.metrics.priorLeads)}` },
              { n: "3. MQLs", v: formatNumber(report.metrics.mqls), p: `Prior: ${formatNumber(report.metrics.priorMqls)}` },
              { n: "4. SQLs", v: formatNumber(report.metrics.sqls), p: `MQL→SQL: ${formatPercent(report.metrics.mqlToSqlPct)}` },
              { n: "5. Opps", v: formatNumber(report.metrics.opportunities), p: `Prior: ${formatNumber(report.metrics.priorOpportunities)}` },
              { n: "6. Pipeline", v: formatCurrency(report.metrics.pipelineContribution, true), p: `Prior: ${formatCurrency(report.metrics.priorPipeline, true)}` },
              { n: "7. CAC (Mkt)", v: formatCurrency(report.metrics.marketingCac), p: `Loaded: ${formatCurrency(report.metrics.fullyLoadedCac)}` },
            ].map((item) => (
              <div
                key={item.n}
                className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {item.n}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-navy-900">{item.v}</div>
                <div className="mt-0.5 text-[10px] text-slate-500">{item.p}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sections 11 & 12: Strictly Separated Observations vs Recommendations */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-t-2 border-t-navy-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Telescope className="h-4 w-4 text-navy-900" />
              11. Key Insights — Quantitative Observations
            </CardTitle>
            <CardDescription>
              Strictly factual, verifiable statements directly computed from active period metrics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-800">
              {report.observations.map((obs, idx) => (
                <li key={idx} className="flex gap-2 rounded-md border border-slate-100 bg-slate-50 p-2.5">
                  <Badge variant="navy" className="h-fit shrink-0">
                    OBS {idx + 1}
                  </Badge>
                  <span>{obs}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="border-t-2 border-t-blue-600">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-blue-700" />
              12. Recommended Next Actions
            </CardTitle>
            <CardDescription>
              Actionable decisions clearly separated from factual observations with priority &amp; owner
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5 text-xs">
              {report.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-blue-100 bg-blue-50/40 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={rec.priority === "P0" ? "danger" : rec.priority === "P1" ? "blue" : "default"}>
                        {rec.priority}
                      </Badge>
                      <span className="font-semibold text-navy-900">{rec.owner}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-slate-800">{rec.action}</p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    <span className="font-semibold">Expected Impact:</span> {rec.expectedImpact}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sections 8, 9, 10: Channel Performance, Experiment Outcomes, Underperforming Campaigns */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>8. Channel Performance Snapshot</CardTitle>
            <CardDescription>Period spend, SQLs, pipeline, CAC, and Gross-Profit ROI</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2 py-2">Channel</th>
                    <th className="px-2 py-2 text-right">Spend</th>
                    <th className="px-2 py-2 text-right">SQLs</th>
                    <th className="px-2 py-2 text-right">Pipeline</th>
                    <th className="px-2 py-2 text-right">GP ROI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {report.channelPerformance.map((ch) => (
                    <tr key={ch.channel}>
                      <td className="px-2 py-2 font-sans font-medium text-navy-900">{ch.channel}</td>
                      <td className="px-2 py-2 text-right">{formatCurrency(ch.spend)}</td>
                      <td className="px-2 py-2 text-right">{ch.sqls}</td>
                      <td className="px-2 py-2 text-right">{formatCurrency(ch.pipeline, true)}</td>
                      <td className="px-2 py-2 text-right">{formatPercent(ch.grossProfitRoiPct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>9. Experiment Outcomes Summary</CardTitle>
              <CardDescription>Active and concluded A/B experiments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {report.experimentOutcomes.slice(0, 6).map(({ experiment, evaluation }) => (
                <div
                  key={experiment.experiment_id}
                  className="flex items-center justify-between gap-2 rounded border border-slate-100 bg-slate-50 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-navy-900">
                      {experiment.experiment_id}: {experiment.name}
                    </div>
                    <div className="text-[11px] text-slate-600">{evaluation.recommendedVerdict}</div>
                  </div>
                  <Badge
                    variant={
                      experiment.status === "Winner"
                        ? "success"
                        : experiment.status === "Stopped"
                        ? "danger"
                        : "default"
                    }
                  >
                    {formatPercent(evaluation.relativeLiftPct, 1, true)}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>10. Underperforming Campaigns Flagged</CardTitle>
              <CardDescription>
                Campaigns with negative Gross-Profit ROI, budget overrun &gt;15%, or weak MQL conversion
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {report.underperformingCampaigns.length === 0 ? (
                <p className="text-slate-500">No underperforming campaigns flagged in this window.</p>
              ) : (
                report.underperformingCampaigns.map((c) => (
                  <div
                    key={c.campaignId}
                    className="rounded border border-red-200 bg-red-50/50 p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-navy-900">
                        {c.campaignId} — {c.campaignName}
                      </span>
                      <span className="font-mono font-semibold text-red-700">
                        {formatCurrency(c.actualSpend)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-red-900">
                      {c.underperformanceReason}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
