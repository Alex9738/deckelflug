/* Letzter am Tisch: Rausflug-Logik ohne Browser. node tools/letzter_test.js
   Erst die reinen Funktionen, dann ganze Partien mit den echten Regeln aus letzter.js und erfundenen Würfen (Attrappe statt rundtisch.js-Szene). */
const assert = require("assert"),
  fs = require("fs"),
  vm = require("vm"),
  W = require("path").dirname(__dirname);
global.window = global;
global.DFFeld = require(W + "/feld.js");
require(W + "/spiele/plaetze.js");
const RT = require(W + "/spiele/rundtisch.js"),
  L = require(W + "/spiele/letzter.js");
let z = 0;
const gleich = (a, b, t) => (assert.deepEqual(a, b, t), z++),
  ok = (a, t) => (assert(a, t), z++);
// ---- Leiter
gleich(L.stufen(16), [16, 12, 8, 6, 4, 3, 2, 1]);
gleich(L.stufen(4), [4, 3, 2, 1]);
for (let n = 4; n <= 16; n++) {
  const l = L.stufen(n);
  ok(l.length <= 8 && l.includes(2) && l[l.length - 1] == 1, "Leiter " + l);
}
// ---- Teilen: klare Sache, Gleichstand an der Grenze, Gleichstand abseits der Grenze
gleich(L.teile([0, 1, 2, 3, 4, 5], [5, 1, 4, 0, 3, 2], 2), { weg: [3, 1], stechen: [], offen: 0 });
gleich(L.teile([0, 1, 2, 3, 4, 5], [5, 1, 1, 0, 3, 2], 2), { weg: [3], stechen: [1, 2], offen: 1 });
gleich(L.teile([0, 1, 2, 3, 4, 5], [5, 0, 0, 3, 3, 3], 2), { weg: [1, 2], stechen: [], offen: 0 }, "oben gleich ist egal");
gleich(L.teile([4, 7], [0, 0, 0, 0, 3, 0, 0, 3], 1), { weg: [], stechen: [4, 7], offen: 1 }, "Finale");
gleich(L.teile([0, 1, 2, 3], [0, 0, 0, 0], 1), { weg: [], stechen: [0, 1, 2, 3], offen: 1 }, "alle null");
// ---- Stechen: Punkte, dann Abstand, verschlafen ist am schlechtesten
gleich(L.entscheide([1, 2, 3], { 1: [2, 30], 2: [0, 12], 3: [1, 5] }, 1), [2]);
gleich(L.entscheide([1, 2, 3], { 1: [1, 30], 2: [1, 12], 3: [1, 45] }, 2), [3, 1]);
gleich(L.entscheide([1, 2], { 1: [0, 999], 2: [0, 200] }, 1), [1]);
gleich(L.entscheide([1, 2], { 1: [0, 999], 2: [0, 999] }, 1), [1], "beide nichts: immer eindeutig");
// ---- Hindernisse: auf jedem Tisch ist Platz für die erlaubte Zahl, und nie auf Feldern oder vor jemandem
const wenig = [];
for (let n = 2; n <= 12; n++) {
  const P = RT.plan(n);
  let min = 99;
  for (let v = 0; v < 30; v++) {
    const hi = [];
    for (let i = 0; i < 600 && hi.length < L.hoechstens(n); i++) {
      const w = Math.random() * 6.3,
        r = Math.sqrt(Math.random()) * P.TR,
        art = i % 2,
        o = L.suche(P, Math.sin(w) * r, Math.cos(w) * r, art, hi, [], 40);
      if (!o) continue;
      for (let j = 0; j < n; j++) {
        assert.equal(P.wert(...o, j, RT.DING[art].r), 0);
        const l = P.los(j);
        assert(Math.hypot(o[0] - l.x, o[1] - l.z) > RT.DING[art].r + 2 * RT.R, "auf dem Startplatz");
      }
      hi.push([...o, art, 0]);
    }
    min = Math.min(min, hi.length);
  }
  wenig.push(n + ":" + min + "/" + L.hoechstens(n));
  ok(min >= Math.min(3, L.hoechstens(n)), `n=${n}: nur ${min} passen`);
}
// ---- Ganze Partien. Attrappe von DFRundtisch.baue: gleiche Schnittstelle, Würfe erfunden
let regelbau;
const box = { console, Math, JSON, DFRundtisch: { ...RT, baue: (a, f) => f }, DFPlaetze, DFGames: { add: (d) => (regelbau = d) } };
vm.runInNewContext(fs.readFileSync(W + "/spiele/letzter.js", "utf8"), box);
function partie(n, art, weg) {
  let ende = null,
    s,
    K,
    wuerfe = 0,
    stiche = 0,
    aktiv = 0;
  const pl = [...Array(n)].map((_, i) => ({ id: "p" + i, name: "P" + i, bot: i > 2 })),
    a = { players: pl, ich: -1, COL: DFPlaetze.COL, sync: () => JSON.parse(JSON.stringify(s)), finish: (r) => (ende = r), tell() {} },
    t = {
      a,
      pl,
      ich: -1,
      n,
      echt: (i) => !pl[i].bot && !(weg && weg(i, s)),
      get s() {
        return s;
      },
      get K() {
        return K;
      },
      get P() {
        return RT.plan(s.da.length);
      },
      punkte: (c, j) => t.P.wert(c.p[0], c.p[2], s.da.indexOf(j)),
      phase: (p) => (s.ph = p),
      platz: (da) => ((s.da = da), (K = [])),
      wurf(v) {
        s.ph = "ziel";
        s.v = v;
        s.nr++;
        if (!v) K = [];
        wuerfe++;
      },
      zaehlen() {
        s.ph = "zahl";
        for (const c of K) for (const j of s.da) if (c.st == 1 && j != c.i) s.pk[c.i] += t.punkte(c, j);
      },
    },
    g = regelbau.create(a)(t);
  s = { ph: "ziel", r: 1, v: 0, nr: 0, da: pl.map((_, i) => i), pk: pl.map(() => 0), hi: [], erg: [], ...JSON.parse(JSON.stringify(g.neu)) };
  t.wurf(0);
  const leiter = [n];
  for (let q = 0; !ende && q < 400; q++) {
    // Rückkehr nach Neuladen: der Stand muss reines JSON sein, in jeder Phase
    s = JSON.parse(JSON.stringify(s));
    if (s.ph == "ziel") {
      if (s.sp) stiche++, ok(s.sp.length > s.offen && s.offen > 0), ok(s.sp.every((i) => s.da.includes(i)));
      for (const i of s.da.filter(g.wirft)) {
        const P = t.P,
          o = art == "null" ? { x: 0, z: 0 } : art == "gleich" ? P.ort((s.da.indexOf(i) + 1) % s.da.length, 0, 36) : { x: (Math.random() - 0.5) * 2 * P.TR, z: (Math.random() - 0.5) * 2 * P.TR };
        K.push({ i, st: art != "null" && Math.random() < 0.9 ? 1 : 2, p: [o.x, 1, o.z] });
      }
      if (s.v) ok(s.hi.length <= L.hoechstens(s.da.length) && s.hi.every((h) => s.ex.some((e) => e[0] == h[3])), "Hindernisse nur von Ausgeschiedenen");
      s.ph = "flug";
      g.nachFlug();
    } else {
      const vor = s.da.length;
      g.weiter(99);
      if (s.da.length != vor) leiter.push(s.da.length), ok(s.da.length == vor - L.raus(vor), "genau so viele wie angesagt");
    }
  }
  ok(ende, "Partie endet");
  gleich(leiter, L.stufen(n));
  gleich(new Set(ende.rows.map((r) => r.name)).size, n, "jeder steht einmal in der Tabelle");
  gleich(new Set([...s.ex.map((e) => e[0]), ...s.da]).size, n);
  return [wuerfe, stiche];
}
for (let n = 4; n <= 16; n++) {
  let w = 0,
    st = 0;
  for (let i = 0; i < 60; i++) {
    const r = partie(n, "zufall", i % 2 ? (j, s) => (s.nr * 7 + j) % 3 == 0 : null); // dabei gehen und kommen Leute
    w += r[0] / 60;
    st += r[1] / 60;
  }
  partie(n, "null"); // keiner trifft je: jede Runde Stechen, trotzdem ein Ende
  partie(n, "gleich");
  console.log(`${n} Plätze: ${L.stufen(n).join(" ")}, im Mittel ${w.toFixed(1)} Würfe, davon ${st.toFixed(1)} Stechen`);
}
console.log("Platz für Hindernisse (Tisch:mindestens/erlaubt)", wenig.join(" "));
console.log(z, "Prüfungen gut");
