"use client";

import React, { useState } from "react";
import { Copy, Download, FileCheck2, Plus, X } from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { ExplainabilityButton } from "@/components/dashboard/ExplainabilityDialog";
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
  TextInput,
} from "@/components/ui/primitives";
import { computeIceScore } from "@/lib/analytics/experiments";
import { toCsvString } from "@/lib/analytics/utils";
import { ALL_CHANNELS, type BacklogItem } from "@/lib/types";

export default function ExperimentBacklogPage() {
  const { analytics, addBacklogItem, updateBacklogItem } = useGrowthMetrics();
  const [statusFilter, setStatusFilter] = useState("All");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [newForm, setNewForm] = useState({
    title: "",
    channel: "Search",
    hypothesis: "",
    expected_impact: 8,
    confidence: 7,
    effort: 3,
    next_action: "",
  });

  const ranked = analytics.backlog.filter((item) =>
    statusFilter === "All" ? true : item.status === statusFilter
  );

  const summaryText = ranked
    .map(
      (b, idx) =>
        `${idx + 1}. [${b.backlog_id}] ${b.title} (${b.channel} | ICE: ${b.ice_score} | Status: ${b.status})\n   Hypothesis: ${b.hypothesis}\n   Result: ${b.result ?? "Pending"}\n   Learning: ${b.learning ?? "Pending"}\n   Next Action: ${b.next_action ?? "TBD"}`
    )
    .join("\n\n");

  const handleExportCsv = () => {
    const csv = toCsvString(
      [
        "backlog_id",
        "title",
        "channel",
        "hypothesis",
        "expected_impact",
        "confidence",
        "effort",
        "ice_score",
        "status",
        "start_date",
        "end_date",
        "result",
        "learning",
        "next_action",
      ],
      ranked as unknown as Array<Record<string, unknown>>
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "growthmetrics-experiment-backlog.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.title.trim() || !newForm.hypothesis.trim()) return;
    const item: BacklogItem = {
      backlog_id: `BKL-${String(analytics.backlog.length + 1).padStart(3, "0")}`,
      title: newForm.title.trim(),
      channel: newForm.channel,
      hypothesis: newForm.hypothesis.trim(),
      expected_impact: newForm.expected_impact,
      confidence: newForm.confidence,
      effort: newForm.effort,
      status: "Prioritized",
      start_date: null,
      end_date: null,
      result: null,
      learning: null,
      next_action: newForm.next_action.trim() || "Scope experiment & power analysis.",
      is_synthetic: false,
    };
    addBacklogItem(item);
    setModalOpen(false);
    setNewForm({
      title: "",
      channel: "Search",
      hypothesis: "",
      expected_impact: 8,
      confidence: 7,
      effort: 3,
      next_action: "",
    });
  };

  return (
    <div>
      <SectionHeader
        title="Growth Experiment Tracker & ICE Backlog"
        description="Prioritize growth hypotheses by ICE score ((Impact × Confidence) / Effort), track test outcomes, archive learnings, and generate executive experiment summaries."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setSummaryOpen(!summaryOpen)}>
              <FileCheck2 className="h-3.5 w-3.5" />
              {summaryOpen ? "Hide Summary" : "Generate Summary"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Hypothesis
            </Button>
          </>
        }
      />

      {summaryOpen ? (
        <Card className="mb-5 border-navy-200 bg-navy-50/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Generated Experiment Portfolio Summary</CardTitle>
              <CardDescription>
                Structured learning digest ranked by ICE priority for weekly growth reviews
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(summaryText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied!" : "Copy Text"}
            </Button>
          </CardHeader>
          <CardContent>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-800">
              {summaryText}
            </pre>
          </CardContent>
        </Card>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Backlog Statuses ({analytics.backlog.length})</option>
            {["Prioritized", "Planned", "Running", "Shipped", "Completed", "Stopped", "Backlog"].map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </SelectInput>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            ICE = (Impact × Confidence) / Effort
            <ExplainabilityButton metricId="ice_score" />
          </span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Prioritized Experiment Backlog</CardTitle>
          <CardDescription>
            Edit Impact, Confidence, or Effort inline to re-rank growth priorities instantaneously
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-2.5 py-2.5">Rank / Experiment</th>
                  <th className="px-2.5 py-2.5">Channel</th>
                  <th className="px-2 py-2.5 text-center">Impact</th>
                  <th className="px-2 py-2.5 text-center">Conf.</th>
                  <th className="px-2 py-2.5 text-center">Effort</th>
                  <th className="px-2.5 py-2.5 text-right">ICE</th>
                  <th className="px-2.5 py-2.5">Dates / Status</th>
                  <th className="px-2.5 py-2.5">Result, Learning &amp; Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ranked.map((item, idx) => (
                  <tr key={item.backlog_id} className="align-top hover:bg-slate-50/70">
                    <td className="max-w-[260px] px-2.5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-navy-900">{item.title}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-600">
                        {item.hypothesis}
                      </p>
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-700">{item.channel}</td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={item.expected_impact}
                        onChange={(e) =>
                          updateBacklogItem(item.backlog_id, {
                            expected_impact: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-12 rounded border border-slate-200 px-1.5 py-1 text-center font-mono text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={item.confidence}
                        onChange={(e) =>
                          updateBacklogItem(item.backlog_id, {
                            confidence: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-12 rounded border border-slate-200 px-1.5 py-1 text-center font-mono text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={item.effort}
                        onChange={(e) =>
                          updateBacklogItem(item.backlog_id, {
                            effort: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-12 rounded border border-slate-200 px-1.5 py-1 text-center font-mono text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-sm font-bold text-navy-900">
                      {item.ice_score.toFixed(1)}
                    </td>
                    <td className="px-2.5 py-2.5">
                      <Badge
                        variant={
                          item.status === "Shipped"
                            ? "success"
                            : item.status === "Stopped"
                            ? "danger"
                            : item.status === "Running"
                            ? "blue"
                            : "default"
                        }
                      >
                        {item.status}
                      </Badge>
                      <div className="mt-1 font-mono text-[10px] text-slate-500">
                        {item.start_date ? `${item.start_date} → ${item.end_date ?? "Open"}` : "Unscheduled"}
                      </div>
                    </td>
                    <td className="max-w-[300px] space-y-1 px-2.5 py-2.5 text-[11px] text-slate-700">
                      {item.result ? (
                        <div>
                          <span className="font-semibold text-navy-900">Result:</span> {item.result}
                        </div>
                      ) : null}
                      {item.learning ? (
                        <div>
                          <span className="font-semibold text-navy-900">Learning:</span>{" "}
                          {item.learning}
                        </div>
                      ) : null}
                      {item.next_action ? (
                        <div>
                          <span className="font-semibold text-blue-800">Next:</span>{" "}
                          {item.next_action}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add Backlog Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-navy-900">Add Growth Experiment Idea</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Title *</span>
                <TextInput
                  required
                  value={newForm.title}
                  onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Channel</span>
                <SelectInput
                  value={newForm.channel}
                  onChange={(e) => setNewForm({ ...newForm, channel: e.target.value })}
                >
                  {ALL_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </SelectInput>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Hypothesis *</span>
                <TextInput
                  required
                  value={newForm.hypothesis}
                  onChange={(e) => setNewForm({ ...newForm, hypothesis: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Impact (1–10)</span>
                  <TextInput
                    type="number"
                    min={1}
                    max={10}
                    value={newForm.expected_impact}
                    onChange={(e) =>
                      setNewForm({ ...newForm, expected_impact: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Confidence (1–10)</span>
                  <TextInput
                    type="number"
                    min={1}
                    max={10}
                    value={newForm.confidence}
                    onChange={(e) =>
                      setNewForm({ ...newForm, confidence: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Effort (1–10)</span>
                  <TextInput
                    type="number"
                    min={1}
                    max={10}
                    value={newForm.effort}
                    onChange={(e) => setNewForm({ ...newForm, effort: Number(e.target.value) })}
                  />
                </label>
              </div>
              <div className="rounded bg-slate-50 px-3 py-2 font-mono text-xs text-navy-900">
                Computed ICE Score:{" "}
                <span className="font-bold">
                  {computeIceScore(
                    newForm.expected_impact,
                    newForm.confidence,
                    newForm.effort
                  ).toFixed(2)}
                </span>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Next Action</span>
                <TextInput
                  value={newForm.next_action}
                  onChange={(e) => setNewForm({ ...newForm, next_action: e.target.value })}
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Add to Backlog
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
