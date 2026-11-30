"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isPreviewFresh, type TrackPreview } from "@/lib/preview/deezer";

const TARGET_GAIN = 0.88;
const INITIAL_FADE_SEC = 0.65;
// Troca de capítulo: crossfade longo, de trilha (a música não muda a cada tempo).
const CROSSFADE_SEC = 2.2;
const MUTE_FADE_SEC = 0.26;
const LOOP_OUT_MARGIN_SEC = 1.4;
const LOOP_IN_SEC = 0.85;

type Deck = {
  el: HTMLAudioElement;
  url: string | null;
  gain: GainNode | null;
  source: MediaElementAudioSourceNode | null;
  pauseTimer: ReturnType<typeof setTimeout> | null;
  loopDipping: boolean;
  /** Já pediu a próxima música da trilha nesta reprodução (para não pedir de novo). */
  handedOff: boolean;
};

/**
 * Motor imperativo de áudio DJ Dual-Deck (Prato A + Prato B) com crossfade verdadeiro via Web Audio API.
 * Como `*.dzcdn.net` libera CORS (`*`), os GainNodes funcionam suavemente até no Safari do iOS
 * (onde `audio.volume` é somente leitura), com fallback automático para rampa em `audio.volume`.
 */
export class DualDeckCrossfader {
  private decks: [Deck, Deck];
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private webAudioDisabled = false;
  private activeIdx: 0 | 1 = 0;
  private currentUrl: string | null = null;
  private unlocked = false;
  private muted = true;
  private transitionToken = 0;
  private rafIds: number[] = [];
  private cleanups: (() => void)[] = [];
  private onPlayingChange: (playing: boolean) => void;
  /** Próxima música quando a prévia está acabando (sem ela, a mesma recomeça). */
  private nextProvider: (() => TrackPreview | null) | null = null;
  /** Uma prévia falhou ao carregar (link recusado): devolve outra para tocar no lugar. */
  private failProvider: ((failed: TrackPreview) => TrackPreview | null) | null = null;

  constructor(onPlayingChange: (playing: boolean) => void) {
    this.onPlayingChange = onPlayingChange;
    this.decks = [this.makeDeck(), this.makeDeck()];
    this.attachLoopHandlers();
  }

  setNextProvider(fn: (() => TrackPreview | null) | null) {
    this.nextProvider = fn;
  }

  setFailProvider(fn: ((failed: TrackPreview) => TrackPreview | null) | null) {
    this.failProvider = fn;
  }

  private makeDeck(): Deck {
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    el.loop = false;
    return { el, url: null, gain: null, source: null, pauseTimer: null, loopDipping: false, handedOff: false };
  }

  private clearTimer(deck: Deck) {
    if (deck.pauseTimer !== null) {
      clearTimeout(deck.pauseTimer);
      deck.pauseTimer = null;
    }
  }

  private attachLoopHandlers() {
    this.decks.forEach((deck, idx) => {
      const onTimeUpdate = () => {
        if (this.activeIdx !== idx || this.muted || deck.loopDipping) return;
        const dur = deck.el.duration;
        if (!Number.isFinite(dur) || dur < 5) return;
        // A prévia de 30 s está acabando: segue para outra música da trilha, em crossfade,
        // em vez de repetir a mesma (o capítulo ainda não acabou).
        // Começa uns 4 s antes do fim: dá tempo de a próxima carregar e o crossfade terminar.
        if (!deck.handedOff && deck.el.currentTime >= dur - CROSSFADE_SEC - 1.6) {
          deck.handedOff = true;
          const next = this.nextProvider?.();
          if (next && next.previewUrl !== this.currentUrl) {
            this.transitionTo(next, CROSSFADE_SEC);
            return;
          }
        }
        if (deck.el.currentTime >= dur - LOOP_OUT_MARGIN_SEC) {
          deck.loopDipping = true;
          this.rampDeck(deck, null, 0.03, Math.max(0.4, dur - deck.el.currentTime - 0.1));
        }
      };

      const onEnded = () => {
        if (this.activeIdx !== idx || this.muted || !this.unlocked) return;
        deck.loopDipping = false;
        deck.el.currentTime = 0;
        const p = deck.el.play();
        const afterPlay = () => {
          if (this.activeIdx === idx && !this.muted) {
            this.rampDeck(deck, 0.03, TARGET_GAIN, LOOP_IN_SEC);
          }
        };
        if (p && typeof p.then === "function") p.then(afterPlay).catch(() => {});
        else afterPlay();
      };

      deck.el.addEventListener("timeupdate", onTimeUpdate);
      deck.el.addEventListener("ended", onEnded);
      this.cleanups.push(() => {
        deck.el.removeEventListener("timeupdate", onTimeUpdate);
        deck.el.removeEventListener("ended", onEnded);
      });
    });
  }

  private ensureWebAudio(): boolean {
    if (this.webAudioDisabled) return false;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          this.webAudioDisabled = true;
          return false;
        }
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.setValueAtTime(1, ctx.currentTime);
        master.connect(ctx.destination);

        for (const deck of this.decks) {
          deck.source = ctx.createMediaElementSource(deck.el);
          deck.gain = ctx.createGain();
          deck.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          deck.source.connect(deck.gain);
          deck.gain.connect(master);
        }
        this.ctx = ctx;
        this.master = master;
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return true;
    } catch {
      this.webAudioDisabled = true;
      return false;
    }
  }

  private rampDeck(deck: Deck, from: number | null, to: number, seconds: number) {
    if (this.ctx && deck.gain) {
      const now = this.ctx.currentTime;
      const g = deck.gain.gain;
      const startVal = from ?? Math.max(0.0001, g.value);
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, startVal), now);
      g.linearRampToValueAtTime(Math.max(0.0001, to), now + seconds);
      return;
    }

    const startVal = from ?? deck.el.volume;
    const startTime = performance.now();
    const durMs = Math.max(16, seconds * 1000);
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durMs);
      const eased = 0.5 - 0.5 * Math.cos(t * Math.PI);
      try {
        deck.el.volume = Math.max(0, Math.min(1, startVal + (to - startVal) * eased));
      } catch {
        return;
      }
      if (t < 1) {
        const id = requestAnimationFrame(step);
        this.rafIds.push(id);
      }
    };
    this.rafIds.push(requestAnimationFrame(step));
  }

  transitionTo(preview: TrackPreview | null, fadeSec: number, forceRestart = false) {
    const hasWebAudio = this.ensureWebAudio();
    const myToken = ++this.transitionToken;

    if (!preview) {
      for (const d of this.decks) {
        this.clearTimer(d);
        this.rampDeck(d, null, 0.0001, MUTE_FADE_SEC);
        d.pauseTimer = setTimeout(() => d.el.pause(), MUTE_FADE_SEC * 1000 + 40);
      }
      this.currentUrl = null;
      this.onPlayingChange(false);
      return;
    }

    const outIdx = this.activeIdx;
    const outDeck = this.decks[outIdx];
    const sameTrack = this.currentUrl === preview.previewUrl;

    if (sameTrack && !forceRestart && !outDeck.el.paused) {
      this.onPlayingChange(true);
      return;
    }

    if (hasWebAudio && this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(1, now);
    }

    const inIdx: 0 | 1 = sameTrack && !forceRestart ? outIdx : ((1 - outIdx) as 0 | 1);
    const inDeck = this.decks[inIdx];
    this.clearTimer(inDeck);
    inDeck.loopDipping = false;
    inDeck.handedOff = false;

    if (inDeck.url !== preview.previewUrl) {
      inDeck.url = preview.previewUrl;
      inDeck.el.src = preview.previewUrl;
    }
    if (forceRestart || !sameTrack) {
      try {
        inDeck.el.currentTime = 0;
      } catch {
        // Alguns navegadores só liberam seek após metadata.
      }
    }

    if (hasWebAudio && this.ctx && inDeck.gain) {
      inDeck.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      inDeck.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    } else {
      try {
        inDeck.el.volume = 0.01;
      } catch {
        // iOS sem Web Audio ignora volume.
      }
    }
    inDeck.el.muted = false;

    const startCrossfade = () => {
      if (myToken !== this.transitionToken || this.muted) {
        inDeck.el.pause();
        return;
      }
      this.activeIdx = inIdx;
      this.currentUrl = preview.previewUrl;
      this.onPlayingChange(true);

      this.rampDeck(inDeck, 0.0001, TARGET_GAIN, fadeSec);

      if (inIdx !== outIdx && !outDeck.el.paused) {
        this.clearTimer(outDeck);
        this.rampDeck(outDeck, null, 0.0001, fadeSec);
        outDeck.pauseTimer = setTimeout(() => {
          if (this.activeIdx !== outIdx) outDeck.el.pause();
        }, fadeSec * 1000 + 120);
      }
    };

    const attempt = inDeck.el.play();
    if (attempt && typeof attempt.then === "function") {
      attempt.then(startCrossfade).catch(() => {
        if (myToken !== this.transitionToken) return;
        // O link da prévia não abriu: tenta outra música da trilha (a anterior segue até lá).
        const alt = !this.muted && inDeck.el.error ? this.failProvider?.(preview) : null;
        if (alt && alt.previewUrl !== preview.previewUrl) this.transitionTo(alt, fadeSec);
        else if (outDeck.el.paused) this.onPlayingChange(false);
      });
    } else {
      startCrossfade();
    }
  }

  /** Destrava o áudio (chamar dentro do toque da pessoa) e toca a prévia, se houver. */
  start(preview: TrackPreview | null) {
    this.unlocked = true;
    this.muted = false;
    this.ensureWebAudio();
    this.transitionTo(preview, INITIAL_FADE_SEC, true);
    if (preview) this.unlockIdle(preview.previewUrl);
  }

  /**
   * O iOS só deixa um elemento de áudio tocar sozinho depois de um play() dentro de um toque.
   * Dá o play mudo no prato livre agora, para os crossfades seguintes não ficarem em silêncio.
   */
  private unlockIdle(url: string) {
    // O prato que acabou de receber a música já está tocando; o outro está parado.
    const idle = this.decks.find((d) => d.el.paused && d.el.src !== url) ?? this.decks.find((d) => d.el.paused);
    if (!idle) return;
    if (!idle.url) {
      idle.url = url;
      idle.el.src = url;
    }
    idle.el.muted = true;
    const token = this.transitionToken;
    const p = idle.el.play();
    // Pausa logo depois, a não ser que uma troca nova já tenha escolhido este prato.
    const stop = () => {
      if (this.transitionToken === token) idle.el.pause();
      idle.el.muted = false;
    };
    if (p && typeof p.then === "function") p.then(stop).catch(() => (idle.el.muted = false));
    else stop();
  }

  startSilent() {
    this.unlocked = false;
    this.muted = true;
    this.onPlayingChange(false);
    for (const d of this.decks) {
      this.clearTimer(d);
      d.el.pause();
    }
  }

  syncPreview(preview: TrackPreview | null, active: boolean) {
    if (!active || this.muted || !this.unlocked) return;
    if (!preview) {
      if (this.currentUrl !== null) this.transitionTo(null, CROSSFADE_SEC);
      return;
    }
    if (this.currentUrl !== preview.previewUrl) {
      this.transitionTo(preview, CROSSFADE_SEC);
    }
  }

  setMuted(nextMuted: boolean, currentPreview: TrackPreview | null) {
    if (!nextMuted) {
      if (!currentPreview) return;
      this.unlocked = true;
      this.muted = false;
      if (this.ensureWebAudio() && this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(0.0001, now);
        this.master.gain.linearRampToValueAtTime(1, now + 0.35);
      }
      this.transitionTo(currentPreview, 0.38, false);
      return;
    }

    this.muted = true;
    this.onPlayingChange(false);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(0.0001, now + MUTE_FADE_SEC);
    }
    for (const d of this.decks) {
      this.clearTimer(d);
      if (!this.ctx) this.rampDeck(d, null, 0.0001, MUTE_FADE_SEC);
      d.pauseTimer = setTimeout(() => {
        if (this.muted) d.el.pause();
      }, MUTE_FADE_SEC * 1000 + 30);
    }
  }

  dispose() {
    for (const id of this.rafIds) cancelAnimationFrame(id);
    this.rafIds = [];
    for (const fn of this.cleanups) fn();
    this.cleanups = [];
    for (const d of this.decks) {
      this.clearTimer(d);
      d.el.pause();
      d.el.removeAttribute("src");
      d.el.load();
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
    }
  }
}

/** Música que pode tocar numa cena: o texto do "tocando agora" leva a ela. */
export type NowPlayingTrack = { title: string; artist: string };

/** Texto da pílula "tocando agora" de uma música (o mesmo que as cenas mostram). */
export const nowPlayingText = (t: NowPlayingTrack) => `${t.title} · ${t.artist}`;

type PreviewResponse = { previewUrl: string | null; link: string | null; title: string | null; artist: string | null };

/** O link da prévia ainda vai tocar (a Deezer recusa links vencidos, e aí não sai som). */
const isLive = (p: TrackPreview | null | undefined): boolean => Boolean(p) && isPreviewFresh(p!.previewUrl, Date.now());

/**
 * Prévias de 30 s do Beatback v20, com crossfade conforme o "tocando agora" de cada tempo.
 * As prévias que o loader já achou tocam na hora; as outras músicas das cenas (primeiro play,
 * loop, faixa escondida...) são buscadas em /api/preview quando a cena pede, uma por vez.
 * O som só começa no toque da pessoa (`start`), como o iOS exige.
 */
export function usePreviewAudio(previews: readonly TrackPreview[], known: ReadonlyMap<string, NowPlayingTrack>) {
  const engineRef = useRef<DualDeckCrossfader | null>(null);
  const cache = useRef(new Map<string, Promise<TrackPreview | null>>());
  /** As prévias já resolvidas, para o primeiro toque tocar a certa sem esperar (iOS). */
  const ready = useRef(new Map<string, TrackPreview | null>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const current = useRef<string | null>(null);
  const last = useRef<TrackPreview | null>(null);
  const started = useRef(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);

  const engine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new DualDeckCrossfader((on) => setPlaying(on));
    return engineRef.current;
  }, []);

  // As prévias já achadas pelo loader respondem na hora, se o link ainda não venceu
  // (os dados podem vir do cache da sessão, com links de vários minutos atrás).
  useEffect(() => {
    for (const p of previews) {
      if (!isLive(p)) continue;
      cache.current.set(nowPlayingText(p), Promise.resolve(p));
      ready.current.set(nowPlayingText(p), p);
    }
  }, [previews]);

  /** Esquece uma prévia que venceu ou não abriu, para a próxima busca trazer um link novo. */
  const forget = useCallback((url: string) => {
    for (const [text, p] of ready.current) {
      if (p?.previewUrl !== url) continue;
      ready.current.delete(text);
      cache.current.delete(text);
    }
  }, []);

  const resolve = useCallback(
    (text: string): Promise<TrackPreview | null> => {
      const had = ready.current.get(text);
      if (had && !isLive(had)) forget(had.previewUrl);
      const hit = cache.current.get(text);
      if (hit) return hit;
      const track = known.get(text);
      if (!track) return Promise.resolve(null);
      const job = queue.current.then(async () => {
        try {
          const res = await fetch(`/api/preview?${new URLSearchParams({ artist: track.artist, track: track.title })}`, {
            cache: "no-store",
          });
          const body = (await res.json()) as PreviewResponse;
          return body.previewUrl && body.title && body.artist
            ? { previewUrl: body.previewUrl, link: body.link, title: body.title, artist: body.artist }
            : null;
        } catch {
          return null;
        }
      });
      queue.current = job;
      cache.current.set(text, job);
      void job.then((p) => ready.current.set(text, p));
      return job;
    },
    [known, forget],
  );

  /** O que já tocou nesta visita (para a próxima música ser uma que ainda não tocou). */
  const history = useRef<string[]>([]);
  /** Prévias cujo link não abriu: não são escolhidas de novo. */
  const broken = useRef(new Set<string>());
  const remember = (p: TrackPreview) => {
    last.current = p;
    history.current = [...history.current.filter((u) => u !== p.previewUrl), p.previewUrl];
  };

  /** Uma música da trilha que ainda não tocou; se todas tocaram, a que tocou há mais tempo. */
  const pickNext = useCallback((): TrackPreview | null => {
    const now = last.current?.previewUrl;
    const all = [...ready.current.values()].filter(
      (p): p is TrackPreview => isLive(p) && p!.previewUrl !== now && !broken.current.has(p!.previewUrl),
    );
    const unique = [...new Map(all.map((p) => [p.previewUrl, p])).values()];
    const fresh = unique.find((p) => !history.current.includes(p.previewUrl));
    if (fresh) return fresh;
    return unique.sort((a, b) => history.current.indexOf(a.previewUrl) - history.current.indexOf(b.previewUrl))[0] ?? null;
  }, []);

  const play = useCallback(
    (p: TrackPreview | null) => {
      // A música do capítulo não tem prévia: entra outra que ainda não tocou (não repete a atual).
      const pick = (p && !broken.current.has(p.previewUrl) ? p : null) ?? pickNext();
      if (!pick) return;
      remember(pick);
      engineRef.current?.syncPreview(pick, true);
    },
    [pickNext],
  );

  /** Destrava o som e começa a tocar. Chamar dentro do toque (o "Tocar meu ano"). */
  const start = useCallback(
    (text: string | null) => {
      started.current = true;
      setMuted(false);
      current.current = text;
      let known = text ? ready.current.get(text) : undefined;
      // Link vencido (a pessoa ficou um tempo na abertura): busca um novo enquanto outra toca.
      if (known && !isLive(known)) {
        forget(known.previewUrl);
        known = undefined;
      }
      // O play precisa acontecer já, dentro do toque (senão o celular bloqueia o som). Se a prévia
      // da abertura ainda não chegou (ou não existe), toca outra da trilha que já está pronta e
      // troca para a certa quando ela chegar.
      const fallback =
        [...ready.current.values()].find((p): p is TrackPreview => isLive(p)) ?? previews.find((p) => isLive(p)) ?? null;
      const first = known ?? fallback;
      if (first) remember(first);
      const e = engine();
      e.setNextProvider(() => {
        const next = pickNext();
        if (next) remember(next);
        return next;
      });
      e.setFailProvider((failed) => {
        broken.current.add(failed.previewUrl);
        history.current = history.current.filter((u) => u !== failed.previewUrl);
        forget(failed.previewUrl);
        const next = pickNext();
        if (next) {
          remember(next);
          return next;
        }
        // Nenhuma outra pronta: busca de novo a música da cena atual (link novo) e toca.
        const now = current.current;
        if (now) void resolve(now).then((p) => current.current === now && play(p));
        return null;
      });
      e.start(first);
      if (text && known === undefined) void resolve(text).then((p) => current.current === text && play(p));
    },
    [engine, previews, resolve, play, pickNext, forget],
  );

  /** Busca antes as prévias da trilha num único lote (POST /api/preview), para as trocas não esperarem. */
  const prefetch = useCallback(
    (texts: readonly string[]) => {
      const missing: { text: string; track: NowPlayingTrack }[] = [];
      for (const text of new Set(texts)) {
        const had = ready.current.get(text);
        if (had && !isLive(had)) forget(had.previewUrl);
        if (cache.current.has(text)) continue;
        const track = known.get(text);
        if (!track) continue;
        missing.push({ text, track });
      }
      if (missing.length === 0) return;

      const MAX_BATCH = 20;
      for (let i = 0; i < missing.length; i += MAX_BATCH) {
        const chunk = missing.slice(i, i + MAX_BATCH);
        const batchPromise = fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tracks: chunk.map((c) => ({ artist: c.track.artist, track: c.track.title })),
          }),
        })
          .then(async (res) => {
            if (!res.ok) return null;
            const body = (await res.json()) as { results?: (PreviewResponse | null)[] };
            return Array.isArray(body.results) ? body.results : null;
          })
          .catch(() => null);

        chunk.forEach(({ text }, idx) => {
          const itemPromise = batchPromise.then((list) => {
            if (list === null) {
              if (cache.current.get(text) === itemPromise) cache.current.delete(text);
              return null;
            }
            const raw = list[idx];
            const preview =
              raw && raw.previewUrl && raw.title && raw.artist
                ? { previewUrl: raw.previewUrl, link: raw.link, title: raw.title, artist: raw.artist }
                : null;
            ready.current.set(text, preview);
            return preview;
          });
          cache.current.set(text, itemPromise);
        });
      }
    },
    [known, forget],
  );

  /** A cena trocou o "tocando agora": crossfade para a prévia dela (sem prévia, segue a atual). */
  const setTrack = useCallback(
    (text: string | null) => {
      current.current = text;
      if (!text || !started.current) return;
      void resolve(text).then((p) => {
        if (current.current === text) play(p);
      });
    },
    [resolve, play],
  );

  const toggleMute = useCallback(() => {
    if (!started.current) {
      start(current.current);
      return;
    }
    const next = !muted;
    setMuted(next);
    engine().setMuted(next, last.current);
  }, [engine, muted, start]);

  useEffect(
    () => () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    },
    [],
  );

  return { start, prefetch, setTrack, toggleMute, muted, playing: playing && !muted };
}
