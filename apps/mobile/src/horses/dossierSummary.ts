import { t } from "@/i18n";

/** Résumé de la ligne « Dossier » de la fiche du cheval, repliée par défaut :
 * l'administratif (documents, identité, contacts…) tient en une ligne. */
export function dossierSummary(documentCount: number): string {
  if (documentCount === 0) return t("Documents, identité, contacts");
  return t("{count} document{s} · identité, contacts", { count: documentCount, s: documentCount > 1 ? "s" : "" });
}
