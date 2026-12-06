import { useEffect, useState } from "react";
import { enterApp } from "@/lib/enterApp";
import { Alert, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { supabase } from "@/lib/supabase";
import { MIN_PASSWORD_LENGTH, translateAuthError } from "@/lib/authErrors";
import { t } from "@/i18n";
import { KeyboardAvoider } from "@/components/KeyboardAvoider";

/** Atteint uniquement via le lien de récupération de mot de passe (cf.
 * components/PasswordRecoveryListener.tsx, qui établit la session de
 * récupération avant de rediriger ici) — jamais depuis la navigation normale. */
export default function ResetPasswordScreen() {
  const [ready, setReady] = useState(false);
  // Affiché pour que l'on sache à quel compte s'applique le nouveau mot de
  // passe : un lien de réinitialisation piégé pourrait sinon connecter une
  // personne déconnectée au compte de quelqu'un d'autre sans qu'elle le voie
  // (cf. audit sécurité du 2026-09-27).
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setReady(!!data.session);
        setAccountEmail(data.session?.user.email ?? null);
      })
      .catch(() => setReady(false));
  }, []);

  async function submit() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        Alert.alert(t("Erreur"), translateAuthError(error.message));
        return;
      }

      Alert.alert(t("Mot de passe mis à jour"), t("Tu peux continuer."));
      // Pile vidée : un retour ne ramène pas à cet écran ni à la connexion.
      enterApp();
    } catch (e) {
      // Exception réseau/inattendue (pas une réponse `{ error }` de Supabase,
      // cf. login.tsx) : ne pas laisser le bouton bloqué ni planter l'app
      // (cf. audit du 2026-09-08).
      Alert.alert(
        t("Erreur"),
        e instanceof Error ? translateAuthError(e.message) : t("Impossible de mettre à jour le mot de passe pour l'instant. Vérifie ta connexion et réessaie.")
      );
    } finally {
      setLoading(false);
    }
  }

  if (!ready) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-5 bg-background px-8">
        <Text className="text-center text-body text-muted">
          {t("Ce lien n'est plus valide. Demande un nouveau lien depuis l'écran de connexion.")}
        </Text>
        <PrimaryButton label={t("Retour à la connexion")} onPress={() => router.replace("/(auth)/login")} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoider>
        <View className="flex-1 gap-5 px-5 pt-8">
          <View className="gap-2">
            <Text className="text-title2 font-display tracking-tight text-text">{t("Nouveau mot de passe")}</Text>
            <Text className="text-body text-muted">
              {accountEmail
                ? t("Choisis un nouveau mot de passe pour le compte {accountEmail}.", { accountEmail: accountEmail })
                : t("Choisis un nouveau mot de passe pour ton compte.")}
            </Text>
            {accountEmail ? (
              <Text className="text-subhead text-muted">{t("Ce n'est pas ton adresse ? Ferme cet écran et déconnecte-toi.")}</Text>
            ) : null}
          </View>

          <Field label={t("Mot de passe")}>
            <PasswordInput
              placeholder={t("{MIN_PASSWORD_LENGTH} caractères minimum", { MIN_PASSWORD_LENGTH: MIN_PASSWORD_LENGTH })}
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
            />
          </Field>
        </View>

        <View className="gap-3 px-5 pb-2 pt-3">
          <PrimaryButton
            label={loading ? t("Mise à jour...") : t("Mettre à jour")}
            disabled={loading || password.length < MIN_PASSWORD_LENGTH}
            onPress={submit}
          />
        </View>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
