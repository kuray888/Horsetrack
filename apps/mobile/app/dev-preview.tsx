import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { DailyTipCard } from "@/today/components/TodayCards";
import { CoachMascot } from "@/components/CoachMascot";
import { CoachConsentCard } from "@/coach/components/CoachConsentCard";
import { resetTabTipsForDev } from "@/onboarding/tabTipsStore";
import { SafeAreaView } from "react-native-safe-area-context";
import { HorseMilestonesCard } from "@/horses/components/HorseMilestonesCard";
import { WeekRecapCard } from "@/today/components/TodayCards";
import { EmptyIllustration } from "@/components/EmptyIllustration";
import { DraggableTodoList } from "@/todos/components/DraggableTodoList";
import { WeekCard } from "@/today/components/WeekCard";
import { RosetteCard } from "@/progress/components/RosetteCard";
import { FlotWonCard, RewardCardView } from "@/today/components/SaveRewardHost";
import { WeekPlanCard } from "@/coach/components/WeekPlanCard";
import { baseContext } from "@/coach/eval/scenarios";
import { PlanWeekView } from "./plan-week";
import { CareBookCard } from "@/horses/components/CareBookCard";
import { ActivityFeed } from "@/agenda/components/ActivityFeed";
import { weekStampEntries } from "@/today/weekStamps";
import type { Horse } from "@/horses/store";
import type { Appointment, JournalEntry } from "@/agenda/store";
import type { TrainingSession } from "@/sessions/store";

/**
 * Aperçu de composants avec des données de démonstration, pour les vérifier
 * sur le simulateur sans compte connecté (développement seulement : dans un
 * build, la route renvoie à l'accueil). horsetrack://dev-preview
 */

export default function DevPreview() {
  // horsetrack://dev-preview?flot=1 : la grande carte du flot gagné.
  const { flot, coach, tour, tip, mascot, consent } = useLocalSearchParams<{ flot?: string; coach?: string; tour?: string; tip?: string; mascot?: string; consent?: string }>();
  // horsetrack://dev-preview?tour=1 : visite d'accueil et bulles rejouées.
  useEffect(() => {
    if (tour !== "1") return;
    resetTabTipsForDev();
    router.replace("/(tabs)/today");
  }, [tour]);
  const [flotShown, setFlotShown] = useState(flot === "1");
  if (!__DEV__) return <Redirect href="/" />;
  const now = new Date();
  const day = (offset: number, patch: object = {}) => ({
    horseId: "demo",
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 9),
    completed: true,
    durationMinutes: 60,
    activityType: "dressage" as const,
    time: "09:00",
    ...patch,
  });
  const sessions = [
    ...Array.from({ length: 40 }, (_, i) => day(i * 4)),
    ...Array.from({ length: 10 }, (_, i) => day(i * 6 + 1, { activityType: "repos" })),
    day(3, { activityType: "balade", ride: { distanceMeters: 104_000, gps: true }, time: "06:15" }),
  ];
  const appointments = Array.from({ length: 6 }, (_, i) => ({ horseId: "demo", date: day(i * 20).date, type: i === 0 ? "concours" : "marechal" }));
  const journal = Array.from({ length: 12 }, (_, i) => ({ horseId: "demo", date: day(i * 9).date, photoUri: null, weather: i === 2 ? { code: 61 } : null }));
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {/* horsetrack://dev-preview?tip=1 : le conseil du jour (thème, détail, source). */}
        {tip ? <DailyTipCard discipline={null} /> : null}
        {/* horsetrack://dev-preview?consent=1 : l'accord du coach IA. */}
        {consent ? <CoachConsentCard onDecline={() => {}} /> : null}
        {/* horsetrack://dev-preview?mascot=1 : la mascotte du coach, ses humeurs. */}
        {mascot ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
            <CoachMascot size={140} />
            <CoachMascot size={140} mood="happy" talkKey="demo" />
            <CoachMascot size={96} mood="sleepy" />
            <CoachMascot size={48} />
          </View>
        ) : null}
        {/* horsetrack://dev-preview?coach=1 (gratuit) ou ?coach=premium : la semaine préparée. */}
        {coach ? (
          <WeekPlanCard
            horse={{ id: "demo-coach", name: "Ulysse" }}
            ctx={{ ...baseContext({ sessions: [] }), now: new Date() }}
            weekStart={(() => {
              const n = new Date();
              return new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7));
            })()}
            target={4}
            isPremium={coach === "premium"}
            canPlan
            onPlan={() => {}}
          />
        ) : null}
        {/* « La semaine de … » : rien, 2 besoins, les 3. */}
        {/* Rosette de la saison : argent (9 rubans), vitrine, carnet ; puis vide. */}
        <RosetteCard horseId="demo" horseName="Ulysse" sessions={sessions} appointments={appointments} journal={journal} />
        <RosetteCard horseId="demo-vide" horseName="Câline" sessions={[]} appointments={[]} journal={[]} />
        {/* Récompense après saisie (normalement en bas de l'écran). */}
        <View style={{ height: 300 }}>
          <RewardCardView
            kind="session"
            onDone={() => {}}
            content={{
              title: "Séance notée",
              line: "Bouger : c'est fait pour cette semaine",
              fact: "7 séances avec Floy ce mois-ci, 5 h 30 en selle",
              filled: { bouger: true, soigner: true, moment: false },
              justFilled: "bouger",
              celebrate: true,
            }}
          />
        </View>
        {/* « Planifier ma semaine » : à reprendre (et déjà prévu), puis rien. */}
        <PlanWeekView horse={{ id: "demo-plan", name: "Floy" }} sessions={planDemo(now)} now={now} canPlan onPlan={() => {}} onAddOne={() => {}} />
        <PlanWeekView horse={{ id: "demo-plan-0", name: "Câline" }} sessions={[]} now={now} canPlan onPlan={() => {}} onAddOne={() => {}} />
        {/* Carnet de santé « à jour » : prévu, à jour, à reprogrammer, rien. */}
        <CareBookCard
          horseId="demo-care"
          horseName="Floy"
          now={now}
          canAdd
          onAdd={() => {}}
          appointments={
            [
              { id: "c1", horseId: "demo-care", type: "marechal", date: new Date(now.getTime() + 5 * 86_400_000), nextDueDate: null },
              { id: "c2", horseId: "demo-care", type: "vermifuge", date: new Date(now.getTime() - 120 * 86_400_000), nextDueDate: new Date(now.getTime() - 10 * 86_400_000) },
              { id: "c3", horseId: "demo-care", type: "vaccination", date: new Date(now.getTime() - 60 * 86_400_000), nextDueDate: new Date(now.getTime() + 300 * 86_400_000) },
            ] as unknown as Appointment[]
          }
        />
        {/* Tampon « Semaine complète » du Carnet de vie. */}
        <ActivityFeed entries={weekStampEntries([{ weekKey: "2026-11-23", target: 3 }], now)} emptyMessage="" />
        {weekDemo(now).map((d) => (
          <WeekCard key={d.horse.id} {...d} streak={d.streak} jokers={0} now={now} onAction={() => {}} />
        ))}
        {/* « À faire » à glisser (données factices, absentes du store :
            déplacer ne change rien d'enregistré). */}
        <View style={{ borderRadius: 20, backgroundColor: "white", paddingHorizontal: 16, paddingVertical: 8 }}>
          <DraggableTodoList
            todos={["Commander le foin", "Appeler le maréchal", "Laver les tapis", "Renouveler la licence"].map((title, i) => ({
              id: `demo-${i}`,
              title,
              horseIds: [],
              dueDate: i === 1 ? now : null,
              doneAt: null,
              createdAt: now.toISOString(),
              updatedAt: now.toISOString(),
            }))}
            horses={[]}
            now={now}
            showHorses={() => false}
            onDraggingChange={() => {}}
          />
        </View>
        <WeekRecapCard done={2} total={3} streak={9} jokers={1} horseName="Ulysse" />
        {/* États vides illustrés (cf. components/EmptyIllustration.tsx). */}
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          <EmptyIllustration art="journal" size={100} />
          <EmptyIllustration art="planning" size={100} />
          <EmptyIllustration art="soins" size={100} />
        </View>
        <View>
          <HorseMilestonesCard horseId="demo" horseName="Ulysse" sessions={sessions} appointments={appointments} journal={journal} />
        </View>
      </ScrollView>
      {flotShown ? (
        <FlotWonCard
          title="Ulysse a gagné son flot d'argent"
          next="Prochain : le flot d'or, à 12 semaines actives"
          flot={{ tier: 2, ribbons: 8 }}
          horseName="Ulysse"
          onDone={() => setFlotShown(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** Trois semaines de démonstration (données absentes du store). */
function weekDemo(now: Date) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 9);
  const at = (horseId: string, offset: number) => new Date(Math.min(now.getTime() - 60_000, monday.getTime() + offset * 86_400_000));
  const horse = (id: string, name: string, photoUrl: string | null, coat: string) =>
    ({ id, name, photoUrl, coat, workload: "THREE_TO_FOUR", sharedRole: null }) as unknown as Horse;
  const s = (horseId: string, offset: number, activityType = "dressage") =>
    ({ id: `${horseId}-s${offset}`, horseId, date: at(horseId, offset), completed: true, activityType, durationMinutes: 45 }) as unknown as TrainingSession;
  const a = (horseId: string, offset: number) =>
    ({ id: `${horseId}-a`, horseId, date: new Date(now.getTime() + offset * 86_400_000), type: "marechal", nextDueDate: null }) as unknown as Appointment;
  const j = (horseId: string) => ({ id: `${horseId}-j`, horseId, date: at(horseId, 0), notes: "", photoUri: null }) as unknown as JournalEntry;
  return [
    { horse: horse("demo-w0", "Câline", null, "noir"), sessions: [], appointments: [], journal: [], streak: 0 },
    { horse: horse("demo-w1", "Tornado", null, "alezan"), sessions: [s("demo-w1", 0)], appointments: [a("demo-w1", 9)], journal: [j("demo-w1")], streak: 3 },
    {
      horse: horse("demo-w2", "Floy De Tus", "https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?w=300", "bai"),
      sessions: [s("demo-w2", 0), s("demo-w2", 1, "repos"), s("demo-w2", 2)],
      appointments: [a("demo-w2", 5)],
      journal: [j("demo-w2")],
      streak: 12,
    },
  ];
}

/** Semaine passée de démonstration, pour « Planifier ma semaine ». */
function planDemo(now: Date): TrainingSession[] {
  const d = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const s = (id: string, offset: number, activityType: string, time: string, completed = true) =>
    ({ id, horseId: "demo-plan", activityType, customActivityLabel: null, date: d(offset), time, durationMinutes: 45, intensity: "MEDIUM", completed, notes: "" }) as unknown as TrainingSession;
  return [s("p1", -7, "dressage", "18:00"), s("p2", -6, "cso", "10:00"), s("p3", -5, "balade", "14:30"), s("p4", 1, "longe", "17:00", false)];
}
