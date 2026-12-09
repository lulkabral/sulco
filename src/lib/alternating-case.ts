/**
 * Nomes escritos com letras alternadas ("lOsT wEeKeNd", da Phoebe Bridgers no Last.fm) viram
 * a escrita normal ("Lost Weekend", como na Deezer). Só mexe quando todas as palavras de 2 letras
 * ou mais alternam maiúscula e minúscula letra a letra e há pelo menos 6 letras nelas; assim
 * nomes como "iPhone", "MoMA", "dEUS" ou "IZA" ficam como estão.
 */
const MIN_LETTERS = 6;

function isUpper(ch: string): boolean {
  return ch !== ch.toLocaleLowerCase() && ch === ch.toLocaleUpperCase();
}

function hasCase(ch: string): boolean {
  return ch.toLocaleUpperCase() !== ch.toLocaleLowerCase();
}

function alternates(word: string): boolean {
  const letters = [...word];
  if (!letters.every(hasCase)) return false;
  for (let i = 1; i < letters.length; i++) {
    if (isUpper(letters[i]) === isUpper(letters[i - 1])) return false;
  }
  return true;
}

export function fixAlternatingCase(text: string): string {
  const words = (text.match(/\p{L}+/gu) ?? []).filter((w) => [...w].length >= 2);
  const letters = words.reduce((n, w) => n + [...w].length, 0);
  if (letters < MIN_LETTERS || !words.every(alternates)) return text;
  return text.replace(/\p{L}+/gu, (w) => {
    const [first, ...rest] = [...w];
    return first.toLocaleUpperCase() + rest.join("").toLocaleLowerCase();
  });
}
