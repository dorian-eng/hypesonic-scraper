import { listDatasets } from "@/lib/csv";

// Reads the filesystem, so it must run per-request rather than being prerendered.
export const dynamic = "force-dynamic";

export async function GET() {
  const datasets = await listDatasets();
  return Response.json({ datasets });
}
