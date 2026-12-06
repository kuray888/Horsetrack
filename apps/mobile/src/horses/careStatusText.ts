import { t } from "@/i18n";
import { formatDate } from "@/lib/dateFormat";
import type { CareStatus } from "@/horses/careStatus";

/** Ligne d'un soin dans le carnet « à jour » (cf. horses/careStatus.ts) :
 * jamais « en retard », une échéance passée est « à reprogrammer ». */
export function careStatusLine(s: CareStatus): { detail: string; action: string | null; ok: boolean } {
  switch (s.state) {
    case "planned":
      return { detail: t("Prévu le {date}", { date: formatDate(s.date!) }), action: null, ok: true };
    case "up_to_date":
      return { detail: t("À jour · prochain le {date}", { date: formatDate(s.date!) }), action: null, ok: true };
    case "overdue":
      return { detail: t("Échéance du {date} à reprogrammer", { date: formatDate(s.date!) }), action: t("Prévoir"), ok: false };
    case "recorded":
      return { detail: t("Dernier le {date}", { date: formatDate(s.lastDate!) }), action: t("Prévoir"), ok: false };
    default:
      return { detail: t("Pas encore noté"), action: t("Ajouter"), ok: false };
  }
}
