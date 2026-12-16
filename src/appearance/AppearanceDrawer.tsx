import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, DownloadSimple, Trash, UploadSimple } from "@phosphor-icons/react";
import {
  COLOR_SLOTS,
  SCHEMA_VERSION,
  fontStack,
  paletteColorsSchema,
  themeDocumentSchema,
  typographyFontsSchema,
  type ColorSlot,
  type PaletteColors,
  type StoredPalette,
  type StoredTypography,
  type ThemeDocument,
} from "../../shared/theme";
import { Drawer } from "../components/Drawer";
import { Segmented } from "../components/Segmented";
import { toast } from "../data/ui";
import { gentleEase } from "../lib/motion";
import { previewColors } from "../theme/engine";
import { activePalette, activeTypography, useAppearance } from "./store";

type Tab = "palettes" | "typography" | "transfer";

const SLOT_INFO: Record<ColorSlot, { name: string; role: string }> = {
  canvas: { name: "Canvas", role: "deepest background" },
  surface: { name: "Surface", role: "cards and sidebar" },
  muted: { name: "Muted", role: "quiet text and lines" },
  ink: { name: "Ink", role: "primary text" },
  accent: { name: "Accent", role: "focus, highlights" },
  warm: { name: "Warm", role: "badges, soft borders" },
};

export function AppearanceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("palettes");
  const state = useAppearance((s) => s.state);

  const close = () => {
    useAppearance.getState().restore(); // drop any unsaved live preview
    onClose();
  };

  return (
    <Drawer open={open} onClose={close} title="Appearance" subtitle="Colours and type are separate. Change one without touching the other." width={500}>
      <div className="mb-6">
        <Segmented
          label="Appearance section"
          layoutId="appearance-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "palettes", label: "Palettes" },
            { value: "typography", label: "Typography" },
            { value: "transfer", label: "Import · Export" },
          ]}
        />
      </div>
      {!state ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: gentleEase }}
          >
            {tab === "palettes" && <PalettesTab />}
            {tab === "typography" && <TypographyTab />}
            {tab === "transfer" && <TransferTab />}
          </motion.div>
        </AnimatePresence>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ */

function Swatches({ colors, size = 14 }: { colors: PaletteColors; size?: number }) {
  return (
    <span className="flex -space-x-1">
      {COLOR_SLOTS.map((s) => (
        <span key={s} className="rounded-full border border-hairline" style={{ width: size, height: size, background: colors[s] }} />
      ))}
    </span>
  );
}

function PalettesTab() {
  const state = useAppearance((s) => s.state)!;
  const { activate, savePalette, deletePalette } = useAppearance.getState();
  const current = activePalette(state);

  return (
    <div className="flex flex-col gap-7">
      <ul className="flex flex-col gap-2">
        {state.palettes.map((p) => (
          <PresetRow
            key={p.id}
            active={p.id === current.id}
            onSelect={() => activate({ paletteId: p.id })}
            onDelete={p.builtin ? undefined : () => deletePalette(p.id)}
            name={p.name}
            meta={<Swatches colors={p.colors} />}
          />
        ))}
      </ul>
      <PaletteEditor key={current.id} base={current} onSave={(name, colors) => savePalette(name, colors).then(() => toast(`Saved “${name}”`))} />
    </div>
  );
}

function PresetRow({
  name,
  meta,
  active,
  onSelect,
  onDelete,
}: {
  name: React.ReactNode;
  meta: React.ReactNode;
  active: boolean;
  onSelect: () => void;
  onDelete?: () => void;
}) {
  return (
    <li
      className={`group flex items-center gap-3 rounded-[14px] border px-4 py-3 transition-colors ${
        active ? "border-hairline-accent bg-accent-soft" : "border-hairline hover:bg-plush-hover"
      }`}
    >
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-pressed={active}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px]">{name}</span>
        </span>
        {meta}
      </button>
      {active ? (
        <Check size={15} className="text-accent" aria-label="Active" />
      ) : onDelete ? (
        <button type="button" className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Delete preset" onClick={onDelete}>
          <Trash size={14} weight="light" />
        </button>
      ) : (
        <span className="w-[15px]" />
      )}
    </li>
  );
}

function PaletteEditor({ base, onSave }: { base: StoredPalette; onSave: (name: string, colors: PaletteColors) => Promise<void> }) {
  const [draft, setDraft] = useState<Record<ColorSlot, string>>({ ...base.colors });
  const [name, setName] = useState(base.builtin ? `${base.name} (custom)` : `${base.name} copy`);
  const parsed = paletteColorsSchema.safeParse(draft);
  const errors = parsed.success
    ? {}
    : Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
  const dirty = COLOR_SLOTS.some((s) => draft[s].toUpperCase() !== base.colors[s]);

  // Live preview: the whole app recolours as you type.
  useEffect(() => {
    if (parsed.success) previewColors(parsed.data);
  }, [JSON.stringify(draft)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section>
      <h3 className="mb-1 text-lg italic">Edit colours</h3>
      <p className="mb-4 text-sm text-muted">Changes preview live. Save them as a new palette to keep them.</p>
      <ul className="flex flex-col gap-2.5">
        {COLOR_SLOTS.map((slot) => {
          const valid = /^#[0-9a-fA-F]{6}$/.test(draft[slot]);
          return (
            <li key={slot} className="flex items-center gap-3">
              <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-full border border-hairline" style={{ background: valid ? draft[slot] : "transparent" }}>
                <input
                  type="color"
                  className="absolute inset-0 cursor-pointer opacity-0"
                  value={valid ? draft[slot].toLowerCase() : "#000000"}
                  onChange={(e) => setDraft({ ...draft, [slot]: e.target.value.toUpperCase() })}
                  aria-label={`${SLOT_INFO[slot].name} colour picker`}
                />
              </label>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[14px]">{SLOT_INFO[slot].name}</span>
                <span className="block text-xs text-muted">{errors[slot] ?? SLOT_INFO[slot].role}</span>
              </span>
              <input
                className="field tabular w-28 py-1.5 text-[13px] uppercase"
                value={draft[slot]}
                maxLength={7}
                spellCheck={false}
                onChange={(e) => {
                  const v = e.target.value.trim();
                  setDraft({ ...draft, [slot]: v.startsWith("#") ? v : `#${v}` });
                }}
                aria-label={`${SLOT_INFO[slot].name} hex`}
                aria-invalid={!valid}
              />
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <input className="field min-w-0 flex-1 basis-40" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} aria-label="Palette name" />
        <button
          type="button"
          className="pill pill-primary"
          disabled={!parsed.success || !name.trim()}
          onClick={() => parsed.success && onSave(name.trim(), parsed.data)}
        >
          Save palette
        </button>
        {dirty && (
          <button
            type="button"
            className="pill pill-quiet"
            onClick={() => {
              setDraft({ ...base.colors });
              useAppearance.getState().restore();
            }}
          >
            Revert
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function TypographyTab() {
  const state = useAppearance((s) => s.state)!;
  const { activate, saveTypography, deleteTypography } = useAppearance.getState();
  const current = activeTypography(state);
  const [fonts, setFonts] = useState({ display: "", body: "", mono: "" });
  const [name, setName] = useState("");
  const parsed = typographyFontsSchema.safeParse(fonts);
  const issues = parsed.success ? [] : parsed.error.issues.filter((i) => fonts[i.path[0] as keyof typeof fonts] !== "");

  return (
    <div className="flex flex-col gap-7">
      <ul className="flex flex-col gap-2">
        {state.typographies.map((t: StoredTypography) => (
          <PresetRow
            key={t.id}
            active={t.id === current.id}
            onSelect={() => activate({ typographyId: t.id })}
            onDelete={t.builtin ? undefined : () => deleteTypography(t.id)}
            name={
              <span className="flex items-baseline gap-3">
                <span className="text-2xl italic" style={{ fontFamily: fontStack(t.fonts.display, "display") }}>
                  Aa
                </span>
                <span>
                  <span className="block">{t.name}</span>
                  <span className="block text-xs text-muted">
                    {t.fonts.display} · {t.fonts.body} · {t.fonts.mono}
                  </span>
                </span>
              </span>
            }
            meta={null}
          />
        ))}
      </ul>

      <section>
        <h3 className="mb-1 text-lg italic">Custom pairing</h3>
        <p className="mb-4 text-sm text-muted">
          Use any family installed on this device. The curated pairings above are bundled with the app.
        </p>
        <div className="grid gap-2">
          {(["display", "body", "mono"] as const).map((role) => (
            <label key={role} className="flex items-center gap-3">
              <span className="eyebrow w-16">{role}</span>
              <input
                className="field flex-1"
                placeholder={role === "display" ? "Newsreader" : role === "body" ? "Nunito Sans" : "JetBrains Mono"}
                value={fonts[role]}
                onChange={(e) => setFonts({ ...fonts, [role]: e.target.value })}
                style={fonts[role] ? { fontFamily: fontStack(fonts[role], role) } : undefined}
              />
            </label>
          ))}
        </div>
        {issues.length > 0 && <p className="mt-2 text-xs text-muted">{issues[0].message}</p>}
        <div className="mt-3 flex gap-2">
          <input className="field flex-1" placeholder="Pairing name" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} />
          <button
            type="button"
            className="pill pill-primary"
            disabled={!parsed.success || !name.trim()}
            onClick={async () => {
              if (!parsed.success) return;
              await saveTypography(name.trim(), parsed.data);
              toast(`Saved “${name.trim()}”`);
              setFonts({ display: "", body: "", mono: "" });
              setName("");
            }}
          >
            Save pairing
          </button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "theme";

function download(doc: object, filename: string) {
  const blob = new Blob([JSON.stringify(doc, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TransferTab() {
  const state = useAppearance((s) => s.state)!;
  const palette = activePalette(state);
  const typography = activeTypography(state);

  const docs = useMemo(
    () => ({
      palette: { schemaVersion: SCHEMA_VERSION, type: "palette", name: palette.name, colors: palette.colors },
      typography: { schemaVersion: SCHEMA_VERSION, type: "typography", name: typography.name, fonts: typography.fonts },
      bundle: {
        schemaVersion: SCHEMA_VERSION,
        type: "bundle",
        name: `${palette.name} + ${typography.name}`,
        palette: { name: palette.name, colors: palette.colors },
        typography: { name: typography.name, fonts: typography.fonts },
      },
    }),
    [palette, typography],
  );

  const rows = [
    { key: "palette" as const, label: "Colour palette", detail: palette.name },
    { key: "typography" as const, label: "Font pairing", detail: typography.name },
    { key: "bundle" as const, label: "Both, as a bundle", detail: `${palette.name} · ${typography.name}` },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h3 className="mb-3 text-lg italic">Export</h3>
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 rounded-[14px] border border-hairline px-4 py-3">
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[14px]">{r.label}</span>
                <span className="block truncate text-xs text-muted">{r.detail}</span>
              </span>
              <button type="button" className="icon-btn" aria-label={`Download ${r.label}`} title="Download .json" onClick={() => download(docs[r.key], `${slug(docs[r.key].name)}.${r.key}.json`)}>
                <DownloadSimple size={16} weight="light" />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Copy ${r.label}`}
                title="Copy JSON"
                onClick={async () => {
                  await navigator.clipboard.writeText(JSON.stringify(docs[r.key], null, 2));
                  toast("Copied to clipboard");
                }}
              >
                <Copy size={16} weight="light" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <ImportBox />
    </div>
  );
}

function ImportBox() {
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function importDoc(raw: string) {
    setErrors([]);
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch (e) {
      setErrors([`That isn’t valid JSON. ${e instanceof Error ? e.message : ""}`.trim()]);
      return;
    }
    const type = (json as { type?: unknown })?.type;
    if (!["palette", "typography", "bundle"].includes(String(type))) {
      setErrors(['Set "type" to "palette", "typography" or "bundle".']);
      return;
    }
    const result = themeDocumentSchema.safeParse(json);
    if (!result.success) {
      setErrors(result.error.issues.map((i) => `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}`));
      return;
    }
    await apply(result.data);
    setText("");
  }

  async function apply(doc: ThemeDocument) {
    const { savePalette, saveTypography } = useAppearance.getState();
    try {
      if (doc.type === "palette") await savePalette(doc.name, doc.colors);
      if (doc.type === "typography") await saveTypography(doc.name, doc.fonts);
      if (doc.type === "bundle") {
        await savePalette(doc.palette.name, doc.palette.colors);
        await saveTypography(doc.typography.name, doc.typography.fonts);
      }
      toast(`Imported “${doc.name}” and applied it`);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Import failed"]);
    }
  }

  async function readFile(file: File) {
    if (file.size > 64 * 1024) return setErrors(["That file is too large for a theme."]);
    const raw = await file.text();
    setText(raw);
    await importDoc(raw);
  }

  return (
    <section>
      <h3 className="mb-3 text-lg italic">Import</h3>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const file = e.dataTransfer.files[0];
          if (file) readFile(file);
        }}
        className={`rounded-[14px] border border-dashed p-4 transition-colors ${over ? "border-accent bg-accent-soft" : "border-hairline"}`}
      >
        <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full items-center justify-center gap-2 py-3 text-sm text-muted hover:text-ink">
          <UploadSimple size={16} weight="light" /> Drop a .json file here, or choose one
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) readFile(f);
            e.target.value = "";
          }}
        />
        <textarea
          className="field tabular mt-2 text-[12px]"
          rows={6}
          spellCheck={false}
          placeholder={'or paste JSON here\n{\n  "schemaVersion": 1,\n  "type": "palette",\n  …\n}'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Theme JSON"
        />
        <div className="mt-2 flex justify-end">
          <button type="button" className="pill pill-primary" disabled={!text.trim()} onClick={() => importDoc(text)}>
            Import
          </button>
        </div>
      </div>
      <AnimatePresence>
        {errors.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 flex flex-col gap-1 rounded-[12px] border border-warm-soft bg-warm-soft/40 px-4 py-3 text-[13px]"
            role="alert"
          >
            {errors.slice(0, 6).map((e, i) => (
              <li key={i} className="tabular text-ink">
                {e}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  );
}
