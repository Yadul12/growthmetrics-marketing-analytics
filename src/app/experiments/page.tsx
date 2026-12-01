"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  FlaskConical,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import {
  calculateRequiredSampleSize,
} from "@/lib/analytics/experiments";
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
import type { Experiment, ExperimentCategory, ExperimentStatus } from "@/lib/types";
import { formatNumber, formatPercent } from "@/lib/analytics/utils";

const CATEGORIES: ExperimentCategory[] = [
  "Landing page headlines",
  "Calls to action",
  "Email subject lines",
  "Messaging",
  "Forms",
  "Campaign creatives",
];

const STATUSES: ExperimentStatus[] = [
  "Planned",
  "Running",
  "Completed",
  "Inconclusive",
  "Winner",
  "Stopped",
];

function statusBadgeVariant(status: ExperimentStatus) {
  switch (status) {
    case "Winner":
      return "success" as const;
    case "Running":
      return "blue" as const;
    case "Stopped":
      return "danger" as const;
    case "Inconclusive":
      return "warning" as const;
    case "Completed":
      return "navy" as const;
    default:
      return "default" as const;
  }
}

export default function ExperimentsLabPage() {
  const { analytics, addExperiment, updateExperimentStatus } = useGrowthMetrics();
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);

  // Interactive Sample Size Calculator state
  const [calcBaseline, setCalcBaseline] = useState(4.0);
  const [calcMde, setCalcMde] = useState(20);
  const [calcAlpha, setCalcAlpha] = useState(0.05);
  const requiredN = useMemo(
    () => calculateRequiredSampleSize(calcBaseline / 100, calcMde / 100, calcAlpha, 0.80),
    [calcBaseline, calcMde, calcAlpha]
  );

  // Create New Experiment form state
  const [form, setForm] = useState({
    name: "",
    category: "Landing page headlines" as ExperimentCategory,
    hypothesis: "",
    primary_metric: "Demo Request Conversion Rate",
    guardrail_metric: "MQL Qualification Rate (>= 45%)",
    guardrail_direction: "higher_is_better" as "higher_is_better" | "lower_is_better",
    guardrail_threshold: "0.45",
    audience: "Enterprise B2B Paid & Organic Visitors",
    decision_rule: "Two-sided z-test p < 0.05, min 1,000 exposures/variant, guardrail >= 45%.",
    min_sample_size: "1000",
    control_label: "Current Control",
    control_exposure: "1200",
    control_conversion: "48",
    control_guardrail: "0.52",
    treatment_label: "New Treatment",
    treatment_exposure: "1220",
    treatment_conversion: "72",
    treatment_guardrail: "0.51",
    status: "Running" as ExperimentStatus,
  });

  const filtered = analytics.experiments.filter(({ experiment }) => {
    if (statusFilter !== "All" && experiment.status !== statusFilter) return false;
    if (categoryFilter !== "All" && experiment.category !== categoryFilter) return false;
    return true;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.hypothesis.trim()) return;
    const newExp: Experiment = {
      experiment_id: `EXP-${String(analytics.experiments.length + 1).padStart(3, "0")}`,
      name: form.name.trim(),
      category: form.category,
      hypothesis: form.hypothesis.trim(),
      primary_metric: form.primary_metric.trim(),
      guardrail_metric: form.guardrail_metric.trim(),
      guardrail_direction: form.guardrail_direction,
      guardrail_threshold: Number(form.guardrail_threshold) || 0,
      audience: form.audience.trim(),
      decision_rule: form.decision_rule.trim(),
      min_sample_size: Math.max(50, Number(form.min_sample_size) || 500),
      alpha: 0.05,
      status: form.status,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: null,
      control: {
        variant: "Control",
        variant_label: form.control_label.trim(),
        exposure: Math.max(0, Number(form.control_exposure) || 0),
        conversion: Math.max(0, Number(form.control_conversion) || 0),
        guardrail_value: Number(form.control_guardrail) || 0,
      },
      treatment: {
        variant: "Treatment",
        variant_label: form.treatment_label.trim(),
        exposure: Math.max(0, Number(form.treatment_exposure) || 0),
        conversion: Math.max(0, Number(form.treatment_conversion) || 0),
        guardrail_value: Number(form.treatment_guardrail) || 0,
      },
      is_synthetic: false,
    };
    addExperiment(newExp);
    setModalOpen(false);
    setForm((prev) => ({ ...prev, name: "", hypothesis: "" }));
  };

  return (
    <div>
      <SectionHeader
        title="A/B Testing & Experimentation Lab"
        description="Rigorous two-proportion hypothesis testing with pre-specified decision rules, 95% confidence intervals, guardrail monitoring, and sample-size power checks."
        actions={
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Experiment
          </Button>
        }
      />

      {/* Interactive Power & Sample Size Calculator */}
      <Card className="mb-5 border-navy-200 bg-navy-50/40">
        <CardContent className="p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-navy-900">
            <Calculator className="h-4 w-4 text-blue-700" />
            Pre-Experiment Power &amp; Required Sample Size Calculator (80% Statistical Power)
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Baseline Conversion Rate (%)
              </span>
              <TextInput
                type="number"
                step="0.1"
                min="0.1"
                max="95"
                value={calcBaseline}
                onChange={(e) => setCalcBaseline(Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Minimum Detectable Relative Lift (%)
              </span>
              <TextInput
                type="number"
                step="1"
                min="2"
                max="200"
                value={calcMde}
                onChange={(e) => setCalcMde(Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Significance Level (α)
              </span>
              <SelectInput
                value={String(calcAlpha)}
                onChange={(e) => setCalcAlpha(Number(e.target.value))}
              >
                <option value="0.01">0.01 (99% Confidence)</option>
                <option value="0.05">0.05 (95% Confidence)</option>
                <option value="0.10">0.10 (90% Confidence)</option>
              </SelectInput>
            </label>
            <div className="flex flex-col justify-center rounded-md border border-slate-200 bg-white px-3 py-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Required Sample / Variant
              </span>
              <span className="font-mono text-lg font-bold text-navy-900">
                {requiredN !== null ? `${formatNumber(requiredN)} / arm` : "N/A"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses ({analytics.experiments.length})</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories (6)</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectInput>
      </div>

      {/* Experiment Cards */}
      <div className="space-y-4">
        {filtered.map(({ experiment: exp, evaluation: ev }) => (
          <Card key={exp.experiment_id}>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {exp.experiment_id}
                    </span>
                    <CardTitle className="text-base">{exp.name}</CardTitle>
                    <Badge variant={statusBadgeVariant(exp.status)}>{exp.status}</Badge>
                    <Badge variant="outline">{exp.category}</Badge>
                  </div>
                  <CardDescription className="mt-1">
                    Audience: {exp.audience} · Window: {exp.start_date} → {exp.end_date ?? "Active"}
                  </CardDescription>
                </div>

                <SelectInput
                  value={exp.status}
                  onChange={(e) =>
                    updateExperimentStatus(exp.experiment_id, e.target.value as ExperimentStatus)
                  }
                  aria-label="Update experiment status"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      Status: {s}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {/* Hypothesis, Primary Metric, Guardrail, Decision Rule */}
              <div className="mb-4 grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs md:grid-cols-2">
                <div>
                  <span className="font-semibold text-navy-900">Hypothesis: </span>
                  <span className="text-slate-700">{exp.hypothesis}</span>
                </div>
                <div>
                  <span className="font-semibold text-navy-900">Decision Rule: </span>
                  <span className="text-slate-700">{exp.decision_rule}</span>
                </div>
                <div>
                  <span className="font-semibold text-navy-900">Primary Metric: </span>
                  <span className="text-slate-700">{exp.primary_metric}</span>
                </div>
                <div>
                  <span className="font-semibold text-navy-900">Guardrail Metric: </span>
                  <span className={ev.guardrailPassed ? "text-emerald-800" : "font-semibold text-red-700"}>
                    {exp.guardrail_metric} — {ev.guardrailNote}
                  </span>
                </div>
              </div>

              {/* Warnings for insufficient sample size or guardrail failure */}
              {ev.warnings.length > 0 ? (
                <div className="mb-4 space-y-1.5">
                  {ev.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-2 rounded-md border p-2.5 text-xs ${
                        !ev.guardrailPassed
                          ? "border-red-200 bg-red-50 text-red-900"
                          : "border-amber-200 bg-amber-50 text-amber-950"
                      }`}
                    >
                      {!ev.guardrailPassed ? (
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      )}
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Variant Comparison + Statistical Outputs */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="overflow-x-auto lg:col-span-7">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        <th className="px-2.5 py-2">Variant</th>
                        <th className="px-2.5 py-2 text-right">Exposure (n)</th>
                        <th className="px-2.5 py-2 text-right">Conversions</th>
                        <th className="px-2.5 py-2 text-right">Conv. Rate</th>
                        <th className="px-2.5 py-2 text-right">Guardrail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      <tr>
                        <td className="px-2.5 py-2 font-sans">
                          <span className="font-semibold text-navy-900">Control:</span>{" "}
                          <span className="text-slate-600">{exp.control.variant_label}</span>
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          {formatNumber(exp.control.exposure)}
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          {formatNumber(exp.control.conversion)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold">
                          {formatPercent(ev.controlRatePct, 2)}
                        </td>
                        <td className="px-2.5 py-2 text-right">{exp.control.guardrail_value}</td>
                      </tr>
                      <tr>
                        <td className="px-2.5 py-2 font-sans">
                          <span className="font-semibold text-blue-800">Treatment:</span>{" "}
                          <span className="text-slate-600">{exp.treatment.variant_label}</span>
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          {formatNumber(exp.treatment.exposure)}
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          {formatNumber(exp.treatment.conversion)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold text-blue-800">
                          {formatPercent(ev.treatmentRatePct, 2)}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-semibold ${
                            ev.guardrailPassed ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {exp.treatment.guardrail_value}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Statistical Summary Panel */}
                <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-white p-3 text-xs lg:col-span-5">
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      Absolute Diff
                    </div>
                    <div className="font-mono text-sm font-semibold text-navy-900">
                      {ev.absoluteDiffPctPts !== null
                        ? `${ev.absoluteDiffPctPts > 0 ? "+" : ""}${ev.absoluteDiffPctPts.toFixed(2)} pp`
                        : "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      Relative Lift
                    </div>
                    <div
                      className={`font-mono text-sm font-semibold ${
                        (ev.relativeLiftPct ?? 0) >= 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {formatPercent(ev.relativeLiftPct, 1, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      95% Confidence Interval
                    </div>
                    <div className="font-mono text-xs font-medium text-slate-800">
                      {ev.ci95LowPctPts !== null && ev.ci95HighPctPts !== null
                        ? `[${ev.ci95LowPctPts.toFixed(2)}pp, ${ev.ci95HighPctPts.toFixed(2)}pp]`
                        : "N/A"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      Two-Prop z-Test
                    </div>
                    <div className="font-mono text-xs font-medium text-slate-800">
                      {ev.pValue !== null ? `p = ${ev.pValue.toFixed(4)} (z = ${ev.zScore})` : "N/A"}
                    </div>
                  </div>
                  <div className="col-span-2 mt-1 flex items-center justify-between border-t border-slate-100 pt-2">
                    <span className="flex items-center gap-1 font-semibold text-navy-900">
                      {ev.statisticallySignificant && ev.guardrailPassed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <FlaskConical className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      {ev.recommendedVerdict}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create New Experiment Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-navy-900">
                Register New Growth A/B Experiment
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Experiment Name *</span>
                  <TextInput
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Enterprise Demo CTA Color & Proof Copy"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Category</span>
                  <SelectInput
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ExperimentCategory })
                    }
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </SelectInput>
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Hypothesis *</span>
                <TextInput
                  required
                  value={form.hypothesis}
                  onChange={(e) => setForm({ ...form, hypothesis: e.target.value })}
                  placeholder="What change is being tested and why?"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Primary Metric</span>
                  <TextInput
                    value={form.primary_metric}
                    onChange={(e) => setForm({ ...form, primary_metric: e.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Guardrail Metric</span>
                  <TextInput
                    value={form.guardrail_metric}
                    onChange={(e) => setForm({ ...form, guardrail_metric: e.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-slate-700">Min Sample / Variant</span>
                  <TextInput
                    type="number"
                    value={form.min_sample_size}
                    onChange={(e) => setForm({ ...form, min_sample_size: e.target.value })}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">Pre-Specified Decision Rule</span>
                <TextInput
                  value={form.decision_rule}
                  onChange={(e) => setForm({ ...form, decision_rule: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="space-y-2">
                  <div className="font-semibold text-navy-900">Control Variant</div>
                  <TextInput
                    value={form.control_label}
                    onChange={(e) => setForm({ ...form, control_label: e.target.value })}
                    placeholder="Control label"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput
                      type="number"
                      value={form.control_exposure}
                      onChange={(e) => setForm({ ...form, control_exposure: e.target.value })}
                      placeholder="Exposures"
                    />
                    <TextInput
                      type="number"
                      value={form.control_conversion}
                      onChange={(e) => setForm({ ...form, control_conversion: e.target.value })}
                      placeholder="Conversions"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="font-semibold text-blue-800">Treatment Variant</div>
                  <TextInput
                    value={form.treatment_label}
                    onChange={(e) => setForm({ ...form, treatment_label: e.target.value })}
                    placeholder="Treatment label"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput
                      type="number"
                      value={form.treatment_exposure}
                      onChange={(e) => setForm({ ...form, treatment_exposure: e.target.value })}
                      placeholder="Exposures"
                    />
                    <TextInput
                      type="number"
                      value={form.treatment_conversion}
                      onChange={(e) => setForm({ ...form, treatment_conversion: e.target.value })}
                      placeholder="Conversions"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save &amp; Evaluate Experiment
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
