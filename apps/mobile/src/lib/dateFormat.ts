import { LANG, t, type Lang } from "@/i18n";

const SHORT_MONTHS: Record<Lang, string[]> = {
  fr: ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."],
  de: ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."],
  it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
  nl: ["jan.", "feb.", "mrt.", "apr.", "mei", "jun.", "jul.", "aug.", "sep.", "okt.", "nov.", "dec."],
  pl: ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"],
  pt: ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."],
  sv: ["jan.", "feb.", "mars", "apr.", "maj", "juni", "juli", "aug.", "sep.", "okt.", "nov.", "dec."],
};
export const MONTHS = SHORT_MONTHS[LANG] ?? SHORT_MONTHS.en;

/** Initiales des jours, lundi en tête. */
const DAY_INITIALS: Record<Lang, string[]> = {
  fr: ["L", "M", "M", "J", "V", "S", "D"],
  en: ["M", "T", "W", "T", "F", "S", "S"],
  es: ["L", "M", "X", "J", "V", "S", "D"],
  de: ["M", "D", "M", "D", "F", "S", "S"],
  it: ["L", "M", "M", "G", "V", "S", "D"],
  nl: ["M", "D", "W", "D", "V", "Z", "Z"],
  pl: ["P", "W", "Ś", "C", "P", "S", "N"],
  pt: ["S", "T", "Q", "Q", "S", "S", "D"],
  sv: ["M", "T", "O", "T", "F", "L", "S"],
};
export const DAY_LABELS = DAY_INITIALS[LANG] ?? DAY_INITIALS.en;
export const WEEK_DAYS_FULL = [t("Lundi"), t("Mardi"), t("Mercredi"), t("Jeudi"), t("Vendredi"), t("Samedi"), t("Dimanche")];

export function formatDate(date: Date): string {
  // Allemand : « 9. Dez. 2026 » (le point du jour).
  const day = LANG === "de" ? `${date.getDate()}.` : String(date.getDate());
  return `${day} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Jour au format AAAA-MM-JJ, en heure locale : c'est la date que le cavalier
 * a saisie (les dates sont stockées à minuit local, cf. serverDate.ts). Seul
 * format lu sans ambiguïté par les tableurs (export) et par Swift (widget). */
export function isoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function isSameDate(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatDuration(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return t("{m} min", { m: m });
  if (m === 0) return t("{h} h", { h: h });
  return t("{h} h {m}", { h: h, m: m });
}
