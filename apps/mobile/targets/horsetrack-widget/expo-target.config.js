/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: "widget",
  displayName: "Horsetrack Widget",
  deploymentTarget: "17.0",
  frameworks: ["WidgetKit", "SwiftUI", "ActivityKit"],
  entitlements: {
    "com.apple.security.application-groups": ["group.com.horsetrack.app"],
  },
  // Couleurs de la marque (palette « Indigo Lin » par défaut depuis la
  // 1.4.0, cf. src/theme/palettes.ts et Design/DESIGN.md) : sans elles, le widget retombait sur le bleu
  // système. `$accent` = couleur d'accent globale de la cible (Color.accentColor).
  // Cheval vivant (widget « Mon cheval ») : humeur × robe, copiés dans
  // Assets.xcassets (généré, ignoré par git) à chaque prebuild.
  images: Object.fromEntries(
    require("fs")
      .readdirSync(require("path").join(__dirname, "images"))
      .filter((f) => f.endsWith(".png"))
      .map((f) => [f.replace(/\.png$/, ""), `./images/${f}`])
  ),
  colors: {
    $accent: { light: "#231b6b", dark: "#a0a8ff" },
    $widgetBackground: { light: "#faf6f2", dark: "#161311" },
  },
};
