import { z } from "zod";
import * as z4 from "zod/v4";

/**
 * Scan IA d'un document (1.4.0) : facture du maréchal, ordonnance du
 * vétérinaire, carnet de vaccination, ticket de pension… La photo est lue par
 * le modèle et rien n'est enregistré : l'app reçoit un BROUILLON qui remplit
 * ses formulaires existants (soin, dépense), que l'utilisateur vérifie.
 * Les listes reprennent exactement les types de l'app (agenda/store.tsx).
 */
export const CARE_TYPES = ["veto", "osteo", "masseur", "marechal", "dentiste", "vaccination", "vermifuge", "traitement"] as const;
export const EXPENSE_CATEGORIES = [
  "veto",
  "marechal",
  "dentiste",
  "osteo",
  "concours",
  "pension",
  "alimentation",
  "complements",
  "materiel",
  "transport",
  "coaching",
  "autre",
] as const;
export const DOCUMENT_KINDS = ["invoice", "prescription", "vaccination_record", "receipt", "other", "unreadable"] as const;

/** 4 Mo de base64 au plus (≈ 3 Mo d'image) : la photo est compressée sur l'appareil. */
export const MAX_IMAGE_BASE64 = 4_000_000;

export const scanRequestSchema = z.object({
  image: z.string().min(100).max(MAX_IMAGE_BASE64),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  lang: z.enum(["fr", "en"]),
  /** Date du jour sur l'appareil (AAAA-MM-JJ) : lit « 12/03 » sans année. */
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type ScanRequest = z.infer<typeof scanRequestSchema>;

const day = z4.string().nullable().describe("Date au format AAAA-MM-JJ, ou null si absente du document.");

/** Sortie structurée du modèle (zod/v4, exigé par le SDK). */
export const ScanOutput = z4.object({
  kind: z4.enum(DOCUMENT_KINDS),
  date: day,
  care_type: z4.enum(CARE_TYPES).nullable(),
  professional: z4.string().nullable().describe("Nom du praticien ou de l'entreprise, tel qu'écrit."),
  amount_eur: z4.number().nullable().describe("Montant TOTAL TTC payé, en euros, ou null."),
  expense_category: z4.enum(EXPENSE_CATEGORIES).nullable(),
  next_due_date: day.describe("Prochaine échéance écrite sur le document (rappel de vaccin, prochaine ferrure…), sinon null. Jamais déduite."),
  title: z4.string().nullable().describe("Intitulé court (5 mots au plus), ex. « Ferrure 4 pieds »."),
  notes: z4.string().nullable().describe("Ce qui est écrit d'utile, recopié sans interprétation (produits, posologie écrite), 200 caractères au plus."),
});
export type ScanOutputT = z4.infer<typeof ScanOutput>;

/** Ce que l'app reçoit : un brouillon vérifié (cf. validate.ts). */
export type ScanDraft = {
  kind: (typeof DOCUMENT_KINDS)[number];
  date: string | null;
  careType: (typeof CARE_TYPES)[number] | null;
  professional: string | null;
  amountEur: number | null;
  expenseCategory: (typeof EXPENSE_CATEGORIES)[number] | null;
  nextDueDate: string | null;
  title: string | null;
  notes: string | null;
};
