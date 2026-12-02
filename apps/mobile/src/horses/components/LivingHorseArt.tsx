import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { colors as staticColors } from "@/theme/colors";
import { neoArt } from "@/horses/livingArt";
import type { HorseMood, NeoCoat } from "@/horses/livingHorse";
import { prefersReducedMotion } from "@/lib/motion";
import { hapticTap } from "@/lib/haptics";
import { burstFor, sparklesFor, type BurstKind } from "@/horses/livingMotion";

/** Commande de la scène : déclencher une réaction (geste du jour, toucher). */
export type LivingHorseArtHandle = { react: (kind: BurstKind) => void };

/**
 * Le cheval vivant, animé (1.4.0) : il respire au repos, des étincelles
 * scintillent autour de lui selon son humeur, il sautille quand on le touche
 * et des petits signes montent pour un geste (fers, cœurs, carottes). Tout
 * s'arrête avec « Réduire les animations ». Décoratif pour VoiceOver : le
 * texte de la carte dit l'humeur.
 */
export const LivingHorseArt = forwardRef<LivingHorseArtHandle, { mood: HorseMood; coat: NeoCoat; height: number; onTouch?: () => void }>(
  function LivingHorseArt({ mood, coat, height, onTouch }, ref) {
    const art = neoArt(mood, coat);
    const width = height * (art?.ratio ?? 1);
    const reduced = prefersReducedMotion();

    // Respiration : un souffle lent, en boucle.
    const [breath] = useState(() => new Animated.Value(0));
    useEffect(() => {
      if (reduced) return;
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(breath, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breath, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }, [breath, reduced]);

    // Sautillement : au toucher et à chaque geste.
    const [hop] = useState(() => new Animated.Value(0));
    // Signes qui montent (une volée par réaction).
    const [bursts, setBursts] = useState<{ id: number; kind: BurstKind }[]>([]);
    const nextId = useRef(0);

    const react = useCallback(
      (kind: BurstKind) => {
        if (reduced) return;
        hop.setValue(0);
        Animated.sequence([
          Animated.timing(hop, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(hop, { toValue: 0, speed: 14, bounciness: 12, useNativeDriver: true }),
        ]).start();
        const id = nextId.current++;
        setBursts((b) => [...b.slice(-2), { id, kind }]);
      },
      [hop, reduced]
    );
    useImperativeHandle(ref, () => ({ react }), [react]);

    const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] });
    const lift = Animated.add(
      breath.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }),
      hop.interpolate({ inputRange: [0, 1], outputRange: [0, -16] })
    );

    return (
      <Pressable
        onPress={() => {
          if (!onTouch) return;
          hapticTap();
          react("touch");
          onTouch();
        }}
        disabled={!onTouch}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{ width, height }}
      >
        <Animated.View style={{ width, height, transform: [{ translateY: lift }, { scale }] }}>
          {art ? <Image source={art.art} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
        </Animated.View>
        {/* Au-dessus du dessin : il est opaque (son fond nuit est incrusté). */}
        {sparklesFor(mood).map((s, i) => (
          <Sparkle key={i} x={s.x * width} y={s.y * height} size={s.size} delay={s.delay} reduced={reduced} />
        ))}
        {bursts.map((b) => (
          <Burst key={b.id} kind={b.kind} width={width} height={height} onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
        ))}
      </Pressable>
    );
  }
);

/** Étincelle qui scintille doucement, décalée des autres. */
function Sparkle({ x, y, size, delay, reduced }: { x: number; y: number; size: number; delay: number; reduced: boolean }) {
  const [v] = useState(() => new Animated.Value(reduced ? 0.6 : 0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(1400 - delay / 2),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay, reduced]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2,
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
      }}
    >
      <MaterialCommunityIcons name="star-four-points" size={size} color={staticColors.nightAccent} />
    </Animated.View>
  );
}

/** Volée de petits signes qui montent puis s'effacent (jamais de confettis). */
function Burst({ kind, width, height, onDone }: { kind: BurstKind; width: number; height: number; onDone: () => void }) {
  const items = burstFor(kind);
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) onDone();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      {items.map((it, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: it.x * width - 14,
            top: it.y * height,
            opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.55] }) },
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, it.drift * 24] }) },
              { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 0.9] }) },
            ],
          }}
        >
          <MaterialCommunityIcons name={it.icon} size={28} color={staticColors.nightAccent} />
        </Animated.View>
      ))}
    </View>
  );
}
