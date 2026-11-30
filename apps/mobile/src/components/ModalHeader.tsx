import type { ReactNode } from "react";
import { AccentTitle } from "@/components/AccentTitle";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { IconButton } from "@/components/IconButton";
import { useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";

/**
 * En-tête commun des fenêtres (modales) : titre à gauche, croix de 24 pt dans
 * une cible de 44 pt à droite. Chaque modale refaisait le sien, avec une
 * croix de 22 ou 24 pt et un titre présent ou non.
 */
export function ModalHeader({
  title,
  titleAccent,
  subtitle,
  onClose,
  right,
}: {
  title: string;
  /** Mot du titre en italique terracotta (charte), ex. « IA » dans « Coach IA ». */
  titleAccent?: string | null;
  subtitle?: string | null;
  /** Par défaut `router.back()` (la garde de saisie s'applique, cf. useDiscardGuard). */
  onClose?: () => void;
  /** Action facultative placée avant la croix. */
  right?: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-2">
      <View className="flex-1 gap-1">
        <AccentTitle title={title} accent={titleAccent} size="2xl" />
        {subtitle ? <Text className="text-subhead text-muted">{subtitle}</Text> : null}
      </View>
      {right ?? null}
      {/* Décalée vers le bord : la croix reste alignée sur la marge du contenu. */}
      <View className="-mr-3">
        <IconButton onPress={onClose ?? (() => router.back())} accessibilityLabel={t("Fermer")}>
          <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} accessibilityElementsHidden />
        </IconButton>
      </View>
    </View>
  );
}
