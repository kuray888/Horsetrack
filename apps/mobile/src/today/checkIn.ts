import { t } from "@/i18n";

/**
 * « Comment va … aujourd'hui ? » (1.4.0) : une question par jour, un
 * toucher, sur l'Accueil. La réponse ne vaut que pour le jour même et le
 * coach en tient compte (coach/constraints.ts) : il boite, pas de séance ;
 * raide ou fatigué, une séance légère et courte. Gardée sur l'appareil
 * (today/checkInStore.ts). Jamais de diagnostic. Pur, testé.
 */
export type CheckInState = "fit" | "stiff" | "tired" | "lame";
export const CHECKIN_STATES: readonly CheckInState[] = ["fit", "stiff", "tired", "lame"];

/** Par cheval : le jour (AAAA-MM-JJ) et la réponse. */
export type CheckInMap = Record<string, { day: string; state: CheckInState }>;

export function dayKeyOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function withCheckIn(map: CheckInMap, horseId: string, state: CheckInState, now: Date): CheckInMap {
  return { ...map, [horseId]: { day: dayKeyOf(now), state } };
}

export function todayCheckIn(map: CheckInMap, horseId: string, now: Date): CheckInState | null {
  const entry = map[horseId];
  return entry && entry.day === dayKeyOf(now) && CHECKIN_STATES.includes(entry.state) ? entry.state : null;
}

export function checkInLabel(state: CheckInState): string {
  switch (state) {
    case "fit":
      return t("En forme");
    case "stiff":
      return t("Un peu raide");
    case "tired":
      return t("Fatigué");
    case "lame":
      return t("Il boite");
  }
}

export function checkInReply(state: CheckInState, name: string): string {
  switch (state) {
    case "fit":
      return t("Noté. Belle journée à toi et {name} !", { name });
    case "stiff":
      return t("Noté : aujourd'hui, une séance légère avec une longue détente au pas.");
    case "tired":
      return t("Noté : aujourd'hui, une séance courte et légère, ou du repos.");
    case "lame":
      return t("Pas de séance aujourd'hui. Si ça dure ou s'aggrave, appelle ton vétérinaire.");
  }
}
