/**
 * Logique pure du paywall (textes contextuels, calculs de prix et de dates
 * d'essai) — séparée de PaywallView/revenuecat.ts pour rester testable avec
 * vitest sans runtime natif, comme ./logic.ts.
 */
import type { BillingPeriod } from "./logic";
import { LANG, LOCALE, t as tr, type Lang } from "@/i18n";

/** D'où le paywall a été ouvert — pilote le titre, l'ordre des bénéfices et
 * la propriété `placement` des événements analytics. */
export type PaywallPlacement =
  | "onboarding"
  | "horses"
  | "reminders"
  | "vault"
  | "sharing"
  | "competitions"
  | "budget"
  | "journal_photo"
  | "profile"
  | "trial_ending"
  | "ride_safety"
  | "coach"
  | "scan"
  /** Relance périodique d'un compte gratuit actif (cf. premiumNudgeLogic.ts). */
  | "reminder"
  /** Abonné mensuel invité à passer à l'annuel (carte Premium du Profil). */
  | "annual_upgrade"
  /** Séance en direct (GPS) au-delà de la séance offerte (nouveaux comptes, 1.3.0). */
  | "live_ride"
  /** Meilleur créneau pour monter, sur la météo de l'Accueil (1.3.0). */
  | "weather"
  /** Historique au-delà de 90 jours (gratuit resserré, 1.3.0) et bilan détaillé de l'année (Wrapped, 1.3.2). */
  | "history"
  /** Deuxième objectif (gratuit resserré, 1.3.0). */
  | "goals";

export const PAYWALL_PLACEMENTS: readonly PaywallPlacement[] = [
  "onboarding",
  "horses",
  "reminders",
  "vault",
  "sharing",
  "competitions",
  "budget",
  "journal_photo",
  "profile",
  "trial_ending",
  "ride_safety",
  "coach",
  "reminder",
  "annual_upgrade",
  "live_ride",
  "weather",
  "history",
  "goals",
];

export function parsePlacement(value: unknown): PaywallPlacement {
  return typeof value === "string" && (PAYWALL_PLACEMENTS as readonly string[]).includes(value)
    ? (value as PaywallPlacement)
    : "profile";
}

export type BenefitId =
  | "horses"
  | "reminders"
  | "vault"
  | "sharing"
  | "competitions"
  | "budget"
  | "safety"
  | "coach"
  | "planning"
  | "ride"
  | "weather"
  | "history";

export const BENEFITS: Record<BenefitId, { icon: string; text: string }> = {
  horses: { icon: "horse-variant", text: tr("Tous tes chevaux, sans limite") },
  reminders: { icon: "bell-ring-outline", text: tr("Un rappel avant chaque soin : véto, maréchal, vaccins, dentiste") },
  vault: { icon: "folder-lock-outline", text: tr("Tous tes papiers rangés : ordonnances, factures, carnet de santé") },
  sharing: { icon: "account-multiple-outline", text: tr("Partage avec ta demi-pension, ton coach ou ton groom") },
  competitions: { icon: "trophy-outline", text: tr("Concours détaillés, épreuve par épreuve") },
  budget: { icon: "cash-multiple", text: tr("Budget complet : payé, à régler, répartition") },
  safety: { icon: "shield-account-outline", text: tr("Sécurité en balade : tes proches suivent ta position et sont prévenus si tu ne bouges plus") },
  planning: { icon: "calendar-sync-outline", text: tr("Créneaux réguliers chaque semaine et rapport du mois en PDF") },
  coach: { icon: "lightbulb-on-outline", text: tr("Ton coach : des programmes de plusieurs semaines pour lui, chaque séance détaillée, tes questions sur ton cheval") },
  // La séance en direct est gratuite (décision du 2026-11-13) : Premium
  // n'apporte que son bilan du mois.
  ride: { icon: "map-marker-path", text: tr("Le bilan de tes sorties : kilomètres du mois, allures comparées, records") },
  weather: { icon: "weather-partly-cloudy", text: tr("Le meilleur moment pour monter, chaque jour, d'après la météo") },
  history: { icon: "history", text: tr("Tout l'historique de tes chevaux, et le bilan détaillé de l'année") },
};

const DEFAULT_BENEFIT_ORDER: BenefitId[] = [
  "horses",
  "reminders",
  "coach",
  "ride",
  "vault",
  "sharing",
  "competitions",
  "budget",
  "planning",
  "safety",
  "weather",
  "history",
];

/** Bénéfice à remonter en tête selon le contexte d'ouverture. */
const LEAD_BENEFIT: Partial<Record<PaywallPlacement, BenefitId>> = {
  horses: "horses",
  reminders: "reminders",
  vault: "vault",
  sharing: "sharing",
  competitions: "competitions",
  budget: "budget",
  journal_photo: "vault",
  ride_safety: "safety",
  coach: "coach",
  live_ride: "ride",
  weather: "weather",
  history: "history",
  goals: "history",
};

/** Bénéfices affichés, celui du contexte en premier. `count` limite la liste
 * visible (le reste figure dans le comparatif repliable). `leadOverride` :
 * bénéfice du premier besoin coché à l'onboarding (cf. onboarding/needs.ts),
 * prioritaire sur celui du contexte. */
export function orderedBenefits(placement: PaywallPlacement, count = 4, leadOverride: BenefitId | null = null): BenefitId[] {
  const lead = leadOverride ?? LEAD_BENEFIT[placement];
  const order = lead ? [lead, ...DEFAULT_BENEFIT_ORDER.filter((b) => b !== lead)] : DEFAULT_BENEFIT_ORDER;
  return order.slice(0, count);
}

export type PaywallCopy = { icon: string; title: string; subtitle: string };

/** Titre + sous-titre selon le contexte. `horseNames` : chevaux possédés
 * connus à ce stade (brouillon d'onboarding, ou cheval concerné dans l'app). */
/** Bénéfice en tête du paywall d'onboarding (besoin coché, cf.
 * onboarding/needs.ts) → contexte dont on reprend le titre. Les rappels
 * gardent le titre des soins, déjà celui de l'onboarding. */
const ONBOARDING_LEAD_COPY: Partial<Record<BenefitId, PaywallPlacement>> = {
  competitions: "competitions",
  budget: "budget",
  coach: "coach",
};

/** `feature` : la fonction touchée (openPaywall(…, { feature })). Pour le
 * coach, le titre la reprend : questions, semaine, programme, bilan. */
export function paywallCopy(placement: PaywallPlacement, horseNames: string[] = [], leadBenefit: BenefitId | null = null, feature?: string | null): PaywallCopy {
  const names = horseNames.map((n) => n.trim()).filter(Boolean);
  const first = names[0] ?? tr("ton cheval");
  if (placement === "coach" && feature) {
    const byFeature = coachFeatureCopy(feature, first);
    if (byFeature) return byFeature;
  }
  switch (placement) {
    case "onboarding": {
      if (names.length >= 2) {
        return {
          icon: "horse-variant",
          title: tr("Garde {joinNames} dans ton écurie.", { joinNames: joinNames(names) }),
          subtitle: tr("La version gratuite suit 1 cheval. Premium les suit tous, sans limite."),
        };
      }
      const leadPlacement = leadBenefit ? ONBOARDING_LEAD_COPY[leadBenefit] : undefined;
      if (leadPlacement) return paywallCopy(leadPlacement, names);
      return {
        icon: "bell-ring-outline",
        title: tr("Ne rate plus aucun soin de {first}.", { first: first }),
        subtitle:
          tr("Vaccins, maréchal, véto : Horsetrack te prévient à temps et garde tous ses papiers au même endroit."),
      };
    }
    case "horses":
      return {
        icon: "horse-variant",
        // Le cheval déjà suivi (celui de l'app), jamais le nouveau : son nom
        // n'est pas encore connu quand la limite est touchée.
        title: names.length ? tr("Ajoute un cheval à côté de {first}.", { first }) : tr("Toute ton écurie, au même endroit."),
        subtitle: tr("Ajoute autant de chevaux que tu veux, chacun avec son planning, sa santé et son budget."),
      };
    case "reminders":
      return {
        icon: "bell-ring-outline",
        title: names.length
          ? tr("Laisse Horsetrack se souvenir des rendez-vous de {first}.", { first })
          : tr("Laisse Horsetrack se souvenir du prochain rendez-vous."),
        subtitle: tr("Une notification avant chaque véto, maréchal, vaccin ou dentiste."),
      };
    case "vault":
      return {
        icon: "folder-lock-outline",
        title: names.length
          ? tr("Ordonnances, factures, carnet de {first} : tout est rangé.", { first })
          : tr("Ordonnances, factures, carnet : tout est rangé."),
        subtitle: tr("Retrouve n'importe quel papier en deux secondes, même à l'écurie."),
      };
    case "sharing":
      return {
        icon: "account-multiple-outline",
        title: tr("Partage {v} avec ta demi-pension.", { v: first }),
        subtitle: tr("Ta DP, ton coach ou ton groom retrouvent son planning, ses soins et ses rendez-vous."),
      };
    case "competitions":
      return {
        icon: "trophy-outline",
        title: tr("Prépare chaque épreuve de tes concours."),
        subtitle: tr("Horaires, épreuves et résultats, épreuve par épreuve."),
      };
    case "budget":
      return {
        icon: "cash-multiple",
        title: tr("Sache exactement ce que {first} te coûte.", { first: first }),
        subtitle: tr("Ce qui est payé, ce qui reste à régler, et où part ton budget."),
      };
    case "journal_photo":
      return {
        icon: "camera-outline",
        title: tr("Garde la photo de chaque séance."),
        subtitle: tr("Revois ses progrès mois après mois."),
      };
    case "trial_ending":
      return {
        icon: "star-outline",
        title: tr("Garde Premium après ton essai."),
        subtitle: tr("Tes chevaux, rappels et documents restent exactement comme tu les as laissés."),
      };
    case "coach":
      return {
        icon: "lightbulb-on-outline",
        title: tr("Un coach qui connaît ton cheval."),
        subtitle: tr("Il prépare son programme semaine après semaine d'après ses séances, sa santé et tes concours, et répond à tes questions sur son carnet."),
      };
    case "ride_safety":
      return {
        icon: "shield-account-outline",
        title: tr("Pars en balade, tes proches veillent."),
        subtitle:
          tr("Ils suivent ta position pendant la séance, et sont prévenus par email si tu ne bouges plus ou si ton téléphone ne répond plus."),
      };
    case "reminder":
      return {
        icon: "star-outline",
        title: tr("Va plus loin avec {first}.", { first: first }),
        subtitle: tr("Un rappel avant chaque soin, tous ses papiers rangés, un coach pour tes séances et autant de chevaux que tu veux."),
      };
    case "live_ride":
      return {
        icon: "map-marker-path",
        title: tr("Chaque mois de sorties avec {first}, en chiffres.", { first: first }),
        subtitle: tr("Kilomètres et heures en selle du mois, temps au galop comparé au mois précédent, records. La séance en direct reste gratuite."),
      };
    case "history":
      return {
        icon: "history",
        title: tr("Garde toute l'histoire de {first}.", { first: first }),
        subtitle: tr("Séances, soins et souvenirs de tous les mois, et le bilan détaillé de l'année. Rien n'est effacé : tout réapparaît avec Premium."),
      };
    case "goals":
      return {
        icon: "target",
        title: tr("Fixe-toi tous les objectifs que tu veux."),
        subtitle: tr("La version gratuite suit un objectif à la fois. Premium les suit tous, avec tout l'historique de tes chevaux."),
      };
    case "weather":
      return {
        icon: "weather-partly-cloudy",
        title: tr("Le bon moment pour monter, chaque jour."),
        subtitle: tr("La plus longue plage sèche et sans vent fort de ta journée, d'après la prévision heure par heure."),
      };
    case "annual_upgrade":
      return {
        icon: "calendar-check-outline",
        title: tr("Passe à l'annuel, paie moins."),
        subtitle: tr("Les mêmes fonctionnalités, facturées une fois par an. Le changement passe par ton compte Apple, sans double paiement."),
      };
    case "profile":
    default:
      return {
        icon: "star-outline",
        title: tr("Tout Horsetrack, pour toute ton écurie."),
        subtitle: tr("Rappels, documents, partage et chevaux illimités."),
      };
  }
}

/** « A », « A et B », « A, B et C » ; au-delà de 3 : « A, B et 2 autres ». */
function coachFeatureCopy(feature: string, first: string): PaywallCopy | null {
  switch (feature) {
    case "coach_question":
    case "coach_free_used":
    case "coach_screen":
      return {
        icon: "chat-question-outline",
        title: tr("Toutes tes questions à Gin sur {first}.", { first }),
        subtitle: tr("Jusqu'à 30 questions par mois, des réponses tirées de son carnet, avec leurs sources."),
      };
    case "coach_week":
    case "coach_card":
      return {
        icon: "calendar-week",
        title: tr("Chaque séance de {first}, détaillée par Gin.", { first }),
        subtitle: tr("Les exercices, la durée et le pourquoi de chaque séance de sa semaine."),
      };
    case "coach_program":
      return {
        icon: "trophy-outline",
        title: tr("Toute la préparation de {first}, jusqu'au jour J.", { first }),
        subtitle: tr("Chaque séance de chaque semaine, ajoutée à ton planning en un toucher."),
      };
    // Programmes sans échéance et reprise (décision du 2026-12-11 : la
    // fonction mise en avant) : ce que Premium ajoute vraiment à un bloc.
    case "coach_program_block":
    case "coach_program_start":
    case "coach_program_length":
    case "coach_program_adapt":
    case "coach_program_next":
    case "coach_program_summary":
      return {
        icon: "calendar-star",
        title: tr("Le programme de {first}, semaine après semaine.", { first }),
        subtitle: tr("Chaque séance détaillée et guidée pas à pas, la suite adaptée à ce que vous faites, puis le programme suivant."),
      };
    case "coach_program_brief":
      return {
        icon: "account-edit-outline",
        title: tr("Un programme fait sur mesure pour {first}.", { first }),
        subtitle: tr("Dis à Gin ce que tu veux travailler, avec tes mots : il en fait ton programme, séance après séance."),
      };
    case "coach_summary":
      return {
        icon: "text-box-outline",
        title: tr("Le bilan du mois de {first}, écrit par Gin.", { first }),
        subtitle: tr("Ce qui a avancé, ce qui manque, et ce qu'on prépare pour le mois prochain."),
      };
    default:
      return null;
  }
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return tr("{v} et {v2}", { v: names[0], v2: names[1] });
  if (names.length === 3) return tr("{v}, {v2} et {v3}", { v: names[0], v2: names[1], v3: names[2] });
  return tr("{v}, {v2} et {v3} autres", { v: names[0], v2: names[1], v3: names.length - 2 });
}

// --- Prix -------------------------------------------------------------------

/** Prix de l'abonnement en euros pour la France dans App Store Connect à
 * partir du 1er janvier 2027 (49,99 €/an, 6,99 €/mois ; 39,99 € et 3,99 €
 * avant, prix que gardent les abonnés d'avant). Affichés à la place de ceux
 * du store seulement quand FORCE_EUR_PRICES est actif (il ne l'est pas). */
export const FALLBACK_PRICE: Record<BillingPeriod, { price: number; priceString: string }> = {
  MONTHLY: { price: 6.99, priceString: "6,99 €" },
  ANNUAL: { price: 49.99, priceString: "49,99 €" },
};

/** `true` : affiche toujours les prix en euros (FALLBACK_PRICE), quelle que
 * soit la boutique renvoyée par le store. Désactivé (décision du
 * 2026-09-28) : le paywall affiche le prix de la boutique de chaque client,
 * qui est aussi celui facturé — un client français voit 39,99 €. Seul
 * TestFlight renvoie le catalogue américain (34,99 $), sans effet sur les
 * vrais clients. À n'activer que si l'app est limitée à la zone euro dans App
 * Store Connect : sinon, un compte hors zone euro verrait un prix en euros
 * différent de celui facturé. */
export const FORCE_EUR_PRICES = false;

export const PERIOD_SUFFIX: Record<BillingPeriod, string> = { MONTHLY: "/mois", ANNUAL: "/an" };

/** Prix du store mis en forme en français à partir du montant et du code de
 * devise fournis par Apple/Google (« 3,99 € », « 3,99 $US »), plutôt que du
 * texte déjà formaté par le SDK, dont la mise en forme dépend des réglages de
 * l'appareil (un paywall en « $ » a été vu alors que la fiche d'achat Apple
 * affichait des euros, cf. remontée du 2026-09-27). La devise reste celle que
 * le store facturera : on ne la remplace jamais. `null` si le format échoue
 * (code inconnu, Intl absent) : l'appelant garde alors le texte du SDK. */
export function formatStorePrice(amount: number, currencyCode: string | null | undefined): string | null {
  if (!currencyCode || !Number.isFinite(amount)) return null;
  try {
    return new Intl.NumberFormat(LOCALE, { style: "currency", currency: currencyCode }).format(amount);
  } catch {
    return null;
  }
}

/** Économie de l'annuel par rapport à 12 mensualités, arrondie à l'entier
 * INFÉRIEUR (jamais surestimée). null si non calculable ou nulle. */
export function annualSavingsPercent(monthlyPrice: number, annualPrice: number): number | null {
  if (!(monthlyPrice > 0) || !(annualPrice > 0)) return null;
  const pct = Math.floor((1 - annualPrice / (monthlyPrice * 12)) * 100);
  return pct > 0 ? pct : null;
}

/**
 * Économie de l'annuel en mois de mensuel : (12 × mensuel − annuel) / mensuel.
 * « 2 mois offerts » se comprend plus vite qu'un pourcentage. Calculé sur
 * les prix RÉELS du store, jamais surestimé : 1,98 mois devient « près de
 * 2 mois » (`approx`, à 0,1 mois près), 2,3 ou 1,7 mois deviennent « 2 » et
 * « 1 mois ». null sous un mois.
 */
export function annualFreeMonths(monthlyPrice: number, annualPrice: number): { months: number; approx: boolean } | null {
  if (!(monthlyPrice > 0) || !(annualPrice > 0)) return null;
  const x = (monthlyPrice * 12 - annualPrice) / monthlyPrice;
  const n = Math.round(x);
  if (n >= 1 && Math.abs(x - n) < 0.01) return { months: n, approx: false };
  // « Près de » seulement à moins d'un dixième de mois de l'entier suivant.
  if (n >= 1 && x < n && n - x <= 0.1) return { months: n, approx: true };
  const floor = Math.floor(x);
  return floor >= 1 ? { months: floor, approx: false } : null;
}

// --- Essai ------------------------------------------------------------------

export type TrialPeriod = { unit: "DAY" | "WEEK" | "MONTH" | "YEAR"; count: number };

export const DEFAULT_TRIAL: TrialPeriod = { unit: "MONTH", count: 1 };

export function parseTrialPeriod(unit: string | null | undefined, count: number | null | undefined): TrialPeriod | null {
  if (!unit || !count || count <= 0) return null;
  const u = unit.toUpperCase();
  if (u !== "DAY" && u !== "WEEK" && u !== "MONTH" && u !== "YEAR") return null;
  return { unit: u, count };
}

/** « 1 mois », « 7 jours », « 2 semaines », « 1 an ». */
export function trialDurationLabel(t: TrialPeriod): string {
  const plural = t.count > 1;
  switch (t.unit) {
    case "DAY":
      return tr("{count} jour{v}", { count: t.count, v: plural ? "s" : "" });
    case "WEEK":
      return tr("{count} semaine{v}", { count: t.count, v: plural ? "s" : "" });
    case "MONTH":
      return t.count === 1 ? tr("1 mois") : tr("{count} mois", { count: t.count });
    case "YEAR":
      return tr("{count} an{v}", { count: t.count, v: plural ? "s" : "" });
  }
}

/** Date de fin d'un essai démarré à `start` — même arithmétique calendaire que
 * les stores (un mois = même jour du mois suivant). */
export function trialEndDate(start: Date, t: TrialPeriod): Date {
  const end = new Date(start);
  switch (t.unit) {
    case "DAY":
      end.setDate(end.getDate() + t.count);
      break;
    case "WEEK":
      end.setDate(end.getDate() + 7 * t.count);
      break;
    case "MONTH":
      end.setMonth(end.getMonth() + t.count);
      break;
    case "YEAR":
      end.setFullYear(end.getFullYear() + t.count);
      break;
  }
  return end;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Quand prévenir avant la fin d'un essai : 2 jours avant (décision du
 * 2026-11-28), sinon la veille pour un essai déjà presque fini, sinon jamais
 * (null). Jamais dans le passé. La frise du paywall et le rappel programmé
 * (trialLifecycle.ts) lisent tous deux cette fonction : la date annoncée est
 * celle du rappel. */
export function trialReminderDate(end: Date, now: Date = new Date()): Date | null {
  for (const daysBefore of [2, 1]) {
    const at = new Date(end.getTime() - daysBefore * DAY_MS);
    if (at.getTime() > now.getTime() + 60 * 1000) return at;
  }
  return null;
}

// Noms de mois écrits en dur plutôt que toLocaleDateString, comme
// lib/dateFormat.ts : rendu identique quel que soit le support Intl du moteur JS.
const LONG_MONTHS: Record<Lang, string[]> = {
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  nl: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
  pl: ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  sv: ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"],
};
const MONTHS_LONG = LONG_MONTHS[LANG] ?? LONG_MONTHS.en;

// « 1er » en français, « 9. » en allemand (le point du jour), le nombre ailleurs.
const dayNumber = (d: Date) => (LANG === "fr" && d.getDate() === 1 ? "1er" : LANG === "de" ? `${d.getDate()}.` : String(d.getDate()));

/** « 25 octobre » (ou « 25 octobre 2027 » si ce n'est pas l'année en cours). */
export function formatDayMonth(d: Date, now: Date = new Date()): string {
  const base = `${dayNumber(d)} ${MONTHS_LONG[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** « 25 octobre 2026 ». */
export function formatFullDate(d: Date): string {
  return `${dayNumber(d)} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

// --- Relance douce (carte Accueil) -----------------------------------------

export const UPSELL_MIN_HEALTH_APPOINTMENTS = 3;
export const UPSELL_SNOOZE_DAYS = 14;

/** Carte « veux-tu qu'on te prévienne ? » de l'Accueil : seulement pour un
 * compte gratuit qui a déjà noté plusieurs rendez-vous santé (le besoin de
 * rappels est réel), et jamais dans les 14 jours qui suivent une fermeture. */
export function shouldShowRemindersUpsell(input: {
  premium: boolean;
  healthAppointments: number;
  dismissedAt: Date | null;
  now?: Date;
}): boolean {
  if (input.premium || input.healthAppointments < UPSELL_MIN_HEALTH_APPOINTMENTS) return false;
  if (!input.dismissedAt) return true;
  const now = input.now ?? new Date();
  return now.getTime() - input.dismissedAt.getTime() >= UPSELL_SNOOZE_DAYS * DAY_MS;
}

// --- Rappel offert (palier gratuit) ------------------------------------------

/** Rappels de rendez-vous actifs offerts en gratuit : un seul à la fois, pour
 * que chacun vive au moins une fois « l'app m'a prévenu » avant qu'on lui
 * propose les rappels illimités de Premium. */
export const FREE_ACTIVE_REMINDERS = 1;

/** Vrai si un compte gratuit peut encore programmer un rappel : moins de
 * FREE_ACTIVE_REMINDERS rendez-vous à venir portant un rappel programmé SUR
 * CET APPAREIL (`reminderNotificationId`, jamais synchronisé : un rendez-vous
 * partagé par quelqu'un d'autre ne consomme donc pas la place). Le rendez-vous
 * en cours de modification ne compte pas : il peut garder son propre rappel. */
export function hasFreeReminderSlot(
  appointments: { id: string; date: Date; reminderNotificationId: string | null }[],
  editingId: string | null,
  now: Date = new Date()
): boolean {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const active = appointments.filter(
    (a) => a.id !== editingId && !!a.reminderNotificationId && a.date >= startOfToday
  ).length;
  return active < FREE_ACTIVE_REMINDERS;
}

// --- Codes promo ------------------------------------------------------------

/** Vrai seulement pour une adresse https de rédemption App Store / Google
 * Play — les seules qu'un code promo peut faire ouvrir (défense en
 * profondeur : une réponse serveur ne fait jamais ouvrir autre chose). */
export function isStoreRedeemUrl(url: string): boolean {
  return /^https:\/\/(apps\.apple\.com|play\.google\.com)\/redeem\?/.test(url);
}

/** Bénéfices en version courte (3 à 5 mots) pour le paywall v2 : lus d'un
 * coup d'œil, comme les meilleurs paywalls (le détail est dans le comparatif). */
export const SHORT_BENEFITS: Record<BenefitId, string> = {
  horses: tr("Chevaux illimités"),
  reminders: tr("Un rappel avant chaque soin"),
  vault: tr("Tous ses papiers rangés"),
  sharing: tr("Ta DP ou ton coach ajoutent séances et soins"),
  competitions: tr("Concours épreuve par épreuve"),
  budget: tr("Budget complet"),
  safety: tr("Sécurité en balade"),
  planning: tr("Créneaux réguliers, rapport PDF"),
  coach: tr("Son programme et sa semaine, séance par séance"),
  ride: tr("Le bilan de tes sorties"),
  weather: tr("Le meilleur moment pour monter"),
  history: tr("Tout l'historique, la comparaison de Mon année"),
};

/** Ligne de « Ce que Premium change pour … » (paywall v2, 1.3.2). */
export type ValueLine = { key: string; icon: string; text: string };

/**
 * Ce que Premium fera pour CE cavalier, tiré de ses vraies données (prochain
 * soin prévu, chevaux nommés), complété par les bénéfices habituels dans
 * l'ordre du contexte. Rien n'est inventé : sans donnée, ce sont les
 * bénéfices génériques. `nextCare` : soin à venir (premier soin de
 * l'onboarding, ou prochain rendez-vous du cheval dans l'app).
 */
export function personalValueLines({
  placement,
  horseNames = [],
  nextCare = null,
  leadBenefit = null,
  count = 3,
  now = new Date(),
}: {
  placement: PaywallPlacement;
  horseNames?: string[];
  nextCare?: { label: string; date: Date } | null;
  leadBenefit?: BenefitId | null;
  count?: number;
  now?: Date;
}): ValueLine[] {
  const names = horseNames.map((n) => n.trim()).filter(Boolean);
  const lines: ValueLine[] = [];
  const covered = new Set<BenefitId>();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const careLine: ValueLine | null =
    nextCare && nextCare.date.getTime() >= startOfToday.getTime()
      ? {
          key: "care",
          icon: "bell-ring-outline",
          text: tr("{label} le {date} : on te prévient avant", {
            label: nextCare.label,
            date: formatDayMonth(nextCare.date, now),
          }),
        }
      : null;
  const horsesLine: ValueLine | null =
    names.length >= 2
      ? {
          key: "horses",
          icon: "horse-variant",
          text:
            names.length === 2
              ? tr("{a} et {b} suivis", { a: names[0], b: names[1] })
              : tr("Tes {n} chevaux suivis", { n: names.length }),
        }
      : null;
  const order = orderedBenefits(placement, DEFAULT_BENEFIT_ORDER.length, leadBenefit);
  for (const id of order) {
    if (id === "reminders" && careLine) {
      lines.push(careLine);
      covered.add("reminders");
      continue;
    }
    if (id === "horses" && horsesLine) {
      lines.push(horsesLine);
      covered.add("horses");
      continue;
    }
    lines.push({ key: id, icon: BENEFITS[id].icon, text: SHORT_BENEFITS[id] });
  }
  // Les lignes personnelles passent devant les bénéfices génériques, le
  // bénéfice du contexte restant en tête.
  const first = lines[0];
  const personal = lines.filter((l, i) => i > 0 && (l.key === "care" || l.key === "horses"));
  const rest = lines.filter((l, i) => i > 0 && l.key !== "care" && l.key !== "horses");
  return [first, ...personal, ...rest].slice(0, count);
}
