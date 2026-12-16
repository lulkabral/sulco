// Nome mais curto para a imagem: tira do fim o que é só detalhe de edição ou participação,
// como "(Expanded Edition)", "(Deluxe)", "[Remastered 2011]", "(feat. Wizkid)" ou
// " - 2004 Remaster". Pura, com teste.

/** Palavras que marcam um parêntese (ou colchete) como detalhe, e não parte do nome. */
const DETAIL =
  /\b(feat\.?|ft\.?|featuring|with|from|deluxe|edition|edição|edicion|edición|expanded|remaster(ed)?|remasterizad[oa]|remasterizad[oa]s|anniversary|aniversário|bonus|version|versão|versión|super|special|especial)\b/i;

/** Tira os detalhes do fim do nome; se não sobrar nada, devolve o nome original. */
export function shortTitle(value: string): string {
  let out = value.trim();
  for (;;) {
    const group = out.match(/\s*[([]([^()[\]]*)[)\]]\s*$/);
    if (group && DETAIL.test(group[1])) {
      out = out.slice(0, group.index).trim();
      continue;
    }
    const dash = out.match(/\s+[-–]\s+([^-–]*remaster[^-–]*)$/i);
    if (dash) {
      out = out.slice(0, dash.index).trim();
      continue;
    }
    break;
  }
  return out || value.trim();
}
