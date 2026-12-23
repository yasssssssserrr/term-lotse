export type UiLang = "de" | "en";

let current: UiLang = "de";
export const uiLang = () => current;
export const setUiLang = (l: UiLang) => void (current = l);

/** Both texts stand side by side at the place of use, so neither can go missing. */
export const t = (de: string, en: string) => (current === "de" ? de : en);

/** "de" -> "Deutsch"; names that are not language codes are returned unchanged. */
export function langName(lang: string): string {
  if (!/^[a-z]{2}$/.test(lang)) return lang;
  return new Intl.DisplayNames([current], { type: "language" }).of(lang) ?? lang;
}

/** "1 Zeile" or "5 Zeilen": number and noun that belong together. */
export const plural = (n: number, de: [string, string], en: [string, string]) => `${num(n)} ${t(...([de, en].map((x) => x[n === 1 ? 0 : 1]) as [string, string]))}`;

export const num = (n: number) => n.toLocaleString(current === "de" ? "de-DE" : "en-GB");
