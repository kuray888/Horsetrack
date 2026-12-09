#!/usr/bin/env bash
# Traduit les textes nouveaux ou modifiés de l'app dans les 7 langues
# (apps/mobile/src/i18n/locales/<code>.json), par Claude Haiku 5.5, avec la clé
# de apps/api/.env.local (jamais affichée). Seuls les textes manquants partent :
# quelques centimes. Usage : tools/i18n/translate-all.sh [es de it ...]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
npx tsx "$ROOT/tools/i18n/dump-en.ts" "$TMP/en.json"
LANGS="${*:-es de it nl pl pt sv}"
for l in $LANGS; do
  node "$ROOT/tools/i18n/translate.mjs" "$l" "$TMP/en.json" "$ROOT/apps/mobile/src/i18n/locales/$l.json" "$ROOT/apps/api" &
done
wait
rm -rf "$TMP"
