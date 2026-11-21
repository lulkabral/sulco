"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TrackPreview } from "@/lib/preview/deezer";

/**
 * Distribui até 3 prévias reais ao longo das cenas do Beatback 2026:
 * - Abertura e 4 Fases (0–1): faixa #1 (abre com impacto imediato)
 * - Pilha, Duelo e DNA (2–4): faixa #2 (entra em crossfade suave no bloco terracota)
 * - Clímax Álbum #1, Obsessão e Contracapa (5–7): faixa #3 (ou volta para a #1 se só houver 2)
 */
export function previewForSlide(previews: readonly TrackPreview[], slideIndex: number): TrackPreview | null {
  if (previews.length === 0) return null;
  if (previews.length === 1) return previews[0];
  if (slideIndex <= 1) return previews[0];
  if (slideIndex <= 4) return previews[1 % previews.length];
  return previews.length >= 3 ? previews[2] : previews[0];
}

const TARGET_GAIN = 0.88;
const INITIAL_FADE_SEC = 0.65;
const CROSSFADE_SEC = 0.95;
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
};

/**
 * Motor imperativo de áudio DJ Dual-Deck (Prato A + Prato B) com crossfade verdadeiro via Web Audio API.
 * Como `*.dzcdn.net` libera CORS (`*`), os GainNodes funcionam suavemente até no Safari do iOS
 * (onde `audio.volume` é somente leitura), com fallback automático para rampa em `audio.volume`.
 */
class DualDeckCrossfader {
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
  private previews: readonly TrackPreview[] = [];
  private cleanups: (() => void)[] = [];
  private onPlayingChange: (playing: boolean) => void;

  constructor(onPlayingChange: (playing: boolean) => void) {
    this.onPlayingChange = onPlayingChange;
    this.decks = [this.makeDeck(), this.makeDeck()];
    this.attachLoopHandlers();
  }

  setPreviews(previews: readonly TrackPreview[]) {
    this.previews = previews;
  }

  private makeDeck(): Deck {
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    el.loop = false;
    return { el, url: null, gain: null, source: null, pauseTimer: null, loopDipping: false };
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

  private preloadNext(currentUrl: string) {
    if (this.previews.length < 2) return;
    const idx = this.previews.findIndex((p) => p.previewUrl === currentUrl);
    const next = this.previews[(idx + 1) % this.previews.length];
    if (!next || next.previewUrl === currentUrl) return;
    const idleDeck = this.decks[1 - this.activeIdx];
    if (!idleDeck.el.paused || idleDeck.url === next.previewUrl) return;
    idleDeck.url = next.previewUrl;
    idleDeck.el.src = next.previewUrl;
    idleDeck.el.load();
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
          if (this.activeIdx !== outIdx) {
            outDeck.el.pause();
            this.preloadNext(preview.previewUrl);
          }
        }, fadeSec * 1000 + 120);
      } else {
        setTimeout(() => {
          if (myToken === this.transitionToken) this.preloadNext(preview.previewUrl);
        }, fadeSec * 1000 + 150);
      }
    };

    const attempt = inDeck.el.play();
    if (attempt && typeof attempt.then === "function") {
      attempt.then(startCrossfade).catch(() => {
        if (myToken === this.transitionToken) this.onPlayingChange(false);
      });
    } else {
      startCrossfade();
    }
  }

  unlockAndPlay() {
    this.unlocked = true;
    this.muted = false;
    this.ensureWebAudio();
    this.transitionTo(previewForSlide(this.previews, 0), INITIAL_FADE_SEC, true);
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

/** Hook React fino conectado ao motor DualDeckCrossfader (zero cliques secos, crossfade real). */
export function usePreviewAudio(previews: readonly TrackPreview[], slideIndex: number, active: boolean) {
  const engineRef = useRef<DualDeckCrossfader | null>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);

  const activePreview = previewForSlide(previews, slideIndex);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new DualDeckCrossfader((isPlaying) => setPlaying(isPlaying));
    }
    engineRef.current.setPreviews(previews);
    return engineRef.current;
  }, [previews]);

  const unlockAndPlay = useCallback(() => {
    setMuted(false);
    getEngine().unlockAndPlay();
  }, [getEngine]);

  const startSilent = useCallback(() => {
    setMuted(true);
    engineRef.current?.startSilent();
  }, []);

  const toggleMute = useCallback(() => {
    if (!activePreview) return;
    const next = !muted;
    setMuted(next);
    getEngine().setMuted(next, activePreview);
  }, [activePreview, getEngine, muted]);

  useEffect(() => {
    engineRef.current?.setPreviews(previews);
    engineRef.current?.syncPreview(activePreview, active && !muted);
  }, [previews, activePreview, active, muted]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  return {
    activePreview,
    hasAudio: previews.length > 0,
    muted,
    playing: playing && !muted && Boolean(activePreview),
    unlockAndPlay,
    startSilent,
    toggleMute,
  };
}
