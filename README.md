# Deckelflug

Kronkorken schnippen in 3D, direkt im Browser. 1 gegen 1, 2 gegen 1, 2 gegen 2, solo gegen den Computer oder online mit Freunden.

Spielen: https://alex9738.github.io/deckelflug/

**Online:** „Online mit Freunden spielen“, Lobby erstellen, Link verschicken. Raum und Schlüssel stehen nur im Link. Die Nachrichten laufen verschlüsselt über öffentliche MQTT-Testserver (EMQX, HiveMQ, Mosquitto), die keine Verfügbarkeit garantieren.

**Aufbau:** `game.js` Regeln, Physik, Ablauf. `bar.js` Raum und Licht. `person.js` Figuren. `net.js` Verbindung. Kein Build nötig, ein einfacher Webserver genügt.

**Fremde Teile:** three.js r128 (MIT), MQTT.js (MIT), Lilita One und Manrope (SIL OFL 1.1), Figuren aus MakeHuman-Daten (CC0).
