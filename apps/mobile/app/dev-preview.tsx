import { useState } from "react";
import { ScrollView, View } from "react-native";
import type { GestureKind } from "@/horses/gestures";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { HorseMilestonesCard } from "@/horses/components/HorseMilestonesCard";
import { WeekRecapCard } from "@/today/components/TodayCards";
import { LivingHorseView } from "@/horses/components/LivingHorseCard";
import { EmptyIllustration } from "@/components/EmptyIllustration";
import { DraggableTodoList } from "@/todos/components/DraggableTodoList";

/**
 * Aperçu de composants avec des données de démonstration, pour les vérifier
 * sur le simulateur sans compte connecté (développement seulement : dans un
 * build, la route renvoie à l'accueil). horsetrack://dev-preview
 */
/** Humeur de démonstration (les champs non précisés). */
const R = { mood: "calme", streakWeeks: 0, daysSinceActivity: null, gestureToday: false, jokerHolding: false } as const;

export default function DevPreview() {
  const [demoGesture, setDemoGesture] = useState<GestureKind | null>(null);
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
        {/* Cheval vivant : les 4 humeurs, dans 4 robes (cf. horses/livingHorse.ts). */}
        <LivingHorseView name="Ulysse" coat="bai" team result={{ ...R, mood: "rayonnant", streakWeeks: 5, daysSinceActivity: 0 }} onPlan={() => {}} />
        <LivingHorseView
          name="Tornado"
          coat="gris"
          result={{ ...R, mood: "content", streakWeeks: 1, daysSinceActivity: 1 }}
          bravo={{ id: "b", userId: "u", horseId: "demo", targetType: "session", targetId: "s", others: 1, name: "Marie", dismiss: () => {} }}
          onPlan={() => {}}
        />
        <LivingHorseView
          name="Ulysse"
          coat="alezan"
          gesture={demoGesture}
          result={demoGesture ? { ...R, mood: "content", streakWeeks: 2, daysSinceActivity: 3, gestureToday: true } : { ...R, mood: "calme", streakWeeks: 2, daysSinceActivity: 3 }}
          onGesture={setDemoGesture}
          onPlan={() => {}}
          onChooseCoat={() => {}}
        />
        <LivingHorseView name="Domino" coat="pie" result={{ ...R, mood: "content", streakWeeks: 3, daysSinceActivity: 0 }} onGesture={() => {}} />
        <LivingHorseView name="Câline" coat="noir" result={{ ...R, mood: "attend", streakWeeks: 4, daysSinceActivity: 6, jokerHolding: true }} onGesture={() => {}} onPlan={() => {}} />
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
    </SafeAreaView>
  );
}
