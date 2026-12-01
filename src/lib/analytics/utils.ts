import type { LeadRecord } from "@/lib/types";

export function safeDiv(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

export function safePct(numerator: number, denominator: number): number | null {
  const ratio = safeDiv(numerator, denominator);
  if (ratio === null) return null;
  return ratio * 100;
}

export function roundTo(val: number | null, digits = 2): number | null {
  if (val === null || !Number.isFinite(val)) return null;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export function formatCurrency(val: number | null | undefined, compact = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "N/A";
  if (compact) {
    const abs = Math.abs(val);
    const sign = val < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Math.abs(val) >= 1000 ? 0 : 2,
  }).format(val);
}

export function formatNumber(val: number | null | undefined, digits = 0): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "N/A";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(val);
}

export function formatPercent(val: number | null | undefined, digits = 1, signed = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "N/A";
  const prefix = signed && val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(digits)}%`;
}

export function parseDateMs(value: string | null | undefined): number | null {
  if (!value || value.trim() === "") return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

export function daysBetween(startIso: string | null, endIso: string | null): number | null {
  const s = parseDateMs(startIso);
  const e = parseDateMs(endIso);
  if (s === null || e === null || e < s) return null;
  return (e - s) / 86_400_000;
}

export function toIsoWeekStart(isoDate: string): string {
  const ms = parseDateMs(isoDate);
  if (ms === null) return isoDate.slice(0, 10);
  const d = new Date(ms);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7; // Monday=0
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

export function toMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

/**
 * Deduplicates raw leads by unique lead_id (keeping the earliest creation_date)
 * and nullifies chronologically impossible stage timestamps so downstream
 * funnel/cohort metrics never miscount repeated activities or invalid dates.
 */
export function deduplicateLeads(rawLeads: LeadRecord[]): {
  cleanLeads: LeadRecord[];
  duplicateCount: number;
  sanitizedTimestampCount: number;
} {
  const sorted = [...rawLeads].sort((a, b) => {
    const idCmp = a.lead_id.localeCompare(b.lead_id);
    if (idCmp !== 0) return idCmp;
    const aMs = parseDateMs(a.creation_date) ?? Number.MAX_SAFE_INTEGER;
    const bMs = parseDateMs(b.creation_date) ?? Number.MAX_SAFE_INTEGER;
    return aMs - bMs;
  });

  const seen = new Set<string>();
  const cleanLeads: LeadRecord[] = [];
  let duplicateCount = 0;
  let sanitizedTimestampCount = 0;

  for (const row of sorted) {
    if (seen.has(row.lead_id)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(row.lead_id);

    const cMs = parseDateMs(row.creation_date);
    let mqlDate = row.mql_date;
    let sqlDate = row.sql_date;
    let oppDate = row.opportunity_date;
    let custDate = row.customer_conversion_date;

    const mMs = parseDateMs(mqlDate);
    if (mMs !== null && cMs !== null && mMs < cMs) {
      mqlDate = null;
      sanitizedTimestampCount += 1;
    }

    const validMMs = parseDateMs(mqlDate);
    const refSql = validMMs ?? cMs;
    const sMs = parseDateMs(sqlDate);
    if (sMs !== null && refSql !== null && sMs < refSql) {
      sqlDate = null;
      sanitizedTimestampCount += 1;
    }

    const validSMs = parseDateMs(sqlDate);
    const refOpp = validSMs ?? cMs;
    const oMs = parseDateMs(oppDate);
    if (oMs !== null && refOpp !== null && oMs < refOpp) {
      oppDate = null;
      sanitizedTimestampCount += 1;
    }

    const validOMs = parseDateMs(oppDate);
    const refCust = validOMs ?? cMs;
    const wMs = parseDateMs(custDate);
    if (wMs !== null && refCust !== null && wMs < refCust) {
      custDate = null;
      sanitizedTimestampCount += 1;
    }

    cleanLeads.push({
      ...row,
      mql_date: mqlDate,
      sql_date: sqlDate,
      opportunity_date: oppDate,
      customer_conversion_date: custDate,
    });
  }

  return { cleanLeads, duplicateCount, sanitizedTimestampCount };
}

/** Standard normal CDF using Abramowitz & Stegun erf approximation (error < 1.5e-7). */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function toCsvString(headers: string[], rows: Array<Record<string, unknown>>): string {
  const escapeCell = (val: unknown): string => {
    if (val === null || val === undefined) return "";
    const str = String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => escapeCell(r[h])).join(","));
  }
  return lines.join("\n");
}
