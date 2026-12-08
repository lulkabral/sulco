// O caixote da pessoa, guardado só no aparelho dela (localStorage). Nunca vai ao servidor.
// As imagens enviadas (capas e fundo) ficam no IndexedDB (blobs.ts); aqui guardamos só o id delas.
// Funções puras de leitura e escrita, com teste em store.test.ts.

import { ARRANGEMENTS, FORMATS, GAPS, MAX_DISCS, capacity, type ArrangementId, type CaixoteFormat, type GapId, type LegendMode } from "./layout";
import {
  CAIXOTE_PALETTE_IDS,
  DEFAULT_BACKGROUND,
  IMAGE_BLURS,
  IMAGE_DIMS,
  type CaixoteBackground,
  type ImageBlur,
  type ImageDim,
} from "./theme";

export const STORAGE_KEY = "sulco:caixote";
/** Título padrão vazio: quem quiser escreve. */
export const TITLE_MAX = 40;

/** Capa de um disco: endereço (Last.fm ou Deezer) ou imagem enviada (id no IndexedDB). */
export type DiscImage = { kind: "url"; url: string } | { kind: "local"; id: string };

export type StoredDisc = { album: string; artist: string; image: DiscImage | null };

export type CaixoteState = {
  arrangement: ArrangementId;
  format: CaixoteFormat;
  legend: LegendMode;
  gap: GapId;
  background: CaixoteBackground;
  /** Imagem de fundo enviada (id no IndexedDB), guardada mesmo com outro fundo escolhido. */
  backgroundImageId: string | null;
  title: string;
  /** Sempre com MAX_DISCS posições; o arranjo mostra as primeiras. Discos além dele ficam guardados. */
  discs: (StoredDisc | null)[];
};

export function emptyDiscs(): (StoredDisc | null)[] {
  return Array.from({ length: MAX_DISCS }, () => null);
}

export const DEFAULT_STATE: CaixoteState = {
  arrangement: "g4",
  format: "fit",
  legend: "side",
  gap: "thin",
  background: DEFAULT_BACKGROUND,
  backgroundImageId: null,
  title: "",
  discs: emptyDiscs(),
};

/** Só capas dos servidores de imagem que já usamos (Last.fm e Deezer), sempre em https. */
const IMAGE_HOST = /^(?:lastfm(?:-img)?\.freetls\.fastly\.net|[a-z0-9-]+\.dzcdn\.net)$/i;
export function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && IMAGE_HOST.test(u.hostname);
  } catch {
    return false;
  }
}

const LOCAL_ID = /^[a-z0-9-]{8,64}$/i;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneOf = <T>(values: readonly T[], v: unknown, fallback: T): T => (values.includes(v as T) ? (v as T) : fallback);

function parseImage(v: unknown): DiscImage | null {
  if (!isObj(v)) return null;
  if (v.kind === "url" && typeof v.url === "string" && isAllowedImageUrl(v.url)) return { kind: "url", url: v.url };
  if (v.kind === "local" && typeof v.id === "string" && LOCAL_ID.test(v.id)) return { kind: "local", id: v.id };
  return null;
}

function parseDisc(v: unknown): StoredDisc | null {
  if (!isObj(v)) return null;
  const album = text(v.album, 200);
  if (!album) return null;
  return { album, artist: text(v.artist, 200), image: parseImage(v.image) };
}

function parseBackground(v: unknown): CaixoteBackground {
  if (!isObj(v)) return DEFAULT_BACKGROUND;
  if (v.kind === "palette" && (CAIXOTE_PALETTE_IDS as readonly unknown[]).includes(v.paletteId)) {
    return { kind: "palette", paletteId: v.paletteId as string };
  }
  // "Cor da 1ª capa" saiu do editor (08/12/2026): quem tinha volta ao padrão.
  if (v.kind === "image") {
    return {
      kind: "image",
      dim: oneOf<ImageDim>(IMAGE_DIMS, v.dim, 0.5),
      blur: oneOf<ImageBlur>(IMAGE_BLURS, v.blur, 0),
    };
  }
  return DEFAULT_BACKGROUND;
}

/**
 * Lê o caixote salvo. O que vier estranho (versão antiga, editado à mão, cortado) volta ao padrão,
 * campo por campo, sem perder o resto.
 */
export function parseCaixote(raw: string | null): CaixoteState {
  if (!raw) return { ...DEFAULT_STATE, discs: emptyDiscs() };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_STATE, discs: emptyDiscs() };
  }
  if (!isObj(data)) return { ...DEFAULT_STATE, discs: emptyDiscs() };

  const discs = emptyDiscs();
  if (Array.isArray(data.discs)) data.discs.slice(0, MAX_DISCS).forEach((d, i) => (discs[i] = parseDisc(d)));
  const backgroundImageId =
    typeof data.backgroundImageId === "string" && LOCAL_ID.test(data.backgroundImageId) ? data.backgroundImageId : null;
  let background = parseBackground(data.background);
  if (background.kind === "image" && !backgroundImageId) background = DEFAULT_BACKGROUND;

  return {
    arrangement: oneOf(Object.keys(ARRANGEMENTS) as ArrangementId[], data.arrangement, DEFAULT_STATE.arrangement),
    format: oneOf(Object.keys(FORMATS) as CaixoteFormat[], data.format, DEFAULT_STATE.format),
    legend: oneOf<LegendMode>(["side", "below", "none"], data.legend, DEFAULT_STATE.legend),
    gap: oneOf(Object.keys(GAPS) as GapId[], data.gap, DEFAULT_STATE.gap),
    background,
    backgroundImageId,
    title: text(data.title, TITLE_MAX),
    discs,
  };
}

/** Texto para o localStorage, sem os vazios do fim (fica bem menor). */
export function serializeCaixote(state: CaixoteState): string {
  let last = state.discs.length;
  while (last > 0 && !state.discs[last - 1]) last--;
  return JSON.stringify({ ...state, discs: state.discs.slice(0, last) });
}

/** Ids das imagens enviadas que o caixote ainda usa (o resto pode sair do IndexedDB). */
export function usedLocalIds(state: CaixoteState): Set<string> {
  const ids = new Set<string>();
  for (const d of state.discs) if (d?.image?.kind === "local") ids.add(d.image.id);
  if (state.backgroundImageId) ids.add(state.backgroundImageId);
  return ids;
}

/** Troca de lugar dois espaços (ou move para um vazio). Devolve uma lista nova. */
export function swapDiscs(discs: readonly (StoredDisc | null)[], a: number, b: number): (StoredDisc | null)[] {
  const next = discs.slice();
  [next[a], next[b]] = [next[b] ?? null, next[a] ?? null];
  return next;
}

/** Primeiro espaço vazio dentro do arranjo, a partir de `from`; -1 se estiver cheio. */
export function firstEmpty(discs: readonly (StoredDisc | null)[], capacity: number, from = 0): number {
  for (let i = 0; i < capacity; i++) {
    const k = (from + i) % capacity;
    if (!discs[k]) return k;
  }
  return -1;
}

/** Chave para saber se um disco já está no caixote ("lux|rosalía", sem diferença de maiúsculas). */
export function discKey(d: { album: string; artist: string }): string {
  return `${d.album.trim().toLowerCase()}|${d.artist.trim().toLowerCase()}`;
}

/**
 * Preenche os espaços vazios do arranjo com os discos dados, pulando os que já estão no caixote.
 * Devolve a lista nova e quantos entraram.
 */
export function fillEmpty(
  discs: readonly (StoredDisc | null)[],
  capacity: number,
  incoming: readonly StoredDisc[],
): { discs: (StoredDisc | null)[]; added: number } {
  const next = discs.slice();
  const have = new Set(next.filter((d): d is StoredDisc => d !== null).map(discKey));
  let added = 0;
  let slot = 0;
  for (const disc of incoming) {
    if (have.has(discKey(disc))) continue;
    while (slot < capacity && next[slot]) slot++;
    if (slot >= capacity) break;
    next[slot] = disc;
    have.add(discKey(disc));
    added++;
  }
  return { discs: next, added };
}

// --- Levar para o caixote (aba Grade) ---
// A Grade deixa os discos no sessionStorage e abre /caixote, que os pega uma vez e apaga.

export const IMPORT_KEY = "sulco:caixote-import";

export type CaixoteImport = { label: string; discs: StoredDisc[] };

/** O que a Grade guarda para o caixote (só o que cabe no maior arranjo). */
export function serializeImport(label: string, albums: readonly { name: string; artist: string; imageUrl: string | null }[]): string {
  const discs = albums.slice(0, MAX_DISCS).map((a) => ({
    album: a.name,
    artist: a.artist,
    image: a.imageUrl && isAllowedImageUrl(a.imageUrl) ? { kind: "url", url: a.imageUrl } : null,
  }));
  return JSON.stringify({ label: label.slice(0, 80), discs });
}

/** Lê o que a Grade deixou; qualquer coisa estranha vira null. */
export function parseImport(raw: string | null): CaixoteImport | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(data) || !Array.isArray(data.discs)) return null;
  const discs = data.discs.slice(0, MAX_DISCS).map(parseDisc).filter((d): d is StoredDisc => d !== null);
  if (discs.length === 0) return null;
  return { label: text(data.label, 80), discs };
}

/** Menor grade quadrada em que cabem `count` discos (3×3 a 10×10). */
export function arrangementFor(count: number): ArrangementId {
  const grids: ArrangementId[] = ["g3", "g4", "g5", "g7", "g10"];
  return grids.find((g) => ARRANGEMENTS[g].reduce((s, n) => s + n, 0) >= count) ?? "g10";
}

/** O caixote com os discos da Grade no lugar dos que havia, no arranjo em que cabem. */
export function replaceWithImport(state: CaixoteState, imp: CaixoteImport): CaixoteState {
  const discs = emptyDiscs();
  imp.discs.forEach((d, i) => (discs[i] = d));
  return { ...state, arrangement: arrangementFor(imp.discs.length), discs };
}

/**
 * O caixote só com os discos dados, no arranjo que já estava (aba Caixote do perfil: "Trocar
 * pelo meu top"). Entram até caber; o resto dos discos de antes sai.
 */
export function replaceVisible(state: CaixoteState, incoming: readonly StoredDisc[]): CaixoteState {
  return { ...state, discs: fillEmpty(emptyDiscs(), capacity(state.arrangement), incoming).discs };
}

/** Os discos dados que cabem no arranjo já estão todos no caixote? (então não pergunta de novo) */
export function alreadyHas(state: CaixoteState, incoming: readonly StoredDisc[]): boolean {
  const have = new Set(state.discs.slice(0, capacity(state.arrangement)).filter((d): d is StoredDisc => d !== null).map(discKey));
  return incoming.slice(0, capacity(state.arrangement)).every((d) => have.has(discKey(d)));
}

/** Top de álbuns do período, para a aba Caixote do perfil. `key` lembra o "Agora não" da visita. */
export type CaixoteSeed = { key: string; label: string; discs: StoredDisc[] };

export function caixoteSeed(
  username: string,
  period: string,
  label: string,
  albums: readonly { name: string; artist: string; imageUrl: string | null }[],
): CaixoteSeed {
  const imp = parseImport(serializeImport(label, albums));
  return { key: `${username.toLowerCase()}|${period}`, label, discs: imp?.discs ?? [] };
}
