// Vinil colorido de cada cena dos Stories do Beatback: as mesmas cores dos discos coloridos
// da vitrine do site (VINYL_FINISHES), escolhidas para contrastar com o fundo da cena e sem
// repetir a cor das cenas vizinhas. Função pura, com teste em scene-vinyls.test.ts.

import { hexToRgb } from "@/lib/recap/palettes";
import { pickVinylFinish } from "@/lib/vinyl-color";

/** Quantas cenas para trás não podem repetir a cor do vinil. */
const NO_REPEAT = 3;

/** Uma cor de vinil (hex) para cada fundo de cena, na ordem. */
export function sceneVinylColors(backgrounds: readonly string[], seed: string): string[] {
  const recent: string[] = [];
  return backgrounds.map((bg, i) => {
    const finish = pickVinylFinish(hexToRgb(bg), `${seed}-${i}`, new Set(recent));
    recent.push(finish.id);
    if (recent.length > NO_REPEAT) recent.shift();
    return finish.base;
  });
}
