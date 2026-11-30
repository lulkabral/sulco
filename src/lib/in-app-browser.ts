/**
 * O site está aberto no navegador de dentro de um app (Instagram, TikTok, Facebook...)?
 * Nesses navegadores o download de arquivo costuma falhar sem aviso, principalmente no Android.
 * Pura, com teste: recebe o `navigator.userAgent`.
 */
const IN_APP_RE =
  /Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|Bytedance|TikTok|Snapchat|Pinterest|LinkedInApp|Line\/|Threads|Twitter|\bwv\)/i;

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP_RE.test(userAgent);
}
