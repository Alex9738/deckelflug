/* Runder Tisch: Felder je Platz, ohne Browser. node tools/rundtisch_test.js */
const assert = require("assert"),
  W = require("path").dirname(__dirname);
global.window = global;
global.DFFeld = require(W + "/feld.js");
require(W + "/spiele/plaetze.js");
const RT = require(W + "/spiele/rundtisch.js"),
  { R } = RT;
for (let n = 2; n <= 16; n++) {
  const P = RT.plan(n);
  let treffer = [0, 0, 0, 0, 0];
  // Kein Punkt des Tischs gehört zu zwei Plätzen, alle Felder liegen auf dem Tisch
  for (let x = -P.TR; x <= P.TR; x += 1.3)
    for (let z = -P.TR; z <= P.TR; z += 1.3) {
      const f = [...Array(n)].map((_, j) => P.wert(x, z, j, 0)).filter(Boolean);
      assert(f.length < 2, `n=${n}: Felder überschneiden sich bei ${x},${z}`);
      if (f.length) treffer[f[0]]++, assert(Math.hypot(x, z) < P.TR - 6, "Feld ragt über den Rand");
    }
  assert(treffer.slice(1).every(Boolean));
  for (let j = 0; j < n; j++) {
    const s = P.los(j),
      liegt = (fx, fz) => {
        const o = P.ort(j, fx, fz);
        return P.wert(o.x, o.z, j);
      };
    assert.deepEqual([liegt(0, 36), liegt(0, 58), liegt(0, 74), liegt(0, 88)], [1, 2, 3, 4], "n=" + n);
    assert.equal(liegt(0, 50.6), 2, "auf der Linie zählt das bessere Feld");
    assert.equal(liegt(0, 14 - R / RT.MASS + 0.05), 1, "Berühren zählt");
    assert.equal(liegt(0, 14 - R / RT.MASS - 0.05), 0);
    for (let i = 0; i < n; i++) {
      assert.equal(P.wert(s.x, s.z, i), 0, `n=${n}: Startplatz ${j} berührt ein Feld`);
      for (const f of [0, 1]) {
        const b = P.flasche(i, f);
        assert(Math.hypot(b.x - s.x, b.z - s.z) > 6 + R + 5, `n=${n}: Flasche zu nah am Startplatz`);
      }
    }
    // Steckt ein Korken vor den zwei Flaschen, berührt er die Theke
    const [a, b] = [P.flasche(j, 0), P.flasche(j, 1)],
      halb = Math.hypot(a.x - b.x, a.z - b.z) / 2;
    assert(liegt(0, 88 - Math.sqrt((6 + R) ** 2 - halb ** 2) / RT.MASS) == 4, "Klemmt zwischen den Flaschen");
  }
}
console.log("gut: 2 bis 16 Plätze");
