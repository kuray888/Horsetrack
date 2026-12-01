import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * Vrai tant que le clavier est à l'écran. Sert aux écrans dont la barre du bas
 * porte plusieurs boutons (connexion, création de compte) : clavier ouvert,
 * elle ne garde que l'essentiel, sinon elle recouvre les champs eux-mêmes.
 */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hide = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const a = Keyboard.addListener(show, () => setVisible(true));
    const b = Keyboard.addListener(hide, () => setVisible(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return visible;
}
