// Contas puras dos cards de Tops no formato Stories (desenho de dezembro de 2026).

/**
 * Quanto um item pesa no total do período, em porcentagem inteira ("15% de tudo que você ouviu").
 * Sem total ou sem plays: null (a frase some). Nunca mostra 0% nem passa de 100%.
 */
export function shareOfTotal(plays: number, total: number | null | undefined): number | null {
  if (!total || total <= 0 || plays <= 0) return null;
  return Math.min(100, Math.max(1, Math.round((plays / total) * 100)));
}

export type GenreSizeOptions = {
  /** Tamanho da palavra de peso zero. */
  base: number;
  /** Quanto o nº 1 ganha acima da base. */
  range: number;
  /** Altura disponível para a lista inteira. */
  availH: number;
  /** Altura fixa de cada linha além da palavra (fotos, nomes e espaço). */
  extraPerRow: number;
  /** Altura da palavra em relação ao tamanho da fonte. */
  wordFactor: number;
};

/**
 * Tamanho de cada palavra do cartaz de gêneros: proporcional ao peso do nº 1 e,
 * se a lista não couber na altura, tudo diminui na mesma proporção.
 */
export function genreWordSizes(weights: readonly number[], o: GenreSizeOptions): number[] {
  if (weights.length === 0) return [];
  const top = weights[0] > 0 ? weights[0] : 1;
  const sizes = weights.map((w) => o.base + (o.range * Math.max(0, Math.min(w, top))) / top);
  const wordsH = sizes.reduce((sum, s) => sum + s * o.wordFactor, 0);
  const room = o.availH - o.extraPerRow * weights.length;
  if (wordsH <= room || room <= 0) return sizes.map(Math.round);
  const k = room / wordsH;
  return sizes.map((s) => Math.round(s * k));
}

/** Horas e minutos de um tempo em minutos (90 -> { h: 1, m: 30 }). */
export function hoursAndMinutes(minutes: number): { h: number; m: number } {
  const total = Math.max(0, Math.round(minutes));
  return { h: Math.floor(total / 60), m: total % 60 };
}
