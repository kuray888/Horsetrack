import { t } from "@/i18n";

/**
 * Sources citées par le coach (liste fermée, revérifiée par le serveur :
 * apps/api/src/lib/coach/schemas.ts, SOURCE_IDS). Un identifiant inconnu
 * (serveur plus récent que l'app) est ignoré. Pur, testé.
 */
const SOURCE_LABEL: Record<string, () => string> = {
  records: () => t("ton carnet Horsetrack"),
  ifce: () => t("IFCE, Institut français du cheval et de l'équitation"),
  ffe_galops: () => t("FFE, manuels officiels de préparation aux Galops"),
  ffe_rules: () => t("FFE, règlement des compétitions"),
  respe: () => t("RESPE, réseau d'épidémiosurveillance en pathologie équine"),
  fei: () => t("FEI, Fédération équestre internationale"),
  bhs: () => t("British Horse Society"),
  aaep: () => t("AAEP, association américaine des vétérinaires équins"),
};

export function sourceLabels(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids)].filter((id): id is string => typeof id === "string" && id in SOURCE_LABEL).map((id) => SOURCE_LABEL[id]());
}
