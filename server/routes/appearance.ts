import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client.ts";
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
} from "../../shared/theme.ts";

const ACTIVE_KEY = "appearance.active";

function listPalettes(): StoredPalette[] {
  const custom = db.select().from(schema.palettes).all();
  return [
    { ...MIDNIGHT_STATIONERY, id: BUILTIN_PALETTE_ID, builtin: true },
    ...custom.flatMap((row) => {
      const colors = paletteColorsSchema.safeParse(row.colors);
      if (!colors.success) return [];
      return [{ schemaVersion: SCHEMA_VERSION, type: "palette" as const, name: row.name, colors: colors.data, id: row.id, builtin: false }];
    }),
  ];
}

function listTypographies(): StoredTypography[] {
  const custom = db.select().from(schema.typographies).all();
  return [
    ...BUILTIN_TYPOGRAPHY.map((t) => ({ ...t, id: builtinTypographyId(t), builtin: true })),
    ...custom.flatMap((row) => {
      const fonts = typographyFontsSchema.safeParse(row.fonts);
      if (!fonts.success) return [];
      return [{ schemaVersion: SCHEMA_VERSION, type: "typography" as const, name: row.name, fonts: fonts.data, id: row.id, builtin: false }];
    }),
  ];
}

function readActive(palettes: StoredPalette[], typographies: StoredTypography[]) {
  const row = db.select().from(schema.settings).where(eq(schema.settings.key, ACTIVE_KEY)).get();
  const parsed = activeSelectionSchema.safeParse(row?.value ?? {});
  const stored = parsed.success ? parsed.data : {};
  // Fall back to defaults if a saved preset was deleted.
  const paletteId = palettes.some((p) => p.id === stored.paletteId) ? stored.paletteId! : BUILTIN_PALETTE_ID;
  const typographyId = typographies.some((t) => t.id === stored.typographyId)
    ? stored.typographyId!
    : DEFAULT_TYPOGRAPHY_ID;
  return { paletteId, typographyId };
}

function state(): AppearanceState {
  const palettes = listPalettes();
  const typographies = listTypographies();
  return { palettes, typographies, active: readActive(palettes, typographies) };
}

export const appearance = new Hono()
  .get("/", (c) => c.json(state()))
  .put("/active", async (c) => {
    const body = activeSelectionSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: "Invalid selection", issues: body.error.issues }, 400);

    const current = state();
    const next = { ...current.active, ...body.data };
    if (!current.palettes.some((p) => p.id === next.paletteId)) return c.json({ error: "Unknown palette" }, 404);
    if (!current.typographies.some((t) => t.id === next.typographyId)) return c.json({ error: "Unknown font pairing" }, 404);

    db.insert(schema.settings)
      .values({ key: ACTIVE_KEY, value: next, updatedAt: new Date() })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: next, updatedAt: new Date() } })
      .run();

    return c.json(state());
  });
