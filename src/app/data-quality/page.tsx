"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, ShieldAlert } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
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
import { toCsvString } from "@/lib/analytics/utils";

export default function DataQualityPage() {
  const { analytics } = useGrowthMetrics();
  const dq = analytics.dataQuality;
  const [ruleFilter, setRuleFilter] = useState("All");

  const filteredIssues = dq.issues.filter((i) =>
    ruleFilter === "All" ? true : i.ruleCode === ruleFilter
  );

  const exportCsv = () => {
    const csv = toCsvString(
      ["issueId", "ruleCode", "ruleLabel", "severity", "tableName", "recordId", "field", "details", "remediation"],
      filteredIssues as unknown as Array<Record<string, unknown>>
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "growthmetrics-data-quality-error-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(dq, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "growthmetrics-data-quality-audit.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <SectionHeader
        title="Data Quality & Validation Audit"
        description="Automated anomaly detection across raw marketing ingestion: missing UTMs, duplicate leads, inconsistent campaign names, invalid timestamps, stage skips, missing campaign costs, and incomplete opportunities."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportJson}>
              <Download className="h-3.5 w-3.5" />
              Audit JSON
            </Button>
            <Button variant="primary" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              Download Error Report (CSV)
            </Button>
          </>
        }
      />

      {/* Top Health Overview */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-t-2 border-t-navy-900 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Data Health Score
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-navy-900">
            {dq.healthScore}
            <span className="text-base font-normal text-slate-400"> / 100</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {dq.totalRecordsAudited.toLocaleString()} raw records audited
          </p>
        </Card>
        <Card className="border-t-2 border-t-red-600 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Critical Anomalies
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-red-700">
            {dq.criticalCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Duplicates, invalid timestamps &amp; missing costs
          </p>
        </Card>
        <Card className="border-t-2 border-t-amber-600 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Warning Findings
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-amber-700">
            {dq.warningCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            UTMs, naming drift, skips &amp; incomplete opps
          </p>
        </Card>
        <Card className="border-t-2 border-t-emerald-600 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Clean Layer Protection
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            Active Quarantine
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            Duplicate leads &amp; inverted timestamps are automatically neutralized in analytical views.
          </p>
        </Card>
      </div>

      {/* 7 Rule Cards */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {dq.ruleSummaries.map((rule) => (
          <button
            key={rule.ruleCode}
            type="button"
            onClick={() =>
              setRuleFilter(ruleFilter === rule.ruleCode ? "All" : rule.ruleCode)
            }
            className={`rounded-lg border p-3.5 text-left transition-all ${
              ruleFilter === rule.ruleCode
                ? "border-navy-900 bg-navy-50/50 ring-1 ring-navy-900"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-navy-900">{rule.ruleLabel}</span>
              <Badge
                variant={
                  rule.status === "Pass"
                    ? "success"
                    : rule.status === "Fail"
                    ? "danger"
                    : "warning"
                }
              >
                {rule.count}
              </Badge>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
              {rule.status === "Fail" ? (
                <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
              ) : rule.status === "Warn" ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>Severity: {rule.severity}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Record-Level Error Ledger */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Flagged Record-Level Error Report</CardTitle>
            <CardDescription>
              Showing {filteredIssues.length} of {dq.totalIssues} detected anomalies with recommended remediation
            </CardDescription>
          </div>
          <SelectInput value={ruleFilter} onChange={(e) => setRuleFilter(e.target.value)}>
            <option value="All">All 7 Audit Rules ({dq.totalIssues})</option>
            {dq.ruleSummaries.map((r) => (
              <option key={r.ruleCode} value={r.ruleCode}>
                {r.ruleLabel} ({r.count})
              </option>
            ))}
          </SelectInput>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-2.5 py-2.5">Issue ID</th>
                  <th className="px-2.5 py-2.5">Rule</th>
                  <th className="px-2.5 py-2.5">Severity</th>
                  <th className="px-2.5 py-2.5">Table / Record</th>
                  <th className="px-2.5 py-2.5">Details</th>
                  <th className="px-2.5 py-2.5">Remediation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIssues.map((issue) => (
                  <tr key={issue.issueId} className="hover:bg-slate-50/70">
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-500">
                      {issue.issueId}
                    </td>
                    <td className="px-2.5 py-2 font-medium text-navy-900">{issue.ruleLabel}</td>
                    <td className="px-2.5 py-2">
                      <Badge variant={issue.severity === "Critical" ? "danger" : "warning"}>
                        {issue.severity}
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2 font-mono text-[11px]">
                      {issue.tableName}.{issue.recordId}
                    </td>
                    <td className="px-2.5 py-2 text-slate-700">{issue.details}</td>
                    <td className="px-2.5 py-2 text-slate-600">{issue.remediation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
