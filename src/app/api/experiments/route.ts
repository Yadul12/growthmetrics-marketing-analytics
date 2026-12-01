import { NextRequest, NextResponse } from "next/server";
import { evaluateExperiment, rankBacklog } from "@/lib/analytics/experiments";
import { getActiveDataset, mutateActiveDataset } from "@/lib/store";
import type { BacklogItem, Experiment } from "@/lib/types";

export async function GET() {
  const { dataset } = await getActiveDataset();
  return NextResponse.json({
    experiments: dataset.experiments.map((experiment) => ({
      experiment,
      evaluation: evaluateExperiment(experiment),
    })),
    backlog: rankBacklog(dataset.experiment_backlog),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as
      | { type: "experiment"; item: Experiment }
      | { type: "backlog"; item: BacklogItem };

    if (body.type === "experiment" && body.item) {
      mutateActiveDataset((ds) => ({
        ...ds,
        experiments: [body.item, ...ds.experiments],
      }));
      return NextResponse.json({
        status: "created",
        evaluation: evaluateExperiment(body.item),
      });
    }

    if (body.type === "backlog" && body.item) {
      mutateActiveDataset((ds) => ({
        ...ds,
        experiment_backlog: [body.item, ...ds.experiment_backlog],
      }));
      return NextResponse.json({ status: "created", item: body.item });
    }

    return NextResponse.json({ error: "Invalid experiment payload" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to save experiment" }, { status: 400 });
  }
}
