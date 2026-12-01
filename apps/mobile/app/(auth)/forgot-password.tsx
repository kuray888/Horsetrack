import { translateAuthError } from "@/lib/authErrors";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { BackButton } from "@/components/BackButton";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { supabase } from "@/lib/supabase";
import { BrandMark } from "@/components/BrandMark";
import { t } from "@/i18n";
import { KeyboardAvoider } from "@/components/KeyboardAvoider";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

export default function ForgotPasswordScreen() {
  // Adresse déjà saisie sur l'écran de connexion : pas besoin de la retaper.
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [loading, setLoading] = useState(false);

  async function sendResetLink() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: "horsetrack://reset-password",
      });

      // Même message succès ou échec côté Supabase (y compris email inconnu en
      // base) : ne jamais laisser deviner si un email existe ou non.
      Alert.alert(
        t("Vérifie tes emails"),
        t("Si un compte existe avec cette adresse, un lien de réinitialisation vient de t'être envoyé.")
      );
      if (!error) router.back();
    } catch (e) {
      // Exception réseau/inattendue (pas une réponse `{ error }` de Supabase,
      // cf. login.tsx) : ne pas laisser le bouton bloqué sur "Envoi..." ni
      // planter l'app (cf. audit du 2026-09-08).
      Alert.alert(
        t("Erreur"),
        e instanceof Error ? translateAuthError(e.message) : t("Impossible d'envoyer le lien pour l'instant. Vérifie ta connexion et réessaie.")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoider>
        <View className="flex-1 gap-5 px-5 pt-4">
          {/* Retour visible : seul le geste depuis le bord ramenait à la connexion. */}
          <BackButton />
          <BrandMark size={72} style={{ alignSelf: "center" }} />
          <View className="gap-2">
            <Text className="text-title2 font-display tracking-tight text-text">{t("Mot de passe oublié")}</Text>
            <Text className="text-body text-muted">
              {t("Indique ton email, on t'envoie un lien pour le réinitialiser.")}
            </Text>
          </View>

          <Field label={t("Email")}>
            <TextInput
              className={INPUT}
              placeholder="toi@exemple.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
            />
          </Field>
        </View>

        <View className="gap-3 px-5 pb-2 pt-3">
          <PrimaryButton
            label={loading ? t("Envoi…") : t("Envoyer le lien")}
            disabled={loading || !email.trim()}
            onPress={sendResetLink}
          />
        </View>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
