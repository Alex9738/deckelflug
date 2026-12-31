/* Computergegner mit Namen und Stärke: nur Daten und Rechnen, kein Bild, kein Ton, kein eigener Zufall.
   Läuft im Browser als DFBots und in Node über require. Beide Spielarten (klassisch und große Runden) nutzen dieselben Leute.

   EINTRAG IN DER SPIELERLISTE (geht übers Netz, reines JSON)
     { id: "#3", name: "Oma Gerda", bot: "gerda", st: 4 }
       bot  fester Schlüssel aus LISTE. Wie bisher gilt: p.bot ist wahr = Computer. Das alte bot: true geht weiter, dann zählt der Name.
       st   Stufe 1 bis 4. Fehlt sie, gilt die Vorgabe des Bots. Alles andere (Beiname, Figur, Spielweise) steht nur hier.
     Ein Mensch hat kein bot. von(p) macht aus beidem einen fertigen Spieler, für einen Menschen den Ersatz mit Stufe Mittel.

   FUNKTIONEN  (zufall = Funktion wie Math.random)
     von(p)                      -> { key, name, bei, figur, stufe, wort, stil, winkel, kraft, wirr, prueft, gewicht, thekeKl }
     eintrag(key, stufe, id)     -> Eintrag wie oben; stufe weglassen = Vorgabe
     fuelle(anzahl, { stufe, vergeben, zufall, ab })  -> Liste von Einträgen für freie Plätze
         stufe     1 bis 4 für alle, weglassen oder "gemischt" = jeder mit seiner Vorgabe, quer durch alle Stufen
         vergeben  Namen, die schon am Tisch sitzen (Menschen und Bots, Groß und Klein egal), oder gleich die Spieler
         ab        erste Nummer für id, sonst 0: "#0", "#1" … Nummern, die in vergeben schon stehen, werden übersprungen
     frei(vergeben)              -> Bots, die noch keiner hat, für eine Auswahl von Hand
     ersatz(name)                -> fertiger Spieler Stufe Mittel für einen ausgefallenen Menschen
     fehler(bot, w, p, zufall)   -> [Winkel, Kraft] mit dem Fehler dieses Bots. w im Bogenmaß, p von 0 bis 1
     waehle(bot, liste, zufall)  -> bester Eintrag der Liste nach Nutzen { n }, je nach Stufe mit Irrtum
     aufTheke(bot, zufall)       -> nur klassisch: darf er diesen Wurf mit Absicht auf die Theke? Einmal je Wurf fragen. Bei false
                                    Zielpunkte in der Theke weglassen und die Theke in der Schätzung nur wie Feld 3 zählen.
                                    Zufallstreffer bleiben. Steuern über thekeKl in STUFEN. Die großen Runden brauchen das nicht
     normal(zufall)              -> normalverteilte Zahl, höchstens ±GRENZE

   SO SPIELT EIN BOT (für beide Spielarten gleich)
     1. Ziele sammeln und je Ziel den Nutzen n in Punkten schätzen. gewicht sagt, was dieser Bot gern macht:
        feld, theke = Punkte in Feldern und Theke, raus = fremde Punkte, die er wegschießt, krone = Punkte beim Führenden, flach = Anteil flacher Würfe
     2. Die besten `prueft` Ziele mit der echten Flugrechnung nachrechnen (mehr Stufe = mehr Ziele).
     3. waehle(), dann fehler(). Danach nicht mehr nachbessern: So verfehlt auch Oma Gerda manchmal.
     Nie hineingeben, was andere gerade zielen oder verdeckt halten. */
(() => {
  // winkel = Zielfehler im Bogenmaß (0,01 = 1 cm daneben auf 1 m), kraft = Fehler der Weite als Anteil,
  // wirr = Irrtum beim Vergleichen in Punkten, prueft = so viele Würfe rechnet er im Kopf durch. Fehler sind Standardabweichungen.
  // thekeKl = nur im klassischen Spiel: so oft geht er höchstens mit Absicht auf die Theke. Sie füllt dort Flaschen auf und zieht Partien in die Länge
  const STUFEN = [
      null,
      { wort: "Mittel", winkel: 0.055, kraft: 0.1, wirr: 0.6, prueft: 4, thekeKl: 0.05 },
      { wort: "Gut", winkel: 0.04, kraft: 0.07, wirr: 0.35, prueft: 5, thekeKl: 0.05 },
      { wort: "Sehr gut", winkel: 0.025, kraft: 0.045, wirr: 0.18, prueft: 6, thekeKl: 0.05 },
      { wort: "Extrem gut", winkel: 0.011, kraft: 0.02, wirr: 0.05, prueft: 8, thekeKl: 0.05 },
    ],
    ZEICHEN = "🤖", // steht am Namen jedes Computers
    GRENZE = 2.6, // weiter daneben als so viele Standardabweichungen geht es nie
    STILE = {
      ruhig: { wort: "spielt ausgewogen", feld: 1, theke: 1, raus: 0.3, krone: 1, flach: 0.25 },
      vorsichtig: { wort: "nimmt lieber die sicheren Felder", feld: 1.1, theke: 0.9, raus: 0.15, krone: 0.95, flach: 0.15 },
      raus: { wort: "schießt gern andere Korken weg", feld: 1, theke: 1, raus: 0.75, krone: 1, flach: 0.6 },
      theke: { wort: "zielt am liebsten auf die Theke", feld: 0.95, theke: 1.2, raus: 0.2, krone: 1, flach: 0.25 },
      krone: { wort: "hat es auf den Führenden abgesehen", feld: 1, theke: 1, raus: 0.4, krone: 1.15, flach: 0.35 },
    },
    // figur = [Gast oder Grundfigur 0/1, Haarfarbe], wie WER in leute.js. fein = Fehler mal so viel
    LISTE = [
      { key: "uli", name: "Uli", bei: "der Gemütliche", figur: [1], st: 1, stil: "vorsichtig" },
      { key: "moni", name: "Moni", bei: "die Fröhliche", figur: ["moni"], st: 1, stil: "ruhig" },
      { key: "pit", name: "Pit", bei: "der Draufgänger", figur: ["pit"], st: 1, stil: "raus" },
      { key: "kalle", name: "Kalle", bei: "der Optimist", figur: ["kalle"], st: 1, stil: "theke" },
      { key: "neuer", name: "Der Neue", bei: "zum ersten Mal hier", figur: [0], st: 1, stil: "ruhig" },
      { key: "rosi", name: "Rosi", bei: "die Schlaue", figur: ["rosi"], st: 2, stil: "krone" },
      { key: "jupp", name: "Jupp", bei: "der Stammgast", figur: [0], st: 2, stil: "ruhig" },
      { key: "elke", name: "Elke", bei: "die Kühle", figur: ["elke"], st: 2, stil: "vorsichtig" },
      { key: "inge", name: "Tante Inge", bei: "die Strenge", figur: ["inge"], st: 2, stil: "raus" },
      { key: "manni", name: "Manni", bei: "der Laute", figur: ["pit", "#5a3a22"], st: 2, stil: "theke" },
      { key: "post", name: "Der Postbote", bei: "stellt zu", figur: [1], st: 2, stil: "ruhig" },
      { key: "schorsch", name: "Schorsch", bei: "das Schlitzohr", figur: ["schorsch"], st: 3, stil: "raus" },
      { key: "wirt", name: "Der Wirt", bei: "der Hausherr", figur: [1], st: 3, stil: "theke" },
      { key: "hilde", name: "Hilde", bei: "die Geduldige", figur: ["gerda", "#8d6a48"], st: 3, stil: "vorsichtig" },
      { key: "heinz", name: "Heinz", bei: "der Rechner", figur: ["schorsch", "#6b4a30"], st: 3, stil: "krone" },
      { key: "gerda", name: "Oma Gerda", bei: "die Legende", figur: ["gerda"], st: 4, stil: "theke", fein: 0.85 },
      { key: "traudl", name: "Traudl", bei: "die Meisterin", figur: ["inge", "#8f4a26"], st: 4, stil: "vorsichtig" },
      { key: "kapitaen", name: "Der Kapitän", bei: "der Seebär", figur: ["kalle", "#a9a39b"], st: 4, stil: "raus" },
      { key: "lotte", name: "Lotte", bei: "das Adlerauge", figur: ["elke", "#241a14"], st: 4, stil: "krone" },
      { key: "wilma", name: "Wilma", bei: "die Ruhige", figur: ["rosi", "#4a3322"], st: 4, stil: "ruhig" },
    ];
  const NACH = Object.fromEntries(LISTE.map((b) => [b.key, b])),
    klein = (x) => String((x && x.name) ?? x ?? "").trim().toLowerCase(), // prettier-ignore
    NAME = Object.fromEntries(LISTE.map((b) => [klein(b), b])),
    stufe = (x, sonst) => (STUFEN[x] ? +x : sonst);
  const fertig = (b, st) => {
    const { wort, winkel, kraft, wirr, prueft, thekeKl } = STUFEN[st],
      f = b.fein || 1;
    return { key: b.key, name: b.name, bei: b.bei, figur: b.figur, stufe: st, wort, stil: b.stil, winkel: winkel * f, kraft: kraft * f, wirr: wirr * f, prueft, gewicht: STILE[b.stil], thekeKl: thekeKl * (b.stil == "theke" ? 1.5 : b.stil == "vorsichtig" ? 0.6 : 1) };
  };
  const ersatz = (name) => fertig({ key: null, name, bei: "", figur: null, stil: "ruhig" }, 1);
  function von(p) {
    const b = p && p.bot && (Object.hasOwn(NACH, p.bot) ? NACH[p.bot] : Object.hasOwn(NAME, klein(p)) ? NAME[klein(p)] : null);
    if (b) return fertig(b, stufe(p.st, b.st));
    const e = ersatz((p && p.name) || "");
    return p && p.bot && stufe(p.st) ? fertig({ ...e, stil: "ruhig" }, +p.st) : e; // unbekannter Bot aus einer neueren Fassung
  }
  const eintrag = (key, st, id = "#0") => ({ id, name: NACH[key].name, bot: key, st: stufe(st, NACH[key].st) });
  const frei = (vergeben = []) => {
    const weg = new Set(vergeben.map(klein));
    return LISTE.filter((b) => !weg.has(klein(b)));
  };
  function fuelle(anzahl, { stufe: st, vergeben = [], zufall, ab = 0 }) {
    const ids = new Set(vergeben.map((p) => p && p.id)),
      misch = (l) => l.map((b) => [zufall(), b]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), // prettier-ignore
      l = misch(frei(vergeben)),
      fest = stufe(st);
    let wer = l;
    if (fest) wer = [...l.filter((b) => b.st == fest), ...l.filter((b) => b.st != fest)]; // zuerst, wer von Haus aus so spielt
    else {
      // gemischt: reihum aus jeder Stufe, damit auch an kleinen Tischen nicht alle gleich stark sind
      const t = misch([1, 2, 3, 4]).map((s) => l.filter((b) => b.st == s));
      wer = [];
      while (t.some((x) => x.length)) for (const x of t) if (x.length) wer.push(x.shift());
    }
    const r = [],
      da = new Set(vergeben.map((p) => p && p.bot && (von(p).figur || [])[0])); // möglichst kein Gesicht doppelt
    for (let i = 0, nr = ab, rest = [...wer]; i < anzahl; i++, nr++) {
      while (ids.has("#" + nr)) nr++;
      if (!rest.length) rest = [...(wer.length ? wer : LISTE)];
      const b = rest.splice(Math.max(0, rest.findIndex((x) => !da.has(x.figur[0]))), 1)[0],
        e = eintrag(b.key, fest, "#" + nr);
      da.add(b.figur[0]);
      if (i >= wer.length) e.name += " " + (Math.floor(i / (wer.length || LISTE.length)) + 1); // mehr Plätze als Leute
      r.push(e);
    }
    return r;
  }
  function normal(zufall) {
    const x = Math.sqrt(-2 * Math.log(1 - zufall())) * Math.cos(2 * Math.PI * zufall());
    return Math.max(-GRENZE, Math.min(GRENZE, x));
  }
  const fehler = (b, w, p, zufall) => [w + b.winkel * normal(zufall), Math.max(0, Math.min(1, p * (1 + b.kraft * normal(zufall))))];
  const aufTheke = (b, zufall) => zufall() < b.thekeKl;
  function waehle(b, liste, zufall) {
    let best = null,
      m = -Infinity;
    for (const x of liste) {
      const n = x.n + b.wirr * normal(zufall);
      if (n > m) (m = n), (best = x);
    }
    return best;
  }
  const DFBots = { LISTE, STUFEN, STILE, GRENZE, ZEICHEN, von, eintrag, fuelle, frei, ersatz, fehler, aufTheke, waehle, normal };
  if (typeof window != "undefined") window.DFBots = DFBots;
  if (typeof module != "undefined" && module.exports) module.exports = DFBots;
})();
