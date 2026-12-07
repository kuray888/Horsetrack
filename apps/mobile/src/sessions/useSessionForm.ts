import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import type { Horse } from "@/horses/store";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { findPlannedSessionToComplete } from "@/sessions/plannedDuplicate";
import { INTENSITY_META } from "@/sessions/components/SessionCard";
import { durationFor, emptyForm, formFromSession, type SessionForm } from "@/planning/sessionForm";
import { assignableRiders, riderColumns } from "@/planning/riders";
import { notifyPlanning } from "@/planning/planningNotify";
import type { SessionFormCard } from "@/planning/components/SessionFormCard";
import { useHorseTeam } from "@/horses/team";
import { useHorseRights } from "@/horses/useHorseRights";
import {
  hiddenTargetsMessage,
  MAX_ENTRIES_PER_SUBMIT,
  needsExplicitHorseChoice,
  resolveTargetHorseIds,
  shouldOfferHorseChoice,
  targetsOutsideView,
} from "@/horses/selectableHorses";
import { NEVER_RECURRENCE, computeRecurrenceDates } from "@/lib/recurrence";
import { OTHER_OPTION } from "@/onboarding/options";
import { markFormSaved } from "@/lib/formSession";
import { track } from "@/lib/analytics";
import { celebrateSave } from "@/today/saveRewardStore";
import { useToast } from "@/components/Toast";
import { t } from "@/i18n";

type CardProps = Parameters<typeof SessionFormCard>[0];

/**
 * État et logique du formulaire de séance (création, modification), sortis
 * du Planning (1.4.0) pour que l'Accueil ouvre la séance PAR-DESSUS lui-même,
 * comme le soin et le souvenir, au lieu d'envoyer sur le Planning : un même
 * formulaire n'existe qu'une fois. L'écran dit ce qu'il montre (chevaux
 * proposables, cible par défaut, chevaux affichés) ; `cardProps` se passe tel
 * quel à <SessionFormCard />.
 */
export function useSessionForm({
  selectableHorses,
  defaultHorseIds,
  visibleHorseIds,
  targetHorse,
  onEditStart,
}: {
  selectableHorses: Horse[];
  defaultHorseIds: string[];
  /** Chevaux que l'écran affiche (cf. targetsOutsideView). */
  visibleHorseIds: string[];
  targetHorse: Horse | null;
  onEditStart?: () => void;
}) {
  const { sessions, addSession, updateSession, toggleCompleted } = useSessions();
  const toast = useToast();
  const rights = useHorseRights();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SessionForm>(emptyForm());
  /** Verrou de soumission. handleSubmit est synchrone : deux appuis
   * rapprochés sur « Ajouter » sont deux événements distincts qui lisent tous
   * deux l'état d'avant le rendu suivant, et créent deux séances identiques
   * — indiscernables ensuite, et à supprimer une par une. Une ref, et non un
   * state : seule une écriture immédiatement visible protège la fenêtre entre
   * les deux appuis (un setState ne serait lu qu'au rendu suivant).
   *
   * Il n'est PAS relâché après une soumission réussie — le formulaire est
   * alors fermé — mais à chaque (ré)ouverture du formulaire et si la
   * soumission a été refusée. La réouverture est détectée par un effet (cf.
   * plus bas) et non dans `openCreateForm` : celle-ci est aussi appelée
   * PENDANT le rendu (arrivée de ?openForm=session), où écrire dans une ref
   * est interdit. */
  const sessionSubmitLock = useRef(false);
  // Détails facultatifs (heure, intensité, répétition, notes) repliés par
  // défaut : la saisie courante tient dans type + date + durée, et déplier
  // reste à un appui. L'état vit ici et non dans `form` : il ne décrit pas la
  // séance, et `emptyForm()` le remettrait à zéro entre deux créations.
  const [showSessionDetails, setShowSessionDetails] = useState(false);

  // Une nouvelle soumission redevient légitime dès que le formulaire
  // s'ouvre — quel que soit le chemin d'ouverture (appui, ou arrivée de
  // ?openForm=session traitée pendant le rendu). Un effet est le seul endroit
  // où toucher la ref sans enfreindre les règles de React.
  useEffect(() => {
    if (showForm) sessionSubmitLock.current = false;
  }, [showForm]);

  function openCreateForm(date?: Date, prefill?: SessionForm) {
    setEditingId(null);
    const base = prefill ?? emptyForm();
    setForm(date ? { ...base, date } : base);
    setShowSessionDetails(false);
    setShowForm(true);
  }

  function openEditForm(session: TrainingSession) {
    setEditingId(session.id);
    setForm(formFromSession(session));
    onEditStart?.();
    // En édition, tout ce qui a été saisi doit rester visible : replier des
    // champs déjà renseignés les ferait passer pour perdus.
    setShowSessionDetails(true);
    setShowForm(true);
  }

  function handleSubmit() {
    if (sessionSubmitLock.current) return;
    sessionSubmitLock.current = true;
    // Refusée (date manquante, aucun cheval visé, plafond dépassé) : rien n'a
    // été écrit et le formulaire reste ouvert, donc le bouton doit redevenir
    // utilisable une fois la saisie corrigée.
    if (!submitSession()) sessionSubmitLock.current = false;
  }

  /** Corps de handleSubmit. Retourne `false` sur chacun de ses refus, pour
   * que le verrou ci-dessus sache s'il doit être relâché. */
  function submitSession(): boolean {
    // Cheval de la séance créée, pour la récompense après saisie.
    let rewardTarget: string | null = null;
    if (!form.date) return false;
    // `activityType` reste la valeur technique déjà choisie (jamais "Autre") ;
    // `customActivityLabel` ne porte le texte que si "Autre" est réellement
    // sélectionné — même règle que Goal.type/customType.
    const customActivityLabel = form.typeSelection === OTHER_OPTION ? form.customActivityLabel.trim() || null : null;
    let hiddenNames: string[] = [];
    if (editingId) {
      const existing = sessions.find((s) => s.id === editingId);
      if (!existing) return false;
      const nextRider = riderColumns(form.riderUserId, form.riderOther ? form.riderName : "");
      if (nextRider.riderUserId && nextRider.riderUserId !== rights.me && nextRider.riderUserId !== existing.riderUserId) {
        notifyPlanning("session", existing.id, "assigned");
      }
      updateSession({
        ...existing,
        activityType: form.activityType,
        customActivityLabel,
        date: form.date,
        time: form.time,
        durationMinutes: durationFor(form),
        intensity: form.intensity,
        notes: form.notes,
        ...nextRider,
      });
    } else {
      // form.recurrence "custom" : crée une séance identique à chaque date
      // calculée (cf. src/lib/recurrence.ts) — pas de notion de "série" liée
      // côté modèle, chaque occurrence est une TrainingSession indépendante
      // (éditable/supprimable une par une).
      //
      // Chevaux × dates, comme pour les rendez-vous (cf. useAppointmentForm) :
      // une séance complète et indépendante par cheval visé. Sans choix
      // explicite, la cible par défaut de la vue s'applique — TOUS les chevaux
      // en vue « Tous », le cheval ciblé sinon (jamais le seul cheval actif
      // quand « Tous » est posé, bug du 2026-09-20).
      const sessionHorseIds = shouldOfferHorseChoice(selectableHorses, defaultHorseIds)
        ? resolveTargetHorseIds(form.horseIds, selectableHorses, defaultHorseIds)
        : defaultHorseIds;
      // Ceinture du bouton désactivé (cf. missingHorseChoice) : en vue
      // « Tous », aucun cheval n'est visé tant que rien n'est coché.
      if (missingHorseChoice) {
        Alert.alert(t("Pour quel cheval ?"), t("Choisis au moins un cheval avant d'enregistrer cette séance."));
        return false;
      }
      const sessionTargets = sessionHorseIds.length > 0 ? sessionHorseIds : [targetHorse?.id ?? null];
      rewardTarget = sessionTargets[0] ?? null;
      // Une séance déjà faite décrit un fait passé : la répéter dans le futur
      // n'a pas de sens, et le champ est masqué dans ce cas (cf. le JSX) —
      // ignoré ici aussi, au cas où une valeur resterait d'avant la bascule.
      const occurrenceDates = computeRecurrenceDates(form.date, form.completed ? NEVER_RECURRENCE : form.recurrence);
      // Même garde-fou que pour les rendez-vous (cf. MAX_ENTRIES_PER_SUBMIT).
      // La récurrence plafonne à 52 occurrences PAR cheval (cf.
      // lib/recurrence.ts) : sans cette borne, 5 chevaux en vue « Tous »
      // faisaient 260 séances en un seul appui — autant d'écritures locales et
      // de push cloud simultanés, best-effort et sans reprise (cf.
      // sessions/store.tsx). Le bouton est déjà désactivé au-delà, ceci n'est
      // qu'une ceinture.
      if (sessionTargets.length * occurrenceDates.length > MAX_ENTRIES_PER_SUBMIT) {
        Alert.alert(
          t("Trop de séances d'un coup"),
          t("Une création est limitée à {MAX_ENTRIES_PER_SUBMIT} séances (chevaux × répétitions). Réduis la répétition ou le nombre de chevaux.", { MAX_ENTRIES_PER_SUBMIT: MAX_ENTRIES_PER_SUBMIT })
        );
        return false;
      }
      // Chevaux AFFICHÉS, et non cible par défaut : en vue « Tous » celle-ci
      // est vide alors que la vue montre toute l'écurie (cf. targetsOutsideView).
      hiddenNames = targetsOutsideView(sessionHorseIds, visibleHorseIds).map(
        (id) => selectableHorses.find((h) => h.id === id)?.name ?? t("un autre cheval")
      );
      // Cavalier : celui choisi pour un cheval seul ; une demi-pension ou un
      // cavalier qui planifie sans choisir planifie pour lui-même.
      const rider =
        sessionTargets.length === 1
          ? riderColumns(form.riderUserId, form.riderOther ? form.riderName : "")
          : { riderUserId: null, riderName: null };
      if (!rider.riderUserId && !rider.riderName && !canAssignOthers && rights.me) rider.riderUserId = rights.me;
      const assignsSomeoneElse = !!rider.riderUserId && rider.riderUserId !== rights.me;
      if (rider.riderName || assignsSomeoneElse) {
        track("session_assigned", { account: !!rider.riderUserId, count: occurrenceDates.length });
      }
      const created: string[] = [];
      const batchSize = sessionTargets.length * occurrenceDates.length;
      for (const sessionHorseId of sessionTargets) {
        for (const date of occurrenceDates) {
          created.push(
            addSession({
              ...rider,
              horseId: sessionHorseId,
              activityType: form.activityType,
              customActivityLabel,
              date,
              time: form.time,
              durationMinutes: durationFor(form),
              intensity: form.intensity,
              notes: form.notes,
              completed: form.completed,
            }, { source: "form", batchSize, batchIndex: created.length, recurring: occurrenceDates.length > 1 })
          );
        }
      }
      // Le cavalier est prévenu de la première séance seulement : une série
      // répétée ne doit pas envoyer une notification par semaine d'un coup.
      if (assignsSomeoneElse && created[0]) notifyPlanning("session", created[0], "assigned");
    }
    const createdCount = editingId ? 0 : sessionCreateCount;
    markFormSaved();
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    setShowSessionDetails(false);
    // Une séance faite, une seule, visible ici : la récompense après saisie
    // (cf. today/saveReward.ts) remplace le message.
    const rewardHorseId = !editingId && createdCount === 1 && form.completed && hiddenNames.length === 0 ? rewardTarget : null;
    if (rewardHorseId) {
      celebrateSave("session", rewardHorseId);
      return true;
    }
    // Confirmation en toast, en bas : le bandeau en haut de l'écran restait
    // hors de vue quand on remplissait le formulaire plus bas.
    toast.show(
      editingId
        ? t("Séance modifiée.")
        : createdCount > 1
          ? t("{createdCount} séances enregistrées.", { createdCount: createdCount })
          : form.completed
            ? t("Séance enregistrée comme faite.")
            : t("Séance planifiée.")
    );
    // Une séance créée pour un cheval que la vue n'affiche pas semblerait
    // perdue : on le dit (cf. hiddenTargetsMessage). L'alerte prime sur la
    // confirmation discrète ci-dessus, elle demande un accusé de réception.
    if (hiddenNames.length > 0) Alert.alert(t("Séance enregistrée"), hiddenTargetsMessage(hiddenNames));
    return true;
  }


  function close() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    setShowSessionDetails(false);
  }

  // Nombre de séances que la soumission va créer : occurrences × chevaux
  // visés. Même calcul que handleSubmit, sinon le bouton mentirait.
  const sessionOccurrenceCount =
    form.recurrence.mode === "custom" && form.date ? computeRecurrenceDates(form.date, form.recurrence).length : 1;
  const sessionHorseCount =
    editingId || !shouldOfferHorseChoice(selectableHorses, defaultHorseIds)
      ? 1
      : Math.max(1, resolveTargetHorseIds(form.horseIds, selectableHorses, defaultHorseIds).length);
  const sessionCreateCount = sessionOccurrenceCount * sessionHorseCount;
  /** Ce que contiennent les détails repliés, résumé sur la ligne qui les
   * déplie. Les replier ne doit pas rendre invisible ce qui sera enregistré :
   * l'intensité est préremplie (« Modérée »), et une séance partirait avec
   * cette valeur sans que rien à l'écran ne l'ait montrée. */
  const sessionDetailsSummary = [
    form.time.trim() ? form.time.trim() : t("sans heure"),
    t("intensité {v}", { v: INTENSITY_META[form.intensity].label.toLowerCase() }),
    form.notes.trim() ? t("avec note") : t("sans note"),
    !editingId && !form.completed && form.recurrence.mode === "custom" ? t("répétée") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  // Vue « Tous » sans aucune case cochée : rien n'est visé, le bouton reste
  // désactivé (même règle que les formulaires rendez-vous/dépense).
  const missingHorseChoice = !editingId && needsExplicitHorseChoice(form.horseIds, selectableHorses, defaultHorseIds);
  // « Qui monte ? » (cf. planning/riders.ts) : seulement quand la séance vise
  // un seul cheval — l'équipe dépend du cheval.
  const riderHorseId: string | null = editingId
    ? (sessions.find((s) => s.id === editingId)?.horseId ?? null)
    : (() => {
        const ids = shouldOfferHorseChoice(selectableHorses, defaultHorseIds)
          ? resolveTargetHorseIds(form.horseIds, selectableHorses, defaultHorseIds)
          : defaultHorseIds;
        if (ids.length > 1) return null;
        return ids[0] ?? targetHorse?.id ?? null;
      })();
  const riderTeam = useHorseTeam(riderHorseId);
  const riderRole = rights.roleFor(riderHorseId);
  const riderMembers = assignableRiders(riderRole, riderTeam, rights.me);
  const canAssignOthers = rights.can(riderHorseId, "manage_sessions");
  /** Séance déjà planifiée que cette saisie ferait doublonner (cf.
   * findPlannedSessionToComplete pour la règle et ses garde-fous) — cherchée
   * dans TOUTES les séances et pas seulement celles de la vue : la séance
   * prévue existe indépendamment du filtre affiché. Jamais en édition. */
  const plannedSessionToComplete = useMemo(() => {
    if (editingId) return null;
    const targetIds = shouldOfferHorseChoice(selectableHorses, defaultHorseIds)
      ? resolveTargetHorseIds(form.horseIds, selectableHorses, defaultHorseIds)
      : defaultHorseIds;
    return findPlannedSessionToComplete(sessions, targetIds, form.date, form.completed);
  }, [editingId, form.completed, form.date, form.horseIds, selectableHorses, defaultHorseIds, sessions]);
  // Cf. handleSubmit : au-delà, la soumission refuse. Le bouton le dit avant,
  // plutôt que de laisser l'utilisateur buter sur une alerte (même traitement
  // que le formulaire de rendez-vous, cf. AppointmentForm `overLimit`).
  const sessionOverLimit = !editingId && sessionCreateCount > MAX_ENTRIES_PER_SUBMIT;

  const cardProps: CardProps = {
    form,
    setForm,
    editing: !!editingId,
    selectableHorses,
    defaultHorseIds,
    offerHorseChoice: shouldOfferHorseChoice(selectableHorses, defaultHorseIds),
    onCompletePlanned: plannedSessionToComplete
      ? () => {
          toggleCompleted(plannedSessionToComplete.id);
          close();
          toast.show(t("Séance planifiée marquée comme faite."));
        }
      : null,
    showDetails: showSessionDetails,
    onToggleDetails: () => setShowSessionDetails((v) => !v),
    detailsSummary: sessionDetailsSummary,
    overLimit: sessionOverLimit,
    createCount: sessionCreateCount,
    missingHorseChoice,
    riders:
      riderHorseId && riderMembers.length > 0
        ? { members: riderMembers, me: rights.me, allowOther: canAssignOthers, prominent: riderTeam.length > 1 }
        : null,
    onCancel: close,
    onSubmit: handleSubmit,
  };

  return { showForm, editingId, openCreateForm, openEditForm, close, cardProps };
}
