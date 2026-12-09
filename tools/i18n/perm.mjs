import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const [apiRoot, frPath, outDir] = process.argv.slice(2);
const require = createRequire(path.join(apiRoot, "package.json"));
const Anthropic = require("@anthropic-ai/sdk").default;
for (const line of readFileSync(path.join(apiRoot, ".env.local"), "utf8").split("\n")) {
  const m = /^\s*ANTHROPIC_API_KEY\s*=\s*(.*?)\s*$/.exec(line);
  if (m && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = m[1].replace(/^["']|["']$/g, "");
}
const client = new Anthropic();
const fr = JSON.parse(readFileSync(frPath, "utf8")).ios;
const NAMES = { es: "Spanish (Spain)", de: "German", it: "Italian", nl: "Dutch", pl: "Polish", pt: "Portuguese (Portugal)", sv: "Swedish" };
for (const [code, name] of Object.entries(NAMES)) {
  const res = await client.messages.create({
    model: "claude-haiku-5-5", max_tokens: 4000, thinking: { type: "disabled" }, output_config: { effort: "low" },
    system: `Translate these iOS permission prompts of the Horsetrack app (a horse-care app) from French into ${name}. Informal register (address the user like a friend). Keep "Horsetrack" and "Face ID". Output only a JSON object with the same keys and the translated strings.`,
    messages: [{ role: "user", content: JSON.stringify(fr) }],
  });
  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const out = JSON.parse(text);
  for (const k of Object.keys(fr)) if (typeof out[k] !== "string" || !out[k].includes("Horsetrack")) throw new Error(`${code}:${k}`);
  writeFileSync(path.join(outDir, `${code}.json`), JSON.stringify({ ios: out }, null, 2) + "\n");
  console.log(code, "ok");
}
