/* Partielänge nach den Regeln in regeln.js: node tools/regeln_sim.js [Partien]
   ACHTUNG, ANNAHMEN: Es fliegt kein Korken. Jeder Schuss würfelt nur, wo er liegen bleibt. Die Quoten in ANNAHME sind geschätzt,
   nicht gemessen, weil es die neue Matte beim Schreiben noch nicht gab. Zum Vergleich: Im alten Spiel lagen in tools/sim.js je
   Korken bei der Wertung 41 % (Anfänger) bis 54 % (sehr gut) in einem Ring. Sobald das neue Feld läuft, echte Quoten eintragen. */
"use strict";
const D = require("../regeln.js"),
  N = +process.argv[2] || 4000,
  SEK = 9, // je Schuss
  WERTUNG = 6; // je Runde für Wertung und Trinken, ebenfalls geschätzt
// Anteil der Schüsse, die in Feld 1, 2, 3 und in der Theke liegen bleiben; raus = Schuss räumt einen zählenden Korken ab
const ANNAHME = {
  Anfänger: { f: [0.18, 0.09, 0.04], theke: 0.01, raus: 0.04 },
  Mittel: { f: [0.22, 0.16, 0.09], theke: 0.02, raus: 0.08 },
  Gut: { f: [0.2, 0.23, 0.17], theke: 0.04, raus: 0.12 },
  "Sehr gut": { f: [0.14, 0.26, 0.28], theke: 0.07, raus: 0.18 },
};
let saat = 1;
const z = () => (saat = (saat * 48271) % 2147483647) / 2147483647;
// Ersatzfeld auf einer Linie: Ecken bei |z| = 140, Feld v bei |z| = 20 v
const start = (s, i) => ({ x: i ? 42 : -42, z: s ? -140 : 140 }),
  ecke = (x, y) => (Math.abs(y) == 140 ? { seite: y > 0 ? 0 : 1, i: x > 0 ? 1 : 0 } : null),
  wert = (x, y, r, s) => (Math.abs(y) <= 80 && y > 0 == (s == 0) ? Math.abs(y) / 20 : 0);

function partie(P, schluck, theke, schwelle = [undefined, undefined]) {
  let G = D.neu({ zufall: z, schluck }),
    schuss = 0,
    voll = 0,
    zusatz = 0;
  while (G.sieger == null) {
    const korken = D.aufstellung(G, start);
    for (let n; (n = D.naechster(G, korken, ecke)); ) {
      const nr = n.korken[0],
        c = korken[nr],
        p = P[n.team],
        s = n.team ? 1 : -1; // Richtung Gegner
      G = D.schnippe(G, nr, korken, ecke);
      schuss++;
      // Korken auf der eigenen Seite nützen dem Gegner, die räumt man weg
      const weg = korken.filter((b) => b.st == "go" && Math.abs(b.z) <= 80 && b.z * s < 0);
      if (weg.length && z() < p.raus) weg[Math.floor(z() * weg.length)].st = "fall";
      let u = z(),
        v = 0;
      [...p.f, theke ? p.theke : 0].forEach((q, i) => {
        if (!v && u < q) v = i + 1;
        u -= q;
      });
      if (v) (c.x = 0), (c.z = s * 20 * v);
      else c.st = "fall";
    }
    let w = D.werte(G, korken, wert);
    if (!G.zusatz && (w.theke[0] || w.theke[1])) voll++;
    // beide entscheiden mit derselben Kenntnis, gespielt wird danach
    const will = [0, 1].map((t) => D.kiJoker(G, w, t, schwelle[t]));
    for (const t of [0, 1]) if (will[t]) ({ G, wertung: w } = D.joker(G, w, t));
    const e = D.trinke(G, w);
    zusatz += e.zusatz;
    if (e.sieger != null) return { sieger: e.sieger, runden: G.runde + 1, schuss, voll, zusatz };
    G = e.G;
    if (G.runde > 5000) throw new Error("endlos");
  }
}
const min = (o) => (o.schuss * SEK) / 60,
  mitWertung = (o) => (o.schuss * SEK + o.runden * WERTUNG) / 60,
  mittel = (a) => a.reduce((x, y) => x + y, 0) / a.length;

if (require.main === module) {
  console.log(`${N} Partien je Zeile, ${SEK} s je Schuss. Trefferquoten sind ANNAHMEN, keine Messung.\n`);
  console.log("Spieler    Schlücke  Theke   Runden   Minuten  (10 % bis 90 %)   mit Wertung   Theke je Partie   Zusatzrunde");
  for (const [name, p] of Object.entries(ANNAHME))
    for (const schluck of [5, 7, 9])
      for (const theke of [false, true]) {
        const a = Array.from({ length: N }, () => partie([p, p], schluck, theke)),
          m = a.map(min).sort((x, y) => x - y),
          f = (x, n) => x.toFixed(1).padStart(n);
        console.log(
          name.padEnd(12) + String(schluck).padStart(5) + (theke ? "     mit " : "    ohne ") + f(mittel(a.map((o) => o.runden)), 8) + f(mittel(m), 10) +
            `  (${f(m[Math.floor(N * 0.1)], 4)} bis ${f(m[Math.floor(N * 0.9)], 4)})` + f(mittel(a.map(mitWertung)), 14) + mittel(a.map((o) => o.voll)).toFixed(2).padStart(18) +
            f(100 * mittel(a.map((o) => (o.zusatz ? 1 : 0))), 12) + " %",
        );
      }
  console.log("\nJoker des Computers: Siege der Schwelle gegen den Computer, der nur in Not streicht (Mittel, 7 Schlücke, mit Theke)");
  for (const s of [1, 2, 3, 4, 5, 6]) {
    let g = 0;
    const n = N * 5;
    // Seiten tauschen, damit niemand einen Vorteil hat
    for (let i = 0; i < n; i++) g += partie([ANNAHME.Mittel, ANNAHME.Mittel], 7, true, i % 2 ? [s, 99] : [99, s]).sieger == (i % 2 ? 0 : 1);
    console.log(`  ab ${s} Schlücken: ${((100 * g) / n).toFixed(1)} %  (± ${(98 / Math.sqrt(n)).toFixed(1)})`);
  }
}
