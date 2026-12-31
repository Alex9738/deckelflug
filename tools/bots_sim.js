/* Große Runde und „Letzter am Tisch“ ohne Browser: die echten Regeln, der echte Flug, nur die Szene ist eine Attrappe.
     node tools/bots_sim.js [Partien] [quote|duell|stechen|zeit …]     ohne Auswahl alles; mehrere Läufe gleichzeitig teilen sich die Arbeit
       quote    alle am Tisch gleich stark: Treffer, Punkte je Wurf, Theke
       duell    halb Stufe a, halb Stufe b: wie oft gewinnt jemand aus a?
       stechen  gemischt aufgefüllt wie im Spiel: wie oft wird in „Letzter am Tisch“ gestochen?
       zeit     Rechenzeit je Entscheidung
   Als Modul: partie(spielart, spieler) -> { rang, stand, wuerfe, … }, Spieler wie in der echten Liste {id, name, bot, st} */
const fs = require("fs"),
  vm = require("vm"),
  root = require("path").dirname(__dirname);
// Etwas, das alles kann und nichts tut
const U = new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : U),
  set: () => true,
  apply: () => U,
  construct: () => U,
});
const arten = {};
Object.assign(global, { window: global, document: { createElement: () => U, body: U, fonts: null }, screen: { width: 1000, height: 1000 }, DFGames: { add: (d) => (arten[d.id] = d) }, DFLeute: { gast: () => ({ m: U, drehe() {} }) } });
if (!global.navigator) global.navigator = {};
const lade = (f) => vm.runInThisContext(fs.readFileSync((f == "feld.js" && process.env.DF_FELD) || root + "/" + f, "utf8"), f); // DF_FELD = andere feld.js zum Vergleichen
["feld.js", "bots.js", "spiele/plaetze.js", "flug.js", "spiele/rundtisch.js", "spiele/runde.js", "spiele/letzter.js"].forEach(lade);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function partie(id, pl, o = {}) {
  let ende = null;
  const a = { T: U, bar: new Proxy({}, { get: (_, k) => (k == "FL" ? -125 : U) }), V: () => U, W: { R: 3.5 }, clamp, ease: (x) => x, root: U, ui: U, snd: U, buzz() {}, calm: true, any: (l) => l[0], players: pl, ich: -1, COL: DFPlaetze.COL, here: () => true, boss: () => true, sync() {}, finish: (r) => (ende = r), tell() {}, button: () => U, on() {}, puff() {}, noise() {}, denkzeit: 1e9, ...o.a }; // prettier-ignore
  let g = arten[id].create(a);
  const z = pl.map(() => ({ wuerfe: 0, treffer: 0, punkte: 0, theke: 0, unten: 0 }));
  let ph = "",
    nr = 0,
    stechen = 0,
    fluege = 0,
    dinge = 0;
  g.start();
  for (let q = 0; !ende && q < 1e5; q++) {
    g.step(0.05);
    if (o.uebergabe && q % o.uebergabe == 0 && !ende) {
      // der Rechner fällt aus, ein anderes Gerät macht mit dem Stand aus dem Netz weiter
      const st = JSON.parse(JSON.stringify([g.state(), g.nums()]));
      g = arten[id].create(a);
      g.load(...st);
    }
    const s = g.state();
    if (s.ph == "flug" && s.nr != nr) {
      nr = s.nr;
      dinge = Math.max(dinge, s.hi.length);
      fluege++;
      if (s.sp) stechen++;
      else s.w.forEach((w, i) => w && z[i].wuerfe++);
    }
    if (s.ph == "zahl" && ph != "zahl") {
      const P = DFRundtisch.plan(s.da.length);
      s.k.forEach((c, n) => {
        const i = n % pl.length;
        if (c[0] == 2) z[i].unten++;
        if (c[0] != 1) return;
        const p = Math.max(...s.da.map((j, q) => (j == i ? 0 : P.wert(c[1], c[3], q))));
        if (p) z[i].treffer++;
        if (p == 4) z[i].theke++;
        z[i].punkte += p;
      });
    }
    ph = s.ph;
  }
  const s = g.state();
  return { ende, z, dinge, stechen, fluege, runden: s.r, pk: s.pk, ab: s.ab, raus: (s.ex || []).map((e) => e[0]), da: s.da };
}
// Misst ueberlege() im laufenden Spiel. Gezählt wird Rechenzeit, nicht Wanduhr, sonst stört alles, was nebenher läuft
function zeit(n, st) {
  const r = { summe: 0, zahl: 0, lang: 0 },
    h = [],
    uhr = () => process.cpuUsage().user / 1000;
  DFRundtisch.uhr = (g) => {
    let s = 0;
    return {
      next() {
        const t = uhr(),
          x = g.next(),
          d = uhr() - t;
        s += d;
        h.push(d);
        if (x.done) (r.summe += s), r.zahl++, (r.lang = Math.max(r.lang, s));
        return x;
      },
    };
  };
  for (let q = 0; q < 3; q++) partie("runde", leute(Array(n).fill(st)));
  DFRundtisch.uhr = (g) => g;
  h.sort((a, b) => a - b);
  return { ...r, mittel: r.summe / r.zahl, happen: h[Math.floor(h.length * 0.99)], anzahl: h.length / r.zahl };
}
// Gleich starke Leute mit wechselnder Spielweise. Oma Gerda bleibt weg, sie ist besser als ihre Stufe
const leute = (stufen) => {
  const l = DFBots.fuelle(stufen.length, { vergeben: ["Oma Gerda"], zufall: Math.random });
  return l.map((p, i) => ({ ...p, st: stufen[i] }));
};
// Hebt jemand aus Stufe a (gegen b) den Sieg? Gleichstand zählt halb. Die Plätze wechseln ab, wer anfängt auch
function duell(id, n, x, y, N) {
  let s = 0;
  for (let q = 0; q < N; q++) {
    const st = Array.from({ length: n }, (_, i) => ((i + q) % 2 ? y : x)),
      e = partie(id, leute(st)),
      m = Math.max(...e.pk),
      wer = id == "letzter" ? e.da : st.map((_, i) => i).filter((i) => e.pk[i] == m);
    s += wer.filter((i) => st[i] == x).length / wer.length;
  }
  return s / N;
}
function quote(id, n, stufen, N) {
  const r = { w: 0, t: 0, p: 0, k: 0, u: 0, stechen: 0, runden: 0, N };
  for (let q = 0; q < N; q++) {
    const e = partie(id, stufen ? leute(Array(n).fill(stufen)) : DFPlaetze.auffuellen([], n));
    for (const z of e.z) (r.w += z.wuerfe), (r.t += z.treffer), (r.p += z.punkte), (r.k += z.theke), (r.u += z.unten);
    r.stechen += e.stechen;
    r.runden += e.runden;
  }
  return { treffer: r.t / r.w, punkte: r.p / r.w, theke: r.k / r.w, unten: r.u / r.w, stechen: r.stechen / N, runden: r.runden / N };
}
module.exports = { partie, leute, duell, quote, arten };
if (require.main == module) {
  const N = +process.argv[2] || 100,
    was = process.argv.slice(3),
    an = (x) => !was.length || was.includes(x),
    pz = (x) => (100 * x).toFixed(1).padStart(5) + " %";
  const TISCHE = [["runde", 2], ["runde", 8], ["runde", 16], ["letzter", 8], ["letzter", 16]]; // prettier-ignore
  if (an("quote"))
    for (const [id, n] of TISCHE)
      for (const st of [1, 2, 3, 4]) {
        const r = quote(id, n, st, Math.ceil(N / 4));
        console.log(id.padEnd(8), String(n).padStart(2), DFBots.STUFEN[st].wort.padEnd(12), "Treffer", pz(r.treffer), " Punkte je Wurf", r.punkte.toFixed(2), " Theke", pz(r.theke), " vom Tisch", pz(r.unten));
      }
  if (an("duell"))
    for (const [id, n] of [["runde", 2], ["runde", 8], ["letzter", 8], ["letzter", 16]]) // prettier-ignore
      for (const [x, y] of [[4, 1], [4, 2], [4, 3], [3, 1], [3, 2], [2, 1]]) console.log(id.padEnd(8), String(n).padStart(2), `${DFBots.STUFEN[x].wort} gegen ${DFBots.STUFEN[y].wort}`.padEnd(28), pz(duell(id, n, x, y, N))); // prettier-ignore
  if (an("stechen"))
    for (const n of [4, 8, 16]) {
      const r = quote("letzter", n, 0, N);
      console.log("letzter ", n, "Plätze gemischt: Stechen je Partie", r.stechen.toFixed(2), "in", r.runden.toFixed(1), "Runden, Treffer", pz(r.treffer));
    }
  if (an("zeit"))
    for (const n of [2, 8, 16])
      for (const st of [1, 2, 3, 4]) {
        const r = zeit(n, st);
        console.log("zeit", String(n).padStart(2), DFBots.STUFEN[st].wort.padEnd(12), `je Entscheidung im Mittel ${r.mittel.toFixed(1)} ms, längster ${r.lang.toFixed(1)} ms, ${r.anzahl.toFixed(0)} Happen, 99 % davon unter ${r.happen.toFixed(2)} ms`);
      }
}
