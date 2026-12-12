import { readStatus } from "@/scan/stores";

/** The Scan's progress, polled by the phone to drive the fill-up animation. */
export async function GET(_request: Request, { params }: RouteContext<"/api/scans/[id]">) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{16}$/.test(id)) return Response.json({ error: "Unknown scan" }, { status: 404 });
  const status = await readStatus(id);
  if (!status) return Response.json({ error: "Unknown scan" }, { status: 404 });
  return Response.json(status, { headers: { "Cache-Control": "no-store" } });
}
