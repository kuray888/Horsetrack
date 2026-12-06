import { forwardRef, type ElementRef } from "react";
import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";

/**
 * Texte de l'app en DM Sans (charte Indigo Lin), à importer à la place de
 * celui de react-native (designRules.test.ts le vérifie).
 *
 * La police est chargée dans app/_layout.tsx sous son nom de famille réel,
 * « DM Sans » : iOS choisit alors le bon fichier selon le poids, donc
 * `font-semibold` ou `font-bold` fonctionnent comme avec la police système.
 * Un titre en `font-display` (Fraunces) garde sa police : la classe de
 * famille par défaut n'est ajoutée que s'il n'en a pas déjà une.
 */
function withBodyFont(className: string | undefined): string {
  if (className && /\bfont-(display|sans)\b/.test(className)) return className;
  return className ? `font-sans ${className}` : "font-sans";
}

export const Text = forwardRef<ElementRef<typeof RNText>, TextProps>(function Text({ className, ...props }, ref) {
  return <RNText ref={ref} className={withBodyFont(className)} {...props} />;
});

export const TextInput = forwardRef<ElementRef<typeof RNTextInput>, TextInputProps>(function TextInput(
  { className, ...props },
  ref
) {
  return <RNTextInput ref={ref} className={withBodyFont(className)} {...props} />;
});

export type { TextProps, TextInputProps };
/** Type d'instance (useRef<TextInput>), comme celui de react-native. */
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TextInput = RNTextInput;
