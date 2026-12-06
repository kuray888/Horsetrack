// Passe les TEXTES des lignes demo_store_* en français ou en anglais, pour que
// les captures de chaque langue ne mélangent pas les deux (lancé avant la
// prise de captures : LANG=en node patch-lang.mjs). Ne touche que demo_store_*.
import { readFileSync } from "node:fs";
import { login, rest } from "./sb.mjs";
const ids = JSON.parse(readFileSync(new URL("./demo-ids.json", import.meta.url), "utf8"));
const T = {
  fr: {
    journal: ["Super séance, il a sauté avec de la légèreté.", "Belle balade en forêt, il est resté calme et attentif.", "Progrès nets dans les transitions."],
    appts: [["Rappel vaccin grippe", "Clinique vétérinaire"], ["Vermifuge", "Écurie"], ["Concours à Fontainebleau", "Fontainebleau"], ["Contrôle dentaire", "Écurie"]],
  },
  en: {
    journal: ["Great session, he jumped so lightly.", "Lovely hack in the woods, he stayed calm and focused.", "Clear progress in the transitions."],
    appts: [["Flu booster", "Vet clinic"], ["Worming", "Yard"], ["Show at Fontainebleau", "Fontainebleau"], ["Dental check-up", "Yard"]],
  },
}[process.env.LANG_TO ?? "en"];
const { token } = await login();
for (const [i, id] of ids.journal_entries.entries()) await rest(token, "PATCH", `journal_entries?id=eq.${id}&id=like.demo_store_*`, { notes: T.journal[i] });
for (const [i, id] of ids.appointments.entries()) await rest(token, "PATCH", `appointments?id=eq.${id}&id=like.demo_store_*`, { title: T.appts[i][0], location: T.appts[i][1] });
console.log("textes", process.env.LANG_TO ?? "en", ":", ids.journal_entries.length, "souvenirs,", ids.appointments.length, "rendez-vous");
