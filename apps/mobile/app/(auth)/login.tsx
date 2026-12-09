import { useRef, useState } from "react";
import { enterApp } from "@/lib/enterApp";
import { useKeyboardVisible } from "@/hooks/useKeyboardVisible";
import { clearExtras, refreshExtras } from "@/extras/store";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as AppleAuthentication from "expo-apple-authentication";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { supabase } from "@/lib/supabase";
import { unregisterPushToken } from "@/lib/pushRegistration";
import { authenticateWithBiometrics, isBiometricLockEnabled, setBiometricLockEnabled } from "@/lib/biometrics";
import { translateAuthError } from "@/lib/authErrors";
import { getLocalDataOwner, setLocalDataOwner } from "@/lib/deviceOwner";
import { signInWithApple, useAppleSignInAvailable } from "@/lib/appleAuth";
import {
  pullCloudData,
  pullDocuments,
  pullAppointments,
  pullJournalEntries,
  pullTrainingSessions,
  pullExpenses,
  pullWeightMeasurements,
} from "@/lib/cloudSync";
import { clearSyncQueue } from "@/lib/syncQueue";
import { purgeAccountMediaFiles } from "@/lib/localMedia";
import { clearHorseTeams } from "@/horses/team";
import { clearGestures } from "@/horses/gestureStore";
import { clearCoachAvailability } from "@/coach/availabilityStore";
import { clearCheckIns } from "@/today/checkInStore";
import { cancelAccountReminders } from "@/lib/accountReminders";
import { clearWeekNeeds } from "@/today/weekNeedsStore";
import { clearSlots } from "@/planning/slotsStore";
import { clearFees } from "@/fees/feesStore";
import { clearTasks } from "@/tasks/tasksStore";
import { clearTodos } from "@/todos/todosStore";
import { pullSharedHorses, pullPendingInvites } from "@/lib/sharing";
import { withTimeout } from "@/lib/withTimeout";
import { markOnboardingCompleted, resetOnboardingCompleted } from "@/onboarding/completion";
import { useHorses } from "@/horses/store";
import { useRiderProfile } from "@/rider/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { useGoals, pullAllGoals } from "@/goals/store";
import { useWeight } from "@/horses/weightStore";
import { markAllKnown } from "@/lib/remoteIndex";
import { useSubscription } from "@/subscription/store";
import { BrandMark } from "@/components/BrandMark";
import { t as tr } from "@/i18n";
import { AccentTitle } from "@/components/AccentTitle";
import { useTheme } from "@/theme/ThemeProvider";
import { GOOGLE_AUTH_ENABLED, signInWithGoogle } from "@/lib/googleAuth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

export default function LoginScreen() {
  // Pré-rempli quand on arrive depuis l'inscription avec un email déjà pris
  // (cf. (onboarding)/account.tsx promptExistingAccount).
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Erreur de connexion affichée sous les champs (identifiants faux, réseau),
  // effacée dès qu'on retouche la saisie.
  const [formError, setFormError] = useState<string | null>(null);
  const passwordRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const { scheme } = useTheme();
  const appleAvailable = useAppleSignInAvailable();
  const keyboardVisible = useKeyboardVisible();
  const { clearAll: clearHorses, hydrateFromCloud } = useHorses();
  const { clearAll: clearRiderProfile, setRiderProfile } = useRiderProfile();
  const { clearAll: clearSessions, hydrateFromCloud: hydrateSessionsFromCloud } = useSessions();
  const {
    clearAll: clearAgenda,
    hydrateDocumentsFromCloud,
    hydrateAppointmentsFromCloud,
    hydrateJournalFromCloud,
    hydrateExpensesFromCloud,
  } = useAgenda();
  const { clearAll: clearGoals, hydrateFromCloud: hydrateGoalsFromCloud } = useGoals();
  const { clearAll: clearWeight, hydrateFromCloud: hydrateWeightFromCloud } = useWeight();
  const { clearAll: clearSubscription } = useSubscription();

  // Affiche les invitations en attente (cf. lib/sharing.ts) juste après être
  // entré dans l'app, que ce soit après une restauration complète ou une
  // simple reconnexion sur un appareil qui a déjà les données du compte —
  // une invitation peut arriver à tout moment, pas seulement à la première
  // connexion sur un nouvel appareil.
  async function goToTodayOrInvites() {
    const invites = await pullPendingInvites().catch(() => []);
    enterApp();
    if (invites.length > 0) router.push("/invites-modal");
  }

  // Partagé entre la connexion par mot de passe et Sign in with Apple — les
  // deux n'obtiennent une session Supabase que par des chemins différents,
  // tout ce qui suit (biométrie, restauration cloud) est identique ensuite.
  async function afterSuccessfulAuth(userId: string | undefined) {
    if (await isBiometricLockEnabled()) {
      const confirmed = await authenticateWithBiometrics(tr("Confirmer avec Face ID"));
      if (!confirmed) {
        setLoading(false);
        // Avant : déconnexion + alerte simple sans aucune issue — si la
        // biométrie devient indisponible (Face ID désactivé, capteur en
        // panne...), la connexion était bloquée en boucle, sans jamais
        // pouvoir atteindre Profil pour désactiver le réglage (cf. audit
        // pré-publication). "Désactiver le verrouillage" continue la
        // connexion déjà obtenue (mot de passe/Apple déjà validé) au lieu de
        // forcer une reconnexion.
        Alert.alert(
          tr("Confirmation impossible"),
          tr("Ton identité n'a pas pu être confirmée (Face ID/Touch ID indisponible ou refusé). Tu peux réessayer, ou désactiver le verrouillage biométrique."),
          [
            { text: tr("Réessayer"), style: "cancel", onPress: () => void signOutWithoutPush() },
            {
              text: tr("Désactiver le verrouillage"),
              style: "destructive",
              onPress: async () => {
                await setBiometricLockEnabled(false);
                setLoading(true);
                await continueAfterAuth(userId);
              },
            },
          ]
        );
        return;
      }
    }

    await continueAfterAuth(userId);
  }

  async function continueAfterAuth(userId: string | undefined) {
    // L'abonnement (RevenueCat, pas encore branché) n'est pas sauvegardé dans
    // le cloud — si cet appareil a servi à un AUTRE compte avant, on le vide
    // pour ne pas le montrer à celui-ci. Écurie, profil cavalier, coffre-fort,
    // calendrier et séances planifiées, eux, sont sauvegardés (cf.
    // lib/cloudSync.ts) : un appareil qui n'a pas encore les données de CE
    // compte (nouveau téléphone, réinstallation...) essaie de les restaurer
    // plutôt que de renvoyer vers un onboarding qui écraserait tout.
    if (userId) {
      const owner = await getLocalDataOwner();
      if (owner !== userId) {
        await Promise.all([
          // Écurie et profil de l'ancien compte : remplacés à la restauration,
          // mais s'il n'y a rien à restaurer (nouveau compte) ils restaient là.
          clearHorses(),
          clearRiderProfile(),
          clearSessions(),
          clearAgenda(),
          clearGoals(),
          clearWeight(),
          clearExtras(),
          clearSubscription(),
          // Les écritures restées en attente appartiennent au compte
          // précédent : les rejouer sous l'identité du nouveau les enverrait
          // au mauvais endroit — quand la RLS ne les refuserait pas
          // simplement (cf. lib/syncQueue.ts).
          clearSyncQueue(),
          // Équipes des chevaux partagés de l'ancien compte.
          clearHorseTeams(),
          clearGestures(),
          clearWeekNeeds(),
          clearCoachAvailability(),
          clearCheckIns(),
          cancelAccountReminders(),
          clearSlots(),
          clearFees(),
          clearTasks(),
          clearTodos(),
        ]);
        // Photos et pièces du coffre-fort de l'ancien compte, copiées sur le
        // téléphone : plus aucune liste ne les référence, elles y restaient
        // pourtant (cf. lib/localMedia.ts).
        purgeAccountMediaFiles();

        try {
          const cloudData = await withTimeout(
            pullCloudData(),
            15000,
            tr("La restauration de tes données prend plus de temps que prévu — vérifie ta connexion et réessaie.")
          );
          if (cloudData) {
            // Best-effort, ne lèvent jamais : cf. lib/cloudSync.ts et
            // lib/sharing.ts. Coffre-fort/calendrier/chevaux partagés sont
            // secondaires à l'écurie possédée/au profil — un échec ici ne
            // doit pas faire échouer toute la restauration. Chaque pull
            // distingue par contre "aucune donnée" (`[]`) d'"échec réseau/RLS"
            // (`null`) — un domaine en échec n'est PAS hydraté du tout, pour ne
            // jamais écraser un vrai calendrier/coffre-fort/journal local avec
            // du vide (cf. audit du 2026-09-09 : c'était le cas avant, ce
            // bloc écrasait tout inconditionnellement).
            const [sharedHorses, documents, appointments, journalEntries, trainingSessions, expenses, goals, weightMeasurements] =
              await Promise.all([
                pullSharedHorses().catch(() => null),
                pullDocuments(),
                pullAppointments(),
                pullJournalEntries(),
                pullTrainingSessions(),
                pullExpenses(),
                pullAllGoals(),
                pullWeightMeasurements(),
              ]);

            hydrateFromCloud([...cloudData.horses, ...(sharedHorses ?? [])]);
            setRiderProfile(cloudData.rider);
            if (documents) hydrateDocumentsFromCloud(documents);
            if (appointments) hydrateAppointmentsFromCloud(appointments);
            if (journalEntries) hydrateJournalFromCloud(journalEntries);
            if (trainingSessions) hydrateSessionsFromCloud(trainingSessions);
            if (expenses) hydrateExpensesFromCloud(expenses);
            if (goals) hydrateGoalsFromCloud(goals);
            if (weightMeasurements) hydrateWeightFromCloud(weightMeasurements);
            // Identité, alimentation, contacts : relus à part (cf. extras/store.ts).
            void refreshExtras(Date.now()).catch(() => {});
            // Tout ce qui vient d'être restauré existe côté serveur : une
            // suppression faite ailleurs avant la première relecture doit
            // pouvoir se propager (cf. lib/remoteIndex.ts, lib/cloudRefresh.tsx).
            markAllKnown("horses", [...cloudData.horses, ...(sharedHorses ?? [])].map((h) => h.id));
            if (documents) markAllKnown("documents", documents.map((d) => d.id));
            if (appointments) markAllKnown("appointments", appointments.map((a) => a.id));
            if (journalEntries) markAllKnown("journal_entries", journalEntries.map((j) => j.id));
            if (trainingSessions) markAllKnown("training_sessions", trainingSessions.map((t) => t.id));
            if (expenses) markAllKnown("expenses", expenses.map((e) => e.id));
            if (goals) markAllKnown("goals", goals.map((g) => g.id));
            if (weightMeasurements) markAllKnown("horse_weight_measurements", weightMeasurements.map((w) => w.id));

            await markOnboardingCompleted();
            await setLocalDataOwner(userId);

            const failedCount = [
              sharedHorses,
              documents,
              appointments,
              journalEntries,
              trainingSessions,
              expenses,
              goals,
              weightMeasurements,
            ].filter((v) => v === null).length;
            if (failedCount > 0) {
              Alert.alert(
                tr("Restauration partielle"),
                tr("Certaines données n'ont pas pu être récupérées à cause d'une connexion instable — rien n'est perdu côté serveur, réessaie en te déconnectant puis reconnectant une fois le réseau meilleur.")
              );
            }

            await goToTodayOrInvites();
            return;
          }
        } catch {
          // Échec réseau/serveur : on ne sait PAS si ce compte a déjà des
          // données distantes — surtout ne pas traiter ça comme "rien à
          // restaurer" (cf. pullCloudData), sous peine d'écraser/supprimer de
          // vraies données au prochain push (cf. lib/cloudSync.ts). On annule
          // la connexion plutôt que de repartir d'un état vide.
          setLoading(false);
          await signOutWithoutPush();
          Alert.alert(
            tr("Connexion impossible"),
            tr("Impossible de récupérer tes données pour l'instant. Vérifie ta connexion et réessaie.")
          );
          return;
        }

        // pullCloudData() a répondu sans erreur réseau : ce compte n'a vraiment
        // jamais terminé l'onboarding. Comportement précédent, on repart d'une
        // écurie/d'un profil par défaut.
        // Brouillon gardé : le cavalier vient peut-être de saisir son cheval
        // (parcours « j'ai un cheval », compte déjà existant) — il le
        // reprend d'un toucher sur l'accueil.
        await Promise.all([clearHorses(), clearRiderProfile(), resetOnboardingCompleted({ keepDraft: true })]);
        await setLocalDataOwner(userId);
        router.replace("/(onboarding)/welcome");
        return;
      }
    }

    await goToTodayOrInvites();
  }

  async function resendConfirmationEmail() {
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    Alert.alert(
      error ? tr("Erreur") : tr("Email envoyé"),
      error ? translateAuthError(error.message) : tr("Un nouveau lien de confirmation vient de t'être envoyé.")
    );
  }

  async function signIn() {
    if (loading) return;
    if (!email.trim() || !password) {
      setFormError(!email.trim() ? tr("Ajoute ton adresse e-mail.") : tr("Ajoute ton mot de passe."));
      (!email.trim() ? emailRef : passwordRef).current?.focus();
      return;
    }
    setFormError(null);
    setLoading(true);
    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({ email: email.trim(), password }),
        12000,
        tr("Ça prend plus de temps que prévu — vérifie ta connexion et réessaie.")
      );

      if (error) {
        // "Email not confirmed" a une vraie porte de sortie (renvoyer le lien)
        // plutôt qu'un simple message — sans compte confirmé, "Mot de passe
        // oublié" n'est pas garanti de fonctionner non plus (cf. audit
        // pré-publication).
        if (error.message.toLowerCase().includes("email not confirmed")) {
          Alert.alert(tr("Email non confirmé"), translateAuthError(error.message), [
            { text: "OK", style: "cancel" },
            { text: tr("Renvoyer l'email"), onPress: resendConfirmationEmail },
          ]);
          return;
        }
        // Le serveur ne dit jamais lequel des deux est faux (sinon n'importe qui
        // pourrait tester quelles adresses ont un compte) : on le dit à sa place.
        setFormError(
          error.message.toLowerCase().includes("invalid login credentials")
            ? tr("Email ou mot de passe incorrect. Vérifie ton adresse et ton mot de passe, ou utilise « Mot de passe oublié ? ».")
            : translateAuthError(error.message)
        );
        return;
      }

      // Laisse le clavier (encore visible/en cours de fermeture juste après
      // l'appui sur "Se connecter") finir sa transition avant d'enchaîner sur
      // authenticateWithBiometrics() dans afterSuccessfulAuth (si le
      // verrouillage Face ID est activé) — même précaution que
      // handleAppleSignIn ci-dessous pour la feuille système Apple, jamais
      // appliquée ici jusqu'ici sous l'hypothèse que "le mot de passe n'a pas
      // de feuille système à laisser se fermer" : le clavier lui-même EST une
      // transition native du même genre (cf. crash reproduit à la connexion
      // par mot de passe le 2026-09-12, même signature que le crash Apple du
      // 2026-09-09 corrigé plus bas).
      await new Promise((resolve) => setTimeout(resolve, 400));
      await afterSuccessfulAuth(data.user?.id);
    } catch (e) {
      // Toute exception (réseau, erreur inattendue non renvoyée comme
      // `{ error }`) laissait ce bouton bloqué sur "Connexion..." — même
      // cause que le bouton "Création..." bloqué à l'inscription (cf.
      // (onboarding)/account.tsx, audit du 2026-09-06).
      Alert.alert(
        tr("Erreur"),
        e instanceof Error ? translateAuthError(e.message) : tr("Connexion impossible pour l'instant. Vérifie ta connexion et réessaie.")
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleSignIn() {
    // AppleAuthenticationButton n'a pas de prop `disabled` (contrairement à
    // PrimaryButton ci-dessous) — sans cette garde, un second appui pendant
    // que le sheet natif Apple est encore à l'écran relance signInAsync() en
    // parallèle du premier appel, ce qu'iOS gère mal (cf. RequestUnknownException
    // + crash RCTFatal observés le 2026-09-09 sur un appui rapproché).
    if (loading) return;
    setLoading(true);
    try {
      const result = await signInWithApple();
      if (result.cancelled) {
        setLoading(false);
        return;
      }
      // Laisse la feuille système Apple finir sa transition de fermeture avant
      // d'enchaîner sur d'autres présentations/appels natifs (biométrie,
      // RevenueCat) — cf. crash récurrent "retour ~1s sur l'écran de connexion
      // puis crash silencieux" observé le 2026-09-09 sur plusieurs builds
      // malgré le durcissement complet des accès SecureStore. Aucun impact
      // perceptible pour l'utilisateur, spécifique au flux Apple (le mot de
      // passe n'a pas de feuille système à laisser se fermer).
      await new Promise((resolve) => setTimeout(resolve, 400));
      await afterSuccessfulAuth(result.userId);
    } catch (e) {
      setLoading(false);
      Alert.alert(tr("Erreur"), e instanceof Error ? translateAuthError(e.message) : tr("Connexion avec Apple impossible."));
    }
  }

  async function handleGoogleSignIn() {
    if (loading) return;
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.cancelled) {
        setLoading(false);
        return;
      }
      // Même pause que pour Apple : la feuille du navigateur finit de se fermer.
      await new Promise((resolve) => setTimeout(resolve, 400));
      await afterSuccessfulAuth(result.userId);
    } catch (e) {
      setLoading(false);
      Alert.alert(tr("Erreur"), e instanceof Error ? translateAuthError(e.message) : tr("Connexion avec Google impossible."));
    }
  }

  const hasSocial = appleAvailable || GOOGLE_AUTH_ENABLED;

  // E-mail et mot de passe d'abord, Apple et Google sous le bouton (retour
  // du 15/11). Le formulaire défile au-dessus du clavier : « Se connecter »
  // reste atteignable sur un petit iPhone.
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerClassName="gap-6 px-5 pt-8 pb-4" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <BrandMark size={72} style={{ alignSelf: "center" }} />
          <View className="gap-2">
            <AccentTitle title={tr("Connecte-toi à ton compte")} accent={tr("compte")} size="2xl" />
            <Text className="text-body text-muted">{tr("Retrouve ton planning et ton suivi.")}</Text>
          </View>

          <View className="gap-4">
            <Field label={tr("Email")}>
              <TextInput
                ref={emailRef}
                className={INPUT}
                placeholder="toi@exemple.com"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setFormError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                submitBehavior="submit"
                testID="login-email"
              />
            </Field>

            <Field label={tr("Mot de passe")}>
              <PasswordInput
                inputRef={passwordRef}
                placeholder={tr("Ton mot de passe")}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setFormError(null);
                }}
                autoComplete="current-password"
                returnKeyType="go"
                onSubmitEditing={() => void signIn()}
                testID="login-password"
              />
            </Field>


          </View>
        </ScrollView>

        <View className="gap-3 px-5 pb-2 pt-3">
          {/* Dans la barre du bas, au-dessus du bouton : clavier ouvert, sous
              les champs il passait derrière la barre et restait invisible. */}
          {formError ? (
            <Text className="text-subhead text-danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
              {formError}
            </Text>
          ) : null}
          {/* Jamais grisé faute de saisie : le toucher dit ce qui manque. */}
          <PrimaryButton
            testID="login-submit"
            label={loading ? tr("Connexion…") : tr("Se connecter")}
            disabled={loading}
            onPress={signIn}
          />
          {/* Sous le bouton, et non en fin de formulaire : clavier ouvert, la
              barre du bas le recouvrait au moment où on en a besoin. Le reste
              de la barre (Apple, inscription) se replie avec le clavier : il
              recouvrait le champ mot de passe, qu'on ne pouvait donc pas
              toucher avant d'avoir rempli l'e-mail (retour TestFlight du 01/12). */}
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/(auth)/forgot-password", params: email.trim() ? { email: email.trim() } : {} })}
            className="self-center py-1"
            hitSlop={8}
            accessibilityRole="link"
            testID="login-forgot"
          >
            <Text className="text-subhead font-semibold text-link">{tr("Mot de passe oublié ?")}</Text>
          </TouchableOpacity>
          {hasSocial && !keyboardVisible ? (
            <>
              <View className="flex-row items-center gap-3">
                <View className="h-px flex-1 bg-border" />
                <Text className="text-footnote text-muted">{tr("ou")}</Text>
                <View className="h-px flex-1 bg-border" />
              </View>
              {appleAvailable ? (
                // pointerEvents plutôt qu'une prop `disabled` : ce composant natif n'en
                // expose pas — cf. la garde `if (loading) return` dans handleAppleSignIn.
                <View pointerEvents={loading ? "none" : "auto"} style={{ opacity: loading ? 0.6 : 1 }}>
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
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
            <TouchableOpacity
              onPress={() => router.push("/(onboarding)/welcome")}
              accessibilityRole="button"
              hitSlop={8}
              className="py-1"
            >
              <Text className="text-center text-subhead font-semibold text-link">
                {tr("Pas encore de compte ? S'inscrire")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Connexion annulée : la session a pu enregistrer le jeton push de cet
 * appareil entre-temps — on le retire avant, comme profile.tsx. */
async function signOutWithoutPush() {
  await unregisterPushToken().catch(() => {});
  await supabase.auth.signOut();
}
