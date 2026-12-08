import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { prefersReducedMotion } from "@/lib/motion";
import { TYPE_TICK_MS, typedParts, typingStep } from "@/lib/motionLogic";

/** Titre Fraunces avec, s'il apparaît dans le titre, un mot en italique
 * terracotta (charte Indigo Lin, `HTAccentTitle`). `size` : 28 pt par défaut,
 * « 2xl » pour les titres des sous-écrans. `typed` (onboarding, 1.4.0) : le
 * titre s'écrit lettre à lettre en moins d'une seconde, sa place réservée
 * dès le départ (rien ne saute) ; VoiceOver lit le titre entier ; immédiat
 * avec « Réduire les animations ». */
export function AccentTitle({
  title,
  accent,
  size = "title1",
  typed = false,
}: {
  title: string;
  accent?: string | null;
  size?: "title1" | "2xl";
  typed?: boolean;
}) {
  const className = `${size === "2xl" ? "text-title2" : "text-title1"} font-display tracking-tight text-text`;
  const [n, setN] = useState(() => (typed && !prefersReducedMotion() ? 0 : title.length));

  useEffect(() => {
    if (!typed || prefersReducedMotion()) return;
    const step = typingStep(title.length);
    let shown = 0;
    const tick = setInterval(() => {
      shown = Math.min(title.length, shown + step);
      setN(shown);
      if (shown >= title.length) clearInterval(tick);
    }, TYPE_TICK_MS);
    return () => clearInterval(tick);
  }, [typed, title]);

  const full = typedParts(title, accent, title.length);
  const parts = n >= title.length ? full : typedParts(title, accent, n);
  const render = (p: typeof full, hidden = false) => (
    <Text className={className} style={hidden ? { opacity: 0 } : undefined}>
      {p.before}
      {p.accent ? <Text className="font-display-italic text-accent">{p.accent}</Text> : null}
      {p.after}
    </Text>
  );

  if (n >= title.length) {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={title}>
        {render(full)}
      </View>
    );
  }
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title}>
      {render(full, true)}
      <View style={{ position: "absolute", left: 0, right: 0, top: 0 }}>{render(parts)}</View>
    </View>
  );
}
