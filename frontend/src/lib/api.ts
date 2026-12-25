export class ApiError extends Error {
  constructor(public status: number) {
    super("Request failed");
  }
}
let rotation: Promise<Response> | undefined;
export async function request(
  path: string,
  business = "",
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const run = () =>
    fetch("/api/v1/" + path, {
      method,
      cache: "no-store",
      headers: {
        "x-insightflow": "1",
        "x-business-id": business,
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  let r = await run();
  if (r.status === 401 && !path.startsWith("auth/")) {
    rotation ??= fetch("/api/v1/auth/refresh", {
      method: "POST",
      headers: { "x-insightflow": "1" },
    }).finally(() => {
      rotation = undefined;
    });
    const result = await rotation;
    if (result.ok) r = await run();
    else if (path !== "businesses")
      window.dispatchEvent(new Event("session-ended"));
  }
  if (!r.ok) throw new ApiError(r.status);
  return r;
}
export async function api<T>(...args: Parameters<typeof request>): Promise<T> {
  const res = await request(...args);
  return res.status === 204 ? (undefined as T) : res.json();
}
