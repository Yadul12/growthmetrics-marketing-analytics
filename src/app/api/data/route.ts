import { NextRequest, NextResponse } from "next/server";
import { getActiveDataset, resetActiveDataset } from "@/lib/store";

export async function GET() {
  const { dataset, source } = await getActiveDataset();
  return NextResponse.json({ source, dataset });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { action?: string };
    if (body.action === "reset") {
      const dataset = resetActiveDataset();
      return NextResponse.json({
        status: "reset",
        message: "Demo environment restored to original synthetic dataset.",
        counts: {
          campaigns: dataset.campaigns.length,
          leadsRaw: dataset.leads_raw.length,
          opportunities: dataset.opportunities.length,
        },
      });
    }
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
