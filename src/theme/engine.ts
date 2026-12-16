import {
  resolveThemeVars,
  type AppearanceState,
  type PaletteColors,
  type ThemeVars,
  type Typography,
} from "../../shared/theme";

/**
 * Must match the key and payload the inline boot script in index.html
 * reads, so the saved theme is painted before React mounts (no flash).
 */
export const THEME_STORAGE_KEY = "moontracker:theme";

type StoredTheme = { v: 1; vars: ThemeVars };

/** Set CSS variables on <html>. Colours and fonts can be applied independently. */
export function applyVars(vars: Partial<ThemeVars>) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    if (value) root.style.setProperty(key, value);
  }
  if (vars["--color-canvas"]) {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", vars["--color-canvas"]);
  }
}

/** Mirror the resolved theme into localStorage for the boot script. */
export function mirrorToStorage(vars: ThemeVars) {
  try {
    const payload: StoredTheme = { v: 1, vars };
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* Private mode or storage full: the theme still applies for this session. */
  }
}

/** Live preview while editing: applies, but does not persist. */
export function previewColors(colors: PaletteColors) {
  const vars = resolveThemeVars(colors, { display: "x", body: "x", mono: "x" });
  applyVars({
    "--color-canvas": vars["--color-canvas"],
    "--color-surface": vars["--color-surface"],
    "--color-muted": vars["--color-muted"],
    "--color-ink": vars["--color-ink"],
    "--color-accent": vars["--color-accent"],
    "--color-warm": vars["--color-warm"],
  });
}

export function applyTheme(colors: PaletteColors, fonts: Typography["fonts"]) {
  const vars = resolveThemeVars(colors, fonts);
  applyVars(vars);
  mirrorToStorage(vars);
  return vars;
}

/** Apply whatever the API says is active (SQLite is the source of truth). */
export function applyAppearanceState(state: AppearanceState) {
  const palette = state.palettes.find((p) => p.id === state.active.paletteId) ?? state.palettes[0];
  const typography =
    state.typographies.find((t) => t.id === state.active.typographyId) ?? state.typographies[0];
  return applyTheme(palette.colors, typography.fonts);
}
