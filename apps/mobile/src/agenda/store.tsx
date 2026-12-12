import { undoableRemoval, withoutPending } from "@/lib/undo/undoableRemoval";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { readJsonChecked, removeJson, writeJson } from "@/lib/localStore";
import { usePersist } from "@/lib/usePersist";
import type { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "@/theme/colors";
import { cancelAllReminders, cancelReminder, type ReminderOption } from "@/lib/notifications";
import { cancelEmailReminder } from "@/lib/emailReminders";
import {
  pushDocument,
  deleteDocumentRemote,
  pushAppointment,
  deleteAppointmentRemote,
  pushJournalEntry,
  deleteJournalEntryRemote,
  pushCompetitionEntry,
  pushAppointmentWithEntries,
  deleteCompetitionEntryRemote,
  pushExpense,
  deleteExpenseRemote,
  retryPendingDocumentUploads,
  retryPendingJournalUploads,
} from "@/lib/cloudSync";
import {
  DEFAULT_CHECKLIST_LABELS,
  applyChecklistTemplate,
  buildChecklist,
  moveChecklistItemTo,
  normalizeChecklistLabels,
} from "@/agenda/checklistTemplate";
import { resolveLocalFileUri } from "@/lib/imagePicker";
import { useHorses } from "@/horses/store";
import type { Discipline } from "@/onboarding/store";
import { track } from "@/lib/analytics";
import { markPremiumActivated } from "@/subscription/trialLifecycle";
import { mergeRemote, pickFileUrl, unsyncedLocalIds } from "@/lib/mergeRemote";
import { isHorseOnServer, noteRemoteSnapshot, syncGuard } from "@/lib/remoteIndex";
import { pendingIdsFor } from "@/lib/syncQueue";
import { cancelRemindersOf, rescheduleReminders } from "@/agenda/remoteMergeEffects";
import { cleanCompetitionEntry } from "@/agenda/competitionEntry";
import { hasUnsentJournalMedia, mergeJournalVideo, videoRemovedAfterEdit } from "@/agenda/journalMedia";
import { mergeActivityType } from "@/agenda/activityKinds";
import { columnCaughtUp, columnState } from "@/lib/schemaGaps";
import { t } from "@/i18n";
import type { ActivityType } from "@/agenda/activityKinds";

/**
 * Rendez-vous et documents, persistés localement (en attendant Supabase) —
 * accessible depuis tout l'app (pas seulement l'écran Agenda) pour que Today
 * puisse afficher les vrais prochains rendez-vous dans "À venir" plutôt que
 * des données factices déconnectées.
 */

export type AppointmentType =
  | "veto"
  | "osteo"
  | "masseur"
  | "marechal"
  | "dentiste"
  | "vaccination"
  | "vermifuge"
  | "traitement"
  | "concours"
  | "autre";
export type DocumentCategory = "facture" | "rapport" | "ordonnance" | "autre";
export type { ActivityType } from "@/agenda/activityKinds";
export type ExpenseCategory =
  | "veto"
  | "marechal"
  | "dentiste"
  | "osteo"
  | "concours"
  | "pension"
  | "alimentation"
  | "complements"
  | "materiel"
  | "transport"
  | "coaching"
  | "autre";

export type ChecklistItem = { id: string; label: string; checked: boolean };

/** Niveau d'un concours — un international dure souvent 4 à 5 jours (cf.
 * Appointment.endDate). */
export type CompetitionLevel = "national" | "international";

/** Épreuve d'un concours — N par rendez-vous de type "concours" (cf.
 * CompetitionEntry côté schema.prisma). Table dédiée côté serveur plutôt
 * qu'un champ JSON comme ChecklistItem : plus riche par ligne et destinée à
 * grandir en nombre. */
export type CompetitionEntry = {
  id: string;
  name: string;
  discipline: Discipline;
  time: string;
  /** Résultat saisi après l'épreuve. Null tant que pas encore renseigné. */
  result: string | null;
};

/** Libellés/icônes d'affichage pour ActivityType — utilisé par le journal
 * (cf. les formulaires de rendez-vous) et par la planification manuelle de séances (cf.
 * sessions/store.tsx, (tabs)/today.tsx, (tabs)/planning.tsx), donc défini ici
 * plutôt que dupliqué dans chaque écran consommateur. */
export const ACTIVITY_META: Record<
  ActivityType,
  { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; tint: string; chip: string; tag: string }
> = {
  dressage: { label: t("Dressage"), icon: "horse-variant", tint: colors.primary, chip: "bg-primary/15", tag: "text-primary" },
  plat: { label: t("Plat"), icon: "horse-variant-fast", tint: colors.primary, chip: "bg-primary/15", tag: "text-primary" },
  cso: { label: "CSO", icon: "flag-checkered", tint: colors.accent, chip: "bg-accent/15", tag: "text-link" },
  barres_au_sol: { label: t("Barres au sol / cavaletti"), icon: "reorder-horizontal", tint: colors.accent, chip: "bg-accent/15", tag: "text-link" },
  balade: { label: t("Balade"), icon: "walk", tint: colors.success, chip: "bg-success/15", tag: "text-success" },
  longe: { label: t("Longe"), icon: "sync", tint: colors.warning, chip: "bg-warning/15", tag: "text-warning" },
  repos: { label: t("Repos"), icon: "sleep", tint: colors.textMuted, chip: "bg-border", tag: "text-muted" },
  travail_a_pied: { label: t("Travail à pied"), icon: "foot-print", tint: colors.warning, chip: "bg-warning/15", tag: "text-warning" },
  liberte: { label: t("Paddock / liberté"), icon: "horse", tint: colors.warning, chip: "bg-warning/15", tag: "text-warning" },
  cross: { label: t("Cross / complet"), icon: "pine-tree", tint: colors.accent, chip: "bg-accent/15", tag: "text-link" },
  endurance: { label: t("Endurance"), icon: "map-marker-distance", tint: colors.success, chip: "bg-success/15", tag: "text-success" },
  trec: { label: "TREC", icon: "compass-outline", tint: colors.success, chip: "bg-success/15", tag: "text-success" },
  concours: { label: t("Concours"), icon: "trophy-outline", tint: colors.accent, chip: "bg-accent/15", tag: "text-link" },
  pansage: { label: t("Pansage / soins"), icon: "brush", tint: colors.textMuted, chip: "bg-border", tag: "text-muted" },
};

/** Anciennement défini dans progress/store.tsx (système de badges/XP, retiré
 * avec la génération de programme par IA) — relocalisé ici car c'est en
 * réalité un concept de journal, pas de progression IA. */
export type Mood = "great" | "good" | "okay" | "hard";

export type WeatherSnapshot = { tempC: number; code: number; label: string; icon: string };

export type Appointment = {
  id: string;
  /** Cheval auquel ce rendez-vous est rattaché — pilote le partage (cf.
   * lib/sharing.ts, RLS can_access_horse) : un collaborateur DP/coach ne voit
   * que les rendez-vous du cheval partagé avec lui. Null seulement pour des
   * entrées créées avant l'introduction de ce champ, en attendant le
   * rattachement automatique au chargement (cf. AgendaProvider ci-dessous) —
   * une entrée sans horseId n'est jamais synchronisée (cf. lib/cloudSync.ts). */
  horseId: string | null;
  type: AppointmentType;
  title: string;
  date: Date;
  time: string;
  location: string;
  notes: string;
  reminder: ReminderOption;
  /** Id de la notification locale programmée, pour pouvoir l'annuler. Null si pas de rappel programmé. */
  reminderNotificationId: string | null;
  /** Id du rappel email programmé côté serveur, pour pouvoir l'annuler. Null si pas de rappel email (Free, ou "Aucun"). */
  emailReminderId: string | null;
  /** Résultat saisi après l'épreuve (concours uniquement). Null si pas encore renseigné. */
  result: string | null;
  /** Checklist de préparation (concours uniquement). Vide pour les autres types. */
  checklist: ChecklistItem[];
  /** Numéro de dossard (concours uniquement) — un dossard par cheval par
   * concours, pas par épreuve. Null pour les autres types. */
  dossard: string | null;
  /** Épreuves du concours (concours uniquement). Vide pour les autres types. */
  competitionEntries: CompetitionEntry[];
  /** National ou international (concours uniquement). Null pour les autres
   * types et pour les concours saisis avant l'introduction de ce champ. */
  competitionLevel: CompetitionLevel | null;
  /** Dernier jour d'un concours sur plusieurs jours (concours uniquement) ;
   * `date` reste le premier jour. Null = un seul jour. */
  endDate: Date | null;
  /** Praticien/professionnel intervenu (surtout pertinent pour les types de
   * soin) — texte libre, null si non renseigné. */
  professional: string | null;
  /** Coût de ce soin, informatif — distinct d'une Expense liée (cf.
   * Expense.appointmentId), qui reste le rattachement optionnel côté budget. */
  cost: number | null;
  /** Prochaine échéance du même soin (ex: prochain rappel de vaccin) — pilote
   * un rappel local si renseignée (cf. useAppointmentForm). Null si aucune
   * échéance de suivi. */
  nextDueDate: Date | null;
  /** Id de la notification locale programmée pour nextDueDate, pour pouvoir
   * l'annuler — même principe que reminderNotificationId, jamais synchronisé. */
  nextDueNotificationId: string | null;
  /** Auteur (cf. lib/permissions.ts Author) : undefined tant que la ligne
   * créée sur cet appareil n'a pas été relue du serveur. */
  createdByUserId?: string | null;
};

/** `horseId` n'est pas fourni ici : `addAppointment` le rattache par défaut au
 * cheval actuellement sélectionné, sauf si l'appelant l'impose explicitement
 * (cf. AgendaProvider, même mécanisme optionnel que `addJournalEntry`). */
export type NewAppointment = Omit<
  Appointment,
  "id" | "horseId" | "result" | "checklist" | "competitionEntries" | "competitionLevel" | "endDate"
> & {
  checklist?: ChecklistItem[];
  competitionEntries?: CompetitionEntry[];
  competitionLevel?: CompetitionLevel | null;
  endDate?: Date | null;
};

/** Chemins Storage reportés après un envoi (cf. lib/cloudSync.ts pushJournalEntry). */
function sentPaths(sent: { photoPath: string | null; videoPath: string | null }) {
  return {
    ...(sent.photoPath ? { photoPath: sent.photoPath } : {}),
    ...(sent.videoPath ? { videoPath: sent.videoPath } : {}),
  };
}

export type Doc = {
  id: string;
  /** Cheval concerné — même rôle que Appointment.horseId (rattaché au cheval
   * sélectionné à la création, cf. addDocument), mais le partage n'en dépend
   * jamais : le coffre-fort reste privé par cavalier (cf. rls.sql, jamais
   * can_access_horse), horseId ne sert ici qu'à filtrer l'affichage par
   * cheval dans une écurie à plusieurs chevaux. Null pour les documents créés
   * avant l'introduction de ce champ (cf. backfill au chargement). */
  horseId: string | null;
  category: DocumentCategory;
  name: string;
  date: Date;
  /** URI de la photo du document : chemin local (copié dans le stockage
   * persistant de l'app via lib/imagePicker.ts, comme les photos de cheval)
   * tant qu'elle n'a pas encore été synchronisée, puis URL signée Supabase
   * une fois restaurée depuis le cloud (cf. lib/cloudSync.ts pullDocuments).
   * Null tant qu'aucune photo n'a été ajoutée. */
  fileUri: string | null;
  /** Chemin dans le bucket Storage "documents" une fois synchronisé — permet
   * de ne pas re-uploader la même photo à chaque synchro. Null tant que pas
   * encore synchronisé (ou pas de photo). */
  filePath: string | null;
};

/**
 * Entrée de journal de travail libre — indépendante du programme 8 semaines
 * généré (cf. program/store.tsx) : juste un constat de ce qui a été fait
 * aujourd'hui, sans lien avec une séance planifiée. Pas de rappel (saisie
 * rétroactive, jamais future).
 */
export type JournalEntry = {
  id: string;
  /** Même rôle que Appointment.horseId — voir son commentaire. */
  horseId: string | null;
  date: Date;
  time: string;
  activityType: ActivityType;
  mood: Mood;
  notes: string;
  /** Météo au moment de la saisie (best-effort, cf. lib/weather.ts) — null si position/permission indisponible. */
  weather: WeatherSnapshot | null;
  /** Photo principale optionnelle ("photo du jour") : URI locale (copiée dans
   * le stockage persistant de l'app via lib/imagePicker.ts, comme les photos
   * de cheval/document) tant qu'elle n'a pas encore été synchronisée, puis URL
   * signée Supabase une fois restaurée depuis le cloud (cf. lib/cloudSync.ts
   * pullJournalEntries). Null tant qu'aucune photo n'a été ajoutée. Une seule
   * photo par entrée pour V1, pas de galerie. */
  photoUri: string | null;
  /** Chemin dans le bucket Storage "horse-photos" (sous-dossier "journal/")
   * une fois synchronisé — permet de ne pas re-uploader la même photo à
   * chaque synchro. Géré exclusivement par la synchro, jamais modifié
   * directement par le formulaire. Null tant que pas encore synchronisé (ou
   * pas de photo). */
  photoPath: string | null;
  /** Vidéo du souvenir (Premium, 60 s au plus) : même cycle que la photo —
   * URI locale tant qu'elle n'est pas envoyée, puis URL signée relue du
   * serveur. Chemin Storage : "{horseId}/journal/{id}.mp4". */
  videoUri?: string | null;
  videoPath?: string | null;
  /** Vidéo retirée par l'utilisateur, pas encore supprimée du serveur (cf.
   * agenda/journalMedia.ts journalVideoAction). Propre à l'appareil. */
  videoRemoved?: boolean;
  /** Auteur (cf. lib/permissions.ts Author) : undefined tant que la ligne
   * créée sur cet appareil n'a pas été relue du serveur. */
  createdByUserId?: string | null;
};

/**
 * Dépense liée à un cheval — même logique de rattachement/partage que
 * Appointment/JournalEntry (horseId, can_access_horse), pas privée par
 * cavalier comme Doc : le suivi de coûts en demi-pension exige que le
 * collaborateur la voie aussi.
 */
export type Expense = {
  id: string;
  /** Même rôle que Appointment.horseId — voir son commentaire. */
  horseId: string | null;
  amount: number;
  /** Toujours "EUR" pour l'instant — pas de sélecteur de devise côté UI. */
  currency: string;
  category: ExpenseCategory;
  date: Date;
  notes: string;
  /** Rattachement optionnel à un rendez-vous existant (suggéré, jamais créé
   * automatiquement — cf. useExpenseForm). Null si non rattachée. */
  appointmentId: string | null;
  /** Rattachement optionnel à un reçu du coffre-fort. Résolu localement
   * contre la liste `documents` déjà chargée (cf. cloudSync.ts pullExpenses)
   * — un collaborateur verra "reçu non disponible" si le document appartient
   * au propriétaire, RLS documents n'étant jamais partagée. */
  documentId: string | null;
  /** Statut payé/à régler — fonctionnalité Premium (cf. <Locked> dans
   * app/horse/[id]/budget.tsx) ; reste toujours `false` sur un compte gratuit,
   * faute de pouvoir basculer le statut. */
  isPaid: boolean;
  /** Auteur (cf. lib/permissions.ts Author) : undefined tant que la ligne
   * créée sur cet appareil n'a pas été relue du serveur. */
  createdByUserId?: string | null;
};

export type NewExpense = Omit<Expense, "id" | "horseId">;

const APPOINTMENTS_KEY = "agenda_appointments_v1";
const CHECKLIST_TEMPLATE_KEY = "agenda_checklist_template_v1";
const DOCUMENTS_KEY = "agenda_documents_v1";
const JOURNAL_KEY = "agenda_journal_v1";
const EXPENSES_KEY = "agenda_expenses_v1";

// Suffixe aléatoire en plus du timestamp : deux ajouts dans la même
// milliseconde (double-tap sur "Ajouter") ne doivent jamais produire le même
// id, sinon `deleteAppointment`/`toggleChecklistItem` agiraient sur les deux
// entrées à la fois.
function generateId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function daysFromNow(offset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function defaultChecklist(): ChecklistItem[] {
  return DEFAULT_CHECKLIST_LABELS.map((label, i) => ({ id: `c${i}`, label, checked: false }));
}

/** Aucune donnée de démonstration : un compte neuf doit voir un agenda
 * réellement vide, pas des rendez-vous/factures fictifs indiscernables de
 * vraies entrées (cf. audit produit du 2026-09-03). */
const DEFAULT_APPOINTMENTS: Appointment[] = [];

const DEFAULT_DOCUMENTS: Doc[] = [];

const DEFAULT_JOURNAL: JournalEntry[] = [];

const DEFAULT_EXPENSES: Expense[] = [];

export type AgendaRemoteSnapshot = {
  appointments?: Appointment[];
  documents?: Doc[];
  journal?: JournalEntry[];
  expenses?: Expense[];
};

type AgendaContextValue = {
  appointments: Appointment[];
  documents: Doc[];
  journal: JournalEntry[];
  expenses: Expense[];
  /** `horseId` optionnel : sinon, rattaché au cheval globalement sélectionné
   * (cf. implémentation dans le provider) — permet à un appelant qui connaît
   * déjà le bon cheval (ex: création pour plusieurs chevaux d'un coup) de
   * l'imposer explicitement. */
  addAppointment: (appt: NewAppointment & { horseId?: string | null }) => void;
  updateAppointment: (
    apptId: string,
    patch: Partial<Omit<Appointment, "id" | "horseId" | "checklist" | "competitionEntries">>
  ) => void;
  deleteAppointment: (appt: Appointment) => void;
  /** Checklist type des concours (libellés) — modèle recopié dans chaque
   * nouveau concours et, à l'enregistrement, dans tous les concours à venir. */
  checklistTemplate: string[];
  /** Enregistre la checklist type ET l'applique à tous les concours À VENIR
   * des chevaux possédés (jamais ceux d'un cheval partagé, cf.
   * horses/selectableHorses.ts). Renvoie le nombre de concours mis à jour. */
  saveChecklistTemplate: (labels: string[]) => number;
  saveResult: (apptId: string, result: string) => void;
  toggleChecklistItem: (apptId: string, itemId: string) => void;
  addChecklistItem: (apptId: string, label: string) => void;
  removeChecklistItem: (apptId: string, itemId: string) => void;
  /** Range un élément de la checklist d'un concours (glisser-déposer). */
  moveChecklistItem: (apptId: string, from: number, to: number) => void;
  addCompetitionEntry: (apptId: string, entry: Omit<CompetitionEntry, "id" | "result">) => void;
  /** Modifie une épreuve existante : heure ajoutée après coup, nom, discipline
   * ou résultat. Ignoré si le nom deviendrait vide (cf. cleanCompetitionEntry). */
  updateCompetitionEntry: (apptId: string, entryId: string, patch: Partial<Omit<CompetitionEntry, "id">>) => void;
  deleteCompetitionEntry: (apptId: string, entryId: string) => void;
  /** Retourne l'id généré localement — cf. addDocument dans le provider.
   * `horseId` optionnel, même mécanisme que `addAppointment` : sinon le cheval
   * actif. Un reçu créé avec une dépense doit suivre le cheval de CETTE dépense,
   * pas le cheval actif (cf. useExpenseForm). */
  addDocument: (doc: Omit<Doc, "id" | "filePath" | "horseId"> & { horseId?: string | null }) => string;
  updateDocument: (docId: string, patch: Partial<Omit<Doc, "id" | "filePath">>) => void;
  deleteDocument: (docId: string) => void;
  /** Remplace les documents locaux par ceux restaurés depuis le cloud (cf.
   * (auth)/login.tsx) — n'écrit que l'état + le stockage local, ne relance
   * jamais de synchro (on viendrait de recevoir exactement ces données du
   * serveur). */
  hydrateDocumentsFromCloud: (docs: Doc[]) => void;
  hydrateAppointmentsFromCloud: (appts: Appointment[]) => void;
  hydrateJournalFromCloud: (entries: JournalEntry[]) => void;
  /** `horseId` optionnel : sinon, rattaché au cheval globalement sélectionné
   * (cf. implémentation dans le provider) — permet à un appelant qui connaît
   * déjà le bon cheval (ex: Journal global filtré) de l'imposer explicitement. */
  addJournalEntry: (
    entry: Omit<JournalEntry, "id" | "horseId" | "photoPath" | "videoPath"> & { horseId?: string | null }
  ) => void;
  updateJournalEntry: (
    entryId: string,
    patch: Partial<Omit<JournalEntry, "id" | "horseId" | "photoPath" | "videoPath">>
  ) => void;
  deleteJournalEntry: (entryId: string) => void;
  /** Suppression annulable (toast « Annuler »), cf. lib/undo/undoableRemoval.ts. */
  removeJournalEntryUndoable: (entryId: string) => { commit: () => void; undo: () => void } | null;
  /** `horseId` optionnel — même rôle que dans `addAppointment` ci-dessus. */
  addExpense: (expense: NewExpense & { horseId?: string | null }) => void;
  updateExpense: (expenseId: string, patch: Partial<Omit<Expense, "id" | "horseId" | "isPaid" | "documentId">>) => void;
  deleteExpense: (expenseId: string) => void;
  removeExpenseUndoable: (expenseId: string) => { commit: () => void; undo: () => void } | null;
  /** Comme deleteAppointment, en deux temps (« Annuler ») : les rappels ne
   * sont annulés qu'au commit, l'undo n'a donc rien à reprogrammer. */
  removeAppointmentUndoable: (appointmentId: string) => { commit: () => void; undo: () => void } | null;
  toggleExpensePaid: (expenseId: string) => void;
  linkExpenseDocument: (expenseId: string, documentId: string | null) => void;
  hydrateExpensesFromCloud: (expenses: Expense[]) => void;
  /** Fusionne une relecture du serveur sans écraser les saisies locales
   * pas encore envoyées (cf. lib/mergeRemote.ts, lib/cloudRefresh.ts).
   * Un domaine absent (`undefined`) n'est pas touché. */
  mergeFromCloud: (remote: AgendaRemoteSnapshot, pullStartedAt: number) => void;
  /** Efface rendez-vous + documents + journal + dépenses locaux (cf. suppression de compte dans Profil). */
  /** Vrai quand la dernière sauvegarde locale a échoué (cf. lib/localStore.ts).
   * Permet à un écran de le dire en continu, là où l'alerte ne passe qu'une
   * fois par session — une perte de données silencieuse était exactement ce
   * que les anciens `.catch(() => {})` produisaient. */
  saveFailed: boolean;
  /** Lecture locale terminée ET réussie : condition pour fusionner une
   * relecture du serveur (sinon la fusion partirait de l'état par défaut, ou
   * d'un état qu'on ne peut pas réécrire). */
  syncReady: boolean;
  clearAll: () => Promise<void>;
  /** Purge locale des rendez-vous/journal/dépenses d'UN cheval supprimé (cf.
   * edit-horse-modal.tsx) — le cascade Postgres (onDelete: Cascade) fait déjà
   * le ménage côté serveur, mais rien ne nettoyait ces listes en local :
   * elles restaient visibles indéfiniment dans les vues non filtrées par
   * cheval (ex: Journal "tous les chevaux"), sous un nom de cheval devenu "?"
   * (cf. audit du 2026-09-14). Ne fait aucun appel réseau : le serveur a déjà
   * supprimé ces lignes via la suppression du cheval lui-même.
   */
  removeHorseData: (horseId: string) => void;
};

const AgendaContext = createContext<AgendaContextValue | null>(null);

export function AgendaProvider({ children }: { children: ReactNode }) {
  const { horses, selectedHorse, loading: horsesLoading } = useHorses();
  const [appointments, setAppointments] = useState<Appointment[]>(DEFAULT_APPOINTMENTS);
  const [documents, setDocuments] = useState<Doc[]>(DEFAULT_DOCUMENTS);
  const [journal, setJournal] = useState<JournalEntry[]>(DEFAULT_JOURNAL);
  const [expenses, setExpenses] = useState<Expense[]>(DEFAULT_EXPENSES);
  // Checklist type des concours (libellés). Propre à l'appareil — chaque
  // concours en porte une COPIE (Appointment.checklist), seule celle-là est
  // synchronisée.
  const [checklistTemplate, setChecklistTemplate] = useState<string[]>([...DEFAULT_CHECKLIST_LABELS]);
  // Lus par addAppointment/saveChecklistTemplate sans les mettre en dépendance :
  // une identité stable évite de recréer tous les mutateurs à chaque édition.
  const checklistTemplateRef = useRef(checklistTemplate);
  const appointmentsRef = useRef(appointments);
  const horsesRef = useRef(horses);
  useEffect(() => {
    checklistTemplateRef.current = checklistTemplate;
    appointmentsRef.current = appointments;
    horsesRef.current = horses;
  }, [checklistTemplate, appointments, horses]);
  // Listes courantes, lues par mergeFromCloud pour renvoyer ce que le serveur
  // n'a jamais reçu (cf. lib/mergeRemote.ts unsyncedLocalIds).
  const documentsRef = useRef(documents);
  const journalRef = useRef(journal);
  const expensesRef = useRef(expenses);
  useEffect(() => {
    documentsRef.current = documents;
    journalRef.current = journal;
    expensesRef.current = expenses;
  }, [documents, journal, expenses]);
  const [loaded, setLoaded] = useState(false);
  /** Vrai quand au moins une des lectures n'a PAS abouti. Les écritures sont
   * alors désactivées : réécrire l'état courant (vide, faute d'avoir pu lire)
   * effacerait le fichier qu'on vient justement de ne pas savoir lire. */
  const [loadFailed, setLoadFailed] = useState(false);
  /** Vrai quand la dernière écriture locale a échoué (disque plein, fichier
   * inaccessible). L'utilisateur est déjà prévenu une fois par session par
   * lib/localStore.ts ; cet état permet en plus à l'écran de le montrer en
   * continu, tant que la situation dure (cf. la bannière d'Agenda). */
  const [saveFailed, setSaveFailed] = useState(false);
  // Déclaré ici pour que TOUTES les écritures ci-dessous passent par le même
  // chemin : une seule ligne à écrire par effet de persistance, et aucun
  // moyen d'oublier de traiter l'échec — c'est exactement ce qui manquait aux
  // anciens `.catch(() => {})`.
  const noteSaveResult = useCallback((ok: boolean) => setSaveFailed(!ok), []);

  // Charge les données persistées une fois au montage (sinon on garde les mocks par défaut).
  useEffect(() => {
    (async () => {
      try {
        // readJson lit le fichier JSON et, la première fois, recopie
        // l'ancienne valeur SecureStore au passage (cf. lib/localStore.ts).
        const results = await Promise.all([
          readJsonChecked<Appointment[] | null>(APPOINTMENTS_KEY, null),
          readJsonChecked<Doc[] | null>(DOCUMENTS_KEY, null),
          readJsonChecked<JournalEntry[] | null>(JOURNAL_KEY, null),
          readJsonChecked<Expense[] | null>(EXPENSES_KEY, null),
          readJsonChecked<string[] | null>(CHECKLIST_TEMPLATE_KEY, null),
        ]);
        // Une seule lecture ratée suffit à couper TOUTES les écritures de ce
        // store : les cinq clés sont réécrites par des effets distincts, et
        // rien ne garantit que celle qui a échoué soit la seule touchée.
        if (results.some((r) => !r.ok)) {
          setLoadFailed(true);
          console.warn("[agenda] lecture partielle : écritures désactivées pour protéger les fichiers existants");
        }
        const [parsedAppts, parsedDocs, parsedJournal, parsedExpenses, parsedTemplate] = results.map((r) => r.value) as [
          Appointment[] | null,
          Doc[] | null,
          JournalEntry[] | null,
          Expense[] | null,
          string[] | null,
        ];
        if (Array.isArray(parsedTemplate)) {
          setChecklistTemplate(normalizeChecklistLabels(parsedTemplate.filter((l) => typeof l === "string")));
        }
        if (parsedAppts) {
          setAppointments(
            parsedAppts.map((a) => ({
              ...a,
              date: new Date(a.date),
              horseId: a.horseId ?? null,
              emailReminderId: a.emailReminderId ?? null,
              result: a.result ?? null,
              checklist: a.checklist ?? (a.type === "concours" ? defaultChecklist() : []),
              dossard: a.dossard ?? null,
              competitionEntries: a.competitionEntries ?? [],
              competitionLevel: a.competitionLevel ?? null,
              endDate: a.endDate ? new Date(a.endDate) : null,
              professional: a.professional ?? null,
              cost: a.cost ?? null,
              nextDueDate: a.nextDueDate ? new Date(a.nextDueDate) : null,
              nextDueNotificationId: a.nextDueNotificationId ?? null,
            }))
          );
        }
        if (parsedDocs) {
          // fileUri/filePath n'existent pas sur les documents sauvegardés avant
          // leur ajout — les compléter plutôt que de laisser `undefined` (cf. le
          // même souci déjà rencontré sur Horse.restDayActivities).
          setDocuments(
            parsedDocs.map((d) => ({
              ...d,
              date: new Date(d.date),
              // Reconstruit contre le dossier documents actuel (cf.
              // lib/imagePicker.ts resolveLocalFileUri) — même souci que
              // Horse.photoUrl (cf. audit du 2026-09-09).
              fileUri: resolveLocalFileUri(d.fileUri ?? null),
              filePath: d.filePath ?? null,
              horseId: d.horseId ?? null,
            }))
          );
        }
        if (parsedJournal) {
          // photoUri/photoPath n'existent pas sur les entrées sauvegardées
          // avant leur ajout — même souci déjà rencontré sur Doc.fileUri/filePath.
          setJournal(
            parsedJournal.map((j) => ({
              ...j,
              date: new Date(j.date),
              horseId: j.horseId ?? null,
              weather: j.weather ?? null,
              // Reconstruit contre le dossier documents actuel (cf.
              // lib/imagePicker.ts resolveLocalFileUri) — même souci que
              // Horse.photoUrl (cf. audit du 2026-09-09).
              photoUri: resolveLocalFileUri(j.photoUri ?? null),
              videoUri: resolveLocalFileUri(j.videoUri ?? null),
              videoPath: j.videoPath ?? null,
              photoPath: j.photoPath ?? null,
            }))
          );
        }
        if (parsedExpenses) {
          setExpenses(
            parsedExpenses.map((e) => ({
              ...e,
              date: new Date(e.date),
              horseId: e.horseId ?? null,
              appointmentId: e.appointmentId ?? null,
              documentId: e.documentId ?? null,
              isPaid: e.isPaid ?? false,
            }))
          );
        }
      } catch (e) {
        console.warn("[agenda] lecture du stockage local échouée, agenda par défaut", e);
        setLoadFailed(true);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Rattache au cheval sélectionné/primaire les rendez-vous/entrées de
  // journal/dépenses/documents créés avant l'introduction de horseId (cf. son
  // commentaire sur Appointment, et sur Doc pour les documents — introduit
  // plus tard, seul le coffre-fort avait jusqu'ici des entrées non rattachées
  // en nombre) — attend que l'écurie ait fini de charger pour ne pas
  // rattacher par erreur au cheval de démo par défaut le temps du chargement.
  useEffect(() => {
    if (!loaded || horsesLoading) return;
    const fallbackHorseId = selectedHorse?.id ?? horses.find((h) => h.isPrimary)?.id ?? horses[0]?.id ?? null;
    if (!fallbackHorseId) return;
    // Migration ponctuelle et idempotente (chaque setState no-op si déjà à jour) :
    // pas une synchronisation dérivée de props à chaque rendu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAppointments((list) => (list.every((a) => a.horseId) ? list : list.map((a) => (a.horseId ? a : { ...a, horseId: fallbackHorseId }))));
    setJournal((list) => (list.every((j) => j.horseId) ? list : list.map((j) => (j.horseId ? j : { ...j, horseId: fallbackHorseId }))));
    setExpenses((list) => (list.every((e) => e.horseId) ? list : list.map((e) => (e.horseId ? e : { ...e, horseId: fallbackHorseId }))));
    setDocuments((list) => (list.every((d) => d.horseId) ? list : list.map((d) => (d.horseId ? d : { ...d, horseId: fallbackHorseId }))));
  }, [loaded, horsesLoading, horses, selectedHorse]);

  // Reprise des fichiers de documents jamais envoyés (cf.
  // cloudSync.retryPendingDocumentUploads) — une fois par lancement, après le
  // chargement local.
  const uploadRetryDone = useRef(false);
  useEffect(() => {
    if (!loaded || uploadRetryDone.current) return;
    uploadRetryDone.current = true;
    retryPendingDocumentUploads(documents)
      .then((done) => {
        if (done.length === 0) return;
        const byId = new Map(done.map((d) => [d.id, d.filePath]));
        setDocuments((list) => list.map((d) => (byId.has(d.id) ? { ...d, filePath: byId.get(d.id)! } : d)));
      })
      .catch(() => {});
  }, [loaded, documents]);

  // Même reprise pour les photos et vidéos de souvenirs (cf.
  // agenda/journalMedia.ts hasUnsentJournalMedia).
  const journalUploadRetryDone = useRef(false);
  useEffect(() => {
    if (!loaded || journalUploadRetryDone.current) return;
    journalUploadRetryDone.current = true;
    if (!journal.some(hasUnsentJournalMedia)) return;
    retryPendingJournalUploads(journal)
      .then((done) => {
        if (done.length === 0) return;
        const byId = new Map(done.map((d) => [d.id, d]));
        setJournal((list) => list.map((j) => (byId.has(j.id) ? { ...j, ...sentPaths(byId.get(j.id)!) } : j)));
      })
      .catch(() => {});
  }, [loaded, journal]);

  // Persiste à chaque changement, une fois le chargement initial terminé
  // (sinon on écraserait les données sauvegardées avec les mocks par défaut),
  // sans réécrire l'état tout juste lu (cf. lib/persistDecision.ts).
  usePersist(APPOINTMENTS_KEY, appointments, loaded && !loadFailed, noteSaveResult);

  usePersist(DOCUMENTS_KEY, documents, loaded && !loadFailed, noteSaveResult);

  usePersist(JOURNAL_KEY, journal, loaded && !loadFailed, noteSaveResult);

  usePersist(EXPENSES_KEY, expenses, loaded && !loadFailed, noteSaveResult);

  usePersist(CHECKLIST_TEMPLATE_KEY, checklistTemplate, loaded && !loadFailed, noteSaveResult);

  const addAppointment = useCallback(
    // `horseId` optionnel : par défaut le cheval globalement sélectionné,
    // comme avant — un appelant peut l'imposer explicitement (cf. création
    // d'un même rendez-vous pour plusieurs chevaux, useAppointmentForm) sans
    // qu'il y ait deux sources de vérité : c'est toujours soit un choix
    // explicite de l'appelant, soit le même fallback qu'avant. Même
    // mécanisme que `addJournalEntry` plus bas.
    (appt: NewAppointment & { horseId?: string | null }) => {
      const { horseId: explicitHorseId, ...rest } = appt;
      const next: Appointment = {
        ...rest,
        id: generateId("a"),
        horseId: explicitHorseId !== undefined ? explicitHorseId : (selectedHorse?.id ?? null),
        result: null,
        // Un concours neuf part de la checklist type ; les autres types n'en ont pas.
        checklist:
          appt.checklist ??
          (appt.type === "concours" ? buildChecklist(checklistTemplateRef.current, () => generateId("c")) : []),
        // Identifiants FRAIS pour chaque épreuve : une épreuve est une ligne
        // à clé primaire propre côté serveur (cf. pushCompetitionEntry, upsert
        // sur `id`). Un même concours créé pour plusieurs chevaux recopie le
        // même sous-formulaire N fois ; sans nouveaux ids, les N copies
        // partageaient les mêmes clés et les épreuves finissaient toutes
        // rattachées au dernier rendez-vous.
        competitionEntries: (appt.competitionEntries ?? []).map((e) => ({ ...e, id: generateId("ce") })),
        competitionLevel: appt.competitionLevel ?? null,
        endDate: appt.endDate ?? null,
      };
      setAppointments((list) => [...list, next]);
      // Épreuves saisies dans le sous-formulaire à la création (cf.
      // agenda.tsx) : chacune vit dans sa propre table côté serveur
      // (contrairement à checklist, sérialisée dans la ligne appointment),
      // donc un push par épreuve APRÈS celui du rendez-vous parent — sa règle
      // RLS exige que le rendez-vous existe. L'ordre et le suivi jusqu'à la
      // dernière épreuve sont assurés par pushAppointmentWithEntries.
      pushAppointmentWithEntries(next).catch(() => {});
    },
    [selectedHorse]
  );

  /** Édition des champs de base d'un rendez-vous (type/titre/date/heure/lieu/
   * rappel/dossard) — contrairement à saveResult/toggleChecklistItem etc.
   * (mutateurs dédiés à un sous-champ précis), celui-ci couvre tout ce que le
   * formulaire d'ajout permet déjà de saisir, pour permettre une vraie
   * édition sans passer par supprimer + recréer. Le rappel programmé
   * (reminderNotificationId/emailReminderId) n'est PAS recalculé ici : cf.
   * useAppointmentForm handleSubmitAppointment, qui annule l'ancien et
   * reprogramme le nouveau avant d'appeler ce mutateur, exactement comme à la
   * création (cf. handleAddAppointment) — cette fonction reste un simple
   * "patch + push", sans effet de bord sur les notifications. */
  const updateAppointment = useCallback(
    (apptId: string, patch: Partial<Omit<Appointment, "id" | "horseId" | "checklist" | "competitionEntries">>) => {
      setAppointments((list) => {
        const next = list.map((a) => (a.id === apptId ? { ...a, ...patch } : a));
        const updated = next.find((a) => a.id === apptId);
        if (updated) pushAppointment(updated).catch(() => {});
        return next;
      });
    },
    []
  );

  const deleteAppointment = useCallback((appt: Appointment) => {
    cancelReminder(appt.reminderNotificationId);
    cancelEmailReminder(appt.emailReminderId);
    cancelReminder(appt.nextDueNotificationId);
    setAppointments((list) => list.filter((a) => a.id !== appt.id));
    deleteAppointmentRemote(appt.id).catch(() => {});
  }, []);

  // Les 4 mutateurs ci-dessous calculent le rendez-vous mis à jour à partir de
  // `appointments` (donc en dépendance) plutôt que via la forme fonctionnelle
  // de setState, pour pouvoir le repousser vers le cloud (cf. pushAppointment)
  // — sans ça, un résultat de concours ou une checklist cochée ne survivrait
  // ni à une restauration cloud (cf. login.tsx, qui écraserait silencieusement
  // ces changements jamais envoyés au serveur) ni au partage DP/coach.

  const saveChecklistTemplate = useCallback((labels: string[]): number => {
    const previous = checklistTemplateRef.current;
    const next = normalizeChecklistLabels(labels);
    setChecklistTemplate(next);
    // Ref mise à jour tout de suite : un concours créé dans la foulée doit déjà
    // partir de la nouvelle liste, sans attendre le prochain rendu.
    checklistTemplateRef.current = next;

    const ownedHorseIds = new Set(horsesRef.current.filter((h) => !h.sharedRole).map((h) => h.id));
    const todayStart = daysFromNow(0);
    const isUpcomingConcours = (a: Appointment) =>
      a.type === "concours" &&
      a.horseId !== null &&
      ownedHorseIds.has(a.horseId) &&
      (a.endDate && a.endDate > a.date ? a.endDate : a.date) >= todayStart;

    const changed: Appointment[] = [];
    const updatedList = appointmentsRef.current.map((a) => {
      if (!isUpcomingConcours(a)) return a;
      const updated = { ...a, checklist: applyChecklistTemplate(a.checklist, previous, next, () => generateId("c")) };
      changed.push(updated);
      return updated;
    });
    if (changed.length > 0) {
      appointmentsRef.current = updatedList;
      setAppointments(updatedList);
      // Un push par concours, comme les autres mutateurs de checklist.
      for (const a of changed) pushAppointment(a).catch(() => {});
    }
    return changed.length;
  }, []);

  const saveResult = useCallback((apptId: string, result: string) => {
    setAppointments((list) => {
      const next = list.map((a) => (a.id === apptId ? { ...a, result } : a));
      const updated = next.find((a) => a.id === apptId);
      if (updated) pushAppointment(updated).catch(() => {});
      return next;
    });
  }, []);

  const toggleChecklistItem = useCallback((apptId: string, itemId: string) => {
    setAppointments((list) => {
      const next = list.map((a) =>
        a.id === apptId
          ? { ...a, checklist: a.checklist.map((c) => (c.id === itemId ? { ...c, checked: !c.checked } : c)) }
          : a
      );
      const updated = next.find((a) => a.id === apptId);
      if (updated) pushAppointment(updated).catch(() => {});
      return next;
    });
  }, []);

  const addChecklistItem = useCallback((apptId: string, label: string) => {
    setAppointments((list) => {
      const next = list.map((a) =>
        a.id === apptId
          ? { ...a, checklist: [...a.checklist, { id: generateId("c"), label, checked: false }] }
          : a
      );
      const updated = next.find((a) => a.id === apptId);
      if (updated) pushAppointment(updated).catch(() => {});
      return next;
    });
  }, []);

  const removeChecklistItem = useCallback((apptId: string, itemId: string) => {
    setAppointments((list) => {
      const next = list.map((a) =>
        a.id === apptId ? { ...a, checklist: a.checklist.filter((c) => c.id !== itemId) } : a
      );
      const updated = next.find((a) => a.id === apptId);
      if (updated) pushAppointment(updated).catch(() => {});
      return next;
    });
  }, []);

  const moveChecklistItem = useCallback((apptId: string, from: number, to: number) => {
    setAppointments((list) => {
      const next = list.map((a) => (a.id === apptId ? { ...a, checklist: moveChecklistItemTo(a.checklist, from, to) } : a));
      const updated = next.find((a) => a.id === apptId);
      if (updated) pushAppointment(updated).catch(() => {});
      return next;
    });
  }, []);

  // Épreuves de concours : contrairement à la checklist ci-dessus, chaque
  // épreuve est une ligne dans sa propre table côté serveur (cf.
  // CompetitionEntry, schema.prisma) — on pousse donc l'épreuve modifiée
  // individuellement (pushCompetitionEntry), jamais tout le rendez-vous.
  const addCompetitionEntry = useCallback((apptId: string, entry: Omit<CompetitionEntry, "id" | "result">) => {
    // Le nom suffit, l'heure peut venir plus tard (cf. agenda/competitionEntry.ts).
    const cleaned = cleanCompetitionEntry(entry);
    if (!cleaned) return;
    const newEntry: CompetitionEntry = { ...cleaned, id: generateId("ce"), result: null };
    setAppointments((list) => {
      const next = list.map((a) =>
        a.id === apptId ? { ...a, competitionEntries: [...a.competitionEntries, newEntry] } : a
      );
      if (next.some((a) => a.id === apptId)) pushCompetitionEntry(apptId, newEntry).catch(() => {});
      return next;
    });
  }, []);

  const updateCompetitionEntry = useCallback(
    (apptId: string, entryId: string, patch: Partial<Omit<CompetitionEntry, "id">>) => {
      setAppointments((list) => {
        let nextEntry: CompetitionEntry | null = null;
        const next = list.map((a) => {
          if (a.id !== apptId) return a;
          const entries = a.competitionEntries.map((e) => {
            if (e.id !== entryId) return e;
            nextEntry = cleanCompetitionEntry({ ...e, ...patch });
            return nextEntry ?? e;
          });
          return nextEntry ? { ...a, competitionEntries: entries } : a;
        });
        if (nextEntry) pushCompetitionEntry(apptId, nextEntry).catch(() => {});
        return nextEntry ? next : list;
      });
    },
    []
  );

  const deleteCompetitionEntry = useCallback((apptId: string, entryId: string) => {
    setAppointments((list) =>
      list.map((a) =>
        a.id === apptId ? { ...a, competitionEntries: a.competitionEntries.filter((e) => e.id !== entryId) } : a
      )
    );
    deleteCompetitionEntryRemote(apptId, entryId).catch(() => {});
  }, []);

  const addDocument = useCallback(
    (doc: Omit<Doc, "id" | "filePath" | "horseId"> & { horseId?: string | null }) => {
      const { horseId: explicitHorseId, ...rest } = doc;
      const id = generateId("d");
      const next: Doc = {
        ...rest,
        id,
        filePath: null,
        horseId: explicitHorseId !== undefined ? explicitHorseId : (selectedHorse?.id ?? null),
      };
      setDocuments((list) => [...list, next]);
      // Le coffre-fort est Premium : un ajout est une activation de l'essai
      // (cf. subscription/trialLifecycle.ts).
      track("document_added", { category: next.category });
      markPremiumActivated();
      // Best-effort, jamais bloquant : cf. lib/cloudSync.ts. Le filePath
      // résultant est reporté localement pour ne pas re-uploader la même photo
      // à la prochaine synchro (cf. pushDocument).
      pushDocument(next)
        .then((filePath) => {
          if (filePath) {
            setDocuments((list) => list.map((d) => (d.id === id ? { ...d, filePath } : d)));
          }
        })
        .catch(() => {});
      // Retourné pour permettre de lier immédiatement le document tout juste
      // créé (ex : reçu joint depuis le formulaire de dépense, cf.
      // useExpenseForm handleSubmitExpense) sans attendre un aller-retour cloud.
      return id;
    },
    [selectedHorse]
  );

  /** Édition d'un document existant (catégorie/nom/date/photo) — contrairement
   * à addDocument, ne retourne rien : la photo remplacée est réenvoyée par
   * pushDocument (cf. son commentaire) et son filePath reporté localement une
   * fois la synchro terminée, exactement comme à la création. */
  const updateDocument = useCallback((docId: string, patch: Partial<Omit<Doc, "id" | "filePath">>) => {
    setDocuments((list) => {
      const next = list.map((d) => (d.id === docId ? { ...d, ...patch } : d));
      const updated = next.find((d) => d.id === docId);
      if (updated) {
        pushDocument(updated)
          .then((filePath) => {
            if (filePath && filePath !== updated.filePath) {
              setDocuments((list) => list.map((d) => (d.id === docId ? { ...d, filePath } : d)));
            }
          })
          .catch(() => {});
      }
      return next;
    });
  }, []);

  const deleteDocument = useCallback(
    (docId: string) => {
      const filePath = documents.find((d) => d.id === docId)?.filePath ?? null;
      setDocuments((list) => list.filter((d) => d.id !== docId));
      deleteDocumentRemote(docId, filePath).catch(() => {});
    },
    [documents]
  );

  const hydrateDocumentsFromCloud = useCallback((docs: Doc[]) => {
    setDocuments(docs);
    writeJson(DOCUMENTS_KEY, docs).then(noteSaveResult);
  }, [noteSaveResult]);

  const hydrateAppointmentsFromCloud = useCallback((appts: Appointment[]) => {
    setAppointments(appts);
    writeJson(APPOINTMENTS_KEY, appts).then(noteSaveResult);
  }, [noteSaveResult]);

  const hydrateJournalFromCloud = useCallback((entries: JournalEntry[]) => {
    setJournal(entries);
    writeJson(JOURNAL_KEY, entries).then(noteSaveResult);
  }, [noteSaveResult]);

  const addJournalEntry = useCallback(
    // `horseId` optionnel : par défaut le cheval globalement sélectionné,
    // comme avant — un appelant peut l'imposer explicitement (cf. Journal
    // global filtré sur un cheval précis, (tabs)/journal.tsx) sans qu'il y
    // ait deux sources de vérité : c'est toujours soit un choix explicite de
    // l'appelant, soit le même fallback qu'avant.
    (entry: Omit<JournalEntry, "id" | "horseId" | "photoPath" | "videoPath"> & { horseId?: string | null }) => {
      const { horseId: explicitHorseId, ...rest } = entry;
      const horseId = explicitHorseId !== undefined ? explicitHorseId : (selectedHorse?.id ?? null);
      const id = generateId("j");
      const next: JournalEntry = { ...rest, id, horseId, photoPath: null, videoPath: null };
      setJournal((list) => [...list, next]);
      // Best-effort, jamais bloquant : cf. lib/cloudSync.ts. Le photoPath
      // résultant est reporté localement pour ne pas re-uploader la même
      // photo à la prochaine synchro (cf. pushJournalEntry), même logique que
      // addDocument.
      pushJournalEntry(next)
        .then((sent) => {
          if (sent && (sent.photoPath || sent.videoPath)) {
            setJournal((list) => list.map((j) => (j.id === id ? { ...j, ...sentPaths(sent) } : j)));
          }
        })
        .catch(() => {});
    },
    [selectedHorse]
  );

  /** Édition d'une entrée de journal existante (activité/ressenti/date/heure/
   * notes) — la météo capturée à la création n'est jamais recalculée ici,
   * cf. useJournalForm : corriger une entrée passée ne doit pas réécrire
   * un relevé météo qui n'a plus de sens rétroactivement. */
  const updateJournalEntry = useCallback(
    (entryId: string, patch: Partial<Omit<JournalEntry, "id" | "horseId" | "photoPath" | "videoPath">>) => {
      setJournal((list) => {
        const next = list.map((j) =>
          j.id === entryId ? { ...j, ...patch, videoRemoved: videoRemovedAfterEdit(j, patch) } : j
        );
        const updated = next.find((j) => j.id === entryId);
        if (updated) {
          // Photo remplacée réenvoyée par pushJournalEntry, photoPath reporté
          // localement une fois la synchro terminée — même logique que updateDocument.
          pushJournalEntry(updated)
            .then((sent) => {
              if (sent && (sent.photoPath !== updated.photoPath || sent.videoPath !== (updated.videoPath ?? null))) {
                setJournal((list) =>
                  list.map((j) =>
                    j.id === entryId
                      ? { ...j, ...sentPaths(sent), ...(sent.videoPath === null ? { videoPath: null, videoRemoved: false } : {}) }
                      : j
                  )
                );
              }
            })
            .catch(() => {});
        }
        return next;
      });
    },
    []
  );

  const deleteJournalEntry = useCallback((entryId: string) => {
    setJournal((list) => {
      const target = list.find((j) => j.id === entryId);
      // horseId nécessaire pour supprimer aussi la photo distante (cf.
      // deleteJournalEntryRemote), le chemin étant scopé par cheval.
      deleteJournalEntryRemote(entryId, target?.horseId ?? null).catch(() => {});
      return list.filter((j) => j.id !== entryId);
    });
  }, []);

  const removeHorseData = useCallback((horseId: string) => {
    // Les rappels de ses soins (notification, e-mail, prochaine échéance) partent
    // avec lui : sinon « Vaccin de … » arrivait pour un cheval supprimé.
    for (const appt of appointmentsRef.current.filter((a) => a.horseId === horseId)) {
      cancelReminder(appt.reminderNotificationId);
      cancelEmailReminder(appt.emailReminderId);
      cancelReminder(appt.nextDueNotificationId);
    }
    setAppointments((list) => list.filter((a) => a.horseId !== horseId));
    setJournal((list) => list.filter((j) => j.horseId !== horseId));
    setExpenses((list) => list.filter((e) => e.horseId !== horseId));
  }, []);

  const addExpense = useCallback(
    // `horseId` optionnel — même mécanisme que `addAppointment`/`addJournalEntry`.
    (expense: NewExpense & { horseId?: string | null }) => {
      const { horseId: explicitHorseId, ...rest } = expense;
      const next: Expense = {
        ...rest,
        id: generateId("e"),
        horseId: explicitHorseId !== undefined ? explicitHorseId : (selectedHorse?.id ?? null),
      };
      setExpenses((list) => [...list, next]);
      pushExpense(next).catch(() => {});
    },
    [selectedHorse]
  );

  /** Édition d'une dépense existante (montant/catégorie/date/notes/rendez-vous
   * lié) — même style fonctionnel que toggleExpensePaid/linkExpenseDocument
   * ci-dessous, pas de dépendance à `expenses`. Ne touche jamais isPaid ni
   * documentId : ces deux champs ont déjà leurs propres mutateurs dédiés. */
  const updateExpense = useCallback(
    (expenseId: string, patch: Partial<Omit<Expense, "id" | "horseId" | "isPaid" | "documentId">>) => {
      setExpenses((list) => {
        const next = list.map((e) => (e.id === expenseId ? { ...e, ...patch } : e));
        const updated = next.find((e) => e.id === expenseId);
        if (updated) pushExpense(updated).catch(() => {});
        return next;
      });
    },
    []
  );

  // Souvenirs et dépenses retirés dont la suppression attend son « Annuler » :
  // écartés des relectures du serveur (cf. mergeFromCloud).
  const pendingJournalRemovalRef = useRef(new Set<string>());
  const pendingExpenseRemovalRef = useRef(new Set<string>());
  const removeJournalEntryUndoable = useCallback(
    (entryId: string) =>
      undoableRemoval<JournalEntry>({
        find: (id) => journalRef.current.find((j) => j.id === id),
        setList: setJournal,
        commitRemote: (j) => {
          deleteJournalEntryRemote(j.id, j.horseId ?? null).catch(() => {});
        },
        pending: pendingJournalRemovalRef.current,
      })(entryId),
    []
  );
  const removeExpenseUndoable = useCallback(
    (expenseId: string) =>
      undoableRemoval<Expense>({
        find: (id) => expensesRef.current.find((e) => e.id === id),
        setList: setExpenses,
        commitRemote: (e) => {
          deleteExpenseRemote(e.id).catch(() => {});
        },
        pending: pendingExpenseRemovalRef.current,
      })(expenseId),
    []
  );

  const pendingAppointmentRemovalRef = useRef(new Set<string>());
  const removeAppointmentUndoable = useCallback(
    (appointmentId: string) =>
      undoableRemoval<Appointment>({
        find: (id) => appointmentsRef.current.find((a) => a.id === id),
        setList: setAppointments,
        commitRemote: (appt) => {
          cancelReminder(appt.reminderNotificationId);
          cancelEmailReminder(appt.emailReminderId);
          cancelReminder(appt.nextDueNotificationId);
          deleteAppointmentRemote(appt.id).catch(() => {});
        },
        pending: pendingAppointmentRemovalRef.current,
      })(appointmentId),
    []
  );

  const deleteExpense = useCallback((expenseId: string) => {
    setExpenses((list) => list.filter((e) => e.id !== expenseId));
    deleteExpenseRemote(expenseId).catch(() => {});
  }, []);

  const toggleExpensePaid = useCallback((expenseId: string) => {
    setExpenses((list) => {
      const next = list.map((e) => (e.id === expenseId ? { ...e, isPaid: !e.isPaid } : e));
      const updated = next.find((e) => e.id === expenseId);
      if (updated) pushExpense(updated).catch(() => {});
      return next;
    });
  }, []);

  /** Lie (ou délie, avec `documentId: null`) un reçu du coffre-fort à une
   * dépense existante — cf. bouton "Joindre une facture" côté agenda.tsx. */
  const linkExpenseDocument = useCallback((expenseId: string, documentId: string | null) => {
    setExpenses((list) => {
      const next = list.map((e) => (e.id === expenseId ? { ...e, documentId } : e));
      const updated = next.find((e) => e.id === expenseId);
      if (updated) pushExpense(updated).catch(() => {});
      return next;
    });
  }, []);

  const hydrateExpensesFromCloud = useCallback((next: Expense[]) => {
    setExpenses(next);
    writeJson(EXPENSES_KEY, next).then(noteSaveResult);
  }, [noteSaveResult]);

  // `appointmentsRef`/`horsesRef` (déclarés plus haut) : derniers états rendus,
  // pour calculer HORS des mises à jour d'état les effets d'une fusion (rappels
  // à suivre). Les données, elles, sont fusionnées dans des mises à jour
  // fonctionnelles, sur l'état le plus récent.
  const mergeFromCloud = useCallback((remote: AgendaRemoteSnapshot, pullStartedAt: number) => {
    if (remote.appointments) {
      const remoteAppointments = remote.appointments;
      const guard = syncGuard("appointments", pullStartedAt, pendingIdsFor("appointments"));
      // Identifiants de rappels : propres à cet appareil, jamais synchronisés.
      const preserve = (l: Appointment, r: Appointment): Appointment => ({
        ...r,
        reminderNotificationId: l.reminderNotificationId,
        emailReminderId: l.emailReminderId,
        nextDueNotificationId: l.nextDueNotificationId,
      });
      // Rendez-vous jamais arrivés sur le serveur (refus définitif, cf.
      // unsyncedLocalIds) : renvoyés, épreuves comprises, dans le même ordre
      // qu'à la création (cf. addAppointment).
      for (const id of unsyncedLocalIds(appointmentsRef.current, remoteAppointments, guard, (a) => isHorseOnServer(a.horseId))) {
        const appt = appointmentsRef.current.find((a) => a.id === id);
        if (appt) pushAppointmentWithEntries(appt).catch(() => {});
      }
      const preview = mergeRemote(appointmentsRef.current, remoteAppointments, guard, preserve);
      if (preview.changed) {
        const hiddenAppointments = pendingAppointmentRemovalRef.current;
        setAppointments((list) => withoutPending(mergeRemote(list, remoteAppointments, guard, preserve).items, hiddenAppointments));
        for (const gone of preview.removed) cancelRemindersOf(gone);
        for (const { before, after } of preview.updated) {
          const horseName = horsesRef.current.find((h) => h.id === after.horseId)?.name ?? null;
          rescheduleReminders(before, after, horseName)
            .then((ids) => {
              if (!ids) return;
              setAppointments((list) => list.map((a) => (a.id === after.id ? { ...a, ...ids } : a)));
            })
            .catch(() => {});
        }
      }
      noteRemoteSnapshot("appointments", remoteAppointments.map((a) => a.id), pullStartedAt);
    }
    if (remote.documents) {
      const remoteDocs = remote.documents;
      const guard = syncGuard("documents", pullStartedAt, pendingIdsFor("documents"));
      const preserve = (l: Doc, r: Doc): Doc => ({ ...r, fileUri: pickFileUrl(l.fileUri, l.filePath, r.fileUri, r.filePath) });
      const unsyncedDocs = unsyncedLocalIds(documentsRef.current, remoteDocs, guard, (d) => !d.horseId || isHorseOnServer(d.horseId));
      setDocuments((list) => mergeRemote(list, remoteDocs, guard, preserve).items);
      noteRemoteSnapshot("documents", remoteDocs.map((d) => d.id), pullStartedAt);
      for (const id of unsyncedDocs) {
        const doc = documentsRef.current.find((d) => d.id === id);
        if (!doc) continue;
        pushDocument(doc)
          .then((filePath) => {
            if (filePath && filePath !== doc.filePath) {
              setDocuments((list) => list.map((d) => (d.id === id ? { ...d, filePath } : d)));
            }
          })
          .catch(() => {});
      }
    }
    if (remote.journal) {
      const remoteJournal = remote.journal;
      const guard = syncGuard("journal_entries", pullStartedAt, pendingIdsFor("journal_entries"));
      // Colonnes ajoutées par le SQL du 27 octobre : absentes, ou tout juste
      // créées (cf. lib/schemaGaps.ts) — le type précis et la vidéo locale
      // sont alors gardés, et la ligne renvoyée.
      const kindState = columnState("journal_entries", "activityKind");
      const videoState = columnState("journal_entries", "videoPath");
      const mergeEntry = (l: JournalEntry, r: JournalEntry) => {
        const activity = mergeActivityType(l.activityType, r.activityType, kindState);
        const { resend: videoResend, ...video } = mergeJournalVideo(l, r, videoState);
        const entry: JournalEntry = {
          ...r,
          activityType: activity.type,
          photoUri: pickFileUrl(l.photoUri, l.photoPath, r.photoUri, r.photoPath),
          ...video,
        };
        return { entry, resend: activity.resend || videoResend };
      };
      const preserve = (l: JournalEntry, r: JournalEntry): JournalEntry => mergeEntry(l, r).entry;
      const unsyncedJournal = new Set(unsyncedLocalIds(journalRef.current, remoteJournal, guard, (j) => isHorseOnServer(j.horseId)));
      const hiddenJournal = pendingJournalRemovalRef.current;
      setJournal((list) => withoutPending(mergeRemote(list, remoteJournal, guard, preserve).items, hiddenJournal));
      noteRemoteSnapshot("journal_entries", remoteJournal.map((j) => j.id), pullStartedAt);
      const remoteJournalById = new Map(remoteJournal.map((j) => [j.id, j]));
      const toSend: JournalEntry[] = [];
      for (const local of journalRef.current) {
        if (unsyncedJournal.has(local.id)) {
          toSend.push(local);
          continue;
        }
        const fromServer = remoteJournalById.get(local.id);
        if (!fromServer || guard.isProtected(local.id)) continue;
        const merged = mergeEntry(local, fromServer);
        if (merged.resend) toSend.push(merged.entry);
      }
      for (const entry of toSend) {
        pushJournalEntry(entry)
          .then((sent) => {
            if (sent && (sent.photoPath !== entry.photoPath || sent.videoPath !== (entry.videoPath ?? null))) {
              setJournal((list) => list.map((j) => (j.id === entry.id ? { ...j, ...sentPaths(sent) } : j)));
            }
          })
          .catch(() => {});
      }
      if (kindState === "catching_up") columnCaughtUp("journal_entries", "activityKind");
      if (videoState === "catching_up") columnCaughtUp("journal_entries", "videoPath");
    }
    if (remote.expenses) {
      const remoteExpenses = remote.expenses;
      const guard = syncGuard("expenses", pullStartedAt, pendingIdsFor("expenses"));
      const unsyncedExpenses = unsyncedLocalIds(expensesRef.current, remoteExpenses, guard, (e) => isHorseOnServer(e.horseId));
      const hiddenExpenses = pendingExpenseRemovalRef.current;
      setExpenses((list) => withoutPending(mergeRemote(list, remoteExpenses, guard).items, hiddenExpenses));
      noteRemoteSnapshot("expenses", remoteExpenses.map((e) => e.id), pullStartedAt);
      for (const id of unsyncedExpenses) {
        const expense = expensesRef.current.find((e) => e.id === id);
        if (expense) pushExpense(expense).catch(() => {});
      }
    }
  }, []);

  const clearAll = useCallback(async () => {
    // Best-effort : cf. audit crash stockage Apple Sign In du 2026-09-09 —
    // ces deletes tournent dans le Promise.all de
    // (auth)/login.tsx.afterSuccessfulAuth, un rejet non catché ici plantait
    // tout le groupe.
    // Appelé seulement quand les données locales changent de propriétaire
    // (suppression du compte, connexion à un autre compte) : les rappels
    // programmés pour ces rendez-vous partent avec eux.
    await Promise.all([
      cancelAllReminders(),
      removeJson(APPOINTMENTS_KEY),
      removeJson(DOCUMENTS_KEY),
      removeJson(JOURNAL_KEY),
      removeJson(EXPENSES_KEY),
      removeJson(CHECKLIST_TEMPLATE_KEY),
    ]);
    setChecklistTemplate([...DEFAULT_CHECKLIST_LABELS]);
    setAppointments(DEFAULT_APPOINTMENTS);
    setDocuments(DEFAULT_DOCUMENTS);
    setJournal(DEFAULT_JOURNAL);
    setExpenses(DEFAULT_EXPENSES);
  }, []);

  const value = useMemo<AgendaContextValue>(
    () => ({
      appointments,
      documents,
      journal,
      expenses,
      addAppointment,
      updateAppointment,
      deleteAppointment,
      checklistTemplate,
      saveChecklistTemplate,
      saveResult,
      toggleChecklistItem,
      addChecklistItem,
      removeChecklistItem,
      moveChecklistItem,
      addCompetitionEntry,
      updateCompetitionEntry,
      deleteCompetitionEntry,
      addDocument,
      updateDocument,
      deleteDocument,
      hydrateDocumentsFromCloud,
      hydrateAppointmentsFromCloud,
      hydrateJournalFromCloud,
      addJournalEntry,
      updateJournalEntry,
      deleteJournalEntry,
      removeJournalEntryUndoable,
      addExpense,
      updateExpense,
      deleteExpense,
      removeExpenseUndoable,
      removeAppointmentUndoable,
      toggleExpensePaid,
      linkExpenseDocument,
      hydrateExpensesFromCloud,
      mergeFromCloud,
      saveFailed,
      syncReady: loaded && !loadFailed,
      clearAll,
      removeHorseData,
    }),
    [
      appointments,
      documents,
      journal,
      expenses,
      addAppointment,
      updateAppointment,
      deleteAppointment,
      checklistTemplate,
      saveChecklistTemplate,
      saveResult,
      toggleChecklistItem,
      addChecklistItem,
      removeChecklistItem,
      moveChecklistItem,
      addCompetitionEntry,
      updateCompetitionEntry,
      deleteCompetitionEntry,
      addDocument,
      updateDocument,
      deleteDocument,
      hydrateDocumentsFromCloud,
      hydrateAppointmentsFromCloud,
      hydrateJournalFromCloud,
      addJournalEntry,
      updateJournalEntry,
      deleteJournalEntry,
      removeJournalEntryUndoable,
      addExpense,
      updateExpense,
      deleteExpense,
      removeExpenseUndoable,
      removeAppointmentUndoable,
      removeHorseData,
      toggleExpensePaid,
      linkExpenseDocument,
      hydrateExpensesFromCloud,
      mergeFromCloud,
      saveFailed,
      loaded,
      loadFailed,
      clearAll,
    ]
  );

  return <AgendaContext.Provider value={value}>{children}</AgendaContext.Provider>;
}

export function useAgenda() {
  const ctx = useContext(AgendaContext);
  if (!ctx) throw new Error("useAgenda doit être utilisé dans <AgendaProvider>");
  return ctx;
}
