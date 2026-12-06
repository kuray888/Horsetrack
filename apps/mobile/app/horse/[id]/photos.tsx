import { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { GroupLabel } from "@/components/SectionHeader";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { FormSheet } from "@/components/FormSheet";
import { PrimaryButton } from "@/components/onboarding";
import { JournalForm } from "@/agenda/components/JournalForm";
import { useJournalForm } from "@/agenda/hooks/useJournalForm";
import { useAgenda } from "@/agenda/store";
import { useHorses } from "@/horses/store";
import { comparisonPair, gapLabel, photoTimeline, type TimelinePhoto } from "@/horses/photoTimeline";
import { useSubscription } from "@/subscription/store";
import { useFreeTier } from "@/subscription/useFreeTier";
import { splitHistory } from "@/subscription/freeTier";
import { OlderHistoryCard } from "@/subscription/OlderHistoryCard";
import { openPaywall } from "@/subscription/paywall";
import { quickAddAllowed, roleOf } from "@/lib/permissions";
import { chooseAndPersistImage } from "@/lib/imagePicker";
import { formatDate } from "@/lib/dateFormat";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { useThemeColors } from "@/theme/ThemeProvider";
import { LOCALE, t, tc } from "@/i18n";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/**
 * Évolution en photos (1.4.0) : les « photos du jour » du journal de ce
 * cheval, mois après mois, et une comparaison avant / maintenant (toucher une
 * photo la met en « avant », face à la plus récente). Ajouter une photo ouvre
 * le formulaire de souvenir, photo déjà posée ; la photo du jour reste
 * Premium (paywall `journal_photo`), voir ses photos ne l'est jamais. Gratuit
 * resserré : même fenêtre d'historique que le Carnet de vie.
 */
export default function HorsePhotosScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses } = useHorses();
  const horse = horses.find((h) => h.id === id) ?? null;
  const { journal, addJournalEntry, updateJournalEntry } = useAgenda();
  const { isActiveOrTrialing } = useSubscription();
  const freeTier = useFreeTier();

  const all = useMemo(() => (id ? photoTimeline(id, journal) : { photos: [], months: [] }), [id, journal]);
  const { visible: photos, hiddenCount } = splitHistory(
    all.photos,
    (p) => p.date,
    horse && !horse.sharedRole ? freeTier.historyCutoff : null
  );
  const months = useMemo(() => {
    const ids = new Set(photos.map((p) => p.id));
    return all.months.map((m) => ({ ...m, photos: m.photos.filter((p) => ids.has(p.id)) })).filter((m) => m.photos.length > 0);
  }, [all.months, photos]);

  const [chosenId, setChosenId] = useState<string | null>(null);
  const pair = comparisonPair(photos, chosenId);
  const [shownMonths, setShownMonths] = useState(LIST_PAGE_SIZE);

  useEffect(() => {
    track("photo_evolution_viewed", { photos: Math.min(all.photos.length, 50) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canAdd = !!horse && quickAddAllowed(roleOf(horse.sharedRole, horse.sharedFullAccess), "journal");
  const journalForm = useJournalForm({ addJournalEntry, updateJournalEntry, horse, onEditStart: () => {} });

  async function addPhoto() {
    if (!horse) return;
    if (!isActiveOrTrialing) {
      openPaywall("journal_photo", { feature: "photo_evolution", horseId: horse.id });
      return;
    }
    const uri = await chooseAndPersistImage();
    if (!uri) return;
    journalForm.setJournalForm((f) => ({ ...f, photoUri: uri }));
    journalForm.setShowJournalForm(true);
  }

  function choose(photo: TimelinePhoto) {
    hapticSelection();
    animateNextLayout();
    setChosenId(photo.id === chosenId ? null : photo.id);
    track("photo_evolution_compared");
  }

  const name = horse?.name ?? t("ce cheval");

  return (
    <Screen>
      <FadeInView>
        <SubScreenHeader
          title={t("Évolution en photos")}
          titleAccent={tc("photoEvolutionAccent", "photos")}
          subtitle={t("{name}, mois après mois", { name })}
        />
      </FadeInView>

      {pair ? (
        <FadeInView delay={60}>
          <View className={`${CARD} gap-4`}>
            <View className="flex-row gap-3">
              <ComparedPhoto photo={pair.before} label={t("Avant")} />
              <ComparedPhoto photo={pair.after} label={t("Maintenant")} />
            </View>
            <Text className="text-center font-display text-title3 text-text">{gapLabel(pair.before.date, pair.after.date)}</Text>
            <Text className="text-center text-footnote text-muted">
              {t("Touche une photo plus bas pour la comparer à la plus récente.")}
            </Text>
          </View>
        </FadeInView>
      ) : photos.length === 1 ? (
        <FadeInView delay={60}>
          <View className={`${CARD} gap-3`}>
            <Image source={{ uri: photos[0].uri }} style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 20 }} contentFit="cover" />
            <Text className="text-body text-muted">
              {t("Une première photo de {name}. Ajoute-en une le mois prochain, au même endroit : tu verras la différence.", { name })}
            </Text>
          </View>
        </FadeInView>
      ) : (
        <FadeInView delay={60}>
          <View className={`${CARD} items-center gap-3`}>
            <MaterialCommunityIcons name="image-multiple-outline" size={28} color={colors.textMuted} />
            <Text className="text-center text-body text-muted">
              {t("Une photo de temps en temps, au même endroit et sous le même angle, et tu verras {name} changer : état, poil, muscles, sabots.", { name })}
            </Text>
          </View>
        </FadeInView>
      )}

      {canAdd ? (
        <FadeInView delay={90}>
          <PrimaryButton label={t("Ajouter une photo")} onPress={() => void addPhoto()} />
          {!isActiveOrTrialing ? (
            <Text className="mt-2 text-center text-footnote text-muted">{t("La photo du jour fait partie de Premium.")}</Text>
          ) : null}
        </FadeInView>
      ) : null}

      {months.slice(0, shownMonths).map((month, i) => (
        <FadeInView key={month.key} delay={Math.min(120 + i * 40, 240)}>
          <GroupLabel className="mb-2">{month.date.toLocaleDateString(LOCALE, { month: "long", year: "numeric" })}</GroupLabel>
          <View className="flex-row flex-wrap gap-2">
            {month.photos.map((p) => {
              const selected = pair?.before.id === p.id || pair?.after.id === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => choose(p)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={t("Photo du {date}, la comparer à la plus récente", { date: formatDate(p.date) })}
                  accessibilityState={{ selected }}
                  style={{ width: "31.5%", aspectRatio: 3 / 4, borderRadius: 16, borderWidth: 3, borderColor: selected ? colors.primary : "transparent", overflow: "hidden" }}
                >
                  <Image source={{ uri: p.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                </TouchableOpacity>
              );
            })}
          </View>
        </FadeInView>
      ))}
      {months.length > shownMonths ? (
        <ShowMoreButton
          hidden={months.length - shownMonths}
          label={t("Afficher les mois plus anciens")}
          onPress={() => setShownMonths((n) => n + LIST_PAGE_SIZE)}
        />
      ) : null}

      {hiddenCount > 0 ? <OlderHistoryCard hiddenCount={hiddenCount} surface="history" horseId={horse?.id} /> : null}

      <FormSheet visible={journalForm.showJournalForm} kind="journal" title={t("Souvenir")}>
        {journalForm.showJournalForm ? (
          <JournalForm
            show
            form={journalForm.journalForm}
            setForm={journalForm.setJournalForm}
            editingJournalId={null}
            saving={journalForm.savingJournal}
            targetHorseName={horse?.name ?? null}
            onOpen={() => journalForm.setShowJournalForm(true)}
            onCancel={journalForm.cancelJournalForm}
            onSubmit={journalForm.handleSubmitJournalEntry}
            onPickPhoto={journalForm.handlePickJournalPhoto}
          />
        ) : null}
      </FormSheet>
    </Screen>
  );
}

function ComparedPhoto({ photo, label }: { photo: TimelinePhoto; label: string }) {
  return (
    <View className="flex-1 gap-2">
      <Image source={{ uri: photo.uri }} style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 20 }} contentFit="cover" />
      <View>
        <Text className="text-caption font-bold uppercase tracking-wide text-muted">{label}</Text>
        <Text className="text-subhead text-text">{formatDate(photo.date)}</Text>
      </View>
    </View>
  );
}
