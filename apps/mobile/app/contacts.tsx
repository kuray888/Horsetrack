import { useState } from "react";
import { Alert, Linking, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { Field } from "@/components/Field";
import { ChipSelect } from "@/components/FormChips";
import { PrimaryButton } from "@/components/onboarding";
import { useThemeColors } from "@/theme/ThemeProvider";
import { deleteContact, saveContact, useContacts } from "@/extras/store";
import { telUrl, type Contact, type ContactRole } from "@/extras/model";
import { CONTACT_ROLES, roleMeta } from "@/extras/contactRoles";
import { mapsUrl, nextVisitFor } from "@/extras/nextVisit";
import { useAgenda } from "@/agenda/store";
import { formatDate } from "@/lib/dateFormat";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { ModalHeader } from "@/components/ModalHeader";
import { useDiscardGuard } from "@/components/useDiscardGuard";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

type Draft = { id?: string; name: string; role: ContactRole; phone: string; email: string; notes: string; address: string };
const EMPTY: Draft = { name: "", role: "veto", phone: "", email: "", notes: "", address: "" };

/**
 * Carnet de contacts : véto, maréchal, ostéo, coach… Un toucher pour appeler.
 * Les rendez-vous retrouvent le bon contact (cf. extras/model.ts
 * contactForAppointment) et proposent l'appel directement.
 */
export default function ContactsScreen() {
  const colors = useThemeColors();
  const contacts = useContacts();
  const { appointments } = useAgenda();
  const now = new Date();
  const [draft, setDraft] = useState<Draft | null>(null);
  // Fiche telle qu'ouverte, pour savoir si la saisie a changé (fermer la
  // fenêtre demande alors confirmation, cf. useDiscardGuard).
  const [draftStart, setDraftStart] = useState<string | null>(null);
  if (draft && draftStart === null) setDraftStart(JSON.stringify(draft));
  if (!draft && draftStart !== null) setDraftStart(null);
  useDiscardGuard(draft !== null && draftStart !== null && JSON.stringify(draft) !== draftStart);

  const sorted = [...contacts].sort(
    (a, b) =>
      CONTACT_ROLES.findIndex((r) => r.value === a.role) - CONTACT_ROLES.findIndex((r) => r.value === b.role) ||
      a.name.localeCompare(b.name)
  );

  function handleSave() {
    if (!draft || !draft.name.trim()) return;
    saveContact({
      id: draft.id,
      name: draft.name.trim(),
      role: draft.role,
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      notes: draft.notes.trim(),
      address: draft.address.trim(),
    });
    setDraft(null);
  }

  function confirmDelete(contact: Contact) {
    Alert.alert(t("Supprimer {name} ?", { name: contact.name }), undefined, [
      { text: t("Annuler"), style: "cancel" },
      {
        text: t("Supprimer"),
        style: "destructive",
        onPress: () => {
          deleteContact(contact.id);
          setDraft(null);
        },
      },
    ]);
  }

  return (
    <Screen>
      <FadeInView>
        <ModalHeader title={t("Mes contacts")} titleAccent={t("contacts")} subtitle={t("Véto, maréchal, ostéo, coach : un toucher pour appeler.")} />
      </FadeInView>

      {draft ? (
        <FadeInView>
          <View className={`${CARD} gap-4`}>
            <Text className="text-subhead font-bold uppercase tracking-wide text-link">
              {draft.id ? t("Modifier le contact") : t("Nouveau contact")}
            </Text>
            <Field label={t("Métier")}>
              <ChipSelect
                options={CONTACT_ROLES.map((r) => ({ value: r.value, label: r.label, icon: r.icon }))}
                value={draft.role}
                onChange={(role) => setDraft({ ...draft, role })}
              />
            </Field>
            <Field label={t("Nom")}>
              <TextInput
                className={INPUT}
                value={draft.name}
                onChangeText={(name) => setDraft({ ...draft, name })}
                placeholder={t("Ex : Dr Martin")}
                placeholderTextColor={colors.textMuted}
                maxLength={80}
              />
            </Field>
            <Field label={t("Téléphone")}>
              <TextInput
                className={INPUT}
                value={draft.phone}
                onChangeText={(phone) => setDraft({ ...draft, phone })}
                placeholder="06 12 34 56 78"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={30}
              />
            </Field>
            <Field label={t("Adresse (optionnel)")}>
              <TextInput
                className={INPUT}
                value={draft.address}
                onChangeText={(address) => setDraft({ ...draft, address })}
                placeholder={t("Ex : 12 rue du Haras, 49400 Saumur")}
                placeholderTextColor={colors.textMuted}
                maxLength={200}
              />
            </Field>
            <Field label={t("Email (optionnel)")}>
              <TextInput
                className={INPUT}
                value={draft.email}
                onChangeText={(email) => setDraft({ ...draft, email })}
                placeholder={t("Email")}
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={120}
              />
            </Field>
            <Field label={t("Notes (optionnel)")}>
              <TextInput
                className={INPUT}
                value={draft.notes}
                onChangeText={(notes) => setDraft({ ...draft, notes })}
                placeholder={t("Ex : urgences le week-end, cabinet à Saumur")}
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={300}
              />
            </Field>
            <PrimaryButton label={t("Enregistrer")} onPress={handleSave} disabled={!draft.name.trim()} />
            <View className="flex-row justify-center gap-6">
              <TouchableOpacity accessibilityRole="button" onPress={() => setDraft(null)}>
                <Text className="text-subhead font-semibold text-muted">{t("Annuler")}</Text>
              </TouchableOpacity>
              {draft.id ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    const c = contacts.find((x) => x.id === draft.id);
                    if (c) confirmDelete(c);
                  }}
                >
                  <Text className="text-subhead font-semibold text-danger">{t("Supprimer")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </FadeInView>
      ) : (
        <FadeInView>
          <TouchableOpacity
            className={`${CARD} flex-row items-center gap-3`}
            accessibilityRole="button"
            onPress={() => setDraft(EMPTY)}
          >
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-highlight">
              <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
            </View>
            <Text className="text-body font-semibold text-primary">{t("Ajouter un contact")}</Text>
          </TouchableOpacity>
        </FadeInView>
      )}

      {sorted.length === 0 && !draft ? (
        <Text className="text-center text-subhead text-muted">
          {t("Ajoute ton véto et ton maréchal : tes rendez-vous proposeront de les appeler d'un toucher.")}
        </Text>
      ) : null}

      {sorted.map((c, i) => {
        const meta = roleMeta(c.role);
        const tel = telUrl(c.phone);
        const route = mapsUrl(c.address ?? "");
        const next = nextVisitFor(c, contacts, appointments, now);
        return (
          <FadeInView key={c.id} delay={Math.min(i, 8) * 30}>
            <View className={`${CARD} gap-3`}>
              <TouchableOpacity
                className="flex-row items-center gap-3"
                accessibilityRole="button"
                accessibilityLabel={t("{name}, {role}. Modifier", { name: c.name, role: meta.label })}
                onPress={() => setDraft({ id: c.id, name: c.name, role: c.role, phone: c.phone, email: c.email, notes: c.notes, address: c.address ?? "" })}
              >
                <View className="h-10 w-10 items-center justify-center rounded-2xl bg-highlight">
                  <MaterialCommunityIcons name={meta.icon} size={20} color={colors.primary} />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-body font-semibold text-text">{c.name}</Text>
                  <Text className="text-footnote text-muted">
                    {meta.label}
                    {c.notes ? ` · ${c.notes}` : ""}
                  </Text>
                </View>
              </TouchableOpacity>
              {c.address ? <Text className="text-footnote text-muted">{c.address}</Text> : null}
              {next ? (
                <Text className={`text-footnote ${next.overdue ? "font-semibold text-warning" : "text-muted"}`}>
                  {next.overdue
                    ? t("Dernière visite le {d} : une visite est à prévoir.", { d: formatDate(next.last) })
                    : t("Dernière visite le {d} : la suivante est conseillée vers le {s}.", { d: formatDate(next.last), s: formatDate(next.suggested) })}
                </Text>
              ) : null}
              {tel || c.email || route ? (
                <View className="flex-row gap-2">
                  {tel ? (
                    <TouchableOpacity
                      className="flex-1 flex-row items-center justify-center gap-2 rounded-card bg-primary p-3"
                      accessibilityRole="button"
                      accessibilityLabel={t("Appeler {name}", { name: c.name })}
                      onPress={() => void Linking.openURL(tel)}
                    >
                      <MaterialCommunityIcons name="phone" size={16} color={colors.textOnPrimary} />
                      <Text className="text-subhead font-bold text-on-primary">{t("Appeler")}</Text>
                    </TouchableOpacity>
                  ) : null}
                  {route ? (
                    <TouchableOpacity
                      className="flex-1 flex-row items-center justify-center gap-2 rounded-card border border-border p-3"
                      accessibilityRole="button"
                      accessibilityLabel={t("Itinéraire vers {name}", { name: c.name })}
                      onPress={() => {
                        hapticTap();
                        track("contact_route_opened");
                        void Linking.openURL(route);
                      }}
                    >
                      <MaterialCommunityIcons name="map-marker-outline" size={16} color={colors.text} />
                      <Text className="text-subhead font-semibold text-text">{t("Itinéraire")}</Text>
                    </TouchableOpacity>
                  ) : null}
                  {c.email ? (
                    <TouchableOpacity
                      className="flex-1 flex-row items-center justify-center gap-2 rounded-card border border-border p-3"
                      accessibilityRole="button"
                      accessibilityLabel={t("Écrire à {name}", { name: c.name })}
                      onPress={() => void Linking.openURL(`mailto:${encodeURIComponent(c.email)}`)}
                    >
                      <MaterialCommunityIcons name="email-outline" size={16} color={colors.text} />
                      <Text className="text-subhead font-semibold text-text">{t("Email")}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          </FadeInView>
        );
      })}
    </Screen>
  );
}
