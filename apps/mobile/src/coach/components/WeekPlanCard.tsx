import { useEffect, useMemo, useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { SESSION_META } from "@/lib/sessionContent";
import { exerciseById } from "@/coach/exerciseLibrary";
import { isoDate, type CoachContext } from "@/coach/facts";
import { mergeWeek, weekPlan, weekRequestBody, type WeekPlanDay } from "@/coach/weekPlan";
import { applyEdits, moveTargets, movedTo, replacementFor, withExercise, type EditedDay } from "@/coach/weekEdit";
import { requestCoachWeek } from "@/coach/coachApi";
import type { CoachSuggestion } from "@/coach/suggestion";
import { plannedSessionFromSuggestion } from "@/coach/suggestion";
import { ARENA_SIZES, availabilityFor, DEFAULT_GROUNDS, KITS, kitOn, MINUTES_CHOICES, offeredDay, PLACES, chosenPlaces, withKit, withPlaces, type Grounds } from "@/coach/availability";
import { ARENA_SIZE_LABEL, KIT_LABEL, PLACE_LABEL } from "@/coach/groundsLabels";
import { markFreeOfferUsed, setCoachAvailability, useCoachAvailabilityState } from "@/coach/availabilityStore";
import { formatDuration, DAY_LABELS } from "@/lib/dateFormat";

import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { openPaywall } from "@/subscription/paywall";
import { track } from "@/lib/analytics";
import { DISCIPLINES } from "@/onboarding/options";
import { LANG, LOCALE, t } from "@/i18n";

/** Noms entiers des jours : l'initiale seule se lit « M » pour mardi et mercredi. */
const WEEKDAY_NAMES = () => [t("lundi"), t("mardi"), t("mercredi"), t("jeudi"), t("vendredi"), t("samedi"), t("dimanche")];

const CARD = "gap-3 rounded-card border border-border bg-surface p-4 shadow-card";

const dayLabel = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const INTENSITY_LABEL = () => ({ LOW: t("douce"), MEDIUM: t("modérée"), HIGH: t("soutenue") });


export type PlannedFromCoach = NonNullable<ReturnType<typeof plannedSessionFromSuggestion>>;

/**
 * « La semaine de {cheval} », préparée (1.4.0, coach/weekPlan.ts) : les jours
 * où le cavalier peut monter, une séance par jour choisi avec ses exercices
 * et sa raison, les jours de repos et de concours. Un toucher pour tout
 * planifier. Compte gratuit : les jours et les types ; le détail d'UNE
 * séance offerte (une fois, visible toute sa semaine) ; le reste avec
 * Premium. Les règles de sécurité sont les mêmes pour tous.
 */
export function WeekPlanCard({
  horse,
  ctx,
  weekStart,
  target,
  isPremium,
  detailUnlocked = isPremium,
  canPlan,
  onPlan,
  onResume,
}: {
  horse: { id: string; name: string };
  ctx: CoachContext;
  weekStart: Date;
  target: number;
  /** Premium du cavalier : la semaine composée par Claude (le serveur vérifie ce même abonnement). */
  isPremium: boolean;
  /** Séances détaillées visibles : Premium du cavalier OU du propriétaire d'un cheval partagé
   * (subscription/useHorsePremium.ts). Par défaut, `isPremium`. */
  detailUnlocked?: boolean;
  canPlan: boolean;
  onPlan: (sessions: PlannedFromCoach[]) => void;
  /** « Il reprend le travail » (cheval blessé ou au repos) ; absent si
   * l'utilisateur ne peut pas modifier le cheval. */
  onResume?: () => void;
}) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const { availability: allAvailability, offer } = useCoachAvailabilityState();
  const availability = availabilityFor(allAvailability, horse.id);
  const [editing, setEditing] = useState(false);
  const [unchecked, setUnchecked] = useState<ReadonlySet<number>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  // Modifications de l'utilisateur (déplacer une séance, remplacer un
  // exercice), par jour d'origine de la séance (cf. coach/weekEdit.ts).
  const [edits, setEdits] = useState<Record<number, CoachSuggestion>>({});

  const codePlan = useMemo(
    () => weekPlan(ctx, { weekStart, availability: { ...availability, target } }),
    [ctx, weekStart, availability, target]
  );
  // Premium : la semaine composée par le coach (Claude, une fois par cheval
  // et par semaine, côté serveur) remplace les séances du code jour par jour
  // dès qu'elle arrive. Les jours et les règles de sécurité restent ceux du
  // code ; sans accord pour l'IA, rien n'est envoyé.
  const [aiDays, setAiDays] = useState<CoachSuggestion[]>([]);
  const datesKey = codePlan.status === "ok" ? codePlan.days.filter((d) => d.kind === "session").map((d) => d.date.getTime()).join(",") : "";
  useEffect(() => {
    if (!isPremium || codePlan.status !== "ok" || !datesKey) return;
    let cancelled = false;
    void requestCoachWeek(weekRequestBody(codePlan, { horseId: horse.id, lang: LANG, weekStart })).then((r) => {
      if (cancelled) return;
      setAiDays(r.status === "ok" ? r.days : []);
      track("coach_week_ai", { status: r.status, ai_days: r.days.filter((d) => d.source === "ai").length });
    });
    return () => {
      cancelled = true;
    };
    // Une fois par jeu de jours (le plan du code ne change pas d'un rendu à l'autre).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPremium, horse.id, datesKey]);
  const plan = useMemo(() => (codePlan.status === "ok" && aiDays.length ? mergeWeek(codePlan, aiDays) : codePlan), [codePlan, aiDays]);
  const composed = aiDays.some((d) => d.source === "ai");
  const weekKey = isoDate(weekStart);
  const shownDays = useMemo(() => (plan.status === "ok" ? applyEdits(plan.days, edits) : []), [plan, edits]);
  const sessions = plan.status === "ok" ? plan.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session") : [];
  const shownSessions = shownDays.filter((d): d is Extract<EditedDay, { kind: "session" }> => d.kind === "session");
  const offeredIso = detailUnlocked ? null : offeredDay(offer, weekKey, sessions.map((d) => isoDate(d.date)));
  const offered = offeredIso ? (sessions.find((d) => isoDate(d.date) === offeredIso)?.date.getTime() ?? null) : null;
  const detailed = (origin: number) => detailUnlocked || origin === offered;

  function edit(origin: number, next: CoachSuggestion, kind: "move" | "exercise") {
    hapticSelection();
    animateNextLayout();
    setEdits((e) => ({ ...e, [origin]: next }));
    track("coach_week_edited", { kind });
  }

  useEffect(() => {
    if (offeredIso) markFreeOfferUsed({ week: weekKey, day: offeredIso });
  }, [offeredIso, weekKey]);

  useEffect(() => {
    track("coach_week_viewed", { status: plan.status, sessions: sessions.length, premium: isPremium });
    // Une fois à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosen = shownSessions.filter((d) => !unchecked.has(d.origin));

  function toggleDay(iso: number) {
    hapticSelection();
    const has = availability.weekdays.includes(iso);
    setCoachAvailability(horse.id, { ...availability, weekdays: has ? availability.weekdays.filter((x) => x !== iso) : [...availability.weekdays, iso] });
  }

  function planAll() {
    const list = chosen
      .map((d) => {
        const p = plannedSessionFromSuggestion(d.suggestion);
        // Sans Premium, le détail n'est écrit que pour la séance offerte.
        return p && !detailed(d.origin) ? { ...p, notes: "" } : p;
      })
      .filter((p): p is PlannedFromCoach => !!p);
    if (list.length === 0) return;
    track("coach_week_planned", { count: list.length, premium: isPremium });
    onPlan(list);
  }

  if (plan.status !== "ok") {
    const vet = plan.status === "vet";
    return (
      <View className={`${CARD} items-center`}>
        <IconChip name={vet ? "medical-bag" : "sofa-outline"} color={cat.soin} size={44} />
        <Text className="text-center text-subhead text-text">{plan.reason}</Text>
        {onResume ? (
          <TouchableOpacity
            accessibilityRole="button"
            className="min-h-11 items-center justify-center"
            onPress={() => {
              hapticSelection();
              if (!vet) {
                onResume();
                return;
              }
              // La reprise d'un cheval blessé, c'est le vétérinaire qui la décide.
              Alert.alert(t("Le vétérinaire a autorisé la reprise ?"), t("Ses séances reprendront en douceur : 40 minutes au plus, sans saut ni côte, le temps de la reprise."), [
                { text: t("Pas encore"), style: "cancel" },
                { text: t("Oui, il reprend"), onPress: onResume },
              ]);
            }}
          >
            <Text className="text-subhead font-semibold text-link">{t("Il reprend le travail")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  const days = availability.weekdays.length === 7 ? t("Tous les jours") : availability.weekdays.map((d) => DAY_LABELS[d - 1]).join(" ");

  return (
    <View className="gap-3">
      <View className={CARD}>
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 text-caption font-bold uppercase tracking-wide text-muted">
            {composed ? t("Composée par ton coach") : t("Préparée pour {name}", { name: horse.name })}
          </Text>
          <TouchableOpacity
            onPress={() => {
              hapticSelection();
              animateNextLayout();
              setEditing((v) => !v);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityState={{ expanded: editing }}
            accessibilityLabel={t("Mes disponibilités : {days}, {minutes} par séance", { days, minutes: formatDuration(availability.minutes) })}
          >
            {/* Le crayon dit que c'est réglable : des lettres seules ne le disaient pas. */}
            <View className="flex-row items-center gap-1">
              <Text className="text-footnote font-semibold text-link">
                {days} · {formatDuration(availability.minutes)}
              </Text>
              <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>
        </View>

        {editing ? (
          <View className="gap-3 rounded-field bg-highlight p-3">
            <Text className="text-footnote font-semibold text-text">{t("Les jours où tu peux monter")}</Text>
            <View className="flex-row justify-between" accessibilityRole="radiogroup">
              {DAY_LABELS.map((label, i) => {
                const on = availability.weekdays.includes(i + 1);
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => toggleDay(i + 1)}
                    accessibilityRole="checkbox"
                    accessibilityLabel={WEEKDAY_NAMES()[i]}
                    accessibilityState={{ checked: on }}
                    className={`h-10 w-10 items-center justify-center rounded-full ${on ? "bg-primary" : "bg-surface"}`}
                  >
                    <Text className={`text-footnote font-bold ${on ? "text-on-primary" : "text-text"}`}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text className="text-footnote font-semibold text-text">{t("Temps par séance")}</Text>
            <View className="flex-row gap-2">
              {MINUTES_CHOICES.map((m) => {
                const on = availability.minutes === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => {
                      hapticSelection();
                      setCoachAvailability(horse.id, { ...availability, minutes: m });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    className={`flex-1 items-center rounded-full py-2 ${on ? "bg-primary" : "bg-surface"}`}
                  >
                    <Text className={`text-footnote font-bold ${on ? "text-on-primary" : "text-text"}`}>{formatDuration(m)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {/* Autres disciplines (1.4.0) : le coach varie entre elles. */}
            <Text className="text-footnote font-semibold text-text">{t("{name} fait aussi", { name: horse.name })}</Text>
            <View className="flex-row flex-wrap gap-2">
              {DISCIPLINES.filter((d) => d.value !== ctx.horse.discipline).map((d) => {
                const list = availability.otherDisciplines ?? [];
                const on = list.includes(d.value);
                return (
                  <TouchableOpacity
                    key={d.value}
                    onPress={() => {
                      hapticSelection();
                      track("coach_disciplines_changed", { discipline: d.value, on: !on });
                      setCoachAvailability(horse.id, { ...availability, otherDisciplines: on ? list.filter((x) => x !== d.value) : [...list, d.value] });
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    className={`rounded-full px-3 py-2 ${on ? "bg-primary" : "bg-surface"}`}
                  >
                    <Text className={`text-footnote font-bold ${on ? "text-on-primary" : "text-text"}`}>{d.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {/* Terrain et matériel (1.4.0) : le coach ne propose que ce qu'on peut faire. */}
            <Text className="text-footnote font-semibold text-text">{t("Ton terrain et ton matériel")}</Text>
            {(() => {
              const grounds = availability.grounds ?? DEFAULT_GROUNDS;
              const save = (g: Grounds, item: string, on: boolean) => {
                hapticSelection();
                track("coach_grounds_changed", { item, on });
                setCoachAvailability(horse.id, { ...availability, grounds: g });
              };
              const chip = (key: string, label: string, on: boolean, onPress: () => void, role: "checkbox" | "radio" = "checkbox") => (
                <TouchableOpacity
                  key={key}
                  onPress={onPress}
                  accessibilityRole={role}
                  accessibilityState={{ checked: on }}
                  className={`flex-row items-center gap-1 rounded-full px-3 py-2 ${on ? "bg-primary" : "bg-surface"}`}
                >
                  <MaterialCommunityIcons name={on ? "check" : "close"} size={16} color={on ? colors.textOnPrimary : colors.textMuted} />
                  <Text className={`text-footnote font-bold ${on ? "text-on-primary" : "text-muted"}`}>{label}</Text>
                </TouchableOpacity>
              );
              const places = chosenPlaces(grounds);
              return (
                <>
                  <View className="flex-row flex-wrap gap-2">
                    {PLACES.map((p) => {
                      const on = places.includes(p);
                      return chip(p, PLACE_LABEL[p](), on, () => save(withPlaces(grounds, on ? places.filter((x) => x !== p) : [...places, p]), p, !on));
                    })}
                  </View>
                  {chosenPlaces(grounds).some((p) => p === "arena" || p === "indoor") ? (
                    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={t("Sa taille")}>
                      {ARENA_SIZES.map((z) => chip(z, ARENA_SIZE_LABEL[z](), grounds.arenaSize === z, () => save({ ...grounds, arenaSize: grounds.arenaSize === z ? null : z }, `size_${z}`, grounds.arenaSize !== z), "radio"))}
                    </View>
                  ) : null}
                  <View className="flex-row flex-wrap gap-2">
                    {KITS.map((k) => {
                      const on = kitOn(grounds, k);
                      return chip(k, KIT_LABEL[k](), on, () => save(withKit(grounds, k, !on), k, !on));
                    })}
                  </View>
                </>
              );
            })()}
          </View>
        ) : null}

        {shownDays.map((d) => {
          if (d.kind === "past") return null;
          const key = d.kind === "session" ? d.origin : d.date.getTime();
          if (d.kind !== "session") {
            const label =
              d.kind === "competition"
                ? t("Concours")
                : d.kind === "planned"
                  ? t("Déjà prévu")
                  : d.kind === "rest"
                    ? d.reason
                    : t("Repos");
            return (
              <View key={`day-${key}`} className="flex-row items-center gap-3" accessible accessibilityLabel={`${dayLabel(d.date)}, ${label}`}>
                <View className="h-10 w-10 items-center justify-center">
                  <MaterialCommunityIcons
                    name={d.kind === "competition" ? "trophy-outline" : d.kind === "planned" ? "calendar-check" : "sleep"}
                    size={20}
                    color={colors.textMuted}
                  />
                </View>
                <Text className="flex-1 text-footnote text-muted" numberOfLines={2}>
                  {dayLabel(d.date)} · {label}
                </Text>
              </View>
            );
          }
          const s = d.suggestion;
          const meta = SESSION_META[s.sessionType!];
          const checked = !unchecked.has(key);
          const show = detailed(d.origin);
          const expanded = open === key;
          const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
          return (
            <View key={`session-${key}`} className="gap-2">
              <View className="flex-row items-center gap-3">
                <TouchableOpacity
                  className="flex-1 flex-row items-center gap-3"
                  onPress={() => {
                    hapticSelection();
                    if (!show) {
                      openPaywall("coach", { feature: "coach_week", horseId: horse.id });
                      return;
                    }
                    animateNextLayout();
                    setOpen(expanded ? null : key);
                  }}
                  accessibilityRole="button"
                  accessibilityState={show ? { expanded } : undefined}
                  accessibilityLabel={`${dayLabel(d.date)}, ${meta.title}, ${formatDuration(s.durationMin)}, ${INTENSITY_LABEL()[s.intensity]}`}
                  accessibilityHint={show ? t("Affiche les exercices") : t("Le détail des séances est inclus dans Premium")}
                >
                  <IconChip name="horse-variant" color={cat.seance} size={40} />
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-subhead font-semibold text-text">{dayLabel(d.date)}</Text>
                      {d.origin === offered ? (
                        <View className="rounded-full bg-highlight px-2">
                          <Text className="text-caption font-bold text-link">{t("Offerte")}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-footnote text-muted" numberOfLines={1}>
                      {meta.title} · {formatDuration(s.durationMin)} · {INTENSITY_LABEL()[s.intensity]}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name={show ? (expanded ? "chevron-up" : "chevron-down") : "lock-outline"} size={20} color={colors.textMuted} />
                </TouchableOpacity>
                {canPlan ? (
                  <TouchableOpacity
                    onPress={() => {
                      hapticSelection();
                      setUnchecked((prev) => {
                        const next = new Set(prev);
                        if (next.has(key)) next.delete(key);
                        else next.add(key);
                        return next;
                      });
                    }}
                    hitSlop={8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={t("Garder la séance de {day}", { day: dayLabel(d.date) })}
                  >
                    <MaterialCommunityIcons name={checked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"} size={28} color={checked ? colors.primary : colors.border} />
                  </TouchableOpacity>
                ) : null}
              </View>
              {show && expanded ? (
                <View className="ml-11 gap-2 rounded-field bg-highlight p-3">
                  <Text className="text-footnote text-muted">{s.reason}</Text>
                  {exercises.map((e, i) => {
                    const alt = canPlan ? replacementFor(d, i) : null;
                    return (
                      <View key={e.id} className="gap-1">
                        <View className="flex-row items-start gap-2">
                          <Text className="flex-1 text-footnote font-semibold text-text">{e.title.replace(/\*\*/g, "")}</Text>
                          {alt ? (
                            <TouchableOpacity
                              accessibilityRole="button"
                              accessibilityLabel={t("Remplacer l'exercice {title}", { title: e.title.replace(/\*\*/g, "") })}
                              hitSlop={8}
                              onPress={() => edit(d.origin, withExercise(s, i, alt), "exercise")}
                              className="flex-row items-center gap-1"
                            >
                              <MaterialCommunityIcons name="swap-horizontal" size={16} color={colors.link} />
                              <Text className="text-footnote font-semibold text-link">{t("Remplacer")}</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        <Text className="text-footnote text-muted">{e.description.replace(/\*\*/g, "")}</Text>
                      </View>
                    );
                  })}
                  {canPlan
                    ? (() => {
                        const targets = moveTargets(ctx, shownDays, d);
                        if (targets.length === 0) return null;
                        return (
                          <View className="gap-2 pt-1">
                            <Text className="text-footnote font-semibold text-muted">{t("Changer de jour")}</Text>
                            <View className="flex-row flex-wrap gap-2">
                              {targets.map((day) => (
                                <TouchableOpacity
                                  key={day.getTime()}
                                  accessibilityRole="button"
                                  accessibilityLabel={t("Déplacer au {day}", { day: dayLabel(day) })}
                                  onPress={() => {
                                    edit(d.origin, movedTo(s, day), "move");
                                    setOpen(d.origin);
                                  }}
                                  className="min-h-11 justify-center rounded-full border border-border bg-surface px-3"
                                >
                                  <Text className="text-footnote font-semibold text-text">{dayLabel(day)}</Text>
                                </TouchableOpacity>
                              ))}
                            </View>
                          </View>
                        );
                      })()
                    : null}
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/guided-session", params: { ids: s.exerciseIds.join(","), horseId: horse.id, min: String(s.durationMin) } })}
                    className="mt-1 flex-row items-center gap-2"
                  >
                    <MaterialCommunityIcons name="headphones" size={16} color={colors.primary} />
                    <Text className="text-footnote font-semibold text-link">{t("Essayer pas à pas")}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })}

        {sessions.length === 0 ? (
          <Text className="text-footnote text-muted">{t("Sa semaine est complète. Gin prépare la suivante dès lundi.")}</Text>
        ) : null}
      </View>

      {!detailUnlocked && sessions.length > 1 ? (
        <TouchableOpacity
          onPress={() => openPaywall("coach", { feature: "coach_week", horseId: horse.id })}
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4"
        >
          <MaterialCommunityIcons name="lock-open-variant-outline" size={20} color={colors.primary} />
          <Text className="flex-1 text-footnote text-text">{t("Toutes les séances détaillées, exercice par exercice, avec Premium")}</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      ) : null}

      {canPlan && chosen.length > 0 ? (
        <PrimaryButton
          label={chosen.length === 1 ? t("Planifier 1 séance") : t("Planifier {n} séances", { n: chosen.length })}
          onPress={planAll}
        />
      ) : null}
    </View>
  );
}
