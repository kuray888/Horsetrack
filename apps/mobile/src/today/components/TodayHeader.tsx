import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { Link, router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Image } from "@/components/AppImage";
import { IconButton } from "@/components/IconButton";
import { useThemeColors } from "@/theme/ThemeProvider";
import type { Horse } from "@/horses/store";
import { greeting, todayDateLine } from "@/today/todayFormat";
import { t } from "@/i18n";
import { useFirstName } from "@/rider/firstNameStore";

/** En-tête de l'Accueil : salutation, recherche, photo du cheval actif.
 * Charte Indigo Lin : posé sur le fond lin (plus de bandeau indigo), le nom
 * du cheval en italique terracotta, l'indigo réservé au bouton « + ». */
export function TodayHeader({ horse, onAdd }: { horse: Horse | null; onAdd?: () => void }) {
  const colors = useThemeColors();
  const firstName = useFirstName();
  return (
    <View className="flex-row items-center justify-between pt-2">
      <View className="flex-1 gap-1 pr-3">
        <Text className="text-footnote font-medium text-muted">{todayDateLine()}</Text>
        <Text className="text-title1 font-display tracking-tight text-text" accessibilityRole="header">
          {greeting(new Date(), firstName)}
        </Text>
        <Text className="text-subhead text-muted">
          {t("Prêt pour une séance avec ")}
          {horse ? <Text className="font-display-italic text-accent">{horse.name}</Text> : t("ton cheval")} ?
        </Text>
      </View>
      <View className="flex-row items-center gap-2">
        {/* Recherche transversale (cf. app/search.tsx) — dans l'en-tête
            plutôt que dans un onglet : elle traverse toutes les sections,
            elle n'appartient à aucune. */}
        <IconButton onPress={() => router.push("/search")} accessibilityLabel={t("Rechercher")} haptic="none">
          <View className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
            <MaterialCommunityIcons name="magnify" size={20} color={colors.text} />
          </View>
        </IconButton>
        {/* Ajout rapide : en haut à droite, comme le « + » de Planning,
            Journal et Chevaux. */}
        {onAdd ? (
          <IconButton onPress={onAdd} accessibilityLabel={t("Ajouter")} testID="today-add">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary shadow-card">
              <MaterialCommunityIcons name="plus" size={24} color={colors.textOnPrimary} />
            </View>
          </IconButton>
        ) : null}
        {/* Raccourci vers la fiche du cheval : la photo est l'élément
              le plus visible de l'en-tête, on s'attend à pouvoir la toucher. */}
        {horse ? (
          // Link plutôt que router.push : il porte la transition zoom
          // (iOS 18+), la photo grandit jusqu'à la bannière de la fiche.
          <Link href={`/horse/${horse.id}`} asChild>
            <TouchableOpacity
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t("Ouvrir la fiche de {name}", { name: horse.name })}
            >
              <Link.AppleZoom>
                <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-highlight">
                  {horse.photoUrl ? (
                    <Image source={{ uri: horse.photoUrl }} style={{ width: 56, height: 56 }} />
                  ) : (
                    <MaterialCommunityIcons name="horse-variant" size={24} color={colors.primary} />
                  )}
                </View>
              </Link.AppleZoom>
            </TouchableOpacity>
          </Link>
        ) : (
          <View className="h-14 w-14 items-center justify-center rounded-full bg-highlight">
            <MaterialCommunityIcons name="horse-variant" size={24} color={colors.primary} />
          </View>
        )}
      </View>
    </View>
  );
}
