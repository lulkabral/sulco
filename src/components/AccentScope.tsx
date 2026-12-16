"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { COVER_PALETTE_ID, type Palette } from "@/lib/recap/palettes";
import { anyPaletteById } from "@/lib/recap/press-palettes";
import { parsePrefs, readPrefsRaw, subscribePrefs } from "@/lib/recap/prefs";
import { DEFAULT_UI_ACCENT, DEFAULT_UI_ACCENT_LIGHT, uiAccentFor, uiAccentLightFor } from "@/lib/recap/ui-accent";
import type { Tab } from "@/lib/tabs";
import { parseTopsPrefs, readTopsPrefsRaw, subscribeTopsPrefs } from "@/lib/tops-card/prefs";

/** Para o recap/tops avisar a paleta tirada da capa nº 1 (usada quando a escolha é "Cor da capa" / "Cor do #1"). */
const CoverPaletteContext = createContext<(p: Palette | null) => void>(() => {});

export function useReportCoverPalette() {
  return useContext(CoverPaletteContext);
}

/**
 * Página do perfil: o destaque da interface (botões, item escolhido, aba ativa, foco) usa a
 * cor da paleta escolhida para a imagem (no Recap ou no Tops). Se ela não passar no contraste
 * AA, fica o âmbar. No modo claro, a cor é escurecida até ficar legível no papel.
 */
export function AccentScope({ tab = "recap", children }: { tab?: Tab; children: ReactNode }) {
  const recapRaw = useSyncExternalStore(subscribePrefs, readPrefsRaw, () => null);
  const topsRaw = useSyncExternalStore(subscribeTopsPrefs, readTopsPrefsRaw, () => null);
  const recapPaletteId = useMemo(() => {
    const prefs = parsePrefs(recapRaw);
    return prefs.layout === "prensagem" ? prefs.pressPaletteId : prefs.paletteId;
  }, [recapRaw]);
  const topsPaletteId = useMemo(() => parseTopsPrefs(topsRaw).paletteId, [topsRaw]);
  const paletteId = tab === "tops" ? topsPaletteId : recapPaletteId;
  const [coverPalette, setCoverPalette] = useState<Palette | null>(null);

  const palette = paletteId === COVER_PALETTE_ID ? coverPalette : anyPaletteById(paletteId);
  // Uma versão para cada tema; o globals.css (.accent-scope) escolhe a do tema aberto.
  const dark = (palette ? uiAccentFor(palette) : null) ?? DEFAULT_UI_ACCENT;
  const light = palette ? uiAccentLightFor(palette) : DEFAULT_UI_ACCENT_LIGHT;
  const style = {
    "--accent-d": dark.accent,
    "--accent-d-hover": dark.hover,
    "--accent-d-ink": dark.ink,
    "--accent-l": light.accent,
    "--accent-l-hover": light.hover,
    "--accent-l-ink": light.ink,
  } as CSSProperties;

  return (
    <CoverPaletteContext.Provider value={setCoverPalette}>
      <div className="accent-scope contents" style={style}>
        {children}
      </div>
    </CoverPaletteContext.Provider>
  );
}
