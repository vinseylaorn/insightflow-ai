import { readiness, type Readiness } from "@/types/status";

export async function probe(url: string): Promise<Readiness | null> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    const payload = readiness.parse(await response.json());
    return response.status === (payload.status === "ready" ? 200 : 503)
      ? payload
      : null;
  } catch {
    return null;
  }
}
