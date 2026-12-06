import { View } from "react-native";
import { Image } from "@/components/AppImage";
import { colors as staticColors } from "@/theme/colors";

const ART = {
  soins: require("../../assets/empty/soins.png"),
  journal: require("../../assets/empty/journal.png"),
  planning: require("../../assets/empty/planning.png"),
} as const;

export type EmptyArt = keyof typeof ART;

/**
 * Illustration d'un état vide (dessins de la marque, cf. assets/empty) : un
 * écran vide d'un nouveau compte est là où l'on décroche le plus, il doit
 * donner envie de commencer. Sur un disque clair identique dans toutes les
 * palettes (crins et jambes foncés). Décorative : ignorée par VoiceOver, le
 * texte de l'état vide dit déjà tout.
 */
export function EmptyIllustration({ art, size = 132 }: { art: EmptyArt; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: staticColors.background }}
      className="items-center justify-center self-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image source={ART[art]} style={{ width: size * 0.88, height: size * 0.88 }} contentFit="contain" />
    </View>
  );
}
