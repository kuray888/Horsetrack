import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";
import { formatDate, isoDay } from "@/lib/dateFormat";
import type { CheckInState } from "@/today/checkIn";
import { t } from "@/i18n";

/**
 * Gin écrit le premier (onglet Coach, 1.4.0) : deux ou trois phrases tirées
 * du carnet, sans appel à l'IA (gratuit, hors ligne). Seulement des faits
 * notés : une échéance calculée d'un soin enregistré, un concours prévu, la
 * réponse du jour. Jamais un soin « en retard » sans saisie. Pur, testé.
 */
export type GinMessage = { id: "checkin" | "care_due" | "competition"; text: string; action?: { label: string; href: string } };

type ApptLike = { horseId: string | null; type: string; title: string; date: Date; nextDueDate: Date | null };
export type GinInput = { horseId: string; horseName: string; now: Date; appointments: readonly ApptLike[]; checkIn: CheckInState | null };

const DAY = 86_400_000;
const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const days = (from: Date, to: Date) => Math.round((start(to).getTime() - start(from).getTime()) / DAY);

export function ginMessages(input: GinInput): GinMessage[] {
  const name = input.horseName.trim() || t("ton cheval");
  const today = start(input.now);
  const mine = input.appointments.filter((a) => a.horseId === input.horseId);
  const out: GinMessage[] = [];

  if (input.checkIn === "lame") {
    out.push({
      id: "checkin",
      text: t("{name} boite aujourd'hui : pas de séance. Si ça ne passe pas vite, appelle ton vétérinaire.", { name }),
      action: { label: t("Urgence"), href: "/emergency" },
    });
  } else if (input.checkIn === "stiff" || input.checkIn === "tired") {
    out.push({
      id: "checkin",
      text:
        input.checkIn === "stiff"
          ? t("{name} est un peu raide aujourd'hui : je garde une séance légère, 30 minutes au plus.", { name })
          : t("{name} est fatigué aujourd'hui : je garde une séance légère, 30 minutes au plus.", { name }),
    });
  }

  // Échéances : la dernière fois de chaque soin, si rien n'est déjà replanifié.
  const latestByType = new Map<string, ApptLike>();
  for (const a of mine) {
    if (!HEALTH_APPOINTMENT_TYPES.has(a.type) || a.date > input.now) continue;
    const prev = latestByType.get(a.type);
    if (!prev || a.date > prev.date) latestByType.set(a.type, a);
  }
  const due = [...latestByType.values()]
    .filter((a) => a.nextDueDate && days(today, a.nextDueDate) <= 14)
    .filter((a) => !mine.some((b) => b.type === a.type && b.date > a.date && start(b.date) >= today))
    .sort((a, b) => a.nextDueDate!.getTime() - b.nextDueDate!.getTime());
  for (const a of due.slice(0, 2)) {
    const date = formatDate(a.nextDueDate!);
    out.push({
      id: "care_due",
      text:
        a.nextDueDate! < today
          ? t("« {care} » de {name} était prévu pour le {date} : c'est fait ?", { care: a.title, name, date })
          : t("« {care} » de {name} est à prévoir avant le {date}.", { care: a.title, name, date }),
      action: { label: t("Ouvrir son carnet"), href: `/horse/${input.horseId}` },
    });
  }

  const comp = mine
    .filter((a) => a.type === "concours" && start(a.date) >= today && days(today, a.date) <= 21)
    .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
  if (comp) {
    const n = days(today, comp.date);
    out.push({
      id: "competition",
      text:
        n === 0
          ? t("C'est le jour du concours ! Bonne chance à vous deux.")
          : n === 1
            ? t("Concours demain : détente légère aujourd'hui, et tout est prêt dans sa préparation.")
            : t("Concours dans {n} jours : sa préparation est prête, semaine par semaine.", { n }),
      action: { label: t("Voir son programme"), href: `/program?kind=competition&date=${isoDay(comp.date)}&horse=${input.horseId}` },
    });
  }

  // Le plus urgent d'abord : la forme du jour, le concours imminent, les soins.
  const rank = (m: GinMessage) => (m.id === "checkin" ? 0 : m.id === "competition" && comp && days(today, comp.date) <= 2 ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}
