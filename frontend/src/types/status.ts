import { z } from "zod";

const check = z.enum(["ok", "unavailable"]);
export const readiness = z
  .strictObject({
    status: z.enum(["ready", "degraded"]),
    postgres: check,
    redis: check,
  })
  .refine(
    (value) =>
      (value.status === "ready") ===
      (value.postgres === "ok" && value.redis === "ok"),
  );
export type Readiness = z.infer<typeof readiness>;
