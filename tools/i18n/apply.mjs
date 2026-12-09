// Ajoute des traductions ({ "<code>": { "<texte français>": "<traduction>" } })
// aux dictionnaires, dans l'ordre de l'anglais, sans les textes retirés du
// code. Refuse une traduction qui perd un {paramètre} ou du **gras**.
// Usage : node tools/i18n/apply.mjs <en.json> <traductions.json>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const en = JSON.parse(readFileSync(process.argv[2], "utf8"));
const add = JSON.parse(readFileSync(process.argv[3], "utf8"));
// Les terminaisons du pluriel français ({s}, {v}, {v2}…) peuvent disparaître.
const SUFFIX = new Set(["s", "v", "v2", "e", "x"]);
const ph = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((n) => !SUFFIX.has(n)))].sort().join(",");
const bold = (s) => s.split("**").length;
let refused = 0;
for (const [lang, entries] of Object.entries(add)) {
  const file = path.join(ROOT, `apps/mobile/src/i18n/locales/${lang}.json`);
  const dict = JSON.parse(readFileSync(file, "utf8"));
  for (const [k, v] of Object.entries(entries)) {
    const src = k.includes("|") ? k.slice(k.indexOf("|") + 1) : k;
    if (typeof v === "string" && v.trim() && ph(src) === ph(v) && bold(src) === bold(v)) dict[k] = v;
    else { refused++; console.error(`${lang} refusé : ${k}`); }
  }
  const ordered = Object.fromEntries(Object.keys(en).filter((k) => k in dict).map((k) => [k, dict[k]]));
  writeFileSync(file, JSON.stringify(ordered, null, 1) + "\n");
}
if (refused) process.exitCode = 1;
