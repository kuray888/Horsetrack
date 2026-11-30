/* Généré : dessins du cheval vivant (assets/living), humeur × robe. */
import type { CoatArt, HorseMood, NeoCoat } from "@/horses/livingHorse";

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

/** Illustrations « néo » (décision du 2026-11-30) : une pose par robe pour
 * l'instant, fond nuit incrusté (= colors.night) ; les 4 humeurs viendront
 * en poses dédiées. */
export const NEO_ART: Record<NeoCoat, number> = {
  bai: require("../../assets/living/neo/bai.jpg"),
  bai_brun: require("../../assets/living/neo/bai_brun.jpg"),
  alezan: require("../../assets/living/neo/alezan.jpg"),
  alezan_crins_laves: require("../../assets/living/neo/alezan_crins_laves.jpg"),
  noir: require("../../assets/living/neo/noir.jpg"),
  gris: require("../../assets/living/neo/gris.jpg"),
  gris_pommele: require("../../assets/living/neo/gris_pommele.jpg"),
  isabelle: require("../../assets/living/neo/isabelle.jpg"),
  palomino: require("../../assets/living/neo/palomino.jpg"),
  pie: require("../../assets/living/neo/pie.jpg"),
  appaloosa: require("../../assets/living/neo/appaloosa.jpg"),
  rouan: require("../../assets/living/neo/rouan.jpg"),
};

/** Fond de la carte : une bande prise au bord de CHAQUE dessin, étirée.
 * Une image et non une couleur : iOS ne rend pas un aplat et une photo de
 * la même façon (l'aplat sortait plus clair, le dessin se voyait dans un
 * cadre), et le fond varie un peu d'une robe à l'autre. */
export const NEO_BACKDROP: Record<NeoCoat, number> = {
  bai: require("../../assets/living/neo/fonds/bai.jpg"),
  bai_brun: require("../../assets/living/neo/fonds/bai_brun.jpg"),
  alezan: require("../../assets/living/neo/fonds/alezan.jpg"),
  alezan_crins_laves: require("../../assets/living/neo/fonds/alezan_crins_laves.jpg"),
  noir: require("../../assets/living/neo/fonds/noir.jpg"),
  gris: require("../../assets/living/neo/fonds/gris.jpg"),
  gris_pommele: require("../../assets/living/neo/fonds/gris_pommele.jpg"),
  isabelle: require("../../assets/living/neo/fonds/isabelle.jpg"),
  palomino: require("../../assets/living/neo/fonds/palomino.jpg"),
  pie: require("../../assets/living/neo/fonds/pie.jpg"),
  appaloosa: require("../../assets/living/neo/fonds/appaloosa.jpg"),
  rouan: require("../../assets/living/neo/fonds/rouan.jpg"),
};

/** Proportions des illustrations « néo » (largeur / hauteur). */
export const NEO_ART_RATIO = 640 / 795;
