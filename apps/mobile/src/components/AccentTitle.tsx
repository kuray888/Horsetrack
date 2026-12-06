import { Text } from "@/components/AppText";

/** Titre Fraunces avec, s'il apparaît dans le titre, un mot en italique
 * terracotta (charte Indigo Lin, `HTAccentTitle`). `size` : 28 pt par défaut,
 * « 2xl » pour les titres des sous-écrans. */
export function AccentTitle({
  title,
  accent,
  size = "title1",
}: {
  title: string;
  accent?: string | null;
  size?: "title1" | "2xl";
}) {
  const at = accent ? title.indexOf(accent) : -1;
  return (
    <Text
      className={`${size === "2xl" ? "text-title2" : "text-title1"} font-display tracking-tight text-text`}
      accessibilityRole="header"
    >
      {at < 0 || !accent ? (
        title
      ) : (
        <>
          {title.slice(0, at)}
          <Text className="font-display-italic text-accent">{accent}</Text>
          {title.slice(at + accent.length)}
        </>
      )}
    </Text>
  );
}
