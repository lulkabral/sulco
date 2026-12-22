// Ficha em partes (rotas track-profile e album-profile): uma linha JSON por parte (NDJSON), na ordem
// em que ficam prontas. A 1ª chega em ~1 s; as outras (tabela, faixas) podem levar mais. Sem rede aqui.

export type ProfilePart = { part: string; data: unknown };

/** Uma parte numa linha. */
export function encodePart(part: string, data: unknown): string {
  return `${JSON.stringify({ part, data })}\n`;
}

/** Separa as partes completas de um pedaço de texto e devolve o resto incompleto para o próximo. */
export function parseParts(buffer: string, chunk: string): { parts: ProfilePart[]; rest: string } {
  const lines = (buffer + chunk).split("\n");
  const rest = lines.pop() ?? "";
  const parts: ProfilePart[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const parsed: unknown = JSON.parse(line);
      if (parsed && typeof parsed === "object" && typeof (parsed as ProfilePart).part === "string") {
        parts.push(parsed as ProfilePart);
      }
    } catch {
      // Linha quebrada: a parte fica faltando e a ficha mostra o erro daquela parte.
    }
  }
  return { parts, rest };
}
