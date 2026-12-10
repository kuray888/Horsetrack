import { STATUS_INJURY_TYPE } from "@/onboarding/horseStatus";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EN } from "@/i18n/en";
import { interpolate, translate, translateInContext } from "@/i18n";
import {
  HEALTH_CONDITIONS,
  HORSE_TEMPERAMENTS,
  HORSE_TRAITS,
  INJURY_TYPES,
  OTHER_OPTION,
  REST_DAY_ACTIVITIES,
} from "@/onboarding/options";

const ROOT = path.resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : [];
  });
}

/** Chaînes passées à t() / tr() dans le code (littéraux uniquement). */
function translatedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const re = /\b(?:t|tr)\(\s*("(?:[^"\\]|\\.)*")/g;
  for (const file of [...sourceFiles(path.join(ROOT, "app")), ...sourceFiles(path.join(ROOT, "src"))]) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(re)) keys.set(JSON.parse(m[1]) as string, path.relative(ROOT, file));
    // tc("contexte", "texte") : clé « contexte|texte ».
    for (const m of text.matchAll(/\btc\(\s*("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")/g)) {
      keys.set(`${JSON.parse(m[1]) as string}|${JSON.parse(m[2]) as string}`, path.relative(ROOT, file));
    }
  }
  return keys;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traduction anglaise", () => {
  const keys = translatedKeys();

  it("tc() : même français, anglais selon le contexte", () => {
    expect(translateInContext("fr", "undo", "Annuler")).toBe("Annuler");
    expect(translateInContext("en", "undo", "Annuler")).toBe("Undo");
    expect(translate("en", "Annuler")).toBe("Cancel");
    // Sans entrée de contexte, retombe sur la traduction ordinaire.
    expect(translateInContext("en", "inconnu", "Annuler")).toBe("Cancel");
    expect(keys.get("undo|Annuler")).toBe("src/components/Toast.tsx");
  });

  it("trouve les textes de l'app", () => {
    expect(keys.size).toBeGreaterThan(1000);
  });

  it("chaque texte du code a sa traduction", () => {
    const missing = [...keys].filter(([k]) => !(k in EN)).map(([k, file]) => `${file} : ${JSON.stringify(k)}`);
    expect(missing).toEqual([]);
  });

  // L'anglais peut se passer d'un paramètre (un accord du français, « {v} »
  // pour le « s » d'un participe), jamais en inventer un.
  it("aucune traduction n'utilise un paramètre inconnu", () => {
    const wrong = Object.entries(EN)
      .filter(([fr, en]) => placeholders(en).some((p) => !placeholders(fr).includes(p)))
      .map(([fr, en]) => `${fr} → ${en}`);
    expect(wrong).toEqual([]);
  });

  it("aucune traduction vide ni restée en français par oubli", () => {
    const empty = Object.entries(EN).filter(([, en]) => !en.trim() || /[éèêàçù]/.test(en) && !/Horsetrack|Selle|Pur-sang/.test(en));
    expect(empty.map(([fr]) => fr)).toEqual([]);
  });
});

// Valeurs ENREGISTRÉES en français (identiques pour tous les utilisateurs d'un
// cheval partagé), traduites seulement à l'affichage : t(valeur).
describe("valeurs enregistrées", () => {
  it("ont toutes leur traduction d'affichage", () => {
    const stored = [
      ...HORSE_TRAITS,
      ...REST_DAY_ACTIVITIES,
      ...HORSE_TEMPERAMENTS,
      ...HEALTH_CONDITIONS,
      STATUS_INJURY_TYPE,
      ...INJURY_TYPES.map((i) => i.value).filter((v) => v !== OTHER_OPTION),
    ];
    expect(stored.filter((v) => !(v in EN))).toEqual([]);
  });
});

describe("t()", () => {
  it("remplace les paramètres", () => {
    expect(interpolate("{n} séances avec {name}", { n: 3, name: "Éclair" })).toBe("3 séances avec Éclair");
    expect(interpolate("{inconnu}", {})).toBe("{inconnu}");
  });

  it("anglais si traduit, sinon le français plutôt qu'une clé", () => {
    expect(translate("en", "Annuler")).toBe(EN["Annuler"]);
    expect(translate("en", "texte jamais traduit")).toBe("texte jamais traduit");
    expect(translate("fr", "Annuler")).toBe("Annuler");
  });
});

describe("les 7 autres langues (1.4.0, i18n/locales)", () => {
  const SUFFIX = new Set(["s", "v", "v2", "e", "x"]);
  const named = (s: string) => [...new Set(placeholders(s).filter((p) => !SUFFIX.has(p)))].sort();
  for (const lang of ["es", "de", "it", "nl", "pl", "pt", "sv"] as const) {
    it(`${lang} : chaque texte traduit, mêmes paramètres, même gras`, () => {
      const dict = JSON.parse(readFileSync(path.join(ROOT, `src/i18n/locales/${lang}.json`), "utf8")) as Record<string, string>;
      const missing = Object.keys(EN).filter((k) => !(k in dict));
      expect(missing).toEqual([]);
      for (const [k, v] of Object.entries(dict)) {
        const src = k.includes("|") ? k.slice(k.indexOf("|") + 1) : k;
        expect(named(v), `${lang}: ${k}`).toEqual(named(src));
        expect(v.split("**").length, `${lang}: ${k}`).toBe(src.split("**").length);
      }
    });
  }
  it("la langue choisie s'affiche, et un texte absent retombe sur l'anglais", () => {
    expect(translate("de", "Restaurer mes achats")).toBe("Meine Käufe wiederherstellen");
    expect(translate("es", "Texte qui n'existe nulle part")).toBe("Texte qui n'existe nulle part");
  });
});
