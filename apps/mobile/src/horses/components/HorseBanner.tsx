import { TouchableOpacity, View } from "react-native";
import { colors as staticColors } from "@/theme/colors";
import { Text } from "@/components/AppText";
import { Link } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Image } from "@/components/AppImage";
import { useThemeColors } from "@/theme/ThemeProvider";
import { DISCIPLINES, HORSE_LEVELS } from "@/onboarding/options";
import { ROLE_LABEL } from "@/lib/sharing";
import type { Horse } from "@/horses/store";
import { neoArt } from "@/horses/livingArt";
import { neoCoatArt } from "@/horses/livingHorse";
import { t } from "@/i18n";

/** ~240dp (cf. audit Phase 8 tranche G, cible 220-260dp) : assez grand pour
 * rendre le cheval immédiatement identifiable, sans pousser les modules du
 * Horse Hub trop bas sur les petits écrans. */
const BANNER_HEIGHT = 240;
/** Dessin de la robe sans photo : au-dessus du nom, jamais dessous. */
const DRAWING_HEIGHT = 150;

function labelOf<T extends string>(options: { value: T; label: string }[], value: T): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

/**
 * Bannière d'identité du Horse Hub — photo en grand format (cover), lisible
 * immédiatement (cf. audit Phase 8 tranche G). Le crop/gradient sont purement
 * de l'affichage : ne touche pas au pipeline photo (toujours `horse.photoUrl`
 * tel quel, cf. lib/imagePicker.ts + cloudSync.ts uploadHorsePhoto) ni à
 * l'édition existante (`onEdit` pointe vers le même /edit-horse-modal que le
 * bouton "Modifier" en dessous — juste un raccourci en plus, pas un nouveau
 * flux). Le fallback sans photo réutilise les tokens de thème (bg-highlight,
 * text-text/muted) : cohérent avec les 6 palettes sans couleur en dur.
 */
export function HorseBanner({
  horse,
  isOwner,
  onEdit,
}: {
  horse: Horse;
  isOwner: boolean;
  onEdit: () => void;
}) {
  const colors = useThemeColors();
  const age = horse.birthYear ? t("{v} ans", { v: new Date().getFullYear() - horse.birthYear }) : null;
  const subtitle = `${labelOf(DISCIPLINES, horse.discipline)} · ${labelOf(HORSE_LEVELS, horse.level)}`;
  const details = [horse.breed, horse.coat, age].filter(Boolean).join(" · ") || t("Aucune info supplémentaire");
  // Saisi à la création (et modifiable depuis la fiche) mais jusqu'ici affiché
  // nulle part — cf. audit du 2026-09-19 : une donnée qu'on demande à
  // l'utilisateur doit lui être rendue quelque part.
  const temperament = horse.temperament.length > 0 ? horse.temperament.map((v) => t(v)).join(", ") : null;
  const hasPhoto = !!horse.photoUrl;
  // Sans photo : le dessin de sa robe, comme sur « La semaine de … » (la
  // mascotte est la même partout) ; l'icône seulement si aucun dessin.
  const drawing = hasPhoto ? null : neoArt("content", neoCoatArt(horse.coat));
  const onDark = hasPhoto || !!drawing;

  return (
    // Cible de la transition zoom ouverte depuis la liste des chevaux ou
    // l'Accueil (iOS 18+) : la photo d'origine grandit jusqu'à ce cadre.
    // Sans transition zoom en cours (fiche dans l'onglet, Android), ce
    // composant rend simplement son enfant.
    <Link.AppleZoomTarget>
    <View className={`overflow-hidden rounded-card ${drawing ? "bg-night" : "bg-highlight"}`} style={{ height: BANNER_HEIGHT }}>
      {hasPhoto ? (
        <Image source={{ uri: horse.photoUrl! }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : drawing ? (
        <View className="h-full w-full items-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={drawing.backdrop} style={{ position: "absolute", width: "100%", height: "100%" }} contentFit="cover" />
          <Image source={drawing.art} style={{ width: DRAWING_HEIGHT * drawing.ratio, height: DRAWING_HEIGHT, marginTop: 8 }} contentFit="contain" />
        </View>
      ) : (
        <View className="h-full w-full items-center justify-center">
          <MaterialCommunityIcons name="horse-variant" size={72} color={colors.primary} />
        </View>
      )}

      {onDark ? (
        <View className="absolute inset-x-0 bottom-0 h-56" pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              {/* Dégradé indigo de la charte : le nom et les infos restent
                  lisibles sur n'importe quelle photo. */}
              <LinearGradient id="horseBannerFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={staticColors.primary} stopOpacity={0} />
                <Stop offset="0.5" stopColor={staticColors.primary} stopOpacity={0.6} />
                <Stop offset="1" stopColor={staticColors.primary} stopOpacity={0.94} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#horseBannerFade)" />
          </Svg>
        </View>
      ) : null}

      {isOwner && !hasPhoto ? (
        <TouchableOpacity
          onPress={onEdit}
          activeOpacity={0.85}
          accessibilityLabel={t("Ajoute une photo de {horseName}", { horseName: horse.name })}
          accessibilityRole="button"
          hitSlop={8}
          className="absolute right-3 top-3 min-h-[36px] flex-row items-center gap-1 rounded-full bg-black/35 px-3"
        >
          <MaterialCommunityIcons name="camera-plus-outline" size={16} color="#ffffff" />
          <Text className="text-footnote font-semibold text-white">{t("Ajouter une photo")}</Text>
        </TouchableOpacity>
      ) : isOwner ? (
        <TouchableOpacity
          onPress={onEdit}
          activeOpacity={0.85}
          accessibilityLabel={t("Modifier la photo du cheval")}
          accessibilityRole="button"
          hitSlop={8}
          className="absolute right-3 top-3 h-9 w-9 items-center justify-center rounded-full bg-black/35"
        >
          <MaterialCommunityIcons name="pencil" size={16} color="#ffffff" />
        </TouchableOpacity>
      ) : null}

      <View className="absolute inset-x-0 bottom-0 gap-1 p-4">
        <View className="flex-row items-center gap-2">
          <Text
            className={`flex-1 text-title2 font-display-bold ${onDark ? "text-white" : "text-text"}`}
            numberOfLines={1}
          >
            {horse.name}
          </Text>
          {horse.isPrimary ? (
            <MaterialCommunityIcons name="star" size={16} color={colors.warning} />
          ) : null}
        </View>
        {horse.sharedRole ? (
          <View className="flex-row items-center gap-1">
            <MaterialCommunityIcons
              name="handshake-outline"
              size={13}
              color={onDark ? "#ffffff" : colors.accent}
            />
            <Text className={`text-footnote font-semibold ${onDark ? "text-white/90" : "text-link"}`}>
              {ROLE_LABEL[horse.sharedRole]}
            </Text>
          </View>
        ) : null}
        <Text className={`text-subhead ${onDark ? "text-white/90" : "text-muted"}`} numberOfLines={1}>
          {subtitle}
        </Text>
        <Text className={`text-footnote ${onDark ? "text-white/75" : "text-muted"}`} numberOfLines={1}>
          {details}
        </Text>
        {temperament ? (
          <Text className={`text-footnote ${onDark ? "text-white/75" : "text-muted"}`} numberOfLines={1}>
            {t("Tempérament : ")}{temperament}
          </Text>
        ) : null}
      </View>
    </View>
    </Link.AppleZoomTarget>
  );
}
