import { create } from "zustand";
import { api } from "../lib/api";
import { applyAppearanceState, applyTheme } from "../theme/engine";
import type { AppearanceState, PaletteColors, Typography } from "../../shared/theme";

type Store = {
  state: AppearanceState | null;
  load: () => Promise<void>;
  activate: (sel: { paletteId?: string; typographyId?: string }) => Promise<void>;
  savePalette: (name: string, colors: PaletteColors) => Promise<void>;
  deletePalette: (id: string) => Promise<void>;
  saveTypography: (name: string, fonts: Typography["fonts"]) => Promise<void>;
  deleteTypography: (id: string) => Promise<void>;
  /** Re-apply the saved selection (e.g. after a live preview). */
  restore: () => void;
};

export const useAppearance = create<Store>((set, get) => {
  const accept = (state: AppearanceState) => {
    set({ state });
    applyAppearanceState(state);
  };
  return {
    state: null,
    load: async () => accept(await api<AppearanceState>("/appearance")),
    activate: async (sel) => {
      const cur = get().state;
      if (cur) {
        // Apply instantly; the server confirms a moment later.
        const next = { ...cur, active: { ...cur.active, ...sel } };
        accept(next);
      }
      accept(await api<AppearanceState>("/appearance/active", { method: "PUT", body: sel }));
    },
    savePalette: async (name, colors) =>
      accept(await api<AppearanceState>("/appearance/palettes", { method: "POST", body: { name, colors } })),
    deletePalette: async (id) => accept(await api<AppearanceState>(`/appearance/palettes/${id}`, { method: "DELETE" })),
    saveTypography: async (name, fonts) =>
      accept(await api<AppearanceState>("/appearance/typographies", { method: "POST", body: { name, fonts } })),
    deleteTypography: async (id) =>
      accept(await api<AppearanceState>(`/appearance/typographies/${id}`, { method: "DELETE" })),
    restore: () => {
      const s = get().state;
      if (s) applyAppearanceState(s);
    },
  };
});

export const activePalette = (s: AppearanceState) =>
  s.palettes.find((p) => p.id === s.active.paletteId) ?? s.palettes[0];
export const activeTypography = (s: AppearanceState) =>
  s.typographies.find((t) => t.id === s.active.typographyId) ?? s.typographies[0];

export { applyTheme };
