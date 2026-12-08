import { t } from "@/i18n";

/**
 * Palettes de couleur prédéfinies — choix dans Profil → Apparence, cf.
 * ThemeProvider.tsx. Chaque palette redéfinit les 9 rôles sémantiques
 * "de marque" (primary/accent/highlight/background/surface/text/textMuted/
 * textOnPrimary/border) ; success/warning/danger restent volontairement
 * identiques dans toutes les palettes (le rouge d'alerte ne doit pas changer
 * de sens juste parce que le thème change) — seule leur luminosité suit le
 * mode, cf. statusColorsFor.
 *
 * Limite connue : seules les classes Tailwind (bg-primary, text-accent…)
 * suivent le thème en direct, via les variables CSS injectées par
 * ThemeProvider. Les teintes d'icônes définies dans les *_META à portée de
 * module (ex: EXPENSE_META dans agenda/meta.ts) restent figées sur la palette
 * Marine — accents secondaires/décoratifs, pas la couleur de marque
 * perçue de l'app.
 */
export type ThemeId = "indigo-lin" | "marine" | "bordeaux" | "paturage" | "ardoise" | "coucher-de-soleil" | "lavande";

/** Les 9 rôles qui varient réellement d'une palette à l'autre. */
export type PaletteColors = {
  primary: string;
  accent: string;
  highlight: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  border: string;
};

/** Forme complète retournée par useThemeColors() : palette active +
 * success/warning/danger (constants entre toutes les palettes, cf.
 * STATUS_COLORS plus bas) — une API à un seul objet, comme l'ancien export
 * statique `colors` de theme/colors.ts. */
export type ThemeColors = PaletteColors & {
  success: string;
  warning: string;
  danger: string;
  /** Texte ou icône posé SUR une couleur d'état (coche d'une séance faite,
   * « Supprimer » du balayage) : blanc en clair, presque noir en sombre. */
  textOnStatus: string;
  /** Lien et petit texte d'action (« Voir tout », « Modifier »), cf. linkColorFor. */
  link: string;
};

export const THEME_ORDER: ThemeId[] = ["indigo-lin", "marine", "bordeaux", "paturage", "ardoise", "coucher-de-soleil", "lavande"];

export const THEME_LABELS: Record<ThemeId, string> = {
  "indigo-lin": t("Indigo Lin"),
  marine: t("Marine"),
  bordeaux: t("Bordeaux"),
  paturage: t("Pâturage"),
  ardoise: t("Ardoise"),
  "coucher-de-soleil": t("Coucher de soleil"),
  lavande: t("Lavande"),
};

export const PALETTES: Record<ThemeId, PaletteColors> = {
  // Charte « Indigo Lin » (Design/DESIGN.md, palette par défaut depuis la
  // 1.4.0) : fond lin, cartes blanches, indigo pour les actions, terracotta
  // pour l'accent. Deux écarts à la charte, pour l'AA (palettes.test) :
  // terracotta #b4532f au lieu de #d96b43 (3,2:1 sur le lin) et texte
  // secondaire #6f675f au lieu de #8a8178 (3,6:1).
  "indigo-lin": {
    primary: "#231b6b",
    accent: "#b4532f",
    highlight: "#e9e8f0",
    background: "#faf6f2",
    surface: "#ffffff",
    text: "#2d3a3a",
    textMuted: "#6f675f",
    textOnPrimary: "#ffffff",
    border: "#f0e4d8",
  },
  marine: {
    primary: "#274c77",
    accent: "#6096ba",
    highlight: "#a3cef1",
    background: "#e7ecef",
    surface: "#ffffff",
    text: "#274c77",
    textMuted: "#6a6b68",
    textOnPrimary: "#ffffff",
    border: "#d7dfe4",
  },
  bordeaux: {
    primary: "#6b2737",
    accent: "#b5495b",
    highlight: "#f0dbe0",
    background: "#f7eef0",
    surface: "#ffffff",
    text: "#4a1c28",
    textMuted: "#7e676c",
    textOnPrimary: "#ffffff",
    border: "#e8d5d9",
  },
  paturage: {
    primary: "#2f5233",
    accent: "#6b9b5e",
    highlight: "#d9e8cf",
    background: "#eef3e9",
    surface: "#ffffff",
    text: "#24391f",
    textMuted: "#677160",
    textOnPrimary: "#ffffff",
    border: "#dbe5d3",
  },
  ardoise: {
    primary: "#2e3440",
    accent: "#5e7ba0",
    highlight: "#dbe3ec",
    background: "#eceff3",
    surface: "#ffffff",
    text: "#232830",
    textMuted: "#656d79",
    textOnPrimary: "#ffffff",
    border: "#dde2e8",
  },
  "coucher-de-soleil": {
    primary: "#b5502e",
    accent: "#e0925a",
    highlight: "#fbe3d1",
    background: "#fbf1e8",
    surface: "#ffffff",
    text: "#5c2c17",
    textMuted: "#7e6b5c",
    textOnPrimary: "#ffffff",
    border: "#f0ded0",
  },
  lavande: {
    primary: "#5b4b8a",
    accent: "#9583c9",
    highlight: "#e6def5",
    background: "#f4f1fa",
    surface: "#ffffff",
    text: "#362a54",
    textMuted: "#736890",
    textOnPrimary: "#ffffff",
    border: "#e3ddf0",
  },
};

/**
 * Variantes sombres, une par palette. Mêmes rôles, mêmes teintes : le
 * cavalier qui a choisi « Bordeaux » le retrouve la nuit.
 *
 * `primary` y est plus clair qu'en mode clair : il sert à la fois de fond
 * (boutons, en-tête de l'Accueil, avec du texte blanc) et de couleur de texte
 * (liens, titres) sur une surface foncée — la teinte claire d'origine serait
 * illisible sur fond sombre, la teinte foncée d'origine aussi. Le texte
 * principal, lui, devient un blanc légèrement teinté. Les deux usages
 * s'opposent (4,5:1 des deux côtés est impossible) : chaque `primary` est
 * placé au point d'équilibre, environ 4:1 pour le texte blanc dessus comme
 * pour lui-même sur une carte sombre.
 */
export const DARK_PALETTES: Record<ThemeId, PaletteColors> = {
  // Option A « Écurie de nuit » : espresso chaud plutôt que noir ou violet.
  // Bouton clair à texte foncé (seule palette ainsi) ; pervenche décalée
  // vers le bleu (#a0a8ff au lieu de #a39bff) pour ne pas tirer au violet.
  "indigo-lin": {
    primary: "#a0a8ff",
    accent: "#eb8a62",
    highlight: "#312c36",
    background: "#161311",
    surface: "#221d1a",
    text: "#f3ede6",
    textMuted: "#a89e93",
    textOnPrimary: "#161311",
    border: "#352e29",
  },
  marine: {
    primary: "#4a82bd",
    accent: "#7fb0d4",
    highlight: "#172b43",
    background: "#0e1621",
    surface: "#18222f",
    text: "#e6edf4",
    textMuted: "#8f9bab",
    textOnPrimary: "#ffffff",
    border: "#2a3646",
  },
  bordeaux: {
    primary: "#bd5e76",
    accent: "#d4778a",
    highlight: "#3a1f27",
    background: "#160e11",
    surface: "#22171b",
    text: "#f3e6e9",
    textMuted: "#a8949a",
    textOnPrimary: "#ffffff",
    border: "#3a2a2f",
  },
  paturage: {
    primary: "#4c8c54",
    accent: "#8fbf80",
    highlight: "#1f3322",
    background: "#0e140e",
    surface: "#182118",
    text: "#e5efe1",
    textMuted: "#92a08b",
    textOnPrimary: "#ffffff",
    border: "#2b3a2b",
  },
  ardoise: {
    primary: "#6c7e9a",
    accent: "#8aa6cc",
    highlight: "#232c39",
    background: "#0f1115",
    surface: "#1a1d23",
    text: "#e6e9ee",
    textMuted: "#8f97a3",
    textOnPrimary: "#ffffff",
    border: "#2c313a",
  },
  "coucher-de-soleil": {
    primary: "#c85d33",
    accent: "#eba876",
    highlight: "#3a2216",
    background: "#17100b",
    surface: "#241912",
    text: "#f6e8de",
    textMuted: "#ab9584",
    textOnPrimary: "#ffffff",
    border: "#3d2c21",
  },
  lavande: {
    primary: "#8270c0",
    accent: "#ad9ee0",
    highlight: "#2a2340",
    background: "#110f18",
    surface: "#1c1926",
    text: "#ece8f6",
    textMuted: "#9b92b3",
    textOnPrimary: "#ffffff",
    border: "#322c45",
  },
};

export type ColorScheme = "light" | "dark";

export function paletteFor(id: ThemeId, scheme: ColorScheme): PaletteColors {
  return scheme === "dark" ? DARK_PALETTES[id] : PALETTES[id];
}

/** success/warning/danger : constants, cf. commentaire de tête. */
/** Couleurs d'état. Elles gardent leur sens dans toutes les palettes, mais
 * changent de luminosité avec le mode : surtout utilisées en texte (badges
 * sur fond /15, montants, alertes), elles visent 4,5:1 en clair ; en sombre,
 * plus claires, elles équilibrent texte sur carte sombre et icône blanche
 * sur fond plein (case cochée). Garder en phase avec tokens.cjs (mode clair). */
export const STATUS_COLORS = {
  success: "#2b744f",
  warning: "#935c1a",
  danger: "#ab4a38",
};

export const DARK_STATUS_COLORS: typeof STATUS_COLORS = {
  success: "#3faa74",
  warning: "#d48526",
  danger: "#d18274",
};

export function statusColorsFor(scheme: ColorScheme): typeof STATUS_COLORS {
  return scheme === "dark" ? DARK_STATUS_COLORS : STATUS_COLORS;
}

/** Couleur du texte posé sur success/warning/danger. En sombre, ces couleurs
 * sont éclaircies pour rester lisibles sur fond foncé : le blanc n'y faisait
 * plus que 2,9:1 (coche d'une séance faite, balayage « Supprimer »). */
export function onStatusColorFor(scheme: ColorScheme): string {
  return scheme === "dark" ? "#111418" : "#ffffff";
}

/**
 * Couleur des liens et du petit texte d'action. Aucune nouvelle teinte : un
 * rôle qui choisit, selon le mode, celle de la palette qui reste lisible.
 * En clair, `accent` ne faisait que 2,5 à 4,4:1 sur carte blanche dans cinq
 * palettes sur six (« Voir tout », « Modifier » sous le seuil AA de 4,5:1) :
 * le lien prend `primary`. En sombre, c'est l'inverse — `primary` est réglé
 * vers 4:1 pour porter du texte blanc, `accent` dépasse 5,5:1 — le lien
 * prend `accent`.
 */
export function linkColorFor(p: PaletteColors, scheme: ColorScheme): string {
  // Indigo Lin sombre : primary est assez clair pour du texte (bouton clair
  // à texte foncé), le lien garde la couleur des actions, comme en clair.
  if (scheme === "dark" && contrastRatio(p.primary, p.surface) < 4.5) return p.accent;
  return p.primary;
}

function relativeLuminance(hex: string): number {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Couleurs de catégorie (charte Indigo Lin) : même sens dans toute l'app
 * (planning, journal, filtres, pastilles), quelle que soit la palette. En
 * icône ou en pastille pleine, jamais en fond de texte blanc (le jaune n'y
 * fait que 2:1). */
export const CATEGORY_COLORS = {
  seance: "#5e9e6e",
  soin: "#3d6fd1",
  journal: "#e3b341",
  repos: "#a99be0",
  planning: "#e58a4e",
};

export const DARK_CATEGORY_COLORS: typeof CATEGORY_COLORS = {
  seance: "#74b985",
  soin: "#6e95ea",
  journal: "#edc45e",
  repos: "#bbaef0",
  planning: "#f09d63",
};

export function categoryColorsFor(scheme: ColorScheme): typeof CATEGORY_COLORS {
  return scheme === "dark" ? DARK_CATEGORY_COLORS : CATEGORY_COLORS;
}

export const DEFAULT_THEME: ThemeId = "indigo-lin";

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Séparateur virgule, pas espace : tailwind.config.js compose
  // `rgba(var(--x), opacity)` pour les classes avec opacité (bg-primary/15…)
  // — `rgba(39 76 119, 0.5)` (espaces) n'est pas du CSS valide, seul
  // `rgba(39, 76, 119, 0.5)` (tout en virgules) l'est.
  return `${r}, ${g}, ${b}`;
}

/** Construit l'objet de variables CSS (format "R, G, B" attendu par les
 * classes Tailwind `rgba(var(--x), opacity)` / `rgb(var(--x))`, cf.
 * tailwind.config.js) pour une palette donnée — consommé par ThemeProvider
 * via `vars()`. */
export function cssVarsForTheme(id: ThemeId, scheme: ColorScheme = "light"): Record<string, string> {
  const p = paletteFor(id, scheme);
  const status = statusColorsFor(scheme);
  return {
    "--color-primary": hexToRgbTriplet(p.primary),
    "--color-accent": hexToRgbTriplet(p.accent),
    "--color-highlight": hexToRgbTriplet(p.highlight),
    "--color-background": hexToRgbTriplet(p.background),
    "--color-surface": hexToRgbTriplet(p.surface),
    "--color-text": hexToRgbTriplet(p.text),
    "--color-text-muted": hexToRgbTriplet(p.textMuted),
    "--color-text-on-primary": hexToRgbTriplet(p.textOnPrimary),
    "--color-border": hexToRgbTriplet(p.border),
    "--color-success": hexToRgbTriplet(status.success),
    "--color-warning": hexToRgbTriplet(status.warning),
    "--color-danger": hexToRgbTriplet(status.danger),
    "--color-text-on-status": hexToRgbTriplet(onStatusColorFor(scheme)),
    "--color-link": hexToRgbTriplet(linkColorFor(p, scheme)),
    ...Object.fromEntries(
      Object.entries(categoryColorsFor(scheme)).map(([k, v]) => [`--color-cat-${k}`, hexToRgbTriplet(v)])
    ),
  };
}
