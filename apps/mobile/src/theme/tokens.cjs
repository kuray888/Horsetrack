/**
 * Source de vérité UNIQUE du design system Horsetrack.
 * Consommé à la fois par `tailwind.config.js` (classes utilitaires) et par
 * `src/theme/colors.ts` (accès JS pour les cas non stylables en className,
 * ex: les props de couleur de react-native-svg).
 *
 * Changer une couleur ici => répercuté partout (className ET code JS).
 * CommonJS car tailwind.config.js tourne sous Node (pas de transpile TS).
 */

// Palette de marque brute
const palette = {
  // Charte « Indigo Lin » (Design/DESIGN.md), mode clair. Les variantes
  // sombres et les autres palettes au choix vivent dans palettes.ts.
  indigo: "#231b6b",
  terracotta: "#b4532f",
  linen: "#faf6f2",
  linenDeep: "#f0e4d8",
  ink: "#2d3a3a",
  // Fond « nuit » des illustrations du cheval vivant (le même que celui
  // incrusté dans les dessins, cf. assets/living/neo).
  night: "#172d4f",
};

const colors = {
  ...palette,

  // Rôles sémantiques
  primary: palette.indigo, // actions principales, onglet actif, anneau de progression
  accent: palette.terracotta, // accent : badges, série, icônes (jamais du texte courant)
  highlight: "#e9e8f0", // fonds légers, états sélectionnés (indigo à 10 %)
  background: palette.linen, // fond d'écran
  surface: "#ffffff", // cartes

  // Texte
  text: palette.ink, // texte courant
  textMuted: "#6f675f", // texte secondaire (5,2:1 sur le lin ; #8a8178 de la charte : 3,6:1)
  textOnPrimary: "#ffffff", // texte sur fond primary
  link: palette.indigo, // liens (cf. linkColorFor)
  border: palette.linenDeep, // bordures discrètes

  // États fonctionnels
  success: "#2b744f",
  warning: "#935c1a",
  danger: "#ab4a38",

  // Catégories (charte Indigo Lin) : séance, soin, journal, repos, planning.
  // Mode clair ; le sombre suit via les variables CSS (cf. palettes.ts).
  catSeance: "#5e9e6e",
  catSoin: "#3d6fd1",
  catJournal: "#e3b341",
  catRepos: "#a99be0",
  catPlanning: "#e58a4e",

  // Carte du cheval vivant : fond nuit FIXE (les dessins le portent), donc
  // indépendant de la palette choisie. Contrastes vérifiés (palettes.test).
  onNight: "#ffffff",
  onNightMuted: "#c9d6e6",
  nightAccent: "#a3cef1",
};

module.exports = { palette, colors };
