import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
async function forward(req: NextRequest) {
  const url = new URL(
    req.nextUrl.pathname + req.nextUrl.search,
    process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8310",
  );
  const headers = new Headers();
  for (const k of [
    "content-type",
    "origin",
    "x-insightflow",
    "x-business-id",
  ]) {
    const v = req.headers.get(k);
    if (v) headers.set(k, v);
  }
  const session = req.cookies
    .getAll()
    .filter((c) => ["if_access", "if_refresh"].includes(c.name));
  headers.set(
    "cookie",
    session.map((c) => c.name + "=" + encodeURIComponent(c.value)).join("; "),
  );
  if (
    req.method !== "GET" &&
    req.headers.get("origin") !==
      `${req.nextUrl.protocol}//${req.headers.get("host")}`
  )
    return new Response(null, { status: 403 });
  const upstream = await fetch(url, {
    method: req.method,
    headers,
    body: req.method === "GET" ? undefined : await req.text(),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });
  const out = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": upstream.headers.get("content-type") ?? "application/json",
    "X-Request-ID": upstream.headers.get("x-request-id") ?? "",
  });
  for (const cookie of upstream.headers.getSetCookie())
    out.append("Set-Cookie", cookie);
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
export {
  forward as GET,
  forward as POST,
  forward as PATCH,
  forward as DELETE,
  forward as PUT,
};
