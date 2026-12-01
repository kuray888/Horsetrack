import { cancelReminder, getNotificationStatus, scheduleReminder } from "@/lib/notifications";
import { readJson, writeJson } from "@/lib/localStore";
import { variant } from "@/lib/experiments";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { nearGoalNudge, type NearGoalInput } from "@/progress/nearGoalNudgeLogic";

const KEY = "nearGoalNudge";
type Stored = { id: string | null; at: string | null; lastSentAt: string | null };

/**
 * Reprogramme la notification « presque au palier » (cf. nearGoalNudgeLogic.ts)
 * à chaque ouverture : l'ancienne, pas encore partie, est annulée. Une
 * notification dont l'heure est passée est comptée comme envoyée (plafond
 * d'une par semaine). Variante témoin du test A/B : rien. Best-effort.
 */
export async function refreshNearGoalNudge(horseId: string, input: Omit<NearGoalInput, "now" | "lastSentAt">): Promise<void> {
  try {
    const now = new Date();
    const stored = await readJson<Stored>(KEY, { id: null, at: null, lastSentAt: null });
    let lastSentAt = stored.lastSentAt ? new Date(stored.lastSentAt) : null;
    if (stored.at && new Date(stored.at) <= now) lastSentAt = new Date(stored.at);
    else if (stored.id) await cancelReminder(stored.id);

    const save = (id: string | null, at: Date | null) =>
      writeJson(KEY, { id, at: at?.toISOString() ?? null, lastSentAt: lastSentAt?.toISOString() ?? null } satisfies Stored);

    if (variant("near_goal_nudge") !== "nudge" || !(await getNotificationStatus())) {
      await save(null, null);
      return;
    }
    const plan = nearGoalNudge({ ...input, now, lastSentAt });
    if (!plan) {
      await save(null, null);
      return;
    }
    const v = plan.vars;
    const title =
      plan.kind === "challenge"
        ? Number(v.n) === 1
          ? t("{name} est à un jour du palier {tier}", v)
          : t("{name} est à {n} jours du palier {tier}", v)
        : t("Plus qu'un pas pour « {title} »", v);
    const body =
      plan.kind === "challenge"
        ? t("Une séance, un soin, un souvenir ou un jour de repos comptent.")
        : t("Avec {name}, le prochain badge est tout proche.", v);
    const id = await scheduleReminder(title, body, plan.at, `/horse/${horseId}/progression`);
    await save(id, id ? plan.at : null);
    if (id) track("near_goal_nudge_scheduled", { kind: plan.kind });
  } catch {
    // Best-effort, comme les autres relances (cf. lib/notifications.ts).
  }
}

/** Déconnexion, suppression de compte : la notification en attente part avec. */
export async function cancelNearGoalNudge(): Promise<void> {
  try {
    const stored = await readJson<Stored>(KEY, { id: null, at: null, lastSentAt: null });
    if (stored.id) await cancelReminder(stored.id);
    await writeJson(KEY, { id: null, at: null, lastSentAt: stored.lastSentAt } satisfies Stored);
  } catch {
    // Best-effort.
  }
}
