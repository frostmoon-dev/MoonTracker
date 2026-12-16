import type { Context } from "hono";
import { z } from "zod";

export const newId = () => crypto.randomUUID();

/** Parse a JSON body with a Zod schema, or return a tidy 400 response. */
export async function parseBody<S extends z.ZodType>(
  c: Context,
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; res: Response }> {
  const result = schema.safeParse(await c.req.json().catch(() => null));
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    res: c.json(
      {
        error: "Invalid request",
        issues: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      400,
    ),
  };
}

/** Optional free text: blank strings are stored as null. */
export const nullableText = (z_: typeof z, max = 8000) =>
  z_.string().max(max).nullable().transform((v) => (v && v.trim() !== "" ? v : null));
