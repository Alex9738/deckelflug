# Deckelflug

Kronkorken schnippen in der Kneipe, in 3D und direkt im Browser. Einer erstellt die Lobby und verschickt den Link, alle spielen am eigenen Handy. Bis zu 16 Leute.

Spielen: https://alex9738.github.io/deckelflug/

## Spielarten

| Spielart | Spieler | Worum es geht |
| --- | --- | --- |
| **Klassisch** | bis 4 | 1 gegen 1 bis 2 gegen 2. Geht auch solo gegen den Computer oder zu mehreren an einem Handy. |
| **Große Runde** | bis 16 | Der Tisch wächst mit der Spielerzahl, alle zielen gleichzeitig, dann fliegen alle Korken auf einmal. |

Fehlende Mitspieler übernimmt der Computer. Fällt jemand aus, geht es weiter, und wer den Link wieder öffnet, ist wieder dabei. Nach dem Spiel kommen alle zurück in dieselbe Lobby.

Sind mehr Leute da, als eine Spielart Plätze hat, schauen die Übrigen zu. Nach jeder Partie wird durchgewechselt: Wer am seltensten dran war, spielt als Nächstes.

## Große Runde

Der Gastgeber stellt in der Lobby die Spielerzahl ein (2 bis 16). Danach richten sich Tischgröße, Plätze, Farben, Figuren und Kamera. Kommen mehr Leute, wächst die Zahl von selbst, freie Plätze spielt der Computer.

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

- `game.js`: Lobby, Menüs, Ton, Kamera und die Regeln des klassischen Spiels
- `spiele.js`: Anmeldung der Spielarten und Leitung einer Runde. Oben in der Datei steht, wie sich eine Spielart anmeldet.
- `spiele/`: je Spielart eine Datei
- `spiele/plaetze.js`: Rundensystem. Macht aus einer Spielerzahl Farben, Plätze, Tischgröße und Reihenfolge.
- `bar.js`: Licht, Spiegelungen und Laden der Kneipe, `person.js`: Menschen, `leute.js`: Gäste rund um den Tisch, `flug.js`: räumlicher Flug der Korken, `net.js`: Verbindung
- `qr.js`: QR-Code des Einladungslinks für die Lobby, `zuruf.js`: kurze Sprüche an alle während des Spiels
- `raum/`: die Kneipe. Gebaut und beleuchtet in Blender mit den Skripten in `tools/blender/`, das Licht steckt fertig in den Bildern.

**Neue Spielart:** Datei in `spiele/` anlegen, sich darin mit `DFGames.add({…})` anmelden und die Datei in `index.html` an zwei Stellen eintragen (Skriptliste und Nachladeliste darunter).

**Vor jedem Veröffentlichen:** `sh tools/version.sh` aufrufen. Sonst mischen Handys die neue Seite mit alten Skripten aus dem Zwischenspeicher.

## Kneipe neu backen

Nur nötig, wenn sich am Raum etwas ändert. Blender muss installiert sein. Der Raum entsteht mit `tools/blender/kneipe.py`, danach bringt `python3 tools/blender/packe.py kneipe` die fertigen Bilder ins Spiel.

## Menschen

`p0.json` und `p1.json` sind die beiden ersten Figuren. Acht weitere Gäste (`leute/*.bin`, je unter 1 MB) kommen im Hintergrund dazu: in der Lobby alle, sonst nur die zwei, die als Nächste am Tisch sitzen. Fehlt einer noch, vertreten ihn die ersten beiden. Gebaut werden sie mit `tools/menschen/bau.py`; wer wie aussieht, steht dort oben in `LEUTE`, wer am Tisch wen darstellt, in `leute.js` unter `WER`.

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
- `smoke.py`, `fuzz.py`, `online.py`, `node.js`: das klassische Spiel

## Fremde Teile

three.js r128 (MIT), MQTT.js (MIT), Lilita One und Manrope (SIL OFL 1.1), Menschen aus MakeHuman-Daten (CC0): Grundfigur, Körperformen und Gewichte aus dem Datenordner von MPFB 2.0.18, Haut, Haare, Augen und Kleidung aus den MakeHuman System Assets. Der Programmcode von MPFB (GPL) wird nicht benutzt und nicht mitgeliefert. Alles andere, auch Raum, Dinge und Klänge, ist selbst gebaut.
