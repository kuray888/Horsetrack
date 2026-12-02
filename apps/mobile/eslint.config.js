// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // .expo : types générés par Expo (expo-router), pas notre code.
    ignores: ["dist/*", ".expo/*"],
  },
  {
    // Configuration des cibles iOS (widget) : exécutée par Node au build.
    files: ["targets/**/*.js"],
    languageOptions: { globals: { __dirname: "readonly", require: "readonly", module: "writable" } },
  }
]);
