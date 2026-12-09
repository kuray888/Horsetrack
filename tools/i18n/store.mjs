import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const [apiRoot, frPath, outPath] = process.argv.slice(2);
const require = createRequire(path.join(apiRoot, "package.json"));
const Anthropic = require("@anthropic-ai/sdk").default;
for (const line of readFileSync(path.join(apiRoot, ".env.local"), "utf8").split("\n")) {
  const m = /^\s*ANTHROPIC_API_KEY\s*=\s*(.*?)\s*$/.exec(line);
  if (m && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = m[1].replace(/^["']|["']$/g, "");
}
const client = new Anthropic();
const fr = JSON.parse(readFileSync(frPath, "utf8"));
const NAMES = { en: "English (UK)", es: "Spanish (Spain)", de: "German", it: "Italian", nl: "Dutch", pl: "Polish", pt: "Portuguese (Portugal)", sv: "Swedish" };
const LIMITS = { subtitle: 30, promotional_text: 170, keywords: 100, description: 4000, whats_new: 4000 };
const out = { fr };
for (const [code, name] of Object.entries(NAMES)) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await client.messages.create({
      model: "claude-haiku-5-5", max_tokens: 6000, thinking: { type: "disabled" }, output_config: { effort: "low" },
      system: `You localize the App Store listing of Horsetrack (an iPhone app for horse owners and riders) from French into ${name}. Informal register. Keep Horsetrack, Gin, Premium, PDF, GPS, IFCE, FFE, RESPE, "Galops FFE". Natural store copy, not word-for-word. Hard limits in characters: subtitle ≤ 30, promotional_text ≤ 170, keywords ≤ 100 (comma-separated, no spaces after commas, search terms riders in that country actually use). Keep the same sections and bullets. Output only a JSON object with the same keys.`,
      messages: [{ role: "user", content: JSON.stringify(fr) }],
    });
    const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    try {
      const v = JSON.parse(text);
      if (Object.entries(LIMITS).every(([k, n]) => typeof v[k] === "string" && v[k].length <= n && v[k].length > 0)) { out[code] = v; console.log(code, "ok"); break; }
      console.log(code, "trop long, nouvel essai");
    } catch { console.log(code, "JSON invalide"); }
  }
}
writeFileSync(outPath, JSON.stringify(out, null, 2));
