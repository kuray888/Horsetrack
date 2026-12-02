import { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { Image } from "@/components/AppImage";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton, SingleSelect, MultiSelectChips } from "@/components/onboarding";
import { colors } from "@/theme/colors";
import { DropdownField } from "@/components/DropdownField";
import { BreedField } from "@/components/BreedField";
import { InjuryHistoryField, type InjuryEntry } from "@/components/InjuryHistoryField";
import { Field } from "@/components/Field";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import {
  DISCIPLINES,
  HEALTH_CONDITIONS,
  HORSE_FITNESS_LEVELS,
  HORSE_LEVELS,
  HORSE_SEXES,
  HORSE_TEMPERAMENTS,
  HORSE_TRAITS,
  HORSE_WORKLOADS,
  REST_DAY_ACTIVITIES,
} from "@/onboarding/options";
import type { Injury, NewHorse } from "@/horses/store";
import { chooseAndPersistImage } from "@/lib/imagePicker";
import { toggleHealthCondition } from "@/horses/healthConditions";
import { generateInjuryId } from "@/horses/injuries";
import { CoatField } from "@/components/CoatField";
import type { Discipline, HorseFitnessLevel, HorseLevel, HorseSex, HorseWorkload } from "@/onboarding/store";
import { t as tr } from "@/i18n";
import { KeyboardAvoider } from "@/components/KeyboardAvoider";
import { ModalHeader } from "@/components/ModalHeader";
import { useDiscardGuard } from "@/components/useDiscardGuard";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

/** Comme NewHorse, mais discipline/niveau pas encore choisis tant que le
 * formulaire d'ajout est vide (l'édition reçoit toujours un Horse complet). */
export type HorseFormDraft = Omit<NewHorse, "discipline" | "level"> & {
  discipline: Discipline | null;
  level: HorseLevel | null;
};

export const EMPTY_HORSE_DRAFT: HorseFormDraft = {
  name: "",
  photoUrl: null,
  birthYear: null,
  sex: null,
  breed: null,
  coat: null,
  heightCm: null,
  weightKg: null,
  discipline: null,
  level: null,
  fitnessLevel: null,
  workload: null,
  strengths: [],
  weaknesses: [],
  temperament: [],
  healthConditions: [],
  restDayActivities: [],
  injuries: [],
};

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/**
 * Formulaire complet d'un cheval — partagé par l'ajout (depuis Profil) et
 * l'édition, pour rester à parité avec l'onboarding sans dupliquer ~15 champs
 * à chaque fois qu'on en ajoute un (cf. l'écart qu'on a dû corriger une fois déjà).
 */
export function HorseForm({
  title,
  initial,
  submitLabel,
  onSubmit,
  onDelete,
}: {
  title: string;
  initial: HorseFormDraft;
  submitLabel: string;
  onSubmit: (horse: NewHorse) => void;
  /** Fourni uniquement en édition (jamais à l'ajout) — affiche un bouton
   * "Supprimer ce cheval" sous le bouton principal. */
  /** Reçoit `leave` : à appeler pour fermer après la suppression (lève la garde de saisie). */
  onDelete?: (leave: (after?: () => void) => void) => void;
}) {
  const currentYear = new Date().getFullYear();

  const [name, setName] = useState(initial.name);
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial.photoUrl);
  const [birthYear, setBirthYear] = useState<number | null>(initial.birthYear);
  const [sex, setSex] = useState<HorseSex | null>(initial.sex);
  const [breed, setBreed] = useState<string | null>(initial.breed);
  const [coat, setCoat] = useState<string | null>(initial.coat);
  const [heightCm, setHeightCm] = useState<number | null>(initial.heightCm);
  const [weightKg, setWeightKg] = useState<number | null>(initial.weightKg);
  const [discipline, setDiscipline] = useState<Discipline | null>(initial.discipline);
  const [level, setLevel] = useState<HorseLevel | null>(initial.level);
  const [fitnessLevel, setFitnessLevel] = useState<HorseFitnessLevel | null>(initial.fitnessLevel);
  const [workload, setWorkload] = useState<HorseWorkload | null>(initial.workload);
  const [strengths, setStrengths] = useState<string[]>(initial.strengths);
  const [weaknesses, setWeaknesses] = useState<string[]>(initial.weaknesses);
  const [temperament, setTemperament] = useState<string[]>(initial.temperament);
  const [healthConditions, setHealthConditions] = useState<string[]>(initial.healthConditions);
  const [restDayActivities, setRestDayActivities] = useState<string[]>(initial.restDayActivities);
  const [injuries, setInjuries] = useState<Injury[]>(initial.injuries);

  // Saisie en cours : comparée à la fiche de départ, champ par champ.
  const current = {
    name, photoUrl, birthYear, sex, breed, coat, heightCm, weightKg, discipline, level,
    fitnessLevel, workload, strengths, weaknesses, temperament, healthConditions, restDayActivities, injuries,
  };
  const dirty = (Object.keys(current) as (keyof typeof current)[]).some(
    (k) => JSON.stringify(current[k] ?? null) !== JSON.stringify(initial[k as keyof HorseFormDraft] ?? null)
  );
  const { leave } = useDiscardGuard(dirty);

  async function pickPhoto() {
    const uri = await chooseAndPersistImage();
    if (uri) setPhotoUrl(uri);
  }

  function submit() {
    if (!discipline || !level) return;
    onSubmit({
      name: name.trim(),
      photoUrl,
      birthYear,
      sex,
      breed,
      coat,
      heightCm,
      weightKg,
      discipline,
      level,
      fitnessLevel,
      workload,
      strengths,
      weaknesses,
      temperament,
      healthConditions,
      restDayActivities,
      injuries,
    });
    leave();
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoider>
        <View className="px-5 pt-2">
          <ModalHeader title={title} />
        </View>

        <ScrollView
          contentContainerClassName="gap-5 px-5 pt-6 pb-4"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center">
            <TouchableOpacity onPress={pickPhoto} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={tr("Choisir une photo du cheval")}>
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={{ width: 96, height: 96, borderRadius: 48 }} contentFit="cover" />
              ) : (
                <View className="h-24 w-24 items-center justify-center rounded-full border border-dashed border-border bg-surface">
                  <MaterialCommunityIcons name="horse-variant" size={28} color={colors.textMuted} />
                </View>
              )}
            </TouchableOpacity>
            {photoUrl ? (
              <View className="mt-2 flex-row items-center gap-4">
                <Text className="text-footnote text-muted">{tr("Changer la photo")}</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={tr("Supprimer la photo")} onPress={() => setPhotoUrl(null)} hitSlop={10}>
                  <Text className="text-footnote font-semibold text-danger">{tr("Supprimer")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text className="mt-2 text-footnote text-muted">{tr("Ajouter une photo")}</Text>
            )}
          </View>

          <Field label={tr("Nom du cheval")}>
            <TextInput
              className={INPUT}
              placeholder={tr("Ex : Quabar des Monts")}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          </Field>

          <Field label={tr("Année de naissance")}>
            <TextInput
              className={INPUT}
              placeholder={tr("Ex : {v}", { v: currentYear - 8 })}
              keyboardType="number-pad"
              maxLength={4}
              value={birthYear ? String(birthYear) : ""}
              onChangeText={(t) => {
                const n = parseInt(t, 10);
                setBirthYear(Number.isNaN(n) ? null : Math.min(n, currentYear));
              }}
            />
          </Field>

          <Field label={tr("Sexe")}>
            <SingleSelect options={HORSE_SEXES} value={sex} onChange={setSex} />
          </Field>

          <BreedField value={breed} onChange={setBreed} />
          <CoatField value={coat} onChange={setCoat} />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Field label={tr("Taille au garrot (cm)")}>
                <TextInput
                  className={INPUT}
                  placeholder={tr("Ex : 165")}
                  keyboardType="number-pad"
                  maxLength={3}
                  value={heightCm ? String(heightCm) : ""}
                  onChangeText={(t) => {
                    const n = parseInt(t, 10);
                    setHeightCm(Number.isNaN(n) ? null : Math.max(1, Math.min(n, 250)));
                  }}
                />
              </Field>
            </View>
            <View className="flex-1">
              <Field label={tr("Poids (kg)")}>
                <TextInput
                  className={INPUT}
                  placeholder={tr("Ex : 550")}
                  keyboardType="number-pad"
                  maxLength={4}
                  value={weightKg ? String(weightKg) : ""}
                  onChangeText={(t) => {
                    const n = parseInt(t, 10);
                    setWeightKg(Number.isNaN(n) ? null : Math.max(1, Math.min(n, 1500)));
                  }}
                />
              </Field>
            </View>
          </View>

          <Field label={tr("Discipline travaillée")}>
            <SingleSelect options={DISCIPLINES} value={discipline} onChange={setDiscipline} />
          </Field>

          <Field label={tr("Niveau du cheval")}>
            <SingleSelect options={HORSE_LEVELS} value={level} onChange={setLevel} />
          </Field>

          <DropdownField
            label={tr("Niveau de forme actuel")}
            options={HORSE_FITNESS_LEVELS}
            value={fitnessLevel}
            onChange={setFitnessLevel}
            placeholder={tr("Sélectionner la forme actuelle")}
          />

          <DropdownField
            label={tr("Charge de travail actuelle")}
            options={HORSE_WORKLOADS}
            value={workload}
            onChange={setWorkload}
            placeholder={tr("Sélectionner la charge de travail")}
          />

          <Field label={tr("Tempérament")}>
            <MultiSelectChips
              options={HORSE_TEMPERAMENTS}
              values={temperament}
              allowCustom
              onToggle={(t) => setTemperament((list) => toggle(list, t))}
            />
          </Field>

          <Field label={tr("Ses points forts")}>
            <MultiSelectChips
              options={HORSE_TRAITS}
              values={strengths}
              allowCustom
              onToggle={(t) => {
                setStrengths((s) => toggle(s, t));
                setWeaknesses((w) => w.filter((x) => x !== t));
              }}
            />
          </Field>

          <Field label={tr("Ses points à travailler")}>
            <MultiSelectChips
              options={HORSE_TRAITS}
              values={weaknesses}
              allowCustom
              onToggle={(t) => {
                setWeaknesses((w) => toggle(w, t));
                setStrengths((s) => s.filter((x) => x !== t));
              }}
            />
          </Field>

          <Field label={tr("Conditions de santé actuelles")}>
            <MultiSelectChips
              options={HEALTH_CONDITIONS}
              values={healthConditions}
              onToggle={(t) => setHealthConditions((list) => toggleHealthCondition(list, t))}
            />
          </Field>

          <InjuryHistoryField
            injuries={injuries.map((i): InjuryEntry => ({ ...i, key: i.id }))}
            onAdd={(entry) => setInjuries((list) => [...list, { ...entry, id: generateInjuryId() }])}
            onRemove={(key) => setInjuries((list) => list.filter((i) => i.id !== key))}
          />

          <Field label={tr("Les jours sans séance, il est plutôt…")}>
            <Text className="text-footnote text-muted">
              {tr("Plusieurs choix possibles : ils tournent d'un jour de repos à l'autre (ex. paddock un jour, box le suivant).")}
            </Text>
            <MultiSelectChips
              options={REST_DAY_ACTIVITIES}
              values={restDayActivities}
              allowCustom
              onToggle={(t) => setRestDayActivities((list) => toggle(list, t))}
            />
          </Field>
        </ScrollView>

        <View className="gap-2 px-5 pb-2 pt-3">
          <PrimaryButton
            label={submitLabel}
            disabled={name.trim().length === 0 || !discipline || !level}
            onPress={submit}
          />
          {onDelete ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => onDelete(leave)} activeOpacity={0.7} className="items-center py-2">
              <Text className="text-subhead font-semibold text-danger">{tr("Supprimer ce cheval")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <PickerOverlaySlot />
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
