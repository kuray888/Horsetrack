import { useEffect, useRef } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { PrimaryButton } from "@/components/onboarding";
import { PaywallView } from "@/components/PaywallView";
import { useSubscribeFlow, useSubscription, computeIsActiveOrTrialing, type BillingPeriod } from "@/subscription/store";
import { parsePlacement } from "@/subscription/paywallLogic";
import { useHorses } from "@/horses/store";
import { useAgenda } from "@/agenda/store";
import { APPT_META } from "@/agenda/meta";
import { t } from "@/i18n";

/** Paywall plein écran de l'app, ouvert par openPaywall() (cf.
 * subscription/paywall.ts) avec son contexte dans `from` — et, quand il porte
 * sur un cheval précis (partage, budget), son `horseId` pour le citer. */
export default function AppPaywall() {
  const params = useLocalSearchParams<{ from?: string; horseId?: string; feature?: string }>();
  const placement = parsePlacement(params.from);
  const { horses, selectedHorse } = useHorses();
  const { submitting, subscribe, restoring, restore } = useSubscribeFlow();
  const { redeemPromoCode, isActiveOrTrialing, status, billingPeriod, promotional } = useSubscription();
  // Abonnement store en cours (même règle que « Gérer » dans le Profil) : le
  // paywall montre la formule actuelle au lieu de proposer de s'abonner.
  const currentPeriod =
    isActiveOrTrialing && (status === "active" || billingPeriod !== null) ? billingPeriod : null;

  // Remise sur l'abonnement confirmée sur la feuille de l'App Store (code
  // d'offre) : au retour dans l'app, l'abonnement est relu (cf.
  // SubscriptionProvider, retour au premier plan) — dès qu'il est actif, même
  // écran de bienvenue qu'après un achat fait ici. Limité à ce cas : l'achat
  // classique gère déjà sa propre navigation (onSubscribe).
  const awaitingStoreOffer = useRef(false);
  useEffect(() => {
    if (awaitingStoreOffer.current && isActiveOrTrialing && !promotional) {
      awaitingStoreOffer.current = false;
      router.replace("/premium-welcome");
    }
  }, [isActiveOrTrialing, promotional]);

  const horse = (params.horseId ? horses.find((h) => h.id === params.horseId) : null) ?? selectedHorse;
  // « Ajoute un cheval à côté de … » seulement quand on ajoute un cheval :
  // un cheval verrouillé (bandeau, sélecteur) ne parle pas d'en ajouter un.
  const namesHorse = placement !== "horses" || params.feature === "add_horse_limit";
  const horseNames = horse?.name && namesHorse ? [horse.name] : [];
  // Prochain soin prévu pour ce cheval (jamais un concours), cité dans
  // « Ce que Premium change pour … » : sa vraie donnée, pas un exemple.
  const { appointments } = useAgenda();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = horse
    ? appointments
        .filter((a) => a.horseId === horse.id && a.type !== "concours" && a.date.getTime() >= today.getTime())
        .sort((a, b) => a.date.getTime() - b.date.getTime())[0]
    : undefined;
  const nextCare = upcoming ? { label: upcoming.type === "autre" ? upcoming.title : APPT_META[upcoming.type].label, date: upcoming.date } : null;

  async function onSubscribe(period: BillingPeriod) {
    await subscribe(
      period,
      (persisted) => {
        // Achat/essai confirmé : écran de bienvenue (activation + rappel de fin
        // d'essai) à la place du paywall, plutôt qu'un simple retour arrière.
        // Un abonné qui change de formule n'a pas à revoir la bienvenue.
        if (currentPeriod) router.back();
        else if (computeIsActiveOrTrialing(persisted)) router.replace("/premium-welcome");
        else router.back();
      },
      placement
    );
  }

  // Premium offert (ambassadeurs) : jamais d'offre d'achat, qui ferait payer
  // ce qui est déjà offert.
  if (promotional && isActiveOrTrialing) {
    return (
      <SafeAreaView className="flex-1 justify-center gap-5 bg-background px-5" edges={["top", "bottom"]}>
        <View className="gap-2">
          <Text className="text-title2 font-display tracking-tight text-text">{t("Tu as déjà Premium")}</Text>
          <Text className="text-body text-muted">
            {t("Ton accès Premium t'est offert par Horsetrack : toutes les fonctionnalités sont débloquées, sans aucun paiement.")}
          </Text>
        </View>
        <PrimaryButton label={t("Fermer")} onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <PaywallView
      placement={placement}
      feature={params.feature ?? null}
      horseNames={horseNames}
      heroPhotoUrl={horse?.photoUrl ?? null}
      onSubscribe={onSubscribe}
      onClose={() => router.back()}
      nextCare={nextCare}
      // Abonnement retrouvé : même bienvenue qu'après un achat, au lieu de
      // laisser le paywall affiché (un abonné en cours garde l'alerte).
      onRestore={() =>
        void restore(
          isActiveOrTrialing
            ? undefined
            : (persisted) => {
                if (computeIsActiveOrTrialing(persisted)) router.replace("/premium-welcome");
              }
        )
      }
      onRedeemPromoCode={redeemPromoCode}
      onStoreOfferOpened={() => {
        awaitingStoreOffer.current = true;
      }}
      // Le paywall laisse sa place à l'écran de l'offre (qui mène à la
      // bienvenue Premium si la remise est confirmée).
      // Jamais la promo pour un compte déjà en essai ou abonné (même si la
      // formule en cours n'est pas encore connue) : le code d'offre Apple ne
      // vise que les nouveaux et anciens abonnés.
      onPromoSelected={isActiveOrTrialing ? undefined : () => router.replace({ pathname: "/promo-offer", params: { from: "paywall_banner" } })}
      submitting={submitting}
      restoring={restoring}
      currentPeriod={currentPeriod}
    />
  );
}
