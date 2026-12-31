# Deckelflug

Kronkorken schnippen in der Kneipe, in 3D und direkt im Browser. Einer erstellt die Lobby und verschickt den Link, alle spielen am eigenen Handy. Bis zu 16 Leute.

Spielen: https://alex9738.github.io/deckelflug/

## Spielarten

| Spielart | Spieler | Worum es geht |
| --- | --- | --- |
| **Klassisch** | bis 4 | 1 gegen 1 bis 2 gegen 2. Geht auch solo gegen den Computer oder zu mehreren an einem Handy. |
| **Große Runde** | bis 16 | Der Tisch wächst mit der Spielerzahl, alle zielen gleichzeitig, dann fliegen alle Korken auf einmal. |
| **Letzter am Tisch** | 4 bis 16 | Große Runde mit Rausfliegen: Wer am wenigsten trifft, steht auf, der Tisch wird kleiner. Ausgeschiedene stellen Hindernisse auf. |

Fehlende Mitspieler übernimmt der Computer. Fällt jemand aus, geht es weiter, und wer den Link wieder öffnet, ist wieder dabei. Nach dem Spiel kommen alle zurück in dieselbe Lobby.

Sind mehr Leute da, als eine Spielart Plätze hat, schauen die Übrigen zu. Nach jeder Partie wird durchgewechselt: Wer am seltensten dran war, spielt als Nächstes.

## Klassisch

Jedes Team hat zwei Flaschen mit je 7 Schlücken. Wer zuerst beide leer hat, gewinnt.

1. Zwei verdeckte Karten entscheiden, wer anfängt. Jedes Team behält seine Karte: das Freibier.
2. Reihum schnippt jeder Korken einmal. Danach wird gezählt, vorher nicht.
3. Korken in den gelben Feldern gegenüber bringen 1, 2 oder 3 Schlücke, die das Team selbst trinkt. Es zählt nur, wo ein Korken liegt, nicht wem er gehört.
4. Liegt ein Korken auf der Theke zwischen den Flaschen, trinkt das Team dort aus und stellt zwei volle hin.
5. Einmal im Spiel streicht das Freibier dem anderen Team die Schlücke einer Runde.
6. Die Schlücke verteilt jedes Team frei auf seine zwei Flaschen. Wer mehr hat, trinkt zuerst.
7. Wer sein echtes Bier schon vorher leer hat, drückt „🍺 Leer“. Sind alle Menschen im Team leer, gewinnt es sofort.

Alle Regeln stehen im Spiel unter „Regeln“. Hindernisse und Überraschungen der Bar gibt es nur, wenn in den Einstellungen „Extras“ an ist.

Dauer und Treffer, gemessen mit echter Physik (`tools/sim.js`, je 30 bis 300 Partien). Wie genau Menschen zielen, ist geschätzt, ebenso 7 Sekunden Zielen je Schuss.

| Wer gegen wen | Runden | Minuten (10 % bis 90 %) | Feld 1 / 2 / 3 | Theke |
| --- | --- | --- | --- | --- |
| zwei Anfänger | 9,3 | 8,5 (6,5 bis 11,0) | 27 / 17 / 10 % | 1,4 % |
| zwei mittlere Spieler | 7,3 | 6,8 (4,8 bis 8,4) | 14 / 31 / 24 % | 1,6 % |
| zwei gute Spieler | 7,2 | 6,7 (4,6 bis 10,2) | 1 / 19 / 50 % | 4,4 % |
| Computer Mittel | 7,3 | 7,1 (4,8 bis 10,8) | 9 / 23 / 29 % | 4,0 % |
| Computer Gut | 6,1 | 5,9 (3,9 bis 7,8) | 2 / 25 / 45 % | 4,7 % |
| Computer Sehr gut | 5,3 | 5,1 (3,9 bis 6,8) | 0 / 15 / 68 % | 4,0 % |
| Computer Extrem gut | 5,6 | 5,3 (3,8 bis 7,8) | 0 / 1 / 85 % | 7,7 % |

Ein mittlerer Spieler gewinnt gegen Mittel 60 %, gegen Gut 30 %, gegen Sehr gut 8 % und gegen Extrem gut 3 % der Partien (je 60 Partien, also nur grob).

Die 20 Computer mit Namen, Stärke und Spielweise stehen in `bots.js`. Solo sitzen dir zwei davon gegenüber, in der Lobby holt sie der Gastgeber dazu. Kommt vor dem Start ein Mensch in eine volle Lobby, macht ein Computer Platz.

## Große Runde

Der Gastgeber stellt in der Lobby die Spielerzahl ein (2 bis 16). Danach richten sich Tischgröße, Plätze, Farben, Figuren und Kamera. Kommen mehr Leute, wächst die Zahl von selbst, freie Plätze spielt der Computer.

Jeder Platz hat dieselben Felder wie die klassische Matte: 1, 2, 3 und zwischen seinen zwei Flaschen die Theke mit 4 Punkten.

Alle schnippen gleichzeitig, jeder gegen jeden. So wartet niemand, eine Partie dauert mit 16 Leuten kaum länger als mit 2, und Verzögerung im Netz stört nicht.

Gemessen mit getrennten Browsern auf einem Rechner (`tools/messen.py`):

| Spieler | jeder empfängt | je Partie | Server verteilt | Bilder/s |
| --- | --- | --- | --- | --- |
| 4 | 2,3 kB/s | 0,14 MB | 9 kB/s | 60 |
| 8 | 3,4 kB/s | 0,23 MB | 27 kB/s | 60 |
| 12 | 5,0 kB/s | 0,35 MB | 60 kB/s | 60 |
| 16 | 6,0 kB/s | 0,47 MB | 96 kB/s | 60 |
| 24 | 9,1 kB/s | 0,77 MB | 219 kB/s | 60 |

8 und 16 liefen auch über den öffentlichen Server ohne Aussetzer. Die Bildrate stammt von einem Mac, nicht von einem Handy. Die Regeln haben keine Obergrenze, die Lobby hört bei 16 auf: Darüber werden Korken und Namen auf dem Handy zu klein, und der Verkehr auf dem kostenlosen Server wächst schneller als die Spielerzahl. Die Grenze steht in `spiele/plaetze.js` (`MAX`).

## Aufbau

Kein Build nötig, ein einfacher Webserver genügt: `python3 -m http.server 8123`, dann http://localhost:8123 öffnen. Zum Ausprobieren zu zweit zwei Fenster nebeneinander legen, ein verdeckter Tab gilt als abwesend.

- `game.js`: Lobby, Menüs, Ton, Kamera und Ablauf des klassischen Spiels
- `feld.js`: die Matte. Zeichnung und Wertung kommen aus denselben Maßen (`MASS`).
- `regeln.js`: die Regeln des klassischen Spiels als reine Logik, dazu Freibier und Verteilung des Computers
- `spiele.js`: Anmeldung der Spielarten und Leitung einer Runde. Oben in der Datei steht, wie sich eine Spielart anmeldet.
- `spiele/rundtisch.js`: der runde Tisch für viele (Szene, Flug, Kamera, Ablauf). `spiele/runde.js` und `spiele/letzter.js` bringen nur noch ihre Regeln mit.
- `spiele/plaetze.js`: Rundensystem. Macht aus einer Spielerzahl Farben, Plätze, Tischgröße und Reihenfolge.
- `bar.js`: Licht, Spiegelungen und Laden der Kneipe, `person.js`: Menschen, `leute.js`: Gäste rund um den Tisch, `flug.js`: räumlicher Flug der Korken, `net.js`: Verbindung
- `qr.js`: QR-Code des Einladungslinks für die Lobby, `zuruf.js`: kurze Sprüche an alle während des Spiels
- `raum/`: die Kneipe. Gebaut und beleuchtet in Blender mit den Skripten in `tools/blender/`, das Licht steckt fertig in den Bildern.

**Neue Spielart:** Datei in `spiele/` anlegen, sich darin mit `DFGames.add({…})` anmelden und die Datei in `index.html` an zwei Stellen eintragen (Skriptliste und Nachladeliste darunter).

**Vor jedem Veröffentlichen:** `sh tools/version.sh` aufrufen. Sonst mischen Handys die neue Seite mit alten Skripten aus dem Zwischenspeicher.

## Kneipe neu backen

Nur nötig, wenn sich am Raum etwas ändert. Blender muss installiert sein. Der Raum entsteht mit `tools/blender/kneipe.py`, danach bringt `python3 tools/blender/packe.py kneipe` die fertigen Bilder ins Spiel.

## Menschen

Im klassischen Spiel sitzen immer vier Leute am Tisch, je Ecke einer mit der Flasche dieser Ecke. Spielt man zu zweit, schnippen die Figuren eines Teams abwechselnd. `p0.json` und `p1.json` sind die beiden ersten Figuren. Acht weitere Gäste (`leute/*.bin`, je unter 1 MB) kommen im Hintergrund dazu: in der Lobby alle, sonst nur die zwei, die als Nächste am Tisch sitzen. Fehlt einer noch, vertreten ihn die ersten beiden. Gebaut werden sie mit `tools/menschen/bau.py`; wer wie aussieht, steht dort oben in `LEUTE`, wer am Tisch wen darstellt, in `leute.js` unter `WER`.

```sh
python3 -I tools/menschen/bau.py <Ordner mpfb> <Ordner systemassets>   # braucht numpy und Pillow
```

Beide Quellpakete liegen nicht im Repo: [MPFB 2.0.18](https://extensions.blender.org/add-ons/mpfb/) (46 MB) und [MakeHuman System Assets](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) (281 MB).

## Online

Raum und Schlüssel stehen nur im Link. Namen und Spielzüge laufen verschlüsselt über öffentliche MQTT-Testserver (HiveMQ, EMQX, Mosquitto). Die kosten nichts, garantieren aber keine Verfügbarkeit. Fällt einer aus, wird der nächste genommen.

In der Großen Runde rechnet immer genau ein Handy, die anderen schicken Eingaben und zeigen den Stand leicht verzögert und geglättet. Fällt es aus, übernimmt das nächste.

Gemessen von einem Rechner im Festnetz (Hin- und Rückweg): HiveMQ im Mittel etwa 45 ms, EMQX etwa 370 ms, Mosquitto war nicht erreichbar.

## Tests

Einrichten steht oben in `tools/play.py`. Alles auf einmal: `sh tools/alles.sh`.

- `partie.py <spielart> [Spieler] [Verzögerung ms] [Schwankung ms]`: ganze Partie mit mehreren getrennten Browsern über einen lokalen Vermittler. Ein Mitspieler und der Gastgeber laden mittendrin neu.
- `runde.py [Breite] [Höhe]`: alle Spielarten nacheinander, prüft Aufräumen und Zeichenaufwand
- `viele.py`: mehr Leute als Plätze, Zuschauen, Durchwechseln
- `handy.py`: kleine und große Handys, Drehen, Zurückwischen, App-Wechsel, alte Einladungslinks
- `zuruf.py`: QR-Code in der Lobby, Zurufe in beiden Spielarten
- `messen.py <Spieler> [Verzögerung] [Schwankung] [netz]`: Verkehr und Bildrate der Großen Runde
- `laden.py`: Ladezeit bei langsamem Netz (LTE etwa 4 s, schwaches 4G etwa 11 s, 3G etwa 27 s) und Herunterregeln der Grafik
- `online.py [Handys] [Zufallszahl]`: klassische Partie mit mehreren Browsern, Neuladen beim Zielen, in der Wertung, beim Freibier und beim Verteilen
- `smoke.py`, `fuzz.py`: klassisches Spiel in allen Besetzungen, Zufallstest der Physik
- `node.js "SIM.series('ki','ki',1,30)"`: ganze Partien ohne Browser mit echter Physik, misst Trefferquoten und Dauer
- `regeln_test.js`, `feld_test.js`: Regeln und Matte, `rundtisch_test.js`, `letzter_test.js`: runder Tisch und Rausfliegen, `regeln_sim.js`: Partielänge schnell durchrechnen
- `feld_bild.py`: Bilder der Matte aus mehreren Blickwinkeln

## Fremde Teile

three.js r128 (MIT), MQTT.js (MIT), Lilita One und Manrope (SIL OFL 1.1), Menschen aus MakeHuman-Daten (CC0): Grundfigur, Körperformen und Gewichte aus dem Datenordner von MPFB 2.0.18, Haut, Haare, Augen und Kleidung aus den MakeHuman System Assets. Der Programmcode von MPFB (GPL) wird nicht benutzt und nicht mitgeliefert. Alles andere, auch Raum, Dinge und Klänge, ist selbst gebaut.
