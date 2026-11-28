// A pilha do ano (cena 4): os minutos viram LPs empilhados, comparados a um objeto na mesma escala.
// docs/beatback/PLANO-BEATBACK.md, seção 5, item 4.

export const LP_MIN = 44;
export const LP_MM = 4;

export type CompareId = "speaker" | "ukulele" | "guitar" | "person" | "door" | "floor" | "giraffe" | "building";

/** Objetos de comparação: altura e largura em cm. O desenho fica em pilha-shapes. */
export const COMPARE: readonly { id: CompareId; h: number; w: number }[] = [
  { id: "speaker", h: 30, w: 20 },
  { id: "ukulele", h: 55, w: 22 },
  { id: "guitar", h: 100, w: 39 },
  { id: "person", h: 170, w: 46 },
  { id: "door", h: 210, w: 92 },
  { id: "floor", h: 300, w: 160 },
  { id: "giraffe", h: 550, w: 230 },
  { id: "building", h: 1000, w: 420 },
];

export type PilhaKind = "near" | "same" | "taller";

export type Pilha = {
  lps: number;
  cm: number;
  obj: (typeof COMPARE)[number];
  /** Quase (< 93%), do tamanho (até 107%) ou mais alto que o objeto. */
  kind: PilhaKind;
};

/** lps = minutos ÷ 44; cm = lps × 4 mm; o objeto é o mais próximo em escala logarítmica. */
export function pilhaData(minutes: number): Pilha {
  const lps = Math.round(minutes / LP_MIN);
  const cm = Math.round((lps * LP_MM) / 10);
  const safe = Math.max(cm, 1);
  const obj = COMPARE.reduce((a, b) => (Math.abs(Math.log(safe / b.h)) < Math.abs(Math.log(safe / a.h)) ? b : a));
  const r = cm / obj.h;
  const kind: PilhaKind = r < 0.93 ? "near" : r <= 1.07 ? "same" : "taller";
  return { lps, cm, obj, kind };
}

/** Altura escrita: em cm até 99 e em metros a partir de 100 ("1,82 m"). */
export function formatHeight(cm: number, intlLocale: string): string {
  if (cm < 100) return `${cm} cm`;
  return `${(cm / 100).toLocaleString(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
}

/** Escala da régua: a pilha e o objeto cabem na área; frase longa (> 26 letras) encolhe a área. */
export function pilhaScale(p: Pilha, phrase: string) {
  const two = [...phrase].length > 26;
  const top = Math.max(p.cm, p.obj.h) * 1.12;
  const area = two ? 30 : 35;
  const k = area / top;
  const step = [10, 20, 50, 100, 200, 500, 1000].find((st) => top / st <= 7) ?? 1000;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const stackH = p.cm * k;
  const slices = Math.max(10, Math.min(46, Math.round(stackH / 0.75)));
  return { two, top, area, k, step, ticks, stackH, slices };
}
