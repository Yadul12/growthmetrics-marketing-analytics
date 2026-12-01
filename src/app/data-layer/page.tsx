"use client";

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import { CheckCircle2, Database, Download, RotateCcw, Upload } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import {
  validateImportedCampaigns,
  validateImportedLeads,
  validateImportedOpportunities,
} from "@/lib/analytics/data-quality";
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
import { formatCurrency, toCsvString } from "@/lib/analytics/utils";

type EntityTab = "campaigns" | "leads" | "touchpoints" | "opportunities" | "experiments";

export default function DataLayerPage() {
  const {
    dataset,
    addLeads,
    addCampaigns,
    addOpportunities,
    resetDemoDataset,
  } = useGrowthMetrics();
  const [activeTab, setActiveTab] = useState<EntityTab>("campaigns");
  const [importEntity, setImportEntity] = useState<"leads" | "campaigns" | "opportunities">("leads");
  const [autoDeduplicate, setAutoDeduplicate] = useState(true);
  const [importSummary, setImportSummary] = useState<{
    imported: number;
    duplicates: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (importEntity === "leads") {
          const existingIds = new Set(dataset.leads_raw.map((l) => l.lead_id));
          const res = validateImportedLeads(results.data, existingIds, autoDeduplicate);
          if (res.validRows.length > 0) addLeads(res.validRows);
          setImportSummary({
            imported: res.validRows.length,
            duplicates: res.duplicateRows,
            errors: res.errors,
          });
        } else if (importEntity === "campaigns") {
          const existingIds = new Set(dataset.campaigns.map((c) => c.campaign_id));
          const res = validateImportedCampaigns(results.data, existingIds);
          if (res.validRows.length > 0) addCampaigns(res.validRows);
          setImportSummary({
            imported: res.validRows.length,
            duplicates: res.duplicateRows,
            errors: res.errors,
          });
        } else {
          const existingIds = new Set(dataset.opportunities.map((o) => o.opportunity_id));
          const res = validateImportedOpportunities(results.data, existingIds);
          if (res.validRows.length > 0) addOpportunities(res.validRows);
          setImportSummary({
            imported: res.validRows.length,
            duplicates: res.duplicateRows,
            errors: res.errors,
          });
        }
        if (fileRef.current) fileRef.current.value = "";
      },
    });
  };

  const downloadTemplate = () => {
    let csv = "";
    if (importEntity === "leads") {
      csv = toCsvString(
        [
          "lead_id", "company_id", "company_name", "industry", "geography",
          "creation_date", "acquisition_source", "channel", "campaign_id",
          "utm_source", "utm_medium", "utm_campaign", "mql_date", "sql_date",
          "opportunity_date", "customer_conversion_date",
        ],
        [
          {
            lead_id: "LD-9001",
            company_id: "COMP-9001",
            company_name: "Global Brands CPG",
            industry: "FMCG & CPG",
            geography: "North America",
            creation_date: "2026-11-25T10:30:00Z",
            acquisition_source: "Paid Search",
            channel: "Search",
            campaign_id: "CMP-004",
            utm_source: "google",
            utm_medium: "cpc",
            utm_campaign: "sem_sfa_retail_exec",
            mql_date: "2026-11-26T14:00:00Z",
            sql_date: "2026-11-29T09:00:00Z",
            opportunity_date: "",
            customer_conversion_date: "",
          },
        ]
      );
    } else if (importEntity === "campaigns") {
      csv = toCsvString(
        ["campaign_id", "campaign_name", "channel", "start_date", "end_date", "budget", "actual_expenditure", "objective", "is_paid"],
        [
          {
            campaign_id: "CMP-901",
            campaign_name: "Q4 Global FMCG ABM Sprint",
            channel: "LinkedIn",
            start_date: "2026-11-01",
            end_date: "2026-11-30",
            budget: 25000,
            actual_expenditure: 23400,
            objective: "Account-Based Marketing",
            is_paid: "true",
          },
        ]
      );
    } else {
      csv = toCsvString(
        ["opportunity_id", "lead_id", "stage", "opportunity_value", "expected_close_date", "actual_close_date", "status"],
        [
          {
            opportunity_id: "OPP-9001",
            lead_id: "LD-0001",
            stage: "Commercial Proposal",
            opportunity_value: 92000,
            expected_close_date: "2026-12-20",
            actual_close_date: "",
            status: "Open",
          },
        ]
      );
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `growthmetrics-${importEntity}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <SectionHeader
        title="Marketing Data Layer & CSV Ingestion"
        description="Structured relational data model (Campaigns, Leads, Touchpoints, Opportunities, Experiments) with live CSV import, validation, deduplication, and resettable demo state."
        actions={
          <Button variant="outline" size="sm" onClick={() => resetDemoDataset()}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Environment
          </Button>
        }
      />

      {/* CSV Importer Card */}
      <Card className="mb-5 border-navy-200 bg-navy-50/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <Upload className="h-4 w-4 text-blue-700" />
            CSV Ingestion Pipeline (Validation + Deduplication)
          </CardTitle>
          <CardDescription>
            Upload CSV rows into the active analytical store. Duplicate IDs and invalid timestamps are automatically caught and reported.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <SelectInput
              value={importEntity}
              onChange={(e) =>
                setImportEntity(e.target.value as "leads" | "campaigns" | "opportunities")
              }
            >
              <option value="leads">Target Table: Leads</option>
              <option value="campaigns">Target Table: Campaigns</option>
              <option value="opportunities">Target Table: Opportunities</option>
            </SelectInput>

            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={autoDeduplicate}
                onChange={(e) => setAutoDeduplicate(e.target.checked)}
                className="rounded border-slate-300"
              />
              Auto-deduplicate on unique ID
            </label>

            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleCsvUpload}
            />
            <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              Select CSV File
            </Button>
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="h-3.5 w-3.5" />
              Download Sample CSV
            </Button>
          </div>

          {importSummary ? (
            <div className="mt-3 rounded-md border border-emerald-200 bg-white p-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Ingestion Complete: {importSummary.imported} valid rows added ·{" "}
                {importSummary.duplicates} duplicate(s) detected · {importSummary.errors.length}{" "}
                validation error(s)
              </div>
              {importSummary.errors.length > 0 ? (
                <ul className="mt-1.5 list-disc pl-5 text-red-700">
                  {importSummary.errors.slice(0, 5).map((err, i) => (
                    <li key={i}>
                      Row {err.row}: {err.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Entity Tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(
          [
            { id: "campaigns", label: `Campaigns (${dataset.campaigns.length})` },
            { id: "leads", label: `Leads Raw (${dataset.leads_raw.length})` },
            { id: "touchpoints", label: `Touchpoints (${dataset.touchpoints.length})` },
            { id: "opportunities", label: `Opportunities (${dataset.opportunities.length})` },
            { id: "experiments", label: `Experiments (${dataset.experiments.length})` },
          ] as Array<{ id: EntityTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table Viewer */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-1.5 capitalize">
              <Database className="h-4 w-4 text-blue-700" />
              {activeTab} Table Preview
            </CardTitle>
            <CardDescription>
              Showing up to 30 rows from the live data layer (complete SQL DDL in sql/schema.sql)
            </CardDescription>
          </div>
          <Badge variant="warning">SYNTHETIC SEED + SESSION IMPORTS</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            {activeTab === "campaigns" ? (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2.5 py-2">Campaign ID</th>
                    <th className="px-2.5 py-2">Name</th>
                    <th className="px-2.5 py-2">Channel</th>
                    <th className="px-2.5 py-2">Window</th>
                    <th className="px-2.5 py-2 text-right">Budget</th>
                    <th className="px-2.5 py-2 text-right">Actual Spend</th>
                    <th className="px-2.5 py-2">Objective</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {dataset.campaigns.map((c) => (
                    <tr key={c.campaign_id}>
                      <td className="px-2.5 py-2">{c.campaign_id}</td>
                      <td className="px-2.5 py-2 font-sans font-medium text-navy-900">{c.campaign_name}</td>
                      <td className="px-2.5 py-2 font-sans">{c.channel}</td>
                      <td className="px-2.5 py-2">{c.start_date} → {c.end_date}</td>
                      <td className="px-2.5 py-2 text-right">{formatCurrency(c.budget)}</td>
                      <td className="px-2.5 py-2 text-right">{formatCurrency(c.actual_expenditure)}</td>
                      <td className="px-2.5 py-2 font-sans">{c.objective}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : activeTab === "leads" ? (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2.5 py-2">Lead ID</th>
                    <th className="px-2.5 py-2">Company</th>
                    <th className="px-2.5 py-2">Industry / Geo</th>
                    <th className="px-2.5 py-2">Channel / UTM</th>
                    <th className="px-2.5 py-2">Created</th>
                    <th className="px-2.5 py-2">MQL</th>
                    <th className="px-2.5 py-2">SQL</th>
                    <th className="px-2.5 py-2">Customer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {dataset.leads_raw.slice(0, 30).map((l, idx) => (
                    <tr key={`${l.lead_id}-${idx}`}>
                      <td className="px-2.5 py-2 font-semibold text-navy-900">{l.lead_id}</td>
                      <td className="px-2.5 py-2 font-sans">{l.company_name ?? l.company_id}</td>
                      <td className="px-2.5 py-2 font-sans">{l.industry} · {l.geography}</td>
                      <td className="px-2.5 py-2">{l.channel} / {l.utm_campaign || "(missing)"}</td>
                      <td className="px-2.5 py-2">{l.creation_date.slice(0, 10)}</td>
                      <td className="px-2.5 py-2">{l.mql_date ? l.mql_date.slice(0, 10) : "—"}</td>
                      <td className="px-2.5 py-2">{l.sql_date ? l.sql_date.slice(0, 10) : "—"}</td>
                      <td className="px-2.5 py-2">{l.customer_conversion_date ? l.customer_conversion_date.slice(0, 10) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : activeTab === "touchpoints" ? (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2.5 py-2">Touchpoint ID</th>
                    <th className="px-2.5 py-2">Lead ID</th>
                    <th className="px-2.5 py-2">Timestamp</th>
                    <th className="px-2.5 py-2">Channel</th>
                    <th className="px-2.5 py-2">Campaign ID</th>
                    <th className="px-2.5 py-2">Interaction</th>
                    <th className="px-2.5 py-2">UTM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {dataset.touchpoints.slice(0, 30).map((t) => (
                    <tr key={t.touchpoint_id}>
                      <td className="px-2.5 py-2">{t.touchpoint_id}</td>
                      <td className="px-2.5 py-2 font-semibold text-navy-900">{t.lead_id}</td>
                      <td className="px-2.5 py-2">{t.timestamp.slice(0, 16).replace("T", " ")}</td>
                      <td className="px-2.5 py-2 font-sans">{t.channel}</td>
                      <td className="px-2.5 py-2">{t.campaign_id}</td>
                      <td className="px-2.5 py-2 font-sans">{t.interaction_type}</td>
                      <td className="px-2.5 py-2">{t.utm_source}/{t.utm_medium}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : activeTab === "opportunities" ? (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2.5 py-2">Opp ID</th>
                    <th className="px-2.5 py-2">Lead ID</th>
                    <th className="px-2.5 py-2">Stage</th>
                    <th className="px-2.5 py-2 text-right">Value (ACV)</th>
                    <th className="px-2.5 py-2">Expected Close</th>
                    <th className="px-2.5 py-2">Actual Close</th>
                    <th className="px-2.5 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {dataset.opportunities.slice(0, 30).map((o) => (
                    <tr key={o.opportunity_id}>
                      <td className="px-2.5 py-2">{o.opportunity_id}</td>
                      <td className="px-2.5 py-2">{o.lead_id}</td>
                      <td className="px-2.5 py-2 font-sans">{o.stage}</td>
                      <td className="px-2.5 py-2 text-right font-semibold">{formatCurrency(o.opportunity_value)}</td>
                      <td className="px-2.5 py-2">{o.expected_close_date ?? "—"}</td>
                      <td className="px-2.5 py-2">{o.actual_close_date ?? "—"}</td>
                      <td className="px-2.5 py-2 font-sans">
                        <Badge variant={o.status === "Won" ? "success" : o.status === "Lost" ? "danger" : "blue"}>
                          {o.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                    <th className="px-2.5 py-2">Exp ID</th>
                    <th className="px-2.5 py-2">Name</th>
                    <th className="px-2.5 py-2">Category</th>
                    <th className="px-2.5 py-2 text-right">Control</th>
                    <th className="px-2.5 py-2 text-right">Treatment</th>
                    <th className="px-2.5 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {dataset.experiments.map((e) => (
                    <tr key={e.experiment_id}>
                      <td className="px-2.5 py-2">{e.experiment_id}</td>
                      <td className="px-2.5 py-2 font-sans font-medium text-navy-900">{e.name}</td>
                      <td className="px-2.5 py-2 font-sans">{e.category}</td>
                      <td className="px-2.5 py-2 text-right">{e.control.conversion}/{e.control.exposure}</td>
                      <td className="px-2.5 py-2 text-right">{e.treatment.conversion}/{e.treatment.exposure}</td>
                      <td className="px-2.5 py-2 font-sans"><Badge>{e.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
