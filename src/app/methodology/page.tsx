"use client";

import React, { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { METRIC_DEFINITIONS } from "@/lib/analytics/explainability";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionHeader,
  TextInput,
} from "@/components/ui/primitives";

export default function MethodologyPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const allMetrics = Object.values(METRIC_DEFINITIONS);
  const categories = ["All", ...Array.from(new Set(allMetrics.map((m) => m.category)))];

  const filtered = allMetrics.filter((m) => {
    if (category !== "All" && m.category !== category) return false;
    if (query.trim() !== "") {
      const q = query.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.definition.toLowerCase().includes(q) ||
        m.formula.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <SectionHeader
        title="Metric Explainability & Analytical Governance"
        description="Complete documentation of every KPI definition, mathematical formula, underlying SQL/table source, reporting window, executive interpretation, and known limitations."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search metrics or formulas..."
            className="w-full pl-8"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((m) => (
          <Card key={m.id}>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <BookOpen className="h-4 w-4 text-blue-700" />
                    {m.name}
                  </CardTitle>
                  <CardDescription className="mt-0.5 font-mono text-[11px]">
                    Source: {m.dataSource}
                  </CardDescription>
                </div>
                <Badge variant="blue">{m.category}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-3 text-xs">
              <p className="leading-relaxed text-slate-800">{m.definition}</p>
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Formula
                </div>
                <code className="mt-0.5 block font-mono text-[11px] font-semibold text-navy-900">
                  {m.formula}
                </code>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Reporting Window
                  </div>
                  <p className="mt-0.5 text-slate-700">{m.reportingWindow}</p>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Interpretation
                  </div>
                  <p className="mt-0.5 text-slate-700">{m.interpretation}</p>
                </div>
              </div>
              <div className="rounded border border-amber-200 bg-amber-50/60 p-2 text-[11px] text-amber-950">
                <span className="font-semibold">Limitations: </span>
                {m.limitations}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
