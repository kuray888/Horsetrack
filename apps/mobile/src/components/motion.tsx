import { useEffect, useRef, type ReactNode } from "react";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { prefersReducedMotion } from "@/lib/motion";
import { barFraction, shouldPop } from "@/lib/motionLogic";

/**
 * Micro-animations Reanimated (calculées sur le fil d'interface, sans
 * aller-retour JS) : petites, courtes, et toujours muettes avec « Réduire
 * les animations » (vérifié ici, et `ReduceMotion.System` par défaut côté
 * Reanimated). Logique pure dans lib/motionLogic.ts.
 */

/** Ressort du « pop » : vif, un léger dépassement, pas de rebond qui traîne. */
const POP_SPRING = { damping: 10, stiffness: 320, mass: 0.6 };

/**
 * Fait « sauter » son contenu quand `on` passe à vrai sous le doigt de
 * l'utilisateur (case cochée, besoin de la semaine rempli) : petit
 * écrasement puis ressort. Rien au premier affichage ni en décochant.
 */
export function PopOnFill({ on, children }: { on: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const wasOn = useRef(on);
  const mounted = useRef(false);

  useEffect(() => {
    if (shouldPop({ wasOn: wasOn.current, isOn: on, mounted: mounted.current, reduceMotion: prefersReducedMotion() })) {
      scale.value = withSequence(withTiming(0.72, { duration: 70 }), withSpring(1, POP_SPRING));
    }
    wasOn.current = on;
    mounted.current = true;
  }, [on, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * Remplissage d'une barre de progression : part de vide à l'affichage puis
 * glisse jusqu'à sa valeur (et d'une valeur à l'autre quand elle change).
 * À placer dans un conteneur `overflow-hidden rounded-full`.
 */
export function ProgressFill({ current, target, color }: { current: number; target: number; color: string }) {
  const fraction = barFraction(current, target);
  const width = useSharedValue(prefersReducedMotion() ? fraction : 0);

  useEffect(() => {
    width.value = prefersReducedMotion()
      ? fraction
      : withTiming(fraction, { duration: 400, easing: Easing.out(Easing.cubic) });
  }, [fraction, width]);

  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return <Animated.View style={[{ height: "100%", borderRadius: 999, backgroundColor: color }, style]} />;
}

/** Chevron d'une ligne qui se déplie : pivote d'un demi-tour au lieu de
 * changer d'icône d'un coup. */
export function ExpandChevron({ expanded, color, size = 20 }: { expanded: boolean; color: string; size?: number }) {
  const rotation = useSharedValue(expanded ? 180 : 0);

  useEffect(() => {
    const to = expanded ? 180 : 0;
    rotation.value = prefersReducedMotion() ? to : withTiming(to, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [expanded, rotation]);

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name="chevron-down" size={size} color={color} />
    </Animated.View>
  );
}

/** Fait « sauter » son contenu à chaque changement de `value` sous le doigt
 * (nouvelle robe choisie…) ; rien au premier affichage. */
export function PopOnChange({ value, children }: { value: string | number | null; children: ReactNode }) {
  const scale = useSharedValue(1);
  const prev = useRef(value);
  const mounted = useRef(false);

  useEffect(() => {
    const changed = prev.current !== value;
    if (shouldPop({ wasOn: !changed, isOn: true, mounted: mounted.current, reduceMotion: prefersReducedMotion() })) {
      scale.value = withSequence(withTiming(0.85, { duration: 80 }), withSpring(1, POP_SPRING));
    }
    prev.current = value;
    mounted.current = true;
  }, [value, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
