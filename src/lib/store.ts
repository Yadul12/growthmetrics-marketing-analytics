import rawSyntheticDataset from "@/data/synthetic-dataset.json";
import type { MarketingDataset } from "@/lib/types";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

const SEED_DATASET = rawSyntheticDataset as unknown as MarketingDataset;

function cloneDataset(ds: MarketingDataset): MarketingDataset {
  return JSON.parse(JSON.stringify(ds)) as MarketingDataset;
}

// Server-side resettable in-memory demo store (falls back cleanly when Supabase is not connected)
let activeDataset: MarketingDataset = cloneDataset(SEED_DATASET);

export function getSeedDataset(): MarketingDataset {
  return cloneDataset(SEED_DATASET);
}

export async function getActiveDataset(): Promise<{
  dataset: MarketingDataset;
  source: "supabase" | "synthetic_demo";
}> {
  if (isSupabaseConfigured) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const [
          { data: campaigns },
          { data: leads_raw },
          { data: touchpoints },
          { data: opportunities },
          { data: traffic_metrics },
          { data: experiment_backlog },
          { data: seo_content },
        ] = await Promise.all([
          supabase.from("campaigns").select("*"),
          supabase.from("leads_raw").select("*"),
          supabase.from("touchpoints").select("*"),
          supabase.from("opportunities").select("*"),
          supabase.from("traffic_metrics").select("*"),
          supabase.from("experiment_backlog").select("*"),
          supabase.from("seo_content_performance").select("*"),
        ]);

        if (campaigns && campaigns.length > 0 && leads_raw && leads_raw.length > 0) {
          return {
            source: "supabase",
            dataset: {
              ...cloneDataset(SEED_DATASET),
              campaigns: campaigns as MarketingDataset["campaigns"],
              leads_raw: leads_raw as MarketingDataset["leads_raw"],
              touchpoints: (touchpoints ?? []) as MarketingDataset["touchpoints"],
              opportunities: (opportunities ?? []) as MarketingDataset["opportunities"],
              traffic_metrics: (traffic_metrics ?? []) as MarketingDataset["traffic_metrics"],
              experiment_backlog: (experiment_backlog ?? SEED_DATASET.experiment_backlog) as MarketingDataset["experiment_backlog"],
              seo_content: (seo_content ?? SEED_DATASET.seo_content) as MarketingDataset["seo_content"],
            },
          };
        }
      } catch {
        // Gracefully fall back to synthetic dataset if Supabase tables are not seeded yet
      }
    }
  }

  return {
    dataset: activeDataset,
    source: "synthetic_demo",
  };
}

export function mutateActiveDataset(updater: (ds: MarketingDataset) => MarketingDataset): MarketingDataset {
  activeDataset = updater(activeDataset);
  return activeDataset;
}

export function resetActiveDataset(): MarketingDataset {
  activeDataset = cloneDataset(SEED_DATASET);
  return activeDataset;
}
