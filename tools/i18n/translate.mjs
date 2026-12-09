// Traduit le dictionnaire de l'app (clé = texte français, EN = contexte) vers une langue.
// Usage : node translate.mjs <lang> <en.json> <out.json> <apiRoot> (cf. translate-all.sh)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const [lang, enPath, outPath, apiRoot] = process.argv.slice(2);
const require = createRequire(path.join(apiRoot, "package.json"));
const Anthropic = require("@anthropic-ai/sdk").default;

// Clé lue dans apps/api/.env.local, jamais affichée.
if (!process.env.ANTHROPIC_API_KEY) {
  for (const line of readFileSync(path.join(apiRoot, ".env.local"), "utf8").split("\n")) {
    const m = /^\s*ANTHROPIC_API_KEY\s*=\s*(.*?)\s*$/.exec(line);
    if (m) process.env.ANTHROPIC_API_KEY = m[1].replace(/^["']|["']$/g, "");
  }
}
const client = new Anthropic();

const NAMES = { es: "Spanish (Spain)", de: "German", it: "Italian", nl: "Dutch", pl: "Polish", pt: "Portuguese (Portugal)", sv: "Swedish" };
const SYSTEM = `You translate the user interface of Horsetrack, an iPhone app for horse owners and riders, from French into ${NAMES[lang]}.
Rules:
- Translate the French text (the source). The English translation is given only as context.
- Informal register everywhere (address the user like a friend: "tu" in Spanish/Italian/Portuguese, "du" in German/Swedish, "je" in Dutch, "ty" in Polish). Short, warm, natural UI language. Use correct equestrian vocabulary.
- Keep unchanged: Gin (the coach mascot), Horsetrack, Premium, FFE, IFCE, RESPE, SIRE, UELN, App Store, Google Play, Face ID, iPhone, PDF, GPS, IA → use the local word for AI.
- "Galop" (French riding levels) stays "Galop". "flot" means rosette (prize ribbon).
- Keep every {placeholder} exactly as written (same names, not translated), keep **bold** markers, keep line breaks (\\n), keep « » quotes converted to the local quotation style, keep units and numbers.
- Some keys have a context prefix "context|text": translate only the text after "|", the context tells you the meaning.
Input: {"source_fr": {id: French text}, "context_en": {id: English text}}.
Output: only a JSON object {id: translated text as a plain string}, one entry for EVERY id. No other fields, no comments, no markdown.`;

const en = JSON.parse(readFileSync(enPath, "utf8"));
const keys = Object.keys(en);
const out = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : {};

// Les terminaisons du pluriel français ({s}, {v}, {v2}…) peuvent disparaître.
const SUFFIX = new Set(["s", "v", "v2", "e", "x"]);
const ph = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((n) => !SUFFIX.has(n)))].sort().join(",");
const count = (s, sub) => s.split(sub).length - 1;
function valid(key, value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const src = key.includes("|") && !key.startsWith("|") ? key.slice(key.indexOf("|") + 1) : key;
  return ph(src) === ph(value) && count(src, "**") === count(value, "**") && count(src, "\n") === count(value, "\n");
}

let inTok = 0, outTok = 0;
async function translateBatch(batch) {
  const payload = {
    source_fr: Object.fromEntries(batch.map((k, i) => [String(i), k])),
    context_en: Object.fromEntries(batch.map((k, i) => [String(i), en[k]])),
  };
  const res = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 16000,
    system: SYSTEM,
    thinking: { type: "disabled" },
    output_config: { effort: "low" },
    messages: [{ role: "user", content: JSON.stringify(payload) }],
  });
  inTok += res.usage.input_tokens; outTok += res.usage.output_tokens;
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const parsed = JSON.parse(text);
  let ok = 0;
  batch.forEach((k, i) => {
    let v = parsed[String(i)];
    if (v && typeof v === "object") v = v[lang] ?? v.translation ?? v.text;
    if (valid(k, v)) { out[k] = v; ok++; }
  });
  return ok;
}

async function run(size, attempts) {
  for (let a = 0; a < attempts; a++) {
    const todo = keys.filter((k) => !valid(k, out[k]));
    if (!todo.length) return;
    const batches = []; for (let i = 0; i < todo.length; i += size) batches.push(todo.slice(i, i + size));
    let idx = 0;
    const workers = Array.from({ length: 4 }, async () => {
      while (idx < batches.length) {
        const b = batches[idx++];
        try { await translateBatch(b); } catch (e) { console.error("lot en échec:", e?.status ?? e?.name ?? e); }
        writeFileSync(outPath, JSON.stringify(out, null, 0));
      }
    });
    await Promise.all(workers);
    size = Math.max(10, Math.floor(size / 3));
  }
}

await run(120, 4);
const missing = keys.filter((k) => !valid(k, out[k]));
// Ordre du dictionnaire anglais ; les textes retirés du code disparaissent.
const ordered = Object.fromEntries(keys.filter((k) => k in out).map((k) => [k, out[k]]));
writeFileSync(outPath, JSON.stringify(ordered, null, 1) + "\n");
const cost = (inTok * 0.1 + outTok * 0.5) / 1e6;
console.log(JSON.stringify({ lang, total: keys.length, done: keys.length - missing.length, missing: missing.length, inTok, outTok, costUsd: Math.round(cost * 1000) / 1000 }));
