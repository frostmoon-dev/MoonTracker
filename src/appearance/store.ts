import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  BUILTIN_PALETTE_ID,
  BUILTIN_TYPOGRAPHY,
  DEFAULT_TYPOGRAPHY_ID,
  MIDNIGHT_STATIONERY,
  builtinTypographyId,
  type AppearanceState,
  type PaletteColors,
  type StoredPalette,
  type StoredTypography,
  type Typography,
} from "../../shared/theme";
import { newId } from "../lib/id";
import { applyAppearanceState } from "../theme/engine";

/*
 * Saved palettes, font pairings and the active choice, kept in this
 * browser. The resolved CSS variables are also mirrored for the boot
 * script in index.html, so a reload never flashes the default theme.
 */

type Saved = {
  palettes: StoredPalette[];
  typographies: StoredTypography[];
  active: { paletteId: string; typographyId: string };
};

function build(saved: Saved): AppearanceState {
  const palettes = [{ ...MIDNIGHT_STATIONERY, id: BUILTIN_PALETTE_ID, builtin: true }, ...saved.palettes];
  const typographies = [...BUILTIN_TYPOGRAPHY.map((t) => ({ ...t, id: builtinTypographyId(t), builtin: true })), ...saved.typographies];
  return {
    palettes,
    typographies,
    active: {
      paletteId: palettes.some((p) => p.id === saved.active.paletteId) ? saved.active.paletteId : BUILTIN_PALETTE_ID,
      typographyId: typographies.some((t) => t.id === saved.active.typographyId) ? saved.active.typographyId : DEFAULT_TYPOGRAPHY_ID,
    },
  };
}

type Store = Saved & {
  state: AppearanceState;
  activate: (sel: { paletteId?: string; typographyId?: string }) => void;
  savePalette: (name: string, colors: PaletteColors) => void;
  deletePalette: (id: string) => void;
  saveTypography: (name: string, fonts: Typography["fonts"]) => void;
  deleteTypography: (id: string) => void;
  /** Re-apply the saved selection (e.g. after a live preview). */
  restore: () => void;
};

const initial: Saved = {
  palettes: [],
  typographies: [],
  active: { paletteId: BUILTIN_PALETTE_ID, typographyId: DEFAULT_TYPOGRAPHY_ID },
};

export const useAppearance = create<Store>()(
  persist(
    (set, get) => {
      const commit = (next: Partial<Saved>) => {
        const saved: Saved = {
          palettes: next.palettes ?? get().palettes,
          typographies: next.typographies ?? get().typographies,
          active: next.active ?? get().active,
        };
        const state = build(saved);
        set({ ...saved, state });
        applyAppearanceState(state);
      };
      return {
        ...initial,
        state: build(initial),
        activate: (sel) => commit({ active: { ...get().active, ...sel } }),
        savePalette: (name, colors) => {
          const id = newId();
          commit({
            palettes: [...get().palettes, { schemaVersion: 1, type: "palette", name, colors, id, builtin: false }],
            active: { ...get().active, paletteId: id },
          });
        },
        deletePalette: (id) => commit({ palettes: get().palettes.filter((p) => p.id !== id) }),
        saveTypography: (name, fonts) => {
          const id = newId();
          commit({
            typographies: [...get().typographies, { schemaVersion: 1, type: "typography", name, fonts, id, builtin: false }],
            active: { ...get().active, typographyId: id },
          });
        },
        deleteTypography: (id) => commit({ typographies: get().typographies.filter((t) => t.id !== id) }),
        restore: () => {
          applyAppearanceState(get().state);
        },
      };
    },
    {
      name: "moontracker:appearance",
      version: 1,
      partialize: (s): Saved => ({ palettes: s.palettes, typographies: s.typographies, active: s.active }),
      // Rebuild the derived state from what was saved (this runs while the
      // store is still being created, so it must not reference the store).
      merge: (persisted, current) => {
        const saved = { ...initial, ...(persisted as Partial<Saved>) };
        return { ...current, ...saved, state: build(saved) };
      },
    },
  ),
);

export const activePalette = (s: AppearanceState) => s.palettes.find((p) => p.id === s.active.paletteId) ?? s.palettes[0];
export const activeTypography = (s: AppearanceState) =>
  s.typographies.find((t) => t.id === s.active.typographyId) ?? s.typographies[0];
