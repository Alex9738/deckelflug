#!/bin/sh
# Alle Tests: sh tools/alles.sh   (Einrichtung siehe tools/play.py)
cd "$(dirname "$0")/.." || exit 1
[ -x tools/.venv/bin/python ] && PY=tools/.venv/bin/python || PY=python3
O=${DF_OUT:-tools/out}; mkdir -p "$O"; bad=0; ids=""
run() { n=$1; shift; ("$@" >"$O/$n.txt" 2>&1; echo $? >"$O/$n.code") & }
run regeln node tools/regeln_test.js
run feld node tools/feld_test.js
run tisch node tools/rundtisch_test.js
run raus node tools/letzter_test.js
run bots node tools/bots_test.js
run knoten node tools/node.js "SIM.series('mit','ki',1,8,2)"
run rauch $PY tools/smoke.py
run start $PY tools/start.py
run zufall $PY tools/fuzz.py 1200
wait # in Schüben, sonst wird der Rechner zu voll
run online2 $PY tools/online.py 2 1
run online4 $PY tools/online.py 4 2
wait
run rundgang $PY tools/runde.py
run runde3 $PY tools/partie.py runde 3 150 60
wait
run runde8 $PY tools/partie.py runde 8 45 20
run handy $PY tools/handy.py
run viele $PY tools/viele.py
run botlobby $PY tools/bots_lobby.py
run leer $PY tools/leer.py
run zuruf $PY tools/zuruf.py
wait
run letzter4 $PY tools/partie.py letzter 4
run letzter8 $PY tools/partie.py letzter 8 45 20
wait
run letzter16 $PY tools/partie.py letzter 16
run runde16 $PY tools/partie.py runde 16
wait
run laden $PY tools/laden.py
wait
for f in "$O"/*.code; do n=$(basename "$f" .code); c=$(cat "$f"); rm "$f"; echo "$n: $([ "$c" = 0 ] && echo gut || { echo FEHLER; })"; [ "$c" = 0 ] || { bad=1; tail -12 "$O/$n.txt" | cut -c1-400; }; done
exit $bad
