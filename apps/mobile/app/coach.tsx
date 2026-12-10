import { useEffect, useMemo, useState } from "react";
import { PRO_ENABLED } from "@/lib/features";
import { Linking, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { PrimaryButton } from "@/components/onboarding";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { suggestedQuestions } from "@/coach/suggestedQuestions";
import { questionIntent, type QuestionIntent } from "@/coach/questionIntent";
import { useHorseRights } from "@/horses/useHorseRights";
import { TypedText } from "@/components/TypedText";
import { useSubscription } from "@/subscription/store";
import { openPaywall } from "@/subscription/paywall";
import { useContacts } from "@/extras/store";
import { sourceLabels } from "@/coach/sources";
import { telUrl } from "@/extras/model";
import { track } from "@/lib/analytics";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { buildMonthFacts, buildRecordsFacts, isoDate } from "@/coach/facts";
import { coachGate } from "@/coach/coachGate";
import { askCoach, fetchCoachStatus, requestMonthSummary, type CoachStatus, type SummaryStatus } from "@/coach/coachApi";
import { useCoachContext } from "@/coach/useCoachContext";
import { useCoachConsent } from "@/coach/useCoachConsent";
import { CoachConsentCard } from "@/coach/components/CoachConsentCard";
import { monthName } from "@/lib/progress";
import { LANG, LOCALE, t } from "@/i18n";
import { ModalHeader } from "@/components/ModalHeader";
import { ListSkeleton, Skeleton } from "@/components/Skeleton";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";


type Exchange = { question: string; answer: string; found: boolean; medical: boolean; sources: string[]; intent?: QuestionIntent | null };

/** Fermer : retour, ou Accueil si l'écran a été ouvert directement. */
function close() {
  if (router.canGoBack()) router.back();
  else router.dismissTo("/(tabs)/today");
}

/**
 * Ton coach (Premium) : questions sur le carnet du cheval actif — réponses
 * tirées seulement de ses données, « pas dans le carnet » sinon, et renvoi
 * vers le vétérinaire au moindre symptôme — et résumé du mois écoulé.
 */
export default function CoachScreen() {
  const colors = useThemeColors();
  const { selectedHorse } = useHorses();
  const [freshAnswer, setFreshAnswer] = useState<string | null>(null);
  const { isActiveOrTrialing, isPro } = useSubscription();
  const contacts = useContacts();
  const { granted, revoke } = useCoachConsent();
  const ctx = useCoachContext(selectedHorse ?? null);
  const [status, setStatus] = useState<CoachStatus | null>(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  /** Question envoyée dont la réponse est attendue : affichée tout de suite,
   * avec la forme de la réponse à venir, plutôt qu'une simple roue. */
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [summary, setSummary] = useState<{ status: SummaryStatus; text: string | null } | null>(null);

  const vet = contacts.find((c) => c.role === "veto" && telUrl(c.phone));

  // Mois écoulé : celui que le résumé couvre.
  const last = useMemo(() => {
    const now = new Date();
    return now.getMonth() === 0 ? { year: now.getFullYear() - 1, month: 11 } : { year: now.getFullYear(), month: now.getMonth() - 1 };
  }, []);
  const monthKey = `${last.year}-${String(last.month + 1).padStart(2, "0")}`;

  // Lu aussi pour un compte gratuit : il dit combien de questions offertes
  // il lui reste (/status n'envoie aucune donnée du cheval).
  const [statusFailed, setStatusFailed] = useState(false);
  function loadStatus() {
    setStatusFailed(false);
    fetchCoachStatus()
      .then((s) => {
        setStatus(s);
        setStatusFailed(s === null);
      })
      // Jamais de chargement sans fin : l'état d'échec propose de réessayer.
      .catch(() => setStatusFailed(true));
  }
  useEffect(() => {
    fetchCoachStatus()
      .then((s) => {
        setStatus(s);
        setStatusFailed(s === null);
      })
      // Jamais de chargement sans fin : l'état d'échec propose de réessayer.
      .catch(() => setStatusFailed(true));
  }, [isActiveOrTrialing]);
  // Une fois les questions offertes épuisées pendant la visite, on reste sur
  // l'écran de questions : les réponses reçues ne doivent pas disparaître.
  const rawGate = coachGate(isActiveOrTrialing, status, statusFailed);
  const gate = rawGate === "locked" && !isActiveOrTrialing && history.length > 0 ? "free" : rawGate;
  const freeExhausted = gate === "free" && status?.freeQuestionsLeft === 0;

  useEffect(() => {
    if (!isActiveOrTrialing || granted !== true || !ctx || !selectedHorse) return;
    let cancelled = false;
    requestMonthSummary(selectedHorse.id, monthKey, LANG, buildMonthFacts(ctx, last.year, last.month)).then((r) => {
      if (cancelled) return;
      setSummary({ status: r.status, text: r.summary });
      if (r.status === "DONE") track("coach_summary_viewed", { month: monthKey });
    });
    return () => {
      cancelled = true;
    };
    // Une demande par ouverture de l'écran et par cheval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActiveOrTrialing, granted, selectedHorse?.id, monthKey]);

  async function send(text: string) {
    const q = text.trim();
    if (!ctx || q.length < 2 || asking) return;
    hapticTap();
    setAsking(true);
    setPending(q);
    setNotice(null);
    // Les deux derniers échanges (hors renvoi au vétérinaire), du plus ancien
    // au plus récent : une question de suite garde son contexte.
    const previous = history
      .filter((h) => !h.medical && h.found)
      .slice(0, 2)
      .reverse()
      .map((h) => ({ question: h.question, answer: h.answer.slice(0, 700) }));
    const r = await askCoach(LANG, q, buildRecordsFacts(ctx), previous);
    setAsking(false);
    setPending(null);
    track("coach_question_asked", { status: r.status, medical: r.status === "ok" && r.medical, free: gate === "free" });
    if (r.status === "ok") {
      hapticSuccess();
      animateNextLayout();
      setFreshAnswer(r.answer);
      setHistory((h) => [{ question: q, answer: r.answer, found: r.found, medical: r.medical, sources: sourceLabels(r.sources), intent: questionIntent(q, new Date()) }, ...h]);
      setQuestion("");
      if (r.questionsLeft !== undefined) {
        const left = r.questionsLeft;
        // Compte gratuit : le compteur des questions offertes baisse.
        setStatus((s) => (s ? (gate === "free" ? { ...s, freeQuestionsLeft: left } : { ...s, questionsLeft: left }) : s));
      }
    } else if (r.status === "quota") {
      setNotice(
        isPro || !PRO_ENABLED
          ? t("Tu as posé tes {n} questions du mois. Le compteur repart le 1er.", { n: status?.questionsLimit ?? 100 })
          : t("Tu as posé tes {n} questions du mois. Le compteur repart le 1er, ou passe à Écurie Pro pour 100 questions par mois.", { n: status?.questionsLimit ?? 30 })
      );
    } else if (r.status === "consent") {
      setNotice(t("Autorise d'abord le coach IA à lire le carnet de ton cheval."));
    } else if (r.status === "premium") {
      openPaywall("coach", { feature: "coach_question" });
    } else if (r.status === "unavailable") {
      setNotice(t("Le coach fait une pause pour le moment. Réessaie plus tard."));
    } else if (r.status === "error") {
      setNotice(t("Une erreur est survenue. Réessaie."));
    } else {
      setNotice(t("Pas de connexion. Réessaie dans un instant."));
    }
  }

  return (
    <Screen>
      <FadeInView>
        <ModalHeader
          title={t("Gin, ton coach IA")}
          titleAccent="Gin"
          subtitle={
            selectedHorse
            ? t("Coach IA : il répond d'après le carnet de {name} (séances, soins, dépenses, poids).", { name: selectedHorse.name })
            : t("Ajoute d'abord un cheval.")
          }
          onClose={close}
        />
      </FadeInView>

      {/* Pendant la vérification (droits, consentement) : la forme de la
          conversation, jamais un écran vide. */}
      {gate === "loading" ? (
        <ListSkeleton rows={2} />
      ) : gate === "offline" ? (
        <FadeInView delay={40}>
          <View className={`${CARD} items-center gap-3`}>
            <Text className="text-center text-body text-text">{t("Vérifie ta connexion et réessaie.")}</Text>
            <TouchableOpacity
              onPress={() => {
                hapticTap();
                loadStatus();
              }}
              accessibilityRole="button"
              className="min-h-[44px] items-center justify-center rounded-full border border-primary px-5"
            >
              <Text className="text-subhead font-bold text-primary">{t("Réessayer")}</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      ) : gate === "locked" ? (
        <FadeInView delay={40}>
          <View className={`${CARD} gap-3`}>
            <Text className="text-body text-text">
              {status?.freeQuestionsLeft === 0
                ? t("Tu as utilisé ta question de la semaine : la prochaine revient lundi. Avec Premium, pose-en jusqu'à 30 par mois et reçois chaque mois un résumé de votre travail.")
                : t("Pose une question sur ton cheval, et reçois chaque mois un résumé de votre travail. Réservé à Premium.")}
            </Text>
            <PrimaryButton label={t("Découvrir Premium")} onPress={() => openPaywall("coach", { feature: "coach_screen" })} />
          </View>
        </FadeInView>
      ) : granted === null ? (
        <ListSkeleton rows={2} />
      ) : granted === false ? (
        <FadeInView delay={40}>
          <CoachConsentCard onDecline={close} />
        </FadeInView>
      ) : (
        <>
          {status && !status.available ? (
            <FadeInView delay={30}>
              <View className="flex-row items-center gap-3 rounded-card bg-warning/15 p-4">
                <MaterialCommunityIcons name="pause-circle-outline" size={20} color={colors.warning} />
                <Text className="flex-1 text-footnote text-text">{t("Le coach fait une pause pour le moment. Réessaie plus tard.")}</Text>
              </View>
            </FadeInView>
          ) : null}

          <FadeInView delay={40}>
            <View className={`${CARD} gap-3`}>
              <TextInput
                className={INPUT}
                value={question}
                onChangeText={setQuestion}
                placeholder={t("Pose une question sur ton cheval")}
                placeholderTextColor={colors.textMuted}
                maxLength={300}
                multiline
                returnKeyType="send"
                blurOnSubmit
                onSubmitEditing={() => void send(question)}
                accessibilityLabel={t("Ta question")}
              />
              <View className="flex-row flex-wrap gap-2">
                {suggestedQuestions(new Date(), selectedHorse?.discipline).map((ex) => (
                  <TouchableOpacity
                    key={ex}
                    accessibilityRole="button"
                    onPress={() => void send(ex)}
                    disabled={asking}
                    className="rounded-full bg-highlight px-3 py-2"
                  >
                    <Text className="text-caption font-semibold text-primary">{ex}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-caption text-muted">
                  {gate === "free" && status?.freeQuestionsLeft != null
                    ? status.freeQuestionsLeft === 1
                      ? t("1 question offerte restante")
                      : t("{n} questions offertes restantes", { n: status.freeQuestionsLeft })
                    : status
                      ? t("{n} questions restantes ce mois-ci", { n: status.questionsLeft })
                      : " "}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => void send(question)}
                  disabled={asking || question.trim().length < 2}
                  className={`flex-row items-center gap-2 rounded-full px-4 py-2 ${question.trim().length < 2 ? "bg-border" : "bg-primary"}`}
                >
                  <Text className={`text-footnote font-bold ${question.trim().length < 2 ? "text-muted" : "text-on-primary"}`}>{t("Demander")}</Text>
                </TouchableOpacity>
              </View>
              {notice ? <Text className="text-footnote text-muted">{notice}</Text> : null}
              {freeExhausted ? (
                <View className="gap-3">
                  <Text className="text-footnote text-text">
                    {t("Tu as utilisé ta question de la semaine : la prochaine revient lundi. Avec Premium, pose-en jusqu'à 30 par mois.")}
                  </Text>
                  <PrimaryButton label={t("Découvrir Premium")} onPress={() => openPaywall("coach", { feature: "coach_free_used" })} />
                </View>
              ) : null}
              <Text className="text-caption leading-4 text-muted">
                {t("Le coach est une IA et peut se tromper. Il ne remplace pas ton vétérinaire et ne donne aucun avis médical.")}
              </Text>
            </View>
          </FadeInView>

          {pending ? (
            <FadeInView>
              <View className={`${CARD} gap-2`} accessibilityLiveRegion="polite" accessibilityLabel={t("Le coach prépare sa réponse…")}>
                <Text className="text-footnote font-semibold text-muted">{pending}</Text>
                <Skeleton width="100%" />
                <Skeleton width="92%" />
                <Skeleton width="60%" />
              </View>
            </FadeInView>
          ) : null}

          {history.map((h, i) => (
            <FadeInView key={`${h.question}-${history.length - i}`}>
              <View className={`${CARD} gap-2 ${h.medical ? "border border-danger/40" : ""}`}>
                <Text className="text-footnote font-semibold text-muted">{h.question}</Text>
                {/* La réponse qui vient d'arriver s'écrit sous les yeux ; les autres d'un coup. */}
                <TypedText text={h.answer} animate={i === 0 && freshAnswer === h.answer} />
                {h.sources?.length ? (
                  <Text className="text-footnote italic text-muted">{t("Sources : {list}", { list: h.sources.join(" · ") })}</Text>
                ) : null}
                {!h.medical && h.intent ? <IntentAction intent={h.intent} /> : null}
                {h.medical && vet ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => void Linking.openURL(telUrl(vet.phone)!)}
                    className="flex-row items-center gap-2 self-start rounded-full border border-danger bg-danger/15 px-4 py-2"
                  >
                    <MaterialCommunityIcons name="phone" size={16} color={colors.danger} />
                    <Text className="text-footnote font-bold text-danger">{t("Appeler {name}", { name: vet.name })}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </FadeInView>
          ))}

          <FadeInView delay={80}>
            <View className={`${CARD} gap-2`}>
              <Text className="text-footnote font-bold uppercase tracking-wide text-primary">
                {t("Ton mois de {month}", { month: monthName(last.month) })}
              </Text>
              {gate === "free" ? (
                <View className="gap-3">
                  <Text className="text-footnote text-muted">{t("Le résumé de ton mois est réservé à Premium.")}</Text>
                  <PrimaryButton label={t("Découvrir Premium")} onPress={() => openPaywall("coach", { feature: "coach_summary" })} />
                </View>
              ) : summary === null ? (
                <View className="gap-2">
                  <Skeleton width="100%" />
                  <Skeleton width="85%" />
                </View>
              ) : summary.status === "DONE" && summary.text ? (
                <Text className="text-subhead leading-5 text-text">{summary.text}</Text>
              ) : summary.status === "PENDING" || summary.status === "SUBMITTED" ? (
                <Text className="text-footnote text-muted">{t("Ton résumé est en préparation. Il sera prêt d'ici quelques heures.")}</Text>
              ) : summary.status === "quota" ? (
                <Text className="text-footnote text-muted">
                  {status?.summaryHorsesPerMonth
                    ? t("Résumés de ce mois déjà demandés pour {n} chevaux.", { n: status.summaryHorsesPerMonth })
                    : t("Résumés de ce mois déjà demandés pour tes chevaux.")}
                </Text>
              ) : summary.status === "unavailable" ? (
                <Text className="text-footnote text-muted">{t("Le coach fait une pause pour le moment. Réessaie plus tard.")}</Text>
              ) : (
                <Text className="text-footnote text-muted">{t("Résumé indisponible pour le moment.")}</Text>
              )}
            </View>
          </FadeInView>
          <FadeInView delay={100}>
            <TouchableOpacity
              accessibilityRole="button"
              hitSlop={8}
              className="items-center p-2"
              onPress={() => {
                track("coach_consent_revoked");
                void revoke();
              }}
            >
              <Text className="text-footnote font-semibold text-muted">{t("Retirer mon accord pour le coach IA")}</Text>
            </TouchableOpacity>
          </FadeInView>
        </>
      )}
    </Screen>
  );
}

/**
 * Sous la réponse de Gin : le programme que la question appelle (concours,
 * arrêt), calculé par l'app (questionIntent, sans IA). Concours sans date
 * écrite : le prochain noté au carnet, sinon le formulaire pour le noter.
 */
function IntentAction({ intent }: { intent: QuestionIntent }) {
  const colors = useThemeColors();
  const { selectedHorse: horse } = useHorses();
  const ctx = useCoachContext(horse ?? null);
  const rights = useHorseRights();
  if (!horse) return null;
  let label: string;
  let go: () => void;
  if (intent.kind === "pause") {
    if (!rights.can(horse.id, "edit_details") || horse.sharedRole) return null;
    label = t("{name} s'arrête", { name: horse.name });
    go = () => router.push({ pathname: "/work-pause", params: { horse: horse.id } });
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const noted = ctx?.appointments
      .filter((a) => a.type === "concours" && a.date >= today)
      .sort((a, b) => a.date.getTime() - b.date.getTime())[0]?.date;
    const date = intent.date ?? noted ?? null;
    if (date) {
      label = t("Préparer le concours du {date}", { date: date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) });
      go = () => router.push({ pathname: "/program", params: { kind: "competition", date: isoDate(date), horse: horse.id } });
    } else {
      label = t("Préparer un concours");
      go = () => router.navigate({ pathname: "/(tabs)/planning", params: { openForm: "concours", ts: String(Date.now()) } });
    }
  }
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() => {
        hapticTap();
        track("coach_intent_opened", { kind: intent.kind, dated: intent.kind === "competition" && !!intent.date });
        go();
      }}
      className="mt-1 flex-row items-center gap-2 self-start rounded-full border border-primary bg-primary/10 px-4 py-2"
    >
      <MaterialCommunityIcons name={intent.kind === "pause" ? "sprout-outline" : "trophy-outline"} size={16} color={colors.primary} />
      <Text className="text-footnote font-bold text-primary">{label}</Text>
      <MaterialCommunityIcons name="chevron-right" size={16} color={colors.primary} />
    </TouchableOpacity>
  );
}
