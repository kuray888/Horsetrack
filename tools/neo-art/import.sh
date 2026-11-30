#!/usr/bin/env bash
# Importe les illustrations « néo » du cheval vivant dans l'app.
#   tools/neo-art/import.sh [dossier source]   (par défaut ~/Downloads/Horsetrack_neo)
# Cherche, dans le dossier et ses sous-dossiers, les fichiers nommés comme
# dans le prompt du 30/11 : {humeur}_{robe}.png (humeurs : rayonnant, content,
# calme, attend) et tete_{robe}.png. Les prépare (prepare.swift), puis
# régénère src/horses/neoArtIndex.ts, que l'app lit (cf. horses/livingArt.ts).
# Sans risque : relançable, n'efface rien d'autre que ce qu'il réécrit.
set -euo pipefail
SRC="${1:-$HOME/Downloads/Horsetrack_neo}"
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$HERE/../../apps/mobile"
OUT="$APP/assets/living/neo"
MOODS="rayonnant content calme attend"
COATS="bai bai_brun alezan alezan_crins_laves noir gris gris_pommele isabelle palomino pie appaloosa rouan"
mkdir -p "$OUT/fonds"

files=()
for c in $COATS; do
  for m in $MOODS tete; do
    f=$(find "$SRC" -type f -iname "${m}_${c}.png" 2>/dev/null | head -1 || true)
    [ -n "$f" ] && files+=("$f")
  done
done
if [ ${#files[@]} -gt 0 ]; then
  echo "Préparation de ${#files[@]} image(s)…"
  swift "$HERE/prepare.swift" "$OUT" "$OUT/fonds" "${files[@]}"
else
  echo "Aucune image {humeur}_{robe}.png trouvée dans $SRC : seul l'index est régénéré."
fi

# Index : chaque image présente dans assets/living/neo, avec son fond et ses proportions.
INDEX="$APP/src/horses/neoArtIndex.ts"
{
  echo "// Généré par tools/neo-art/import.sh — ne pas modifier à la main."
  echo "// Illustrations « néo » présentes : clé = {pose|humeur|tete}_{robe}."
  echo "export const NEO_FILES: Record<string, { art: number; backdrop: number; ratio: number }> = {"
  for f in $(ls "$OUT"/*.jpg | sort); do
    n=$(basename "$f" .jpg)
    [ -f "$OUT/fonds/$n.jpg" ] || continue
    w=$(sips -g pixelWidth "$f" | awk '/pixelWidth/ {print $2}')
    h=$(sips -g pixelHeight "$f" | awk '/pixelHeight/ {print $2}')
    echo "  $n: { art: require(\"../../assets/living/neo/$n.jpg\"), backdrop: require(\"../../assets/living/neo/fonds/$n.jpg\"), ratio: $w / $h },"
  done
  echo "};"
} > "$INDEX"
echo "Index : $(grep -c 'art: require' "$INDEX") image(s) → $INDEX"
