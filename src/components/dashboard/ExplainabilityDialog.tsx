"use client";

import React, { useState } from "react";
import { Info, X } from "lucide-react";
import { METRIC_DEFINITIONS } from "@/lib/analytics/explainability";
import { Badge } from "@/components/ui/primitives";

export function ExplainabilityButton({
  metricId,
  className = "",
}: {
  metricId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const meta = METRIC_DEFINITIONS[metricId];
  if (!meta) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={`Explain ${meta.name}`}
        aria-label={`Explain ${meta.name}`}
        className={`inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-900 ${className}`}
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-navy-900">{meta.name}</h4>
                  <Badge variant="blue">{meta.category}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">Metric Calculation &amp; Governance Specification</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <div className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                  Definition
                </div>
                <p className="mt-0.5 leading-relaxed text-slate-800">{meta.definition}</p>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                <div className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                  Formula
                </div>
                <code className="mt-1 block font-mono text-[11px] font-medium text-navy-900">
                  {meta.formula}
                </code>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                    Data Source
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-700">{meta.dataSource}</p>
                </div>
                <div>
                  <div className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                    Reporting Window
                  </div>
                  <p className="mt-0.5 text-slate-700">{meta.reportingWindow}</p>
                </div>
              </div>

              <div>
                <div className="font-semibold uppercase tracking-wider text-slate-500 text-[10px]">
                  Executive Interpretation
                </div>
                <p className="mt-0.5 leading-relaxed text-slate-700">{meta.interpretation}</p>
              </div>

              <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5">
                <div className="font-semibold uppercase tracking-wider text-amber-800 text-[10px]">
                  Common Limitations &amp; Caveats
                </div>
                <p className="mt-0.5 leading-relaxed text-amber-900">{meta.limitations}</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
