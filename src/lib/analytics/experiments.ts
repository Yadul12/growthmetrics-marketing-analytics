import type { BacklogItem, Experiment } from "@/lib/types";
import { normalCdf, roundTo, safeDiv } from "./utils";

export interface ExperimentEvaluation {
  experimentId: string;
  controlRate: number | null;
  treatmentRate: number | null;
  controlRatePct: number | null;
  treatmentRatePct: number | null;
  absoluteDiffPctPts: number | null;
  relativeLiftPct: number | null;
  zScore: number | null;
  pValue: number | null;
  ci95LowPctPts: number | null;
  ci95HighPctPts: number | null;
  sampleSizeSufficient: boolean;
  assumptionsMet: boolean;
  guardrailPassed: boolean;
  guardrailNote: string;
  statisticallySignificant: boolean;
  recommendedVerdict:
    | "Winner (Significant & Guardrail Passed)"
    | "Stopped / Rejected (Guardrail Deteriorated)"
    | "Negative Significant Result"
    | "Inconclusive (Not Significant)"
    | "Underpowered — Continue Collecting Sample"
    | "Not Started";
  warnings: string[];
  requiredSamplePerVariant80Power: number | null;
}

/**
 * Computes required sample size per variant for a two-proportion two-sided z-test
 * at significance level alpha (default 0.05) and power 80% (z_beta = 0.84162).
 */
export function calculateRequiredSampleSize(
  baselineRate: number,
  relativeMde: number,
  alpha = 0.05,
  power = 0.80
): number | null {
  if (baselineRate <= 0 || baselineRate >= 1 || relativeMde <= 0) return null;
  const p1 = baselineRate;
  const p2 = Math.min(0.999, baselineRate * (1 + relativeMde));
  const diff = Math.abs(p2 - p1);
  if (diff === 0) return null;

  const zAlpha = alpha <= 0.01 ? 2.575829 : alpha <= 0.05 ? 1.959964 : 1.644854;
  const zBeta = power >= 0.9 ? 1.281552 : power >= 0.8 ? 0.841621 : 0.524401;
  const pBar = (p1 + p2) / 2;
  const num =
    (zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
      zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) **
    2;
  return Math.ceil(num / (diff * diff));
}

export function evaluateExperiment(exp: Experiment): ExperimentEvaluation {
  const nC = exp.control.exposure;
  const xC = exp.control.conversion;
  const nT = exp.treatment.exposure;
  const xT = exp.treatment.conversion;

  const warnings: string[] = [];

  // Guardrail check
  const gVal = exp.treatment.guardrail_value;
  const gThresh = exp.guardrail_threshold;
  const guardrailPassed =
    exp.guardrail_direction === "higher_is_better"
      ? gVal >= gThresh
      : gVal <= gThresh;

  const guardrailNote = guardrailPassed
    ? `Guardrail healthy (${gVal} vs threshold ${exp.guardrail_direction === "higher_is_better" ? ">=" : "<="} ${gThresh}).`
    : `Guardrail BREACHED: Treatment recorded ${gVal} vs required ${exp.guardrail_direction === "higher_is_better" ? ">=" : "<="} ${gThresh} (Control: ${exp.control.guardrail_value}).`;

  if (!guardrailPassed && nT > 0) {
    warnings.push(guardrailNote);
  }

  const pC = safeDiv(xC, nC);
  const pT = safeDiv(xT, nT);

  if (pC === null || pT === null) {
    return {
      experimentId: exp.experiment_id,
      controlRate: pC,
      treatmentRate: pT,
      controlRatePct: null,
      treatmentRatePct: null,
      absoluteDiffPctPts: null,
      relativeLiftPct: null,
      zScore: null,
      pValue: null,
      ci95LowPctPts: null,
      ci95HighPctPts: null,
      sampleSizeSufficient: false,
      assumptionsMet: false,
      guardrailPassed,
      guardrailNote,
      statisticallySignificant: false,
      recommendedVerdict: "Not Started",
      warnings: ["No exposures recorded yet. Complete traffic split before evaluating."],
      requiredSamplePerVariant80Power: null,
    };
  }

  const absDiff = pT - pC;
  const relLift = safeDiv(absDiff, pC);
  const pooledP = (xC + xT) / (nC + nT);

  // Normal approximation assumptions: expected successes & failures >= 5 in both variants
  const assumptionsMet =
    nC * pooledP >= 5 &&
    nC * (1 - pooledP) >= 5 &&
    nT * pooledP >= 5 &&
    nT * (1 - pooledP) >= 5;

  const sampleSizeSufficient = nC >= exp.min_sample_size && nT >= exp.min_sample_size;

  const sePooled = Math.sqrt(pooledP * (1 - pooledP) * (1 / nC + 1 / nT));
  const seUnpooled = Math.sqrt((pC * (1 - pC)) / nC + (pT * (1 - pT)) / nT);

  const zScore = safeDiv(absDiff, sePooled);
  const pValue = zScore !== null ? 2 * (1 - normalCdf(Math.abs(zScore))) : null;

  const zCrit = 1.959963984540054; // 95% confidence interval
  const ciLow = absDiff - zCrit * seUnpooled;
  const ciHigh = absDiff + zCrit * seUnpooled;

  if (!sampleSizeSufficient) {
    warnings.push(
      `Insufficient sample size: decision rule requires >= ${exp.min_sample_size.toLocaleString()} exposures per variant (Control: ${nC.toLocaleString()}, Treatment: ${nT.toLocaleString()}). Do NOT claim statistical significance or call early.`
    );
  }
  if (!assumptionsMet) {
    warnings.push(
      "Two-proportion z-test normal approximation assumptions are not satisfied (expected successes or failures < 5 in at least one variant)."
    );
  }
  if (!exp.decision_rule || exp.decision_rule.trim().length < 10) {
    warnings.push("Missing pre-specified decision rule; significance cannot be formally declared.");
  }

  // NEVER declare statistical significance unless sample size, assumptions, decision rule, and alpha are all satisfied
  const statisticallySignificant = Boolean(
    sampleSizeSufficient &&
      assumptionsMet &&
      exp.decision_rule.trim().length >= 10 &&
      pValue !== null &&
      pValue < exp.alpha
  );

  let recommendedVerdict: ExperimentEvaluation["recommendedVerdict"];
  if (!guardrailPassed) {
    recommendedVerdict = "Stopped / Rejected (Guardrail Deteriorated)";
  } else if (!sampleSizeSufficient || !assumptionsMet) {
    recommendedVerdict = "Underpowered — Continue Collecting Sample";
  } else if (statisticallySignificant && absDiff > 0) {
    recommendedVerdict = "Winner (Significant & Guardrail Passed)";
  } else if (statisticallySignificant && absDiff < 0) {
    recommendedVerdict = "Negative Significant Result";
  } else {
    recommendedVerdict = "Inconclusive (Not Significant)";
  }

  const reqSample = calculateRequiredSampleSize(pC, 0.20, exp.alpha, 0.80);

  return {
    experimentId: exp.experiment_id,
    controlRate: roundTo(pC, 6),
    treatmentRate: roundTo(pT, 6),
    controlRatePct: roundTo(pC * 100, 2),
    treatmentRatePct: roundTo(pT * 100, 2),
    absoluteDiffPctPts: roundTo(absDiff * 100, 2),
    relativeLiftPct: relLift !== null ? roundTo(relLift * 100, 2) : null,
    zScore: roundTo(zScore, 3),
    pValue: roundTo(pValue, 5),
    ci95LowPctPts: roundTo(ciLow * 100, 2),
    ci95HighPctPts: roundTo(ciHigh * 100, 2),
    sampleSizeSufficient,
    assumptionsMet,
    guardrailPassed,
    guardrailNote,
    statisticallySignificant,
    recommendedVerdict,
    warnings,
    requiredSamplePerVariant80Power: reqSample,
  };
}

/**
 * ICE Prioritization Score = (Expected Impact * Confidence) / Effort
 * Higher Impact & Confidence raise priority; higher Effort (1-10 complexity) lowers priority.
 */
export function computeIceScore(impact: number, confidence: number, effort: number): number {
  if (effort <= 0) return 0;
  return Math.round(((impact * confidence) / effort) * 100) / 100;
}

export function rankBacklog(items: BacklogItem[]): Array<BacklogItem & { ice_score: number }> {
  return items
    .map((item) => ({
      ...item,
      ice_score: computeIceScore(item.expected_impact, item.confidence, item.effort),
    }))
    .sort((a, b) => b.ice_score - a.ice_score);
}
