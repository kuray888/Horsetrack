import { router } from "expo-router";
import { findNavigatorWith, type NavState } from "@/lib/navStateLookup";

type RootRef = {
  isReady(): boolean;
  getRootState(): unknown;
  dispatch(action: { type: string; payload: unknown; target?: string }): void;
};

let rootRef: RootRef | null = null;

/** Branché une fois par app/_layout.tsx (useNavigationContainerRef). */
export function setRootNavigationRef(ref: RootRef): void {
  rootRef = ref;
}

/**
 * Entre dans l'app après connexion ou onboarding : la pile RACINE est remplacée
 * par les seuls onglets, pour qu'aucun écran d'accueil ou de connexion ne reste
 * dessous. `router.dismissAll()` ne suffisait pas : il ne vide que la pile la
 * plus proche (celle de (auth) ou de (onboarding)), pas celle qui les contient.
 */
export function enterApp(): void {
  const ref = rootRef;
  if (ref?.isReady()) {
    const stack = findNavigatorWith(ref.getRootState() as NavState, "(tabs)");
    if (stack?.key) {
      ref.dispatch({ type: "RESET", payload: { index: 0, routes: [{ name: "(tabs)" }] }, target: stack.key });
      return;
    }
  }
  router.replace("/(tabs)/today");
}
