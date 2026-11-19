import { pickFileUrl } from "@/lib/mergeRemote";
import type { ColumnState } from "@/lib/schemaGaps";

/**
 * Photo et vidéo d'un souvenir — logique pure, testée (journalMedia.test.ts).
 * Envoi : lib/cloudSync.ts pushJournalEntry ; fusion : agenda/store.tsx.
 */

export type JournalMedia = {
  horseId: string | null;
  photoUri: string | null;
  photoPath: string | null;
  videoUri?: string | null;
  videoPath?: string | null;
  videoRemoved?: boolean;
};

/**
 * Fichier resté sur le téléphone : l'envoi a échoué (réseau coupé pendant
 * une vidéo de 50 Mo, app fermée) alors que la ligne, elle, est arrivée. La
 * relecture ne le voit pas — la ligne existe côté serveur —, il faut donc le
 * renvoyer explicitement (une fois par lancement, cf. agenda/store.tsx),
 * comme les fichiers de documents (cf. retryPendingDocumentUploads).
 */
export function hasUnsentJournalMedia(entry: JournalMedia): boolean {
  if (!entry.horseId) return false;
  const photo = !!entry.photoUri?.startsWith("file://") && !entry.photoPath;
  const video = !!entry.videoUri?.startsWith("file://") && !entry.videoPath;
  return photo || video;
}

/**
 * Vidéo d'un souvenir relu du serveur.
 *
 * - `videoPath` undefined : la colonne n'existe pas encore côté serveur (cf.
 *   cloudSync pullJournalEntries) — la vidéo locale est gardée telle quelle.
 * - Colonne tout juste créée (cf. lib/schemaGaps.ts) : une vidéo envoyée
 *   avant, dont le chemin n'a pas pu être enregistré, est gardée et la ligne
 *   renvoyée (`resend`). Sans ça, la vidéo disparaissait du souvenir.
 * - Sinon, le serveur fait foi (vidéo retirée sur un autre appareil).
 */
export function mergeJournalVideo(
  local: JournalMedia,
  remote: JournalMedia,
  state: ColumnState
): { videoUri: string | null; videoPath: string | null; resend: boolean; videoRemoved?: boolean } {
  // Vidéo retirée ici, suppression pas encore faite côté serveur : le lien
  // relu ne doit pas la faire réapparaître.
  if (local.videoRemoved && local.videoPath && local.videoPath === remote.videoPath) {
    return { videoUri: null, videoPath: local.videoPath, videoRemoved: true, resend: false };
  }
  if (remote.videoPath === undefined) {
    return { videoUri: local.videoUri ?? null, videoPath: local.videoPath ?? null, resend: false };
  }
  if (state === "catching_up" && remote.videoPath === null && local.videoPath) {
    return { videoUri: local.videoUri ?? null, videoPath: local.videoPath, resend: true };
  }
  return {
    videoUri: pickFileUrl(local.videoUri ?? null, local.videoPath ?? null, remote.videoUri ?? null, remote.videoPath),
    videoPath: remote.videoPath,
    resend: false,
  };
}

/**
 * Que faire de la vidéo d'un souvenir à l'envoi. Même règle que la photo
 * d'un cheval (cf. horses/photoSync.ts horsePhotoAction) : un `videoUri` vide
 * peut venir d'un lien signé non obtenu à la relecture ; seule une vidéo
 * retirée par l'utilisateur (`videoRemoved`) est supprimée du serveur.
 */
export function journalVideoAction(e: { videoUri?: string | null; videoPath?: string | null; videoRemoved?: boolean }): "upload" | "delete" | "keep" {
  if (e.videoUri?.startsWith("file://")) return "upload";
  if (e.videoRemoved && !e.videoUri && e.videoPath) return "delete";
  return "keep";
}

/** La vidéo est-elle retirée après cette modification (cf. photoRemovedAfterEdit) ? */
export function videoRemovedAfterEdit(
  prev: { videoUri?: string | null; videoRemoved?: boolean },
  patch: { videoUri?: string | null; [key: string]: unknown }
): boolean {
  if (!("videoUri" in patch)) return !!prev.videoRemoved;
  if (patch.videoUri) return false;
  return !!prev.videoRemoved || !!prev.videoUri;
}
