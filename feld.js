/* DFFeld: Spielfeld des klassischen Deckelflugs. Zeichnung und Wertung lesen dieselben Umrisse (FELD, Eckdreieck).
   Seite 0 = Blau bei +z, Seite 1 = Rot bei -z. Einheit 6 mm. Läuft im Browser (DFFeld) und in Node (module.exports).
   MASS            Maße, siehe unten
   wert(x,z,r,s)   Korken mit Mitte (x,z) und Radius r gegen die Felder auf Seite s: 0 nichts, 1, 2, 3, 4 = Theke.
                   Berühren zählt, das beste Feld gewinnt. Sagt nichts darüber, ob der Korken im Spiel ist.
   ecke(x,z,r)     berührtes Eckfeld {seite,i} oder null; i = 0 bei x<0, 1 bei x>0, auf beiden Seiten gleich
   start(s,i)      Startplatz des Korkens {x,z};  flasche(s,i) Standplatz der Flasche {x,z}
   aufMatte(x,z,r) berührt der Korken die Matte noch?
   umriss(n,s)     Eckpunkte [[x,z],…] von Feld n (1, 2, 3, 4 = Theke) auf Seite s
   male(g,b,h)     zeichnet die ganze Matte auf eine Leinwand b × h Pixel: rechts = +x, unten = +z (Blau).
                   Alle Schrift steht für Blau aufrecht. Rot sieht dasselbe Bild um 180 Grad gedreht, die Eckfelder bleiben (bar.js) */
const DFFeld = (() => {
  const MASS = {
      HX: 35, // halbe Breite und Länge der Matte, 3 zu 1
      HZ: 105,
      R: 3.5, // Kronkorken
      FLASCHE_R: 6,
      FLASCHE_X: 11,
      FLASCHE_Z: 88,
      KREIS_R: 7, // runde Aussparung für die Flasche
      THEKE_T: 3, // Tiefe der Theke
      ECKE: 28.5, // Schenkel des Eckdreiecks
      START: 9.5, // Abstand des Startplatzes von beiden Kanten
      LINIE: 1.2, // Trennlinie zwischen den Feldern
    },
    M = MASS,
    // Drachen: Spitze zur Tischmitte, breiteste Stelle, Spitze zu den Flaschen; T1 und T2 = Mitte der Trennlinien
    D = { SPITZE: 14, BREIT: 26, BREIT_Z: 40, ENDE: 82, T1: 50.6, T2: 66.6 },
    PI = Math.PI,
    spiegeln = (h) => h.concat(h.filter((p) => p[0] > 1e-9).map(([x, z]) => [-x, z]).reverse()),
    breit = (z) => (D.BREIT * (D.ENDE - z)) / (D.ENDE - D.BREIT_Z), // halbe Breite hinter der breitesten Stelle
    q = M.LINIE / 2,
    FELD = [
      null,
      spiegeln([[0, D.SPITZE], [D.BREIT, D.BREIT_Z], [breit(D.T1 - q), D.T1 - q]]), // prettier-ignore
      spiegeln([[breit(D.T1 + q), D.T1 + q], [breit(D.T2 - q), D.T2 - q]]), // prettier-ignore
      spiegeln([[breit(D.T2 + q), D.T2 + q], [0, D.ENDE]]), // prettier-ignore
      // Theke: Rechteck zwischen den Flaschen, seitlich rund ausgespart
      spiegeln(
        [...Array(17)].map((_, i) => {
          const d = M.THEKE_T * (i / 16 - 0.5);
          return [M.FLASCHE_X - Math.sqrt(M.KREIS_R ** 2 - d * d), M.FLASCHE_Z + d];
        }),
      ),
    ];
  // Abstand eines Punktes zur Fläche, innen 0
  const abstand = (p, x, z) => {
    let innen = false,
      m = Infinity;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, az] = p[j],
        [bx, bz] = p[i],
        dx = bx - ax,
        dz = bz - az,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz));
      if (az > z != bz > z && x < ax + ((z - az) / dz) * dx) innen = !innen;
    }
    return innen ? 0 : m;
  };
  const sgn = (s) => (s ? -1 : 1),
    EPS = 1e-9,
    ECK = [[M.HX, M.HZ], [M.HX - M.ECKE, M.HZ], [M.HX, M.HZ - M.ECKE]], // prettier-ignore
    wert = (x, z, r, seite) => {
      for (let n = 4; n; n--) if (abstand(FELD[n], x, z * sgn(seite)) <= (r || 0) + EPS) return n;
      return 0;
    },
    ecke = (x, z, r) => (abstand(ECK, Math.abs(x), Math.abs(z)) <= (r || 0) + EPS ? { seite: z < 0 ? 1 : 0, i: x < 0 ? 0 : 1 } : null),
    start = (s, i) => ({ x: (i ? 1 : -1) * (M.HX - M.START), z: sgn(s) * (M.HZ - M.START) }),
    flasche = (s, i) => ({ x: (i ? 1 : -1) * M.FLASCHE_X, z: sgn(s) * M.FLASCHE_Z }),
    aufMatte = (x, z, r) => Math.hypot(Math.max(0, Math.abs(x) - M.HX), Math.max(0, Math.abs(z) - M.HZ)) <= (r || 0) + EPS,
    umriss = (n, s) => FELD[n].map(([x, z]) => [x, z * sgn(s)]);

  /* Zeichnung */
  const DUNKEL = "#1d1b1c",
    TINTE = "#1a1614",
    GELB = "#f4b51e",
    ROT = "#c8231c",
    TEAM = ["#3f7ff0", "#e0394b"];
  const male = (g, breite, hoehe) => {
    const X = M.HX,
      Z = M.HZ,
      px = breite / (2 * X),
      schrift = (n) => n + 'px "Lilita One",Impact,sans-serif',
      linie = (f, w, strich) => {
        g.strokeStyle = f;
        g.lineWidth = w;
        g.setLineDash(strich || []);
        g.stroke();
        g.setLineDash([]);
      },
      weg = (p) => {
        g.beginPath();
        p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.closePath();
      },
      fuell = (f) => {
        g.fillStyle = f;
        g.fill();
      };
    g.save();
    g.setTransform(px, 0, 0, hoehe / (2 * Z), breite / 2, hoehe / 2);
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Grundstoff: warmes Anthrazit, in der Mitte heller
    g.fillStyle = DUNKEL;
    g.fillRect(-X, -Z, 2 * X, 2 * Z);
    const v = g.createRadialGradient(0, 0, 8, 0, 0, 112);
    v.addColorStop(0, "rgba(120,104,92,.24)");
    v.addColorStop(1, "rgba(0,0,0,.2)");
    g.fillStyle = v;
    g.fillRect(-X, -Z, 2 * X, 2 * Z);
    // Bedruckte Fläche, innen eine feine Zierlinie; die Außenkante ist die Wertungsgrenze
    const feld = (p, f, zier, a) => {
      g.save();
      weg(p);
      fuell(f);
      g.clip();
      linie("rgba(255,240,190,.5)", 0.5);
      const mx = 0,
        mz = p.reduce((s, c) => s + c[1], 0) / p.length,
        k = 1 - a / Math.max(...p.map((c) => c[1] - mz));
      weg(p.map(([x, z]) => [mx + (x - mx) * k, mz + (z - mz) * k]));
      if (zier) linie(zier, 0.28);
      g.restore();
    };
    // Beide Hälften aufrecht für Blau und in Blickrichtung gestreckt wie auf der Straße
    let rot = false; // Hälfte von Rot: dort ist die Leinwand schon gedreht
    const text = (t, x, z, n, f, streck) => {
      g.save();
      g.translate(x, z);
      if (rot) g.rotate(PI);
      g.scale(1, streck);
      g.font = schrift(n);
      g.fillStyle = f;
      g.fillText(t, 0, n * 0.03);
      g.restore();
    };
    // Rand: gelbes Band ringsum, in den Ecken läuft es schräg und grenzt die Startfelder ab
    const B = 3.4,
      S = 2.1;
    g.beginPath();
    g.rect(-X, -Z, 2 * X, 2 * Z);
    g.rect(-X + B, -Z + B, 2 * (X - B), 2 * (Z - B));
    g.fillStyle = GELB;
    g.fill("evenodd");
    for (const s of [0, 1]) {
      g.save();
      rot = !!s;
      if (s) g.rotate(PI);
      for (const k of [-1, 1]) {
        g.save();
        g.scale(k, 1);
        weg(ECK);
        g.save();
        g.clip();
        // nur die Schräge: Dreieck minus nach innen gerücktes Dreieck
        g.beginPath();
        ECK.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.closePath();
        const e = S * Math.SQRT2;
        g.moveTo(X, Z);
        g.lineTo(X - M.ECKE + e, Z);
        g.lineTo(X, Z - M.ECKE + e);
        g.closePath();
        g.fillStyle = GELB;
        g.fill("evenodd");
        g.restore();
        // Startfeld: Teamfarbe und Platz für den Korken
        const a = B + 0.1,
          c = M.ECKE - e - a;
        weg([[X - a, Z - a], [X - c, Z - a], [X - a, Z - c]]); // prettier-ignore
        g.save();
        g.clip();
        g.globalAlpha = 0.34;
        fuell(TEAM[s]);
        g.globalAlpha = 1;
        linie(TEAM[s], 1.3);
        g.restore();
        g.beginPath();
        g.arc(X - M.START, Z - M.START, M.R + 0.5, 0, 7);
        linie("#f6e6c4", 0.35, [1.1, 0.9]);
        g.restore();
      }
      feld(FELD[1], GELB, "rgba(110,58,0,.5)", 1.5);
      feld(FELD[2], GELB, "rgba(110,58,0,.5)", 1);
      feld(FELD[3], GELB, null, 1);
      text("1", 0, 36, 17, TINTE, 1.4);
      text("2", 0, 58.6, 12.5, TINTE, 1.25);
      text("3", 0, 71.8, 9, TINTE, 1.2);
      // Theke zwischen den zwei runden Flaschenplätzen
      for (const k of [-1, 1]) {
        g.beginPath();
        g.arc(k * M.FLASCHE_X, M.FLASCHE_Z, M.KREIS_R - 0.3, 0, 7);
        fuell("rgba(0,0,0,.4)");
        linie(GELB, 0.6);
      }
      feld(FELD[4], ROT, null, 1);
      text("Theke", 0, M.FLASCHE_Z, 2.7, "#fff0cc", 1.15);
      g.restore();
    }
    // Schriftzug
    g.save();
    g.scale(1, 1.25);
    g.font = schrift(12.4);
    g.fillStyle = "rgba(0,0,0,.5)";
    g.fillText("Deckelflug", 0.35, 0.75);
    g.fillStyle = GELB;
    g.fillText("Deckelflug", 0, 0.35);
    g.restore();
    // Lose Fasern über allem, damit der Druck im Stoff sitzt
    let sd = 5;
    const zufall = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const f of ["rgba(255,243,214,.1)", "rgba(60,30,0,.12)"]) {
      g.beginPath();
      for (let i = 0; i < 14000; i++) {
        const x = (zufall() * 2 - 1) * X,
          z = (zufall() * 2 - 1) * Z,
          w = zufall() * 7,
          l = 0.15 + zufall() * 0.35;
        g.moveTo(x, z);
        g.quadraticCurveTo(x + Math.cos(w) * l, z + Math.sin(w) * l, x + Math.cos(w + 0.7) * l * 1.6, z + Math.sin(w + 0.7) * l * 1.6);
      }
      linie(f, 0.08);
    }
    // Saum: dunkle Kante, darin die Naht
    const rahmen = (e, f, w, d) => {
      g.beginPath();
      g.rect(-X + e, -Z + e, 2 * (X - e), 2 * (Z - e));
      linie(f, w, d);
    };
    rahmen(0.35, "#141213", 0.7);
    rahmen(1.25, "rgba(90,48,0,.45)", 0.55);
    rahmen(1.25, "#fff0c4", 0.32, [1.1, 0.75]);
    g.restore();
  };
  return { MASS, wert, ecke, start, flasche, aufMatte, umriss, male };
})();
if (typeof module != "undefined") module.exports = DFFeld;
else window.DFFeld = DFFeld;
