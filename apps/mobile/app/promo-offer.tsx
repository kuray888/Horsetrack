import { promoThemeLabel } from "@/subscription/offeringPromo";
import { useEffect, useRef, useState } from "react";
import { Alert, Linking, Platform, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { Skeleton } from "@/components/Skeleton";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSubscribeFlow, useSubscription } from "@/subscription/store";
import { usePaywallOffer } from "@/subscription/paywall";
import { usePromoBanner } from "@/subscription/usePromoBanner";
import { formatFullDate, parseTrialPeriod, trialDurationLabel, trialEndDate } from "@/subscription/paywallLogic";
import { writeJson } from "@/lib/localStore";
import { legalUrl, openLegalPage, type LegalPage } from "@/lib/links";
import { track } from "@/lib/analytics";
import { hapticError, hapticTap } from "@/lib/haptics";
import { t } from "@/i18n";

export type PromoOfferSource = "onboarding_exit" | "onboarding_banner" | "paywall_banner";

const SOURCES: readonly PromoOfferSource[] = ["onboarding_exit", "onboarding_banner", "paywall_banner"];
/** Offre de sortie de l'onboarding déjà montrée sur cet appareil (une seule
 * fois) — écrit quand l'écran s'affiche vraiment, pas quand il est demandé. */
export const EXIT_OFFER_KEY = "promo_exit_offer_shown_v1";

const CANCEL_WHERE = Platform.OS === "ios" ? t("Réglages > Abonnements") : t("Google Play > Abonnements");

/**
 * Offre en cours (promo de l'offering RevenueCat, cf.
 * subscription/offeringPromo.ts), avec toutes ses conditions à côté du
 * bouton (règle 3.1.2). Ouverte depuis le bandeau d'un paywall, ou une seule
 * fois quand on choisit la version gratuite à la fin de l'onboarding (cf.
 * (onboarding)/paywall.tsx). Le bouton passe par le code promo habituel :
 * Horsetrack vérifie le code, puis la feuille officielle de l'App Store
 * affiche le prix remisé et facture. Aucun prix n'est calculé ici.
 */
export default function PromoOffer() {
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ from?: string }>();
  const source: PromoOfferSource = SOURCES.includes(params.from as PromoOfferSource) ? (params.from as PromoOfferSource) : "paywall_banner";
  const banner = usePromoBanner();
  const offer = usePaywallOffer();
  const { redeemPromoCode, isActiveOrTrialing, promotional } = useSubscription();
  const { restoring, restore } = useSubscribeFlow();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewed = useRef(false);
  const awaitingStore = useRef(false);

  // Promo terminée ou absente (bascule d'offering, date passée) : rien à
  // proposer, on referme.
  useEffect(() => {
    if (banner === null) router.back();
  }, [banner]);

  // Déjà en essai ou abonné : cette offre n'est pas pour lui (le code d'offre
  // Apple ne vise que les nouveaux et anciens abonnés) ; on referme.
  useEffect(() => {
    if (isActiveOrTrialing && !awaitingStore.current) router.back();
  }, [isActiveOrTrialing]);

  useEffect(() => {
    if (!banner || viewed.current) return;
    viewed.current = true;
    if (source === "onboarding_exit") void writeJson(EXIT_OFFER_KEY, true);
    track("promo_offer_viewed", { source, theme: banner.theme, code: banner.code, amounts_shown: !!banner.amounts });
  }, [banner, source]);

  // Remise confirmée sur la feuille de l'App Store : au retour dans l'app,
  // l'abonnement est relu (SubscriptionProvider) — même bienvenue qu'après un
  // achat (cf. app/paywall.tsx).
  useEffect(() => {
    if (awaitingStore.current && isActiveOrTrialing && !promotional) {
      awaitingStore.current = false;
      router.replace("/premium-welcome");
    }
  }, [isActiveOrTrialing, promotional]);

  function close() {
    if (banner) track("promo_offer_dismissed", { source, theme: banner.theme, code: banner.code });
    router.back();
  }

  async function claim() {
    if (!banner || busy) return;
    hapticTap();
    setBusy(true);
    setError(null);
    track("promo_offer_accepted", { source, theme: banner.theme, code: banner.code });
    const result = await redeemPromoCode(banner.code);
    setBusy(false);
    // Code inconnu de /admin (pas encore créé, ou oublié) : le code vient de
    // l'offering RevenueCat, c'est un code d'offre Apple — on ouvre
    // directement sa feuille de rédemption, qui vérifie l'éligibilité et
    // affiche le prix. Seul le suivi côté Horsetrack est perdu.
    const url = result.ok ? result.redeemUrl : result.storeFallbackUrl;
    if (!url) {
      hapticError();
      setError(result.ok ? t("Cette offre n'est pas disponible pour ton compte.") : result.message);
      return;
    }
    track("promo_store_redeem_opened", { source: result.ok ? "promo_offer" : "promo_offer_store_only" });
    awaitingStore.current = true;
    Linking.openURL(url).catch(() => setError(t("Impossible d'ouvrir l'App Store. Réessaie dans un instant.")));
  }

  async function openLegal(page: LegalPage) {
    if (await openLegalPage(page)) return;
    const url = legalUrl(page);
    Alert.alert(t("Impossible d'ouvrir"), url ? t("Tu peux la lire sur {url}", { url }) : t("Réessaie dans un instant."));
  }

  // L'essai n'est annoncé que si le code d'offre le donne d'abord
  // (`trial_first`, cf. offeringPromo.ts) ET que le store le confirme pour ce
  // compte.
  const annualTrial =
    banner?.trialFirst && offer?.ANNUAL?.trialEligible === true
      ? parseTrialPeriod(offer.ANNUAL.trialUnit, offer.ANNUAL.trialCount)
      : null;
  const firstPaymentDate = annualTrial ? formatFullDate(trialEndDate(new Date(), annualTrial)) : null;
  const endDate = banner ? formatFullDate(banner.endsAt) : "";

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row justify-end px-5 pt-2">
        <TouchableOpacity onPress={close} hitSlop={12} accessibilityLabel={t("Fermer")} accessibilityRole="button" testID="promo-offer-close">
          <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} accessibilityElementsHidden />
        </TouchableOpacity>
      </View>

      <View className="flex-1 justify-center gap-6 px-5">
        {!banner ? (
          <View className="gap-3">
            <Skeleton width={180} height={28} />
            <Skeleton width="100%" height={18} />
            <Skeleton width="80%" height={18} />
          </View>
        ) : (
          <FadeInView>
            <View className="gap-4">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-highlight">
                <MaterialCommunityIcons name={banner.theme === "noel" ? "gift-outline" : "tag-outline"} size={28} color={colors.primary} />
              </View>
              <Text className="text-footnote font-bold uppercase tracking-wide text-primary">
                {promoThemeLabel(banner.theme)}
              </Text>
              {banner.amounts ? (
                <View className="gap-1">
                  <Text className="text-title1 font-display leading-tight tracking-tight text-text">
                    {t("{promo} la première année", { promo: banner.amounts.promo })}
                  </Text>
                  <Text className="text-body text-muted">{t("au lieu de {reference}", { reference: banner.amounts.reference })}</Text>
                </View>
              ) : (
                <Text className="text-title1 font-display leading-tight tracking-tight text-text">
                  {t("Ta première année d'abonnement annuel à prix réduit")}
                </Text>
              )}
              {annualTrial ? (
                <Text className="text-subhead text-text">
                  {t("Tu commences par ton essai gratuit de {d}.", { d: trialDurationLabel(annualTrial) })}
                </Text>
              ) : null}
              <Text className="text-subhead text-muted">
                {banner.daysLeft === 1
                  ? t("Dernier jour pour en profiter, avec le code {code}.", { code: banner.code })
                  : t("Jusqu'au {date}, avec le code {code}.", { date: endDate, code: banner.code })}
              </Text>
            </View>
          </FadeInView>
        )}
      </View>

      <View className="gap-3 px-5 pb-2 pt-3">
        {error ? (
          <Text className="text-center text-footnote text-danger" accessibilityLiveRegion="polite" testID="promo-offer-error">
            {error}
          </Text>
        ) : null}
        <PrimaryButton
          testID="promo-offer-cta"
          label={busy ? t("Un instant…") : t("Profiter de l'offre")}
          disabled={!banner || busy}
          onPress={claim}
        />
        {banner ? (
          <Text className="text-center text-caption leading-4 text-muted">
            {banner.amounts
              ? annualTrial && firstPaymentDate
                ? t("Abonnement annuel Premium : gratuit jusqu'au {date}, puis {promo} pour la première année, puis {reference} par an, renouvelé automatiquement.", {
                    date: firstPaymentDate,
                    promo: banner.amounts.promo,
                    reference: banner.amounts.reference,
                  })
                : t("Abonnement annuel Premium : {promo} payés aujourd'hui pour la première année, puis {reference} par an, renouvelé automatiquement.", {
                    promo: banner.amounts.promo,
                    reference: banner.amounts.reference,
                  })
              : t("Abonnement annuel Premium, renouvelé automatiquement. Le prix remisé et le prix suivant s'affichent sur la fiche de l'App Store avant que tu confirmes.")}{" "}
            {t("Annulable à tout moment dans ")}
            {CANCEL_WHERE}.
          </Text>
        ) : null}
        <TouchableOpacity onPress={close} hitSlop={8} className="py-1" accessibilityRole="button" testID="promo-offer-later">
          <Text className="text-center text-footnote font-semibold text-text underline">{t("Plus tard")}</Text>
        </TouchableOpacity>
        <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
          <TouchableOpacity onPress={() => void restore()} disabled={restoring} hitSlop={12} accessibilityRole="button">
            <Text className="text-caption font-semibold text-link">{restoring ? t("Restauration…") : t("Restaurer mes achats")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("terms")} hitSlop={12} accessibilityRole="link">
            <Text className="text-caption font-semibold text-link">{t("Conditions d'utilisation")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("privacy")} hitSlop={12} accessibilityRole="link">
            <Text className="text-caption font-semibold text-link">{t("Politique de confidentialité")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
