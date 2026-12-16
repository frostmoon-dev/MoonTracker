import { Hono } from "hono";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db/client.js";
import {
  BUILTIN_PALETTE_ID,
  BUILTIN_TYPOGRAPHY,
  DEFAULT_TYPOGRAPHY_ID,
  MIDNIGHT_STATIONERY,
  SCHEMA_VERSION,
  activeSelectionSchema,
  builtinTypographyId,
  paletteColorsSchema,
  typographyFontsSchema,
  type AppearanceState,
  type StoredPalette,
  type StoredTypography,
} from "../../shared/theme.js";
import { newId, parseBody } from "./util.js";

const ACTIVE_KEY = "appearance.active";
const name = z.string().trim().min(1).max(48);
const savePalette = z.object({ name, colors: paletteColorsSchema, activate: z.boolean().default(true) });
const saveTypography = z.object({ name, fonts: typographyFontsSchema, activate: z.boolean().default(true) });

async function listPalettes(): Promise<StoredPalette[]> {
  const custom = await getDb().select().from(schema.palettes).orderBy(schema.palettes.createdAt);
  return [
    { ...MIDNIGHT_STATIONERY, id: BUILTIN_PALETTE_ID, builtin: true },
    ...custom.flatMap((row) => {
      const colors = paletteColorsSchema.safeParse(row.colors);
      if (!colors.success) return [];
      return [{ schemaVersion: SCHEMA_VERSION, type: "palette" as const, name: row.name, colors: colors.data, id: row.id, builtin: false }];
    }),
  ];
}

async function listTypographies(): Promise<StoredTypography[]> {
  const custom = await getDb().select().from(schema.typographies).orderBy(schema.typographies.createdAt);
  return [
    ...BUILTIN_TYPOGRAPHY.map((t) => ({ ...t, id: builtinTypographyId(t), builtin: true })),
    ...custom.flatMap((row) => {
      const fonts = typographyFontsSchema.safeParse(row.fonts);
      if (!fonts.success) return [];
      return [{ schemaVersion: SCHEMA_VERSION, type: "typography" as const, name: row.name, fonts: fonts.data, id: row.id, builtin: false }];
    }),
  ];
}

async function state(): Promise<AppearanceState> {
  const [palettes, typographies] = await Promise.all([listPalettes(), listTypographies()]);
  const row = await getDb().select().from(schema.settings).where(eq(schema.settings.key, ACTIVE_KEY)).get();
  const parsed = activeSelectionSchema.safeParse(row?.value ?? {});
  const stored = parsed.success ? parsed.data : {};
  // Fall back to defaults if a saved preset was deleted.
  const paletteId = palettes.some((p) => p.id === stored.paletteId) ? stored.paletteId! : BUILTIN_PALETTE_ID;
  const typographyId = typographies.some((t) => t.id === stored.typographyId) ? stored.typographyId! : DEFAULT_TYPOGRAPHY_ID;
  return { palettes, typographies, active: { paletteId, typographyId } };
}

async function setActive(next: { paletteId?: string; typographyId?: string }) {
  const current = (await state()).active;
  const value = { ...current, ...next };
  await getDb()
    .insert(schema.settings)
    .values({ key: ACTIVE_KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
}

export const appearance = new Hono()
  .get("/", async (c) => c.json(await state()))
  .put("/active", async (c) => {
    const body = await parseBody(c, activeSelectionSchema);
    if (!body.ok) return body.res;
    const current = await state();
    if (body.data.paletteId && !current.palettes.some((p) => p.id === body.data.paletteId)) {
      return c.json({ error: "Unknown palette" }, 404);
    }
    if (body.data.typographyId && !current.typographies.some((t) => t.id === body.data.typographyId)) {
      return c.json({ error: "Unknown font pairing" }, 404);
    }
    await setActive(body.data);
    return c.json(await state());
  })
  .post("/palettes", async (c) => {
    const body = await parseBody(c, savePalette);
    if (!body.ok) return body.res;
    const id = newId();
    await getDb().insert(schema.palettes).values({ id, name: body.data.name, colors: body.data.colors });
    if (body.data.activate) await setActive({ paletteId: id });
    return c.json(await state(), 201);
  })
  .delete("/palettes/:id", async (c) => {
    await getDb().delete(schema.palettes).where(eq(schema.palettes.id, c.req.param("id")));
    return c.json(await state());
  })
  .post("/typographies", async (c) => {
    const body = await parseBody(c, saveTypography);
    if (!body.ok) return body.res;
    const id = newId();
    await getDb().insert(schema.typographies).values({ id, name: body.data.name, fonts: body.data.fonts });
    if (body.data.activate) await setActive({ typographyId: id });
    return c.json(await state(), 201);
  })
  .delete("/typographies/:id", async (c) => {
    await getDb().delete(schema.typographies).where(eq(schema.typographies.id, c.req.param("id")));
    return c.json(await state());
  });
