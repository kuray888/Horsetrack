import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garde-fous du système de design (CLAUDE.md § Design) : ces règles se
 * vérifiaient à la relecture, et dérivaient. Chaque exception est listée avec
 * sa raison ; une nouvelle occurrence fait échouer le test.
 */

const ROOT = path.resolve(__dirname, "../..");

function screenFiles(ext = ".tsx"): { rel: string; src: string }[] {
  const out: { rel: string; src: string }[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(ext) && !e.name.includes(".test.")) {
        out.push({ rel: path.relative(ROOT, p), src: fs.readFileSync(p, "utf8") });
      }
    }
  };
  walk(path.join(ROOT, "app"));
  walk(path.join(ROOT, "src"));
  return out.filter((f) => !f.rel.startsWith("src/theme/"));
}

/** Retire les commentaires : un exemple cité dans un commentaire n'est pas un usage. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

function count(re: RegExp, files = FILES): Map<string, number> {
  const found = new Map<string, number>();
  for (const f of files) {
    const n = code(f.src).match(re)?.length ?? 0;
    if (n > 0) found.set(f.rel, n);
  }
  return found;
}

/** Échoue si un fichier dépasse ce que l'exception autorise. */
function expectWithin(found: Map<string, number>, allowed: Record<string, number>, byDefault = 0) {
  const over = [...found].filter(([file, n]) => n > (allowed[file] ?? byDefault)).map(([file, n]) => `${file} (${n})`);
  expect(over, "Nouvelle occurrence : utiliser un jeton du thème, ou justifier l'exception ici").toEqual([]);
}

const FILES = screenFiles();
/** Logique et données (.ts) : un emoji y finit souvent à l'écran (météo, badges). */
const LOGIC_FILES = screenFiles(".ts").filter((f) => f.rel !== "src/i18n/en.ts");

describe("système de design", () => {
  it("le scan voit bien les écrans", () => {
    expect(FILES.length).toBeGreaterThan(100);
    expect(FILES.some((f) => f.rel === "app/(tabs)/today.tsx")).toBe(true);
  });

  it("aucune couleur hexadécimale ou rgba en dur hors du thème", () => {
    expectWithin(count(/["'`]#[0-9a-fA-F]{3,8}["'`]|rgba?\(\s*\d/g), {
      // Texte blanc et voile noir posés sur la photo du cheval : indépendants du thème.
      "src/horses/components/HorseBanner.tsx": 2,
      // Visionneuse plein écran sur fond noir, comme Photos.
      "app/document-viewer.tsx": 1,
      // Pastille de l'interrupteur iOS : blanche dans toutes les apps.
      "app/(tabs)/profile.tsx": 1,
      // Anneau sur la carte bg-primary : textOnPrimary vaut blanc dans toutes les palettes.
      "app/(tabs)/planning.tsx": 1,
      // Image partagée en story : couleurs de la marque et des allures du tracé,
      // identiques quel que soit le thème choisi.
      "src/rides/components/RideShareCard.tsx": 11,
      // Wrapped en story : couleurs de la marque, l'image partagée est la même
      // pour tout le monde (5 couleurs + voiles blancs de la barre du haut).
      "app/wrapped.tsx": 8,
      // Liseré clair sous le tracé : se lit sur un plan comme sur un satellite, quel que soit le thème.
      "src/rides/components/RideMap.tsx": 1,
    });
  });

  it("aucune couleur Tailwind brute (text-red-500, bg-gray-100…)", () => {
    expectWithin(
      count(/\b(?:text|bg|border)-(?:red|green|blue|gray|slate|zinc|neutral|stone|amber|yellow|lime|emerald|teal|cyan|sky|indigo|violet|purple|fuchsia|pink|rose|orange)-\d{2,3}\b/g),
      {}
    );
    // Noir et blanc seulement pour les voiles et la photo, jamais pour du contenu.
    expectWithin(count(/\b(?:text|bg|border)-(?:white|black)\b/g), {
      "app/document-viewer.tsx": 4,
      "src/agenda/components/JournalVideo.tsx": 1,
      "src/components/PickerOverlay.tsx": 1,
      "src/components/FormSheet.tsx": 1,
      // Voile de l'attente du scan IA, comme celui des feuilles.
      "src/scan/useScanFlow.tsx": 1,
      "src/components/QuickAddSheet.tsx": 1,
      "src/glossary/GlossaryProvider.tsx": 1,
      // Voile derrière la grande carte du flot gagné, comme celui des feuilles.
      "src/today/components/SaveRewardHost.tsx": 1,
      // Voiles derrière la visite d'accueil (écrans, puis Gin sur les onglets), comme celui des feuilles.
      "src/onboarding/components/WelcomeTour.tsx": 2,
      // Texte blanc et voile du crayon sur la photo du cheval.
      "src/horses/components/HorseBanner.tsx": 6,
    });
  });

  it("les textes passent par AppText (DM Sans), pas par le Text de react-native", () => {
    expectWithin(count(/import\s*\{[^}]*\b(Text|TextInput)\b[^}]*\}\s*from\s*["']react-native["']/g), {
      // Le composant lui-même.
      "src/components/AppText.tsx": 1,
    });
  });

  it("les photos passent par AppImage (cache + fondu), pas par l'Image de react-native", () => {
    expectWithin(count(/import\s*\{[^}]*\bImage\b[^}]*\}\s*from\s*["']react-native["']/g), {
      // Logo embarqué dans l'app : aucune photo à mettre en cache.
      "src/components/BrandMark.tsx": 1,
    });
  });

  it("aucun emoji décoratif dans l'interface", () => {
    expectWithin(count(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/gu), {
      // 🐴 dans les messages envoyés à d'autres personnes (partage, invitation,
      // carte de l'année) : texte hors de l'app, gardé volontairement.
      "app/share-horse-modal.tsx": 1,
      "src/horses/store.tsx": 2,
    });
  });

  it("aucun emoji servant d'icône dans la logique (.ts)", () => {
    expectWithin(count(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/gu, LOGIC_FILES), {
      // Ressenti du journal et réactions du fil : choisis par l'utilisateur, c'est du contenu.
      "src/agenda/meta.ts": 4,
      "src/community/model.ts": 4,
      // Textes envoyés hors de l'app (partage, notifications) : gardés volontairement.
      "src/horses/milestones.ts": 28,
      "src/horses/shareHorseText.ts": 6,
      "src/lib/notifications.ts": 2,
      "src/lib/progress.ts": 1,
      "src/lib/sync/horses.ts": 1,
    });
  });

  it("aucun texte en text-accent : les liens passent par text-link", () => {
    // accent sous le seuil AA en clair dans 5 palettes sur 6 (cf. linkColorFor).
    // Exception : le mot en italique d'un titre (charte Indigo Lin,
    // font-display-italic) ; AA dans la palette par défaut, et le nom du
    // cheval figure aussi sur sa photo juste à côté.
    expectWithin(count(/\btext-accent\b/g), {
      "src/today/components/TodayHeader.tsx": 1,
      // AccentTitle (mot en italique) et sur-titre des étapes, en gras.
      "src/components/onboarding.tsx": 1,
      "src/components/AccentTitle.tsx": 1,
      // « Premium » en italique dans le titre du paywall.
      "src/components/PaywallView.tsx": 1,
      "app/(onboarding)/welcome.tsx": 1,
      // Aperçu de la palette (Profil > Apparence) : titre à mot en italique.
      "app/(tabs)/profile.tsx": 1,
      // « La semaine de *Floy* » : le nom du cheval en italique.
      "src/today/components/WeekCard.tsx": 1,
    });
  });

  it("un seul text-3xl par écran", () => {
    const found = count(/\btext-3xl\b/g);
    expectWithin(found, {
    }, 1);
    // ScreenTitle porte déjà le text-3xl de l'écran.
    const withTitle = FILES.filter((f) => /<ScreenTitle\b/.test(f.src) && /\btext-3xl\b/.test(code(f.src)));
    expect(withTitle.map((f) => f.rel)).toEqual([]);
  });

  it("grille 4/8 : les valeurs « entre-deux » ne peuvent que diminuer", () => {
    // gap-1.5, p-3.5, mt-2.5… : à corriger quand on retouche l'écran.
    // Baisser ce plafond à chaque correction ; ne jamais le monter.
    const PLAFOND = 39;
    const total = [...count(/\b(?:gap|gap-x|gap-y|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(?:0\.5|1\.5|2\.5|3\.5)\b/g).values()].reduce(
      (a, b) => a + b,
      0
    );
    expect(total).toBeLessThanOrEqual(PLAFOND);
  });

  it("icônes : 16, 20, 24 ou 28 pt — les autres tailles ne peuvent que diminuer", () => {
    // 1.4.0 : 128 ramenées sur l’échelle (15/17 → 16, 18 → 20, 22 → 24…) ; restent les très petites (11 à 14) et les illustrations. À ramener sur l’échelle
    // quand on retouche l'écran. Baisser ce plafond, ne jamais le monter.
    const PLAFOND = 21;
    const total = [...count(/<MaterialCommunityIcons\b[^>]*\bsize=\{(?!16\}|20\}|24\}|28\})\d+\}/g).values()].reduce(
      (a, b) => a + b,
      0
    );
    expect(total).toBeLessThanOrEqual(PLAFOND);
  });

  it("typographie : seulement les tailles de l'échelle (11, 13, 15, 17, 20, 24, 28, 34)", () => {
    // text-caption 11, text-footnote 13, text-subhead 15, text-body 17,
    // text-xl / text-title3 20, text-title2 24, text-title1 28, text-large 34
    // (cf. tailwind.config.js). Les tailles par défaut de Tailwind (12, 14,
    // 16, 18, 24) sont interdites.
    expectWithin(count(/\btext-(?:xs|sm|base|lg|2xl)\b(?!-)/g), {});
  });

  it("typographie : plus de tailles en pixels arbitraires (text-[15px]…), les jetons de l'échelle", () => {
    expectWithin(count(/\btext-\[\d+px\]/g), {});
  });
});
