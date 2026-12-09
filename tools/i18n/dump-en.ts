// Écrit le dictionnaire anglais de l'app (clé = texte français) en JSON,
// pour tools/i18n/translate.mjs. Usage : npx tsx tools/i18n/dump-en.ts <out.json>
import { writeFileSync } from "node:fs";
import { EN } from "../../apps/mobile/src/i18n/en";

writeFileSync(process.argv[2], JSON.stringify(EN));
