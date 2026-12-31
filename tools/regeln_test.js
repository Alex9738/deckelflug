/* Prüft regeln.js ohne Browser: node tools/regeln_test.js */
"use strict";
const A = require("assert").strict,
  D = require("../regeln.js");
/* Ersatzfeld: Seite 0 bei +z. Von der Mitte aus 1, 2, 3, dann die Theke. Berühren zählt, das beste Feld gewinnt. */
const HX = 50,
  HZ = 150,
  wert = (x, z, r, seite) => {
    const d = seite ? -z : z,
      in_ = (a, b, h) => Math.abs(x) < h + r && d > a - r && d < b + r;
    if (Math.abs(x) > HX || Math.abs(z) > HZ) return 0;
    return in_(110, 120, 8) ? 4 : in_(85, 105, 12) ? 3 : in_(50, 85, 20) ? 2 : in_(5, 50, 30) ? 1 : 0;
  },
  ecke = (x, z) => (Math.abs(x) > 36 && Math.abs(x) < HX && Math.abs(z) > 132 && Math.abs(z) < HZ ? { seite: z > 0 ? 0 : 1, i: x > 0 ? 1 : 0 } : null),
  start = (s, i) => ({ x: i ? 42 : -42, z: s ? -140 : 140 });
const Z = { 1: 25, 2: 68, 3: 96, 4: 116 }, // Mitte jedes Felds
  // liegt auf Seite s im Feld v (0 = daneben auf der Matte)
  K = (k, i, s, v, x = 0) => ({ k, i, x: v ? x : 45, z: (s ? -1 : 1) * (v ? Z[v] : 60), st: "go", auf: null }),
  // Runde, in der Team 0 die Felder a und Team 1 die Felder b erreicht
  lage = (a, b) => [...a.map((v, i) => K(0, i, 1, v)), ...b.map((v, i) => K(1, i, 0, v))],
  neu = (o) => D.neu({ start: 0, schluck: 9, ...o }),
  mit = (G, f, o) => ({ ...G, flaschen: f, ...o }),
  w = (G, a, b) => D.werte(G, lage(a, b), wert);
// ganze Runde schnippen; flug sagt, was der Schuss bewirkt
function runde(G, korken = D.aufstellung(G, start), flug = (c) => ((c.x = 0), (c.z = 0))) {
  const folge = [];
  for (let n; (n = D.naechster(G, korken, ecke)); ) {
    folge.push([n.team, n.spieler, n.korken[0]]);
    G = D.schnippe(G, n.korken[0], korken, ecke);
    flug(korken[n.korken[0]], korken);
    A.ok(folge.length < 20, "Runde endet nicht");
  }
  return { G, folge, korken };
}
let gut = 0,
  schlecht = 0;
const test = (name, f) => {
  try {
    f();
    gut++;
    console.log("ok      " + name);
  } catch (e) {
    schlecht++;
    console.log("FEHLER  " + name + "\n" + e.stack);
  }
};

test("Regel 1: eine der zwei Karten bestimmt den Beginn, beide Teams haben ihren Joker", () => {
  A.deepEqual(D.ziehe(() => 0.1), { karten: [true, false], start: 0 });
  A.deepEqual(D.ziehe(() => 0.9), { karten: [false, true], start: 1 });
  const G = D.neu({ zufall: () => 0.9 });
  A.equal(G.start, 1);
  A.deepEqual(G.joker, [true, true]);
  A.throws(() => D.neu({}));
});
test("Regel 2: 2 gegen 2 geht über Kreuz, Team und Startspieler wechseln", () => {
  const G = neu({ spieler: [2, 2] }),
    f = [];
  for (let r = 0; r < 5; r++) f.push(D.reihenfolge({ ...G, runde: r }).map((z) => "" + z.team + z.spieler).join(" "));
  A.deepEqual(f, ["00 11 01 10", "10 01 11 00", "01 10 00 11", "11 00 10 01", "00 11 01 10"]);
  A.deepEqual(D.reihenfolge(neu({ spieler: [2, 2], schraeg: 0 })).map((z) => "" + z.team + z.ecke), ["00", "10", "01", "11"]);
});
test("Regel 2: schräg gegenüber stimmt auch auf dem Tisch", () => {
  for (let r = 0; r < 4; r++) {
    const [a, b] = D.reihenfolge({ ...neu(), runde: r }).map((z) => start(z.team, z.ecke));
    A.equal(a.x, -b.x);
    A.equal(a.z, -b.z);
  }
});
test("Regel 2: 1 gegen 1 wechselt nach jedem Schuss", () => {
  const { folge } = runde(neu());
  A.deepEqual(folge.map((f) => f[0]), [0, 1, 0, 1]);
  A.ok(folge.every((f) => f[1] == 0));
});
test("Regel 2: 2 gegen 1, der Einzelne spielt beide Ecken", () => {
  const { folge } = runde(neu({ spieler: [2, 1] }));
  A.deepEqual(folge.map((f) => [f[0], f[1]]), [[0, 0], [1, 0], [0, 1], [1, 0]]);
  A.equal(new Set(folge.map((f) => f[2])).size, 4);
});
test("Regel 2: 3 gegen 2, jeder kommt dran", () => {
  const da = new Set();
  for (let r = 0; r < 3; r++) D.reihenfolge({ ...neu({ spieler: [3, 2] }), runde: r }).forEach((z) => da.add("" + z.team + z.spieler));
  A.equal(da.size, 5);
});
test("Regel 3: ein Korken wird im Zug nur einmal geschnippt, auch wenn er liegen bleibt", () => {
  const k = D.aufstellung(neu(), start),
    n = D.naechster(neu(), k, ecke),
    G = D.schnippe(neu(), n.korken[0], k, ecke);
  A.throws(() => D.schnippe(G, n.korken[0], k, ecke));
  A.equal(D.naechster(G, k, ecke).team, 1);
  A.equal(runde(neu(), undefined, () => {}).folge.length, 4);
});
test("Regel 4: Es zählt die Seite, nicht der Besitzer, und das eigene Team trinkt", () => {
  const G = neu();
  A.deepEqual(D.werte(G, [K(0, 0, 1, 3), K(1, 0, 1, 2), K(0, 1, 0, 1), K(1, 1, 0, 0)], wert).schluck, [5, 1]);
  const e = D.trinke(G, w(G, [3, 0], [1, 0]), [[3, 0], [0, 1]]);
  A.deepEqual(e.G.flaschen, [[6, 9], [9, 8]]);
  A.deepEqual(e.G.getrunken, [3, 1]);
});
test("Regel 4: Schnippen allein ändert keine Flasche", () => {
  const { G } = runde(neu(), undefined, (c) => ((c.x = 0), (c.z = c.k ? Z[3] : -Z[3])));
  A.deepEqual(G.flaschen, neu().flaschen);
  A.equal(G.schuss, 4);
});
test("Regel 5: Berühren reicht, das bessere Feld zählt", () => {
  const an = { ...K(0, 0, 1, 2), z: -82 }; // Mitte auf der 2, Rand auf der 3
  A.deepEqual(D.werte(neu(), [an], wert).schluck, [3, 0]);
  A.deepEqual(D.werte(neu(), [{ ...an, z: -80 }], wert).schluck, [2, 0]);
});
test("Regel 5: der obere Korken zählt nicht, der untere schon", () => {
  const x = D.werte(neu(), [K(1, 0, 1, 2), { ...K(0, 0, 1, 3), auf: 0 }], wert);
  A.deepEqual(x.schluck, [2, 0]);
  A.deepEqual(x.korken, [{ seite: 1, wert: 2 }, null]);
  A.deepEqual(D.werte(neu(), [{ ...K(0, 0, 1, 4), auf: 1 }, K(1, 0, 1, 4)], wert).theke, [0, 1]);
});
test("Regel 5: Mittellinie, gleich gute Felder auf beiden Seiten", () => {
  const breit = (x, z, r, s) => ((s ? -z : z) > -r ? 1 : 0),
    f = (z) => D.werte(neu(), [{ ...K(0, 0, 1, 1), z }], breit).schluck;
  A.deepEqual([f(1), f(-1), f(0)], [[0, 1], [1, 0], [0, 0]]);
});
test("Regel 6: Rauswürfe sind erlaubt und bringen selbst nichts", () => {
  const k = lage([3, 0], [2, 0]);
  k[2].st = "fall";
  const x = D.werte(neu(), k, wert);
  A.deepEqual(x.schluck, [3, 0]);
  A.deepEqual(x.gestrichen, [0, 0]);
});
test("Regel 7: eigener Korken weggeschossen heißt aussetzen", () => {
  const { folge } = runde(neu({ spieler: [2, 2] }), undefined, (c, alle) => {
    c.x = c.z = 0;
    alle[2].st = "fall";
  });
  A.deepEqual(folge.map((f) => "" + f[0] + f[1]), ["00", "11", "01"]);
});
test("Regel 7: fremder Korken in der Ecke gibt einen zweiten Schuss", () => {
  const { folge } = runde(neu(), undefined, (c, alle) => {
    if (c == alle[0] && c.z > 0) (c.x = 40), (c.z = -138); // landet in der Ecke des nächsten Spielers
    else c.x = c.z = 0;
  });
  A.deepEqual(folge.map((f) => f[0]), [0, 1, 1, 0, 1]);
  A.deepEqual(folge.slice(1, 3).map((f) => f[2]).sort(), [0, 3]);
});
test("Regel 7: zwei Korken da, der erste Schuss wirft den zweiten aus der Ecke", () => {
  const { folge } = runde(neu(), undefined, (c, alle) => {
    if (c == alle[0] && c.z > 0) (c.x = 40), (c.z = -138);
    else (c.x = c.z = 0), c == alle[0] && (alle[3].st = "fall");
  });
  A.deepEqual(folge.map((f) => f[0]), [0, 1, 0, 1]);
});
test("Regel 7: alle Korken weggeschossen, die Runde ist sofort zu Ende", () => {
  const { G, folge, korken } = runde(neu(), undefined, (c, alle) => alle.forEach((b) => (b.st = "fall")));
  A.equal(folge.length, 1);
  const e = D.trinke(G, D.werte(G, korken, wert));
  A.deepEqual(e.G.flaschen, neu().flaschen);
  A.equal(e.G.runde, 1);
  A.equal(runde(e.G).folge.length, 4);
});
test("Regel 8: neben der Matte zählt nicht, danach stehen alle wieder in den Ecken", () => {
  A.deepEqual(D.werte(neu(), [{ ...K(0, 0, 1, 3), x: 60 }, { ...K(0, 1, 1, 3), st: "fall" }], wert).schluck, [0, 0]);
  const k = D.aufstellung(neu(), start);
  A.equal(k.length, 4);
  k.forEach((c) => A.deepEqual(ecke(c.x, c.z), { seite: c.k, i: c.i }));
});
test("Regel 9: Die Theke füllt beide Flaschen auf, vor allen Schlücken", () => {
  const G = mit(neu(), [[9, 9], [0, 2]]),
    x = w(G, [4, 0], [3, 0]);
  A.deepEqual(x.theke, [0, 1]);
  A.deepEqual(x.schluck, [0, 3]);
  const e = D.trinke(G, x, [null, [3, 0]]);
  A.equal(e.sieger, null); // ohne Theke wäre Team 1 leer gewesen
  A.deepEqual(e.G.flaschen, [[9, 9], [6, 9]]);
  A.deepEqual(e.ablauf.map((a) => a.art + a.team), ["theke1", "schluck1"]);
  A.equal(e.G.getrunken[1], 5);
});
test("Regel 9: zwei Korken in der Theke füllen nur einmal, auch der eigene zählt", () => {
  const e = D.trinke(mit(neu(), [[9, 9], [1, 1]]), D.werte(neu(), [K(0, 0, 1, 4), K(1, 0, 1, 4)], wert));
  A.equal(e.ablauf.length, 1);
  A.deepEqual(e.G.flaschen[1], [9, 9]);
});
test("Regel 9: Theke auf beiden Seiten", () => {
  const G = mit(neu(), [[1, 0], [0, 2]]);
  A.deepEqual(D.trinke(G, w(G, [4, 0], [4, 0])).G.flaschen, [[9, 9], [9, 9]]);
});
test("Regel 10: Schlücke frei verteilen, nichts geht verloren", () => {
  const G = mit(neu(), [[2, 9], [9, 9]]),
    x = w(G, [3, 2], [0, 0]);
  A.deepEqual(D.verteile(G, x, 0, [1, 4]), [1, 4]);
  A.deepEqual(D.verteile(G, x, 0, [5, 0]), [2, 3]);
  A.deepEqual(D.verteile(G, x, 0, [0, 0]), [2, 3]);
  A.deepEqual(D.verteile(G, x, 0, [99, 99]), [2, 3]);
  A.deepEqual(D.verteile(G, x, 0, [-3, "x"]), [2, 3]);
});
test("Regel 10: eine Flasche leer, beide Korken spielen weiter, die Theke füllt sie wieder", () => {
  const G = mit(neu({ spieler: [2, 2] }), [[0, 5], [9, 9]]);
  A.equal(runde(G).folge.length, 4);
  A.deepEqual(D.trinke(G, w(G, [2, 0], [0, 0]), [[2, 0]]).G.flaschen[0], [0, 3]);
  A.deepEqual(D.trinke(G, w(G, [0, 0], [4, 0])).G.flaschen[0], [9, 9]);
});
test("Regel 11: Die höhere Wertung trinkt zuerst", () => {
  const G = neu();
  A.deepEqual(D.trinke(G, w(G, [1, 0], [3, 0])).ablauf.map((a) => a.team), [1, 0]);
  A.deepEqual(D.trinke(G, w(G, [3, 0], [1, 0])).ablauf.map((a) => a.team), [0, 1]);
});
test("Regel 11: Gleichstand, dann trinkt das beginnende Team zuerst", () => {
  A.equal(w(neu(), [2, 0], [2, 0]).zuerst, 0);
  A.equal(w({ ...neu(), runde: 1 }, [2, 0], [2, 0]).zuerst, 1);
  // gleiche Zahl, nur der Zweite wird leer: Er gewinnt trotzdem
  const G = mit(neu(), [[9, 9], [0, 2]]);
  A.equal(D.trinke(G, w(G, [2, 0], [2, 0])).sieger, 1);
});
test("Regel 12: Joker streicht die Schlücke des Gegners, einmal pro Spiel", () => {
  const G = neu(),
    x = w(G, [1, 0], [3, 2]),
    j = D.joker(G, x, 0);
  A.ok(j.ok);
  A.deepEqual(j.wertung.schluck, [1, 0]);
  A.deepEqual(j.wertung.gestrichen, [5, 0]);
  A.equal(j.wertung.zuerst, 0);
  A.deepEqual(j.G.joker, [false, true]);
  A.deepEqual([G.joker, x.schluck], [[true, true], [1, 5]]); // Vorlage unverändert
  A.equal(D.joker(j.G, x, 0).ok, false);
  A.deepEqual(D.joker(j.G, j.wertung, 1).wertung.schluck, [0, 0]);
});
test("Regel 12: Joker hilft nicht gegen die Theke", () => {
  const G = mit(neu(), [[1, 1], [9, 9]]),
    nur = D.joker(G, w(G, [0, 0], [4, 0]), 0);
  A.equal(nur.ok, false);
  A.deepEqual(nur.G.joker, [true, true]);
  const j = D.joker(G, w(G, [0, 0], [4, 3]), 0);
  A.deepEqual(j.wertung.schluck, [0, 0]);
  A.deepEqual(D.trinke(j.G, j.wertung).G.flaschen, [[9, 9], [9, 9]]);
});
test("Regel 13: Wer zuerst leer ist, gewinnt sofort, der andere trinkt nicht mehr", () => {
  const G = mit(neu(), [[1, 2], [0, 1]]),
    e = D.trinke(G, w(G, [3, 0], [1, 0]));
  A.equal(e.sieger, 0);
  A.deepEqual(e.G.flaschen, [[0, 0], [0, 1]]);
  A.equal(e.ablauf.length, 1);
  A.equal(D.naechster(e.G, D.aufstellung(G, start), ecke), null);
  A.throws(() => D.trinke(e.G, w(G, [1, 0], [0, 0])));
});
test("Regel 13: mehr Schlücke als übrig, gerechnet wird mit der vollen Wertung", () => {
  const G = mit(neu(), [[0, 1], [1, 0]]),
    e = D.trinke(G, w(G, [3, 2], [3, 0]));
  A.equal(e.sieger, 0);
  A.deepEqual(e.G.flaschen[0], [0, 0]);
  A.equal(e.G.getrunken[0], 1);
});
test("Regel 13: beide leer bei gleicher Zahl, dann Zusatzrunde, die sich wiederholt", () => {
  const G = mit(neu(), [[0, 2], [1, 1]]);
  let e = D.trinke(G, w(G, [2, 0], [2, 0]));
  A.equal(e.sieger, null);
  A.equal(e.zusatz, true);
  A.deepEqual(e.G.flaschen, [[0, 0], [0, 0]]);
  A.equal(runde(e.G).folge.length, 4);
  e = D.trinke(e.G, w(e.G, [3, 0], [2, 1])); // 3 zu 3
  A.equal(e.zusatz, true);
  A.equal(e.G.runde, 2);
  e = D.trinke(e.G, w(e.G, [0, 0], [0, 0])); // 0 zu 0
  A.equal(e.zusatz, true);
  e = D.trinke(e.G, w(e.G, [0, 0], [1, 0]));
  A.equal(e.sieger, 1);
  A.equal(e.zusatz, false);
});
test("Regel 13: In der Zusatzrunde zählt die Theke 4 und füllt nichts auf", () => {
  const G = mit(neu(), [[0, 0], [0, 0]], { zusatz: true }),
    x = w(G, [4, 0], [3, 0]);
  A.deepEqual(x.schluck, [4, 3]);
  const e = D.trinke(G, x);
  A.equal(e.sieger, 0);
  A.deepEqual(e.G.flaschen, [[0, 0], [0, 0]]);
  A.deepEqual(e.ablauf, []);
  // Joker streicht dort nur die Felder
  A.deepEqual(D.joker(G, w(G, [4, 1], [3, 0]), 1).wertung.schluck, [4, 3]);
});
test("Computer: Joker verhindert die Niederlage und bringt den Sieg", () => {
  const G = mit(neu(), [[9, 9], [0, 2]]);
  A.equal(D.kiJoker(G, w(G, [0, 0], [2, 0]), 0), true);
  const H = mit(neu(), [[0, 2], [0, 2]]);
  A.equal(D.kiJoker(H, w(H, [2, 0], [2, 0]), 0), true); // sonst Zusatzrunde
  A.equal(D.kiJoker(H, w(H, [2, 0], [3, 0]), 0), true); // sonst verloren
});
test("Computer: Joker nicht verschwenden", () => {
  const G = neu();
  A.equal(D.kiJoker(G, w(G, [0, 0], [1, 0]), 0), false);
  A.equal(D.kiJoker(G, w(G, [0, 0], [0, 0]), 0), false);
  A.equal(D.kiJoker(G, w(G, [0, 0], [3, 3]), 0), true); // große Runde
  A.equal(D.kiJoker({ ...G, joker: [false, true] }, w(G, [0, 0], [3, 3]), 0), false);
  const S = mit(neu(), [[0, 1], [9, 9]], { joker: [true, false] });
  A.equal(D.kiJoker(S, w(S, [3, 0], [3, 3]), 0), false); // gewinnt ohnehin
});
test("Computer: rechnet mit dem Joker des Gegners", () => {
  const G = mit(neu(), [[0, 3], [0, 2]]),
    x = w(G, [3, 0], [2, 0]);
  A.equal(D.kiJoker(G, x, 0), true); // sonst streicht der Gegner und gewinnt selbst
  A.equal(D.kiJoker({ ...G, joker: [true, false] }, x, 0), false);
});
test("Computer: leert zuerst die angefangene Flasche, auch nach der Theke gültig", () => {
  const G = mit(neu(), [[9, 2], [9, 9]]);
  A.deepEqual(D.kiVerteile(G, w(G, [3, 1], [0, 0]), 0), [2, 2]);
  A.deepEqual(D.kiVerteile(G, w(G, [3, 1], [4, 0]), 0), [4, 0]); // beide wieder voll
});
test("JSON hin und zurück: Stand und Wertung überleben das Netz mitten in der Runde", () => {
  const J = (o) => JSON.parse(JSON.stringify(o)),
    k = D.aufstellung(neu(), start),
    G = D.schnippe(neu({ spieler: [2, 1] }), 0, k, ecke);
  k[0].x = k[0].z = 0;
  A.deepEqual(J(G), G);
  A.deepEqual(D.naechster(J(G), J(k), ecke), D.naechster(G, k, ecke));
  const x = w(G, [3, 4], [2, 1]);
  A.deepEqual(J(x), x);
  A.deepEqual(D.trinke(J(G), J(x)), D.trinke(G, x));
});
test("Nichts wird heimlich verändert (eingefrorene Eingaben)", () => {
  const frost = (o) => (o && typeof o == "object" && (Object.values(o).forEach(frost), Object.freeze(o)), o),
    G = frost(neu()),
    k = frost(D.aufstellung(G, start)),
    x = frost(w(G, [4, 2], [3, 1])),
    vorher = JSON.stringify([G, k, x]);
  D.schnippe(G, 0, k, ecke);
  D.joker(G, x, 0);
  D.trinke(G, x, frost([[1, 1], [2, 2]]));
  A.equal(JSON.stringify([G, k, x]), vorher);
});
test("Zufallspartien: Schlücke bleiben im Rahmen, jede Partie endet", () => {
  let s = 7;
  const z = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let p = 0; p < 2000; p++) {
    let G = D.neu({ zufall: z, spieler: [1 + (p % 2), 1 + ((p >> 1) % 2)] }),
      n = 0;
    while (G.sieger == null) {
      const a = [0, 0, 0, 0].map(() => Math.max(0, Math.floor(z() * 7) - 2));
      let x = w(G, a.slice(0, 2), a.slice(2));
      for (const t of [0, 1]) if (D.kiJoker(G, x, t)) ({ G, wertung: x } = D.joker(G, x, t));
      const e = D.trinke(G, x, [[Math.floor(z() * 9), Math.floor(z() * 9)], null]);
      e.G.flaschen.flat().forEach((f) => A.ok(Number.isInteger(f) && f >= 0 && f <= G.schluck));
      if (e.sieger != null && !G.zusatz) A.equal(D.rest(e.G, e.sieger), 0);
      G = e.G;
      A.ok(++n < 2000, "endlos");
    }
  }
});
console.log(`\n${gut} ok, ${schlecht} Fehler`);
process.exit(schlecht ? 1 : 0);
