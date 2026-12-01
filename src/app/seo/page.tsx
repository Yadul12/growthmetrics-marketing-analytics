"use client";

import React, { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Info, Upload } from "lucide-react";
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
import { formatNumber, formatPercent, safePct, toCsvString } from "@/lib/analytics/utils";
import type { SeoContentRecord } from "@/lib/types";

export default function SeoContentPage() {
  const { analytics, addSeoRecords } = useGrowthMetrics();
  const [intentFilter, setIntentFilter] = useState("All");
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const records = analytics.seoContent.filter((r) =>
    intentFilter === "All" ? true : r.search_intent === intentFilter
  );

  const totals = useMemo(() => {
    const traffic = records.reduce((s, r) => s + r.organic_traffic, 0);
    const impressions = records.reduce((s, r) => s + r.search_impressions, 0);
    const clicks = records.reduce((s, r) => s + r.clicks, 0);
    const leads = records.reduce((s, r) => s + r.leads_generated, 0);
    const mqls = records.reduce((s, r) => s + r.mqls_generated, 0);
    return {
      traffic,
      impressions,
      clicks,
      ctr: safePct(clicks, impressions),
      leads,
      mqls,
      contentToMql: safePct(mqls, leads),
    };
  }, [records]);

  const contentTypeDist = useMemo(() => {
    const map = new Map<
      string,
      { contentType: string; traffic: number; leads: number; mqls: number; keywords: number }
    >();
    for (const r of records) {
      const cur = map.get(r.content_type) ?? {
        contentType: r.content_type,
        traffic: 0,
        leads: 0,
        mqls: 0,
        keywords: 0,
      };
      cur.traffic += r.organic_traffic;
      cur.leads += r.leads_generated;
      cur.mqls += r.mqls_generated;
      cur.keywords += 1;
      map.set(r.content_type, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.mqls - a.mqls);
  }, [records]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed: SeoContentRecord[] = [];
        for (let i = 0; i < results.data.length; i++) {
          const row = results.data[i];
          const keyword = (row.keyword || row.Query || row.Keyword || "").trim();
          const landingPage = (row.landing_page || row.Page || row.URL || "/").trim();
          if (!keyword) continue;
          const intentRaw = (row.search_intent || row.Intent || "Commercial").trim();
          const validIntent = (
            ["Informational", "Commercial", "Transactional", "Navigational"].includes(intentRaw)
              ? intentRaw
              : "Commercial"
          ) as SeoContentRecord["search_intent"];

          parsed.push({
            seo_id: `SEO-CSV-${Date.now()}-${i}`,
            keyword,
            search_intent: validIntent,
            landing_page: landingPage,
            content_type: (row.content_type || "Imported Landing Page").trim(),
            organic_traffic: Math.max(0, Number(row.organic_traffic || row.Clicks || 0) || 0),
            search_impressions: Math.max(0, Number(row.search_impressions || row.Impressions || 0) || 0),
            clicks: Math.max(0, Number(row.clicks || row.Clicks || 0) || 0),
            avg_position: Math.max(1, Number(row.avg_position || row.Position || 10) || 10),
            leads_generated: Math.max(0, Number(row.leads_generated || 0) || 0),
            mqls_generated: Math.max(0, Number(row.mqls_generated || 0) || 0),
            data_source: `External CSV (${file.name})`,
            import_date: new Date().toISOString().slice(0, 10),
            is_synthetic: false,
          });
        }
        if (parsed.length > 0) {
          addSeoRecords(parsed);
          setImportMessage(`Imported ${parsed.length} SEO keyword record(s) from ${file.name}.`);
        } else {
          setImportMessage("No valid keyword rows found. Expected column 'keyword' or 'Query'.");
        }
        if (fileRef.current) fileRef.current.value = "";
      },
    });
  };

  const exportContentReport = () => {
    const csv = toCsvString(
      [
        "seo_id",
        "keyword",
        "search_intent",
        "landing_page",
        "content_type",
        "organic_traffic",
        "search_impressions",
        "clicks",
        "ctr_pct",
        "avg_position",
        "leads_generated",
        "mqls_generated",
        "content_to_mql_pct",
        "data_source",
      ],
      records.map((r) => ({
        ...r,
        ctr_pct: safePct(r.clicks, r.search_impressions)?.toFixed(2) ?? "N/A",
        content_to_mql_pct: safePct(r.mqls_generated, r.leads_generated)?.toFixed(1) ?? "N/A",
      }))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "growthmetrics-seo-content-distribution-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <SectionHeader
        title="SEO & Content Performance"
        description="Track target keywords, search intent, organic impressions, CTR, content-sourced leads, and Content-to-MQL conversion with external SEO CSV import support."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleCsvUpload}
            />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              Import GSC / Ahrefs CSV
            </Button>
            <Button variant="primary" size="sm" onClick={exportContentReport}>
              <Download className="h-3.5 w-3.5" />
              Content Report CSV
            </Button>
          </>
        }
      />

      {/* Explicit Provenance Notice */}
      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-navy-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <div>
          <span className="font-semibold">Search Data Integrity Policy: </span>
          GrowthMetrics NEVER fabricates live Google Search rankings or traffic. Baseline rows
          below are clearly tagged <span className="font-semibold">Synthetic Demo Import</span>.
          Upload an export from Google Search Console, Ahrefs, or Semrush to analyze verified
          production search metrics.
        </div>
      </div>

      {importMessage ? (
        <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
          {importMessage}
        </div>
      ) : null}

      {/* Summary KPIs */}
      <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-6">
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Tracked Keywords
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
            {records.length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Organic Traffic
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
            {formatNumber(totals.traffic)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Search Impressions
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
            {formatNumber(totals.impressions)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Aggregate CTR
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-blue-800">
            {formatPercent(totals.ctr, 2)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Content Leads
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-navy-900">
            {formatNumber(totals.leads)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Content → MQL %
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700">
            {formatPercent(totals.contentToMql, 1)}
          </div>
        </Card>
      </div>

      {/* Content Distribution Performance Chart */}
      <Card className="mb-5">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Content Distribution Performance by Format</CardTitle>
            <CardDescription>
              Leads and MQLs generated across solution pages, tools, pillar guides, and reports
            </CardDescription>
          </div>
          <SelectInput
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
          >
            <option value="All">All Search Intents</option>
            <option value="Transactional">Transactional</option>
            <option value="Commercial">Commercial</option>
            <option value="Informational">Informational</option>
            <option value="Navigational">Navigational</option>
          </SelectInput>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={contentTypeDist} margin={{ top: 6, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="contentType" tick={{ fontSize: 10, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#CBD5E1" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="leads" name="Leads Generated" fill="#0F2040" radius={[3, 3, 0, 0]} />
                <Bar dataKey="mqls" name="MQLs Generated" fill="#0D9488" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Keyword & Landing Page Table */}
      <Card>
        <CardHeader>
          <CardTitle>Keyword Ranking &amp; Content-to-MQL Ledger</CardTitle>
          <CardDescription>
            CTR = Clicks / Impressions × 100 · Content-to-MQL = MQLs / Leads × 100 (zero-denominator safe)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-2.5 py-2.5">Target Keyword &amp; Landing Page</th>
                  <th className="px-2.5 py-2.5">Intent</th>
                  <th className="px-2.5 py-2.5 text-right">Traffic</th>
                  <th className="px-2.5 py-2.5 text-right">Impressions</th>
                  <th className="px-2.5 py-2.5 text-right">CTR</th>
                  <th className="px-2.5 py-2.5 text-right">Avg Pos</th>
                  <th className="px-2.5 py-2.5 text-right">Leads</th>
                  <th className="px-2.5 py-2.5 text-right">MQLs</th>
                  <th className="px-2.5 py-2.5 text-right">Content→MQL</th>
                  <th className="px-2.5 py-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {records.map((r) => {
                  const ctr = safePct(r.clicks, r.search_impressions);
                  const mqlRate = safePct(r.mqls_generated, r.leads_generated);
                  return (
                    <tr key={r.seo_id} className="hover:bg-slate-50/70">
                      <td className="px-2.5 py-2 font-sans">
                        <div className="font-semibold text-navy-900">{r.keyword}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {r.landing_page} · {r.content_type}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 font-sans">
                        <Badge
                          variant={
                            r.search_intent === "Transactional"
                              ? "success"
                              : r.search_intent === "Commercial"
                              ? "blue"
                              : "default"
                          }
                        >
                          {r.search_intent}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2 text-right">{formatNumber(r.organic_traffic)}</td>
                      <td className="px-2.5 py-2 text-right">{formatNumber(r.search_impressions)}</td>
                      <td className="px-2.5 py-2 text-right">{formatPercent(ctr, 2)}</td>
                      <td className="px-2.5 py-2 text-right">{r.avg_position.toFixed(1)}</td>
                      <td className="px-2.5 py-2 text-right font-medium">{r.leads_generated}</td>
                      <td className="px-2.5 py-2 text-right font-semibold text-navy-900">
                        {r.mqls_generated}
                      </td>
                      <td className="px-2.5 py-2 text-right font-semibold text-emerald-700">
                        {formatPercent(mqlRate, 1)}
                      </td>
                      <td className="px-2.5 py-2 font-sans">
                        <Badge variant={r.is_synthetic ? "warning" : "success"}>
                          {r.is_synthetic ? "Synthetic Demo" : "CSV Import"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
