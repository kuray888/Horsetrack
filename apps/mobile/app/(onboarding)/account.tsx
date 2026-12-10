import { clearTodos } from "@/todos/todosStore";
import { purgeAccountMediaFiles } from "@/lib/localMedia";
import { useEffect, useRef, useState } from "react";
import { clearExtras } from "@/extras/store";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as AppleAuthentication from "expo-apple-authentication";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { supabase } from "@/lib/supabase";
import { isEmailAlreadyRegisteredError, isEmailNotConfirmedError, MIN_PASSWORD_LENGTH, translateAuthError } from "@/lib/authErrors";
import { getLocalDataOwner, setLocalDataOwner } from "@/lib/deviceOwner";
import { signInWithApple, useAppleSignInAvailable } from "@/lib/appleAuth";
import { useKeyboardVisible } from "@/hooks/useKeyboardVisible";
import { pullPendingInvites } from "@/lib/sharing";
import { withTimeout } from "@/lib/withTimeout";
import { track } from "@/lib/analytics";
import { preloadPaywallOffer } from "@/subscription/paywall";
import { useSessions } from "@/sessions/store";
import { useHorses } from "@/horses/store";
import { useRiderProfile } from "@/rider/store";
import { clearSyncQueue } from "@/lib/syncQueue";
import { purgeDeviceOnlyData } from "@/lib/purgeDeviceOnlyData";
import { useAgenda } from "@/agenda/store";
import { useGoals } from "@/goals/store";
import { useWeight } from "@/horses/weightStore";
import { useSubscription } from "@/subscription/store";
import { useOnboarding } from "@/onboarding/store";
import { hasResumableDraft } from "@/onboarding/draftPersistence";
import { useTheme } from "@/theme/ThemeProvider";
import { t } from "@/i18n";
import { GOOGLE_AUTH_ENABLED, signInWithGoogle } from "@/lib/googleAuth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";
const RESEND_COOLDOWN_SECONDS = 30;

export default function OnboardingAccount() {
  useEffect(() => {
    track("onboarding_step_viewed", { step: "account" });
    // Relance du préchargement (cf. result.tsx) : sans effet si l'offre est
    // déjà en cache, utile si le store n'était pas prêt à l'écran d'avant.
    preloadPaywallOffer();
  }, []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Écran "Vérifie ton e-mail" affiché à la place du formulaire tant que la
  // confirmation par email (si activée côté projet Supabase) n'a pas encore
  // eu lieu — cf. audit du 2026-09-06 : l'ancien code affichait une Alert
  // fugitive puis naviguait quand même vers le paywall sans session valide,
  // ce qui poussait l'utilisateur dans l'onboarding/paywall sans qu'aucune
  // synchro cloud ne puisse jamais aboutir (aucune session tant que l'email
  // n'est pas confirmé). Si la confirmation n'est pas requise pour ce projet
  // (data.session déjà présent après signUp), cet écran n'est jamais montré.
  const [step, setStep] = useState<"form" | "confirmEmail">("form");
  // Vrai tant qu'on ignore s'il existe déjà une session (cf. l'effet plus bas).
  // Le Keychain survit à la désinstallation de l'app sur iOS : après une
  // réinstallation (TestFlight surtout), une session reste souvent en place
  // alors que l'onboarding n'est pas terminé. Sans ce garde, le formulaire
  // e-mail / mot de passe / confirmation s'affichait un instant avant d'être
  // remplacé par l'étape suivante.
  const [checkingSession, setCheckingSession] = useState(true);
  const [checkingConfirmation, setCheckingConfirmation] = useState(false);
  const [notConfirmedYet, setNotConfirmedYet] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Parcours « j'ai un cheval » : le compte arrive APRÈS le cheval (cf.
  // welcome.tsx) — on enchaîne alors directement sur le paywall. Lu via une
  // référence : continueAfterAuth part aussi d'un effet lancé au montage.
  const { flow, horses: draftHorses } = useOnboarding();
  const ownerDraft = flow === "owner" && hasResumableDraft({ horses: draftHorses });
  const draftName = draftHorses.find((h) => h.isPrimary)?.name.trim() || draftHorses.find((h) => h.name.trim())?.name.trim() || null;
  const passwordRef = useRef<TextInput>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const ownerDraftRef = useRef(ownerDraft);
  useEffect(() => {
    ownerDraftRef.current = ownerDraft;
  }, [ownerDraft]);
  const [resendResult, setResendResult] = useState<{ ok: boolean; message: string } | null>(null);
  const appleAvailable = useAppleSignInAvailable();
  const keyboardVisible = useKeyboardVisible();
  const { scheme } = useTheme();
  // Horses/rider sont écrasés par les réponses d'onboarding à l'étape
  // paywall (cf. (onboarding)/paywall.tsx)… mais seulement sur ce chemin-là :
  // un invité qui accepte un partage (cf. pending-invites.tsx) n'y passe
  // jamais et gardait l'écurie — photos comprises — du compte précédent sur
  // cet appareil, à côté du cheval partagé (cf. audit du 2026-09-30). Tout est
  // donc purgé ici, avant qu'un seul écran d'onboarding n'ait rien collecté.
  const { clearAll: clearHorses } = useHorses();
  const { clearAll: clearRiderProfile } = useRiderProfile();
  const { clearAll: clearSessions } = useSessions();
  const { clearAll: clearAgenda } = useAgenda();
  const { clearAll: clearGoals } = useGoals();
  const { clearAll: clearWeight } = useWeight();
  const { clearAll: clearSubscription } = useSubscription();

  // Si une session existe déjà (ex: Sign in with Apple utilisé depuis
  // l'écran login, ou reprise d'une création interrompue — cf. le même
  // contrôle dans createAccount), les champs email/mot de passe restent
  // vides et le bouton "Créer mon compte" resterait désactivé sans porte
  // de sortie : on poursuit directement dès que l'écran s'affiche.
  useEffect(() => {
    // Filet : si la poursuite automatique traîne (réseau lent pendant
    // pullPendingInvites), on finit par montrer le formulaire plutôt que de
    // laisser un écran de chargement sans issue.
    const safetyTimer = setTimeout(() => setCheckingSession(false), 5000);
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!data.session) {
          setCheckingSession(false);
          return;
        }
        // Seul des 5 endroits de ce fichier qui poursuit après authentification
        // sans passer par afterAccountObtained() d'abord — les 4 autres
        // réconcilient toujours local_data_owner en premier. Rien n'a permis de
        // construire un cas où ça cause un vrai bug aujourd'hui (cf. audit du
        // 2026-09-09), mais l'aligner sur les autres coûte une ligne et évite
        // qu'un futur changement le fasse.
        const userId = data.session.user.id;
        await afterAccountObtained(userId);
        // Le chargement reste affiché pendant la navigation : on ne le retire
        // qu'en cas d'échec, pour révéler le formulaire.
        await continueAfterAuth();
      })
      .catch(() => setCheckingSession(false));
    return () => clearTimeout(safetyTimer);
  }, []);

  /** Compte créé ou retrouvé : direction le parcours normal (profil cavalier
   * → cheval → paywall), SAUF si une invitation de partage attend déjà cet
   * email — dans ce cas, un coach/groom/demi-pension invité n'a aucune raison
   * de répondre à des questions de profil cavalier ni de créer un cheval
   * fictif avant de pouvoir accéder à ce pour quoi il s'est inscrit (cf.
   * (onboarding)/pending-invites.tsx et audit produit du 2026-09-08). */
  async function continueAfterAuth() {
    // Cheval déjà saisi : droit au paywall (page 1, « Le mois de … »). Les invitations éventuelles
    // s'ouvrent juste après (cf. (onboarding)/paywall.tsx, invites-modal).
    if (ownerDraftRef.current) {
      router.replace("/(onboarding)/plan");
      return;
    }
    const invites = await pullPendingInvites().catch(() => []);
    if (invites.length > 0) {
      router.replace("/(onboarding)/pending-invites");
    } else {
      router.replace("/(onboarding)/discipline");
    }
  }

  // Décompte du cooldown "Renvoyer l'e-mail" — un intervalle d'une seconde
  // tant qu'il reste du temps, jamais lancé sinon.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  async function afterAccountObtained(userId: string) {
    const owner = await getLocalDataOwner();
    // Pas de garde `owner &&` : un propriétaire ABSENT ne veut pas dire « rien
    // à nettoyer ». C'est précisément l'état que laisse une suppression de
    // compte (clearLocalDataOwner), et la garde faisait alors hériter le
    // nouveau compte des données de l'ancien, qu'il repoussait ensuite dans SON
    // cloud (cf. audit du 2026-09-23). Sur une installation neuve, ces purges
    // ne trouvent rien : elles ne coûtent qu'un fichier vide écrit.
    //
    // Purger ici n'efface pas la saisie en cours : dans le parcours « j'ai un
    // cheval », le compte arrive après le cheval, mais ce brouillon vit dans
    // le store d'onboarding (cf. onboarding/draftPersistence.ts), que ces
    // purges ne touchent pas — il n'est écrit dans l'écurie qu'au paywall.
    if (owner !== userId) {
      await Promise.all([
        clearHorses(),
        clearRiderProfile(),
        clearSessions(),
        clearAgenda(),
        clearGoals(),
        clearWeight(),
        clearExtras(),
        clearSubscription(),
        // Écritures en attente d'un autre compte : elles ne doivent pas partir
        // sous cette identité-ci (cf. lib/syncQueue.ts).
        clearSyncQueue(),
        purgeDeviceOnlyData(),
        // Tâches « À faire » : personnelles, jamais héritées d'un autre compte.
        clearTodos(),
      ]);
      // Fichiers du compte précédent (photos, coffre-fort) restés sur le disque.
      purgeAccountMediaFiles();
    }
    await setLocalDataOwner(userId);
  }

  async function handleAppleSignIn() {
    setLoading(true);
    try {
      const result = await signInWithApple();
      if (result.cancelled) {
        return;
      }
      await afterAccountObtained(result.userId);
      await continueAfterAuth();
    } catch (e) {
      Alert.alert(t("Erreur"), e instanceof Error ? translateAuthError(e.message) : t("Connexion avec Apple impossible."));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.cancelled) return;
      await afterAccountObtained(result.userId);
      await continueAfterAuth();
    } catch (e) {
      Alert.alert(t("Erreur"), e instanceof Error ? translateAuthError(e.message) : t("Connexion avec Google impossible."));
    } finally {
      setLoading(false);
    }
  }

  /** Email déjà pris : direction la connexion, email pré-rempli, plutôt
   * qu'une inscription qui ne peut pas aboutir. */
  function promptExistingAccount() {
    Alert.alert(
      t("Un compte existe déjà"),
      t("Un compte Horsetrack existe déjà avec l'adresse {v}. Tu ne peux pas en créer un deuxième : connecte-toi (ou utilise « Mot de passe oublié ? »).", { v: email.trim() }),
      [
        { text: t("Annuler"), style: "cancel" },
        {
          text: t("Se connecter"),
          onPress: () => router.replace({ pathname: "/(auth)/login", params: { email: email.trim() } }),
        },
      ]
    );
  }

  async function createAccount() {
    setLoading(true);
    try {
      // Si une tentative précédente a déjà créé ce compte (signUp réussi) mais
      // que l'app a été interrompue avant la fin du paywall (cf. (onboarding)/
      // paywall.tsx — seul endroit qui appelle markOnboardingCompleted()), on a
      // déjà une session ici : app/index.tsx renvoie vers l'onboarding tant que
      // ce flag n'est pas posé, donc on repasse forcément par cet écran. Re-
      // appeler signUp() échouerait alors avec "email déjà utilisé" sans porte
      // de sortie. On poursuit directement plutôt que de re-créer un compte.
      const { data: existing } = await supabase.auth.getSession();
      if (existing.session) {
        await continueAfterAuth();
        return;
      }

      const { data, error } = await withTimeout(
        supabase.auth.signUp({ email: email.trim(), password }),
        12000,
        t("Ça prend plus de temps que prévu — vérifie ta connexion et réessaie.")
      );

      if (error) {
        if (isEmailAlreadyRegisteredError(error.message)) {
          promptExistingAccount();
          return;
        }
        Alert.alert(t("Erreur"), translateAuthError(error.message));
        return;
      }

      // Email déjà utilisé par un compte confirmé : avec « Confirm email »
      // activé, Supabase ne renvoie AUCUNE erreur (pour ne pas révéler quelles
      // adresses ont un compte) et n'envoie aucun e-mail — il renvoie un faux
      // utilisateur sans identité. L'app affichait alors « e-mail envoyé »,
      // puis « J'ai vérifié » connectait à l'ANCIEN compte, et ce n'est qu'à
      // la fin de l'inscription que « Compte existant retrouvé » apparaissait
      // (remontée du 2026-09-28). On le dit tout de suite.
      if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) {
        promptExistingAccount();
        return;
      }

      const userId = data.user?.id;
      if (userId) await afterAccountObtained(userId);

      if (data.session) {
        // Confirmation email désactivée pour ce projet (ou déjà satisfaite) :
        // une session existe immédiatement, on poursuit le flux normal sans
        // jamais montrer l'écran "Vérifie ton e-mail".
        await continueAfterAuth();
      } else {
        // Confirmation requise : pas de session tant que le lien n'est pas
        // cliqué — naviguer vers le paywall maintenant pousserait l'onboarding
        // sans session valide (aucune synchro cloud possible). On affiche
        // plutôt un écran dédié avec une vraie action de vérification.
        setNotConfirmedYet(false);
        setResendResult(null);
        setStep("confirmEmail");
      }
    } catch (e) {
      // Toute exception (réseau, erreur Supabase inattendue non renvoyée
      // comme `{ error }`) atterrissait ici sans jamais réinitialiser
      // `loading` — cause du bouton "Création..." bloqué indéfiniment.
      Alert.alert(
        t("Erreur"),
        e instanceof Error ? translateAuthError(e.message) : t("Impossible de créer le compte pour l'instant. Vérifie ta connexion et réessaie.")
      );
    } finally {
      setLoading(false);
    }
  }

  /** "J'ai vérifié mon e-mail" — confirmer l'email ne crée pas de session
   * locale toute seule (le lien de confirmation ne redirige pas dans l'app) :
   * la seule façon fiable de savoir si c'est bon est de retenter une vraie
   * connexion avec les identifiants déjà saisis. Supabase refuse la connexion
   * tant que l'email n'est pas confirmé (erreur explicite), ce qui donne
   * directement la réponse sans jamais rester en attente indéfiniment. */
  async function checkEmailConfirmed() {
    setCheckingConfirmation(true);
    setNotConfirmedYet(false);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (data.session) {
        await afterAccountObtained(data.session.user.id);
        await continueAfterAuth();
        return;
      }
      if (error && isEmailNotConfirmedError(error.message)) {
        setNotConfirmedYet(true);
      } else if (error) {
        Alert.alert(t("Erreur"), translateAuthError(error.message));
      }
    } catch (e) {
      Alert.alert(t("Erreur"), e instanceof Error ? translateAuthError(e.message) : t("Impossible de vérifier pour l'instant. Vérifie ta connexion et réessaie."));
    } finally {
      setCheckingConfirmation(false);
    }
  }

  async function resendConfirmationEmail() {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setResendResult(null);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
      if (error) {
        setResendResult({ ok: false, message: translateAuthError(error.message) });
      } else {
        setResendResult({ ok: true, message: t("Un nouvel e-mail de confirmation a été envoyé.") });
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } catch (e) {
      setResendResult({
        ok: false,
        message: e instanceof Error ? translateAuthError(e.message) : t("Impossible d'envoyer l'e-mail pour l'instant."),
      });
    } finally {
      setResending(false);
    }
  }

  function editEmail() {
    // Retour au formulaire sur cette même instance d'écran : email/mot de
    // passe restent tels quels en mémoire (rien n'a jamais été retransmis),
    // aucun nouveau signUp tant que l'utilisateur ne soumet pas à nouveau —
    // donc aucun risque de créer un deuxième compte par inadvertance.
    setStep("form");
    setNotConfirmedYet(false);
    setResendResult(null);
    setResendCooldown(0);
  }

  if (checkingSession) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background" edges={["top", "bottom"]}>
        <ActivityIndicator className="text-primary" />
      </SafeAreaView>
    );
  }

  if (step === "confirmEmail") {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <View className="flex-1 gap-5 px-5 pt-8">
          <View className="gap-2">
            <Text className="text-title2 font-display tracking-tight text-text">{t("Vérifie ton adresse e-mail")}</Text>
            <Text className="text-body text-muted">
              {t("Un e-mail de confirmation vient de t'être envoyé à")}{" "}
              <Text className="font-semibold text-text">{email.trim()}</Text>.
            </Text>
            <Text className="text-body text-muted">
              {t("Vérifie ta boîte de réception (et tes spams) et clique sur le lien pour activer ton compte.")}
            </Text>
          </View>

          {notConfirmedYet ? (
            <View className="rounded-card border border-warning bg-highlight/40 p-4">
              <Text className="text-subhead font-semibold text-text">{t("Ton adresse e-mail n'est pas encore vérifiée.")}</Text>
              <Text className="mt-1 text-subhead text-muted">
                {t("Clique sur le lien reçu par e-mail, puis réessaie.")}
              </Text>
            </View>
          ) : null}

          {resendResult ? (
            <Text className={`text-subhead font-semibold ${resendResult.ok ? "text-success" : "text-danger"}`}>
              {resendResult.message}
            </Text>
          ) : null}
        </View>

        <View className="gap-3 px-5 pb-2 pt-3">
          <PrimaryButton
            label={checkingConfirmation ? t("Vérification...") : t("J'ai vérifié mon e-mail")}
            disabled={checkingConfirmation}
            onPress={checkEmailConfirmed}
          />
          <TouchableOpacity accessibilityRole="button" onPress={resendConfirmationEmail} disabled={resending || resendCooldown > 0} hitSlop={8}>
            <Text className={`text-center text-subhead font-semibold ${resending || resendCooldown > 0 ? "text-muted" : "text-link"}`}>
              {resending
                ? "Envoi..."
                : resendCooldown > 0
                  ? t("Renvoyer l'e-mail ({resendCooldown}s)", { resendCooldown: resendCooldown })
                  : t("Renvoyer l'e-mail")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={editEmail} hitSlop={8}>
            <Text className="text-center text-subhead font-semibold text-link">{t("Modifier mon adresse e-mail")}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.replace("/(auth)/login")} hitSlop={8}>
            <Text className="text-center text-subhead font-semibold text-muted">{t("Retour à la connexion")}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const hasSocial = appleAvailable || GOOGLE_AUTH_ENABLED;

  /** Bouton jamais grisé faute de saisie : le toucher dit ce qui manque. */
  function submit() {
    if (loading) return;
    if (!email.trim()) {
      setMissing(t("Ajoute ton adresse e-mail."));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setMissing(t("Ton mot de passe doit faire au moins {n} caractères.", { n: MIN_PASSWORD_LENGTH }));
      passwordRef.current?.focus();
      return;
    }
    setMissing(null);
    void createAccount();
  }

  // E-mail et mot de passe d'abord, Apple et Google sous le bouton (comme la
  // connexion) : un seul mot de passe, affichable (cf. PasswordInput), sans champ de
  // confirmation — une faute de frappe se rattrape par « Mot de passe
  // oublié ? ». Le formulaire défile : le clavier ne cache jamais le bouton.
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerClassName="gap-6 px-5 pt-8 pb-4" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View className="gap-2">
            <Text className="text-title2 font-display tracking-tight text-text">
              {ownerDraft && draftName ? t("Sauvegarde l'écurie de {name}", { name: draftName }) : t("Crée ton compte Horsetrack")}
            </Text>
            <Text className="text-body text-muted">
              {ownerDraft
                ? t("Dernière étape : ton compte garde tout ce que tu viens de saisir, sur tous tes appareils.")
                : flow === "invited"
                  ? t("Tu retrouveras ensuite le cheval qu'on a partagé avec toi.")
                  : t("On personnalise ton profil juste après.")}
            </Text>
          </View>

          <View className="gap-4">
            <Field label={t("Email")}>
              <TextInput
                className={INPUT}
                placeholder="toi@exemple.com"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setMissing(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                keyboardType="email-address"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
                testID="account-email"
              />
            </Field>

            <Field label={t("Mot de passe")}>
              <PasswordInput
                inputRef={passwordRef}
                returnKeyType="go"
                onSubmitEditing={submit}
                placeholder={t("{MIN_PASSWORD_LENGTH} caractères minimum", { MIN_PASSWORD_LENGTH: MIN_PASSWORD_LENGTH })}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setMissing(null);
                }}
                autoComplete="new-password"
              />
            </Field>
          </View>
        </ScrollView>

        <View className="gap-3 px-5 pb-2 pt-3">
          {/* Dans la barre du bas, au-dessus du bouton : clavier ouvert, sous
              les champs il passait derrière la barre et restait invisible. */}
          {missing ? (
            <Text className="text-subhead text-danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
              {missing}
            </Text>
          ) : null}
          <PrimaryButton
            testID="account-create"
            label={loading ? t("Création...") : t("Créer mon compte")}
            disabled={loading}
            onPress={submit}
          />
          {/* Repliés avec le clavier : sinon ils recouvrent les champs. */}
          {hasSocial && !keyboardVisible ? (
            <>
              <View className="flex-row items-center gap-3">
                <View className="h-px flex-1 bg-border" />
                <Text className="text-footnote text-muted">{t("ou")}</Text>
                <View className="h-px flex-1 bg-border" />
              </View>
              {appleAvailable ? (
                <View pointerEvents={loading ? "none" : "auto"} style={{ opacity: loading ? 0.6 : 1 }}>
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={
                      scheme === "dark"
                        ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                        : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                    }
                    cornerRadius={26}
                    style={{ height: 52, width: "100%" }}
                    onPress={handleAppleSignIn}
                  />
                </View>
              ) : null}
              {GOOGLE_AUTH_ENABLED ? <GoogleSignInButton onPress={() => void handleGoogleSignIn()} disabled={loading} /> : null}
            </>
          ) : null}
          {keyboardVisible ? null : (
            <TouchableOpacity testID="account-go-login" accessibilityRole="button" onPress={() => router.replace("/(auth)/login")} hitSlop={8} className="py-1">
            <Text className="text-center text-subhead font-semibold text-link">
              {t("Déjà un compte ? Se connecter")}
            </Text>
          </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
