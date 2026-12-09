import type { Discipline } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * Conseil du jour de l'Accueil (1.4.0 : par thème, avec le détail et la
 * source). Conseils généraux de bon sens, jamais un avis vétérinaire ; un
 * conseil de saison ne sort qu'à sa saison ; un jour sur deux, un conseil de
 * la discipline choisie à l'onboarding (RiderProfile.mainDiscipline).
 *
 * Sources : seulement des organismes réels dont les publications disent la
 * même chose que le conseil, sans titre de fiche ni chiffre inventé ;
 * `null` quand c'est du bon sens d'écurie. À faire relire avant de publier.
 */
export type TipTheme = "health" | "feeding" | "tack" | "wellbeing" | "work" | "safety" | "season";
export type TipSeason = "spring" | "summer" | "autumn" | "winter";
export type DailyTip = {
  /** Identifiant stable (analytics), jamais traduit. */
  id: string;
  theme: TipTheme;
  text: string;
  detail: string | null;
  source: string | null;
  /** Seulement à ces saisons (hémisphère nord). */
  seasons?: TipSeason[];
};

export const TIP_THEMES: readonly TipTheme[] = ["health", "feeding", "tack", "wellbeing", "work", "safety", "season"];

const SOURCES = {
  ifce: t("IFCE, Institut français du cheval et de l'équitation"),
  ffe: t("FFE, manuels officiels de préparation aux Galops"),
  respe: t("RESPE, réseau d'épidémiosurveillance en pathologie équine"),
  securiteRoutiere: t("Sécurité routière"),
};

const GENERAL_TIPS: DailyTip[] = [
  { id: "echauffement-allures", theme: "work", text: t("Varie les allures à l'échauffement pour mieux préparer les muscles de ton cheval."), detail: t("Commence par le pas, puis du trot enlevé sur de grandes courbes avant de demander du galop ou des exercices précis. Les muscles et les tendons montent en température progressivement."), source: SOURCES.ffe },
  { id: "debrief", theme: "work", text: t("Un debrief de 2 minutes après la séance aide à mémoriser les progrès."), detail: t("Une réussite, une difficulté, une idée pour la prochaine fois : trois lignes suffisent. Relues avant la séance suivante, elles évitent de repartir de zéro."), source: null },
  { id: "etirements", theme: "wellbeing", text: t("Étire ton cheval en fin de séance pour limiter les courbatures."), detail: t("Les étirements « à la carotte » (encolure vers le flanc, vers les antérieurs) se font sur un cheval encore chaud, doucement, sans forcer. Si ton cheval se raidit ou a mal, arrête et parles-en à ton vétérinaire."), source: null },
  { id: "court-regulier", theme: "work", text: t("Mieux vaut une séance courte et régulière qu'une longue séance espacée."), detail: t("Le corps du cheval s'adapte à la répétition : trois séances de 30 minutes dans la semaine construisent plus qu'une seule séance de deux heures, avec moins de risque de blessure."), source: null },
  { id: "pas-debut", theme: "work", text: t("Dix minutes de pas en début de séance, c'est le meilleur échauffement pour les articulations."), detail: t("Le pas actif, rênes longues, fait circuler la synovie dans les articulations et laisse le cheval s'étirer. C'est encore plus important pour un cheval âgé ou qui sort du box."), source: SOURCES.ffe },
  { id: "finir-reussite", theme: "work", text: t("Termine toujours sur un exercice réussi : ton cheval retient la dernière chose qu'il a faite."), detail: t("Si l'exercice du jour coince, reviens à une version plus simple qu'il réussit, récompense, et arrête là. Tu reprendras la difficulté à la prochaine séance."), source: null },
  { id: "jour-repos", theme: "wellbeing", text: t("Un jour de repos par semaine aide ton cheval à récupérer, physiquement et mentalement."), detail: t("Le repos idéal se passe au pré ou au paddock, où il peut bouger librement. Un repos compte autant qu'une séance dans sa semaine."), source: null },
  { id: "pieds", theme: "health", text: t("Vérifie les pieds avant et après chaque séance : un caillou coincé se repère vite."), detail: t("Cure les quatre pieds en regardant la fourchette : une odeur forte ou une zone noire et molle peut signaler une infection à montrer au maréchal."), source: SOURCES.ffe },
  { id: "membres", theme: "health", text: t("Passe la main sur les membres après le travail : chaleur ou gonflement se sentent avant de se voir."), detail: t("Compare toujours un membre avec l'autre : c'est la différence qui compte. Une chaleur ou un gonflement nouveau qui ne passe pas en quelques heures se signale au vétérinaire."), source: null },
  { id: "noter-reussi", theme: "work", text: t("Note ce qui a bien marché aujourd'hui : c'est ta base pour la prochaine séance."), detail: t("Un exercice réussi est le meilleur point de départ pour l'échauffement suivant : ton cheval le connaît et tu sais qu'il fonctionne."), source: null },
  { id: "varier-travail", theme: "wellbeing", text: t("Alterne le travail sur le plat, l'extérieur et le travail à pied pour garder ton cheval motivé."), detail: t("Varier les sollicitations repose le mental et sollicite d'autres muscles. Une balade au pas en terrain varié est aussi un vrai travail."), source: null },
  { id: "selle", theme: "tack", text: t("Une selle mal ajustée peut changer tout le comportement : fais-la vérifier une fois par an."), detail: t("Le dos d'un cheval change avec l'âge, le travail et la saison. Points secs sous la selle, poils blancs ou cheval qui creuse le dos au sanglage : c'est le moment de la faire contrôler."), source: null },
  { id: "eau", theme: "feeding", text: t("L'eau fraîche à volonté reste la base, surtout après l'effort et par forte chaleur."), detail: t("Un cheval boit couramment 25 à 50 litres par jour, bien plus quand il fait chaud ou qu'il travaille. Vérifie l'abreuvoir chaque jour : un cheval qui boit peu risque des coliques."), source: SOURCES.ifce },
  { id: "etat-corporel", theme: "feeding", text: t("Garde un œil sur l'état corporel : les côtes doivent se sentir sous la main sans se voir."), detail: t("La note d'état corporel s'apprécie à la main sur les côtes, le dos, l'encolure et la croupe. Note-la chaque mois : un changement lent se voit mieux sur le papier que dans le miroir."), source: SOURCES.ifce },
  { id: "changer-exercice", theme: "work", text: t("Change d'exercice avant que ton cheval ne se lasse : la fraîcheur vaut mieux que la répétition."), detail: t("Quelques bonnes répétitions suffisent. Au-delà, le cheval se fatigue et l'exercice se dégrade : passe à autre chose et reviens-y plus tard dans la séance."), source: null },
  { id: "deux-mains", theme: "work", text: t("Travaille autant à main gauche qu'à main droite pour un cheval bien équilibré."), detail: t("Tous les chevaux ont un côté plus facile. Commence par le bon côté pour l'échauffement, puis insiste un peu plus sur le côté difficile, sans le fatiguer."), source: null },
  { id: "chaleur-horaires", theme: "season", text: t("Par temps chaud, travaille tôt le matin ou en fin de journée."), detail: t("Au-delà de 25 à 30 °C, raccourcis la séance, multiplie les pauses à l'ombre et douche ton cheval à l'eau fraîche après le travail, en raclant l'eau au fur et à mesure."), source: SOURCES.ifce, seasons: ["summer"] },
  { id: "retour-calme", theme: "work", text: t("Après une séance intense, un retour au calme au pas rênes longues aide à récupérer."), detail: t("Marche jusqu'à ce que la respiration soit revenue à la normale et que le poitrail ne soit plus chaud. Un cheval rentré encore essoufflé récupère moins bien."), source: SOURCES.ffe },
  { id: "refus", theme: "wellbeing", text: t("Un cheval qui refuse n'est pas forcément têtu : douleur, peur ou incompréhension sont plus fréquentes."), detail: t("Avant d'insister, pose-toi trois questions : a-t-il mal (selle, dos, dents, pieds) ? A-t-il peur ? A-t-il compris ce que je demande ? Un refus nouveau et répété mérite l'avis du vétérinaire."), source: null },
  { id: "carnet-sante", theme: "health", text: t("Garde le carnet de santé à jour : vaccins et vermifuges se suivent mieux notés qu'en mémoire."), detail: t("Le vaccin contre la grippe équine est obligatoire pour concourir et se rappelle au moins une fois par an. Le livret signalétique fait foi : garde les dates de l'app et du livret identiques."), source: SOURCES.respe },
  { id: "marechal", theme: "health", text: t("Le maréchal passe en général toutes les 6 à 8 semaines : note le prochain rendez-vous dès maintenant."), detail: t("Le rythme dépend de la pousse de la corne, plus rapide au printemps et en été. Un pied trop long fatigue les tendons : mieux vaut prendre le rendez-vous à l'avance."), source: SOURCES.ifce },
  { id: "dentiste", theme: "health", text: t("Le dentiste équin, c'est en général une visite par an, plus souvent pour les jeunes et les seniors."), detail: t("Les dents du cheval poussent toute sa vie et s'usent de façon inégale. Mâche difficile, grains de nourriture qui tombent ou cheval qui lutte contre le mors : pense aux dents."), source: SOURCES.ifce },
  { id: "observer-repos", theme: "wellbeing", text: t("Observe ton cheval au box ou au pré : son comportement au repos en dit long sur son état."), detail: t("Connaître son « normal » (appétit, crottins, position couchée, place dans le troupeau) permet de repérer tout de suite ce qui change."), source: null },
  { id: "objectif-seance", theme: "work", text: t("Un objectif précis pour la séance vaut mieux qu'une heure à « faire des tours »."), detail: t("Un seul objectif suffit : des transitions plus nettes, un cercle plus rond, un galop plus calme. Tout le reste de la séance sert à le préparer."), source: null },
  { id: "transitions", theme: "work", text: t("Les transitions nombreuses et bien préparées musclent le dos mieux que de longues lignes droites."), detail: t("Pas-trot-pas, trot-galop-trot : chaque transition demande au cheval d'engager ses postérieurs. Prépare-la quelques foulées avant pour qu'elle reste fluide."), source: SOURCES.ffe },
  { id: "recompense", theme: "wellbeing", text: t("Récompense tout de suite : ton cheval fait le lien avec ce qu'il vient de faire dans les secondes qui suivent."), detail: t("Une caresse, la voix ou le relâchement des aides au bon moment valent mieux qu'une friandise donnée plus tard. C'est le moment qui fait comprendre."), source: null },
  { id: "respiration", theme: "work", text: t("Ta respiration influence ton cheval : un cavalier détendu, c'est souvent un cheval détendu."), detail: t("Quand ton cheval se tend, souffle longuement et relâche les épaules : il sent la différence dans ta selle et tes mains."), source: null },
  { id: "harnachement", theme: "tack", text: t("Contrôle régulièrement l'état de ton harnachement : sangles, étrivières et coutures s'usent."), detail: t("Regarde les coutures des étrivières et des sanglons, l'état des boucles et des contre-sanglons. Un cuir entretenu reste souple et casse moins."), source: SOURCES.ffe },
  { id: "appetit", theme: "health", text: t("Un cheval qui mange moins que d'habitude mérite qu'on l'observe de près."), detail: t("Regarde aussi les crottins, la boisson et son attitude. Un cheval qui gratte le sol, se regarde le flanc ou se roule souvent peut faire une colique : appelle ton vétérinaire."), source: SOURCES.ifce },
  { id: "longe-compte", theme: "work", text: t("Les séances de longe ou de travail à pied comptent aussi : note-les dans ton planning."), detail: t("La longe sur le cercle sollicite beaucoup les articulations : change de main souvent et évite les petits cercles. Elles comptent dans sa semaine comme une séance montée."), source: null },
  { id: "transition-aliment", theme: "feeding", text: t("Avant un changement de foin ou d'aliment, fais une transition progressive sur plusieurs jours."), detail: t("Remplace l'ancien aliment par le nouveau petit à petit, sur une à deux semaines. La flore intestinale du cheval s'adapte lentement ; un changement brutal favorise les coliques."), source: SOURCES.ifce },
  { id: "photos-papiers", theme: "health", text: t("Photographie les ordonnances et factures au fil de l'eau : tout est prêt le jour où tu en as besoin."), detail: t("Un historique complet aide ton vétérinaire et sert le jour d'une vente ou d'un changement d'écurie."), source: null },
  { id: "fourrage", theme: "feeding", text: t("Le foin est la base de son alimentation, avant les granulés."), detail: t("Le cheval est fait pour manger du fourrage une grande partie de la journée. Assure-toi qu'il n'en manque jamais longtemps : de longues heures sans manger favorisent ulcères et coliques."), source: SOURCES.ifce },
  { id: "approcher", theme: "safety", text: t("Approche ton cheval en lui parlant, par l'épaule, jamais par l'arrière."), detail: t("Il ne voit pas directement derrière lui. Annonce-toi à la voix, pose la main sur l'épaule, et reste près de lui quand tu passes derrière ses postérieurs."), source: SOURCES.ffe },
  { id: "noeud", theme: "safety", text: t("Attache toujours ton cheval avec un nœud qui se défait d'une traction."), detail: t("Le nœud d'attache se défait en tirant sur le brin libre, même si le cheval tire au renard. Attache-le à hauteur du garrot, jamais à un élément qui peut céder."), source: SOURCES.ffe },
  { id: "casque", theme: "safety", text: t("Un casque qui a subi un choc se remplace, même s'il paraît intact."), detail: t("Sa coque protège en se déformant une seule fois. Choisis un casque à ta taille, aux normes, et serre la jugulaire à chaque sortie."), source: null },
  { id: "route", theme: "safety", text: t("Sur la route, sois vu : gilet clair ou réfléchissant, surtout au lever et au coucher du soleil."), detail: t("Un automobiliste repère un cavalier en gilet réfléchissant de bien plus loin. Roule à droite, en file, et remercie les conducteurs qui ralentissent."), source: SOURCES.securiteRoutiere },
  { id: "vermifuge-coproscopie", theme: "health", text: t("Avant de vermifuger, une analyse de crottins dit s'il le faut vraiment."), detail: t("Vermifuger trop souvent rend les parasites résistants. La coproscopie, faite par ton vétérinaire, permet de traiter seulement les chevaux qui en ont besoin."), source: SOURCES.ifce },
  { id: "fourbure-printemps", theme: "season", text: t("Au printemps, l'herbe jeune se donne petit à petit."), detail: t("L'herbe de printemps est très riche en sucres. Une mise à l'herbe brutale peut déclencher une fourbure, surtout chez les poneys et les chevaux en surpoids : augmente le temps au pré de jour en jour."), source: SOURCES.ifce, seasons: ["spring"] },
  { id: "mues", theme: "season", text: t("Pendant la mue, un pansage quotidien aide ton cheval à changer de poil."), detail: t("La mue de printemps et celle d'automne demandent de l'énergie. Brosse plus souvent et vérifie qu'il garde un bon état corporel."), source: null, seasons: ["spring", "autumn"] },
  { id: "mouches", theme: "season", text: t("En été, protège ton cheval des mouches aux heures où elles piquent le plus."), detail: t("Masque, chemise anti-mouches et abri à l'ombre l'aident à passer les journées chaudes. Une plaie ou un œil qui coule se surveille de près en cette saison."), source: null, seasons: ["summer"] },
  { id: "glands", theme: "season", text: t("En automne, vérifie qu'il n'y a pas de glands dans son pré."), detail: t("Les glands et les feuilles de chêne sont toxiques pour le cheval en grande quantité. Après un coup de vent, fais le tour du pré."), source: SOURCES.ifce, seasons: ["autumn"] },
  { id: "eau-gel", theme: "season", text: t("Quand il gèle, casse la glace de l'abreuvoir matin et soir."), detail: t("Un cheval boit moins quand l'eau est très froide, et le foin sec demande beaucoup d'eau : c'est en hiver que les coliques par manque d'eau sont fréquentes."), source: SOURCES.ifce, seasons: ["winter"] },
  { id: "boue", theme: "season", text: t("Dans la boue de l'hiver, garde ses pieds et ses paturons au sec."), detail: t("L'humidité permanente favorise les crevasses et la pourriture de la fourchette. Cure les pieds chaque jour et laisse sécher les paturons avant de les brosser."), source: null, seasons: ["winter"] },
];

const DISCIPLINE_TEXTS: Partial<Record<Discipline, string[]>> = {
  SHOW_JUMPING: [
    t("Sur le plat, travaille l'allongement et le raccourcissement du galop : c'est la clé des bonnes distances."),
    t("Limite le nombre de sauts par séance : la qualité compte plus que la quantité pour les articulations."),
    t("Des barres au sol avant de sauter aident ton cheval à trouver son rythme."),
    t("Marche le parcours en comptant tes foulées : tu montes plus sereinement quand tu as un plan."),
  ],
  HUNTER: [
    t("En hunter, la régularité du galop fait la note : travaille un rythme constant sur de grandes courbes."),
    t("Des tracés simples et fluides valent mieux que des tournants serrés : pense à la fluidité du parcours."),
    t("Le calme de ton cheval est jugé : finis ta détente avant qu'il ne s'énerve."),
  ],
  DRESSAGE: [
    t("Relis ta reprise la veille et visualise chaque figure : tu gagnes en précision le jour J."),
    t("Travaille les figures ailleurs qu'aux mêmes lettres pour que ton cheval n'anticipe pas."),
    t("Des pauses rênes longues pendant la séance détendent le dos et l'esprit."),
    t("La qualité des transitions compte autant que les figures elles-mêmes."),
  ],
  EVENTING: [
    t("En complet, le fond se construit sur la durée : planifie des séances de galop régulières."),
    t("Varie les terrains à l'entraînement pour que ton cheval reste sûr de lui en cross."),
    t("Après un cross, surveille les membres les jours suivants : chaleur et gonflement se repèrent tôt."),
  ],
  WESTERN: [
    t("Le travail au pas lent et régulier construit la décontraction recherchée en western."),
    t("Des arrêts nets demandent d'abord un cheval équilibré : prépare-les par des transitions."),
    t("Varie le travail pour garder ton cheval attentif à tes aides légères."),
  ],
  ENDURANCE: [
    t("Entraîne la récupération cardiaque : note la fréquence cardiaque après l'effort."),
    t("Habitue ton cheval à boire en route : c'est ce qui fait la différence sur les longues distances."),
    t("Augmente les distances progressivement, jamais plus de 10 % d'une semaine à l'autre."),
  ],
  ATTELAGE: [
    t("Contrôle le harnais avant chaque sortie : une pièce usée se remarque mieux à l'arrêt."),
    t("Travaille aussi ton cheval monté ou en longe : ça varie les efforts."),
    t("Les exercices de maniabilité à allure lente affinent la précision avant de gagner en vitesse."),
  ],
  LEISURE: [
    t("Avant une balade, préviens quelqu'un de ton itinéraire et de ton heure de retour."),
    t("Varie les parcours de balade pour garder ton cheval curieux et attentif."),
    t("En extérieur, un gilet réfléchissant rend cavalier et cheval visibles de loin."),
  ],
  ETHOLOGY: [
    t("Des séances courtes et positives construisent la confiance plus vite que les longues."),
    t("Observe la posture et les oreilles de ton cheval : il te dit quand il est prêt à apprendre."),
    t("Relâche la pression dès que ton cheval cherche la bonne réponse : c'est ce qui l'aide à comprendre."),
  ],
};

/** Conseils de la discipline : du travail, sans détail ni source. */
const DISCIPLINE_TIPS: Partial<Record<Discipline, DailyTip[]>> = Object.fromEntries(
  Object.entries(DISCIPLINE_TEXTS).map(([d, texts]) => [
    d,
    texts.map((text, i): DailyTip => ({ id: `${d.toLowerCase()}-${i + 1}`, theme: "work", text, detail: null, source: null })),
  ])
);

export function seasonOf(date: Date): TipSeason {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "autumn";
  return "winter";
}

/** Conseils possibles à cette date : les généraux et ceux de la saison. */
function poolFor(date: Date): DailyTip[] {
  const season = seasonOf(date);
  return GENERAL_TIPS.filter((tip) => !tip.seasons || tip.seasons.includes(season));
}

/** Conseil du jour, stable pour une journée. Avec une discipline connue, un
 * jour sur deux puise dans ses conseils, les autres dans les conseils
 * généraux et de saison — assez de variété pour ne pas se répéter avant des
 * semaines. */
export function dailyTip(date: Date = new Date(), discipline?: Discipline | null): DailyTip {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const specific = discipline ? DISCIPLINE_TIPS[discipline] : undefined;
  if (specific && specific.length > 0 && dayOfYear % 2 === 1) {
    return specific[Math.floor(dayOfYear / 2) % specific.length];
  }
  const pool = poolFor(date);
  return pool[Math.floor(dayOfYear / (specific ? 2 : 1)) % pool.length];
}

export const ALL_TIPS_FOR_TESTS = { GENERAL_TIPS, DISCIPLINE_TIPS, poolFor };
