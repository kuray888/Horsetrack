import { MONTHS, isSameDate } from "@/lib/dateFormat";
import { LOCALE, t } from "@/i18n";

/**
 * Textes de l'Accueil — logique pure, testée (todayFormat.test.ts). Sortis
 * de app/(tabs)/today.tsx avec le découpage de l'écran.
 */

const DAY_SHORT_BY_GETDAY = [t("Dim."), t("Lun."), t("Mar."), t("Mer."), t("Jeu."), t("Ven."), t("Sam.")];

/** « Aujourd'hui · 18:00 », « Demain », « Mer. 4 nov. · 9:30 ». */
export function formatWhen(date: Date, time?: string, now: Date = new Date()): string {
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const suffix = time ? ` · ${time}` : "";
  if (isSameDate(date, todayStart)) return `${t("Aujourd'hui")}${suffix}`;
  if (isSameDate(date, tomorrowStart)) return t("Demain{suffix}", { suffix: suffix });
  return `${DAY_SHORT_BY_GETDAY[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${suffix}`;
}

/** Ligne de date de l'en-tête de l'Accueil : « Lundi 30 novembre ». */
export function todayDateLine(now: Date = new Date()): string {
  const s = now.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function greeting(now: Date = new Date(), firstName?: string | null): string {
  const h = now.getHours();
  const word = h < 12 ? t("Bonjour") : h < 18 ? t("Bon après-midi") : t("Bonsoir");
  const name = firstName?.trim();
  return name ? `${word} ${name}` : word;
}

export function weeklyRecapMessage(done: number, total: number): string {
  if (total === 0) return t("Aucune séance planifiée cette semaine.");
  if (done === 0) return t("La semaine commence — à toi de planifier la première séance !");
  if (done === total) return t("Semaine parfaite ! Les {total} séances planifiées sont faites.", { total: total });
  return t("{done}/{total} séances faites cette semaine. Encore {left} pour finir en beauté.", {
    done,
    total,
    left: total - done,
  });
}

/** Seconde ligne de la carte « Aujourd'hui » vide : une seule information,
 * la plus utile (points à surveiller, sinon la prochaine échéance), ou rien
 * — le bouton « Planifier une séance » suffit alors. */
export function todayEmptyHint(alertsCount: number, next: { when: string; title: string } | null): string | null {
  if (alertsCount > 0) return t("{length} point{v} à surveiller plus bas{v2}.", { length: alertsCount, v: alertsCount > 1 ? "s" : "", v2: "" });
  if (next) return t("Prochaine échéance {v} : {title}.", { v: next.when.toLowerCase(), title: next.title });
  return null;
}
