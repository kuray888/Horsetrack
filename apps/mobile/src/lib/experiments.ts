import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { setSuperProperty, track } from "@/lib/analytics";
import { pickVariant } from "@/lib/experimentsLogic";

/**
 * Tests A/B d'interface (textes, mises en page, ordre des écrans), sans SDK :
 * la variante est tirée sur l'appareil (cf. pickVariant), puis
 *   - `experiment_exposed` est envoyé la première fois qu'elle est lue ;
 *   - chaque événement suivant porte `$feature/<clé>` = variante, la
 *     propriété que PostHog Experiments lit pour comparer les tunnels.
 *
 * Les PRIX ne se testent pas ici : Apple facture le produit acheté, et le
 * paywall affiche toujours le prix du store. Un test de prix se monte dans
 * RevenueCat Experiments (offres différentes servies à chaque moitié), que
 * l'app suit déjà sans mise à jour puisqu'elle lit `offerings.current`.
 *
 * Usage : déclarer l'expérience dans EXPERIMENTS, puis
 * `const v = variant("paywall_cta")` dans le composant. Une expérience
 * `enabled: false` renvoie toujours sa première variante (le témoin) et
 * n'envoie rien — on livre le code éteint, on l'allume dans une version.
 */
type ExperimentDef = {
  variants: readonly [string, ...string[]];
  /** Parts relatives, une par variante ; égales si absent. */
  weights?: readonly number[];
  enabled: boolean;
};

export const EXPERIMENTS = {
  // Exemple — à copier pour une vraie expérience :
  // paywall_cta: { variants: ["control", "trial_first"], enabled: false },

  /** Paywall « focused » (cf. skill paywalls) : photo du cheval en grand en
   * tête, 3 bénéfices au lieu de 4 pour que les formules remontent, bouton à
   * la première personne (« Démarrer mon essai gratuit »). Prix, essai,
   * mentions légales et sortie gratuite identiques au témoin. À juger sur
   * paywall_viewed → purchase_completed, par placement. Terminé en 1.3.2 :
   * remplacé pour tous par le paywall v2 (photo ronde, « Ce que Premium
   * change pour … », frise compacte), qui ne lit plus cette variante.
   * Événements v2 : `paywall_version: "v2"` sur paywall_viewed. */
  paywall_layout: { variants: ["control", "focused"], enabled: false },

  /** Annuel seul au premier coup d'œil, le mensuel derrière « Voir toutes
   * les formules » (cas publié par RevenueCat : +15 à 20 % d'annuel). Prix,
   * essai et mentions identiques au témoin. Éteint : à allumer quand
   * `paywall_layout` est tranché (deux tests à la fois diluent les chiffres
   * à notre volume). À juger sur purchase_completed et la part d'annuel. */
  paywall_plans: { variants: ["control", "annual_first"], enabled: false },

  /** Preuve sociale sur le paywall : « ★★★★★ 5,0 · 15 avis sur l'App
   * Store », note réelle lue en direct (lib/storeRating.ts), sous le titre.
   * Éteint : un seul test à la fois à notre volume (après paywall_layout).
   * À juger sur paywall_viewed → purchase_completed. */
  paywall_social_proof: { variants: ["control", "rating"], enabled: false },

  /** Notification « presque au palier » (cf. progress/nearGoalNudgeLogic.ts) :
   * une par semaine au plus, positive, seulement si les notifications sont
   * déjà autorisées. Témoin : aucune. À juger sur la rétention J7/J30
   * (app_opened) et le défi du mois atteint, par variante. */
  near_goal_nudge: { variants: ["control", "nudge"], enabled: true },

  /** Onboarding (1.4.0) : un écran « À quel rythme bouge {cheval} ? » juste
   * après son nom, un toucher (charge de travail du cheval = objectif
   * « Bouger » de « La semaine de … »). Effet IKEA : un peu plus
   * d'investissement, sans friction (« Passer »). Témoin : le parcours
   * actuel. À juger sur onboarding_completed et la rétention J7/J30. */
  onboarding_rhythm: { variants: ["control", "rhythm"], enabled: true },

  /** Onboarding court (décision du 2026-12-13) : ni robe ni « Qu'est-ce que tu
   * veux suivre ? » (les besoins restent vides, comme après « Passer ») ;
   * reste discipline, cheval, son état, tes jours, ton objectif, première
   * action. Mêmes `stepId` que le témoin. ÉTEINT : à allumer dans une
   * version, seul avec onboarding_rhythm (neutre tant que le coach est
   * allumé). À juger depuis « result » : onboarding_completed puis
   * purchase_completed, par variante. */
  onboarding_short: { variants: ["control", "short"], enabled: false },
} as const satisfies Record<string, ExperimentDef>;

export type ExperimentKey = keyof typeof EXPERIMENTS;
type Variant<K extends ExperimentKey> = (typeof EXPERIMENTS)[K]["variants"][number];

/** Identifiant d'appareil propre aux expériences, jamais effacé à la
 * déconnexion (contrairement à l'anonyme analytics) : un cavalier qui
 * crée son compte au milieu de l'onboarding garde sa variante. */
const UNIT_KEY = "experiment_unit_v1";
let unitId: string | null = null;
const exposed = new Set<string>();

function getUnitId(): string {
  if (unitId) return unitId;
  try {
    unitId = SecureStore.getItem(UNIT_KEY);
    if (!unitId) {
      unitId = Crypto.randomUUID();
      SecureStore.setItem(UNIT_KEY, unitId);
    }
  } catch {
    // Trousseau indisponible : variante stable pour cette session seulement.
    unitId = unitId ?? Crypto.randomUUID();
  }
  return unitId;
}

/** Variante de cet appareil pour l'expérience `key` (lecture synchrone,
 * utilisable directement dans un rendu). */
export function variant<K extends ExperimentKey>(key: K): Variant<K> {
  const def: ExperimentDef = EXPERIMENTS[key];
  if (!def.enabled) return def.variants[0] as Variant<K>;
  const v = pickVariant(key, getUnitId(), def.variants, def.weights);
  if (!exposed.has(key)) {
    exposed.add(key);
    setSuperProperty(`$feature/${key}`, v);
    track("experiment_exposed", { experiment: key, variant: v });
  }
  return v as Variant<K>;
}
