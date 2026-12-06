// Données de démonstration pour les captures App Store (compte lealilou).
// Tous les identifiants commencent par demo_store_ ; unseed.mjs les supprime.
// Les dates sont RELATIVES à aujourd'hui (refonte du 2026-12-03) : l'Accueil
// montre une séance aujourd'hui, des soins à venir, un budget du mois en cours.
import { writeFileSync } from "node:fs";
import { login, rest } from "./sb.mjs";
const F = "hmquurwfvfbuqoy", G = "hmtsrg9ujo325s9"; // Floy De Tus, Gin Tonic De Laume
const naive = (iso) => iso.replace(/\.\d+Z$/, ""); // les dates de la base sont sans fuseau
const today = new Date();
/** Minuit local, `n` jours après aujourd'hui (n négatif : avant). */
const rel = (n) => naive(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n).toISOString());
/** Minuit local du jour `d` du mois courant décalé de `m` mois (m négatif : avant). */
const monthDay = (m, d) => naive(new Date(today.getFullYear(), today.getMonth() + m, d).toISOString());
const now = naive(new Date().toISOString());
let n = 0; const id = (k) => `demo_store_${k}${++n}`;

const sessions = [
  [F, "CSO", 0, "17h30", 60, "medium", "Gymnastique sur barres au sol, puis un petit enchaînement.", false],
  [F, "DRESSAGE", 1, "18h00", 45, "low", "Pas et trot, transitions et cercles.", false],
  [G, "LONGE", 2, "17h00", 30, "low", "Détente à la longe, travail des deux mains.", false],
  [F, "BALADE", 3, "16h00", 60, "low", "Sortie en forêt avec Léa.", false],
  [F, "CSO", 4, "10h30", 60, "high", "Parcours à 1,10 m.", false],
  [G, "DRESSAGE", 5, "11h00", 45, "medium", "Travail latéral, épaule en dedans.", false],
  [F, "CSO", -1, "17h00", 60, "medium", "Très en forme, il a sauté avec de la légèreté.", true],
  [F, "DRESSAGE", -2, "18h00", 45, "medium", "Bon travail de décontraction.", true],
  [F, "BALADE", -3, "16h00", 60, "low", "Balade au pas et au trot, il était détendu.", true],
  [G, "DRESSAGE", -4, "17h00", 45, "medium", "Belles transitions.", true],
  [F, "CSO", -5, "17h30", 60, "medium", "Barres au sol puis un petit croisillon.", true],
].map(([horseId, activityType, off, time, durationMinutes, intensity, notes, completed]) => ({
  id: id("s"), horseId, activityType, date: rel(off), time, durationMinutes, intensity, notes, completed, updatedAt: now,
}));

const appointments = [
  [F, "VACCINATION", "Rappel vaccin grippe", 10, "09h00", "Clinique vétérinaire", "1d"],
  [G, "VERMIFUGE", "Vermifuge", 6, "08h00", "Écurie", "1d"],
  [F, "CONCOURS", "Concours à Fontainebleau", 18, "09h00", "Fontainebleau", "1d"],
  [F, "DENTISTE", "Contrôle dentaire", 25, "14h00", "Écurie", "1w"],
].map(([horseId, type, title, off, time, location, reminder]) => ({
  id: id("a"), horseId, type, title, date: rel(off), time, location, notes: "", reminder, updatedAt: now,
}));

// Budget : mois en cours, mois précédent, mois d'avant (le mois en cours est
// celui que montre l'écran Budget).
const expenses = [
  [F, "PENSION", 450, 0, 1, "Pension du mois", true],
  [F, "ALIMENTATION", 62, 0, 2, "Granulés et foin", true],
  [F, "VETO", 85, 0, 2, "Visite de contrôle", false],
  [G, "MARECHAL", 95, 0, 1, "Ferrure", false],
  [F, "PENSION", 450, -1, 2, "Pension du mois dernier", true],
  [F, "MARECHAL", 95, -1, 12, "Ferrure", true],
  [F, "COACHING", 60, -1, 20, "Cours particulier", true],
  [F, "TRANSPORT", 40, -1, 28, "Van pour le concours", true],
  [F, "PENSION", 450, -2, 2, "Pension d'il y a deux mois", true],
  [F, "DENTISTE", 70, -2, 15, "Soin dentaire", true],
  [F, "COMPLEMENTS", 38, -2, 22, "Compléments minéraux", true],
].map(([horseId, category, amount, m, d, notes, isPaid]) => ({
  id: id("e"), horseId, category, amount, currency: "EUR", date: monthDay(m, d), notes, isPaid, updatedAt: now,
}));

const journal = [
  [F, "CSO", "GREAT", -1, "17h00", "Super séance, il a sauté avec de la légèreté.", `${F}/photo.jpg`],
  [F, "BALADE", "GOOD", -3, "16h00", "Belle balade en forêt, il est resté calme et attentif.", `${F}/photo.jpg`],
  [G, "DRESSAGE", "GOOD", -4, "17h00", "Progrès nets dans les transitions.", `${G}/photo.jpg`],
].map(([horseId, activityType, mood, off, time, notes, photoPath]) => ({
  id: id("j"), horseId, activityType, mood, date: rel(off), time, notes, photoPath, updatedAt: now,
}));

const { token } = await login();
const plan = { training_sessions: sessions, appointments, expenses, journal_entries: journal };
const ids = {};
for (const [table, rows] of Object.entries(plan)) {
  await rest(token, "POST", table, rows);
  ids[table] = rows.map((r) => r.id);
  console.log(table, rows.length, "ajoutées");
}
writeFileSync(new URL("./demo-ids.json", import.meta.url), JSON.stringify(ids, null, 2));
