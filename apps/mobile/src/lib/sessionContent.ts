import type { Horse } from "@/horses/store";
import type { HorseLevel, RiderGoal, RiderLevel } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * Bibliothèque de contenu de séance — exercices, matériel, repères
 * techniques chiffrés et restrictions de santé/blessure. Extrait de
 * l'ancien program/rules.ts (moteur de génération IA, retiré) : cette partie
 * était déjà 100% déterministe et indépendante de l'IA, réutilisable telle
 * quelle pour suggérer du contenu lors de la création manuelle d'une séance
 * (cf. sessions/store.tsx) — seule la sélection automatique du programme
 * (répartition sur la semaine, progression par phase) a été abandonnée avec
 * l'IA, pas le contenu lui-même.
 */

export type SessionType =
  | "DRESSAGE_BASICS"
  | "ASSOUPLISSEMENT"
  | "BARRES_AU_SOL"
  | "OBSTACLE"
  | "SORTIE_EXTERIEURE"
  | "TRAVAIL_A_PIED"
  | "RENFORCEMENT"
  | "RECUPERATION";

export type SessionIntensity = "LOW" | "MEDIUM" | "HIGH";

/** Phase d'une séance — sert à regrouper les exercices à l'affichage
 * (échauffement / corps de séance / retour au calme). */
export type SessionStepPhase = "ECHAUFFEMENT" | "CORPS_DE_SEANCE" | "RETOUR_AU_CALME";

export type ExerciseStep = {
  phase: SessionStepPhase;
  title: string;
  description: string;
  /** Durée indicative de ce bloc précis, en minutes — calculée au prorata de
   * la durée totale de la séance, pour qu'une séance se lise comme un vrai
   * déroulé chronométré plutôt qu'une liste d'idées sans repère de temps. */
  durationMin: number;
};

/** `minRiderLevel` : niveau du cavalier exigé par CET exercice, au-delà de
 * celui du type (galop en extérieur, trot assis prolongé, ligne au galop…).
 * Absent : le niveau du type suffit. Niveau inconnu = débutant, par prudence. */
type ExerciseStepDraft = {
  phase: SessionStepPhase;
  title: string;
  description: string;
  minRiderLevel?: RiderLevel;
  /** Demande des barres au sol ou des cavalettis : écarté quand le cavalier n'en a pas (« Ton terrain et ton matériel »). */
  needsPoles?: boolean;
  /** Demande des cavalettis : écarté quand le cavalier n'en a pas (décision du 2026-12-13). */
  needsCavaletti?: boolean;
};

/** 4 variantes par type (la 4e ajoutée le 2026-12-08 pour le coach de la
 * semaine) pour qu'une même séance ne soit pas identique à
 * chaque occurrence dans le programme — la rotation se fait sur le nombre de
 * fois où CE type a déjà été programmé (cf. `buildExercises`), pas sur le
 * numéro de semaine brut, donc même un cheval qui voit le même type revenir
 * souvent ne retombe sur la même variante qu'après les 3 avoir vues. Chaque
 * exercice porte une description (comment le faire / à quoi veiller) et une
 * phase d'affichage. */
export const SESSION_META: Record<
  SessionType,
  { title: string; focus: string; baseDurationMin: number; exerciseVariants: ExerciseStepDraft[][] }
> = {
  DRESSAGE_BASICS: {
    title: t("Dressage — bases"),
    focus: t("Engagement & rectitude"),
    baseDurationMin: 45,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("8 min pas (dont 3 rênes longues) + 7 min trot, 2 mains"),
          description: t("8 min de pas dont 3 en **rênes longues** pour décontracter, puis 7 min de **trot enlevé** en changeant de main toutes les 2 **voltes**."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("10 transitions trot-galop-trot, lignes de 20 m"),
          description: t("Réalise 10 **transitions** nettes trot → galop → trot, en changeant de main après chaque série de 2, sur des lignes droites de 20 m minimum. Choisis l'endroit précis avant de partir, plutôt que de transitionner au hasard."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("3 voltes de 15 m par main, recherche d'incurvation"),
          description: t("Trace 3 **voltes** de 15 m de diamètre par main au trot, jambe intérieure au contact, en cherchant une **incurvation** homogène du garrot à la queue. Marque une pause au pas entre chaque série."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, rênes longues"),
          description: t("Termine par 5 min de pas en **rênes longues**, pour faire redescendre la fréquence cardiaque et étirer le dos du cheval."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("8 min pas/trot avec 6 changements de direction"),
          description: t("8 min au pas puis au trot avec 6 changements de direction, pour réveiller l'attention avant le travail précis."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("8 transitions descendantes galop-trot-pas"),
          description: t("Répète 8 **transitions descendantes** (galop → trot, puis trot → pas), en cherchant à conserver l'équilibre et la **rectitude** à chaque fois. Repère mentalement celles où le cheval s'est précipité, pour les retravailler la prochaine fois."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Serpentine à 4 boucles au trot, cadence stable"),
          description: t("Trace une **serpentine** de 4 boucles sur la longueur de la carrière au trot, en gardant une **cadence** régulière, pour travailler la souplesse latérale et l'écoute aux aides de direction."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min étirements encolure basse"),
          description: t("Termine par 5 min au pas en recherchant l'**encolure basse**, pour relâcher le dos après le travail technique."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas actif puis trot en lignes droites"),
          description: t("10 min de pas actif (le cheval marche franchement vers l'avant) puis trot en lignes droites sur toute la longueur de la carrière, pour installer l'impulsion avant le travail sur les courbes."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Spirale resserrée puis élargie × 4 par main"),
          description: t("Trace une **volte** de 20 m que tu resserres progressivement jusqu'à 10 m puis élargis à nouveau, 4 fois par main, pour développer la **rectitude** et l'**incurvation** sans perdre l'allure."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Variations de cadence au trot sur le grand côté"),
          description: t("Sur chaque grand côté, demande 3-4 foulées plus amples puis un retour à la **cadence** normale, pour développer l'écoute aux aides sans changer d'allure."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas en extérieur du cadre, longues rênes"),
          description: t("Termine par 5 min de pas en longues rênes, en sortant si possible du cadre habituel de travail (changement de terrain), pour décompresser mentalement autant que physiquement."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas rênes longues puis trot sur grandes courbes"),
          description: t("10 min de pas dont 5 en **rênes longues**, puis du **trot enlevé** sur des voltes de 20 m et des diagonales, pour décontracter le dos avant de demander du contact."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Pas - trot - pas toutes les 10 foulées, 2 mains"),
          description: t("Enchaîne des **transitions** pas → trot → pas toutes les 10 foulées environ, en comptant tes foulées. Le cheval doit répondre à une aide légère et rester droit : si la transition s'écrase, reprends 3 foulées plus tôt la fois suivante."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Cession à la jambe sur la diagonale, au pas puis au trot"),
          description: t("Sur la diagonale, demande une **cession à la jambe** : le cheval avance en se décalant de côté, l'encolure presque droite. Commence au pas, puis au trot quand c'est fluide. 2 à 3 fois par main suffisent."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("6 min pas en descente d'encolure"),
          description: t("Termine par 6 min de pas en laissant le cheval **descendre l'encolure** vers le sol, rênes allongées progressivement, pour étirer le dos."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas et trot enlevé sur de grandes courbes"),
          description: t("10 min au pas puis au trot enlevé sur des cercles de 20 m et de grandes diagonales, en laissant le cheval s'étirer vers le bas avant de prendre le contact."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Doublers et changements de main au trot, 6 de chaque"),
          description: t("Au trot, enchaîne 6 doublers dans la longueur et 6 changements de main par la diagonale, en préparant chaque tournant 3 foulées avant, avec le regard et la jambe extérieure."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Arrêts nets sur la ligne du milieu × 5"),
          description: t("Sur la ligne du milieu, demande 5 arrêts depuis le pas puis depuis le trot : le cheval s'arrête droit et reste immobile 3 secondes, puis repart sur une aide légère. Récompense chaque arrêt réussi."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("6 min pas, rênes longues, sur toute la piste"),
          description: t("Termine par 6 min de pas rênes longues sur toute la piste, en laissant le cheval étirer l'encolure."),
        },
      ],
    ],
  },
  ASSOUPLISSEMENT: {
    title: t("Dressage — assouplissements"),
    focus: t("Souplesse & écoute"),
    baseDurationMin: 45,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("3 min étirements à pied + 8 min pas/trot en selle"),
          description: t("3 min d'étirements doux en main avant de monter, puis 8 min au pas et au trot en selle pour mettre le cheval en mouvement progressivement."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Épaule en dedans, 3 répétitions de 10 m par main"),
          description: t("Demande une **épaule en dedans** au pas sur 3 répétitions de 10 m par main, avec une pause au pas normal entre chaque pour vérifier la détente avant de répéter."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Appuyers au trot, 4 traversées de la carrière"),
          description: t("Travaille 4 traversées en **appuyer** au trot (2 par main) sur la largeur de la carrière, pour développer la dissociation avant/arrière et la décontraction."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Reculer 3×5 pas + 30 sec d'immobilité"),
          description: t("Termine par 3 séries de 5 pas de reculer calme, suivies de 30 secondes d'immobilité totale à chaque fois, pour renforcer l'écoute et la patience."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min courbes variées (cercles 20 m puis voltes 10 m)"),
          description: t("10 min au pas puis au trot en alternant grands cercles et **voltes** plus serrées, pour assouplir progressivement avant le travail latéral."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Cession à la jambe, pas puis trot, 2 longueurs par main"),
          description: t("Travaille la **cession à la jambe** sur 2 longueurs de carrière par main, d'abord au pas puis au trot une fois la réponse nette, pour affiner la réactivité aux aides latérales."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Alternance trot rassemblé/trot moyen × 6"),
          minRiderLevel: "GALOP_5_7",
          description: t("Alterne 6 fois quelques mètres de **trot rassemblé** et quelques mètres de **trot moyen** sur la même ligne, pour développer l'élasticité du dos."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas allongé, rênes longues"),
          description: t("Termine par 5 min de **pas allongé**, en **rênes longues**, pour détendre complètement le cheval après le travail technique."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("8 min pas avec flexions latérales légères"),
          description: t("8 min au pas en demandant de courtes flexions latérales de l'encolure, à l'arrêt puis en mouvement, pour réveiller la décontraction de la mâchoire avant le travail."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Huit de chiffre au trot, 2 voltes de 15 m reliées"),
          description: t("Trace un **huit de chiffre** formé de 2 **voltes** de 15 m reliées par une diagonale, au trot, en changeant de pli au croisement, pour travailler la souplesse dans les deux sens sans interruption."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions trot-pas-trot sur la volte × 6"),
          description: t("Réalise 6 **transitions** trot-pas-trot exactement sur le tracé d'une **volte** de 15 m, pour combiner le travail de souplesse latérale et la précision des transitions."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, flexions latérales à l'arrêt"),
          description: t("Termine à l'arrêt par quelques flexions latérales douces de chaque côté, pour finir sur une décontraction complète de la mâchoire et de l'encolure."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas avec cercles et changements de main"),
          description: t("10 min de pas en enchaînant des cercles de 15 à 20 m et des changements de main, pour mobiliser les épaules et les hanches en douceur."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Épaule en dedans au pas, 3 longueurs par main"),
          description: t("Sur le grand côté, au pas, demande une **épaule en dedans** : les épaules sont légèrement ramenées vers l'intérieur, la jambe intérieure pousse vers la rêne extérieure. Une longueur, puis tout droit, 3 fois par main."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Trot sur un 8 de chiffre, changement d'incurvation au centre"),
          description: t("Au trot, trace un **8** fait de deux cercles de 20 m. Au centre, passe 2 à 3 foulées tout droit avant de changer d'**incurvation** : c'est là que se joue la souplesse."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, mâchoire et nuque détendues"),
          description: t("Termine par 5 min de pas, rênes longues, en laissant le cheval mâchonner et étirer sa nuque."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("8 min pas rênes longues puis trot enlevé, 2 mains"),
          description: t("8 min de pas rênes longues puis du trot enlevé aux deux mains, sur de grands cercles, pour chauffer les muscles avant de demander de l'incurvation."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Trois cercles de 20 m le long de la carrière, 2 fois par main"),
          description: t("Au trot, trace un cercle de 20 m à chaque extrémité puis au centre de la carrière, 2 fois par main, en gardant la même incurvation tout le long du cercle."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Encolure basse au trot, 4 tours de piste"),
          description: t("Allonge peu à peu les rênes au trot pour que le cheval descende l'encolure en gardant son rythme, 4 fois un tour de piste, puis reprends doucement le contact."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas libre"),
          description: t("Termine par 5 min de pas libre, rênes longues, en laissant le cheval choisir son attitude."),
        },
      ],
    ],
  },
  BARRES_AU_SOL: {
    title: t("Obstacle — barres au sol"),
    focus: t("Précision & équilibre"),
    baseDurationMin: 40,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("Barre isolée × 6 passages (3 pas + 3 trot)"),
          description: t("3 passages au pas puis 3 au trot sur une barre isolée, pour réveiller la précision des postérieurs avant l'exercice principal."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de 4 barres, distances variées × 5 passages"),
          description: t("Enchaîne 5 passages sur une ligne de 4 barres aux distances variées (cf. repères techniques), en alternant les mains, pour travailler la régularité de la **foulée**."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("5 min de trot sans étriers"),
          description: t("Reprends 5 min de **trot enlevé** sans étriers sur le plat, pour renforcer ton **assiette** et ta stabilité indépendamment du cheval."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, étirements"),
          description: t("Termine au pas en laissant le cheval s'étirer **encolure basse**, en valorisant le travail accompli."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("Barres en éventail × 4 passages"),
          description: t("4 passages sur des barres disposées en éventail, en variant l'entrée, pour travailler la précision sur des distances qui se resserrent ou s'élargissent."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de barres au trot, 6 passages cadence stable"),
          description: t("Maintiens une **cadence** de trot strictement identique sur 6 passages d'une même ligne de barres, pour développer la régularité et l'équilibre du cheval."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Cavalettis bas × 5 passages"),
          needsCavaletti: true,
          description: t("Enchaîne 5 passages sur une ligne de **cavalettis** bas (5-10 cm) au trot, pour développer la technique des membres sans la contrainte du saut."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, rênes longues"),
          description: t("Reviens au pas, **rênes longues**, et laisse le cheval s'étirer **encolure basse** pour décontracter le dos."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("Barre unique abordée des deux mains × 6"),
          description: t("Aborde une barre isolée 6 fois en alternant les mains, au pas puis au trot, pour vérifier que le cheval reste droit à l'approche quel que soit le sens."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de barres sur une courbe légère × 5 passages"),
          description: t("Dispose 3 à 4 barres sur une courbe légère (pas une ligne droite) et enchaîne 5 passages au trot, pour travailler l'équilibre et l'**incurvation** en plus de la régularité de la **foulée**."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions trot-pas au-dessus d'une grille de barres"),
          description: t("Place 4 à 5 barres rapprochées et alterne des passages au trot puis au pas dessus, pour renforcer l'**engagement** des postérieurs sans monter en vitesse."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, valorisation"),
          description: t("Termine au pas en valorisant largement le travail de précision accompli, pour ancrer une fin de séance positive."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas et trot, une barre seule au passage"),
          description: t("10 min de pas puis de trot ; passe une **barre au sol** seule au pas puis au trot, sur les deux mains, pour que le cheval la regarde sans s'en inquiéter."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Éventail de 4 barres sur un cercle, au trot"),
          description: t("Pose 4 barres en **éventail** sur un cercle de 20 m (environ 1,3 m entre elles au milieu). Passe au trot sur le milieu, puis vers l'extérieur pour allonger la foulée et vers l'intérieur pour la raccourcir."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de 4 barres au trot, 2 mains"),
          description: t("Une ligne de 4 barres espacées d'environ 1,3 m pour un cheval (1 m pour un poney). Aborde-la droit et au centre, 4 à 6 passages par main, en gardant une cadence régulière."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, rênes longues"),
          description: t("Termine par 5 min de pas en **rênes longues**, après avoir rangé les barres ensemble si possible : le cheval récupère pendant ce temps."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas et trot, une barre isolée au pas"),
          description: t("10 min de pas et de trot enlevé, en passant au pas sur une barre isolée à chaque tour pour que le cheval la regarde avant le travail."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("3 barres sur un cercle de 20 m, au trot × 6 par main"),
          description: t("Pose 3 barres sur un cercle de 20 m, une à chaque tiers. Passe au trot sur leur milieu, 6 fois par main, en gardant le même rythme entre les barres."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions autour d'une barre isolée × 6"),
          description: t("Fais une transition pas-trot 3 foulées avant une barre isolée, puis trot-pas 3 foulées après, 6 fois, pour travailler l'équilibre autour de la barre."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, rênes longues, loin des barres"),
          description: t("Termine par 5 min de pas rênes longues, loin des barres, pour que le cheval se détende."),
        },
      ],
    ],
  },
  OBSTACLE: {
    title: t("Obstacle — sauts"),
    focus: t("Technique de saut"),
    baseDurationMin: 45,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("Barre au sol puis cavaletti × 6 passages"),
          needsCavaletti: true,
          needsPoles: true,
          description: t("3 passages sur barre au sol puis 3 sur un petit **cavaletti**, au trot, pour affiner la précision avant d'introduire le saut."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("3 obstacles isolés, 2 abords chacun"),
          description: t("Travaille 3 obstacles isolés à la hauteur du jour (cf. repères techniques), 2 **abords** chacun en variant la main, pour développer la technique de saut sans enchaînement."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de 2-3 obstacles × 4 passages"),
          description: t("Enchaîne une ligne de 2 à 3 obstacles bas sur 4 passages, en respectant les distances de **foulées** indiquées, pour travailler le rythme et la régularité entre les efforts."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, valorisation"),
          description: t("Termine au pas, en valorisant largement le cheval, pour redescendre progressivement l'intensité."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min échauffement progressif avec transitions"),
          description: t("10 min au pas puis au trot avec 4 à 5 **transitions**, pour préparer le cheval mentalement et physiquement avant d'aborder le saut."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Travail de la foulée d'appel × 6 abords"),
          minRiderLevel: "GALOP_5_7",
          description: t("Travaille 6 **abords** d'un obstacle isolé en ajustant la **foulée d'appel** 2 à 3 mètres avant le saut, pour affiner ton sens du rythme et de la distance."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Enchaînement avec 3 changements de main"),
          minRiderLevel: "GALOP_5_7",
          description: t("Enchaîne plusieurs obstacles en intégrant 3 changements de main, pour travailler la maniabilité et l'anticipation."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas calme"),
          description: t("Termine par un retour au pas calme, en récompensant largement le cheval pour le travail fourni."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("Cavaletti puis petit obstacle isolé × 5 passages"),
          needsCavaletti: true,
          needsPoles: true,
          description: t("5 passages au trot, d'abord sur un **cavaletti** puis sur un obstacle isolé très bas, pour installer le rythme avant d'enchaîner sur le travail principal."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Gymnastique : 2-3 obstacles rapprochés × 5 passages"),
          description: t("Enchaîne 2 à 3 obstacles bas rapprochés (une **foulée** entre chaque, cf. repères techniques), au trot, pour développer la technique et la rapidité de réaction des membres sans vitesse excessive."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne en courbe légère × 4 passages"),
          description: t("Aborde une ligne de 2 obstacles disposée sur une courbe légère plutôt qu'une ligne droite, 4 passages en alternant les mains, pour travailler l'équilibre et l'anticipation du tracé."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, retour calme"),
          description: t("Termine par un retour au pas, rênes détendues, en valorisant le cheval pour le travail technique fourni."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("12 min pas, trot et galop avant de sauter"),
          description: t("12 min pour chauffer : pas actif, trot enlevé sur les deux mains, puis 2 à 3 tours de galop par main. Un cheval bien échauffé saute mieux et se blesse moins."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Croisillon puis vertical en ligne, au trot"),
          description: t("Commence par un **croisillon** abordé au trot, 3 à 4 fois. Monte ensuite un petit **vertical** à la sortie d'une ligne de 2 barres au sol : le cheval arrive droit et au bon endroit."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Doubler une ligne à 5 foulées au galop"),
          minRiderLevel: "GALOP_5_7",
          description: t("Deux petits obstacles à environ 22 m : une **ligne** à 5 foulées. Saute-la au galop en gardant la même cadence du début à la fin, sans pousser ni retenir au dernier moment."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("8 min pas, puis trot léger rênes longues"),
          description: t("Termine par un peu de trot léger rênes longues, puis 8 min de pas jusqu'à ce que la respiration soit revenue au calme."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min de plat avec transitions au galop"),
          needsPoles: true,
          description: t("10 min de plat : pas, trot enlevé et quelques transitions trot-galop aux deux mains, puis 2 passages au trot sur une barre au sol."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Petit vertical isolé, abord au trot × 6"),
          description: t("Un petit vertical à la hauteur du jour (cf. repères techniques), abordé au trot, 3 fois par main. Regarde loin après l'obstacle et reprends le trot calmement à la réception."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Croisillon sur un cercle de 20 m, 4 passages par main"),
          description: t("Place un croisillon bas sur un cercle de 20 m et saute-le au trot, 4 fois par main, en gardant la courbe avant et après l'obstacle."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("6 min pas rênes longues, puis les membres"),
          description: t("Termine par 6 min de pas rênes longues, puis passe la main sur ses membres avant de rentrer."),
        },
      ],
    ],
  },
  SORTIE_EXTERIEURE: {
    title: t("Sortie extérieure"),
    focus: t("Endurance & mental"),
    baseDurationMin: 60,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("15 min marche tranquille"),
          description: t("15 min de marche tranquille en extérieur pour mettre le cheval en confiance et chauffer les muscles progressivement."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("20 min trot enlevé, terrain plat, diagonales alternées"),
          description: t("Enchaîne 20 min de **trot enlevé** sur terrain plat, en alternant les **diagonales** toutes les 2-3 minutes, pour travailler l'endurance sans solliciter excessivement le dos."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("2 galops tranquilles de ~400 m si terrain sécurisé"),
          minRiderLevel: "GALOP_5_7",
          description: t("Si le terrain le permet, propose 2 galops tranquilles de ~400 m sur une ligne droite dégagée et sécurisée, en laissant le temps de revenir au trot entre les deux."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("10 min pas, étirements"),
          description: t("Termine par 10 min au pas en laissant le cheval s'étirer, pour bien récupérer avant le retour."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("15 min marche en terrain varié"),
          description: t("15 min de marche sur un terrain varié (montées, descentes légères) pour solliciter en douceur différents groupes musculaires."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("20 min trot assis sur de longues lignes"),
          minRiderLevel: "GALOP_5_7",
          description: t("Travaille 20 min de **trot assis** sur de longues lignes droites, pour développer ton équilibre et l'endurance du cheval."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Franchissement d'1-2 obstacles naturels"),
          description: t("Aborde calmement 1 à 2 obstacles naturels (fossé, talus, gué) pour développer la confiance et l'aisance en extérieur."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("10 min marche calme"),
          description: t("Termine par 10 min de marche calme pour permettre une bonne récupération avant le retour à l'écurie."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min marche en explorant un nouveau tracé"),
          description: t("10 min de marche en explorant si possible un tracé ou un environnement légèrement différent de d'habitude, pour stimuler l'attention du cheval dès le départ."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Alternance trot/pas par tranches de 5 min × 3"),
          description: t("Alterne 3 fois 5 min de **trot enlevé** et 5 min de pas actif, pour travailler l'endurance par paliers plutôt qu'en continu — plus facile à doser sur un terrain inconnu."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Passage d'1-2 éléments inhabituels du terrain"),
          description: t("Si l'occasion se présente, laisse le cheval observer puis franchir calmement 1 à 2 éléments inhabituels (pont, flaque, véhicule au loin), pour développer son aisance générale en extérieur."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("10 min marche, retour progressif"),
          description: t("Termine par 10 min de marche tranquille en revenant progressivement vers un terrain connu, pour une fin de sortie sereine."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas, rênes souples, terrain connu"),
          description: t("Pars au pas sur un terrain que le cheval connaît, rênes souples, pendant 10 min. Laisse-le regarder autour de lui avant de lui demander davantage."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Montées et descentes au pas"),
          description: t("Choisis un chemin avec quelques **côtes** et descends-les au pas, le cheval libre de la tête. Les montées au pas renforcent l'arrière-main et le dos sans fatiguer les membres."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("2 reprises de trot de 5 min sur terrain souple"),
          description: t("Sur un chemin plat et souple, deux reprises de 5 min de **trot enlevé**, en changeant de diagonale à mi-parcours, avec du pas entre les deux."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("10 min de pas pour rentrer"),
          description: t("Rentre toujours au pas, au moins les 10 dernières minutes, pour que le cheval arrive sec et calme à l'écurie."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas actif sur un chemin connu"),
          description: t("10 min de pas actif sur un chemin connu, rênes semi-longues, pour que le cheval se détende et regarde son environnement."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Trot enlevé par tranches de 3 min × 4"),
          description: t("Sur un chemin plat et souple, 4 fois 3 min de trot enlevé séparées de 2 min de pas, en changeant de diagonale à chaque reprise."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Arrêts et départs au pas sur le chemin × 5"),
          description: t("Demande 5 arrêts nets au pas sur le chemin, quelques secondes d'immobilité, puis un départ calme : de quoi garder le contrôle dehors."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Retour au pas, rênes longues, 10 min"),
          description: t("Rentre au pas les 10 dernières minutes, rênes longues, pour arriver au calme et sec."),
        },
      ],
    ],
  },
  TRAVAIL_A_PIED: {
    title: t("Travail à pied"),
    focus: t("Complicité & écoute"),
    baseDurationMin: 30,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pansage + observation"),
          description: t("10 min de pansage, en observant l'état général du cheval (**locomotion**, moral, sensibilités) avant de commencer."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Respect des distances × 8 arrêts/départs"),
          description: t("Travaille le respect de l'espace personnel en menant le cheval avec 8 arrêts/départs nets sur une ligne droite de 20 m."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("10 min longe ou liberté, 2 allures"),
          description: t("Propose 10 min de **longe** ou de liberté en demandant 2 allures distinctes (pas/trot), pour observer les allures et renforcer la communication par la voix et le corps."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min détente partagée"),
          description: t("Termine par 5 minutes calmes, sans exigence, pour renforcer simplement la relation."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("5 min désensibilisation à 1 objet nouveau"),
          description: t("5 min de **désensibilisation** à un objet nouveau (bâche, plot, ballon), en laissant le cheval l'explorer à son rythme, sans le forcer au contact."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Mène en main, 6 changements de direction/allure"),
          description: t("Travaille 6 changements de direction et d'allure en main sur un parcours simple, pour affiner l'écoute du cheval."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions à pied × 8 (arrêt/marche/reculer)"),
          description: t("Demande 8 **transitions** (arrêt / marche / reculer) en main, en cherchant une réponse de plus en plus rapide, pour renforcer la précision des réponses."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min temps calme"),
          description: t("Termine par 5 minutes sans exercice, juste présence et calme partagés."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("5 min marche en main libre, observation du comportement"),
          description: t("5 min de marche en main, **longe** détendue, en observant l'attitude générale du cheval (oreilles, regard, façon de suivre) avant de commencer l'exercice."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Slalom entre 4 plots, mené en main × 4 passages"),
          description: t("Mène le cheval en main à travers un slalom de 4 plots espacés de quelques mètres, 4 passages, pour travailler la précision du placement et l'écoute fine aux indications du meneur."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Immobilité prolongée pendant une tâche annexe (2 min)"),
          description: t("Demande une immobilité de 2 minutes pendant que tu effectues une tâche annexe (réglage de matériel, par exemple), pour renforcer la patience sans présence active continue."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min détente, retour au calme"),
          description: t("Termine par 5 minutes de présence calme, sans exigence, pour clore la séance sur une note détendue."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("5 min de marche en main, arrêts et départs"),
          description: t("Marche 5 min à côté du cheval en main, en demandant des arrêts et des départs à la voix et au geste, épaule à sa hauteur."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Reculer de 4 pas puis avancer, 5 fois"),
          description: t("Demande au cheval de **reculer** de 4 pas avec une légère pression sur la longe et la voix, puis d'avancer. Récompense dès qu'il cède : c'est le respect de l'espace qui se travaille."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Déplacer les hanches puis les épaules, 2 côtés"),
          description: t("Fais pivoter les **hanches** du cheval autour des antérieurs, puis les **épaules** autour des postérieurs, quelques pas de chaque côté, avec une pression légère et un relâchement immédiat."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Pansage calme et grattouilles"),
          description: t("Termine par un pansage tranquille et quelques grattouilles au garrot : la séance finit sur un moment agréable."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("5 min de marche en main, arrêts et départs"),
          description: t("5 min de marche en main autour de la carrière, avec quelques arrêts et départs, pour installer l'attention."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Passer au pas sur une barre au sol, en main × 6"),
          needsPoles: true,
          description: t("Mène le cheval en main au pas sur une barre au sol, 6 fois, en marchant à hauteur de son épaule et en le laissant baisser la tête pour la regarder."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Baisser la tête sur une pression légère × 5"),
          description: t("Avec une légère pression vers le bas sur le licol, demande au cheval de baisser la tête, et relâche dès qu'il cède. 5 fois, toujours dans le calme."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min de pansage au calme"),
          description: t("Termine par 5 min de pansage ou de caresses, au calme, pour finir sur un moment agréable."),
        },
      ],
    ],
  },
  RENFORCEMENT: {
    title: t("Renforcement musculaire"),
    focus: t("Tonicité & équilibre"),
    baseDurationMin: 40,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas-trot progressif"),
          description: t("10 min au pas puis au trot, en augmentant progressivement l'amplitude avant le travail de fond."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions pas-trot-pas × 12"),
          description: t("Multiplie 12 **transitions** pas-trot-pas réparties sur la séance, pour développer l'**engagement** des postérieurs et la tonicité générale."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("6 montées de côte douce si terrain dispo"),
          description: t("Si le terrain le permet, intègre 6 montées d'une pente douce au pas (voire au trot si le cheval est à l'aise), pour solliciter davantage la musculature."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min étirements"),
          description: t("Termine par 5 minutes d'étirements au pas pour relâcher les muscles sollicités pendant la séance."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("8 montées de côte douce, pas"),
          description: t("8 montées d'une côte douce au pas, pour renforcer l'arrière-main en début de séance."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Reculer en ligne droite × 6 séries de 8 pas"),
          description: t("Travaille 6 séries de 8 pas de reculer en ligne droite, pour développer la force et la coordination de l'arrière-main."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Cercles resserrés de 10 m × 4 par main"),
          description: t("Propose 4 cercles resserrés de 10 m de diamètre par main, au pas puis au trot, pour solliciter l'**engagement** et l'équilibre latéral."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas détendu"),
          description: t("Termine par un pas détendu de 5 minutes pour permettre une bonne récupération musculaire."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas-trot avec changements de direction réguliers"),
          description: t("10 min au pas puis au trot avec un changement de direction toutes les 2-3 min, pour solliciter les deux côtés du corps dès l'échauffement."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Allongements/raccourcissements de foulée au trot × 8"),
          minRiderLevel: "GALOP_5_7",
          description: t("Sur la longueur de la carrière, demande 8 allers-retours d'allongement puis raccourcissement de la **foulée** au trot, pour développer la poussée des postérieurs et la tonicité du dos."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Serpentine à 3 boucles, jambe intérieure active"),
          description: t("Trace une **serpentine** de 3 boucles en demandant un engagement actif de la jambe intérieure à chaque changement de courbe, pour renforcer la musculature latérale."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, étirements encolure"),
          description: t("Termine par 5 minutes au pas en laissant le cheval étirer son encolure, pour relâcher les muscles sollicités."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("12 min pas actif puis trot de mise en route"),
          description: t("12 min : pas actif d'abord, puis trot régulier sur les deux mains, pour échauffer les muscles avant l'effort."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions trot-galop-trot sur un cercle de 20 m"),
          minRiderLevel: "GALOP_5_7",
          description: t("Sur un cercle de 20 m, galop pendant un demi-tour puis trot pendant un demi-tour, 6 fois par main. Les **transitions** fréquentes font travailler l'arrière-main."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Barres au sol surélevées au pas, 6 passages"),
          needsPoles: true,
          description: t("4 barres légèrement **surélevées** (10 à 15 cm) espacées d'environ 0,9 m, passées au pas : le cheval lève les membres et travaille le dos. 6 passages en tout."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("8 min de pas en étirement"),
          description: t("Termine par 8 min de pas, l'encolure allongée vers le bas, jusqu'à ce que la respiration soit normale."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min pas actif puis trot enlevé"),
          description: t("10 min de pas actif puis de trot enlevé aux deux mains, pour échauffer avant les efforts."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Transitions pas-arrêt-pas × 10"),
          description: t("Enchaîne 10 transitions pas-arrêt-pas, chaque arrêt bien droit et chaque départ franc, pour engager les postérieurs."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Ligne de 4 cavalettis bas au trot × 6"),
          needsCavaletti: true,
          needsPoles: true,
          description: t("Une ligne de 4 cavalettis bas, environ 1,3 m entre eux pour un cheval (1 m pour un poney). Passe-la au trot 6 fois en tout, pour faire travailler le dos et les membres."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("5 min pas, encolure basse"),
          description: t("Termine par 5 min de pas en laissant l'encolure descendre, pour relâcher le dos."),
        },
      ],
    ],
  },
  RECUPERATION: {
    title: t("Récupération active"),
    focus: t("Détente & observation"),
    baseDurationMin: 30,
    exerciseVariants: [
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min marche en main"),
          description: t("10 min de marche en main, sans monter, pour favoriser une circulation douce sans charge."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Étirements doux de l'encolure, si à l'aise"),
          description: t("Propose quelques étirements doux de l'encolure (haut/bas, latéraux) si le cheval se montre à l'aise, sans jamais forcer."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("5 min d'observation de la locomotion"),
          description: t("Observe attentivement 5 min la **locomotion** du cheval au pas, pour repérer toute gêne ou amélioration."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Pas de travail monté tant que la forme n'est pas meilleure"),
          description: t("Laisse le travail monté de côté jusqu'à ce que la forme du cheval le permette à nouveau — la prudence prime sur le programme."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("15 min pansage complet"),
          description: t("15 min de pansage complet et minutieux, bon moment de contact sans aucune exigence physique."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("10 min liberté au paddock"),
          description: t("10 min de liberté au paddock, pour un mouvement naturel et non contraint."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("5 min d'observation du comportement"),
          description: t("Observe 5 minutes le comportement général (appétit, moral, façon de se déplacer) pour suivre l'évolution de sa forme."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Bilan vétérinaire/ostéopathe si besoin"),
          description: t("Si un doute persiste sur la récupération, prévois un point avec le vétérinaire ou l'**ostéopathe** avant de reprendre le travail."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min de soins (douche, pansage léger selon météo)"),
          description: t("10 min de soins doux (douche fraîche si la météo s'y prête, sinon pansage léger), sans aucune sollicitation physique, juste pour le confort du cheval."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("5 min de marche très calme en main, si à l'aise"),
          description: t("Si le cheval se montre à l'aise, propose 5 minutes de marche très calme en main sur terrain plat, sinon laisse-le simplement au repos complet."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Observation de l'appétit et du comportement au box/pré"),
          description: t("Observe l'appétit et le comportement général au box ou au pré dans les heures qui suivent, pour détecter tout signe inhabituel à signaler."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Pas de sollicitation supplémentaire"),
          description: t("Ne rajoute aucune sollicitation supplémentaire ce jour-là — la récupération prime sur toute idée de progression."),
        },
      ],
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("10 min de marche en main ou au pas"),
          description: t("10 min de marche en main ou au pas monté, très tranquillement, sans rien demander d'autre que d'avancer."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("15 min de pas en extérieur ou au paddock"),
          description: t("15 min de pas sur un terrain souple et plat, ou une sortie au paddock : le mouvement doux entretient la circulation sans charger le cheval."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("Étirements doux avec une friandise"),
          description: t("Propose une friandise que le cheval va chercher vers son épaule puis entre ses antérieurs, 3 fois de chaque côté, pour des **étirements** doux de l'encolure et du dos."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Pansage et vérification des membres"),
          description: t("Termine par un pansage et un passage de la main sur les membres : chaleur ou gonflement inhabituels se signalent au vétérinaire."),
        },
      ],
      // 5e variante (2026-12-11), à faire relire par un enseignant.
      [
        {
          phase: "ECHAUFFEMENT",
          title: t("5 min de marche en main, à son rythme"),
          description: t("5 min de marche en main, à son rythme, sans rien lui demander."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("10 min de pas en main sur un sol souple"),
          description: t("Marche 10 min à côté de ton cheval sur un sol souple et plat, au pas, en le laissant regarder autour de lui."),
        },
        {
          phase: "CORPS_DE_SEANCE",
          title: t("5 min d'herbe en main, si possible"),
          description: t("Si un coin d'herbe est accessible, laisse-le brouter 5 min en main : il se détend et marche à son rythme."),
        },
        {
          phase: "RETOUR_AU_CALME",
          title: t("Pansage au calme et coup d'œil aux membres"),
          description: t("Termine par un pansage au calme, en passant la main le long de chaque membre : chaleur ou gonflement, parles-en à ton vétérinaire."),
        },
      ],
    ],
  },
};
/** Exercice "bonus" tenant compte explicitement de l'objectif déclaré par le
 * cavalier à l'onboarding — injecté en complément du contenu de base (cf.
 * buildExercises), pour qu'un objectif comme "préparer une échéance" ou
 * "renforcer la complicité" se traduise en un vrai exercice concret plutôt
 * que de rester un simple thème affiché en haut de l'écran Planning. */
const GOAL_EXERCISE: Record<RiderGoal, ExerciseStepDraft> = {
  COMPETE: {
    phase: "CORPS_DE_SEANCE",
    title: t("Simulation d'épreuve, un seul passage"),
    description: t("Réalise l'exercice du jour en conditions d'épreuve : un seul passage, sans répéter même en cas d'erreur, comme face à un jury. Note ensuite à chaud ce qui a fonctionné et ce qui demande encore du travail."),
  },
  BONDING: {
    phase: "RETOUR_AU_CALME",
    title: t("5 min de complicité sans exigence"),
    description: t("Termine par 5 minutes sans aucun objectif technique : caresses, voix, simple présence côte à côte. Le seul but est de renforcer le lien, hors de toute notion de performance."),
  },
  FITNESS: {
    phase: "CORPS_DE_SEANCE",
    title: t("Bloc cardio supplémentaire : 6 min de trot soutenu"),
    description: t("Ajoute 6 minutes de **trot enlevé** soutenu (ou un galop tranquille si le terrain le permet) en plus du travail prévu, pour développer le fond physique. Arrête immédiatement en cas d'essoufflement marqué ou d'inconfort."),
  },
  EVENT_PREP: {
    phase: "CORPS_DE_SEANCE",
    title: t("Répétition dans les conditions réelles"),
    description: t("Reproduis autant que possible les conditions de l'échéance à venir (matériel, horaire, terrain) pour habituer le cheval aux conditions exactes du jour J."),
  },
  CONFIDENCE: {
    phase: "RETOUR_AU_CALME",
    title: t("Finir sur un exercice déjà maîtrisé"),
    description: t("Termine la séance sur un exercice simple, déjà réussi récemment, pour clore sur une réussite nette et renforcer la confiance avant de redescendre de cheval."),
  },
};
/** Matériel typiquement nécessaire selon le type de séance — déduit
 * automatiquement, affiché au cavalier pour préparer la séance en amont. */
export const SESSION_EQUIPMENT: Record<SessionType, string[]> = {
  DRESSAGE_BASICS: [t("Aucun matériel particulier")],
  ASSOUPLISSEMENT: [t("Aucun matériel particulier")],
  BARRES_AU_SOL: [t("4 à 6 barres au sol"), t("Plots ou soucoupes pour matérialiser les distances")],
  OBSTACLE: [t("Barres au sol"), t("2 à 3 obstacles bas (**cavalettis** ou **croisillons**)"), t("Plots de matérialisation")],
  SORTIE_EXTERIEURE: [t("Protections de travail (**guêtres** ou **protège-boulets**)"), t("Tenue adaptée à la météo")],
  TRAVAIL_A_PIED: [t("Licol et **longe** (ou **caveçon**)"), t("Stick ou **chambrière** si besoin"), t("Objet de **désensibilisation** selon l'exercice du jour")],
  RENFORCEMENT: [t("Aucun matériel obligatoire"), t("Terrain varié en option (côte, sol meuble)")],
  RECUPERATION: [t("Aucun matériel — privilégier le confort du cheval")],
};
/** Cheval de référence (≈ selle français/anglo-arabe moyen) sur lequel sont
 * calibrés les écartements ci-dessous — mis à l'échelle de la taille déclarée
 * du cheval (s'il y en a une) plutôt que figés : un poney et un grand cheval
 * n'ont pas la même amplitude de foulée. */
const REFERENCE_HEIGHT_CM = 160;

/** Écartement de barres au sol par allure, pour un cheval à hauteur de
 * référence — repères couramment enseignés (FFE/BPJEPS), pas une norme
 * absolue : la foulée réelle varie aussi avec l'équilibre et la décontraction
 * du cheval, pas seulement sa taille. */
const POLE_SPACING_BASE_CM: Record<"pas" | "trot" | "galop", number> = {
  pas: 85,
  trot: 135,
  galop: 330,
};

function poleSpacingCm(gait: "pas" | "trot" | "galop", horse: Horse): number {
  const scale = (horse.heightCm ?? REFERENCE_HEIGHT_CM) / REFERENCE_HEIGHT_CM;
  return Math.round((POLE_SPACING_BASE_CM[gait] * scale) / 5) * 5;
}

/** Distance entre deux obstacles d'une ligne, pour un cheval à hauteur de
 * référence : une foulée de galop (~3,50 m) par foulée demandée, plus un
 * forfait d'appel + réception (~3,50 m) — repère classique pour une ligne
 * "normale", à ajuster selon le profil de saut réel du cheval. */
const CANTER_STRIDE_CM = 350;
const LANDING_TAKEOFF_ALLOWANCE_CM = 350;

function lineDistanceCm(strides: number, horse: Horse): number {
  const scale = (horse.heightCm ?? REFERENCE_HEIGHT_CM) / REFERENCE_HEIGHT_CM;
  return Math.round(((strides * CANTER_STRIDE_CM + LANDING_TAKEOFF_ALLOWANCE_CM) * scale) / 10) * 10;
}

/** Hauteur de saut indicative par niveau du cheval — point de départ
 * raisonnable, pas une norme de concours (qui dépend du circuit réel, hors de
 * ce que l'app connaît) : à ajuster au ressenti, idéalement avec un
 * instructeur présent plutôt que suivi à la lettre. */
const JUMP_HEIGHT_RANGE_CM: Record<HorseLevel, [number, number]> = {
  UNTRAINED: [20, 40],
  CLUB: [40, 60],
  AMATEUR: [70, 90],
  PRO: [100, 120],
};

function jumpHeightCm(horse: Horse, intensity: SessionIntensity): number {
  // Niveau inconnu de cette version (ajouté plus tard) : repères du niveau Club.
  const [low, high] = JUMP_HEIGHT_RANGE_CM[horse.level] ?? JUMP_HEIGHT_RANGE_CM.CLUB;
  if (intensity === "LOW") return low;
  if (intensity === "HIGH") return high;
  return Math.round((low + high) / 2 / 5) * 5;
}

/** Nombre total d'efforts de saut (lignes comprises) jugé raisonnable sur UNE
 * séance, par niveau et intensité — au-delà, le risque de surmenage articulaire
 * dépasse le bénéfice technique, quel que soit le niveau du cheval. Repère de
 * bien-être courant, pas une règle gravée dans le marbre. */
const JUMP_COUNT_RANGE: Record<HorseLevel, [number, number]> = {
  UNTRAINED: [8, 12],
  CLUB: [12, 18],
  AMATEUR: [15, 20],
  PRO: [18, 25],
};

function jumpCount(horse: Horse, intensity: SessionIntensity): number {
  const [low, high] = JUMP_COUNT_RANGE[horse.level] ?? JUMP_COUNT_RANGE.CLUB;
  if (intensity === "LOW") return low;
  if (intensity === "HIGH") return high;
  return Math.round((low + high) / 2);
}

/** Catégorie usuelle (poney/cheval, seuil légal FFE à 1,48 m au garrot) — sert
 * surtout à formuler l'hypothèse de taille en clair plutôt qu'en centimètres
 * abstraits quand la taille réelle du cheval n'est pas connue. */
function horseSizeCategory(heightCm: number): string {
  if (heightCm < 120) return t("petit poney");
  if (heightCm < 148) return "poney";
  if (heightCm < 175) return "cheval";
  return t("grand cheval");
}

/** Rend explicite l'hypothèse de taille utilisée pour les écartements/hauteurs
 * ci-dessus — un repère silencieux serait trompeur si la taille réelle (poney
 * vs grand cheval) change beaucoup la pertinence du chiffre affiché. */
function heightAssumptionNote(horse: Horse): string {
  if (horse.heightCm) {
    return t("Repères ajustés à la taille de {name} (~{heightCm} cm, {horseSizeCategory}).", { name: horse.name, heightCm: horse.heightCm, horseSizeCategory: horseSizeCategory(horse.heightCm) });
  }
  return t("Taille de {name} non renseignée : repères calculés pour un {horseSizeCategory} standard (~{REFERENCE_HEIGHT_CM} cm) — renseigne sa taille au garrot dans sa fiche pour des repères ajustés à sa morphologie.", { name: horse.name, horseSizeCategory: horseSizeCategory(REFERENCE_HEIGHT_CM), REFERENCE_HEIGHT_CM: REFERENCE_HEIGHT_CM });
}

/** Nombre de transitions/changements d'allure visé sur la séance, proportionnel
 * à sa durée — un repère de densité de travail plutôt qu'un compte à respecter
 * à l'exercice près. */
function transitionCount(durationMin: number): number {
  return Math.max(6, Math.round(durationMin / 4));
}

/** Répartition longe / travail en main sur la durée de la séance — pour
 * donner un repère concret plutôt qu'un simple "un peu des deux". */
function inHandSplitMin(durationMin: number): { longe: number; main: number } {
  const longe = Math.round((durationMin * 0.5) / 5) * 5;
  return { longe, main: durationMin - longe };
}

/** Nombre de répétitions de côte visé, par intensité de la semaine. */
const HILL_REPS_RANGE: Record<SessionIntensity, [number, number]> = {
  LOW: [3, 4],
  MEDIUM: [5, 6],
  HIGH: [7, 8],
};

/** Part de la sortie consacrée au trot enlevé — le reste se répartit entre
 * l'échauffement/retour au pas et un éventuel temps de galop. */
function trotShareMin(durationMin: number): number {
  return Math.round((durationMin * 0.4) / 5) * 5;
}

/** Repères techniques chiffrés selon le type de séance — un complément
 * concret aux descriptions d'exercice (cf. SESSION_META), pas une
 * prescription stricte : la hauteur/l'écartement réels se règlent au ressenti
 * du jour, ce ne sont que des points de départ raisonnables. Vide pour les
 * types où chiffrer n'apporte rien (récupération, repos actif). */
export function buildSetupNotes(
  type: SessionType,
  horse: Horse,
  intensity: SessionIntensity,
  durationMin: number
): string[] {
  switch (type) {
    case "BARRES_AU_SOL":
      return [
        heightAssumptionNote(horse),
        t("Écartement au pas : ~{poleSpacingCm} cm", { poleSpacingCm: poleSpacingCm("pas", horse) }),
        t("Écartement au trot : ~{poleSpacingCm} cm", { poleSpacingCm: poleSpacingCm("trot", horse) }),
        t("Écartement au galop (barres de réglage) : ~{poleSpacingCm} cm", { poleSpacingCm: poleSpacingCm("galop", horse) }),
      ];
    case "OBSTACLE":
      return [
        heightAssumptionNote(horse),
        t("Hauteur indicative : ~{jumpHeightCm} cm (repère de départ, à ajuster au ressenti)", { jumpHeightCm: jumpHeightCm(horse, intensity) }),
        t("Distance de ligne à 1 **foulée** : ~{lineDistanceCm} cm", { lineDistanceCm: lineDistanceCm(1, horse) }),
        t("Distance de ligne à 2 **foulées** : ~{lineDistanceCm} cm", { lineDistanceCm: lineDistanceCm(2, horse) }),
        t("Volume total d'efforts de saut sur la séance : ~{jumpCount} (lignes comprises)", { jumpCount: jumpCount(horse, intensity) }),
      ];
    case "DRESSAGE_BASICS":
    case "ASSOUPLISSEMENT":
      return [
        t("Repère : **voltes**/cercles de 15 à 20 m de diamètre"),
        t("Repère : ~{transitionCount} **transitions**/changements d'allure répartis sur la séance", { transitionCount: transitionCount(durationMin) }),
      ];
    case "TRAVAIL_A_PIED": {
      const { longe, main } = inHandSplitMin(durationMin);
      return [
        t("Repère : cercle de **longe** de 15 à 20 m de diamètre si travail en longe"),
        t("Répartition indicative : ~{longe} min de longe/liberté, ~{main} min d'exercices en main", { longe: longe, main: main }),
      ];
    }
    case "RENFORCEMENT": {
      const [low, high] = HILL_REPS_RANGE[intensity];
      return [
        t("Repère : pente légère (5-8 %) sur 100 à 150 m si le terrain s'y prête"),
        t("Repère : {low} à {high} montées si travail en côte", { low: low, high: high }),
      ];
    }
    case "SORTIE_EXTERIEURE":
      return [t("Repère : ~{trotShareMin} min de **trot enlevé** cumulées sur la sortie, au confort du cheval", { trotShareMin: trotShareMin(durationMin) })];
    case "RECUPERATION":
      return [];
    default:
      return [];
  }
}
/** Restrictions spécifiques par condition de santé déclarée — seules les
 * conditions ayant un impact connu sur l'effort/l'impact articulaire ont une
 * règle ; les autres (allergies, coliques...) restent un point de vigilance
 * sans restriction d'exercice (cf. buildPersonalizationNotes). */
export const HEALTH_CONDITION_RULES: Record<string, { excludeTypes: SessionType[]; maxIntensity?: SessionIntensity; note: string }> = {
  Arthrose: {
    excludeTypes: ["OBSTACLE"],
    maxIntensity: "MEDIUM",
    note: t("**Arthrose** signalée : travail de saut écarté, échauffement plus long recommandé."),
  },
  Fourbure: {
    excludeTypes: ["OBSTACLE", "BARRES_AU_SOL"],
    maxIntensity: "MEDIUM",
    note: t("**Fourbure** signalée : travail à fort impact écarté, terrain souple à privilégier."),
  },
  "Tendinite chronique": {
    excludeTypes: ["OBSTACLE"],
    maxIntensity: "MEDIUM",
    note: t("**Tendinite** chronique signalée : travail de saut écarté par précaution."),
  },
  "Problème de dos": {
    excludeTypes: ["OBSTACLE"],
    maxIntensity: "MEDIUM",
    note: t("Problème de dos signalé : saut écarté ; pense à faire vérifier la selle et l'équilibre du cavalier."),
  },
  "Problème de pieds / sabots": {
    excludeTypes: ["OBSTACLE"],
    maxIntensity: "MEDIUM",
    note: t("Problème de pieds/sabots signalé : terrain dur à éviter, saut écarté par précaution."),
  },
  "Souffle / problème respiratoire": {
    excludeTypes: [],
    maxIntensity: "MEDIUM",
    note: t("Problème respiratoire signalé : intensité plafonnée, surveille l'essoufflement à l'effort."),
  },
  "Problème de vue": {
    excludeTypes: ["OBSTACLE"],
    note: t("Problème de vue signalé : terrain connu à privilégier, saut écarté par précaution."),
  },
};
/** Types de séance dans lesquels il est pertinent de travailler concrètement
 * un point faible déclaré — un point faible "Saut" n'a rien à faire sur une
 * séance de dressage à plat sans matériel d'obstacle, par exemple. Les tags
 * absents de cette table (Mental, Gestion du stress, Concentration...) sont
 * transversaux : pertinents quel que soit le type de séance technique. */
const WEAKNESS_RELEVANT_TYPES: Partial<Record<string, SessionType[]>> = {
  "Dressage à plat": ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  Saut: ["OBSTACLE", "BARRES_AU_SOL"],
  "Contact / bouche": ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "OBSTACLE"],
  Impulsion: ["DRESSAGE_BASICS", "RENFORCEMENT"],
  Planeur: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  Endurance: ["SORTIE_EXTERIEURE", "RENFORCEMENT"],
  Souplesse: ["ASSOUPLISSEMENT", "DRESSAGE_BASICS"],
};
/** Pioche un élément d'une liste en rotation déterministe sur l'index donné —
 * utilisé pour faire tourner points faibles et variantes d'exercices au fil
 * des semaines plutôt que de toujours utiliser le premier. */
function rotate<T>(list: T[], index: number): T | undefined {
  if (list.length === 0) return undefined;
  return list[index % list.length];
}
const TECHNICAL_SESSION_TYPES: SessionType[] = [
  "DRESSAGE_BASICS",
  "OBSTACLE",
  "BARRES_AU_SOL",
  "ASSOUPLISSEMENT",
  "RENFORCEMENT",
  "SORTIE_EXTERIEURE",
];

/** Part de la durée totale de la séance allouée à chaque étape de base, par
 * position (échauffement ~20 %, 2 blocs de corps de séance ~35 %/~30 %,
 * retour au calme ~15 %) — structure standard d'une séance d'équitation,
 * appliquée uniformément plutôt que recalculée par type. */
const STEP_DURATION_SHARE = [0.2, 0.35, 0.3, 0.15];
/** Part allouée à l'exercice "bonus" (point faible du cheval ou objectif du
 * cavalier) quand il est ajouté en 5e étape — un supplément ciblé, pas un
 * bloc de séance à part entière, donc volontairement plus court. */
const BONUS_EXERCISE_SHARE = 0.15;
function withDuration(draft: ExerciseStepDraft, sessionDurationMin: number, share: number): ExerciseStep {
  return { ...draft, durationMin: Math.max(1, Math.round(sessionDurationMin * share)) };
}
/**
 * `variantIndex` est le nombre de fois où CE type de séance a déjà été
 * programmé plus tôt dans le programme (cf. `generateProgram`, compteur
 * `typeOccurrence`) — pas le numéro de semaine. Avec un pool de discipline
 * court (3-4 types), le numéro de semaine cyclerait le jour de la semaine où
 * tombe chaque type bien avant d'avoir épuisé les variantes disponibles ;
 * indexer sur l'occurrence réelle du type garantit que les 3 variantes sont
 * vues avant qu'aucune ne se répète, peu important le rythme du cavalier.
 * `recuperationSession` (substitution dynamique pour le repos auto, cf.
 * program/store.tsx) continue de passer un simple numéro de semaine — usage
 * secondaire, pas la rotation régulière du programme.
 */
export function buildExercises(
  type: SessionType,
  variantIndex: number,
  horse: Horse,
  goal: RiderGoal | null,
  sessionDurationMin: number
): ExerciseStep[] {
  const meta = SESSION_META[type];
  const variant = rotate(meta.exerciseVariants, variantIndex) ?? meta.exerciseVariants[0];
  const base = variant.map((step, i) => withDuration(step, sessionDurationMin, STEP_DURATION_SHARE[i] ?? 0.25));

  if (!TECHNICAL_SESSION_TYPES.includes(type)) return base;

  // Ne cible que les points faibles pertinents pour CE type de séance (cf.
  // WEAKNESS_RELEVANT_TYPES) — un tag transversal (absent de cette table)
  // reste pertinent partout.
  const relevantWeaknesses = horse.weaknesses.filter((w) => {
    const relevantTypes = WEAKNESS_RELEVANT_TYPES[w];
    return !relevantTypes || relevantTypes.includes(type);
  });
  const weakness = rotate(relevantWeaknesses, variantIndex);
  const weaknessDraft: ExerciseStepDraft | null = weakness
    ? {
        phase: "CORPS_DE_SEANCE",
        title: t("Travail ciblé : {v}", { v: t(weakness).toLowerCase() }),
        description: t("Accorde une attention particulière à ce point faible signalé pendant la séance, sans le forcer."),
      }
    : null;
  const goalDraft = goal ? GOAL_EXERCISE[goal] : null;

  // Si les deux s'appliquent, alterne d'une occurrence à l'autre plutôt que
  // d'empiler systématiquement les deux — une séance reste lisible avec un
  // seul exercice "bonus" à la fois.
  const bonus =
    weaknessDraft && goalDraft ? (variantIndex % 2 === 0 ? weaknessDraft : goalDraft) : weaknessDraft ?? goalDraft;

  if (!bonus) return base;
  return [...base, withDuration(bonus, sessionDurationMin, BONUS_EXERCISE_SHARE)];
}

/** Plafonne une intensité à un maximum donné — utilisé pour appliquer les
 * restrictions de santé/blessure ci-dessus à l'intensité choisie par le
 * cavalier lors de la création manuelle d'une séance. */
export function capAt(current: SessionIntensity, max: SessionIntensity): SessionIntensity {
  const order: SessionIntensity[] = ["LOW", "MEDIUM", "HIGH"];
  return order.indexOf(current) > order.indexOf(max) ? max : current;
}

