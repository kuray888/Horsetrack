import { useMemo, useState } from "react";
import { ChipSelect } from "@/components/FormChips";
import { ACTIVITY_META, type ActivityType } from "@/agenda/store";
import { useSessions } from "@/sessions/store";
import { activityChoices } from "@/planning/activityChoices";
import { animateNextLayout } from "@/lib/motion";
import { useThemeColors } from "@/theme/ThemeProvider";
import { OTHER_OPTION } from "@/onboarding/options";
import { t } from "@/i18n";

/** Puce « Plus de types » : déplie les autres types, ne choisit rien. */
const MORE = "__more";

/**
 * Types de séance des formulaires de séance et de souvenir (1.4.0) : les
 * plus notés d'abord, plus le repos ; « Plus de types » déplie le reste (cf.
 * planning/activityChoices.ts). `other` ajoute la puce « Autre » (saisie
 * libre) au bout de la liste dépliée ; choisie, tout reste déplié.
 */
export function ActivityChoiceChips({
  value,
  onPick,
  other,
}: {
  /** Type choisi (null quand c'est « Autre »). */
  value: ActivityType | null;
  onPick: (type: ActivityType) => void;
  other?: { selected: boolean; onPick: () => void };
}) {
  const colors = useThemeColors();
  const { sessions } = useSessions();
  const choices = useMemo(
    () => activityChoices({ sessions, selected: value, now: new Date() }),
    // Calculé à l'ouverture : la liste ne bouge pas sous le doigt pendant la saisie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions]
  );
  const [more, setMore] = useState(!!other?.selected);
  type Value = ActivityType | typeof OTHER_OPTION | typeof MORE;
  const options: { value: Value; label: string; icon: { name: string; color: string } }[] = (
    more ? [...choices.shown, ...choices.hidden] : choices.shown
  ).map((type) => ({
    value: type,
    label: ACTIVITY_META[type].label,
    icon: { name: ACTIVITY_META[type].icon, color: ACTIVITY_META[type].tint },
  }));
  if (!more) options.push({ value: MORE, label: t("Plus de types"), icon: { name: "dots-horizontal", color: colors.textMuted } });
  else if (other) options.push({ value: OTHER_OPTION, label: t("Autre"), icon: { name: "shape-outline", color: colors.textMuted } });
  return (
    <ChipSelect<Value>
      options={options as Parameters<typeof ChipSelect<Value>>[0]["options"]}
      value={other?.selected ? OTHER_OPTION : value}
      onChange={(v) => {
        if (v === MORE) {
          animateNextLayout();
          setMore(true);
        } else if (v === OTHER_OPTION) other?.onPick();
        else onPick(v);
      }}
    />
  );
}
