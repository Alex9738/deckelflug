#!/bin/sh
# Versionsnummer aller Skripte in index.html um eins erhöhen. Vor jedem Veröffentlichen einmal aufrufen.
cd "$(dirname "$0")/.." || exit 1
v=$(sed -n 's/.*game\.js?v=\([0-9]*\).*/\1/p' index.html | head -1)
sed -i.alt "s/?v=$v\"/?v=$((v + 1))\"/g" index.html && rm index.html.alt
echo "v=$((v + 1))"
