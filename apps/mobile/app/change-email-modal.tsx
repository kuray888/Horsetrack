import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { KeyboardAvoider } from "@/components/KeyboardAvoider";
import { ModalHeader } from "@/components/ModalHeader";
import { supabase } from "@/lib/supabase";
import { translateAuthError } from "@/lib/authErrors";
import { emailChangeProblem, normalizeEmail, type EmailChangeProblem } from "@/lib/emailChange";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

function problemText(p: EmailChangeProblem): string {
  switch (p) {
    case "empty":
      return t("Écris ta nouvelle adresse e-mail.");
    case "invalid":
      return t("Cette adresse e-mail ne semble pas valide.");
    case "same":
      return t("C'est déjà ton adresse actuelle.");
  }
}

/**
 * Profil > Compte > Changer d'adresse e-mail (1.4.0). Rien ne change tant
 * que le lien envoyé à la NOUVELLE adresse n'est pas ouvert (Supabase peut
 * aussi en demander la confirmation à l'ancienne : protection du compte).
 * Les rappels et e-mails de l'API partent à l'adresse de connexion (cf.
 * getAuthEmail) : rien d'autre à mettre à jour. Un compte avec mot de passe
 * le retape d'abord (même ré-authentification que change-password-modal).
 */
export default function ChangeEmailModal() {
  const colors = useThemeColors();
  const [loadingUser, setLoadingUser] = useState(true);
  const [current, setCurrent] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(true);
  const [next, setNext] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    // Lu au serveur (pas la session locale) : une adresse changée depuis un
    // autre appareil, ou un changement en attente, s'affichent tels quels.
    supabase.auth
      .getUser()
      .then(({ data }) => {
        setCurrent(data.user?.email ?? null);
        setPending(data.user?.new_email ?? null);
        setHasPassword((data.user?.identities ?? []).some((i) => i.provider === "email"));
      })
      .catch(() => {})
      .finally(() => setLoadingUser(false));
    // La session locale garde l'ancienne adresse jusqu'au prochain
    // rafraîchissement : on le demande, pour que le Profil suive.
    void supabase.auth.refreshSession().catch(() => {});
  }, []);

  async function submit() {
    if (sending) return;
    const p = emailChangeProblem(current, next);
    if (p) {
      setProblem(problemText(p));
      return;
    }
    if (hasPassword && !password) {
      setProblem(t("Retape ton mot de passe pour confirmer que c'est bien toi."));
      return;
    }
    setProblem(null);
    setSending(true);
    try {
      if (hasPassword && current) {
        const { error } = await supabase.auth.signInWithPassword({ email: current, password });
        if (error) {
          setProblem(
            /invalid login credentials/i.test(error.message) ? t("Le mot de passe est incorrect.") : translateAuthError(error.message)
          );
          return;
        }
      }
      const email = normalizeEmail(next);
      const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: "horsetrack://auth-callback" });
      if (error) {
        setProblem(
          /already (been )?registered|already exists|email_exists/i.test(error.message)
            ? t("Cette adresse est déjà utilisée par un autre compte.")
            : translateAuthError(error.message)
        );
        return;
      }
      track("email_change_requested");
      hapticSuccess();
      setSentTo(email);
    } catch (e) {
      setProblem(e instanceof Error ? translateAuthError(e.message) : t("Impossible d'envoyer le lien pour l'instant. Réessaie."));
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <View className="px-5 pt-2">
          <ModalHeader title={t("Changer d'adresse e-mail")} />
        </View>
        <View className="flex-1 gap-4 px-5 pt-8">
          <MaterialCommunityIcons name="email-check-outline" size={28} color={colors.success} />
          <Text className="font-display text-title2 text-text">{t("Vérifie ta boîte e-mail")}</Text>
          <Text className="text-body text-muted">
            {t("Un lien de confirmation vient de partir à {email}. Ton adresse change dès que tu l'ouvres.", { email: sentTo })}
          </Text>
          <Text className="text-body text-muted">
            {t("Si un e-mail arrive aussi à ton adresse actuelle, ouvre-le également : c'est une protection de ton compte.")}
          </Text>
          <Text className="text-body text-muted">
            {t("D'ici là, tu te connectes toujours avec {email}.", { email: current ?? "" })}
          </Text>
        </View>
        <View className="px-5 pb-2">
          <PrimaryButton label={t("OK")} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoider>
        <View className="px-5 pt-2">
          <ModalHeader title={t("Changer d'adresse e-mail")} />
        </View>
        {loadingUser ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator className="text-primary" />
          </View>
        ) : (
          <>
            <View className="gap-5 px-5 pt-6">
              <View className="gap-1">
                <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Adresse actuelle")}</Text>
                <Text className="text-body text-text">{current ?? "—"}</Text>
              </View>
              {pending ? (
                <View className="rounded-card border border-border bg-surface p-4">
                  <Text className="text-subhead text-text">
                    {t("Un changement vers {email} attend ta confirmation : ouvre le lien reçu à cette adresse.", { email: pending })}
                  </Text>
                </View>
              ) : null}
              <Field label={t("Nouvelle adresse e-mail")}>
                <TextInput
                  className={INPUT}
                  value={next}
                  onChangeText={(v) => {
                    setNext(v);
                    setProblem(null);
                  }}
                  placeholder={t("ton.adresse@exemple.fr")}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  testID="change-email-input"
                />
              </Field>
              {hasPassword ? (
                <Field label={t("Mot de passe")}>
                  <PasswordInput
                    value={password}
                    onChangeText={(v) => {
                      setPassword(v);
                      setProblem(null);
                    }}
                    placeholder={t("Ton mot de passe actuel")}
                    visible={showPassword}
                    onToggleVisible={() => setShowPassword((v) => !v)}
                    autoComplete="current-password"
                  />
                </Field>
              ) : null}
              {problem ? (
                <Text className="text-footnote text-danger" accessibilityLiveRegion="polite">
                  {problem}
                </Text>
              ) : (
                <Text className="text-footnote text-muted">
                  {t("On t'envoie un lien à la nouvelle adresse : rien ne change tant que tu ne l'as pas ouvert.")}
                </Text>
              )}
            </View>
            <View className="px-5 pb-2 pt-6">
              <PrimaryButton label={sending ? t("Un instant…") : t("Envoyer le lien")} disabled={sending} onPress={submit} />
            </View>
          </>
        )}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
