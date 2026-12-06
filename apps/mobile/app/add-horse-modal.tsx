import { router } from "expo-router";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { EMPTY_HORSE_DRAFT, HorseForm } from "@/components/HorseForm";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { useHorses } from "@/horses/store";
import { maxHorses, useSubscription } from "@/subscription/store";
import { openPaywall } from "@/subscription/paywall";
import { markPremiumActivated } from "@/subscription/trialLifecycle";
import { track } from "@/lib/analytics";
import { colors } from "@/theme/colors";
import { t } from "@/i18n";

function HorseLimitReached({ limit }: { limit: number }) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-highlight">
          <MaterialCommunityIcons name="lock-outline" size={28} color={colors.primary} />
        </View>
        <Text className="text-center text-xl font-bold text-text">{t("Toute ton écurie, au même endroit")}</Text>
        <Text className="text-center text-subhead text-muted">
          {limit > 1
            ? t("La version gratuite suit {n} chevaux. Avec Premium, ajoute autant de chevaux que tu veux, chacun avec son planning, sa santé et son budget.", { n: limit })
            : t("La version gratuite suit 1 cheval. Avec Premium, ajoute autant de chevaux que tu veux, chacun avec son planning, sa santé et son budget.")}
        </Text>
        <TouchableOpacity accessibilityRole="button"
          activeOpacity={0.85}
          onPress={() => openPaywall("horses", { feature: "add_horse_limit" })}
          className="rounded-full bg-primary px-6 py-3"
        >
          <Text className="text-subhead font-bold text-on-primary">{t("Découvrir Premium")}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={() => router.back()} hitSlop={12}>
          <Text className="text-subhead font-semibold text-muted">{t("Retour")}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default function AddHorseModal() {
  const { addHorse, horses } = useHorses();
  const subscription = useSubscription();
  const limit = maxHorses(subscription);
  // Les chevaux partagés (DP/coach) ne comptent jamais dans le quota du
  // palier — même règle que profile.tsx/today.tsx (cf. Horse.sharedRole).
  const ownedCount = horses.filter((h) => !h.sharedRole).length;

  if (ownedCount >= limit) {
    // Tant que l'abonnement n'est pas chargé, l'état vaut « gratuit » par
    // défaut (limite 1) : un abonné Premium voyait donc « Limite atteinte »
    // clignoter une seconde avant que le formulaire ne prenne la place.
    if (subscription.loading) {
      return (
        <SafeAreaView className="flex-1 items-center justify-center bg-background" edges={["top", "bottom"]}>
          <ActivityIndicator className="text-primary" />
        </SafeAreaView>
      );
    }
    return <HorseLimitReached limit={limit} />;
  }

  return (
    <>
    <HorseForm
      title={t("Ajouter un cheval")}
      submitLabel={t("Ajouter")}
      initial={EMPTY_HORSE_DRAFT}
      onSubmit={(horse) => {
        addHorse(horse);
        // shared_count > 0 : cette personne suivait déjà le cheval de
        // quelqu'un d'autre (invitée) et crée le sien — la boucle d'invitation.
        track("horse_added", { owned_count: ownedCount + 1, shared_count: horses.length - ownedCount });
        // Un 2ᵉ cheval n'est possible qu'en Premium : c'est une activation.
        if (ownedCount >= 1) markPremiumActivated();
      }}
    />
    <PickerOverlaySlot />
    </>
  );
}
