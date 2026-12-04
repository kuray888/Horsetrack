import { supabase } from "@/lib/supabase";
import { mapRemoteHorse, type RemoteHorse } from "@/lib/cloudSync";
import type { Horse } from "@/horses/store";
import { t } from "@/i18n";
import { invalidateHorseTeam } from "@/horses/team";

export type CollaboratorRole = "DEMI_PENSION" | "COACH" | "RIDER" | "GROOM" | "MANAGER" | "VET" | "FARRIER" | "VIEWER";

/** Ordre d'affichage des rôles proposés à l'invitation. Droits de chacun :
 * lib/permissions.ts (copie de rls.sql). */
export const COLLABORATOR_ROLES: CollaboratorRole[] = [
  "DEMI_PENSION",
  "COACH",
  "RIDER",
  "GROOM",
  "MANAGER",
  "VET",
  "FARRIER",
  // Lecture seule : la seule invitation d'un compte gratuit (cf. lib/shareRoles.ts).
  "VIEWER",
];
/** "duplicate"/"quota"/"not_premium" distinguent les causes réelles d'un
 * insert refusé par la base (contrainte unique horseId+invitedEmail, quota
 * d'1 collaborateur/cheval, ou abonnement Premium non actif côté serveur cf.
 * rls.sql horse_collaborators_owner_insert) — avant, tout refus retombait
 * sur "error" et affichait le même message générique quelle qu'en soit la
 * cause, rendant le vrai problème indiagnosticable (cf. audit
 * pré-publication : partage annoncé "impossible" sans jamais dire pourquoi). */
export type InviteResult = "ok" | "duplicate" | "quota" | "not_premium" | "error";
export type CollaboratorStatus = "PENDING" | "ACCEPTED";

/** Libellé badge (Title Case — HorseBanner, share-horse-modal) et forme
 * courte pour une phrase ("en tant que {role}" — invites-modal,
 * pending-invites.tsx) : source unique pour ne pas laisser dériver le
 * vocabulaire entre écrans indépendants (cf. audit du 2026-09-09 : les 4
 * copies avaient déjà divergé). */
export const ROLE_LABEL: Record<CollaboratorRole, string> = {
  DEMI_PENSION: t("Demi-pension"),
  COACH: t("Coach / enseignant"),
  RIDER: t("Cavalière / cavalier"),
  GROOM: t("Groom / palefrenier"),
  MANAGER: t("Gérant·e"),
  VET: t("Vétérinaire"),
  FARRIER: t("Maréchal-ferrant"),
  VIEWER: t("Lecture seule"),
};

export const ROLE_LABEL_SHORT: Record<CollaboratorRole, string> = {
  DEMI_PENSION: t("demi-pension"),
  COACH: t("coach"),
  RIDER: t("cavalière/cavalier"),
  GROOM: t("groom"),
  MANAGER: t("gérant·e"),
  VET: t("vétérinaire"),
  FARRIER: t("maréchal-ferrant"),
  VIEWER: t("lecture seule"),
};

/** Ce que chaque rôle peut faire, en une phrase (choix du rôle à
 * l'invitation). Reflète lib/permissions.ts. */
export const ROLE_RIGHTS: Record<CollaboratorRole, string> = {
  DEMI_PENSION: t("Note ses séances et son journal, voit les soins et le planning. Ne voit pas les dépenses."),
  COACH: t("Planifie et modifie toutes les séances et les concours, voit les soins."),
  RIDER: t("Note ses séances et son journal, voit les soins et le planning."),
  GROOM: t("Ajoute les soins courants et les pesées, voit le planning."),
  MANAGER: t("Gère tout comme toi : séances, soins, dépenses, fiche et équipe. Ne peut pas supprimer le cheval."),
  VET: t("Ajoute ses soins et les pesées, voit le reste de la fiche."),
  FARRIER: t("Ajoute ses passages et voit le reste de la fiche."),
  VIEWER: t("Voit le planning, les soins, les rendez-vous et le journal. Ne modifie rien et ne voit pas les dépenses."),
};

export type Collaborator = {
  id: string;
  invitedEmail: string;
  role: CollaboratorRole;
  status: CollaboratorStatus;
};

export type PendingInvite = {
  id: string;
  horseId: string;
  horseName: string;
  role: CollaboratorRole;
};

/**
 * Partage demi-pension/coach (cf. RLS can_access_horse, packages/db/prisma/rls.sql).
 * L'invité n'a pas besoin d'avoir déjà un compte au moment de l'invitation —
 * l'accès ne devient réel qu'à l'acceptation (cf. acceptInvite), quand son
 * email correspond enfin à un compte connecté (matching par auth.jwt() côté RLS).
 */

// La colonne `id` n'a pas de DEFAULT côté Postgres : `@default(cuid())` côté
// Prisma est une convention du client Prisma (génère la valeur en JS), pas un
// vrai DEFAULT SQL — sans id fourni ici, l'insert échouait silencieusement
// (contrainte NOT NULL), comme partout ailleurs dans le code (cf.
// lib/cloudSync.ts, qui fournit toujours un id explicite).
function generateId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Prévient l'invité par email qu'un partage l'attend — que ce compte existe
 * déjà ou non (cf. horse-invites/route.ts, dont le texte couvre les deux cas :
 * "connecte-toi (ou crée un compte)"). C'est ce qui garantit qu'un invité sans
 * compte découvre bien l'invitation, sans avoir besoin de le pré-vérifier ni
 * de bloquer l'invitation à ce stade (cf. commentaire en tête de fichier).
 * Best-effort, ne doit jamais faire échouer l'invitation elle-même (la ligne
 * horse_collaborators existe déjà) : un échec réseau/Resend retarde juste la
 * découverte du partage jusqu'à ce que l'invité ouvre l'app avec le même
 * email. Envoie
 * `horseId` (pas un `horseName` fourni par le client) : la route vérifie que
 * l'appelant possède bien ce cheval et lit elle-même son nom en base, cf.
 * apps/api/.../horse-invites/route.ts — un cheval qu'on ne possède pas ne
 * doit jamais pouvoir déclencher un email d'invitation. */
async function notifyInvitee(horseId: string, invitedEmail: string, role: CollaboratorRole): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/horse-invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ horseId, invitedEmail, role }),
    });
  } catch {
    // best-effort, cf. commentaire ci-dessus.
  }
}

const INVITE_VALIDITY_DAYS = 14;

export async function inviteCollaborator(horseId: string, email: string, role: CollaboratorRole): Promise<InviteResult> {
  const invitedEmail = email.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + INVITE_VALIDITY_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const updatedAt = new Date().toISOString();

  // `updatedAt` (`@updatedAt` côté Prisma) n'a pas non plus de vrai DEFAULT
  // SQL — même raison que `id` ci-dessus, à fournir explicitement.
  const { error } = await supabase.from("horse_collaborators").insert({
    id: generateId(),
    horseId,
    invitedEmail,
    role,
    expiresAt,
    updatedAt,
  });
  if (error) {
    // Journalisé pour diagnostic (cf. type ci-dessus) — jamais montré tel
    // quel à l'utilisateur, mais indispensable pour distinguer les causes
    // sans accès direct aux logs serveur/RLS.
    console.warn("[sharing] inviteCollaborator insert a échoué", error.code, error.message);
    if (error.code === "23505") {
      // Contrainte unique horseId+invitedEmail : une ligne existe déjà pour
      // cet email. Si elle est encore PENDING (jamais acceptée), on la
      // renouvelle (nouveau rôle/nouvelle expiration, email renvoyé) plutôt
      // que de laisser l'owner bloqué sur "duplicate" sans autre recours que
      // révoquer puis réinviter à la main. Si elle est déjà ACCEPTED, ce
      // n'est pas un renvoi possible : c'est vraiment déjà un collaborateur.
      const { data: updated, error: updateError } = await supabase
        .from("horse_collaborators")
        .update({ role, expiresAt, updatedAt })
        .eq("horseId", horseId)
        .eq("invitedEmail", invitedEmail)
        .eq("status", "PENDING")
        .select("id");
      if (!updateError && updated && updated.length > 0) {
        notifyInvitee(horseId, invitedEmail, role);
        return "ok";
      }
      return "duplicate";
    }
    if (error.message?.toLowerCase().includes("already has a collaborator")) return "quota"; // trigger enforce_horse_collaborator_quota
    if (error.code === "42501") return "not_premium"; // rejet RLS (horse_owner_is_active_or_trialing)
    return "error";
  }
  notifyInvitee(horseId, invitedEmail, role);
  return "ok";
}

/** `null` (jamais `[]`) sur échec réseau/RLS — distingue "on n'a pas pu
 * vérifier" de "vraiment personne de partagé" (cf. audit du 2026-09-09) :
 * share-horse-modal.tsx ne doit ni afficher l'état vide à tort, ni laisser
 * inviter un second collaborateur alors que le premier n'a pas pu être lu. */
export async function listCollaborators(horseId: string): Promise<Collaborator[] | null> {
  const { data, error } = await supabase
    .from("horse_collaborators")
    .select("id, invitedEmail, role, status")
    .eq("horseId", horseId);
  if (error || !data) return null;
  return data;
}

/**
 * Révoque un partage. La route API supprime la ligne ET prévient
 * l'ex-collaborateur à l'adresse enregistrée pour ce partage (cf.
 * apps/api/src/app/api/horse-invites/revoke) — jamais à une adresse fournie
 * par l'app. Si l'API est injoignable, repli sur la suppression directe
 * (RLS horse_collaborators_owner_delete), sans email : la révocation passe
 * avant la notification. Renvoie false si rien n'a pu être supprimé.
 */
export async function revokeCollaborator(horseId: string, collaborator: Collaborator): Promise<boolean> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/horse-invites/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ horseId, collaboratorId: collaborator.id }),
      });
      if (res.ok) return true;
    }
  } catch {
    // repli ci-dessous
  }
  const { error } = await supabase.from("horse_collaborators").delete().eq("id", collaborator.id);
  return !error;
}

/**
 * La personne à qui un cheval est partagé le quitte : supprime SA ligne de
 * partage (RLS horse_collaborators_owner_delete, branche
 * « collaboratorUserId = auth.uid() »). Le cheval, son historique et les
 * séances de la personne restent chez le propriétaire. `.select("id")` : un
 * refus RLS ne renvoie aucune erreur, juste 0 ligne — sans cette vérification
 * on annoncerait « quitté » alors que rien n'a changé.
 */
export async function leaveSharedHorse(horseId: string): Promise<boolean> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return false;
  const { data, error } = await supabase
    .from("horse_collaborators")
    .delete()
    .eq("horseId", horseId)
    .eq("collaboratorUserId", userId)
    .select("id");
  return !error && !!data && data.length > 0;
}

/** Invitations en attente pour l'email du compte courant — affichées via
 * app/invites-modal.tsx juste après connexion/inscription (cf. (auth)/login.tsx,
 * (onboarding)/paywall.tsx). La policy RLS `horse_collaborators_invitee_select`
 * filtre déjà aux lignes dont `invitedEmail` correspond au JWT courant. */
export async function pullPendingInvites(): Promise<PendingInvite[]> {
  const { data, error } = await supabase
    .from("horse_collaborators")
    .select("id, horseId, role, horses(name)")
    .eq("status", "PENDING");
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    horseId: row.horseId,
    horseName: (row.horses as unknown as { name: string } | null)?.name ?? t("ce cheval"),
    role: row.role,
  }));
}

export async function acceptInvite(id: string): Promise<boolean> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return false;
  // `.select("id")` est indispensable ici : la policy RLS
  // horse_collaborators_invitee_accept filtre désormais aussi les invitations
  // expirées via son `using` (cf. rls.sql) — un update dont la ligne ne
  // matche plus ce `using` ne renvoie aucune erreur, juste 0 ligne affectée.
  // Sans vérifier `data`, on renverrait `true` (invitation "acceptée") alors
  // que rien n'a changé côté base.
  const { data, error } = await supabase
    .from("horse_collaborators")
    .update({ status: "ACCEPTED", collaboratorUserId: userId, updatedAt: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  return !error && !!data && data.length > 0;
}

/** Chevaux partagés (collaboration ACCEPTED) avec l'utilisateur courant — à
 * fusionner avec les chevaux possédés dans useHorses() (cf. horses/store.tsx
 * `pullCloudData`/`hydrateFromCloud`). Réutilise `mapRemoteHorse` (cf.
 * lib/cloudSync.ts) : même forme de requête Supabase imbriquée que pour les
 * chevaux possédés, juste un point d'entrée différent (horse_collaborators
 * plutôt que rider_profiles). */
export async function pullSharedHorses(): Promise<(Horse & { sharedRole: CollaboratorRole; sharedFullAccess: boolean })[] | null> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return null;

  const query = (columns: string) =>
    supabase.from("horse_collaborators").select(columns).eq("collaboratorUserId", userId).eq("status", "ACCEPTED");
  const horseColumns = "horses(*, horse_traits(*), horse_injuries(*))";
  // `fullAccess` : base pas encore migrée (Écurie Pro v2) = colonne absente,
  // et alors tous les partages gardent les droits d'avant.
  let result = await query(`role, fullAccess, ${horseColumns}`);
  if (result.error && /fullaccess/i.test(result.error.message ?? "")) result = await query(`role, ${horseColumns}`);
  if (result.error || !result.data) return null;
  const data = result.data as unknown as { role: string; fullAccess?: boolean; horses: unknown }[];

  return Promise.all(
    data
      .filter((row) => row.horses)
      .map(async (row) => ({
        ...(await mapRemoteHorse(row.horses as unknown as RemoteHorse)),
        // "Primaire" est un concept côté propriétaire (cf. onboarding) — un
        // cheval partagé ne doit jamais devenir le cheval par défaut sélectionné
        // juste parce que SON propriétaire l'a marqué primaire chez lui.
        isPrimary: false,
        sharedRole: row.role as CollaboratorRole,
        sharedFullAccess: row.fullAccess ?? true,
      }))
  );
}

/** Partages de plusieurs chevaux (écran Équipe) : ceux que la base laisse
 * voir — les chevaux possédés, et ceux dont on est gérant. null sur échec. */
export async function listTeamShares(horseIds: string[]): Promise<
  { id: string; horseId: string; invitedEmail: string; collaboratorUserId: string | null; role: CollaboratorRole; status: CollaboratorStatus; fullAccess?: boolean }[] | null
> {
  if (horseIds.length === 0) return [];
  const query = (columns: string) => supabase.from("horse_collaborators").select(columns).in("horseId", horseIds);
  const base = "id, horseId, invitedEmail, collaboratorUserId, role, status";
  let result = await query(`${base}, fullAccess`);
  // Base pas encore migrée : pas de colonne, donc aucun ancien partage à signaler.
  if (result.error && /fullaccess/i.test(result.error.message ?? "")) result = await query(base);
  if (result.error || !result.data) return null;
  return result.data as unknown as Awaited<ReturnType<typeof listTeamShares>>;
}

/** Change le rôle d'une personne sur un cheval (propriétaire, ou gérant pour
 * un rôle autre que gérant, cf. rls.sql). */
export async function changeCollaboratorRole(id: string, horseId: string, role: CollaboratorRole): Promise<boolean> {
  // Choisir un rôle applique ses droits : l'ancien partage (fullAccess)
  // s'arrête là, et ne se redonne pas (cf. rls.sql protect_full_access).
  const update = (patch: Record<string, unknown>) =>
    supabase.from("horse_collaborators").update({ ...patch, updatedAt: new Date().toISOString() }).eq("id", id).select("id");
  let result = await update({ role, fullAccess: false });
  if (result.error && /fullaccess/i.test(result.error.message ?? "")) result = await update({ role });
  invalidateHorseTeam(horseId);
  return !result.error && !!result.data && result.data.length > 0;
}
