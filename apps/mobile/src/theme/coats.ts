import { neoCoatArt, type NeoCoat } from "@/horses/livingHorse";

/**
 * Médaillon du cheval sans photo (décision du 2026-12-08 : plus de dessin
 * par robe) : son initiale sur la couleur de sa robe. Des couleurs de robe,
 * les mêmes dans toutes les palettes, comme les métaux (theme/medals.ts) ;
 * `fg` est la couleur de l'initiale, contraste AA vérifié (coats.test.ts).
 */
export const COAT_COLORS: Record<NeoCoat, { bg: string; fg: string }> = {
  bai: { bg: "#8a4b2a", fg: "#fdf6ee" },
  bai_brun: { bg: "#4e2c1c", fg: "#fdf6ee" },
  alezan: { bg: "#a84f27", fg: "#fff8f0" },
  alezan_crins_laves: { bg: "#a95529", fg: "#fff8f0" },
  gris: { bg: "#c4c0ba", fg: "#2b2622" },
  gris_pommele: { bg: "#aeaba6", fg: "#221e1b" },
  noir: { bg: "#2a2624", fg: "#f4efe8" },
  isabelle: { bg: "#d9b98a", fg: "#3a2a18" },
  palomino: { bg: "#e2c27a", fg: "#3a2a12" },
  pie: { bg: "#6f4f3c", fg: "#fdf6ee" },
  appaloosa: { bg: "#cdc5b9", fg: "#3a2e26" },
  rouan: { bg: "#7d6460", fg: "#fdf6ee" },
};

/** Couleurs du médaillon pour une robe saisie en texte libre. */
export function coatColors(coat: string | null | undefined): { bg: string; fg: string } {
  return COAT_COLORS[neoCoatArt(coat)];
}

/** Initiale du nom du cheval, ou null s'il n'a pas de lettre. */
export function horseInitial(name: string): string | null {
  const m = name.trim().match(/\p{L}/u);
  return m ? m[0].toLocaleUpperCase("fr") : null;
}
