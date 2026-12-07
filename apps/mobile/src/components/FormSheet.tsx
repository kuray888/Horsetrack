import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSegments } from "expo-router";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { AccentTitle } from "@/components/AccentTitle";
import { prefersReducedMotion } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { endFormSession, formScreen, startFormSession } from "@/lib/formSession";

/**
 * Feuille de formulaire (maquette de création Indigo Lin) : le formulaire
 * s'ouvre par-dessus la page au lieu de s'y insérer, avec une poignée et un
 * titre. Le fond ne se ferme pas au toucher : une saisie en cours ne se perd
 * jamais sans passer par « Annuler » du formulaire.
 *
 * Le calque des sélecteurs (date, heure, menus) est remonté DANS la feuille :
 * un `<Modal>` natif passe au-dessus de celui de la page, qui resterait caché.
 */
export function FormSheet({
  visible,
  title,
  titleAccent,
  kind,
  children,
}: {
  visible: boolean;
  title: string;
  /** Type mesuré (`create_started` / `create_completed` / `create_abandoned`) :
   * seance, rendez_vous, concours, soin, depense, journal… */
  kind?: string;
  titleAccent?: string | null;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    if (prefersReducedMotion()) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, progress]);
  // Écran d'ouverture (Accueil, Planning, fiche…), lu dans une référence :
  // un changement de route ne doit pas clore la session du formulaire.
  const screen = formScreen(useSegments());
  const screenRef = useRef(screen);
  // Déclaré avant l'effet de mesure : React les exécute dans cet ordre.
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  // Mesure : ouverture, puis enregistrement ou abandon à la fermeture.
  useEffect(() => {
    if (!visible || !kind) return;
    const screen = screenRef.current;
    startFormSession(kind);
    track("create_started", { type: kind, screen });
    return () => {
      const end = endFormSession();
      if (end) track(end.outcome === "completed" ? "create_completed" : "create_abandoned", { type: end.kind, seconds: end.seconds, screen });
    };
  }, [visible, kind]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [600, 0] });

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Animated.View style={{ opacity: progress }} className="absolute inset-0 bg-black/40" pointerEvents="none" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ maxHeight: "94%" }}>
          <Animated.View
            style={{ transform: [{ translateY }], paddingTop: 8, flexShrink: 1 }}
            className="overflow-hidden rounded-t-[30px] bg-background"
            accessibilityViewIsModal
          >
            <View className="mb-2 h-1 w-10 self-center rounded-full bg-border" accessibilityElementsHidden />
            <View className="px-5 pb-2 pt-1">
              <AccentTitle title={title} accent={titleAccent} size="2xl" />
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerClassName="gap-4 px-5 pt-2"
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        <PickerOverlaySlot />
      </View>
    </Modal>
  );
}
