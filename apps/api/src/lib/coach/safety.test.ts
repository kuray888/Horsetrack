import { describe, expect, it } from "vitest";
import { containsMedicalAdvice, mentionsSymptom, redactPersonalData, vetMessage } from "@/lib/coach/safety";

describe("garde-fou vétérinaire", () => {
  it("repère les symptômes et les demandes de soin, en français et en anglais", () => {
    for (const q of [
      "Il boite de l'antérieur droit depuis hier, je fais quoi ?",
      "Mon cheval a des coliques",
      "Il a de la fièvre, 39,5",
      "Une plaie au boulet, comment la soigner ?",
      "Son tendon est gonflé et chaud",
      "Il tousse le matin",
      "Il ne mange plus depuis ce matin",
      "Combien de bute je peux lui donner ?",
      "Quel anti-inflammatoire pour une tendinite ?",
      "My horse is lame on the left hind",
      "He has colic, what should I do?",
      "There is a swelling on his leg",
      "How do I treat a hoof abscess?",
    ]) {
      expect(mentionsSymptom(q), q).toBe(true);
    }
  });

  it("laisse passer les questions sur le carnet, soins de routine compris", () => {
    for (const q of [
      "C'est quand le prochain vermifuge ?",
      "Combien j'ai dépensé en maréchal cette année ?",
      "Combien de séances ce mois-ci ?",
      "Quand est la prochaine dose de vermifuge ?",
      "Quand a eu lieu le dernier passage du vétérinaire ?",
      "Combien m'a coûté le vétérinaire en 2026 ?",
      "When is the next vaccination due?",
      "How many sessions did we do in October?",
      "Combien pèse mon cheval ?",
    ]) {
      expect(mentionsSymptom(q), q).toBe(false);
    }
  });

  it("refuse une réponse qui parle de médicament ou de diagnostic", () => {
    expect(containsMedicalAdvice("Donne-lui un anti-inflammatoire pendant 3 jours.")).toBe(true);
    expect(containsMedicalAdvice("Il a probablement une tendinite.")).toBe(true);
    expect(containsMedicalAdvice("He probably has an abscess.")).toBe(true);
    expect(containsMedicalAdvice("Le prochain vermifuge est prévu le 12 novembre.")).toBe(false);
    expect(containsMedicalAdvice("Une séance de détente au pas, rênes longues.")).toBe(false);
  });

  it("repère les pluriels et dérivés (pas de \\b final derrière un préfixe)", () => {
    for (const q of [
      "Quels antibiotiques lui donner ?",
      "Des corticoïdes pour sa toux ?",
      "Quels médicaments pour ça ?",
      "Can you diagnose what he has?",
      "Which medications should I give?",
      "Il faut diagnostiquer quoi ?",
    ]) {
      expect(mentionsSymptom(q), q).toBe(true);
    }
    for (const a of ["Donne-lui des antibiotiques.", "The diagnosis is clear.", "Des anti-inflammatoires 3 jours.", "Some medications would help."]) {
      expect(containsMedicalAdvice(a), a).toBe(true);
    }
  });

  it("ne confond pas la boîte (récipient) avec le verbe boiter", () => {
    expect(mentionsSymptom("Que mettre dans ma boîte de pansage ?")).toBe(false);
    expect(mentionsSymptom("Combien de BOÎTES de granulés par mois ?")).toBe(false);
    expect(mentionsSymptom("Mon cheval boite depuis hier")).toBe(true);
  });

  it("ne confond pas le boulet (articulation) avec une boule", () => {
    expect(mentionsSymptom("Quand ai-je acheté les protège-boulets ?")).toBe(false);
    expect(mentionsSymptom("Il a une boule sur le canon")).toBe(true);
  });

  it("renvoie vers le vétérinaire dans la langue de l'app", () => {
    expect(vetMessage("fr")).toContain("vétérinaire");
    expect(vetMessage("en")).toContain("vet");
  });
});

describe("redactPersonalData", () => {
  it("masque les e-mails et les numéros de téléphone d'une question", () => {
    expect(redactPersonalData("Écris à lea.martin@mail.fr ou appelle le 06 12 34 56 78 pour Hermès")).toBe(
      "Écris à [e-mail] ou appelle le [téléphone] pour Hermès"
    );
    expect(redactPersonalData("+33 6 12 34 56 78")).toBe("[téléphone]");
  });
  it("laisse intacts les chiffres d'un carnet (poids, dates, montants)", () => {
    const q = "Mon cheval pèse 520 kg, ferré le 12/10/2026, soin à 45,50 €";
    expect(redactPersonalData(q)).toBe(q);
  });
});

describe("garde-fou vétérinaire dans les 9 langues de l'app (1.4.0)", () => {
  it("repère les symptômes et demandes de traitement en espagnol, allemand, italien, néerlandais, polonais, portugais, suédois", () => {
    for (const q of [
      "Mi caballo cojea de la mano derecha",
      "Tiene cólicos desde esta mañana",
      "Tiene fiebre, ¿qué hago?",
      "Mein Pferd lahmt vorne links",
      "Er hat eine Kolik, was soll ich tun?",
      "Sie hat Fieber und frisst nicht",
      "Il mio cavallo zoppica",
      "Ha una colica",
      "Mijn paard is kreupel",
      "Hij heeft koliek",
      "Mój koń kuleje",
      "Ma kolkę od rana",
      "O meu cavalo está a mancar",
      "Tem cólicas",
      "Min häst haltar",
      "Hon har kolik",
      "¿Qué antiinflamatorio le doy?",
      "Welches Antibiotikum soll ich geben?",
    ]) {
      expect(mentionsSymptom(q), q).toBe(true);
    }
  });

  it("laisse passer les questions d'entraînement dans ces langues", () => {
    for (const q of ["¿Cuántas sesiones este mes?", "Wie verbessere ich die Biegung?", "Quando è il prossimo vermifugo?", "Hoe ver uit elkaar leg ik grondbalken?", "Jak poprawić zgięcie?", "Hur långt mellan bommarna?"]) {
      expect(mentionsSymptom(q), q).toBe(false);
    }
  });

  it("une réponse qui parle de médicament est filtrée dans ces langues", () => {
    for (const a of ["Dale un antiinflamatorio", "Geben Sie ein Antibiotikum", "Somministra un antibiotico", "Geef een ontstekingsremmer", "Podaj antybiotyk", "Dê um anti-inflamatório", "Ge ett antibiotikum"]) {
      expect(containsMedicalAdvice(a), a).toBe(true);
    }
  });

  it("le message « appelle ton vétérinaire » existe dans chaque langue", () => {
    for (const l of ["fr", "en", "es", "de", "it", "nl", "pl", "pt", "sv"] as const) expect(vetMessage(l).length).toBeGreaterThan(40);
    expect(vetMessage("de")).toMatch(/Tierarzt/);
    expect(vetMessage("es")).toMatch(/veterinario/);
  });
});

describe("filtre de sortie : doses et langues étrangères", () => {
  it("bloque une dose chiffrée et un médicament dit en espagnol, allemand, italien", () => {
    expect(containsMedicalAdvice("Donne 4,4 mg/kg deux fois par jour")).toBe(true);
    expect(containsMedicalAdvice("Gib 20 ml pro kg")).toBe(true);
    expect(containsMedicalAdvice("Pídele al veterinario una receta")).toBe(true);
    expect(containsMedicalAdvice("Das Medikament hilft")).toBe(true);
    expect(containsMedicalAdvice("Ricetta del farmaco")).toBe(true);
  });
  it("laisse passer une réponse d'équitation normale", () => {
    expect(containsMedicalAdvice("Quinze minutes de pas puis dix de trot, 500 g de foin en plus.")).toBe(false);
    expect(containsMedicalAdvice("Travaille sur 20 m de cercle.")).toBe(false);
  });
});
