import { probe } from "@/services/status";

export const dynamic = "force-dynamic";

export async function GET() {
  const backend = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8310";
  const checks = await probe(new URL("/ready", backend).href);
  return Response.json(checks, {
    status: checks?.status === "ready" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
