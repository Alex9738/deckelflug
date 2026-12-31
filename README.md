# Deckelflug

Kleine Sammlung von Kneipenspielen in 3D, direkt im Browser. Einer erstellt die Lobby und verschickt den Link, alle spielen am eigenen Handy. Bis zu 4 Leute.

Spielen: https://alex9738.github.io/deckelflug/

## Spiele

| Spiel | Worum es geht |
| --- | --- |
| **Deckelflug** | Kronkorken schnippen, 1 gegen 1 bis 2 gegen 2. Geht auch solo gegen den Computer oder zu mehreren an einem Handy. |
| **Kneipen-Curling** | Zwei Teams schieben volle Biergläser ins Ziel. Zu fest verschüttet, Reiben auf dem Handy wischt die Bahn frei. |
| **Wackelturm** | Reihum einen Stein ziehen und oben drauflegen. Die anderen pusten, rütteln oder schicken eine Taube. |
| **Betrunkenes Minigolf** | Drei Zimmer einer WG-Party. Die Katze klaut Bälle, Leute laufen durchs Bild, das Loch ist ein Hausschuh. |
| **Kellner-Chaos** | Alle zusammen tragen ein Tablett, jeder steuert eine Ecke. |

Fehlende Mitspieler übernimmt der Computer. Fällt jemand aus, geht es weiter, und wer den Link wieder öffnet, ist wieder dabei. Nach dem Spiel kommen alle zurück in dieselbe Lobby.

## Aufbau

Kein Build nötig, ein einfacher Webserver genügt: `python3 -m http.server 8123`, dann http://localhost:8123 öffnen. Zum Ausprobieren zu zweit zwei Fenster nebeneinander legen, ein verdeckter Tab gilt als abwesend.

- `game.js`: Lobby, Menüs, Ton, Kamera und die Regeln von Deckelflug
- `spiele.js`: Anmeldung der Spiele und Leitung einer Runde. Oben in der Datei steht, wie sich ein Spiel anmeldet.
- `spiele/`: je Spiel eine Datei. `figuren.js` enthält gemeinsame Bausteine für Minigolf und Kellner-Chaos.
- `bar.js`: Raum und Licht, `person.js`: Figuren am Tisch, `net.js`: Verbindung

**Neues Spiel:** Datei in `spiele/` anlegen, sich darin mit `DFGames.add({…})` anmelden und die Datei in `index.html` an zwei Stellen eintragen (Skriptliste und Nachladeliste darunter).

## Online

Raum und Schlüssel stehen nur im Link. Namen und Spielzüge laufen verschlüsselt über öffentliche MQTT-Testserver (HiveMQ, EMQX, Mosquitto). Die kosten nichts, garantieren aber keine Verfügbarkeit. Fällt einer aus, wird der nächste genommen.

Bei den vier neuen Spielen rechnet immer genau ein Handy, die anderen schicken Eingaben und zeigen den Stand leicht verzögert und geglättet. Fällt es aus, übernimmt das nächste.

Gemessen von einem Rechner im Festnetz (Hin- und Rückweg): HiveMQ im Mittel etwa 45 ms, EMQX etwa 370 ms, Mosquitto war nicht erreichbar. Kellner-Chaos hat deshalb ein träges Tablett und bleibt in der Simulation auch mit 400 ms Verzögerung spielbar.

## Tests

Einrichten steht oben in `tools/play.py`. Alles auf einmal: `sh tools/alles.sh`.

- `partie.py <spiel> [Spieler] [Verzögerung ms] [Schwankung ms]`: ganze Partie mit mehreren getrennten Browsern über einen lokalen Vermittler. Ein Mitspieler und der Gastgeber laden mittendrin neu.
- `runde.py [Breite] [Höhe]`: alle Spiele nacheinander, prüft Aufräumen und Zeichenaufwand
- `smoke.py`, `fuzz.py`, `online.py`, `node.js`: Deckelflug

## Fremde Teile

three.js r128 (MIT), MQTT.js (MIT), Lilita One und Manrope (SIL OFL 1.1), Figuren am Tisch aus MakeHuman-Daten (CC0). Alles andere, auch Grafik und Klänge der neuen Spiele, entsteht im Code.
