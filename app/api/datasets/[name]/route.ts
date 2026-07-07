import { isSafeName, readDataset } from "@/lib/csv";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/datasets/[name]">,
) {
  const { name } = await ctx.params;
  const decoded = decodeURIComponent(name);

  if (!isSafeName(decoded)) {
    return Response.json({ error: "Invalid dataset name" }, { status: 400 });
  }

  try {
    const dataset = await readDataset(decoded);
    return Response.json(dataset);
  } catch {
    return Response.json({ error: "Dataset not found" }, { status: 404 });
  }
}
