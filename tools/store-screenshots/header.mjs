/**
 * Visuels « En-tête » (3840 × 1646) et « Résultats de recherche » (3840 × 2560)
 * de la page produit App Store, depuis les captures brutes (raw/<langue>/).
 * Même langage graphique que les captures (bleu, téléphones 3D, mot souligné).
 * Règles d'Apple (cf. guides tiers, à confirmer dans l'aperçu d'App Store
 * Connect) : pas de prix, de remise, d'adresse web, de distinction ni de note ;
 * contenu pour tous publics. Usage : node header.mjs → out/header/<langue>/.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const HERE = dirname(fileURLToPath(import.meta.url));
const FONTS = join(HERE, "../../node_modules/@expo-google-fonts/bricolage-grotesque");
const font = (weight, file) =>
  `@font-face{font-family:Bricolage;font-weight:${weight};src:url(data:font/ttf;base64,${readFileSync(join(FONTS, file)).toString("base64")})}`;
const FONT_CSS = font(800, "800ExtraBold/BricolageGrotesque_800ExtraBold.ttf") + font(500, "500Medium/BricolageGrotesque_500Medium.ttf");
const LOGO = `data:image/png;base64,${readFileSync(join(HERE, "../../apps/mobile/assets/logo-mark.png")).toString("base64")}`;
const RAW = { w: 1320, h: 2868 };

const C = { bg: "linear-gradient(165deg,#3a93d6 0%,#2378bd 45%,#175a93 100%)", title: "#ffffff", sub: "#e4f1fb", acc: "#ffe3bd", glow: "#63aee8", glow2: "#6aa6d9" };

const TEXT = {
  fr: { title: "Toi et ton cheval,\n**organisés**", sub: "Soins, séances, planning et budget, au même endroit." },
  en: { title: "You and your horse,\n**organised**", sub: "Care, rides, schedule and budget, all in one place." },
};

/** Position des téléphones (x, y du coin haut-gauche, largeur w) par format. */
const FORMATS = {
  entete: {
    name: "entete-3840x1646",
    W: 3840, H: 1646,
    text: { x: 230, y: 330, title: 150, titleLocale: { en: 130 }, sub: 52, brand: 74, logo: 120, subW: 1380 },
    phones: [
      { p: "hub", w: 800, x: 1750, y: 420, rz: -9, ry: 22, rx: 4, tz: -60 },
      { p: "planning", w: 800, x: 3030, y: 420, rz: 9, ry: -20, rx: 4, tz: -60 },
      { p: "today", w: 930, x: 2330, y: 215, rz: 5, ry: -12, rx: 3, tz: 80 },
    ],
    sparkles: [{ x: 1750, y: 170, s: 70 }, { x: 3600, y: 250, s: 56 }],
  },
  recherche: {
    name: "recherche-3840x2560",
    W: 3840, H: 2560,
    text: { x: 230, y: 250, title: 190, sub: 72, brand: 84, logo: 140, subW: 2200, gap: 70 },
    phones: [
      { p: "hub", w: 1020, x: 1000, y: 1340, rz: -7, tz: -60 },
      { p: "planning", w: 1020, x: 2640, y: 1340, rz: 7, tz: -60 },
      { p: "today", w: 1190, x: 1720, y: 1040, rz: 0, tz: 80 },
    ],
    flat: true,
    sparkles: [{ x: 3300, y: 380, s: 90 }, { x: 2900, y: 900, s: 60 }],
  },
};

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rich = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<span class="hl">$1</span>');
const place = ({ x, y, rx = 0, ry = 0, rz = 0, tz = 0 }) =>
  `left:${x}px;top:${y}px;transform:translate3d(0,0,${tz}px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg)`;

/** Un iPhone en 3D (même rendu que render.mjs). */
function phone(item, flat = false) {
  const w = item.w;
  const ring = Math.round(w * 0.012);
  const bezel = Math.round(w * 0.022);
  const sw = w - 2 * (ring + bezel);
  const sh = Math.round((sw * RAW.h) / RAW.w);
  const outerR = Math.round(w * 0.17);
  const screenR = outerR - ring - bezel;
  const h = sh + 2 * (ring + bezel);
  const depth = Math.round(w * 0.05);
  let edges = "";
  for (let k = flat ? 0 : depth; k >= 3; k -= 3) {
    const shade = 120 + Math.round(((depth - k) / depth) * 60);
    edges += `<i class="edge" style="border-radius:${outerR}px;background:rgb(${shade},${shade + 2},${shade + 8});transform:translateZ(${-k}px)"></i>`;
  }
  // Format « plat » : le rendu 3D se mélange sur les grands formats (le
  // navigateur peint la tranche par-dessus la face) ; on garde une simple
  // inclinaison dans le plan, avec une ombre portée.
  const pos = flat ? `left:${item.x}px;top:${item.y}px;transform:rotate(${item.rz}deg)` : place(item);
  const shadow = flat ? "box-shadow:0 90px 150px rgba(4,12,24,.5),0 24px 50px rgba(4,12,24,.35);" : "";
  return `<div class="p3d" style="${pos};width:${w}px;height:${h}px">
    ${flat ? "" : `<i class="edge shadowlayer" style="border-radius:${outerR}px;transform:translateZ(${-depth - 4}px)"></i>`}
    ${edges}
    <div class="face" style="${shadow}border-radius:${outerR}px;padding:${ring}px">
      <div class="bezel" style="padding:${bezel}px;border-radius:${outerR - ring}px">
        <div class="screen" style="width:${sw}px;height:${sh}px;border-radius:${screenR}px">
          <div class="shot s-${item.p}"></div>
          <div class="island" style="top:${Math.round(sw * 0.021)}px;width:${Math.round(sw * 0.285)}px;height:${Math.round(sw * 0.085)}px"></div>
          <div class="glass"></div>${item.tz < 0 ? '<div class="dim"></div>' : ""}
        </div>
      </div>
    </div>
  </div>`;
}

const sparkle = ({ x, y, s }) =>
  `<svg class="deco" style="left:${x}px;top:${y}px" width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill="${C.acc}"/></svg>`;

function html(fmt, locale, images) {
  const t = { ...fmt.text, title: fmt.text.titleLocale?.[locale] ?? fmt.text.title };
  const shotCss = Object.entries(images).map(([n, b]) => `.s-${n}{background-image:url(data:image/png;base64,${b})}`).join("\n");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${FONT_CSS}
${shotCss}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${fmt.W}px;height:${fmt.H}px;overflow:hidden}
body{background:${C.bg};font-family:Bricolage,sans-serif;position:relative}
.glow{position:absolute;border-radius:50%}
.g1{width:${fmt.H * 1.1}px;height:${fmt.H * 1.1}px;right:-${fmt.H * 0.25}px;top:${fmt.H * 0.2}px;background:radial-gradient(circle,${C.glow} 0%,transparent 68%);opacity:.75}
.g2{width:${fmt.H * 0.8}px;height:${fmt.H * 0.8}px;left:-${fmt.H * 0.3}px;bottom:-${fmt.H * 0.3}px;background:radial-gradient(circle,${C.glow2} 0%,transparent 70%);opacity:.8}
.copy{position:absolute;left:${t.x}px;top:${t.y}px;z-index:5}
.brand{display:flex;align-items:center;gap:${Math.round(t.logo * 0.28)}px;margin-bottom:${t.gap ?? 56}px}
.brand img{width:${t.logo}px;height:${t.logo}px;border-radius:${Math.round(t.logo * 0.24)}px;background:#fff;padding:${Math.round(t.logo * 0.16)}px}
.brand span{color:#fff;font-weight:800;font-size:${t.brand}px;letter-spacing:-1px}
h1{color:${C.title};font-weight:800;font-size:${t.title}px;line-height:1.01;letter-spacing:${-Math.round(t.title * 0.025)}px;white-space:pre-line}
.hl{color:${C.acc};position:relative;white-space:nowrap}
.hl::after{content:"";position:absolute;left:-4px;right:-4px;bottom:-${Math.round(t.title * 0.08)}px;height:${Math.round(t.title * 0.11)}px;border-radius:8px;background:${C.acc};opacity:.55;transform:rotate(-1.2deg)}
p.sub{color:${C.sub};font-weight:500;font-size:${t.sub}px;line-height:1.3;margin-top:${Math.round(t.title * 0.38)}px;max-width:${t.subW}px}
.scene{position:absolute;inset:0;${fmt.flat ? "" : `perspective:${Math.round(fmt.H * 1.6)}px;perspective-origin:${fmt.persp ?? "68% 62%"}`}}
.p3d{position:absolute;transform-style:preserve-3d}
.edge{position:absolute;inset:0}
.shadowlayer{background:#0b1522;box-shadow:0 120px 180px rgba(4,12,24,.5),0 30px 60px rgba(4,12,24,.35)}
.face{position:absolute;inset:0;background:linear-gradient(135deg,#eceef1 0%,#a2a5ab 28%,#dcdee2 52%,#80838a 78%,#cfd2d6 100%)}
.bezel{background:#05070a;height:100%;position:relative}
.screen{position:relative;overflow:hidden;background:#e7ecef}
.shot{position:absolute;inset:0;background-size:100% 100%}
.island{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:999px}
.dim{position:absolute;inset:0;background:rgba(6,16,30,.22)}
.glass{position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.2) 0%,rgba(255,255,255,0) 34%)}
.deco{position:absolute;z-index:9;overflow:visible}
</style></head><body>
<div class="glow g1"></div><div class="glow g2"></div>
<div class="copy">
  <div class="brand"><img src="${LOGO}"/><span>Horsetrack</span></div>
  <h1>${rich(TEXT[locale].title)}</h1>
  <p class="sub">${escapeHtml(TEXT[locale].sub)}</p>
</div>
<div class="scene">${fmt.phones.map((x) => phone(x, !!fmt.flat)).join("\n")}</div>
${fmt.sparkles.map(sparkle).join("\n")}
</body></html>`;
}

const browser = await chromium.launch();
for (const locale of ["fr", "en"]) {
  const dir = join(HERE, "out", "header", locale);
  mkdirSync(dir, { recursive: true });
  const images = {};
  for (const name of ["hub", "planning", "today"]) {
    const p = join(HERE, "raw", locale, `${name}.png`);
    if (!existsSync(p)) throw new Error(`capture manquante : raw/${locale}/${name}.png`);
    images[name] = readFileSync(p).toString("base64");
  }
  for (const fmt of Object.values(FORMATS)) {
    const page = await browser.newPage({ viewport: { width: fmt.W, height: fmt.H }, deviceScaleFactor: 1 });
    await page.setContent(html(fmt, locale, images), { waitUntil: "load" });
    await page.screenshot({ path: join(dir, `${fmt.name}.png`), clip: { x: 0, y: 0, width: fmt.W, height: fmt.H } });
    await page.close();
  }
}
await browser.close();
console.log("En-têtes et résultats de recherche dans out/header/");
