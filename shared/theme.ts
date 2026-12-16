import { z } from "zod";

/* ------------------------------------------------------------------ *
 * Theme schema — palettes and font pairings are fully decoupled.
 * Shared by the API (validation) and the UI (import/export, apply).
 * ------------------------------------------------------------------ */

export const SCHEMA_VERSION = 1 as const;

export const COLOR_SLOTS = ["canvas", "surface", "muted", "ink", "accent", "warm"] as const;
export type ColorSlot = (typeof COLOR_SLOTS)[number];

export const FONT_ROLES = ["display", "body", "mono"] as const;
export type FontRole = (typeof FONT_ROLES)[number];

/** Families the design system refuses outright. */
export const FORBIDDEN_FONTS = ["inter", "space grotesk", "roboto", "poppins", "orbitron"];

const hex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, { message: "Use a 6-digit hex code, like #E7CB9C" })
  .transform((v) => v.toUpperCase());

const name = z.string().trim().min(1, { message: "Give it a name" }).max(48);

export const paletteColorsSchema = z.object({
  canvas: hex,
  surface: hex,
  muted: hex,
  ink: hex,
  accent: hex,
  warm: hex,
});
export type PaletteColors = z.infer<typeof paletteColorsSchema>;

export const paletteSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  type: z.literal("palette"),
  name,
  colors: paletteColorsSchema,
});
export type Palette = z.infer<typeof paletteSchema>;

const fontFamily = z
  .string()
  .trim()
  .min(1, { message: "Name a font family" })
  .max(64)
  .regex(/^[A-Za-z0-9 \-]+$/, { message: "Use a plain family name, like DM Sans" })
  .refine((v) => !FORBIDDEN_FONTS.includes(v.toLowerCase()), {
    message: "That family is not part of this design system",
  });

export const typographyFontsSchema = z.object({
  display: fontFamily,
  body: fontFamily,
  mono: fontFamily,
});

export const typographySchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  type: z.literal("typography"),
  name,
  fonts: typographyFontsSchema,
});
export type Typography = z.infer<typeof typographySchema>;

export const bundleSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  type: z.literal("bundle"),
  name,
  palette: paletteSchema.omit({ schemaVersion: true, type: true }),
  typography: typographySchema.omit({ schemaVersion: true, type: true }),
});
export type Bundle = z.infer<typeof bundleSchema>;

export const themeDocumentSchema = z.discriminatedUnion("type", [
  paletteSchema,
  typographySchema,
  bundleSchema,
]);
export type ThemeDocument = z.infer<typeof themeDocumentSchema>;

/* ------------------------------------------------------------------ *
 * Curated font registry. Names in JSON map to full CSS stacks.
 * Forbidden "AI-slop" families are rejected outright.
 * ------------------------------------------------------------------ */


const FALLBACK: Record<FontRole, string> = {
  display: "ui-serif, Georgia, 'Times New Roman', serif",
  body: "ui-rounded, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
};

/** Font names whose local @font-face family differs from the plain name. */
const FONT_FACE_ALIASES: Record<string, string> = {
  Fraunces: "Fraunces Variable",
  "DM Sans": "DM Sans Variable",
  Newsreader: "Newsreader Variable",
  "Plus Jakarta Sans": "Plus Jakarta Sans Variable",
  "JetBrains Mono": "JetBrains Mono Variable",
  "Nunito Sans": "Nunito Sans Variable",
};

export function isForbiddenFont(family: string) {
  return FORBIDDEN_FONTS.includes(family.trim().toLowerCase());
}

/** Turn a plain family name into a safe CSS font stack for a role. */
export function fontStack(family: string, role: FontRole): string {
  const clean = family.replace(/["';{}<>\\]/g, "").trim();
  const face = FONT_FACE_ALIASES[clean];
  const head = face ? `'${face}', '${clean}'` : `'${clean}'`;
  return `${head}, ${FALLBACK[role]}`;
}

/* ------------------------------------------------------------------ *
 * Built-in presets
 * ------------------------------------------------------------------ */

export const MIDNIGHT_STATIONERY: Palette = {
  schemaVersion: SCHEMA_VERSION,
  type: "palette",
  name: "Midnight Stationery",
  colors: {
    canvas: "#171719",
    surface: "#364958",
    muted: "#89A6B8",
    ink: "#E8FDFF",
    accent: "#E7CB9C",
    warm: "#745C4E",
  },
};

export const BUILTIN_TYPOGRAPHY: Typography[] = [
  {
    schemaVersion: SCHEMA_VERSION,
    type: "typography",
    name: "Editorial Soft",
    fonts: { display: "Fraunces", body: "DM Sans", mono: "IBM Plex Mono" },
  },
  {
    schemaVersion: SCHEMA_VERSION,
    type: "typography",
    name: "Quiet Literary",
    fonts: { display: "Newsreader", body: "Plus Jakarta Sans", mono: "JetBrains Mono" },
  },
  {
    schemaVersion: SCHEMA_VERSION,
    type: "typography",
    name: "Warm Atelier",
    fonts: { display: "Cormorant Garamond", body: "Nunito Sans", mono: "IBM Plex Mono" },
  },
];

export const BUILTIN_PALETTE_ID = "builtin:midnight-stationery";
export const builtinTypographyId = (t: Typography) =>
  `builtin:${t.name.toLowerCase().replace(/\s+/g, "-")}`;
export const DEFAULT_TYPOGRAPHY_ID = builtinTypographyId(BUILTIN_TYPOGRAPHY[0]);

/* ------------------------------------------------------------------ *
 * Resolve a palette + pairing into the exact CSS variables to apply.
 * The inline boot script in index.html applies this same shape.
 * ------------------------------------------------------------------ */

export type ThemeVars = Record<`--color-${ColorSlot}` | `--font-${FontRole}`, string>;

export function resolveThemeVars(colors: PaletteColors, fonts: Typography["fonts"]): ThemeVars {
  return {
    "--color-canvas": colors.canvas,
    "--color-surface": colors.surface,
    "--color-muted": colors.muted,
    "--color-ink": colors.ink,
    "--color-accent": colors.accent,
    "--color-warm": colors.warm,
    "--font-display": fontStack(fonts.display, "display"),
    "--font-body": fontStack(fonts.body, "body"),
    "--font-mono": fontStack(fonts.mono, "mono"),
  };
}

/** Stored entries, as the API returns them. */
export type StoredPalette = Palette & { id: string; builtin: boolean };
export type StoredTypography = Typography & { id: string; builtin: boolean };

export const activeSelectionSchema = z.object({
  paletteId: z.string().min(1).optional(),
  typographyId: z.string().min(1).optional(),
});

export type AppearanceState = {
  palettes: StoredPalette[];
  typographies: StoredTypography[];
  active: { paletteId: string; typographyId: string };
};
