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

export async function syncThemeFromServer(signal?: AbortSignal) {
  const res = await fetch("/api/appearance", { signal, credentials: "same-origin" });
  if (!res.ok) throw new Error(`Appearance request failed (${res.status})`);
  const state = (await res.json()) as AppearanceState;
  applyAppearanceState(state);
  return state;
}
