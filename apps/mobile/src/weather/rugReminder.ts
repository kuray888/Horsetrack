import type { WeatherHour } from "@/lib/weatherForecast";
import { t } from "@/i18n";

/**
 * Rappels de couverture (1.4.0, activés dans le Profil, éteints par défaut) :
 * tirés de la prévision heure par heure, jamais un horaire fixe. Le soir à
 * 18 h si la nuit sera froide (5 °C ou moins), ou fraîche (10 °C ou moins)
 * avec de la pluie ou un vent fort ; le lendemain à 8 h si la journée se
 * radoucit (15 °C ou plus) après une telle nuit. Ils rappellent d'y penser,
 * jamais quelle couverture mettre : ça dépend du cheval (tondu ou non, son
 * âge, son abri). Reprogrammés à chaque ouverture de l'app. Pur, testé.
 */
export type RugReminder = { id: "evening" | "morning"; at: Date; title: string; body: string };

const COLD_C = 5;
const COOL_C = 10;
const WINDY_KMH = 40;
const MILD_DAY_C = 15;

const at = (base: Date, dayOffset: number, h: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, h);

export function rugReminders(hours: readonly WeatherHour[] | null, horseName: string, now: Date): RugReminder[] {
  if (!hours?.length) return [];
  const name = horseName.trim() || t("ton cheval");
  const evening = at(now, 0, 18);
  // Après 18 h le rappel du soir n'a plus lieu d'être, mais celui de 8 h le
  // lendemain reste valable : sans lui, ouvrir l'app le soir l'annulait.
  const eveningPassed = now >= evening;
  const between = (from: Date, to: Date) => hours.filter((h) => {
    const d = new Date(h.time);
    return d >= from && d < to;
  });
  const nightHours = between(at(now, 0, 20), at(now, 1, 8));
  if (!nightHours.length) return [];
  const min = Math.round(Math.min(...nightHours.map((h) => h.tempC)));
  const wet = nightHours.some((h) => (h.precipMm ?? 0) > 0.2);
  const windy = nightHours.some((h) => (h.windKmh ?? 0) >= WINDY_KMH);
  const coverNight = min <= COLD_C || (min <= COOL_C && (wet || windy));
  if (!coverNight) return [];

  const why = wet ? t("avec de la pluie") : windy ? t("avec du vent") : null;
  const out: RugReminder[] = eveningPassed
    ? []
    : [
        {
          id: "evening",
          at: evening,
          title: t("Couverture de {name} ?", { name }),
          body: why
            ? t("Nuit à {min} °C {why} : pense à la couverture de {name}.", { min, why, name })
            : t("Nuit à {min} °C : pense à la couverture de {name}.", { min, name }),
        },
      ];
  const dayHours = between(at(now, 1, 10), at(now, 1, 17));
  const max = dayHours.length ? Math.round(Math.max(...dayHours.map((h) => h.tempC))) : null;
  if (max !== null && max >= MILD_DAY_C) {
    out.push({
      id: "morning",
      at: at(now, 1, 8),
      title: t("Couverture de {name} ?", { name }),
      body: t("Journée à {max} °C : pense à retirer la couverture de {name}.", { max, name }),
    });
  }
  return out;
}
