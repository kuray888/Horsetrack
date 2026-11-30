/* Généré : dessins du cheval vivant (assets/living), humeur × robe. */
import type { CoatArt, HorseMood, NeoCoat } from "@/horses/livingHorse";
import { NEO_FILES } from "@/horses/neoArtIndex";
import { neoArtKey } from "@/horses/neoArtKey";

export const LIVING_ART: Record<HorseMood, Record<CoatArt, number>> = {
  rayonnant: {
    bai: require("../../assets/living/rayonnant_bai.png"),
    bai_brun: require("../../assets/living/rayonnant_bai_brun.png"),
    alezan: require("../../assets/living/rayonnant_alezan.png"),
    noir: require("../../assets/living/rayonnant_noir.png"),
    gris: require("../../assets/living/rayonnant_gris.png"),
    isabelle: require("../../assets/living/rayonnant_isabelle.png"),
    palomino: require("../../assets/living/rayonnant_palomino.png"),
  },
  content: {
    bai: require("../../assets/living/content_bai.png"),
    bai_brun: require("../../assets/living/content_bai_brun.png"),
    alezan: require("../../assets/living/content_alezan.png"),
    noir: require("../../assets/living/content_noir.png"),
    gris: require("../../assets/living/content_gris.png"),
    isabelle: require("../../assets/living/content_isabelle.png"),
    palomino: require("../../assets/living/content_palomino.png"),
  },
  calme: {
    bai: require("../../assets/living/calme_bai.png"),
    bai_brun: require("../../assets/living/calme_bai_brun.png"),
    alezan: require("../../assets/living/calme_alezan.png"),
    noir: require("../../assets/living/calme_noir.png"),
    gris: require("../../assets/living/calme_gris.png"),
    isabelle: require("../../assets/living/calme_isabelle.png"),
    palomino: require("../../assets/living/calme_palomino.png"),
  },
  attend: {
    bai: require("../../assets/living/attend_bai.png"),
    bai_brun: require("../../assets/living/attend_bai_brun.png"),
    alezan: require("../../assets/living/attend_alezan.png"),
    noir: require("../../assets/living/attend_noir.png"),
    gris: require("../../assets/living/attend_gris.png"),
    isabelle: require("../../assets/living/attend_isabelle.png"),
    palomino: require("../../assets/living/attend_palomino.png"),
  },
};

/** Illustrations « néo » de l'index généré (cf. horses/neoArtKey.ts). */
const NEO_KEYS: ReadonlySet<string> = new Set(Object.keys(NEO_FILES));

/** Dessin, fond assorti et proportions (largeur / hauteur) à afficher. */
export function neoArt(mood: HorseMood, coat: NeoCoat): { art: number; backdrop: number; ratio: number } | null {
  const key = neoArtKey(NEO_KEYS, mood, coat);
  return key ? NEO_FILES[key] : null;
}
