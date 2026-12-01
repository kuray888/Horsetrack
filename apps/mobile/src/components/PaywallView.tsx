import { useEffect, useRef, useState } from "react";
import { Alert, Animated, View, TouchableOpacity, ScrollView, Linking, Platform } from "react-native";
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
  BENEFITS,
  DEFAULT_TRIAL,
  FALLBACK_PRICE,
  annualSavingsPercent,
  annualFreeMonths,
  formatDayMonth,
  formatFullDate,
  orderedBenefits,
  parseTrialPeriod,
  paywallCopy,
  trialDurationLabel,
  trialEndDate,
  trialReminderDate,
  type BenefitId,
  type PaywallPlacement,
} from "@/subscription/paywallLogic";
import { hapticError, hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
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
  t("3 questions offertes au coach IA"),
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
  t("Partage de chaque cheval avec une personne (demi-pension, coach ou groom)"),
  t("Concours multi-épreuves"),
  t("Budget détaillé"),
  t("Sécurité en balade : position partagée, alerte si tu ne bouges plus"),
  t("Coach : séance du jour expliquée, questions sur ton cheval, résumé du mois"),
  t("Bilan du mois de tes sorties : kilomètres, allures comparées, records"),
];

const PREMIUM_BULLETS_RESTRICTED: string[] = [
  ...PREMIUM_BULLETS,
  t("Tout l'historique et le bilan de l'année"),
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
            className={`min-w-[96px] items-center justify-center rounded-card px-4 ${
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
          <TouchableOpacity onPress={() => openStore(feedback.redeemUrl!, "server_offer")} hitSlop={8} className="self-start">
            <Text className="text-subhead font-semibold text-link">{t("Rouvrir l'offre sur l'App Store")}</Text>
          </TouchableOpacity>
        ) : null}
        {!feedback?.ok && feedback?.storeFallbackUrl ? (
          <TouchableOpacity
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
 * 3.1.2). Les deux cartes ont la même taille : le mensuel n'est pas caché. */
export function PlanCard({
  label,
  price,
  sub,
  note = null,
  badge,
  selected,
  onPress,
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
}) {
  const colors = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        testID={testID}
        accessibilityLabel={`${label}, ${price ?? t("prix en cours de chargement")}${sub ? `, ${sub}` : ""}${note ? `, ${note}` : ""}`}
        className={`flex-row items-center gap-3 rounded-card border-2 p-4 ${
          selected ? "border-primary bg-highlight" : "border-border bg-surface"
        }`}
      >
        <View
          className={`h-6 w-6 items-center justify-center rounded-full border-2 ${
            selected ? "border-primary bg-primary" : "border-border"
          }`}
        >
          {selected ? <MaterialCommunityIcons name="check" size={16} color={colors.textOnPrimary} /> : null}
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
          {sub ? <Text className="text-footnote text-muted">{sub}</Text> : null}
          {note ? <Text className="text-footnote font-semibold text-primary">{note}</Text> : null}
        </View>
        {price === null ? (
          <Skeleton width={84} height={20} />
        ) : (
          <Text className="text-title3 font-display text-text">{price}</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

/** Frise de l'essai (cf. « paywall honnête » Blinkist) : ce qui se passe
 * aujourd'hui, quand on prévient, quand le paiement commence. Affichée
 * uniquement quand l'essai est CONFIRMÉ par le store. Le rappel annoncé est
 * réellement programmé après l'achat (cf. subscription/trialLifecycle.ts). */
function TrialTimeline({ reminderAt, endAt, priceLine }: { reminderAt: Date | null; endAt: Date; priceLine: string }) {
  const colors = useThemeColors();
  const steps: { icon: IconName; when: string; what: string }[] = [
    { icon: "lock-open-variant-outline", when: t("Aujourd'hui"), what: t("Tout Premium est débloqué.") },
    ...(reminderAt
      ? [{ icon: "bell-outline" as IconName, when: formatDayMonth(reminderAt), what: t("On te prévient que l'essai se termine bientôt.") }]
      : []),
    {
      icon: "star-outline",
      when: formatDayMonth(endAt),
      what: t("Début de l'abonnement, {priceLine}. Annule avant cette date, tu ne paies rien.", { priceLine: priceLine }),
    },
  ];
  return (
    <View className="gap-0 rounded-card border border-border bg-surface p-4">
      {steps.map((s, i) => (
        <View key={s.when} className="flex-row gap-3">
          <View className="items-center">
            {/* Charte Indigo Lin : de l'indigo (aujourd'hui) à la terracotta
                (début de l'abonnement). */}
            <View
              className="h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: i === steps.length - 1 ? colors.accent : colors.primary }}
            >
              <MaterialCommunityIcons name={s.icon} size={16} color={colors.textOnPrimary} />
            </View>
            {i < steps.length - 1 ? <View className="w-1 flex-1 rounded-full bg-primary/25" style={{ minHeight: 14 }} /> : null}
          </View>
          <View className={`flex-1 gap-1 ${i < steps.length - 1 ? "pb-3" : ""}`}>
            <Text className="text-subhead font-bold text-text">{s.when}</Text>
            <Text className="text-subhead text-muted">{s.what}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** En-tête du paywall : la photo du cheval concerné quand on l'a (on parle
 * de SON cheval, pas d'une app générique), l'icône du contexte en pastille.
 * Sans photo, ou si elle ne se charge pas (fichier local effacé), l'icône
 * seule, comme avant. */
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
    <View className="h-20 w-20" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="h-20 w-20 overflow-hidden rounded-full border-2 border-primary/30 bg-highlight">
        <Image source={{ uri: photoUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" onError={() => setFailed(true)} />
      </View>
      <View className="absolute -bottom-1 -right-1 h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-primary">
        <MaterialCommunityIcons name={icon} size={16} color={colors.textOnPrimary} />
      </View>
    </View>
  );
}

/** En-tête de la variante « focused » : la photo du cheval en pleine largeur
 * (montrer SON cheval plutôt que décrire l'app), pastille Premium posée
 * dessus. Sans photo, ou si elle ne se charge pas : l'en-tête du témoin. */
function PaywallPhotoHero({ icon, photoUrl, horseName }: { icon: IconName; photoUrl: string | null; horseName: string | null }) {
  const colors = useThemeColors();
  const [failed, setFailed] = useState(false);
  if (!photoUrl || failed) return <PaywallHero icon={icon} photoUrl={null} />;
  return (
    <View
      className="h-44 overflow-hidden rounded-card bg-highlight"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="paywall-photo-hero"
    >
      <Image source={{ uri: photoUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" onError={() => setFailed(true)} />
      <View className="absolute bottom-3 left-3 flex-row items-center gap-2 rounded-full bg-primary px-3 py-1">
        <MaterialCommunityIcons name={icon} size={16} color={colors.textOnPrimary} />
        <Text className="text-footnote font-bold text-on-primary" numberOfLines={1}>
          {horseName ? t("{name} · Premium", { name: horseName }) : t("Premium")}
        </Text>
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
            {banner.theme === "noel" ? t("Offre de Noël") : t("Offre limitée")} · {when}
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

/**
 * Vue du paywall, réutilisée par l'onboarding (`onSkip` présent, pas
 * `onClose` — cf. (onboarding)/paywall.tsx) et le paywall de l'app (ouvert par
 * openPaywall(), `onClose` présent). Le texte s'adapte au contexte
 * (`placement`) ; prix et essai viennent du store (cf. usePaywallOffer).
 * Purement présentationnelle : la logique d'achat est injectée via
 * `onSubscribe`.
 */
export function PaywallView({
  placement,
  horseNames = [],
  heroPhotoUrl = null,
  onSubscribe,
  onClose,
  onSkip,
  skipLabel = t("Continuer avec la version gratuite"),
  onRestore,
  onRedeemPromoCode,
  onStoreOfferOpened,
  onPromoSelected,
  leadBenefit = null,
  submitting = false,
  restoring = false,
  currentPeriod = null,
}: {
  placement: PaywallPlacement;
  /** Chevaux à citer dans le titre (brouillon d'onboarding, cheval concerné). */
  horseNames?: string[];
  /** Photo du cheval cité en premier dans `horseNames`, pour l'en-tête. */
  heroPhotoUrl?: string | null;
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
  submitting?: boolean;
  restoring?: boolean;
  /** Formule de l'abonnement store en cours, pour un abonné qui ouvre le
   * paywall depuis « Gérer » (Profil) : on lui montre sa formule plutôt que
   * de lui proposer de s'abonner à ce qu'il a déjà. */
  currentPeriod?: BillingPeriod | null;
}) {
  const colors = useThemeColors();
  // Abonné : l'autre formule d'abord (le passage à l'annuel, le plus souvent).
  const [period, setPeriod] = useState<BillingPeriod>(currentPeriod === "ANNUAL" ? "MONTHLY" : "ANNUAL");
  const [compareOpen, setCompareOpen] = useState(false);
  const { offer, retry: retryOffer } = usePaywallOfferState();
  const offeringInfo = useOfferingInfo();
  const promoBanner = usePromoBanner();
  // Jamais pour un abonné (le code d'offre ne le vise pas).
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
  const [focused] = useState(() => variant("paywall_layout") === "focused");
  const [annualFirst] = useState(() => variant("paywall_plans") === "annual_first");
  const [socialProof] = useState(() => variant("paywall_social_proof") === "rating");
  const [allPlans, setAllPlans] = useState(false);
  const copy = paywallCopy(placement, horseNames, leadBenefit);
  // Variante « focused » : 3 bénéfices, pour que les formules soient visibles
  // sans faire défiler malgré la grande photo (le reste est dans le comparatif).
  // Une promo affichée prend la place d'un bénéfice : les prix restent
  // visibles dès l'arrivée, sans faire défiler (le reste est dans le
  // comparatif).
  const benefits = orderedBenefits(placement, focused || shownBanner ? 3 : 4, leadBenefit);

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
  // doit toujours être celui du store (cf. storePriceString).
  const storeUnavailable = !loading && !(offer?.MONTHLY && offer?.ANNUAL);
  const isCurrent = currentPeriod !== null && period === currentPeriod;
  // Seul un `true` confirmé par le store autorise la promesse d'essai (jamais
  // pour un abonné, qui a déjà eu le sien).
  const trialConfirmed = !currentPeriod && selectedInfo?.trialEligible === true;
  const trial = parseTrialPeriod(selectedInfo?.trialUnit, selectedInfo?.trialCount) ?? DEFAULT_TRIAL;
  const now = new Date();
  const trialEnd = trialEndDate(now, trial);
  const reminderAt = trialReminderDate(trialEnd, now);
  const priceLine = t("{priceString} par {v}", { priceString: selected.priceString, v: PERIOD_WORD[period] });

  /** Mention d'essai d'une carte : seulement si le store confirme l'essai
   * pour CETTE formule (même règle que trialConfirmed). */
  function trialNote(p: BillingPeriod): string | null {
    const info = offer?.[p];
    if (currentPeriod || storeUnavailable || info?.trialEligible !== true) return null;
    const planTrial = parseTrialPeriod(info.trialUnit, info.trialCount) ?? DEFAULT_TRIAL;
    return t("Essai gratuit de {d}", { d: trialDurationLabel(planTrial) });
  }

  // Ancrage sur le prix mensuel RÉEL du store (jamais un prix barré inventé) :
  // « soit 3,33 €/mois au lieu de 3,99 € ». Le montant facturé (39,99 €/an)
  // reste le plus visible, à droite de la carte.
  const annualSub =
    loading || storeUnavailable || !annual.pricePerMonthString
      ? null
      : savings
        ? t("soit {pricePerMonthString}/mois au lieu de {monthlyPrice}", {
            pricePerMonthString: annual.pricePerMonthString,
            monthlyPrice: monthly.priceString,
          })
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
  }, [loading, offer, placement, horseNames.length, onRedeemPromoCode, currentPeriod, offeringInfo, promoBanner, shownBanner]);

  useEffect(() => {
    if (!shownBanner || bannerTracked.current) return;
    bannerTracked.current = true;
    track("promo_banner_viewed", { placement, theme: shownBanner.theme, code: shownBanner.code, amounts_shown: !!shownBanner.amounts });
  }, [shownBanner, placement]);

  function selectPeriod(p: BillingPeriod) {
    if (p !== period) hapticSelection();
    setPeriod(p);
    track("paywall_plan_selected", { placement, period: p });
  }

  function close() {
    track("paywall_dismissed", { placement, seconds_on_screen: Math.round((Date.now() - openedAt.current) / 1000) });
    onClose?.();
  }

  async function openLegal(page: LegalPage) {
    if (await openLegalPage(page)) return;
    const url = legalUrl(page);
    Alert.alert(t("Impossible d'ouvrir"), url ? t("Tu peux la lire sur {url}", { url }) : t("Réessaie dans un instant."));
  }

  function skip() {
    track("free_tier_chosen", { placement, seconds_on_screen: Math.round((Date.now() - openedAt.current) / 1000) });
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
        ? focused
          ? t("Démarrer mon essai gratuit de {trialDurationLabel}", { trialDurationLabel: trialDurationLabel(trial) })
          : t("Essayer gratuitement pendant {trialDurationLabel}", { trialDurationLabel: trialDurationLabel(trial) })
        : t("S'abonner · {priceString}/{v}", { priceString: selected.priceString, v: PERIOD_WORD[period] });

  // Blocs du paywall, ordonnés selon la variante : « focused » met les formules
  // juste sous le titre (les deux visibles sans défiler), les bénéfices en
  // dessous ; le témoin garde bénéfices puis formules.
  const benefitsBlock = (
      <View className="gap-3">
        {socialProof ? <StoreRatingLine /> : null}
        {benefits.map((id, i) => (
          <FadeInView key={id} delay={80 + i * 60}>
            <View className="flex-row items-center gap-3">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-highlight">
                <MaterialCommunityIcons name={BENEFITS[id].icon as IconName} size={16} color={colors.primary} />
              </View>
              <Text className="flex-1 text-subhead leading-5 text-text">{BENEFITS[id].text}</Text>
            </View>
          </FadeInView>
        ))}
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
  );
  const plansBlock = (
      <View className="gap-3" accessibilityRole="radiogroup">
        <PlanCard
          testID="paywall-plan-annual"
          label={t("Annuel")}
          price={loading ? null : storeUnavailable ? "—" : t("{price}/an", { price: annual.priceString })}
          sub={annualSub}
          note={trialNote("ANNUAL")}
          badge={
            currentPeriod === "ANNUAL"
              ? t("Ta formule")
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
          price={loading ? null : storeUnavailable ? "—" : t("{price}/mois", { price: monthly.priceString })}
          sub={t("sans engagement")}
          note={trialNote("MONTHLY")}
          badge={currentPeriod === "MONTHLY" ? t("Ta formule") : null}
          selected={period === "MONTHLY"}
          onPress={() => selectPeriod("MONTHLY")}
        />
        )}
      </View>
  );

  const promoBannerBlock = shownBanner ? (
    <FadeInView delay={60}>
      <PromoBanner
        banner={shownBanner}
        onPress={() => {
          track("promo_banner_tapped", { placement, theme: shownBanner.theme, code: shownBanner.code });
          onPromoSelected?.(shownBanner);
        }}
      />
    </FadeInView>
  ) : null;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {onClose ? (
        <View className="flex-row justify-end px-5 pt-2">
          <TouchableOpacity onPress={close} hitSlop={12} accessibilityLabel={t("Fermer")} accessibilityRole="button" testID="paywall-close">
            <MaterialCommunityIcons name="close" size={24} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        contentContainerClassName="px-5 pt-4 pb-4 gap-5"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <FadeInView>
          <View className="gap-3">
            {focused ? (
              <PaywallPhotoHero icon={copy.icon as IconName} photoUrl={heroPhotoUrl} horseName={horseNames[0]?.trim() || null} />
            ) : (
              <PaywallHero icon={copy.icon as IconName} photoUrl={heroPhotoUrl} />
            )}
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
            <Text className="text-body text-muted">{copy.subtitle}</Text>
          </View>
        </FadeInView>

        {/* Bandeau compact de la promo, visible dès l'arrivée sans pousser les
            prix hors de l'écran (remontées du 2026-11-29) : juste au-dessus
            des formules dans le témoin, juste en dessous dans « focused »
            (où les formules suivent déjà le titre). Un bénéfice de moins
            quand il s'affiche. */}
        {focused ? (
          <>
            {plansBlock}
            {promoBannerBlock}
            {benefitsBlock}
          </>
        ) : (
          <>
            {benefitsBlock}
            {promoBannerBlock}
            {plansBlock}
          </>
        )}

        {trialConfirmed ? <TrialTimeline reminderAt={reminderAt} endAt={trialEnd} priceLine={priceLine} /> : null}

        {onRedeemPromoCode && !currentPeriod ? (
          <PromoCodeField
            onRedeem={onRedeemPromoCode}
            onStoreOfferOpened={onStoreOfferOpened}
            knownStoreCode={promoBanner ? promoBanner.code : null}
          />
        ) : null}
      </ScrollView>

      <View className="gap-3 px-5 pb-2 pt-3">
        {trialConfirmed ? (
          // Réassurance au plus près du bouton : vraie uniquement parce que
          // l'essai est confirmé par le store (rien n'est facturé à l'achat).
          <View className="flex-row items-center justify-center gap-2" testID="paywall-no-charge">
            <MaterialCommunityIcons name="check-circle" size={16} color={colors.success} />
            <Text className="text-subhead font-semibold text-text">{t("Aucun paiement aujourd'hui")}</Text>
          </View>
        ) : null}
        <PrimaryButton
          testID="paywall-cta"
          label={ctaLabel}
          disabled={submitting || loading || isCurrent || storeUnavailable}
          onPress={() => {
            track("paywall_cta_tapped", { placement, period, trial: trialConfirmed });
            onSubscribe(period);
          }}
        />
        {storeUnavailable ? (
          <TouchableOpacity onPress={retryOffer} hitSlop={8} className="py-1">
            <Text className="text-center text-subhead font-semibold text-link">
              {Platform.OS === "ios"
                ? t("Les prix n'ont pas pu être chargés depuis l'App Store. Réessayer")
                : t("Les prix n'ont pas pu être chargés depuis Google Play. Réessayer")}
            </Text>
          </TouchableOpacity>
        ) : (
        <Text className="text-center text-footnote leading-4 text-muted">
          {currentPeriod
            ? t("Le changement de formule passe par ton compte {v}, sans double paiement.", { v: Platform.OS === "ios" ? "Apple" : "Google Play" })
            : trialConfirmed
            ? t("Gratuit jusqu'au {formatFullDate}, puis {priceLine}, renouvelé automatiquement.", { formatFullDate: formatFullDate(trialEnd), priceLine: priceLine })
            : t("{priceLine}, renouvelé automatiquement.", { priceLine: priceLine })}{" "}
          {t("Annulable à tout moment dans ")}{CANCEL_WHERE}.
        </Text>
        )}
        {onSkip ? (
          // Lien texte contrasté (text-text) : le palier gratuit permanent doit
          // rester visible à côté du CTA, sans rivaliser avec lui (cf. retour
          // produit du 2026-09-12).
          <TouchableOpacity onPress={skip} disabled={submitting} hitSlop={8} className="py-1" accessibilityRole="button" testID="paywall-free">
            <Text className="text-center text-subhead font-semibold text-text underline">{skipLabel}</Text>
          </TouchableOpacity>
        ) : null}
        {/* Liens exigés par Apple (règle 3.1.2) : restauration, conditions
            d'utilisation (EULA) et politique de confidentialité, nommées
            comme le vérificateur s'attend à les lire. hitSlop : cibles de
            44 pt malgré le texte en petit corps. */}
        <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
          <TouchableOpacity onPress={onRestore} disabled={restoring} hitSlop={12} accessibilityRole="button" testID="paywall-restore">
            <Text className="text-footnote font-semibold text-link">
              {restoring ? t("Restauration…") : t("Restaurer mes achats")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("terms")} hitSlop={12} accessibilityRole="link" testID="paywall-terms">
            <Text className="text-footnote font-semibold text-link">{t("Conditions d'utilisation")}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void openLegal("privacy")} hitSlop={12} accessibilityRole="link" testID="paywall-privacy">
            <Text className="text-footnote font-semibold text-link">{t("Politique de confidentialité")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Badge de l'annuel en mois offerts (cf. annualFreeMonths). */
function freeMonthsLabel({ months, approx }: { months: number; approx: boolean }): string {
  if (months === 1) return approx ? t("Près d'un mois offert") : t("1 mois offert");
  return approx ? t("Près de {n} mois offerts", { n: months }) : t("{n} mois offerts", { n: months });
}
