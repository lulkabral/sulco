"use client";

// Janela de adicionar discos ao Caixote: buscar no Last.fm, puxar o próprio top ou enviar uma capa.
// Usa o <dialog> do navegador (prende o foco e fecha com Esc).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import type { Dict } from "@/i18n/pt";
import { thumbUrl } from "@/lib/grid/layout";
import { mapWithLimit } from "@/lib/genres";
import { newImageId, prepareCover, putImage } from "@/lib/caixote/blobs";
import { discKey, isAllowedImageUrl, type StoredDisc } from "@/lib/caixote/store";
import { validateUsername } from "@/lib/lastfm/validate";
import type { AlbumSearchItem, AlbumSearchResponse, Period, TopResponse } from "@/lib/lastfm/types";
import { btnMain, btnQuiet, OptionGroup } from "./parts";

export type AddTab = "search" | "lastfm" | "upload";

type Props = {
  open: boolean;
  tab: AddTab;
  onTab: (tab: AddTab) => void;
  onClose: () => void;
  /** Rótulo do destino ("espaço 5" ou "caixote cheio"). */
  targetLabel: string;
  /** Chaves dos discos que já estão no caixote. */
  inCaixote: ReadonlySet<string>;
  onPlace: (disc: StoredDisc) => void;
  /** Preenche os vazios; devolve quantos entraram. */
  onFill: (discs: StoredDisc[]) => number;
};

const FILL_PERIODS: Period[] = ["1month", "3month", "12month", "overall"];
/** Quantos discos sem capa buscamos uma por uma (3 por vez). */
const FILL_COVER_LOOKUPS = 10;

const ERROR_CODES = ["BAD_REQUEST", "USER_NOT_FOUND", "PRIVATE_PROFILE", "RATE_LIMITED", "LASTFM_DOWN"] as const;

/** Título do erro que a rota devolveu ({ error: { code } }), em texto da tela. */
function errorTitle(t: Dict, body: unknown): string {
  const code = (body as { error?: { code?: string } } | null)?.error?.code;
  const known = ERROR_CODES.find((c) => c === code) ?? "LASTFM_DOWN";
  return t.errors[known].title;
}

function imageOf(url: string | null | undefined): StoredDisc["image"] {
  return url && isAllowedImageUrl(url) ? { kind: "url", url } : null;
}

export function AddDialog(props: Props) {
  const { open, tab, onTab, onClose, targetLabel } = props;
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    // O autoFocus do React acontece antes do showModal; o foco vai para o campo da aba aqui.
    if (open) d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [open, tab]);

  const tabs: { id: AddTab; label: string }[] = [
    { id: "search", label: t.caixote.tabSearch },
    { id: "lastfm", label: t.caixote.tabLastfm },
    { id: "upload", label: t.caixote.tabUpload },
  ];

  return (
    <dialog
      ref={ref}
      aria-labelledby="caixote-add-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[min(44rem,calc(100dvh-1.5rem))] w-[min(34rem,calc(100vw-1.5rem))] overflow-hidden rounded-[24px] border border-stage-line bg-stage p-0 text-stage-ink shadow-2xl backdrop:bg-black/55"
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-stage-line px-5 pb-3 pt-4">
            <div className="min-w-0">
              <h2 id="caixote-add-title" className="text-lg font-extrabold tracking-tight">
                {t.caixote.addTitle}
              </h2>
              <p className="truncate text-xs font-bold uppercase tracking-[0.12em] text-stage-faint">{targetLabel}</p>
            </div>
            <button type="button" onClick={onClose} className={btnQuiet}>
              {t.caixote.done}
            </button>
          </div>

          <div role="tablist" aria-label={t.caixote.addTitle} className="flex gap-1 px-5 pt-3">
            {tabs.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => onTab(x.id)}
                className={
                  "min-h-10 flex-1 rounded-full px-2 text-sm font-bold transition-colors duration-200 ease-smooth focus-visible:outline-2 focus-visible:outline-stage-ink " +
                  (tab === x.id ? "bg-stage-ink text-stage" : "text-stage-soft hover:text-stage-ink")
                }
              >
                {x.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4">
            {tab === "search" && <SearchTab {...props} />}
            {tab === "lastfm" && <LastfmTab {...props} />}
            {tab === "upload" && <UploadTab {...props} />}
          </div>
        </div>
      )}
    </dialog>
  );
}

function Field({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-bold uppercase tracking-[0.12em] text-stage-faint">
        {label}
      </label>
      {children}
    </div>
  );
}

const input =
  "min-h-12 w-full rounded-2xl border border-stage-line bg-stage-card px-4 text-base text-stage-ink placeholder:text-stage-faint focus-visible:border-stage-ink focus-visible:outline-none";

function SearchTab({ inCaixote, onPlace }: Props) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<AlbumSearchItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const query = q.trim().replace(/\s+/g, " ");
  const ready = query.length >= 2;

  useEffect(() => {
    if (!ready) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/lastfm/album-search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        const body = await res.json();
        if (!res.ok) {
          setError(errorTitle(t, body));
          setResults(null);
        } else {
          setResults((body as AlbumSearchResponse).results);
        }
      } catch {
        if (!ctrl.signal.aborted) setError(t.errors.LASTFM_DOWN.title);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, ready, t]);

  const shown = ready ? results : null;

  return (
    <div className="flex flex-col gap-3">
      <Field label={t.caixote.searchLabel} htmlFor="caixote-q">
        <input
          id="caixote-q"
          type="search"
          data-autofocus
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.caixote.searchPlaceholder}
          className={input}
        />
      </Field>
      <p role="status" aria-live="polite" className="text-sm text-stage-soft empty:hidden">
        {!ready ? t.caixote.searchHint : loading ? t.caixote.searching : error ? error : shown?.length === 0 ? t.caixote.noResults(query) : ""}
      </p>
      {shown && shown.length > 0 && (
        <>
          <ul className="flex flex-col gap-1">
            {shown.map((r) => {
              const have = inCaixote.has(discKey(r));
              return (
                <li key={`${r.album}|${r.artist}`}>
                  <button
                    type="button"
                    onClick={() => onPlace({ album: r.album, artist: r.artist, image: imageOf(r.imageUrl) })}
                    className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors duration-150 hover:bg-stage-card focus-visible:outline-2 focus-visible:outline-stage-ink"
                  >
                    {r.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbUrl(r.imageUrl)} alt="" loading="lazy" className="size-12 shrink-0 rounded-md bg-stage-card object-cover" />
                    ) : (
                      <span aria-hidden className="size-12 shrink-0 rounded-md bg-stage-card" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{r.album}</span>
                      <span className="block truncate text-sm text-stage-soft">{r.artist}</span>
                    </span>
                    {have && (
                      <span className="shrink-0 rounded-full border border-stage-line px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-stage-faint">
                        {t.caixote.inCaixote}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-stage-faint">{t.caixote.searchCredit}</p>
        </>
      )}
    </div>
  );
}

function LastfmTab({ onFill, onClose }: Props) {
  const { t } = useI18n();
  const [user, setUser] = useState("");
  const [period, setPeriod] = useState<Period>("1month");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function fill() {
    const valid = validateUsername(user);
    if (!valid.ok) {
      setMessage(t.errors.BAD_REQUEST.title);
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/lastfm/top?user=${encodeURIComponent(valid.value)}&type=albums&period=${period}&limit=50`);
      const body = await res.json();
      if (!res.ok) {
        setMessage(errorTitle(t, body));
        return;
      }
      const items = (body as TopResponse).items as { name: string; artist?: string; imageUrl: string | null }[];
      const discs: StoredDisc[] = items.map((a) => ({ album: a.name, artist: a.artist ?? "", image: imageOf(a.imageUrl) }));
      // Capas que faltam: pergunta à rota do álbum (que também tenta a Deezer), só para os primeiros.
      const missing = discs.filter((d) => !d.image).slice(0, FILL_COVER_LOOKUPS);
      await mapWithLimit(missing, 3, async (d) => {
        try {
          const r = await fetch(`/api/lastfm/album?artist=${encodeURIComponent(d.artist)}&album=${encodeURIComponent(d.album)}`);
          if (r.ok) d.image = imageOf(((await r.json()) as { imageUrl?: string | null }).imageUrl);
        } catch {
          // fica sem capa
        }
      });
      const added = onFill(discs);
      setMessage(t.caixote.filled(added));
      if (added > 0) onClose();
    } catch {
      setMessage(t.errors.LASTFM_DOWN.title);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void fill();
      }}
    >
      <Field label={t.caixote.username} htmlFor="caixote-user">
        <input
          id="caixote-user"
          data-autofocus
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={15}
          value={user}
          onChange={(e) => setUser(e.target.value)}
          className={input}
        />
      </Field>
      <OptionGroup
        label={t.caixote.period}
        value={period}
        onChange={setPeriod}
        options={FILL_PERIODS.map((p) => ({ id: p, label: t.periods.short[p] ?? p }))}
      />
      <p className="text-sm text-stage-soft">{t.caixote.fillHint}</p>
      <button type="submit" disabled={loading || user.trim().length < 2} className={btnMain}>
        {loading ? t.caixote.loadingTop : t.caixote.fill}
      </button>
      <p role="status" aria-live="polite" className="text-sm font-bold text-stage-soft empty:hidden">
        {message}
      </p>
    </form>
  );
}

function UploadTab({ onPlace }: Props) {
  const { t } = useI18n();
  const [file, setFile] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [album, setAlbum] = useState("");
  const [artist, setArtist] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function pick(f: File | undefined) {
    if (!f || !f.type.startsWith("image/")) {
      if (f) setError(t.caixote.uploadError);
      return;
    }
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function put() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await prepareCover(file);
      const id = newImageId();
      await putImage(id, blob);
      onPlace({ album: album.trim() || t.caixote.untitled, artist: artist.trim(), image: { kind: "local", id } });
      setFile(null);
      setPreview(null);
      setAlbum("");
      setArtist("");
    } catch {
      setError(t.caixote.uploadError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={
          "flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed p-4 transition-colors duration-150 focus-within:outline-2 focus-within:outline-stage-ink " +
          (over ? "border-stage-ink bg-stage-ink/10" : "border-stage-line hover:border-stage-faint")
        }
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="size-20 shrink-0 rounded-md object-cover" />
        ) : (
          <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-md bg-stage-card text-3xl text-stage-faint">
            +
          </span>
        )}
        <span className="flex flex-col">
          <span className="font-bold">{t.caixote.uploadPick}</span>
          <span className="text-sm text-stage-soft [@media(pointer:coarse)]:hidden">{t.caixote.uploadDrop}</span>
        </span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <p className="text-xs text-stage-faint">{t.caixote.uploadNote}</p>
      <Field label={t.caixote.album} htmlFor="caixote-album">
        <input id="caixote-album" maxLength={120} value={album} onChange={(e) => setAlbum(e.target.value)} placeholder={t.caixote.albumPlaceholder} className={input} />
      </Field>
      <Field label={t.caixote.artist} htmlFor="caixote-artist">
        <input id="caixote-artist" maxLength={120} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder={t.caixote.artistPlaceholder} className={input} />
      </Field>
      <button type="button" disabled={!file || busy} onClick={() => void put()} className={btnMain}>
        {t.caixote.put}
      </button>
      <p role="status" aria-live="polite" className="text-sm font-bold text-stage-soft empty:hidden">
        {error}
      </p>
    </div>
  );
}
