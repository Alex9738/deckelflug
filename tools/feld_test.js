/* Prüft feld.js: node tools/feld_test.js   Grenzfälle, Vergleich mit feinem Abtasten, Zeichnung gegen Wertung. */
const F = require("../feld.js"),
  M = F.MASS;
let n = 0,
  schlecht = 0;
const ist = (name, a, b) => {
  n++;
  if (JSON.stringify(a) != JSON.stringify(b)) schlecht++, console.log("FEHLER", name, "ist", JSON.stringify(a), "soll", JSON.stringify(b));
};
const R = M.R,
  e = 1e-4,
  S = [0, 1],
  sg = (s) => (s ? -1 : 1);

ist("Verhältnis 3 zu 1", M.HZ / M.HX, 3);
for (const s of S) {
  const w = (x, z, r = R) => F.wert(x, sg(s) * z, r, s),
    [a1, b1, c1] = F.umriss(1, 0),
    [a2, b2] = F.umriss(2, 0),
    [a3, b3] = F.umriss(3, 0);
  // Spitze zur Tischmitte: genau berührt, knapp verfehlt, schräg daneben
  ist("Spitze berührt", w(0, a1[1] - R), 1);
  ist("Spitze verfehlt", w(0, a1[1] - R - e), 0);
  const q = R / Math.SQRT2;
  ist("Spitze schräg berührt", w(q, a1[1] - q), 1);
  ist("Spitze schräg verfehlt", w(q + e, a1[1] - q - e), 0);
  // Breiteste Stelle links und rechts
  for (const k of [-1, 1]) {
    ist("Breite berührt", w(k * (b1[0] + R), b1[1]), 1);
    ist("Breite verfehlt", w(k * (b1[0] + R + e), b1[1]), 0);
    // Umkreis um die Ecke würde als Kasten noch zählen, als Kreis nicht
    ist("Breite, Kastenecke", w(k * (b1[0] + R * 0.9), b1[1] + R * 0.9), 0);
  }
  // Übergänge: das bessere Feld, sobald es berührt wird
  ist("1 knapp vor 2", w(0, a2[1] - R - e), 1);
  ist("1 berührt 2", w(0, a2[1] - R), 2);
  ist("2 knapp vor 3", w(0, a3[1] - R - e), 2);
  ist("2 berührt 3", w(0, a3[1] - R), 3);
  const TH = M.FLASCHE_Z - M.THEKE_T / 2;
  ist("3 knapp vor Theke", w(0, TH - R - e), 3);
  ist("3 berührt Theke", w(0, TH - R), 4);
  // Punkt ohne Größe
  ist("Punkt in 1", w(0, 36, 0), 1);
  ist("Punkt in 2", w(0, 58, 0), 2);
  ist("Punkt in 3", w(0, 72, 0), 3);
  ist("Punkt auf Trennlinie 1", w(0, (c1[1] + a2[1]) / 2, 0), 0);
  ist("Punkt auf Trennlinie 2", w(0, (b2[1] + a3[1]) / 2, 0), 0);
  ist("Punkt hinter 3", w(0, (b3[1] + TH) / 2, 0), 0);
  // Trennlinien: Kein Korken kann darauf liegen, ohne ein Feld zu berühren, auch nicht am äußeren Ende. Es zählt das bessere.
  for (const [u, o, soll] of [
    [c1, a2, 2],
    [b2, a3, 3],
  ]) {
    ist("Linie schmaler als Korken", o[1] - u[1] < R, true);
    let gut = true;
    for (let i = 0; i <= 20; i++)
      for (let j = -200; j <= 200; j++) {
        const t = i / 20,
          x = ((u[0] + (o[0] - u[0]) * t) * j) / 200;
        if (w(x, u[1] + (o[1] - u[1]) * t) != soll) gut = false;
      }
    ist("Trennlinie überall Wert " + soll, gut, true);
  }
  // Theke: jeder Korken, dessen Mitte zwischen den Flaschenmitten durchpasst, zählt; davor, dahinter und außen nicht
  for (const x of [-1.5, 0, 1.5]) {
    ist("Theke Mitte", w(x, M.FLASCHE_Z), 4);
    ist("Theke hinten berührt", w(x, M.FLASCHE_Z + M.THEKE_T / 2 + R), 4);
    ist("Theke hinten verfehlt", w(x, M.FLASCHE_Z + M.THEKE_T / 2 + R + e), 0);
  }
  for (const k of [-1, 1]) {
    ist("neben der Flasche", w(k * (M.FLASCHE_X + M.FLASCHE_R + R), M.FLASCHE_Z), 0);
    ist("Aussparung ist frei", w(k * (M.FLASCHE_X - M.KREIS_R + e), M.FLASCHE_Z, 0), 0);
    ist("Rand der Aussparung", w(k * (M.FLASCHE_X - M.KREIS_R - e), M.FLASCHE_Z, 0), 4);
    // Ecke der Theke mit Kreisabstand
    const ex = M.FLASCHE_X - Math.sqrt(M.KREIS_R ** 2 - (M.THEKE_T / 2) ** 2),
      ez = M.FLASCHE_Z + M.THEKE_T / 2;
    ist("Thekenecke berührt", w(k * (ex + q - e), ez + q - e), 4);
    ist("Thekenecke verfehlt", w(k * (ex + q + e), ez + q + e), 0);
  }
  // Andere Seite zählt nie mit
  ist("falsche Seite", F.wert(0, -sg(s) * 36, R, s), 0);
  // Ecken, Startplätze, Flaschen
  for (const i of S) {
    const k = i ? 1 : -1,
      p = F.start(s, i),
      fl = F.flasche(s, i),
      E = (u, v, r = R) => F.ecke(k * (M.HX - u), sg(s) * (M.HZ - v), r),
      soll = { seite: s, i };
    ist("Start in Ecke", F.ecke(p.x, p.z, R), soll);
    ist("Start zählt nicht", [F.wert(p.x, p.z, R, 0), F.wert(p.x, p.z, R, 1)], [0, 0]);
    ist("Start ganz im Dreieck", 2 * M.START + R * Math.SQRT2 < M.ECKE, true);
    ist("Start frei von Flasche", Math.hypot(p.x - fl.x, p.z - fl.z) > R + M.FLASCHE_R + 1, true);
    const h = M.ECKE / 2;
    ist("Schräge berührt", E(h + q - e, h + q - e), soll);
    ist("Schräge verfehlt", E(h + q + e, h + q + e), null);
    ist("Spitze der Ecke berührt", E(-0, M.ECKE + R - e), soll);
    ist("Spitze der Ecke verfehlt", E(0, M.ECKE + R + e), null);
    ist("über den Rand, berührt noch", E(-R + e, 5), soll);
    ist("neben der Matte", E(-R - e, 5), null);
    ist("schräg über die Mattenecke", E(-q - e, -q - e), null);
    ist("Flasche frei von Ecke", F.ecke(fl.x, fl.z, M.KREIS_R), null);
    ist("Flasche frei von Feldern 1 bis 3", F.wert(fl.x, fl.z, M.FLASCHE_R, s) % 4, 0);
  }
}
ist("Matte Kante", [F.aufMatte(M.HX + R - e, 0, R), F.aufMatte(M.HX + R + e, 0, R)], [true, false]);
ist("Matte Ecke", F.aufMatte(M.HX + R * 0.8, M.HZ + R * 0.8, R), false);

// Gegenprobe: Wertung gegen Abtasten der Korkenfläche mit einem unabhängigen Punkttest (Dreiecke und Kreise aus den Maßen)
{
  const spitz = F.umriss(1, 0)[0][1],
    [bx, bz] = F.umriss(1, 0)[1],
    ende = F.umriss(3, 0)[1][1],
    gr = [F.umriss(1, 0)[2][1], F.umriss(2, 0)[0][1], F.umriss(2, 0)[1][1], F.umriss(3, 0)[0][1]],
    punkt = (x, z) => {
      x = Math.abs(x);
      if (Math.abs(z - M.FLASCHE_Z) <= M.THEKE_T / 2 && x < M.FLASCHE_X && Math.hypot(x - M.FLASCHE_X, z - M.FLASCHE_Z) >= M.KREIS_R) return 4;
      if (x > (z < bz ? (bx * (z - spitz)) / (bz - spitz) : (bx * (ende - z)) / (ende - bz))) return 0;
      return z <= gr[0] ? 1 : z >= gr[1] && z <= gr[2] ? 2 : z >= gr[3] ? 3 : 0;
    };
  let sd = 3,
    ab = 0,
    knapp = 0;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) {
    const x = (rnd() * 2 - 1) * M.HX,
      z = rnd() * M.HZ,
      s = i % 2;
    let b = 0;
    for (let j = 0; j < 25; j++) for (let k = 0; k < 90; k++) b = Math.max(b, punkt(x + Math.cos(k / 14.32) * R * (j / 24), z + Math.sin(k / 14.32) * R * (j / 24)));
    const g = F.wert(x, z * sg(s), R, s);
    // Abtasten übersieht höchstens hauchdünne Berührungen
    if (g != b) F.wert(x, z * sg(s), R - 0.15, s) <= b && g > b ? knapp++ : ab++;
  }
  ist("Abtasten 4000 Lagen", ab, 0);
  console.log("Abtasten: 4000 Lagen, " + knapp + " hauchdünne Berührungen, " + ab + " Abweichungen");
}

// Zeichnung: eine Schein-Leinwand schreibt mit, welche Vielecke gefüllt werden. Sie müssen die Umrisse der Wertung sein.
{
  let t = [1, 0, 0, 1, 0, 0],
    st = [],
    weg = [];
  const voll = [],
    mal = (b) => (t = [t[0] * b[0] + t[2] * b[1], t[1] * b[0] + t[3] * b[1], t[0] * b[2] + t[2] * b[3], t[1] * b[2] + t[3] * b[3], t[0] * b[4] + t[2] * b[5] + t[4], t[1] * b[4] + t[3] * b[5] + t[5]]),
    zu = (x, y) => weg.push([t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]),
    art = {
      save: () => st.push(t),
      restore: () => (t = st.pop()),
      setTransform: (...a) => (t = a),
      translate: (x, y) => mal([1, 0, 0, 1, x, y]),
      scale: (x, y) => mal([x, 0, 0, y, 0, 0]),
      rotate: (a) => mal([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]),
      beginPath: () => (weg = []),
      moveTo: zu,
      lineTo: zu,
      fill: () => voll.push(weg),
      createRadialGradient: () => ({ addColorStop() {} }),
    };
  const b = 700,
    h = 2100;
  F.male(new Proxy({}, { get: (_, k) => art[k] || (() => {}), set: () => true }), b, h);
  const welt = voll.map((p) => p.map(([x, y]) => [x / (b / 2 / M.HX) - M.HX, y / (h / 2 / M.HZ) - M.HZ])),
    gleich = (p, q) => p.length == q.length && q.every(([x, z]) => p.some(([a, c]) => Math.hypot(a - x, c - z) < 1e-6));
  for (const s of S) for (const f of [1, 2, 3, 4]) ist(`gezeichnet = gewertet, Feld ${f} Seite ${s}`, welt.some((p) => gleich(p, F.umriss(f, s))), true);
  for (const s of S)
    for (const k of [-1, 1]) {
      const eck = [[k * M.HX, sg(s) * M.HZ], [k * (M.HX - M.ECKE), sg(s) * M.HZ], [k * M.HX, sg(s) * (M.HZ - M.ECKE)]]; // prettier-ignore
      ist("gezeichnet = gewertet, Ecke", welt.some((p) => eck.every(([x, z]) => p.slice(0, 3).some(([a, c]) => Math.hypot(a - x, c - z) < 1e-6))), true);
    }
  ist("save und restore gleich oft", st.length, 0);
}
console.log(schlecht ? schlecht + " von " + n + " falsch" : n + " Prüfungen gut");
process.exit(schlecht ? 1 : 0);
