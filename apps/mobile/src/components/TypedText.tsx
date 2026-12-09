import { useEffect, useState } from "react";
import { Text } from "@/components/AppText";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Texte qui s'écrit mot à mot (réponse de Gin qui vient d'arriver) : on la
 * lit pendant qu'elle « s'écrit », comme dans une conversation. Environ 1,5 s
 * pour une réponse moyenne ; d'un coup avec « Réduire les animations ».
 * VoiceOver lit toujours le texte entier.
 */
export function TypedText({ text, animate }: { text: string; animate: boolean }) {
  const words = text.split(/(\s+)/);
  const [shown, setShown] = useState(animate && !prefersReducedMotion() ? 0 : words.length);
  useEffect(() => {
    if (shown >= words.length) return;
    const step = Math.max(2, Math.ceil(words.length / 40));
    const id = setTimeout(() => setShown((n) => Math.min(words.length, n + step)), 35);
    return () => clearTimeout(id);
  }, [shown, words.length]);
  return (
    <Text className="text-subhead leading-5 text-text" accessibilityLabel={text}>
      {shown >= words.length ? text : words.slice(0, shown).join("")}
    </Text>
  );
}
