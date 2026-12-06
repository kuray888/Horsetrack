/**
 * Couleurs sémantiques pilotées par variables CSS (cf. src/theme/palettes.ts
 * + ThemeProvider.tsx, qui les injecte via `vars()` NativeWind) : chaque
 * palette choisie dans Profil → Apparence redéfinit ces variables, donc
 * chaque classe ci-dessous (bg-primary, text-accent…) suit le thème actif en
 * direct, sans recompilation. Format Tailwind standard "opacité + variable
 * RGB" — la variable stocke "R, G, B" (virgules : `rgba(var(--x), 0.5)`
 * n'est du CSS valide qu'avec des composantes séparées par des virgules, pas
 * des espaces), cf. cssVarsForTheme.
 */
const { colors: tokens } = require("./src/theme/tokens.cjs");

function themed(varName) {
  return ({ opacityValue }) =>
    opacityValue !== undefined ? `rgba(var(${varName}), ${opacityValue})` : `rgb(var(${varName}))`;
}

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: themed("--color-primary"),
        accent: themed("--color-accent"),
        highlight: themed("--color-highlight"),
        background: themed("--color-background"),
        surface: themed("--color-surface"),
        text: themed("--color-text"),
        textMuted: themed("--color-text-muted"),
        textOnPrimary: themed("--color-text-on-primary"),
        border: themed("--color-border"),
        success: themed("--color-success"),
        warning: themed("--color-warning"),
        danger: themed("--color-danger"),
        // alias kebab-case pour les classes (text-muted, text-on-primary…)
        muted: themed("--color-text-muted"),
        "on-primary": themed("--color-text-on-primary"),
        // Texte posé sur bg-success / bg-warning / bg-danger (blanc en clair, foncé en sombre).
        "on-status": themed("--color-text-on-status"),
        // Liens et petit texte d'action : primary en clair, accent en sombre
        // (cf. linkColorFor). Pour du texte, jamais text-accent.
        link: themed("--color-link"),
        // Catégories (charte Indigo Lin) : même couleur pour la même chose
        // partout (planning, journal, filtres) ; clair/sombre via palettes.ts.
        "cat-seance": themed("--color-cat-seance"),
        "cat-soin": themed("--color-cat-soin"),
        "cat-journal": themed("--color-cat-journal"),
        "cat-repos": themed("--color-cat-repos"),
        "cat-planning": themed("--color-cat-planning"),
        // Carte du cheval vivant : fond nuit fixe, quelle que soit la palette.
        night: tokens.night,
        "on-night": tokens.onNight,
        "on-night-muted": tokens.onNightMuted,
        "night-accent": tokens.nightAccent,
      },
      // Police d'affichage (charte Indigo Lin) : Fraunces SemiBold pour les
      // titres et les chiffres clés, chargée dans app/_layout.tsx ; corps en
      // DM Sans. Ne jamais combiner font-display avec font-bold : Fraunces
      // n'est chargée qu'en SemiBold.
      // `display-italic` : le mot mis en avant d'un titre (« Bonsoir *Camille* »).
      fontFamily: {
        // Corps de texte : DM Sans par son nom de famille (iOS choisit la
        // graisse), appliqué par défaut par components/AppText.tsx.
        sans: ["DM Sans"],
        display: ["Fraunces_600SemiBold"],
        "display-bold": ["Fraunces_600SemiBold"],
        "display-italic": ["Fraunces_600SemiBold_Italic"],
      },
      // Échelle typographique de l'app (CLAUDE.md § Design : 11 / 13 / 15 /
      // 17 / 20 / 24 / 28 / 34, celle d'iOS). Les tailles par défaut de
      // Tailwind text-xs/sm/base/lg/2xl sont interdites (designRules.test.ts).
      fontSize: {
        caption: "11px",
        footnote: "13px",
        subhead: "15px",
        body: "17px",
        title3: "20px",
        // Titres de sous-écrans (ModalHeader, SubScreenHeader, AccentTitle « 2xl »).
        title2: "24px",
        title1: "28px",
        large: "34px",
      },
      borderRadius: {
        // Cartes : 26 pt (charte Indigo Lin). Boutons : rounded-full (pilule).
        card: "26px",
        // Champs de saisie et sélecteurs : un rectangle arrondi plutôt qu'une
        // pilule (un champ de plusieurs lignes à 26 pt ressemble à une bulle).
        field: "16px",
      },
      boxShadow: {
        // Ombre douce teintée indigo (charte Indigo Lin : rayon 20, y 10),
        // fixe (les ombres RN ne suivent pas les variables CSS) et discrète
        // (8 %) pour rester correcte avec toutes les palettes et en sombre.
        card: "0px 10px 20px rgba(35, 27, 107, 0.08)",
      },
    },
  },
  plugins: [],
};
