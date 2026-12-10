import { getPlanKind, paywallVersionFor } from "@/onboarding/planKind";
import { promoThemeLabel, paywallPromoBanner } from "@/subscription/offeringPromo";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, View, TouchableOpacity, ScrollView, Linking, Platform, useWindowDimensions } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { StoreRatingLine } from "@/components/StoreRatingLine";
import { Image } from "@/components/AppImage";
import { Skeleton } from "@/components/Skeleton";
import { usePressScale } from "@/hooks/usePressScale";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useFreeTier } from "@/subscription/useFreeTier";
import type { BillingPeriod, PromoRedeemResult } from "@/subscription/store";
import { useOfferingInfo, usePaywallOfferState } from "@/subscription/paywall";
import { usePromoBanner } from "@/subscription/usePromoBanner";
import type { PromoBannerState } from "@/subscription/offeringPromo";
import { track } from "@/lib/analytics";
import { variant } from "@/lib/experiments";
import { notePaywallSeen } from "@/subscription/premiumNudgeStore";
import { legalUrl, openLegalPage, type LegalPage } from "@/lib/links";
import {
  DEFAULT_TRIAL,
  FALLBACK_PRICE,
  annualSavingsPercent,
  annualFreeMonths,
  formatDayMonth,
  formatFullDate,
  parseTrialPeriod,
  paywallCopy,
  personalValueLines,
  trialDurationLabel,
  trialEndDate,
  trialReminderDate,
  type BenefitId,
  type PaywallPlacement,
} from "@/subscription/paywallLogic";
import { hapticError, hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout, prefersReducedMotion } from "@/lib/motion";
import { getPromoContext, promoAnalyticsProps } from "@/subscription/promoContext";
import { t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** « an » / « mois », pour les phrases « 39,99 € par an ». */
const PERIOD_WORD: Record<BillingPeriod, string> = { MONTHLY: t("mois"), ANNUAL: t("an") };

const CANCEL_WHERE = Platform.OS === "ios" ? t("Réglages > Abonnements") : t("Google Play > Abonnements");

/** Palier gratuit — cf. rls.sql, tout ce qui n'appelle pas
 * rider_is_active_or_trialing. */
const FREE_BULLETS: string[] = [
  t("1 cheval"),
  t("Planning & agenda"),
  t("1 rappel à la fois"),
  t("Journal d'entraînement"),
  t("Séances en direct (chrono, GPS, allures)"),
  t("3 questions offertes au coach IA, puis 1 par semaine"),
  t("Dépenses de base"),
  t("Objectifs"),
];

/** Gratuit resserré (comptes créés à partir de FREE_TIER_V2_SINCE, cf.
 * subscription/freeTier.ts) : historique et objectifs limités. Un compte plus
 * ancien voit le comparatif d'avant, qui reste vrai pour lui. */
const FREE_BULLETS_RESTRICTED: string[] = FREE_BULLETS.map((b) =>
  b === t("Objectifs") ? t("1 objectif à la fois") : b === t("Journal d'entraînement") ? t("Journal des 90 derniers jours") : b
);

/** Palier Premium — n'inclut QUE ce qui n'est pas déjà dans le palier
 * gratuit ci-dessus. */
const PREMIUM_BULLETS: string[] = [
  t("Chevaux illimités"),
  t("Rappels illimités (notification et e-mail)"),
  t("Coffre-fort numérique"),
  t("Rôles qui écrivent : demi-pension, coach ou groom ajoutent séances et soins"),
  t("Concours multi-épreuves"),
  t("Budget détaillé"),
  t("Sécurité en balade : position partagée, alerte si tu ne bouges plus"),
  t("Coach : séance du jour expliquée, questions sur ton cheval, résumé du mois"),
  t("Bilan du mois de tes sorties : kilomètres, allures comparées, records"),
];

const PREMIUM_BULLETS_RESTRICTED: string[] = [
  ...PREMIUM_BULLETS,
  t("Tout l'historique et la comparaison de Mon année"),
  t("Objectifs illimités"),
];

/** Comparatif gratuit/Premium — replié par défaut sous les bénéfices : il
 * répond à « qu'est-ce que je garde gratuitement ? » pour qui le cherche, sans
 * que la colonne gratuite ne concurrence visuellement l'offre à l'ouverture. */
function ComparisonCard() {
  const colors = useThemeColors();
  const { restricted } = useFreeTier();
  const freeBullets = restricted ? FREE_BULLETS_RESTRICTED : FREE_BULLETS;
  const premiumBullets = restricted ? PREMIUM_BULLETS_RESTRICTED : PREMIUM_BULLETS;
  return (
    <View className="flex-row overflow-hidden rounded-card border border-border">
      <View className="flex-1 gap-3 bg-surface p-4">
        <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Gratuit")}</Text>
        {freeBullets.map((b) => (
          <View key={b} className="flex-row items-start gap-2">
            <MaterialCommunityIcons name="check" size={14} color={colors.textMuted} style={{ marginTop: 2 }} />
            <Text className="flex-1 text-footnote leading-4 text-text">{b}</Text>
          </View>
        ))}
      </View>
      <View className="flex-1 gap-3 border-l border-primary/20 bg-highlight p-4">
        <View className="flex-row items-center gap-1">
          <MaterialCommunityIcons name="star" size={12} color={colors.primary} />
          <Text className="text-caption font-bold uppercase tracking-wide text-primary">{t("Premium, en plus")}</Text>
        </View>
        {premiumBullets.map((b) => (
          <View key={b} className="flex-row items-start gap-2">
            <MaterialCommunityIcons name="check" size={14} color={colors.primary} style={{ marginTop: 2 }} />
            <Text className="flex-1 text-footnote leading-4 font-medium text-text">{b}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Code promo — replié par défaut. La validité et l'effet sont décidés
 * uniquement côté serveur (`onRedeem`, cf. subscription/store.tsx
 * redeemPromoCode) — ce composant ne fait qu'afficher le résultat renvoyé.
 * Remise sur l'abonnement : ouvre la feuille officielle de l'App Store, qui
 * affiche le prix remisé et facture — jamais un prix calculé ici. */
function PromoCodeField({
  onRedeem,
  onStoreOfferOpened,
  knownStoreCode = null,
}: {
  onRedeem: (code: string) => Promise<PromoRedeemResult>;
  onStoreOfferOpened?: () => void;
  /** Code de la promo en cours (offering RevenueCat) : c'est un code d'offre
   * Apple, même s'il n'a pas (encore) été créé dans /admin. */
  knownStoreCode?: string | null;
}) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<PromoRedeemResult | null>(null);
  const canSubmit = code.trim().length > 0 && !submitting;

  function openStore(url: string, source: "server_offer" | "unknown_code") {
    track("promo_store_redeem_opened", { source });
    onStoreOfferOpened?.();
    Linking.openURL(url).catch(() =>
      setFeedback({ ok: false, message: t("Impossible d'ouvrir l'App Store. Réessaie dans un instant.") })
    );
  }

  async function apply() {
    if (!canSubmit) return;
    setSubmitting(true);
    setFeedback(null);
    const result = await onRedeem(code.trim());
    // Code de la promo en cours inconnu de /admin : on ouvre directement
    // l'offre sur l'App Store, sans message d'erreur (remontée du
    // 2026-11-29 : « Ce code promo n'existe pas » pour NOEL).
    if (
      !result.ok &&
      result.storeFallbackUrl &&
      knownStoreCode &&
      code.trim().toUpperCase() === knownStoreCode
    ) {
      hapticSuccess();
      setSubmitting(false);
      setFeedback({ ok: true, message: t("Code valide : l'App Store va t'afficher l'offre et son prix avant toute confirmation."), redeemUrl: result.storeFallbackUrl });
      openStore(result.storeFallbackUrl, "server_offer");
      return;
    }
    if (result.ok) hapticSuccess();
    else hapticError();
    animateNextLayout();
    setFeedback(result);
    setSubmitting(false);
    if (result.ok && result.redeemUrl) openStore(result.redeemUrl, "server_offer");
  }

  if (!open) {
    return (
      <TouchableOpacity
        onPress={() => {
          animateNextLayout();
          setOpen(true);
        }}
        activeOpacity={0.7}
        className="items-center py-1"
        accessibilityRole="button"
        testID="paywall-promo-open"
      >
        <Text className="text-subhead font-semibold text-link">{t("Tu as un code promo ?")}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <FadeInView>
      <View className="gap-2">
        <View className="flex-row gap-2">
          <TextInput
            className="flex-1 rounded-field border border-border bg-surface p-3 text-body text-text"
            placeholder={t("Code promo")}
            placeholderTextColor={colors.textMuted}
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setFeedback(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="go"
            onSubmitEditing={apply}
            accessibilityLabel={t("Code promo")}
            testID="paywall-promo-input"
          />
          <TouchableOpacity
            onPress={apply}
            disabled={!canSubmit}
            activeOpacity={0.85}
            accessibilityRole="button"
            testID="paywall-promo-apply"
            accessibilityState={{ disabled: !canSubmit, busy: submitting }}
            className={`min-w-[96px] items-center justify-center rounded-full px-4 ${
              canSubmit ? "bg-primary" : "border border-border"
            }`}
          >
            <Text className={`text-subhead font-bold ${canSubmit ? "text-on-primary" : "text-muted"}`}>
              {submitting ? t("Vérification…") : t("Appliquer")}
            </Text>
          </TouchableOpacity>
        </View>
        {feedback ? (
          <View className="flex-row items-start gap-2" accessibilityLiveRegion="polite">
            <MaterialCommunityIcons
              name={feedback.ok ? "check-circle" : "alert-circle-outline"}
              size={16}
              color={feedback.ok ? colors.success : colors.danger}
              style={{ marginTop: 1 }}
            />
            <Text
              className={`flex-1 text-footnote leading-4 ${feedback.ok ? "text-success" : "text-danger"}`}
              testID={feedback.ok ? "paywall-promo-ok" : "paywall-promo-error"}
            >
              {feedback.message}
            </Text>
          </View>
        ) : null}
        {feedback?.ok && feedback.redeemUrl ? (
          <TouchableOpacity accessibilityRole="button" onPress={() => openStore(feedback.redeemUrl!, "server_offer")} hitSlop={8} className="self-start">
            <Text className="text-subhead font-semibold text-link">{t("Rouvrir l'offre sur l'App Store")}</Text>
          </TouchableOpacity>
        ) : null}
        {!feedback?.ok && feedback?.storeFallbackUrl ? (
          <TouchableOpacity accessibilityRole="button"
            onPress={() => openStore(feedback.storeFallbackUrl!, "unknown_code")}
            hitSlop={8}
            className="self-start"
          >
            <Text className="text-subhead font-semibold text-link">{t("C'est un code App Store ? L'utiliser sur l'App Store")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </FadeInView>
  );
}


/** Carte de formule sélectionnable. Le montant FACTURÉ est l'élément de prix
 * le plus visible ; l'équivalent mensuel reste subordonné (règle App Store
 * 3.1.2). Les deux cartes ont la même taille : le mensuel n'est pas caché.
 * Pendant le chargement, chaque ligne attendue a déjà sa place (squelette),
 * pour que rien ne saute à l'arrivée des prix. */
export function PlanCard({
  label,
  price,
  sub,
  note = null,
  badge,
  selected,
  onPress,
  disabled = false,
  pendingLines = 0,
  testID,
}: {
  testID?: string;
  label: string;
  /** null pendant le chargement de l'offre : emplacement animé plutôt qu'un
   * prix provisoire qui pourrait différer du prix facturé. */
  price: string | null;
  sub: string | null;
  /** Essai gratuit confirmé par le store pour cette formule — dit dans la
   * carte elle-même, avant de la choisir, plutôt que découvert sur le bouton. */
  note?: string | null;
  badge: string | null;
  selected: boolean;
  onPress: () => void;
  /** Achat en cours : on ne change plus de formule. */
  disabled?: boolean;
  /** Lignes (sous-titre, essai) qui arriveront avec l'offre : squelettes
   * affichés à leur place tant que `price` est null. */
  pendingLines?: number;
}) {
  const colors = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const loading = price === null;
  // Coche qui « pousse » à la sélection (ressort court), figée si « Réduire
  // les animations » est activé.
  const [check] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    if (prefersReducedMotion()) {
      check.setValue(selected ? 1 : 0);
      return;
    }
    if (selected) {
      check.setValue(0.4);
      Animated.spring(check, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }).start();
    } else {
      Animated.timing(check, { toValue: 0, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }
  }, [selected, check]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityState={{ selected, disabled }}
        testID={testID}
        accessibilityLabel={`${label}, ${price ?? t("prix en cours de chargement")}${sub ? `, ${sub}` : ""}${note ? `, ${note}` : ""}`}
        className={`flex-row items-center gap-3 rounded-card border-2 p-4 ${
          selected ? "border-primary bg-highlight" : "border-border bg-surface"
        }`}
      >
        <View className={`h-6 w-6 items-center justify-center rounded-full border-2 ${selected ? "border-primary" : "border-border"}`}>
          <Animated.View
            style={{
              position: "absolute",
              width: 24,
              height: 24,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.primary,
              opacity: check,
              transform: [{ scale: check }],
            }}
          >
            <MaterialCommunityIcons name="check" size={16} color={colors.textOnPrimary} />
          </Animated.View>
        </View>
        <View className="flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-body font-bold text-text">{label}</Text>
            {badge ? (
              <View className="rounded-full px-2 py-1" style={{ backgroundColor: colors.accent }}>
                <Text className="text-caption font-bold uppercase text-on-primary">{badge}</Text>
              </View>
            ) : null}
          </View>
          {loading ? (
            Array.from({ length: pendingLines }, (_, i) => <Skeleton key={i} width={i === 0 ? 150 : 110} height={13} />)
          ) : (
            <>
              {sub ? <Text className="text-footnote text-muted">{sub}</Text> : null}
              {note ? <Text className="text-footnote font-semibold text-primary">{note}</Text> : null}
            </>
          )}
        </View>
        {loading ? <Skeleton width={84} height={20} /> : <Text className="text-title3 font-display text-text">{price}</Text>}
      </TouchableOpacity>
    </Animated.View>
  );
}

/** Frise de l'essai, compacte (paywall v2) : aujourd'hui, le rappel, le
 * premier paiement, côte à côte. Affichée uniquement quand l'essai est
 * CONFIRMÉ par le store ; le rappel annoncé est réellement programmé après
 * l'achat (cf. subscription/trialLifecycle.ts). */
function TrialTimeline({ reminderAt, endAt }: { reminderAt: Date | null; endAt: Date }) {
  const colors = useThemeColors();
  const steps: { icon: IconName; when: string; what: string }[] = [
    { icon: "lock-open-variant-outline", when: t("Aujourd'hui"), what: t("Tout Premium débloqué") },
    ...(reminderAt ? [{ icon: "bell-outline" as IconName, when: formatDayMonth(reminderAt), what: t("On te prévient") }] : []),
    { icon: "star-outline", when: formatDayMonth(endAt), what: t("Premier paiement") },
  ];
  const label = steps.map((s) => `${s.when} : ${s.what}`).join(". ");
  return (
    <View className="rounded-card border border-border bg-surface p-4" accessible accessibilityLabel={`${label}. ${t("Annule avant le {date} : tu ne paies rien.", { date: formatDayMonth(endAt) })}`} testID="paywall-timeline">
      <View className="flex-row">
        {steps.map((s, i) => (
          <View key={s.when} className="flex-1 items-center gap-1">
            <View className="w-full flex-row items-center">
              <View className={`h-1 flex-1 ${i === 0 ? "" : "bg-primary/25"}`} />
              {/* Charte Indigo Lin : de l'indigo (aujourd'hui) à la terracotta
                  (premier paiement). */}
              <View
                className="h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: i === steps.length - 1 ? colors.accent : colors.primary }}
              >
                <MaterialCommunityIcons name={s.icon} size={16} color={colors.textOnPrimary} />
              </View>
              <View className={`h-1 flex-1 ${i === steps.length - 1 ? "" : "bg-primary/25"}`} />
            </View>
            <Text className="text-footnote font-bold text-text">{s.when}</Text>
            <Text className="text-center text-caption text-muted">{s.what}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Place de la frise pendant le chargement de l'offre (même hauteur). */
function TrialTimelineSkeleton() {
  return (
    <View className="rounded-card border border-border bg-surface p-4" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="flex-row">
        {[0, 1, 2].map((i) => (
          <View key={i} className="flex-1 items-center gap-1">
            <Skeleton width={36} height={36} radius={18} />
            <Skeleton width={56} height={13} />
            <Skeleton width={72} height={11} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** En-tête du paywall : la photo du cheval concerné quand on l'a (on parle
 * de SON cheval, pas d'une app générique), l'icône du contexte en pastille.
 * Sans photo, ou si elle ne se charge pas (fichier local effacé), l'icône
 * seule. */
function PaywallHero({ icon, photoUrl }: { icon: IconName; photoUrl: string | null }) {
  const colors = useThemeColors();
  const [failed, setFailed] = useState(false);
  if (!photoUrl || failed) {
    return (
      <View className="h-14 w-14 items-center justify-center rounded-full bg-highlight">
        <MaterialCommunityIcons name={icon} size={28} color={colors.primary} />
      </View>
    );
  }
  return (
    <View className="h-14 w-14" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="h-14 w-14 overflow-hidden rounded-full border-2 border-primary/30 bg-highlight">
        <Image source={{ uri: photoUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" onError={() => setFailed(true)} />
      </View>
      <View className="absolute -bottom-1 -right-1 h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary">
        <MaterialCommunityIcons name={icon} size={16} color={colors.textOnPrimary} />
      </View>
    </View>
  );
}

/** Bandeau de la promo en cours (offering RevenueCat, cf.
 * subscription/offeringPromo.ts) : montants seulement s'ils sont vérifiés
 * contre le store, fin à la vraie date de l'offre. Le bouton ouvre l'écran de
 * l'offre, qui porte toutes ses conditions (cf. app/promo-offer.tsx). */
function PromoBanner({ banner, onPress }: { banner: PromoBannerState; onPress: () => void }) {
  const colors = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const when =
    banner.daysLeft === 1
      ? t("Dernier jour")
      : banner.daysLeft <= 7
        ? t("Plus que {n} jours", { n: banner.daysLeft })
        : t("Jusqu'au {date}", { date: formatDayMonth(banner.endsAt) });
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={() => {
          hapticTap();
          onPress();
        }}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={0.85}
        accessibilityRole="button"
        testID="paywall-promo-banner"
        className="flex-row items-center gap-3 rounded-card border border-primary/30 bg-highlight px-4 py-3"
      >
        <MaterialCommunityIcons name={banner.theme === "noel" ? "gift-outline" : "tag-outline"} size={24} color={colors.primary} />
        <View className="flex-1 gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-primary">
            {promoThemeLabel(banner.theme)} · {when}
          </Text>
          <Text className="text-subhead font-semibold text-text">
            {banner.amounts
              ? t("{promo} la première année au lieu de {reference}", { promo: banner.amounts.promo, reference: banner.amounts.reference })
              : t("Ta première année d'abonnement annuel à prix réduit")}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.link} />
      </TouchableOpacity>
    </Animated.View>
  );
}

/** Prix du store introuvables (hors ligne, store muet) : dit à la place des
 * formules, avec de quoi réessayer — jamais un prix de repli. */
function OfferUnavailableCard({ onRetry }: { onRetry: () => void }) {
  const colors = useThemeColors();
  return (
    <View className="items-center gap-3 rounded-card border border-border bg-surface p-5" accessibilityLiveRegion="polite" testID="paywall-offer-unavailable">
      <MaterialCommunityIcons name="wifi-off" size={28} color={colors.textMuted} />
      <View className="items-center gap-1">
        <Text className="text-center text-body font-semibold text-text">{t("Les prix n'ont pas pu être chargés")}</Text>
        <Text className="text-center text-subhead text-muted">
          {Platform.OS === "ios"
            ? t("Vérifie ta connexion, puis réessaie : les prix viennent de l'App Store.")
            : t("Vérifie ta connexion, puis réessaie : les prix viennent de Google Play.")}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => {
          hapticTap();
          onRetry();
        }}
        accessibilityRole="button"
        hitSlop={8}
        testID="paywall-offer-retry"
        className="rounded-full border border-primary px-5 py-2"
      >
        <Text className="text-subhead font-semibold text-primary">{t("Réessayer")}</Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * Vue du paywall (v2, 1.3.2), réutilisée par l'onboarding (`onSkip` présent,
 * pas `onClose` — cf. (onboarding)/paywall.tsx) et le paywall de l'app
 * (ouvert par openPaywall(), `onClose` présent). Le texte s'adapte au
 * contexte (`placement`) et aux vraies données du cavalier (cheval, prochain
 * soin) ; prix et essai viennent du store (cf. usePaywallOffer). Conçue pour
 * que les prix et le bouton soient visibles sans défiler, même sur iPhone SE
 * (mode compact sous 700 pt de haut). Purement présentationnelle : la
 * logique d'achat est injectée via `onSubscribe`.
 */
export function PaywallView({
  placement,
  horseNames = [],
  heroPhotoUrl = null,
  nextCare = null,
  onSubscribe,
  onClose,
  onSkip,
  skipLabel = t("Continuer avec la version gratuite"),
  onRestore,
  onRedeemPromoCode,
  onStoreOfferOpened,
  onPromoSelected,
  leadBenefit = null,
  feature = null,
  submitting = false,
  restoring = false,
  currentPeriod = null,
}: {
  placement: PaywallPlacement;
  /** Chevaux à citer dans le titre (brouillon d'onboarding, cheval concerné). */
  horseNames?: string[];
  /** Photo du cheval cité en premier dans `horseNames`, pour l'en-tête. */
  heroPhotoUrl?: string | null;
  /** Prochain soin prévu (premier soin de l'onboarding, prochain rendez-vous
   * du cheval) : cité dans « Ce que Premium change pour … ». */
  nextCare?: { label: string; date: Date } | null;
  onSubscribe: (period: BillingPeriod) => void;
  onClose?: () => void;
  /** Sortie vers le palier gratuit — uniquement pour le paywall d'onboarding,
   * qui n'a pas de bouton de fermeture. */
  onSkip?: () => void;
  skipLabel?: string;
  onRestore: () => void;
  /** Absent pendant l'onboarding : le rider_profile n'existe pas encore côté
   * serveur à ce stade, un code y échouerait toujours. */
  onRedeemPromoCode?: (code: string) => Promise<PromoRedeemResult>;
  /** La feuille de rédemption du store vient d'être ouverte (remise sur
   * l'abonnement) : l'écran parent guette l'activation au retour. */
  onStoreOfferOpened?: () => void;
  /** Bandeau de la promo en cours touché : l'écran parent ouvre l'offre
   * (app/promo-offer.tsx). Absent : pas de bandeau. */
  onPromoSelected?: (banner: PromoBannerState) => void;
  /** Bénéfice à mettre en tête (besoin coché à l'onboarding). */
  leadBenefit?: BenefitId | null;
  /** Fonction touchée (openPaywall) : le titre du coach la reprend. */
  feature?: string | null;
  submitting?: boolean;
  restoring?: boolean;
  /** Formule de l'abonnement store en cours, pour un abonné qui ouvre le
   * paywall depuis « Gérer » (Profil) : on lui montre sa formule plutôt que
   * de lui proposer de s'abonner à ce qu'il a déjà. */
  currentPeriod?: BillingPeriod | null;
}) {
  const colors = useThemeColors();
  const { height } = useWindowDimensions();
  // iPhone SE et petits Android : sans photo ni sous-titre, 2 lignes de
  // valeur, pour garder les prix au-dessus de la ligne de flottaison.
  const compact = height < 700;
  // Abonné : l'autre formule d'abord (le passage à l'annuel, le plus souvent).
  const [period, setPeriod] = useState<BillingPeriod>(currentPeriod === "ANNUAL" ? "MONTHLY" : "ANNUAL");
  const [compareOpen, setCompareOpen] = useState(false);
  const { offer, retry: retryOffer } = usePaywallOfferState();
  const offeringInfo = useOfferingInfo();
  // Jamais l'offre de bienvenue en bandeau (cf. paywallPromoBanner).
  const promoBanner = paywallPromoBanner(usePromoBanner());
  // Jamais pour un abonné (le code d'offre ne le vise pas).
  const paywallVersion = paywallVersionFor(placement, getPlanKind());
  const shownBanner = onPromoSelected && !currentPeriod && promoBanner ? promoBanner : null;
  const bannerTracked = useRef(false);
  // Instant d'ouverture, pour la durée passée sur le paywall (analytics) —
  // posé au montage plutôt qu'au rendu (règle de pureté des composants).
  const openedAt = useRef(0);
  const viewTracked = useRef(false);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  // Lu une fois par montage : la variante ne change pas pendant l'affichage.
  const [annualFirst] = useState(() => variant("paywall_plans") === "annual_first");
  const [socialProof] = useState(() => variant("paywall_social_proof") === "rating");
  const [allPlans, setAllPlans] = useState(false);
  const copy = paywallCopy(placement, horseNames, leadBenefit, feature);
  // Une promo affichée prend la place d'une ligne : les prix restent visibles
  // dès l'arrivée, sans faire défiler.
  const valueLines = personalValueLines({ placement, horseNames, nextCare, leadBenefit, count: compact || shownBanner ? 2 : 3 });
  const firstName = horseNames[0]?.trim() || null;
  // Le sous-titre redit ce que les lignes personnelles disent déjà mieux :
  // masqué quand elles sont là (les formules remontent d'autant).
  const hasPersonal = valueLines.some((l) => l.key === "care" || l.key === "horses");

  const plan = (p: BillingPeriod) => ({
    price: offer?.[p]?.price ?? FALLBACK_PRICE[p].price,
    priceString: offer?.[p]?.priceString ?? FALLBACK_PRICE[p].priceString,
    pricePerMonthString: offer?.[p]?.pricePerMonthString ?? null,
  });
  const monthly = plan("MONTHLY");
  const annual = plan("ANNUAL");
  const savings = offer?.MONTHLY && offer?.ANNUAL ? annualSavingsPercent(monthly.price, annual.price) : null;
  // « près de 2 mois offerts » : plus parlant que « −17 % », mêmes prix du store.
  const freeMonths = offer?.MONTHLY && offer?.ANNUAL ? annualFreeMonths(monthly.price, annual.price) : null;
  const selected = period === "ANNUAL" ? annual : monthly;
  const selectedInfo = offer?.[period];

  const loading = offer === undefined;
  // Prix du store absents (réseau, store muet) : on n'affiche AUCUN prix de
  // repli. Un montant écrit en dur (39,99 €) pouvait différer de celui que la
  // fiche d'achat facture ensuite (autre pays, autre devise) — le prix montré
  // doit toujours être celui du store (cf. storePriceString). Les montants de
  // FALLBACK_PRICE ne servent qu'aux calculs, jamais à l'affichage : tout
  // texte qui cite un prix attend `pricesReady`.
  const storeUnavailable = !loading && !(offer?.MONTHLY && offer?.ANNUAL);
  const pricesReady = !loading && !storeUnavailable;
  const isCurrent = currentPeriod !== null && period === currentPeriod;
  // Seul un `true` confirmé par le store autorise la promesse d'essai (jamais
  // pour un abonné, qui a déjà eu le sien).
  const trialConfirmed = !currentPeriod && selectedInfo?.trialEligible === true;
  const trial = parseTrialPeriod(selectedInfo?.trialUnit, selectedInfo?.trialCount) ?? DEFAULT_TRIAL;
  const now = new Date();
  const trialEnd = trialEndDate(now, trial);
  const reminderAt = trialReminderDate(trialEnd, now);
  const priceLine = t("{priceString} par {v}", { priceString: selected.priceString, v: PERIOD_WORD[period] });

  // Ancrage sur le prix mensuel RÉEL du store (jamais un prix barré inventé) :
  // « soit 3,33 €/mois au lieu de 3,99 € ». Le montant facturé (39,99 €/an)
  // reste le plus visible, à droite de la carte.
  const annualSub =
    !pricesReady || !annual.pricePerMonthString
      ? null
      : t("soit {pricePerMonthString}/mois", { pricePerMonthString: annual.pricePerMonthString });

  useEffect(() => {
    // Attendre aussi la promo calculée (même cache, un instant de plus) :
    // sinon l'événement pouvait partir avec promo_theme null alors que le
    // bandeau s'affichait juste après.
    if (loading || offeringInfo === undefined || promoBanner === undefined || viewTracked.current) return;
    viewTracked.current = true;
    notePaywallSeen();
    track("paywall_viewed", {
      placement,
      // Paywall v2 (1.3.2) : valeur personnelle, frise compacte, mode compact.
      // v3 (1.4.0) : paywall d'onboarding en 2 pages, après « Le mois de … ».
      // v4 : page 1 « Sa première semaine » (coach de la semaine, 1.4.0).
      paywall_version: paywallVersion,
      compact,
      personal_lines: valueLines.filter((l) => l.key === "care" || l.key === "horses").length,
      // Offering servie (standard, promo…) et promo affichée : pour séparer
      // les périodes de promo dans PostHog.
      offering: offeringInfo?.id ?? null,
      promo_theme: shownBanner?.theme ?? null,
      horse_names_shown: horseNames.length,
      trial_eligible: offer?.ANNUAL?.trialEligible ?? null,
      // Essai configuré dans le store (false : aucune offre d'essai sur le
      // produit annuel — à corriger dans App Store Connect).
      trial_offer_annual: offer?.ANNUAL?.hasFreeTrialOffer ?? null,
      trial_offer_monthly: offer?.MONTHLY?.hasFreeTrialOffer ?? null,
      store_prices: !!offer?.ANNUAL,
      // Diagnostic de la devise renvoyée par le store (cf. formatStorePrice).
      currency: offer?.ANNUAL?.currencyCode ?? null,
      storefront: offer?.ANNUAL?.storefrontCountry ?? null,
      // Code promo saisi ou offre de retour vue avant ce paywall (cf.
      // subscription/promoContext.ts), et champ code promo proposé ici.
      promo_field: !!onRedeemPromoCode && !currentPeriod,
      ...promoAnalyticsProps(getPromoContext()),
    });
  }, [loading, offer, placement, horseNames.length, onRedeemPromoCode, currentPeriod, offeringInfo, promoBanner, shownBanner, compact, valueLines, paywallVersion]);

  useEffect(() => {
    if (!shownBanner || bannerTracked.current) return;
    bannerTracked.current = true;
    track("promo_banner_viewed", { placement, theme: shownBanner.theme, code: shownBanner.code, amounts_shown: !!shownBanner.amounts });
  }, [shownBanner, placement]);

  function selectPeriod(p: BillingPeriod) {
    if (submitting) return;
    if (p !== period) hapticSelection();
    setPeriod(p);
    track("paywall_plan_selected", { placement, period: p, paywall_version: paywallVersion });
  }

  function close() {
    track("paywall_dismissed", { placement, paywall_version: paywallVersion, seconds_on_screen: Math.round((Date.now() - openedAt.current) / 1000) });
    onClose?.();
  }

  async function openLegal(page: LegalPage) {
    if (await openLegalPage(page)) return;
    const url = legalUrl(page);
    Alert.alert(t("Impossible d'ouvrir"), url ? t("Tu peux la lire sur {url}", { url }) : t("Réessaie dans un instant."));
  }

  function skip() {
    track("free_tier_chosen", { placement, page: "paywall", paywall_version: paywallVersion, seconds_on_screen: Math.round((Date.now() - openedAt.current) / 1000) });
    onSkip?.();
  }

  const ctaLabel = submitting
    ? t("Un instant…")
    : loading
      ? t("Chargement de l'offre…")
      : storeUnavailable
        ? t("Offre indisponible pour le moment")
        : isCurrent
          ? t("C'est ta formule actuelle")
          : currentPeriod
            ? t("Passer au {v} · {priceString}/{v2}", { v: period === "ANNUAL" ? t("annuel") : t("mensuel"), priceString: selected.priceString, v2: PERIOD_WORD[period] })
            : trialConfirmed
              ? trial.unit === "MONTH" && trial.count === 1
                ? t("Commencer mon mois gratuit")
                : t("Commencer mon essai gratuit de {trialDurationLabel}", { trialDurationLabel: trialDurationLabel(trial) })
              : t("S'abonner · {priceString}/{v}", { priceString: selected.priceString, v: PERIOD_WORD[period] });

  const plansBlock = storeUnavailable ? (
    <OfferUnavailableCard onRetry={retryOffer} />
  ) : (
    <View className="gap-3" accessibilityRole="radiogroup">
      <PlanCard
        testID="paywall-plan-annual"
        label={t("Annuel")}
        price={loading ? null : t("{price}/an", { price: annual.priceString })}
        sub={annualSub}
        pendingLines={1}
        disabled={submitting}
        badge={
          currentPeriod === "ANNUAL"
            ? t("Ta formule")
            : loading
              ? null
              : freeMonths
                ? freeMonthsLabel(freeMonths)
                : savings
                  ? t("Le plus avantageux · −{savings} %", { savings: savings })
                  : t("Le plus avantageux")
        }
        selected={period === "ANNUAL"}
        onPress={() => selectPeriod("ANNUAL")}
      />
      {annualFirst && !allPlans && currentPeriod !== "MONTHLY" && period !== "MONTHLY" ? (
        <TouchableOpacity
          testID="paywall-all-plans"
          onPress={() => {
            animateNextLayout();
            setAllPlans(true);
            track("paywall_all_plans_tapped", { placement });
          }}
          accessibilityRole="button"
          hitSlop={8}
          className="items-center py-1"
        >
          <Text className="text-subhead font-semibold text-link">{t("Voir toutes les formules")}</Text>
        </TouchableOpacity>
      ) : (
        <PlanCard
          testID="paywall-plan-monthly"
          label={t("Mensuel")}
          price={loading ? null : t("{price}/mois", { price: monthly.priceString })}
          sub={t("sans engagement")}
          pendingLines={1}
          disabled={submitting}
          badge={currentPeriod === "MONTHLY" ? t("Ta formule") : null}
          selected={period === "MONTHLY"}
          onPress={() => selectPeriod("MONTHLY")}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {onClose ? (
        <View className="flex-row justify-end px-5 pt-2">
          <TouchableOpacity
            onPress={close}
            disabled={submitting}
            hitSlop={12}
            accessibilityLabel={t("Fermer")}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting }}
            testID="paywall-close"
          >
            <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        contentContainerClassName={`px-5 pb-4 ${compact ? "gap-4 pt-2" : "gap-5 pt-4"}`}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <FadeInView>
          <View className="gap-3">
            {compact || !heroPhotoUrl ? null : <PaywallHero icon={copy.icon as IconName} photoUrl={heroPhotoUrl} />}
            {/* « Premium » en italique terracotta quand le titre le nomme
                (charte Indigo Lin). */}
            <Text className="text-3xl font-display leading-tight tracking-tight text-text" accessibilityRole="header">
              {copy.title.includes("Premium") ? (
                <>
                  {copy.title.slice(0, copy.title.indexOf("Premium"))}
                  <Text className="font-display-italic text-accent">Premium</Text>
                  {copy.title.slice(copy.title.indexOf("Premium") + "Premium".length)}
                </>
              ) : (
                copy.title
              )}
            </Text>
            {compact || hasPersonal ? null : <Text className="text-body text-muted">{copy.subtitle}</Text>}
          </View>
        </FadeInView>

        {/* Ce que Premium change pour CE cheval : ses vraies données d'abord
            (prochain soin, chevaux nommés), puis les bénéfices du contexte. */}
        <View className="gap-3" testID="paywall-value">
          {socialProof ? <StoreRatingLine /> : null}
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">
            {firstName ? t("Ce que Premium change pour {name}", { name: firstName }) : t("Avec Premium")}
          </Text>
          {valueLines.map((line, i) => (
            <FadeInView key={line.key} delay={60 + i * 60}>
              <View className="flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-highlight">
                  <MaterialCommunityIcons name={line.icon as IconName} size={16} color={colors.primary} />
                </View>
                <Text className={`flex-1 text-subhead leading-5 text-text ${line.key === "care" || line.key === "horses" ? "font-semibold" : ""}`}>
                  {line.text}
                </Text>
              </View>
            </FadeInView>
          ))}
        </View>

        {shownBanner ? (
          <FadeInView delay={60}>
            <PromoBanner
              banner={shownBanner}
              onPress={() => {
                track("promo_banner_tapped", { placement, theme: shownBanner.theme, code: shownBanner.code });
                onPromoSelected?.(shownBanner);
              }}
            />
          </FadeInView>
        ) : null}

        {plansBlock}

        {/* Frise de l'essai : sa place est gardée pendant le chargement (la
            plupart des comptes y ont droit), pour que rien ne saute. */}
        {currentPeriod ? null : loading ? (
          <TrialTimelineSkeleton />
        ) : trialConfirmed ? (
          <FadeInView>
            <TrialTimeline reminderAt={reminderAt} endAt={trialEnd} />
          </FadeInView>
        ) : null}

        <View className="gap-3">
          <TouchableOpacity
            onPress={() => {
              if (!compareOpen) track("paywall_compare_opened", { placement });
              animateNextLayout();
              setCompareOpen((v) => !v);
            }}
            activeOpacity={0.7}
            className="flex-row items-center gap-1 self-start py-1"
            accessibilityRole="button"
            accessibilityState={{ expanded: compareOpen }}
          >
            <Text className="text-subhead font-semibold text-link">{t("Comparer gratuit et Premium")}</Text>
            <MaterialCommunityIcons name={compareOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.link} />
          </TouchableOpacity>
          {compareOpen ? <ComparisonCard /> : null}
        </View>

        {onRedeemPromoCode && !currentPeriod ? (
          <PromoCodeField
            onRedeem={onRedeemPromoCode}
            onStoreOfferOpened={onStoreOfferOpened}
            knownStoreCode={promoBanner ? promoBanner.code : null}
          />
        ) : null}
        {/* Liens exigés par Apple (règle 3.1.2) : restauration, conditions
            d'utilisation (EULA) et politique de confidentialité, nommées
            comme le vérificateur s'attend à les lire. En fin de page (comme
            Strava ou Blinkist) pour laisser au bouton un bas d'écran léger.
            hitSlop : cibles de 44 pt malgré le texte en petit corps. */}
        <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
          <TouchableOpacity onPress={() => onRestore()} disabled={restoring || submitting} hitSlop={12} accessibilityRole="button" testID="paywall-restore">
            <Text className="text-footnote font-semibold text-link">{restoring ? t("Restauration…") : t("Restaurer mes achats")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("terms")} hitSlop={12} accessibilityRole="link" testID="paywall-terms">
            <Text className="text-footnote font-semibold text-link">{t("Conditions d'utilisation")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("privacy")} hitSlop={12} accessibilityRole="link" testID="paywall-privacy">
            <Text className="text-footnote font-semibold text-link">{t("Politique de confidentialité")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View className="gap-3 border-t border-border px-5 pb-2 pt-3">
        <PrimaryButton
          testID="paywall-cta"
          label={ctaLabel}
          disabled={submitting || restoring || loading || isCurrent || storeUnavailable}
          onPress={() => {
            track("paywall_cta_tapped", { placement, period, trial: trialConfirmed, paywall_version: paywallVersion });
            onSubscribe(period);
          }}
        />
        {/* Une seule phrase sous le bouton (règle 3.1.2 : prix facturé,
            début du paiement, renouvellement, où annuler), comme les
            meilleurs paywalls ; jamais un prix de repli : squelette tant que
            les prix du store ne sont pas là. « Aucun paiement aujourd'hui »
            n'est dit que parce que l'essai est confirmé par le store. */}
        {loading ? (
          <View className="items-center gap-1" accessibilityLabel={t("prix en cours de chargement")} testID="paywall-terms-loading">
            <Skeleton width="92%" height={12} />
            <Skeleton width="64%" height={12} />
          </View>
        ) : pricesReady ? (
          <Text className="text-center text-footnote leading-5 text-muted" testID="paywall-no-charge">
            {currentPeriod ? (
              t("Le changement de formule passe par ton compte {v}, sans double paiement.", { v: Platform.OS === "ios" ? "Apple" : "Google Play" })
            ) : trialConfirmed ? (
              <>
                <Text className="font-semibold text-text">{t("Aucun paiement aujourd'hui.")}</Text>{" "}
                {t("Puis {priceLine} dès le {date}, renouvelé automatiquement, annulable dans {where}.", {
                  priceLine,
                  date: formatFullDate(trialEnd),
                  where: CANCEL_WHERE,
                })}
              </>
            ) : (
              t("{priceLine}, renouvelé automatiquement, annulable dans {where}.", { priceLine, where: CANCEL_WHERE })
            )}
          </Text>
        ) : null}
        {onSkip ? (
          // Lien texte contrasté (text-text) : le palier gratuit permanent doit
          // rester visible à côté du CTA, sans rivaliser avec lui (cf. retour
          // produit du 2026-09-12).
          <TouchableOpacity onPress={skip} disabled={submitting || restoring} hitSlop={8} className="py-1" accessibilityRole="button" testID="paywall-free">
            <Text className="text-center text-subhead font-semibold text-text underline">{skipLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/** Badge de l'annuel en mois offerts (cf. annualFreeMonths). */
function freeMonthsLabel({ months, approx }: { months: number; approx: boolean }): string {
  if (months === 1) return approx ? t("Près d'un mois offert") : t("1 mois offert");
  return approx ? t("Près de {n} mois offerts", { n: months }) : t("{n} mois offerts", { n: months });
}
