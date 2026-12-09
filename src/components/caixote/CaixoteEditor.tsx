"use client";

// Editor do Caixote: a pessoa monta o próprio top de álbuns, arruma a ordem e baixa a imagem.
// Tudo fica no aparelho dela: o caixote no localStorage e as imagens enviadas no IndexedDB.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { dmMono } from "@/components/beatback/player/fonts";
import { ExportButtons } from "@/components/ExportButtons";
import { fixAlternatingCase } from "@/lib/alternating-case";
import { Swatch } from "@/components/Swatch";
import { useI18n } from "@/i18n/client";
import { coverUrl } from "@/lib/grid/layout";
import { loadImage, pageFontFamily, waitForFonts } from "@/lib/canvas/image";
import { getImage, newImageId, prepareBackground, prepareCover, pruneImages, putImage } from "@/lib/caixote/blobs";
import { imageLuminance, renderCaixote, type CaixoteScene } from "@/lib/caixote/draw";
import {
  ARRANGEMENT_IDS,
  EXPORT_SCALE,
  FORMAT_IDS,
  GAPS,
  caixoteLayout,
  usedRows,
  capacity,
  effectiveLegend,
  type CaixoteCell,
  type GapId,
  type LegendMode,
} from "@/lib/caixote/layout";
import {
  DEFAULT_STATE,
  IMPORT_KEY,
  STORAGE_KEY,
  TITLE_MAX,
  discKey,
  emptyDiscs,
  fillEmpty,
  firstEmpty,
  parseCaixote,
  parseImport,
  replaceWithImport,
  serializeCaixote,
  swapDiscs,
  usedLocalIds,
  type CaixoteImport,
  type CaixoteState,
  type DiscImage,
  type StoredDisc,
} from "@/lib/caixote/store";
import { CAIXOTE_PALETTE_IDS, IMAGE_BLURS, IMAGE_DIMS, imageTheme, paletteTheme } from "@/lib/caixote/theme";
import { AddDialog, type AddTab } from "./AddDialog";
import { btnMain, btnQuiet, OptionGroup, Toast } from "./parts";

/** Abas dos ajustes da imagem: uma por vez, para não empilhar tudo. */
const SETTING_TABS = ["grid", "text", "background"] as const;
type SettingTab = (typeof SETTING_TABS)[number];

const subscribeNever = () => () => {};
const UNDO_MAX = 30;
/** Arrastar só começa depois de o mouse andar isso (px da tela). */
const DRAG_START = 6;


/**
 * Só monta o editor no navegador: o caixote salvo está no localStorage.
 * A DM Mono (números da lista) vem com ele, no elemento com data-caixote.
 */
export function CaixoteEditor() {
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  return (
    <div data-caixote className={dmMono.variable}>
      {mounted ? (
        <Workbench />
      ) : (
        <div className="min-h-[60vh] rounded-[28px] border border-stage-line bg-stage" aria-hidden />
      )}
    </div>
  );
}

/** O que a aba Grade mandou (fica no sessionStorage até a página abrir). */
function readImport(): CaixoteImport | null {
  try {
    return parseImport(sessionStorage.getItem(IMPORT_KEY));
  } catch {
    return null;
  }
}

/**
 * Estado inicial: o caixote salvo. Se chegaram discos da aba Grade e o caixote está vazio, eles
 * entram direto; se já há discos, a pessoa escolhe o que fazer.
 */
function boot(): { state: CaixoteState; ask: CaixoteImport | null; applied: number | null } {
  const saved = readSaved();
  const imp = readImport();
  if (!imp) return { state: saved, ask: null, applied: null };
  if (saved.discs.every((d) => !d)) return { state: replaceWithImport(saved, imp), ask: null, applied: imp.discs.length };
  return { state: saved, ask: imp, applied: null };
}

function readSaved(): CaixoteState {
  try {
    return parseCaixote(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseCaixote(null);
  }
}

const imageKey = (img: DiscImage) => (img.kind === "url" ? `u:${img.url}` : `l:${img.id}`);

async function loadDiscImage(img: DiscImage): Promise<HTMLImageElement | null> {
  if (img.kind === "url") return (await loadImage(coverUrl(img.url, 600))) ?? (await loadImage(img.url));
  const blob = await getImage(img.id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  const out = await loadImage(url);
  // A imagem já decodificada continua desenhável depois de soltar o endereço.
  URL.revokeObjectURL(url);
  return out;
}

/** Miniatura quadrada (48 px) de uma imagem, como endereço de dados. */
function squareThumb(img: HTMLImageElement): string | null {
  const k = document.createElement("canvas");
  k.width = k.height = 48;
  const ctx = k.getContext("2d");
  if (!ctx) return null;
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 48, 48);
  try {
    return k.toDataURL("image/jpeg", 0.7);
  } catch {
    return null;
  }
}

/** A capa mais perto, na fileira de cima ou de baixo, para as setas do teclado. */
function verticalNeighbor(cells: readonly CaixoteCell[], from: number, dir: 1 | -1): number {
  const c = cells[from];
  const rowYs = [...new Set(cells.map((x) => Math.round(x.y)))].sort((a, b) => a - b);
  const row = rowYs.indexOf(Math.round(c.y));
  const target = rowYs[row + dir];
  if (target === undefined) return from;
  const mid = c.x + c.size / 2;
  let best = from;
  let dist = Infinity;
  for (const x of cells) {
    if (Math.round(x.y) !== target) continue;
    const d = Math.abs(x.x + x.size / 2 - mid);
    if (d < dist) {
      dist = d;
      best = x.index;
    }
  }
  return best;
}

function Workbench() {
  const { t } = useI18n();
  const c = t.caixote;
  const [start] = useState(() => boot());
  const [state, setState] = useState<CaixoteState>(start.state);
  const [ask, setAsk] = useState<CaixoteImport | null>(start.ask);
  const [undoCount, setUndoCount] = useState(0);
  const history = useRef<(StoredDisc | null)[][]>([]);

  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{ tab: AddTab; target: number; replace: boolean } | null>(null);
  const [settingTab, setSettingTab] = useState<SettingTab>("grid");
  const [toast, setToast] = useState<string | null>(
    start.applied !== null ? c.imported(start.applied) : null,
  );
  const [fontsReady, setFontsReady] = useState(false);
  /** Capas e fundo já carregados (null = não deu para carregar). */
  const [images, setImages] = useState(() => new Map<string, HTMLImageElement | null>());
  /** Miniatura do fundo enviado, para a bolinha "Sua imagem". */
  const [bgThumb, setBgThumb] = useState<{ id: string; url: string } | null>(null);

  const pending = useRef(new Set<string>());
  const preview = useRef<HTMLCanvasElement>(null);
  const exportCanvas = useRef<HTMLCanvasElement | null>(null);
  const bgInput = useRef<HTMLInputElement>(null);
  const drag = useRef<{ from: number; x: number; y: number; moving: boolean; pointer: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const cap = capacity(state.arrangement);
  const layout = useMemo(
    () =>
      caixoteLayout({
        arrangement: state.arrangement,
        format: state.format,
        legend: state.legend,
        gap: state.gap,
        hasTitle: state.title.trim() !== "",
      }),
    [state.arrangement, state.format, state.legend, state.gap, state.title],
  );
  const visible = state.discs.slice(0, cap);
  // O arquivo baixado corta as fileiras vazias do fim (um top 15 num 5×5 sai com 3 fileiras).
  const exportRows = usedRows(state.arrangement, visible);
  const exportLayout = caixoteLayout({
    arrangement: state.arrangement,
    format: state.format,
    legend: state.legend,
    gap: state.gap,
    hasTitle: state.title.trim() !== "",
    rows: exportRows,
  });
  const filled = visible.filter(Boolean).length;
  const outside = state.discs.slice(cap).filter(Boolean).length;
  const inCaixote = useMemo(
    () => new Set(state.discs.filter((d): d is StoredDisc => d !== null).map(discKey)),
    [state.discs],
  );

  // Os discos da Grade valem uma vez só; o aviso inicial some sozinho.
  useEffect(() => {
    try {
      sessionStorage.removeItem(IMPORT_KEY);
    } catch {
      // sem sessionStorage
    }
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Salva a cada mudança. Sem espaço ou em aba anônima, segue sem salvar.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, serializeCaixote(state));
    } catch {
      // sem localStorage: o caixote vale só nesta visita
    }
  }, [state]);

  // Uma vez por visita: apaga do IndexedDB as imagens que o caixote não usa mais.
  const firstState = useRef(state);
  useEffect(() => {
    void pruneImages(usedLocalIds(firstState.current));
  }, []);

  useEffect(() => {
    let alive = true;
    void waitForFonts(pageFontFamily(), "DM Mono").then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  // Carrega as capas que aparecem e a imagem de fundo.
  useEffect(() => {
    const wanted: DiscImage[] = [];
    for (const d of state.discs.slice(0, cap)) if (d?.image) wanted.push(d.image);
    if (state.backgroundImageId) wanted.push({ kind: "local", id: state.backgroundImageId });
    for (const img of wanted) {
      const key = imageKey(img);
      if (images.has(key) || pending.current.has(key)) continue;
      pending.current.add(key);
      void loadDiscImage(img).then((el) => {
        pending.current.delete(key);
        setImages((m) => new Map(m).set(key, el));
        if (el && img.kind === "local" && img.id === state.backgroundImageId) {
          const url = squareThumb(el);
          if (url) setBgThumb({ id: img.id, url });
        }
      });
    }
  });

  const coverOf = (d: StoredDisc | null) => {
    if (!d?.image) return null;
    const key = imageKey(d.image);
    return images.has(key) ? images.get(key) : undefined;
  };
  const covers = visible.map(coverOf);
  const bgImage = state.backgroundImageId ? images.get(`l:${state.backgroundImageId}`) ?? null : null;

  const bg = state.background;
  let theme = paletteTheme(bg.kind === "palette" ? bg.paletteId : "preto");
  if (bg.kind === "image") theme = imageTheme(bgImage ? imageLuminance(bgImage) : 0, bg.dim);

  const scene: Omit<CaixoteScene, "fonts"> = {
    layout,
    title: state.title.trim(),
    discs: visible,
    covers,
    theme,
    background: bg,
    backgroundImage: bgImage,
  };

  const fontsFor = (el: HTMLElement) => {
    // A DM Mono é carregada só nesta página, num elemento com data-caixote (page.tsx).
    const holder = el.closest("[data-caixote]") ?? document.body;
    const mono = getComputedStyle(holder).getPropertyValue("--font-dm-mono").trim() || "monospace";
    return { sans: pageFontFamily(), mono };
  };

  // Prévia na tela, com as marcas (escolhido, mouse em cima, "+" nos vazios).
  useEffect(() => {
    const el = preview.current;
    if (!fontsReady || !el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderCaixote(el, { ...scene, fonts: fontsFor(el) }, dpr, {
      selected: selected ?? undefined,
      hover: hover ?? cursor ?? undefined,
      emptyMarks: true,
    });
  });

  // O arquivo em 2x, sem as marcas da tela. Só redesenha quando a imagem muda de verdade.
  useEffect(() => {
    const el = preview.current;
    if (!fontsReady || !el) return;
    exportCanvas.current ??= document.createElement("canvas");
    renderCaixote(exportCanvas.current, { ...scene, layout: exportLayout, fonts: fontsFor(el) }, EXPORT_SCALE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontsReady, state, images]);

  // --- mudanças nos discos (com Desfazer) ---
  const pushHistory = () => {
    history.current.push(state.discs);
    if (history.current.length > UNDO_MAX) history.current.shift();
    setUndoCount(history.current.length);
  };
  const setDiscs = (next: (StoredDisc | null)[]) => {
    pushHistory();
    setState((s) => ({ ...s, discs: next }));
  };
  const undo = () => {
    const prev = history.current.pop();
    setUndoCount(history.current.length);
    if (prev) setState((s) => ({ ...s, discs: prev }));
    setSelected(null);
  };
  const patch = (p: Partial<CaixoteState>) => setState((s) => ({ ...s, ...p }));

  const openAdd = (target: number, replace = false, tab: AddTab = "search") => {
    setSelected(null);
    setDialog({ tab, target, replace });
  };

  const tap = (i: number) => {
    if (selected !== null) {
      if (i !== selected) setDiscs(swapDiscs(state.discs, selected, i));
      setSelected(null);
      return;
    }
    if (state.discs[i]) setSelected(i);
    else openAdd(i);
  };

  const removeAt = (i: number) => {
    const next = state.discs.slice();
    next[i] = null;
    setDiscs(next);
    setSelected(null);
  };

  const place = (disc: StoredDisc) => {
    if (!dialog) return;
    let target = dialog.target;
    if (target < 0 || target >= cap) target = firstEmpty(state.discs, cap);
    if (target < 0) {
      say(c.fullToast);
      setDialog(null);
      return;
    }
    const next = state.discs.slice();
    next[target] = disc;
    setDiscs(next);
    say(disc.image ? c.placed(target + 1) : c.noCoverPlaced(target + 1));
    if (dialog.replace) return setDialog(null);
    const after = firstEmpty(next, cap, target + 1);
    if (after < 0) {
      say(c.fullToast);
      setDialog(null);
    } else setDialog({ ...dialog, target: after });
  };

  const fill = (incoming: StoredDisc[]) => {
    const { discs, added } = fillEmpty(state.discs, cap, incoming);
    if (added > 0) {
      setDiscs(discs);
      say(c.filled(added));
    }
    return added;
  };

  const clearAll = () => {
    setDiscs(emptyDiscs());
    setSelected(null);
    say(c.cleared);
  };

  // --- toque, mouse e teclado no canvas ---
  const cellAt = (clientX: number, clientY: number): number | null => {
    const el = preview.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * layout.width;
    const y = ((clientY - r.top) / r.height) * layout.height;
    const half = GAPS[state.gap] / 2;
    const hit = layout.cells.find((k) => x >= k.x - half && x <= k.x + k.size + half && y >= k.y - half && y <= k.y + k.size + half);
    return hit ? hit.index : null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const i = cellAt(e.clientX, e.clientY);
    if (i === null) return;
    drag.current = { from: i, x: e.clientX, y: e.clientY, moving: false, pointer: e.pointerType };
    if (e.pointerType === "mouse" && state.discs[i]) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== "mouse") return;
    const i = cellAt(e.clientX, e.clientY);
    setHover(i);
    const d = drag.current;
    if (d && !d.moving && state.discs[d.from] && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_START) {
      d.moving = true;
      setSelected(d.from);
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const i = cellAt(e.clientX, e.clientY);
    if (d.moving) {
      if (i !== null && i !== d.from) setDiscs(swapDiscs(state.discs, d.from, i));
      setSelected(null);
      return;
    }
    if (i !== null && i === d.from) {
      setCursor(null);
      tap(i);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const at = cursor ?? selected ?? 0;
    const move = (to: number) => {
      e.preventDefault();
      setCursor(Math.max(0, Math.min(cap - 1, to)));
    };
    switch (e.key) {
      case "ArrowRight":
        return move(at + 1);
      case "ArrowLeft":
        return move(at - 1);
      case "ArrowDown":
        return move(verticalNeighbor(layout.cells, at, 1));
      case "ArrowUp":
        return move(verticalNeighbor(layout.cells, at, -1));
      case "Enter":
      case " ":
        e.preventDefault();
        setCursor(at);
        return tap(at);
      case "Delete":
      case "Backspace":
        if (state.discs[at]) {
          e.preventDefault();
          removeAt(at);
        }
        return;
      case "Escape":
        setSelected(null);
        return;
    }
  };

  // --- fundo com imagem ---
  const pickBackground = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await prepareBackground(file);
      const id = newImageId();
      await putImage(id, blob);
      const dim = state.background.kind === "image" ? state.background.dim : 0.5;
      const blur = state.background.kind === "image" ? state.background.blur : 0;
      patch({ backgroundImageId: id, background: { kind: "image", dim, blur } });
    } catch {
      say(c.uploadError);
    }
  };
  const bgPreview = bgThumb && bgThumb.id === state.backgroundImageId ? bgThumb.url : null;

  // --- capa enviada para um disco que não tem (ex.: não está no Last.fm nem na Deezer) ---
  const coverInput = useRef<HTMLInputElement>(null);
  const coverTarget = useRef<number | null>(null);
  const putCover = async (index: number, file: File | undefined) => {
    const disc = state.discs[index];
    if (!file || !disc) return;
    try {
      const blob = await prepareCover(file);
      const id = newImageId();
      await putImage(id, blob);
      const next = state.discs.slice();
      next[index] = { ...disc, image: { kind: "local", id } };
      setDiscs(next);
      setSelected(null);
    } catch {
      say(c.uploadError);
    }
  };

  const shownLegend = effectiveLegend(state.legend, state.arrangement);
  const btnText =
    "min-h-9 rounded-full px-3 text-sm font-bold text-stage-soft transition-colors duration-200 hover:text-stage-ink focus-visible:outline-2 focus-visible:outline-stage-ink disabled:opacity-40 disabled:hover:text-stage-soft";
  const selDisc = selected !== null ? state.discs[selected] : null;
  // Sem capa: o disco veio sem imagem ou ela não carregou.
  const selNoCover = !!selDisc && (!selDisc.image || images.get(imageKey(selDisc.image)) === null);
  const alt = c.alt(filled, cap, state.title.trim());

  return (
    <section className="overflow-hidden rounded-[28px] border border-stage-line bg-stage p-4 text-stage-ink shadow-xl sm:p-6 lg:p-8">
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:mx-auto lg:max-w-[70rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-10">
        <div className="flex flex-col gap-3 md:sticky md:top-4">
          {ask && (
            <div role="group" aria-labelledby="caixote-import" className="flex flex-col gap-3 rounded-2xl bg-stage-card p-4 ring-1 ring-stage-faint/60">
              <div>
                <p id="caixote-import" className="font-bold">
                  {c.importTitle(ask.discs.length, ask.label)}
                </p>
                <p className="text-sm text-stage-soft">{c.importBody}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={btnMain}
                  onClick={() => {
                    pushHistory();
                    const next = replaceWithImport(state, ask);
                    setState(next);
                    setSelected(null);
                    setAsk(null);
                    say(c.imported(next.discs.filter(Boolean).length));
                  }}
                >
                  {c.importReplace}
                </button>
                <button
                  type="button"
                  className={btnQuiet}
                  onClick={() => {
                    if (fill(ask.discs) === 0) say(c.filled(0));
                    setAsk(null);
                  }}
                >
                  {c.importFill}
                </button>
                <button
                  type="button"
                  className={btnQuiet}
                  onClick={() => setAsk(null)}
                >
                  {c.importDismiss}
                </button>
              </div>
            </div>
          )}
          <div
            className={"relative mx-auto w-full " + (state.format === "portrait" ? "max-w-[30rem]" : "max-w-[36rem]")}
            style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
          >
            <canvas
              ref={preview}
              tabIndex={0}
              role="img"
              aria-label={alt}
              aria-describedby="caixote-hint"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => (drag.current = null)}
              onPointerLeave={() => setHover(null)}
              onKeyDown={onKeyDown}
              onBlur={() => setCursor(null)}
              className="block size-full touch-manipulation select-none rounded-2xl bg-stage-card shadow-2xl shadow-black/50 ring-1 ring-stage-line focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stage-ink"
            />
          </div>

          <ExportButtons
            canvasRef={exportCanvas}
            filename={`caixote-${state.arrangement}.png`}
            shareTitle={c.shareTitle}
            disabled={!fontsReady || filled === 0}
          />

          <p id="caixote-hint" aria-live="polite" className="min-h-5 text-center text-sm text-stage-soft">
            {selected !== null ? c.hintMove : c.hintIdle}
          </p>

          <input
            ref={coverInput}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              if (coverTarget.current !== null) void putCover(coverTarget.current, e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {selected !== null && selDisc ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-stage-card p-2 ring-1 ring-stage-line">
              <span className="min-w-0 max-w-full flex-1 basis-40 truncate px-2 text-sm font-bold">
                {selected + 1}. {fixAlternatingCase(selDisc.album)}
              </span>
              {selNoCover && (
                <button
                  type="button"
                  className={btnQuiet}
                  onClick={() => {
                    coverTarget.current = selected;
                    coverInput.current?.click();
                  }}
                >
                  {c.addCover}
                </button>
              )}
              <button type="button" className={btnQuiet} onClick={() => openAdd(selected, true)}>
                {c.swapDisc}
              </button>
              <button type="button" className={btnQuiet} onClick={() => removeAt(selected)}>
                {c.remove}
              </button>
              <button type="button" className={btnQuiet} onClick={() => setSelected(null)}>
                {c.cancel}
              </button>
            </div>
          ) : (
            <button type="button" className={btnQuiet + " w-full"} onClick={() => openAdd(firstEmpty(state.discs, cap))}>
              <span aria-hidden className="text-lg leading-none">+</span> {c.addDiscs}
            </button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm text-stage-soft">
            <span>
              <b className="text-stage-ink">{c.count(filled, cap)}</b>
              {outside > 0 && <> · {c.outside(outside)}</>}
            </span>
            <span className="flex gap-1">
              <button type="button" className={btnText} disabled={undoCount === 0} onClick={undo}>
                {c.undo}
              </button>
              <button type="button" className={btnText} disabled={state.discs.every((d) => !d)} onClick={clearAll}>
                {c.clear}
              </button>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div role="tablist" aria-label={c.settings} className="flex gap-1 rounded-full bg-stage-card p-1 ring-1 ring-stage-line">
            {SETTING_TABS.map((id) => (
              <button
                key={id}
                id={`caixote-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={settingTab === id}
                aria-controls="caixote-settings"
                onClick={() => setSettingTab(id)}
                className={
                  "min-h-10 flex-1 rounded-full px-2 text-sm font-bold transition-colors duration-200 ease-smooth focus-visible:outline-2 focus-visible:outline-stage-ink " +
                  (settingTab === id ? "bg-stage-ink text-stage" : "text-stage-soft hover:text-stage-ink")
                }
              >
                {c.settingTabs[id]}
              </button>
            ))}
          </div>

          <div id="caixote-settings" role="tabpanel" aria-labelledby={`caixote-tab-${settingTab}`} className="flex flex-col gap-6">
            {settingTab === "grid" && (
              <>
                <OptionGroup
                  label={c.arrangement}
                  value={state.arrangement}
                  onChange={(arrangement) => {
                    setSelected(null);
                    patch({ arrangement });
                  }}
                  options={ARRANGEMENT_IDS.map((id) => ({ id, label: c.arrangements[id] ?? id }))}
                />
                <OptionGroup
                  label={c.format}
                  value={state.format}
                  onChange={(format) => patch({ format })}
                  options={FORMAT_IDS.map((id) => ({ id, label: c.formats[id] ?? id }))}
                />
                <OptionGroup<GapId>
                  label={c.gap}
                  value={state.gap}
                  onChange={(gap) => patch({ gap })}
                  options={(["none", "thin", "wide"] as const).map((id) => ({ id, label: c.gaps[id] }))}
                />
              </>
            )}
            {settingTab === "text" && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="caixote-title" className="text-xs font-bold uppercase tracking-[0.12em] text-stage-faint">
                    {c.titleLabel}
                  </label>
                  <input
                    id="caixote-title"
                    value={state.title}
                    maxLength={TITLE_MAX}
                    placeholder={c.titlePlaceholder}
                    onChange={(e) => patch({ title: e.target.value.slice(0, TITLE_MAX) })}
                    className="min-h-12 w-full rounded-2xl border border-stage-line bg-stage-card px-4 text-base text-stage-ink placeholder:text-stage-faint focus-visible:border-stage-ink focus-visible:outline-none"
                  />
                </div>

                <OptionGroup<LegendMode>
                  label={c.legend}
                  value={state.legend}
                  onChange={(legend) => patch({ legend })}
                  options={(["side", "below", "none"] as const).map((id) => ({ id, label: c.legends[id] }))}
                  note={state.legend === "side" && shownLegend !== "side" ? c.legendMovedBelow : undefined}
                />
              </>
            )}
            {settingTab === "background" && (
              <>
                <fieldset>
                  <legend className="sr-only">{c.background}</legend>
                  <div className="grid grid-cols-6 justify-items-center sm:flex sm:flex-wrap">
                    {CAIXOTE_PALETTE_IDS.map((id) => {
                      const th = paletteTheme(id);
                      return (
                        <Swatch
                          key={id}
                          label={id === "preto" ? c.black : t.recap.palettes[id] ?? id}
                          active={state.background.kind === "palette" && state.background.paletteId === id}
                          onClick={() => patch({ background: { kind: "palette", paletteId: id } })}
                          background={`linear-gradient(135deg, ${th.background} 50%, ${th.accent} 50%)`}
                        />
                      );
                    })}
                    <Swatch
                      label={c.yourImage}
                      active={state.background.kind === "image"}
                      onClick={() => {
                        if (state.backgroundImageId) {
                          const prev = state.background.kind === "image" ? state.background : null;
                          patch({ background: { kind: "image", dim: prev?.dim ?? 0.5, blur: prev?.blur ?? 0 } });
                        } else bgInput.current?.click();
                      }}
                      background={
                        bgPreview
                          ? `center / cover url(${bgPreview})`
                          : "repeating-linear-gradient(45deg, var(--color-stage-line) 0 4px, transparent 4px 9px)"
                      }
                    />
                  </div>
                  <input
                    ref={bgInput}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden
                    onChange={(e) => {
                      void pickBackground(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </fieldset>

                {state.background.kind === "image" && (
                  <div className="flex flex-col gap-5 rounded-2xl bg-stage-card p-4 ring-1 ring-stage-line">
                    <OptionGroup
                      label={c.dim}
                      value={state.background.dim}
                      onChange={(dim) => state.background.kind === "image" && patch({ background: { ...state.background, dim } })}
                      options={IMAGE_DIMS.map((id, k) => ({ id, label: c.dims[k] }))}
                    />
                    <OptionGroup
                      label={c.blur}
                      value={state.background.blur}
                      onChange={(blur) => state.background.kind === "image" && patch({ background: { ...state.background, blur } })}
                      options={IMAGE_BLURS.map((id, k) => ({ id, label: c.blurs[k] }))}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={btnQuiet} onClick={() => bgInput.current?.click()}>
                        {c.changeImage}
                      </button>
                      <button
                        type="button"
                        className={btnQuiet}
                        onClick={() => patch({ backgroundImageId: null, background: DEFAULT_STATE.background })}
                      >
                        {c.removeImage}
                      </button>
                    </div>
                    <p className="text-xs text-stage-soft">{c.imageNote}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <AddDialog
        open={dialog !== null}
        tab={dialog?.tab ?? "search"}
        onTab={(tab) => dialog && setDialog({ ...dialog, tab })}
        onClose={() => setDialog(null)}
        targetLabel={dialog && dialog.target >= 0 ? c.slot(dialog.target + 1) : c.full}
        inCaixote={inCaixote}
        onPlace={place}
        onFill={fill}
      />
      <Toast message={toast} />
    </section>
  );
}
