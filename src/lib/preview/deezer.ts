// Normalização e seleção da prévia oficial de 30 s vinda da API pública da Deezer.
// Tudo aqui é puro: facilita testar sem rede e evita tocar uma música errada.

export type TrackPreview = {
  /** URL MP3 de 30 s hospedada em *.dzcdn.net (nunca baixada pelo nosso servidor). */
  previewUrl: string;
  /** Link oficial da faixa na Deezer, para crédito discreto no player. */
  link: string | null;
  title: string;
  artist: string;
};

/** Remove acentos, notas entre parênteses/colchetes ("(feat. ...)", "[Remaster]") e pontuação. */
export function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\s+-\s+(remaster|live|ao vivo|radio edit|version|edit|acoustic|mono|stereo).*$/i, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Confere se a URL de áudio é estritamente HTTPS nos servidores de prévia da Deezer. */
export function isAllowedPreviewUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname === "dzcdn.net" || u.hostname.endsWith(".dzcdn.net"));
  } catch {
    return false;
  }
}

/**
 * Quando o link da prévia vence (em ms). A Deezer assina cada link com `exp=<segundos>` e,
 * depois disso, o arquivo responde 403 (sem som). `null` se o link não traz prazo.
 */
export function previewExpiresAt(url: string): number | null {
  const m = /[?&~]?exp=(\d{9,})/.exec(url);
  return m ? Number(m[1]) * 1000 : null;
}

/** O link ainda vai tocar por pelo menos `marginMs` (sem prazo no link, conta como válido). */
export function isPreviewFresh(url: string, nowMs: number, marginMs = 90_000): boolean {
  const exp = previewExpiresAt(url);
  return exp === null || exp - nowMs > marginMs;
}

/** Confere se o link de crédito aponta para a Deezer. */
export function isAllowedDeezerLink(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname === "www.deezer.com" || u.hostname === "deezer.com");
  } catch {
    return false;
  }
}

function textScore(wanted: string, candidate: string): number {
  if (!wanted || !candidate) return 0;
  if (wanted === candidate) return 3;
  if (candidate.includes(wanted) || wanted.includes(candidate)) return 2;
  const wTokens = wanted.split(" ").filter((t) => t.length >= 2);
  const cSet = new Set(candidate.split(" "));
  if (wTokens.length === 0) return 0;
  const hits = wTokens.filter((t) => cSet.has(t)).length;
  return hits / wTokens.length >= 0.6 ? 1 : 0;
}

type RawDeezerTrack = {
  title?: unknown;
  title_short?: unknown;
  preview?: unknown;
  link?: unknown;
  artist?: { name?: unknown };
};

/**
 * Escolhe o melhor resultado da Deezer que realmente bate com o artista E com a música pedidos.
 * Se nenhum resultado bater nos dois lados (ou nenhum tiver prévia válida), devolve null.
 */
export function pickDeezerPreview(raw: unknown, artist: string, track: string): TrackPreview | null {
  const data = (raw as { data?: unknown })?.data;
  if (!Array.isArray(data) || data.length === 0) return null;

  const wantedArtist = normalizeMatchText(artist);
  const wantedTrack = normalizeMatchText(track);
  if (!wantedArtist || !wantedTrack) return null;

  let best: { score: number; preview: TrackPreview } | null = null;

  for (const item of data as RawDeezerTrack[]) {
    if (!item || typeof item !== "object") continue;
    if (!isAllowedPreviewUrl(item.preview)) continue;
    const candArtist = typeof item.artist?.name === "string" ? item.artist.name.trim() : "";
    const candTitle =
      typeof item.title === "string"
        ? item.title.trim()
        : typeof item.title_short === "string"
          ? item.title_short.trim()
          : "";
    if (!candArtist || !candTitle) continue;

    const aScore = textScore(wantedArtist, normalizeMatchText(candArtist));
    const tScore = Math.max(
      textScore(wantedTrack, normalizeMatchText(candTitle)),
      typeof item.title_short === "string" ? textScore(wantedTrack, normalizeMatchText(item.title_short)) : 0,
    );
    if (aScore === 0 || tScore === 0) continue;

    const total = aScore * 2 + tScore * 3;
    if (!best || total > best.score) {
      best = {
        score: total,
        preview: {
          previewUrl: item.preview,
          link: isAllowedDeezerLink(item.link) ? item.link : null,
          title: candTitle,
          artist: candArtist,
        },
      };
    }
  }

  return best?.preview ?? null;
}
