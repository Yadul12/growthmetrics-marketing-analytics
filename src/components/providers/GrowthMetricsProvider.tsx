"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import rawSyntheticDataset from "@/data/synthetic-dataset.json";
import { getDefaultFilters, getFilterOptions, runFullAnalytics } from "@/lib/analytics/engine";
import type {
  BacklogItem,
  Campaign,
  CohortDimension,
  Experiment,
  FilterState,
  LeadRecord,
  MarketingDataset,
  Opportunity,
  SeoContentRecord,
} from "@/lib/types";

const SEED_DATASET = rawSyntheticDataset as unknown as MarketingDataset;

function cloneSeed(): MarketingDataset {
  return JSON.parse(JSON.stringify(SEED_DATASET)) as MarketingDataset;
}

interface GrowthMetricsContextValue {
  dataset: MarketingDataset;
  filters: FilterState;
  cohortDimension: CohortDimension;
  filterOptions: ReturnType<typeof getFilterOptions>;
  analytics: ReturnType<typeof runFullAnalytics>;
  isModified: boolean;
  updateFilters: (patch: Partial<FilterState>) => void;
  resetFilters: () => void;
  setCohortDimension: (dim: CohortDimension) => void;
  resetDemoDataset: () => Promise<void>;
  addLeads: (rows: LeadRecord[]) => void;
  addCampaigns: (rows: Campaign[]) => void;
  addOpportunities: (rows: Opportunity[]) => void;
  addSeoRecords: (rows: SeoContentRecord[]) => void;
  addExperiment: (exp: Experiment) => void;
  updateExperimentStatus: (id: string, status: Experiment["status"]) => void;
  addBacklogItem: (item: BacklogItem) => void;
  updateBacklogItem: (id: string, patch: Partial<BacklogItem>) => void;
}

const GrowthMetricsContext = createContext<GrowthMetricsContextValue | null>(null);

export function GrowthMetricsProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = useState<MarketingDataset>(() => cloneSeed());
  const [filters, setFilters] = useState<FilterState>(() => getDefaultFilters(SEED_DATASET));
  const [cohortDimension, setCohortDimension] = useState<CohortDimension>("acquisition_month");
  const [isModified, setIsModified] = useState(false);

  const filterOptions = useMemo(() => getFilterOptions(dataset), [dataset]);
  const analytics = useMemo(
    () => runFullAnalytics(dataset, filters, cohortDimension),
    [dataset, filters, cohortDimension]
  );

  const updateFilters = useCallback((patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(getDefaultFilters(dataset));
  }, [dataset]);

  const resetDemoDataset = useCallback(async () => {
    const fresh = cloneSeed();
    setDataset(fresh);
    setFilters(getDefaultFilters(fresh));
    setIsModified(false);
    try {
      await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
    } catch {
      // Local reset already completed
    }
  }, []);

  const addLeads = useCallback((rows: LeadRecord[]) => {
    setDataset((ds) => ({ ...ds, leads_raw: [...ds.leads_raw, ...rows] }));
    setIsModified(true);
  }, []);

  const addCampaigns = useCallback((rows: Campaign[]) => {
    setDataset((ds) => ({ ...ds, campaigns: [...ds.campaigns, ...rows] }));
    setIsModified(true);
  }, []);

  const addOpportunities = useCallback((rows: Opportunity[]) => {
    setDataset((ds) => ({ ...ds, opportunities: [...ds.opportunities, ...rows] }));
    setIsModified(true);
  }, []);

  const addSeoRecords = useCallback((rows: SeoContentRecord[]) => {
    setDataset((ds) => ({ ...ds, seo_content: [...ds.seo_content, ...rows] }));
    setIsModified(true);
  }, []);

  const addExperiment = useCallback((exp: Experiment) => {
    setDataset((ds) => ({ ...ds, experiments: [exp, ...ds.experiments] }));
    setIsModified(true);
  }, []);

  const updateExperimentStatus = useCallback((id: string, status: Experiment["status"]) => {
    setDataset((ds) => ({
      ...ds,
      experiments: ds.experiments.map((e) =>
        e.experiment_id === id ? { ...e, status } : e
      ),
    }));
    setIsModified(true);
  }, []);

  const addBacklogItem = useCallback((item: BacklogItem) => {
    setDataset((ds) => ({
      ...ds,
      experiment_backlog: [item, ...ds.experiment_backlog],
    }));
    setIsModified(true);
  }, []);

  const updateBacklogItem = useCallback((id: string, patch: Partial<BacklogItem>) => {
    setDataset((ds) => ({
      ...ds,
      experiment_backlog: ds.experiment_backlog.map((b) =>
        b.backlog_id === id ? { ...b, ...patch } : b
      ),
    }));
    setIsModified(true);
  }, []);

  const value = useMemo<GrowthMetricsContextValue>(
    () => ({
      dataset,
      filters,
      cohortDimension,
      filterOptions,
      analytics,
      isModified,
      updateFilters,
      resetFilters,
      setCohortDimension,
      resetDemoDataset,
      addLeads,
      addCampaigns,
      addOpportunities,
      addSeoRecords,
      addExperiment,
      updateExperimentStatus,
      addBacklogItem,
      updateBacklogItem,
    }),
    [
      dataset,
      filters,
      cohortDimension,
      filterOptions,
      analytics,
      isModified,
      updateFilters,
      resetFilters,
      resetDemoDataset,
      addLeads,
      addCampaigns,
      addOpportunities,
      addSeoRecords,
      addExperiment,
      updateExperimentStatus,
      addBacklogItem,
      updateBacklogItem,
    ]
  );

  return (
    <GrowthMetricsContext.Provider value={value}>
      {children}
    </GrowthMetricsContext.Provider>
  );
}

export function useGrowthMetrics() {
  const ctx = useContext(GrowthMetricsContext);
  if (!ctx) {
    throw new Error("useGrowthMetrics must be used within GrowthMetricsProvider");
  }
  return ctx;
}
