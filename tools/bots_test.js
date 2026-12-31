/* Computergegner prüfen, ohne Browser, unter einer Minute: node tools/bots_test.js   Genauer messen: tools/bots_sim.js */
const assert = require("assert"),
  { partie, duell, quote } = require("./bots_sim.js"),
  B = require("../bots.js");
let z = 0;
const ok = (a, t) => (assert(a, t), z++),
  gleich = (a, b, t) => (assert.deepEqual(a, b, t), z++);
// Immer derselbe Zufall, damit der Test nicht mal so und mal so ausgeht
let samen = 7;
const wuerfel = () => {
  samen = (samen + 0x6d2b79f5) | 0;
  let t = Math.imul(samen ^ (samen >>> 15), 1 | samen);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Math.random = wuerfel;
// ---- Leute
for (const f of ["key", "name", "bei"]) gleich(new Set(B.LISTE.map((b) => b[f])).size, B.LISTE.length, f + " doppelt");
ok(B.LISTE.length >= 17 && B.LISTE.filter((b) => b.st == 4).length >= 3);
ok(B.LISTE.every((b) => B.STILE[b.stil] && B.STUFEN[b.st] && b.figur.length));
const g = B.von({ bot: "gerda" });
ok(B.LISTE.every((b) => b.key == "gerda" || (B.von({ bot: b.key }).winkel > g.winkel && B.von({ bot: b.key }).kraft > g.kraft)), "Oma Gerda ist die Beste");
for (const f of ["winkel", "kraft", "wirr"]) ok([1, 2, 3].every((s) => B.STUFEN[s][f] > B.STUFEN[s + 1][f]), f + " wird mit jeder Stufe kleiner");
// ---- Eintrag in der Spielerliste
const e = B.eintrag("gerda", 2, "#5");
gleich(JSON.parse(JSON.stringify(e)), { id: "#5", name: "Oma Gerda", bot: "gerda", st: 2 });
gleich([B.von(e).stufe, B.von(e).wort, B.von({ bot: "gerda" }).stufe], [2, "Gut", 4]);
gleich(B.von({ id: "#0", name: "Oma Gerda", bot: true }).key, "gerda", "alter Eintrag");
gleich([B.von({ name: "Ben" }).stufe, B.ersatz("Ben").name], [1, "Ben"], "Ersatz für Menschen ist Mittel");
gleich(B.von({ name: "Oma Gerda" }).stufe, 1, "ein Mensch mit dem Namen bleibt Mensch");
gleich([B.von({ name: "X", bot: "gibtsnicht", st: 3 }).stufe, B.von({ name: "constructor", bot: "constructor" }).stufe], [3, 1]);
// ---- Auffüllen
for (let n = 0; n <= 16; n++)
  for (const stufe of [undefined, "gemischt", 1, 2, 3, 4]) {
    const da = [{ id: "a", name: "oma gerda " }, { id: "#1", name: "Pit", bot: "pit", st: 1 }],
      l = B.fuelle(n, { stufe, vergeben: da, zufall: wuerfel }),
      alle = [...da, ...l];
    gleich([l.length, new Set(alle.map((p) => p.name.trim().toLowerCase())).size, new Set(alle.map((p) => p.id)).size], [n, n + 2, n + 2]);
    if (+stufe) ok(l.every((p) => p.st == stufe));
    else if (n >= 4) gleich(new Set(l.slice(0, 4).map((p) => p.st)).size, 4, "gemischt heißt aus jeder Stufe");
  }
gleich(new Set(B.fuelle(24, { zufall: wuerfel }).map((p) => p.name)).size, 24);
gleich(B.frei(["Uli"]).length, B.LISTE.length - 1);
// ---- Fehler: Mittel null, Streuung wie angegeben, begrenzt
for (const st of [1, 4]) {
  const b = B.von({ bot: "moni", st }),
    l = Array.from({ length: 2e4 }, () => B.fehler(b, 1, 0.5, wuerfel)),
    s = (k, m) => Math.sqrt(l.reduce((q, x) => q + (x[k] - m) ** 2, 0) / l.length);
  ok(Math.abs(s(0, 1) / b.winkel - 1) < 0.05 && Math.abs(s(1, 0.5) / 0.5 / b.kraft - 1) < 0.05);
  ok(l.every((x) => Math.abs(x[0] - 1) <= b.winkel * B.GRENZE + 1e-9 && x[1] >= 0 && x[1] <= 1));
}
gleich(B.waehle({ wirr: 0 }, [{ n: 1 }, { n: 3 }, { n: 2 }], wuerfel).n, 3);
gleich(B.waehle({ wirr: 0 }, [], wuerfel), null);
{
  let n = 0;
  const b = B.von({ bot: "moni", st: 4 });
  for (let i = 0; i < 2e4; i++) n += B.aufTheke(b, wuerfel);
  ok(Math.abs(n / 2e4 - b.thekeKl) < 0.01, "klassisch: Anteil mit Absicht auf die Theke");
}
// ---- Überlegen: bekommt nur, was auf dem Tisch liegt, und verändert es nicht
{
  let gesehen = null,
    happen = 0;
  const alt = DFRundtisch.uhr,
    ein = DFRundtisch.ueberlege;
  ok(typeof ein == "function");
  DFRundtisch.uhr = (gen) => ({ next: () => (happen++, gen.next()) });
  // Kleine Denkzeit wie auf einem langsamen Handy: Das Spiel läuft trotzdem durch
  gesehen = partie("letzter", B.fuelle(6, { zufall: wuerfel }), { a: { denkzeit: 0.02 } });
  ok(gesehen.ende && happen > 100);
  DFRundtisch.uhr = alt;
}
// ---- Ganze Partien
for (const [id, n] of [["runde", 1], ["runde", 3], ["letzter", 9]]) { // prettier-ignore
  const pl = B.fuelle(n, { zufall: wuerfel }),
    r = partie(id, pl, { uebergabe: 130 });
  ok(r.ende, id + ": Partie endet, auch wenn immer wieder ein anderer rechnet");
  gleich(new Set(r.ende.rows.map((q) => q.name)).size, n);
  ok(r.ende.rows.every((q) => q.bot), "in der Ergebnisliste als Computer erkennbar");
  if (id == "letzter") ok(r.dinge > 0, "ausgeschiedene Computer stellen etwas auf");
}
const m = quote("runde", 2, 1, 12),
  x = quote("runde", 2, 4, 12),
  s = duell("runde", 2, 4, 1, 50);
console.log(`zu zweit: Mittel trifft ${(m.treffer * 100).toFixed(0)} %, Extrem gut ${(x.treffer * 100).toFixed(0)} % und gewinnt ${(s * 100).toFixed(0)} % gegen Mittel`);
ok(m.treffer > 0.6 && m.treffer < 0.88 && x.treffer > m.treffer && x.punkte > m.punkte + 0.7);
ok(s > 0.72 && s < 0.97, "Extrem gut schlägt Mittel klar, aber nicht immer");
console.log(z, "Prüfungen gut");
