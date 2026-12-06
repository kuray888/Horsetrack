import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Share, TouchableOpacity, View, Pressable, useWindowDimensions } from "react-native";
import { Text } from "@/components/AppText";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Image } from "@/components/AppImage";
import { BrandMark } from "@/components/BrandMark";
import { FadeInView } from "@/components/FadeInView";
import { openPaywall, useTrialConfirmed } from "@/subscription/paywall";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda, ACTIVITY_META } from "@/agenda/store";
import { EXPENSE_META, formatAmount } from "@/agenda/meta";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSubscription } from "@/subscription/store";
import { monthName } from "@/lib/progress";
import { DOWNLOAD_URL } from "@/lib/links";
import { fetchReferral } from "@/lib/referral";
import { recordPositiveMoment } from "@/lib/reviewPrompt";
import { markWrappedOpened } from "@/lib/notifications";
import { shareLabel } from "@/rides/shareCardLogic";
import { track } from "@/lib/analytics";
import { hapticSelection, hapticTap } from "@/lib/haptics";
import { runNativeInteraction } from "@/lib/nativeInteraction";
import { computeYearReview, featuredReviewYear, hasYearReview, type YearReview } from "@/review/yearReview";
import { photoOfTheYear, stepSlide, wrappedSlides, yearBudget, type WrappedSlide } from "@/review/wrapped";
import { devWrappedInput } from "@/review/wrappedDev";
import { t } from "@/i18n";

/**
 * « Ton année avec {cheval} » en story plein écran (Wrapped, 1.3.2,
 * cf. review/wrapped.ts). Un toucher à droite avance, à gauche recule ;
 * VoiceOver : balayer vers le haut ou le bas (rôle « réglable »). Pas de
 * défilement automatique : chacun lit à son rythme, « Réduire les
 * animations » compris. Chaque écran se partage en image 1080 × 1920.
 *
 * Couleurs fixes de la marque, pas du thème : l'image partagée est la même
 * pour tout le monde (comme RideShareCard).
 */

const MARINE = "#274c77";
const INK = "#1c2430";
const PAPER = "#f5f3ef";
const SKY = "#a3cef1";
const WHITE = "#ffffff";
const DISPLAY = "Fraunces_600SemiBold";

const BACKGROUNDS = {
  cover: require("../assets/wrapped/cover.jpg"),
  numbers: require("../assets/wrapped/numbers.jpg"),
  photo: require("../assets/wrapped/photo.jpg"),
  end: require("../assets/wrapped/end.jpg"),
};

export default function WrappedScreen() {
  const { id, year: yearParam } = useLocalSearchParams<{ id: string; year?: string }>();
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal, expenses } = useAgenda();
  const rights = useHorseRights();
  const { isActiveOrTrialing } = useSubscription();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const now = useMemo(() => new Date(), []);
  const year = Number(yearParam) || featuredReviewYear(now) || now.getFullYear();
  // Sans cheval précisé (lien de l'événement in-app horsetrack://wrapped) :
  // le premier cheval à soi, sinon le premier de la liste.
  const horse = id ? horses.find((h) => h.id === id) : (horses.find((h) => !h.sharedRole) ?? horses[0]);

  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoReady, setPhotoReady] = useState(false);

  const data = useMemo(() => {
    const dev = devWrappedInput(year);
    if (dev) return dev;
    if (!horse) return null;
    const input = { horseId: horse.id, sessions, appointments, journal };
    const review = computeYearReview(input, year, now);
    const previous = computeYearReview(input, year - 1, now);
    return {
      name: horse.name,
      review,
      slides: wrappedSlides({
        review,
        previous,
        photo: photoOfTheYear(horse.id, journal, year, horse.photoUrl, now),
        budget: rights.expenses(horse.id) ? yearBudget(horse.id, expenses, year, now) : null,
      }),
    };
  }, [horse, sessions, appointments, journal, expenses, rights, year, now]);

  // Une photo qui ne se charge pas (lien expiré, hors ligne) : l'écran disparaît.
  const slides = useMemo(
    () => (data ? data.slides.filter((s) => !(s.id === "photo" && photoFailed)) : []),
    [data, photoFailed]
  );
  const [index, setIndex] = useState(0);
  const slide = slides[Math.min(index, slides.length - 1)];
  const slideRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);

  // Code de parrainage au pied de chaque image partagée (comme la carte de
  // séance) : chaque story devient une invitation. Sans réseau : pas de code.
  // Démo (développement seulement) : un code fictif pour voir le rendu.
  const [code, setCode] = useState<string | null>(() => (devWrappedInput(year) ? "DEMO24" : null));
  useEffect(() => {
    if (devWrappedInput(year)) return;
    let cancelled = false;
    fetchReferral()
      .then((info) => {
        if (!cancelled && info?.code) setCode(info.code);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [year]);

  // Une fois, dès que les données sont là (ouverture à froid depuis une
  // notification ou l'événement in-app : les chevaux peuvent arriver après).
  const openedRef = useRef(false);
  const completedRef = useRef(false);
  useEffect(() => {
    if (!data || openedRef.current) return;
    openedRef.current = true;
    track("wrapped_opened", { year, slides: data.slides.length });
    // Ouvert : la notification « Ton année est prête » n'a plus lieu d'être.
    if (!devWrappedInput(year)) void markWrappedOpened(year);
  }, [data, year]);
  useEffect(() => {
    if (slide?.id !== "end" || completedRef.current) return;
    completedRef.current = true;
    track("wrapped_completed", { year, slides: slides.length });
    // Fin de la story : un moment positif (une seule fois par ouverture).
    recordPositiveMoment("wrapped_completed");
  }, [slide?.id, year, slides.length]);

  // Story 9:16 la plus grande possible dans l'espace réellement disponible
  // entre la barre du haut et le bouton du bas (mesuré, pas estimé).
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const availW = area?.w ?? screenW;
  const availH = area?.h ?? screenH - 160 - insets.top - insets.bottom;
  const slideW = Math.min(availW, (availH * 9) / 16);
  const slideH = (slideW * 16) / 9;
  const u = slideW / 390;

  if (!data || !slide || (!hasYearReview(data.review) && !devWrappedInput(year))) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: MARINE, padding: 24, gap: 16 }}>
        <CloseButton />
        <Text style={{ color: WHITE, fontSize: 17, lineHeight: 24 }}>
          {horse
            ? t("Pas encore assez de séances, concours ou souvenirs en {year} pour un bilan. Coche tes séances au fil de l'année : il se remplira tout seul.", { year })
            : t("Ce cheval est introuvable.")}
        </Text>
      </SafeAreaView>
    );
  }

  const locked = "premium" in slide && !isActiveOrTrialing;
  const go = (delta: 1 | -1) => {
    const next = stepSlide(index, delta, slides.length);
    if (next !== index) {
      hapticSelection();
      setIndex(next);
    }
  };

  async function share() {
    if (sharing || locked) return;
    if (slide.id === "photo" && !photoReady) return;
    setSharing(true);
    hapticTap();
    track("wrapped_shared", { year, slide: slide.id, with_code: !!code });
    try {
      const uri = await captureRef(slideRef, { format: "jpg", quality: 0.92, result: "tmpfile", width: 1080, height: 1920 });
      if (await Sharing.isAvailableAsync()) {
        await runNativeInteraction(() => Sharing.shareAsync(uri, { mimeType: "image/jpeg", UTI: "public.jpeg" }));
        // Moment positif : compte pour la demande d'avis (plafonnée, cf.
        // reviewPromptLogic.ts) et pour la carte de parrainage.
        recordPositiveMoment("recap_shared");
      } else {
        await Share.share({ message: shareText(data!.name, year, code) });
      }
    } catch {
      await Share.share({ message: shareText(data!.name, year, code) }).catch(() => {});
    } finally {
      setSharing(false);
    }
  }

  return (
    // Marges de la zone sûre posées à la main : en plein écran modal, la
    // SafeAreaView laissait la barre de progression sous l'heure.
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {/* Progression + fermer */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, height: 52 }}>
        <View style={{ flex: 1, flexDirection: "row", gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {slides.map((s, i) => (
            <View key={s.id} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= index ? WHITE : "rgba(255,255,255,0.3)" }} />
          ))}
        </View>
        <CloseButton />
      </View>

      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={slideLabel(slide, data.name, year)}
          accessibilityValue={{ text: t("Écran {n} sur {total}", { n: index + 1, total: slides.length }) }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => go(e.nativeEvent.actionName === "increment" ? 1 : -1)}
          style={{ width: slideW, height: slideH, borderRadius: 20 * u, overflow: "hidden" }}
        >
          <View ref={slideRef} collapsable={false} style={{ width: slideW, height: slideH, backgroundColor: MARINE }}>
            <Image
              key={`bg-${backgroundFor(slide)}`}
              source={BACKGROUNDS[backgroundFor(slide)]}
              style={{ position: "absolute", width: slideW, height: slideH }}
              contentFit="cover"
              transition={0}
            />
            <SlideBody
              key={`body-${slide.id}`}
              slide={slide}
              name={data.name}
              year={year}
              u={u}
              locked={locked}
              horseId={horse?.id}
              onPhotoReady={() => setPhotoReady(true)}
              onPhotoError={() => setPhotoFailed(true)}
            />
            <Footer u={u} code={code} />
          </View>
          {/* Zones de toucher : gauche recule, droite avance. Sous le contenu
              verrouillé (son bouton reste touchable). */}
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, flexDirection: "row" }}>
            <Pressable style={{ flex: 1 }} onPress={() => go(-1)} accessible={false} />
            <Pressable style={{ flex: 2 }} onPress={() => go(1)} accessible={false} />
          </View>
          {locked ? (
            <PremiumCard
              u={u}
              top={slideH * 0.52}
              message={
                slide.id === "budget"
                  ? t("Revois tout ce que {name} t'a coûté cette année, poste par poste", { name: data.name })
                  : t("Compare cette année avec la précédente")
              }
              onPress={() => openPaywall(slide.id === "budget" ? "budget" : "history", { feature: `wrapped_${slide.id}`, horseId: horse?.id })}
            />
          ) : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ disabled: sharing || locked }}
          disabled={sharing || locked}
          onPress={() => void share()}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            borderRadius: 20,
            paddingVertical: 16,
            backgroundColor: WHITE,
            opacity: locked ? 0.4 : 1,
          }}
        >
          <MaterialCommunityIcons name="share-variant" size={20} color={MARINE} />
          <Text style={{ color: MARINE, fontSize: 17, fontWeight: "700" }}>{sharing ? t("Préparation…") : t("Partager cet écran")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** Écran Premium d'un compte gratuit : carte blanche lisible sur le fond
 * marine (le flou de <Locked> y rendait le message illisible). Rien n'est
 * montré du chiffre, et l'écran ne se partage pas. */
function PremiumCard({ u, top, message, onPress }: { u: number; top: number; message: string; onPress: () => void }) {
  const trialConfirmed = useTrialConfirmed();
  return (
    <View
      style={{ position: "absolute", left: 40 * u, right: 40 * u, top, backgroundColor: WHITE, borderRadius: 20 * u, padding: 20 * u, gap: 12 * u, alignItems: "center" }}
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("Réservé à Premium")}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: PAPER }}
      >
        <MaterialCommunityIcons name="lock-outline" size={20} color={MARINE} />
      </View>
      <Text style={{ color: INK, fontSize: 17, lineHeight: 22, fontWeight: "600", textAlign: "center" }}>{message}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onPress}
        style={{ backgroundColor: MARINE, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 20 }}
      >
        <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700" }}>{trialConfirmed ? t("Essayer gratuitement") : t("Découvrir Premium")}</Text>
      </TouchableOpacity>
    </View>
  );
}

function CloseButton() {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={t("Fermer")}
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/today"))}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)" }}
    >
      <MaterialCommunityIcons name="close" size={20} color={WHITE} />
    </TouchableOpacity>
  );
}

function backgroundFor(slide: WrappedSlide): keyof typeof BACKGROUNDS {
  if (slide.id === "cover") return "cover";
  if (slide.id === "end") return "end";
  if (slide.id === "photo") return "photo";
  return "numbers";
}

function shareText(name: string, year: number, code: string | null): string {
  return [
    t("Mon année {year} avec {name}", { year, name }),
    shareLabel(code),
    DOWNLOAD_URL ? t("Suivi avec Horsetrack : {downloadUrl}", { downloadUrl: DOWNLOAD_URL }) : t("Suivi avec Horsetrack"),
  ]
    .filter((l): l is string => !!l)
    .join("\n");
}

function activityLabel(activity: YearReview["favoriteActivity"]): string | null {
  return activity ? ACTIVITY_META[activity].label : null;
}

/** Ce que VoiceOver lit pour chaque écran (les chiffres, en phrase). */
function slideLabel(slide: WrappedSlide, name: string, year: number): string {
  switch (slide.id) {
    case "cover":
      return t("Ton année {year} avec {name}", { year, name });
    case "rides":
      return t("{sessions} séances et {hours} heures en selle", { sessions: slide.sessions, hours: slide.hours });
    case "distance":
      return t("{km} kilomètres parcourus", { km: slide.km });
    case "month":
      return [
        slide.month !== null ? t("Ton mois le plus actif : {month}", { month: monthName(slide.month) }) : null,
        activityLabel(slide.activity) ? t("Discipline de cœur : {label}", { label: activityLabel(slide.activity)! }) : null,
      ]
        .filter(Boolean)
        .join(". ");
    case "streak":
      return t("Ta plus longue série : {weeks} semaines d'affilée", { weeks: slide.weeks });
    case "photo":
      return t("La photo de l'année de {name}", { name });
    case "care":
      return t("{name} a été bien entouré : {care} rendez-vous de soins, {shows} concours", { name, care: slide.care, shows: slide.shows });
    case "budget":
      return t("Le budget de l'année : {total}", { total: formatAmount(slide.total, "EUR") });
    case "compare":
      return t("{n} séances de plus qu'en {year}", { n: slide.moreSessions, year: slide.previousYear });
    case "end":
      return t("Merci pour cette année. À l'année prochaine, {name}", { name });
  }
}

function SlideBody({
  slide,
  name,
  year,
  u,
  locked,
  onPhotoReady,
  onPhotoError,
}: {
  slide: WrappedSlide;
  name: string;
  year: number;
  u: number;
  locked: boolean;
  horseId?: string;
  onPhotoReady: () => void;
  onPhotoError: () => void;
}) {
  const kicker = (text: string, color = SKY) => (
    <Text style={{ color, fontSize: 15 * u, fontWeight: "700", letterSpacing: 1.5 * u, textTransform: "uppercase" }}>{text}</Text>
  );
  const big = (text: string, color = WHITE, size = 96, lines = 1) => (
    <Text style={{ color, fontSize: size * u, lineHeight: size * 1.1 * u, fontFamily: DISPLAY }} numberOfLines={lines} adjustsFontSizeToFit>
      {text}
    </Text>
  );
  const line = (text: string, color = WHITE, size = 22) => (
    <Text style={{ color, fontSize: size * u, lineHeight: size * 1.3 * u, fontWeight: "600" }}>{text}</Text>
  );
  // Le texte reste dans l'aplat marine du fond (bords clairs à gauche et à droite).
  const inset = (slide.id === "end" ? 32 : slide.id === "cover" ? 72 : 64) * u;
  const block = (children: ReactNode, top = 0.3) => (
    <View pointerEvents="none" style={{ position: "absolute", left: inset, right: inset, top: `${top * 100}%`, gap: 8 * u }}>
      <FadeInView>{<View style={{ gap: 8 * u }}>{children}</View>}</FadeInView>
    </View>
  );

  switch (slide.id) {
    case "cover":
      return block(
        <>
          {kicker(t("Ton année {year}", { year }), WHITE)}
          {line(t("avec"), WHITE, 24)}
          {big(name, WHITE, 64)}
        </>,
        0.34
      );
    case "rides":
      return block(
        <>
          {kicker(t("En selle"))}
          {big(String(slide.sessions))}
          {line(slide.sessions > 1 ? t("séances ensemble") : t("séance ensemble"))}
          {slide.hours > 0 ? (
            <View style={{ marginTop: 24 * u, gap: 4 * u }}>
              {big(String(slide.hours), WHITE, 64)}
              {line(slide.hours > 1 ? t("heures en selle") : t("heure en selle"))}
            </View>
          ) : null}
        </>,
        0.22
      );
    case "distance":
      return block(
        <>
          {kicker(t("Sur la route"))}
          {big(String(slide.km))}
          {line(t("kilomètres parcourus"))}
        </>
      );
    case "month": {
      const activity = activityLabel(slide.activity);
      return block(
        <>
          {slide.month !== null ? (
            <>
              {kicker(t("Ton mois le plus actif"))}
              {big(monthName(slide.month), WHITE, 64)}
            </>
          ) : null}
          {activity ? (
            <View style={{ marginTop: 24 * u, gap: 4 * u }}>
              {kicker(t("Discipline de cœur"))}
              {line(activity, WHITE, 32)}
            </View>
          ) : null}
        </>
      );
    }
    case "streak":
      return block(
        <>
          {kicker(t("Ta plus longue série"))}
          {big(String(slide.weeks))}
          {line(t("semaines d'affilée"))}
        </>
      );
    case "photo":
      return (
        <View pointerEvents="none" style={{ position: "absolute", left: 40 * u, right: 40 * u, top: "16%", alignItems: "center", gap: 16 * u }}>
          {kicker(t("La photo de l'année"), MARINE)}
          <View style={{ backgroundColor: WHITE, padding: 12 * u, paddingBottom: 40 * u, borderRadius: 20 * u, transform: [{ rotate: "-3deg" }] }}>
            <Image
              source={{ uri: slide.uri }}
              style={{ width: 260 * u, height: 320 * u, borderRadius: 12 * u, backgroundColor: PAPER }}
              contentFit="cover"
              transition={0}
              onLoad={onPhotoReady}
              onError={onPhotoError}
              accessibilityIgnoresInvertColors
            />
            <Text style={{ position: "absolute", bottom: 10 * u, left: 0, right: 0, textAlign: "center", color: INK, fontSize: 17 * u, fontFamily: DISPLAY }}>
              {name}
            </Text>
          </View>
        </View>
      );
    case "care":
      return block(
        <>
          {kicker(t("Bien entouré"))}
          {slide.care > 0 ? (
            <>
              {big(String(slide.care))}
              {line(t("rendez-vous de soins"))}
            </>
          ) : null}
          {slide.shows > 0 ? (
            <View style={{ marginTop: 24 * u, gap: 4 * u }}>
              {big(String(slide.shows), WHITE, 64)}
              {line(slide.shows > 1 ? t("concours disputés") : t("concours disputé"))}
              {slide.results.length ? line(slide.results.join(" · "), SKY, 20) : null}
            </View>
          ) : null}
        </>,
        0.22
      );
    case "budget":
      return locked
        ? block(<>{kicker(t("Le budget de l'année"))}</>, 0.2)
        : block(
            <>
              {kicker(t("Le budget de l'année"))}
              {big(formatAmount(slide.total, "EUR"), WHITE, 64)}
              <View style={{ marginTop: 16 * u, gap: 8 * u }}>
                {slide.top.map((x) => (
                  <View key={x.category} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    {line(EXPENSE_META[x.category].label)}
                    {line(formatAmount(x.amount, "EUR"), SKY)}
                  </View>
                ))}
              </View>
            </>,
            0.24
          );
    case "compare":
      return locked
        ? block(<>{kicker(t("Par rapport à {year}", { year: slide.previousYear }))}</>, 0.2)
        : block(
            <>
              {kicker(t("Par rapport à {year}", { year: slide.previousYear }))}
              {big(`+${slide.moreSessions}`)}
              {line(slide.moreSessions > 1 ? t("séances de plus") : t("séance de plus"))}
              {slide.moreHours > 0 ? line(t("et {n} h de plus en selle", { n: slide.moreHours }), SKY) : null}
            </>
          );
    case "end":
      return block(
        <>
          {kicker(t("Merci pour cette année"))}
          {big(t("À l'année prochaine, {name}", { name }), WHITE, 44, 3)}
        </>,
        0.16
      );
  }
}

/** Signature de l'image partagée : pastille blanche centrée, lisible sur
 * tous les fonds (aplats clairs comme foncés). */
function Footer({ u, code }: { u: number; code: string | null }) {
  const label = shareLabel(code);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 20 * u, alignItems: "center" }}>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 8 * u, backgroundColor: WHITE, borderRadius: 999, paddingVertical: 6 * u, paddingHorizontal: 12 * u }}
      >
        <BrandMark size={16 * u} style={{ tintColor: INK }} />
        <Text style={{ color: INK, fontSize: 13 * u, fontWeight: "700" }}>{label ? `horsetrack.fr · ${label}` : "horsetrack.fr"}</Text>
      </View>
    </View>
  );
}
