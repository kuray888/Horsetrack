/**
 * Visuels Google Play à partir des mêmes captures brutes que l'App Store
 * (raw/<langue>/*.png) : out/play/<langue>/NN-<écran>.png en 1080 × 1920
 * (9:16), plus l'icône 512 × 512 et la bannière 1024 × 500.
 * Usage : node play.mjs
 *
 * Différences voulues avec l'App Store (règles Google Play sur les visuels) :
 * - téléphone neutre (ni iPhone ni Dynamic Island), barre d'état iOS coupée ;
 * - aucune note, aucun avis, aucune mention de prix ou de gratuité ;
 * - pas la séance GPS (pas de carte sur Android pour l'instant).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { LOCALES, SCREENS } from "./screens.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out/play");
const FONTS = join(HERE, "../../node_modules/@expo-google-fonts/bricolage-grotesque");
const ORDER = ["hub", "sante", "today", "planning", "coach", "budget", "partage", "journal"];

const THEMES = {
  navy: { bg: "linear-gradient(165deg,#336195 0%,#274c77 45%,#16304f 100%)", title: "#ffffff", sub: "#d5e5f3", acc: "#a3cef1", kick: "#a3cef1", chip: "#a3cef1", chipText: "#e8f3fc" },
  blue: { bg: "linear-gradient(165deg,#3a93d6 0%,#2378bd 45%,#175a93 100%)", title: "#ffffff", sub: "#e4f1fb", acc: "#ffe3bd", kick: "#d2e8f9", chip: "#ffffff", chipText: "#ffffff" },
  copper: { bg: "linear-gradient(165deg,#cc8059 0%,#b66b45 45%,#8d4e2c 100%)", title: "#ffffff", sub: "#fdeee2", acc: "#ffe0c4", kick: "#ffe0c4", chip: "#ffe9d6", chipText: "#ffffff" },
  cream: { bg: "linear-gradient(165deg,#fbf8f1 0%,#f1ece2 45%,#e4dac6 100%)", title: "#274c77", sub: "#4d6178", acc: "#b66b45", kick: "#a35a36", chip: "#274c77", chipText: "#274c77" },
  sky: { bg: "linear-gradient(165deg,#c4e1f7 0%,#a3cef1 45%,#7fb6e3 100%)", title: "#17385c", sub: "#2f5278", acc: "#a35a36", kick: "#274c77", chip: "#274c77", chipText: "#17385c" },
};

const font = (w, f) => {
  const p = join(FONTS, f);
  if (!existsSync(p)) throw new Error(`Police introuvable : ${p}`);
  return `@font-face{font-family:B;font-weight:${w};src:url(data:font/ttf;base64,${readFileSync(p).toString("base64")})}`;
};
const FONT_CSS = font(800, "800ExtraBold/BricolageGrotesque_800ExtraBold.ttf") + font(500, "500Medium/BricolageGrotesque_500Medium.ttf");
const b64 = (p) => `data:image/png;base64,${readFileSync(p).toString("base64")}`;
const LOGO = b64(join(HERE, "../../apps/mobile/assets/logo-mark.png"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<span class="hl">$1</span>').replace(/\n/g, "<br>");

// Capture brute 1320 × 2868 ; la barre d'état iOS occupe le haut.
const RAW = { w: 1320, h: 2868, statusBar: 150 };
// Captures prises pendant l'animation d'ouverture : l'écran est décalé à
// droite (px de la capture brute). On le recale ; le fond comble le bord droit.
const SHIFT = { "en/sante": 25 };

function screenHtml(key, locale) {
  const s = SCREENS[key];
  const c = THEMES[s.theme] ?? THEMES.navy;
  const t = s[locale];
  const shot = b64(join(HERE, "raw", locale, `${key}.png`));
  // Téléphone : 760 px de large, écran avec une bande neutre en haut (trou
  // de caméra) à la place de la barre d'état iOS.
  const pw = 760, bezel = 18, sw = pw - 2 * bezel, band = 54;
  const scale = sw / RAW.w;
  const shift = (SHIFT[`${locale}/${key}`] ?? 0) * scale;
  const chips = (t.chips ?? []).map((x) => `<span class="chip">${esc(x)}</span>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONT_CSS}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{background:${c.bg};font-family:B;position:relative}
.top{position:absolute;left:80px;right:80px;top:96px}
.kick{color:${c.kick};font-weight:800;font-size:34px;letter-spacing:.04em;text-transform:uppercase}
h1{color:${c.title};font-weight:800;font-size:84px;line-height:1.04;letter-spacing:-.02em;margin-top:22px}
.hl{color:${c.acc}}
p{color:${c.sub};font-weight:500;font-size:36px;line-height:1.3;margin-top:24px}
.chips{display:flex;flex-wrap:wrap;gap:14px;margin-top:30px}
.chip{border:3px solid ${c.chip};color:${c.chipText};border-radius:999px;padding:8px 22px;font-weight:500;font-size:28px}
.phone{position:absolute;left:${(1080 - pw) / 2}px;top:${t.chips?.length ? 720 : 640}px;width:${pw}px;height:1700px;background:#1b1d21;border-radius:70px;padding:${bezel}px;box-shadow:0 30px 80px rgba(10,20,40,.35)}
.screen{width:${sw}px;height:100%;border-radius:54px;overflow:hidden;position:relative;background:var(--band,#f6f4f0)}
.screen img{position:absolute;left:${-shift}px;top:${band - RAW.statusBar * scale}px;width:${sw}px}
.screen .bandfill{position:absolute;left:0;right:0;top:0;height:${band}px;background:var(--band,#f6f4f0)}
.cam{position:absolute;left:50%;top:16px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#111}
</style></head><body>
<div class="top">${s.noKicker ? "" : `<div class="kick">${esc(t.kicker)}</div>`}<h1>${rich(t.title)}</h1><p>${esc(t.sub)}</p>${chips ? `<div class="chips">${chips}</div>` : ""}</div>
<div class="phone"><div class="screen" id="sc"><img id="shot" src="${shot}"><div class="bandfill"></div><div class="cam"></div></div></div>
<script>
// La bande du haut prend la couleur de fond de la capture, juste sous la barre d'état.
const img=document.getElementById("shot");
img.decode().then(()=>{const cv=document.createElement("canvas");cv.width=img.naturalWidth;cv.height=img.naturalHeight;
const x=cv.getContext("2d");x.drawImage(img,0,0);const d=x.getImageData(img.naturalWidth-20,${RAW.statusBar + 10},1,1).data;
document.getElementById("sc").style.setProperty("--band","rgb("+d[0]+","+d[1]+","+d[2]+")");document.body.dataset.ready="1";});
</script></body></html>`;
}

function featureHtml(locale) {
  const tag = locale === "fr" ? "Le suivi de ton cheval,<br><span class=\"hl\">au même endroit</span>" : "Your horse's care,<br><span class=\"hl\">all in one place</span>";
  const sub = locale === "fr" ? "Soins, séances, budget, journal" : "Care, rides, budget, journal";
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONT_CSS}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1024px;height:500px;overflow:hidden}
body{background:${THEMES.navy.bg};font-family:B;display:flex;align-items:center;padding:0 80px;gap:56px}
.logo{width:200px;height:200px;border-radius:48px;background:#fff;padding:0;flex:none;overflow:hidden}
.logo img{width:100%;height:100%;object-fit:contain}
.name{color:#a3cef1;font-weight:800;font-size:30px;letter-spacing:.06em;text-transform:uppercase}
h1{color:#fff;font-weight:800;font-size:58px;line-height:1.05;letter-spacing:-.02em;margin-top:14px}
.hl{color:#a3cef1}
p{color:#d5e5f3;font-weight:500;font-size:28px;margin-top:18px}
</style></head><body data-ready="1"><div class="logo"><img src="${LOGO}"></div>
<div><div class="name">Horsetrack</div><h1>${tag}</h1><p>${sub}</p></div></body></html>`;
}

const ICON = join(HERE, "../../apps/mobile/assets/icon.png");

const browser = await chromium.launch();
async function shoot(html, w, h, file) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  await page.waitForSelector("body[data-ready]");
  await page.screenshot({ path: file });
  await page.close();
}
for (const locale of LOCALES) {
  const dir = join(OUT, locale);
  mkdirSync(dir, { recursive: true });
  for (const [i, key] of ORDER.entries()) {
    await shoot(screenHtml(key, locale), 1080, 1920, join(dir, `${String(i + 1).padStart(2, "0")}-${key}.png`));
  }
  await shoot(featureHtml(locale), 1024, 500, join(dir, "banniere-1024x500.png"));
}
/** Chromium écrit un PNG RGB quand l'image est opaque ; Google Play veut un
 * PNG 32 bits : on lit les pixels de l'icône et on l'écrit nous-mêmes en RGBA. */
async function writeRgbaPng(file) {
  const page = await browser.newPage();
  const px = await page.evaluate(async (src) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement("canvas"); c.width = 512; c.height = 512;
    const x = c.getContext("2d"); x.drawImage(i, 0, 0, 512, 512);
    return Array.from(x.getImageData(0, 0, 512, 512).data);
  }, b64(ICON));
  await page.close();
  const raw = Buffer.alloc(512 * (512 * 4 + 1));
  for (let y = 0; y < 512; y++) for (let k = 0; k < 512 * 4; k++) raw[y * (512 * 4 + 1) + 1 + k] = px[y * 512 * 4 + k];
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cr]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(512, 0); ihdr.writeUInt32BE(512, 4); ihdr[8] = 8; ihdr[9] = 6;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
await writeRgbaPng(join(OUT, "icone-512.png"));
await browser.close();
console.log(`Visuels Play dans ${OUT}`);
