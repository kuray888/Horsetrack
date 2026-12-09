// Textes à traduire : pour chaque langue, ceux de l'anglais absents de
// apps/mobile/src/i18n/locales/<code>.json. Aucun appel à une API : la
// traduction se fait dans Claude Code (avec le compte Claude de l'utilisateur),
// puis s'applique avec apply.mjs.
// Usage : node tools/i18n/missing.mjs <en.json> > missing.json
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const en = JSON.parse(readFileSync(process.argv[2], "utf8"));
const out = {};
for (const lang of ["es", "de", "it", "nl", "pl", "pt", "sv"]) {
  const dict = JSON.parse(readFileSync(path.join(ROOT, `apps/mobile/src/i18n/locales/${lang}.json`), "utf8"));
  const missing = Object.keys(en).filter((k) => !(k in dict));
  if (missing.length) out[lang] = Object.fromEntries(missing.map((k) => [k, en[k]]));
}
process.stdout.write(JSON.stringify(out, null, 1) + "\n");
