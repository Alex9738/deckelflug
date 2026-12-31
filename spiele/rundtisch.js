/* Runder Tisch für viele: Szene, Flug, Hände, Kamera und Ablauf eines Wurfs. Die Regeln bringt die Spielart mit (runde.js, letzter.js).
   Alle zielen zugleich und verdeckt, dann fliegen alle Korken auf einmal. Deshalb dauert ein Wurf mit 16 Leuten so lange wie mit 2,
   und die Verzögerung im Netz stört nicht: Übertragen wird nur, was jeder eingestellt hat. Den Flug rechnet jedes Handy selbst, auf die letzte Stelle gleich (flug.js).
   Maße wie am klassischen Tisch (1 = 6 mm), Tischplatte auf Höhe 0. Die Felder sind die aus feld.js, etwas kleiner und einmal je Platz.

     DFRundtisch.plan(n)            Lage bei n Leuten am Tisch, rechnet nur: { M, TR, rf, w(j), ort(j,x,z), wert(x,z,j), weg(x,z,j), flasche(j,f), los(j) }
     DFRundtisch.baue(api, (t) => regel)   Spielmodul für create(). Der Stand t.s hat immer ph, r, v, nr, pk, ab, tr, da, hi; regel.neu kommt dazu.
     regel: neu, zeit(v), wirft(i), mal(j), nachFlug(), weiter(wait)            Ablauf, nur Rechner (wirft: alle; mal(j) = so oft zählt der Platz von j)
            wechsel(alt), gezaehlt(p,t), hud(), tip(), wurfname(), marke(i), male(dt)   Anzeige, alle
            eingabe(i,m), tippt(e), knopf(), knopfBild(), haelt(zeit), geht(i), jubelt(i), platzWar(i)  bei Bedarf
     DFRundtisch.ueberlege(o)       so sucht ein Bot sein Ziel, siehe dort. Wer die Bots sind, steht in bots.js */
window.DFRundtisch = (() => {
  const MASS = 0.86, // so groß sind die Felder gegen die klassische Matte: Bei 16 Leuten berühren sie sich gerade nicht
    RAND = 28, // Flaschenmitte bis Tischkante
    LINKS = 12, // Felder sitzen links vom Stuhl, rechts liegt der Korken
    R = 4.4, // Radius Korken
    RB = 6, // Radius Flasche
    GELB = "#f4b51e",
    HANDY = navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 1000, // wie klein in bar.js: dort werfen nur die eigenen Hände Schatten
    // Hindernisse: Turm aus Bierdeckeln, Schnapsglas
    DING = [
      { r: 7, h: 7.4, e: 0.2 },
      { r: 4.9, h: 11, e: 0.4 },
    ],
    // Außenkante aller Felder eines Platzes, für den farbigen Saum
    UMRISS = [[0, 14], [26, 40], [4.6, 74.6], [4.6, 85], [4.6, 91], [-4.6, 91], [-4.6, 85], [-4.6, 74.6], [-26, 40]]; // prettier-ignore

  function plan(n) {
    const M = DFPlaetze.tisch(n),
      TR = M.R,
      rf = TR - RAND,
      w = (j) => M.w(j) - LINKS / rf,
      // Szene -> Matte von Platz j (dort zeigt +z zum Sitzenden) und zurück
      lage = (x, z, j) => {
        const s = Math.sin(w(j)),
          c = Math.cos(w(j));
        return [(c * x - s * z) / MASS, 88 + (s * x + c * z - rf) / MASS];
      },
      ort = (j, fx, fz) => {
        const s = Math.sin(w(j)),
          c = Math.cos(w(j)),
          r = rf + (fz - 88) * MASS;
        return { x: s * r + c * fx * MASS, z: c * r - s * fx * MASS };
      };
    return {
      n,
      M,
      TR,
      rf,
      w,
      ort,
      // 0 nichts, 1 bis 3, 4 = Theke. Berühren zählt, das beste Feld gilt
      wert: (x, z, j, r = R) => DFFeld.wert(...lage(x, z, j), r / MASS, 0),
      // Abstand zur Theke von Platz j
      weg: (x, z, j) => {
        const [a, b] = lage(x, z, j);
        return Math.hypot(a, b - 88) * MASS;
      },
      flasche: (j, f) => ort(j, f ? DFFeld.MASS.FLASCHE_X : -DFFeld.MASS.FLASCHE_X, DFFeld.MASS.FLASCHE_Z),
      los: (j) => M.ort(j, TR - 9, Math.min(27, (Math.PI * rf) / n - LINKS)), // höchstens in die Mitte zwischen meiner und der nächsten Flasche
    };
  }

  /* Ein Bot überlegt. Er kennt nur, was jeder auf dem Tisch sieht: Felder, liegende Korken, Hindernisse, die Krone. Was andere gerade zielen, kommt hier nicht hinein.
     o: { P, i, da, K, start, welt(filter), weit, tempo(weite, art), mal(j), bot, zufall, dreh, merk }
        K = liegende Korken [{ i, … }], start = sein bereiter Korken, welt(filter) = Flugwelt mit den Flaschen, Leuten und Hindernissen, die filter durchlässt, weit = Weite bei voller Kraft, merk = {} zum Merken gleicher Rechnungen
     Als Generator, damit sich das Rechnen auf viele Bilder verteilt: Jedes yield liefert den besten Wurf bis dahin, [Richtung, Kraft, Art], noch ohne Fehler. */
  const TIEFE = [36, 46, 56, 62, 68, 74, 80, 86], // Zielpunkte in den Feldern, von der Spitze bis zur Theke
    NETZ = [-1.6, -0.8, 0, 0.8, 1.6].map((s) => [s, Math.exp((-s * s) / 2)]);
  function* ueberlege(o) {
    const { P, i, da, K, start, bot, merk } = o,
      g = bot.gewicht,
      sitz = da.indexOf(i),
      m = da.length,
      x0 = start.p[0],
      z0 = start.p[2],
      gRaus = m < 3 ? 1 : Math.min(1, (g.raus * 4) / m), // zu zweit nützt es mir so viel wie eigene Punkte, am vollen Tisch kaum
      lohn = (p) => (p > 3 ? g.theke : g.feld) * p,
      zu = (x, z, k = 1) => [Math.atan2(x - x0, z - z0), Math.min(0.97, (Math.hypot(x - x0, z - z0) * k) / o.weit)],
      // Auf den Platz unter der Krone zielen viele zugleich, da räumt einer den anderen ab
      mal = (j) => (o.mal(j) > 1 ? (o.mal(j) * g.krone) / (1 + 0.12 * (m - 2)) : 1),
      flaschen = da.flatMap((_, j) => [0, 1].map((f) => P.flasche(j, f)));
    // Wie weit kommt er auf diesem Strahl, bis er an einer Flasche hängt?
    const bis = (ex, ez) => {
      let r = 1e9;
      for (const b of flaschen) {
        const v = (b.x - x0) * ex + (b.z - z0) * ez;
        if (v > 0 && v < r && Math.abs((b.x - x0) * ez - (b.z - z0) * ex) < RB + R) r = v - Math.sqrt((RB + R) ** 2 - ((b.x - x0) * ez - (b.z - z0) * ex) ** 2);
      }
      return r;
    };
    // 1. Je Nachbar der beste Zielpunkt. Zählt, was der eigene Fehler im Mittel übrig lässt. Alle Plätze sind gleich gebaut, darum reicht einmal rechnen
    const ziele = [],
      bunt = 0.02 + 0.4 * Math.max(0, Math.min(1, (m - 6) / 8)); // am vollen Tisch etwas Abwechslung, sonst ärgert jeder nur seinen Nachbarn
    for (let q = 1; q < m; q++) {
      const j = (sitz + q) % m,
        k = [m, q, bot.winkel, bot.kraft, bot.stil].join();
      if (!merk[k]) {
        let best = { n: -1 };
        for (const t of TIEFE) {
          const c = P.ort(j, 0, t),
            d = Math.hypot(c.x - x0, c.z - z0),
            ex = (c.x - x0) / d,
            ez = (c.z - z0) / d;
          let n = 0,
            s = 0;
          for (const [a, u] of NETZ) {
            const r = a * bot.winkel,
              fx = ex - ez * r,
              fz = ez + ex * r,
              ende = bis(fx, fz);
            for (const [b, v] of NETZ) {
              const l = Math.min(ende, d * (1 + b * bot.kraft));
              n += u * v * lohn(P.wert(x0 + fx * l, z0 + fz * l, j));
              s += u * v;
            }
          }
          // Weit über den vollen Tisch stößt jeder dritte Korken unterwegs mit einem anderen zusammen (gemessen)
          n *= 1 - 0.35 * Math.min(1, (m - 2) / 6) * Math.max(0, 1 - Math.abs(x0 * ez - z0 * ex) / (P.TR * 0.5)); // genau in der Mitte ist es am engsten
          n *= 1 - 0.38 * Math.min(1, (m - 2) / 10) * Math.min(1, Math.max(0, (d / o.weit - 0.3) / 0.45));
          if (d < o.weit * 0.97 && n / s > best.n) best = { n: n / s, t, soll: lohn(P.wert(c.x, c.z, j)) };
        }
        merk[k] = best;
        yield null;
      }
      const e = merk[k];
      if (e.n <= 0) continue;
      const c = P.ort(j, 0, e.t);
      ziele.push({ n: e.n * mal(da[j]) + bunt * o.zufall(), soll: e.soll * mal(da[j]), w: zu(c.x, c.z), art: +(o.zufall() < g.flach), k: [m, q, e.t].join() });
    }
    ziele.sort((a, b) => b.n - a.n);
    // Punkte, wie sie gerade liegen: meine zählen, fremde stören mich, je nachdem, wie gern ich wegschieße
    const stand = (Z) =>
        Z.reduce((s, c) => {
          if (c.st != 1) return s;
          let p = 0;
          for (let j = 0; j < m; j++) if (da[j] != c.i) p += (c.i == i ? lohn : Number)(P.wert(c.p[0], c.p[2], j)) * mal(da[j]);
          return s + (c.i == i ? p : -gRaus * p);
        }, 0);
    // 2. Fremde Korken, die viel einbringen, und eigene, die noch weiter könnten: flach drauf
    const stoss = K.filter((c) => c.st == 1)
      .map((c) => ({ c, u: Math.max(...da.map((j, q) => (j == c.i ? 0 : P.wert(c.p[0], c.p[2], q)))) }))
      .filter(({ c, u }) => (c.i == i ? u == 1 || u == 2 : u > 1))
      .map(({ c, u }) => ({ n: -9, soll: 0, stoss: true, w: zu(c.p[0], c.p[2], 1.25), art: 1, u: c.i == i ? 1 : u * gRaus }))
      .sort((a, b) => b.u - a.u)
      .slice(0, gRaus > 0.5 ? 3 : 1);
    let best = ziele[0] || { w: zu(0, 0), art: 0, n: 0 };
    const raus = (z) => [z.w[0], z.w[1], z.art],
      reihe = [...ziele.slice(0, Math.max(1, bot.prueft - stoss.length)), ...stoss].slice(0, bot.prueft),
      mehr = ziele.filter((z) => !reihe.includes(z)),
      fertig = [];
    yield raus(best);
    // 3. Die besten im Kopf durchspielen, mit denselben Formeln wie der echte Flug
    for (let q = 0; q < reihe.length; q++) {
      const z = reihe[q],
        ex = Math.sin(z.w[0]),
        ez = Math.cos(z.w[0]),
        // Was weit neben der Bahn steht oder liegt, lässt er weg: spart am vollen Tisch das meiste
        nah = (x, zz, r) => Math.abs((x - x0) * ez - (zz - z0) * ex) < r + 26 && (x - x0) * ex + (zz - z0) * ez > -30,
        L = K.filter((c) => nah(c.p[0], c.p[2], R)),
        welt = o.welt((t) => nah(t.x, t.z, t.r)),
        vorher = stand(L),
        // Freie Bahn: Der Wurf sieht von jedem Platz aus gleich aus, es reicht, ihn einmal am Abend zu rechnen
        frei = !z.stoss && !L.length && !welt.ST.some((t) => t.art == "ding") && ["frei", z.k, z.art, o.dreh].join();
      let d;
      if (frei && merk[frei]) d = merk[frei].reduce((s, [q, p]) => s + lohn(p) * mal(da[(sitz + q) % m]), 0);
      else {
        const Z = [...L, start].map((c) => ({ ...c, p: [...c.p], q: [...c.q], v: [...c.v], l: [...c.l], w: [...c.w], a: [...c.a] }));
        Z.forEach(welt.frisch);
        welt.wurf(Z[L.length], +z.w[0].toFixed(4), +o.tempo(z.w[1] * o.weit, z.art).toFixed(1), z.art, o.dreh);
        for (let n = 1; n < 1200 && welt.schritt(Z); n++) if (n % 24 == 0) yield raus(best);
        d = stand(Z) - vorher;
        const c = Z[L.length];
        if (frei) merk[frei] = c.st != 1 ? [] : da.map((_, j) => [(j - sitz + m) % m, P.wert(c.p[0], c.p[2], j)]).filter(([q, p]) => q && p);
      }
      // Beim Feld gilt der Mittelwert mit Fehler, gebessert oder verschlechtert um das, was der Flug anders macht. Ein Stoß gelingt nicht jedem
      const n = z.stoss ? d * Math.max(0.25, 1 - bot.winkel * 14) : z.n + 0.75 * (d - z.soll);
      fertig.push({ ...z, n });
      if (!z.stoss && !z.zwei && d < z.soll - 0.9 && reihe.length < bot.prueft + 3) reihe.push({ ...z, art: 1 - z.art, zwei: true }); // steht etwas im Weg? Andere Wurfart
      best = fertig.reduce((a, b) => (b.n > a.n ? b : a));
      if (q == reihe.length - 1 && best.n < 0.4 && mehr.length && q < bot.prueft + 4) reihe.push(mehr.shift()); // nichts davon geht: weitersuchen
    }
    yield raus(DFBots.waehle(bot, fertig, o.zufall) || best);
  }

  // Zeichnet Drachen, Theke und Flaschenplätze in den Einheiten der Matte: x ±28, z 10 bis 98
  function drachen(g, b, h) {
    const weg = (p) => {
        g.beginPath();
        p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.closePath();
      },
      feld = (nr, f) => {
        const p = DFFeld.umriss(nr, 0);
        g.save();
        weg(p);
        g.fillStyle = f;
        g.fill();
        g.clip();
        g.strokeStyle = "rgba(255,240,190,.55)";
        g.lineWidth = 0.6;
        g.stroke();
        if (nr < 3) {
          const mz = p.reduce((s, c) => s + c[1], 0) / p.length,
            k = 1 - (nr > 1 ? 1 : 1.6) / Math.max(...p.map((c) => c[1] - mz));
          weg(p.map(([x, z]) => [x * k, mz + (z - mz) * k]));
          g.strokeStyle = "rgba(110,58,0,.5)";
          g.lineWidth = 0.3;
          g.stroke();
        }
        g.restore();
      },
      // Lesbar für die Leute gegenüber
      text = (t, z, px, f, streck) => {
        g.save();
        g.translate(0, z);
        g.rotate(Math.PI);
        g.scale(1, streck);
        g.font = px + 'px "Lilita One",Impact,sans-serif';
        g.fillStyle = f;
        g.fillText(t, 0, px * 0.03);
        g.restore();
      };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, b, h);
    g.setTransform(b / 56, 0, 0, h / 88, b / 2, (-10 * h) / 88);
    g.textAlign = "center";
    g.textBaseline = "middle";
    weg(UMRISS);
    g.fillStyle = "#1d1b1c";
    g.fill();
    for (const k of [-1, 1]) {
      g.beginPath();
      g.arc(k * 11, 88, 6.8, 0, 7);
      g.fillStyle = "#141213";
      g.fill();
      g.strokeStyle = GELB;
      g.lineWidth = 0.7;
      g.stroke();
    }
    feld(1, GELB);
    feld(2, GELB);
    feld(3, GELB);
    text("1", 36, 18, "#1a1614", 1.4);
    text("2", 58.6, 12.5, "#1a1614", 1.25);
    text("3", 71.8, 9, "#1a1614", 1.2);
    feld(4, "#c8231c");
    text("Theke", 88, 2.8, "#fff0cc", 1.5);
  }

  function baue(a, spielart) {
    const { T, bar, V, W, clamp, ease, root, ui, snd, buzz, calm, any } = a,
      pl = a.players,
      n = pl.length,
      ich = a.ich,
      H = (1.86 * R) / W.R, // Höhe Korken
      VOLL = 9, // Schlücke je Flasche, jeder hat zwei
      F = DFFlug,
      stange = (o, h) => ({ ...o, y0: 0, y1: 46, hals: 29, r: RB, e: 0.45, art: "glas", ...h }),
      weit0 = 2 * DFPlaetze.tisch(n).R + 12,
      schuss = F.welt({ R, H, boden: bar.FL, weit: weit0 * 1.05 }); // leerer Tisch, daraus kommt das Tempo zur Weite, siehe tempo()
    /* Tempo für eine Weite: dieselbe Tafel wie in flug.js, aber Flug für Flug aufgebaut. Am Stück wären es auf einem Handy über 100 ms.
       Der Rechner füllt sie beim ersten Zielen nebenbei; wer sie vorher braucht, rechnet den Rest sofort. */
    const tafel = [0, 1].map((art) => ({ t: [[0, 0]], v: 40, art })),
      tafelWeiter = (f) => {
        if (f.v >= 1500) return false;
        const d = schuss.probe(f.v, f.art);
        if (d > f.t[f.t.length - 1][0]) f.t.push([d, f.v]);
        f.v = d > weit0 * 1.05 ? 1e9 : f.v * 1.09;
        return true;
      },
      tempo = (weite, art) => {
        const f = tafel[art];
        while (tafelWeiter(f));
        let i = 1;
        while (i < f.t.length - 1 && f.t[i][0] < weite) i++;
        const [p, q] = [f.t[i - 1], f.t[i]];
        return p[1] + ((q[1] - p[1]) * (weite - p[0])) / (q[0] - p[0]);
      };
    // Gedeckter Tisch: hängt davon ab, wer gerade sitzt
    let P, // Plan, siehe oben
      TR,
      M,
      WEIT, // so weit rutscht er bei voller Kraft
      sitz = [], // Spieler -> Platz am Tisch, -1 = steht
      los = [], // von hier wird geschnippt
      welt,
      weltK = "";
    const neu = (i) => Object.assign(F.korken(los[i].x, 0, los[i].z, H), { i }),
      frisch = () => Array.from({ length: n * 2 }, (_, i) => Object.assign(neu(i % n), { st: 3 })),
      ab = (c) => Math.hypot(c.p[0] - los[c.i].x, c.p[2] - los[c.i].z);
    // -------- Stand. st der Korken: 0 bereit, 1 auf dem Tisch, 2 heruntergefallen, 3 weg
    // nr = Nummer des Wurfs, da = wer am Tisch sitzt, der Reihe nach, hi = Hindernisse [x, z, Art, wer]
    // w = Würfe dieses Flugs, ft = wie weit der Flug ist, in Rechenschritten; vor 0 holt der Finger aus
    let s = { ph: "ziel", r: 1, v: 0, nr: 0, z: 0, g: pl.map(() => 0), pk: pl.map(() => 0), ab: pl.map(() => 0), tr: pl.map(() => 2 * VOLL), da: pl.map((_, i) => i), hi: [], erg: [], w: null, ft: 0 },
      K = [], // erst alle ersten, dann alle zweiten Würfe
      wunsch = {}, // Platz -> [Richtung, Kraft, Art], kennt nur der Rechner
      kopf = {}, // Platz -> { gen, w, fertig }: was die Computer gerade überlegen
      bahn = null, // laufender Flug auf diesem Gerät
      zeit = 0,
      wait = 0,
      bt = pl.map(() => 0);
    // Wer sitzt wo? Rechnet nur, die Szene zieht decke() nach
    function setze() {
      P = plan(s.da.length);
      M = P.M;
      TR = P.TR;
      WEIT = 2 * TR + 12;
      sitz = pl.map((_, i) => s.da.indexOf(i));
      los = sitz.map((j) => (j < 0 ? { x: 0, z: 0 } : P.los(j)));
    }
    setze();
    const weltMit = (stangen) => F.welt({ R, H, tisch: TR + 6.5, boden: bar.FL, stangen });
    function baueWelt() {
      const k = JSON.stringify([s.da, s.hi]);
      if (k == weltK) return;
      weltK = k;
      welt = weltMit([
        ...s.da.flatMap((i, j) => [0, 1].map((f) => stange(P.flasche(j, f), { i, f }))),
        ...s.da.map((i, j) => ({ ...M.ort(j, TR + 28), y0: -70, y1: 62, r: 15, e: 0.12, art: "leib", i })),
        ...s.hi.map(([x, z, art], h) => ({ x, z, y0: 0, y1: DING[art].h, r: DING[art].r, e: DING[art].e, deckel: true, art: "ding", h })),
      ]);
    }
    const echt = (i) => !pl[i].bot && a.here(pl[i].id),
      punkte = (c, j) => P.wert(c.p[0], c.p[2], sitz[j]);
    function wurf(v) {
      s.ph = "ziel";
      s.v = v;
      s.nr++;
      s.g = pl.map(() => 0);
      s.erg = [];
      s.w = null;
      s.ft = 0;
      wunsch = {};
      kopf = {};
      zeit = regel.zeit(v);
      s.z = Math.ceil(zeit);
      if (!v) K = frisch();
      for (let i = 0; i < n; i++) {
        const c = (K[v * n + i] = neu(i));
        if (!wirft(i)) {
          c.st = 3;
          continue;
        }
        // Liegt da noch einer? Zur Seite schieben
        for (const o of K)
          if (o != c && o.st == 1) {
            const dx = o.p[0] - c.p[0],
              dz = o.p[2] - c.p[2],
              d = Math.hypot(dx, dz) || 1;
            if (d < 2 * R + 1.2) {
              o.p[0] = c.p[0] + (dx / d) * (2 * R + 1.2);
              o.p[2] = c.p[2] + (dz / d) * (2 * R + 1.2);
            }
          }
      }
      bt = pl.map(() => 1.2 + Math.random() * 4);
      a.sync();
    }
    /* Die Computer überlegen nebenbei, reihum in kleinen Happen, höchstens `frist` Millisekunden je Bild (rund ein Achtel davon, siehe draw).
       Wird vorher abgeschickt, gilt der beste Wurf bis dahin. Der Fehler kommt erst ganz am Ende dazu. */
    let frist = a.denkzeit || 2;
    const merk = {},
      bots = pl.map(DFBots.von); // für Menschen der Ersatz, falls sie ausfallen
    function kopfAuf(i) {
      baueWelt();
      const c = K[s.v * n + i];
      return (kopf[i] = kopf[i] || {
        w: null,
        fertig: false,
        gen: DFRundtisch.uhr(ueberlege({ P, i, da: s.da, K: K.filter((o) => o.st == 1 && o != c), start: c, welt: (f) => weltMit(welt.ST.filter(f)), weit: WEIT, tempo, mal: regel.mal || (() => 1), bot: bots[i], zufall: Math.random, dreh: i % 2 ? -1 : 1, merk })),
      });
    }
    const weiterdenken = (k) => {
      const { value, done } = k.gen.next();
      if (value) k.w = value;
      return (k.fertig = !!done);
    };
    let dran = 0;
    function denke() {
      if (!frist) return;
      const wer = pl.map((_, i) => i).filter((i) => wirft(i) && !echt(i) && !wunsch[i] && !(kopf[i] && kopf[i].fertig));
      const t0 = performance.now(),
        um = () => performance.now() - t0 > frist;
      for (const f of tafel) while (!um() && tafelWeiter(f));
      for (let q = 0; q < frist * 20 && !um() && wer.length; q++) {
        const p = dran++ % wer.length;
        if (weiterdenken(kopfAuf(wer[p]))) wer.splice(p, 1);
      }
      if (!a.denkzeit) frist = Math.max(0, frist - (performance.now() - t0));
    }
    function denk(i) {
      const k = kopfAuf(i);
      while (!k.w && !k.fertig) weiterdenken(k);
      const [w, p] = DFBots.fehler(bots[i], k.w[0], k.w[1], Math.random);
      return [w, clamp(p, 0.05, 1), k.w[2]];
    }
    const AUSHOLEN = 11; // Rechenschritte, bis der Finger trifft
    function abflug() {
      s.w = pl.map((_, i) => {
        if (!wirft(i)) return null;
        const w = wunsch[i] || (echt(i) ? null : denk(i));
        if (!w) K[s.v * n + i].st = 3; // verschlafen
        return w && [+w[0].toFixed(4), +tempo(w[1] * WEIT, w[2] ? 1 : 0).toFixed(1), w[2] ? 1 : 0, w[1]];
      });
      K = K.map((c) => (c.st == 1 || c.st == 2 ? Object.assign(F.lang(F.kurz(c)), { i: c.i }) : c)); // mit denselben gerundeten Zahlen rechnen wie alle anderen
      s.ph = "flug";
      s.ft = -AUSHOLEN;
      wait = 0;
      bahn = null;
      a.sync();
    }
    /* Der Flug bis zum Schritt ft. Er folgt allein aus den Korken davor und den Würfen, darum rechnet ihn jedes Gerät selbst,
       auch wer mittendrin dazukommt oder das Rechnen übernimmt. hoer bekommt die Aufpralle. */
    function lauf(ft, hoer) {
      const k = s.nr;
      if (!bahn || bahn.k != k) {
        baueWelt();
        bahn = { k, n: 0, rege: true, K: K.map((c) => ({ ...c, p: [...c.p], q: [...c.q], v: [...c.v], l: [...c.l], w: [...c.w], a: [...c.a] })) };
        bahn.K.forEach(welt.frisch);
        s.w.forEach((w, i) => w && welt.wurf(bahn.K[s.v * n + i], w[0], w[1], w[2], i % 2 ? -1 : 1));
        if (ft > 90) hoer = null; // nachgeholt: ohne Lärm
      }
      while (bahn.n < ft && bahn.rege) {
        bahn.rege = welt.schritt(bahn.K, hoer) && bahn.n < 240 * 7;
        bahn.n++;
      }
      return bahn.K;
    }
    // Zeitlupe: Solange die Korken in der Luft sind, vergeht die Zeit langsamer
    const zeitlupe = (ft) => (calm ? 1 : ft < 0 ? 0.5 : ft < 70 ? 0.3 : ft < 200 ? 0.3 + (ft - 70) * 0.0045 : 1);
    // Punkte aus dem, was liegt. mal(j) = so oft zählt der Platz von j
    function zaehlen(mal) {
      s.ph = "zahl";
      wait = 0;
      s.erg = [];
      for (const c of K)
        if (c.st == 1)
          for (const j of s.da) {
            const p = j == c.i ? 0 : punkte(c, j) * (mal ? mal(j) : 1);
            if (!p) continue;
            s.erg.push([c.i, j, p, Math.round(c.p[0]), Math.round(c.p[2])]);
            s.pk[c.i] += p;
            s.ab[j] += p;
            s.tr[j] -= p;
            while (s.tr[j] <= 0) s.tr[j] += 2 * VOLL; // beide leer: der Wirt stellt zwei neue hin
          }
    }
    function step(dt) {
      if (s.ph == "ziel") {
        zeit -= dt;
        let offen = 0,
          denkt = false;
        denke();
        for (let i = 0; i < n; i++) {
          if (!wirft(i)) s.g[i] = 0;
          else if (!echt(i)) {
            if ((bt[i] -= dt) < 0 && (wunsch[i] || (kopf[i] && kopf[i].fertig))) s.g[i] = 1;
            else denkt = denkt || bt[i] < 0;
          } else if (!wunsch[i]) (s.g[i] = 0), offen++;
        }
        if (!offen && pl.some((_, i) => echt(i)) && !(regel.haelt && regel.haelt(zeit))) zeit = Math.min(zeit, denkt ? 2.5 : 0.8); // alle fertig: kurz Luft, falls einer noch einmal zieht. Langsame Handys lassen ihre Computer noch etwas überlegen
        s.z = Math.max(0, Math.ceil(zeit));
        if (zeit < -0.7) abflug(); // Zugabe für Züge, die noch unterwegs sind
      } else if (s.ph == "flug") {
        s.ft += zeitlupe(s.ft) * dt * 240;
        lauf(Math.floor(s.ft), klang);
        if (bahn.rege) wait = 0;
        else if ((wait += dt) > 0.6) {
          K = bahn.K.map((c) => Object.assign(c, { auf: false }));
          bahn = null;
          s.w = null;
          s.ft = 0;
          regel.nachFlug();
        }
      } else regel.weiter((wait += dt));
    }

    // -------- Szene
    const mat = (c, o) => bar.mat(c, o),
      big = (px) => px + 'px "Lilita One",Impact,sans-serif',
      kurz = (p) => (p.name.match(/[\p{L}\p{N}]/gu) || ["?"]).slice(0, 2).join("");
    // Tisch: dunkler Belag mit den Plätzen, darauf die Felder, Holzrand, Fuß. Alles in einer Gruppe, die beim Schrumpfen kleiner wird
    const tischG = new T.Group(),
      GR = n > 6 ? 2048 : 1024,
      filz = bar.tex(GR, GR, () => {});
    root.add(tischG);
    // Stoff: feine Fasern, die aus der Nähe sichtbar werden und in der Ferne verschwinden, bevor sie flimmern
    function stoff(m) {
      m.onBeforeCompile = (q) => {
        q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vS;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvS = position.xy;");
        q.fragmentShader = q.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
            varying vec2 vS; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`,
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            float fw = max(fwidth(vS.x), fwidth(vS.y)), na = 1. - smoothstep(.06, .3, fw), mi = 1. - smoothstep(.3, 1.2, fw);
            float fa = mix(.5, vn(vec2(vS.x * 9. + vn(vS * 3.) * 4., vS.y * 2.6)) * .5 + vn(vec2(vS.x * 2.4, vS.y * 8. + vn(vS * 2.6) * 4.)) * .5, na), wo = mix(.5, vn(vS * 1.3), mi);
            diffuseColor.rgb *= (.74 + .52 * fa) * (.88 + .24 * wo) * (.92 + .16 * vn(vS * .07));`,
          );
      };
      m.customProgramCacheKey = () => "belag";
      return m;
    }
    function zeichne() {
      const g = filz.image.getContext("2d"),
        FI = TR - 3,
        k = GR / 2 / FI;
      g.setTransform(k, 0, 0, k, GR / 2, GR / 2); // Mitte des Tischs, Einheiten der Szene
      g.fillStyle = "#1d1b1c";
      g.fillRect(-FI, -FI, 2 * FI, 2 * FI);
      const v = g.createRadialGradient(0, 0, FI * 0.1, 0, 0, FI);
      v.addColorStop(0, "rgba(130,112,98,.26)");
      v.addColorStop(0.75, "rgba(60,50,44,.1)");
      v.addColorStop(1, "rgba(0,0,0,.3)");
      g.fillStyle = v;
      g.fillRect(-FI, -FI, 2 * FI, 2 * FI);
      const kreis = (r, c, b, d) => {
        g.beginPath();
        g.arc(0, 0, r, 0, 7);
        g.strokeStyle = c;
        g.lineWidth = b;
        g.setLineDash(d || []);
        g.stroke();
        g.setLineDash([]);
      };
      kreis(FI - 1.7, GELB, 3.4);
      kreis(FI - 1.5, "rgba(90,48,0,.5)", 0.6);
      kreis(FI - 1.5, "#fff0c4", 0.35, [1.3, 0.9]);
      g.textAlign = "center";
      g.textBaseline = "middle";
      const spitze = P.rf - 74 * MASS, // so weit reichen die Felder zur Mitte
        logo = (x, y, w, px) => {
          g.save();
          g.translate(x, y);
          g.rotate(w);
          g.scale(1, 1.2);
          g.font = big(px);
          g.fillStyle = "rgba(0,0,0,.5)";
          g.fillText("Deckelflug", 0.4, 0.8);
          g.fillStyle = GELB;
          g.fillText("Deckelflug", 0, 0);
          g.restore();
        },
        m = s.da.length,
        ichW = ich >= 0 && sitz[ich] >= 0 ? M.w(sitz[ich]) : 0;
      if (spitze > 32) {
        logo(0, 0, -ichW, Math.min(24, spitze * 0.33)); // jeder liest den Schriftzug von seinem Platz aus
        if (spitze > 60) kreis(spitze - 8, GELB, 0.9);
      } else
        for (let j = 0; j < m; j++) {
          // kleiner Tisch: in den Lücken zwischen den Feldern, lesbar für gegenüber
          const w = P.w(j) + Math.PI / m,
            r = m > 4 ? 0 : TR * (m == 2 ? 0.42 : 0.6);
          if (r) logo(Math.sin(w) * r, Math.cos(w) * r, Math.PI - w, m == 2 ? 13 : 9);
        }
      s.da.forEach((i, j) => {
        // Farbiger Saum um die Felder: Das ist der Platz von i
        g.save();
        g.rotate(-P.w(j));
        g.translate(0, P.rf);
        g.scale(MASS, MASS);
        g.translate(0, -88);
        g.beginPath();
        UMRISS.forEach(([x, z], q) => (q ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.closePath();
        g.lineJoin = "round";
        g.strokeStyle = a.COL[i];
        g.lineWidth = 4.2;
        g.stroke();
        for (const q of [-1, 1]) {
          g.beginPath();
          g.arc(q * 11, 88, 8.6, 0, 7);
          g.fillStyle = a.COL[i];
          g.fill();
        }
        g.restore();
        // Startfeld
        g.save();
        g.translate(los[i].x, los[i].z);
        g.beginPath();
        g.arc(0, 0, R + 4, 0, 7);
        g.fillStyle = a.COL[i];
        g.globalAlpha = 0.38;
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = a.COL[i];
        g.lineWidth = 1.3;
        g.stroke();
        g.beginPath();
        g.arc(0, 0, R + 0.7, 0, 7);
        g.strokeStyle = "#f6e6c4";
        g.lineWidth = 0.4;
        g.setLineDash([1.2, 1]);
        g.stroke();
        g.restore();
      });
      filz.needsUpdate = true;
    }
    // Ein Feldersatz in scharf, jeder Platz bekommt denselben
    const feldBild = bar.tex(768, 1207, () => {}),
      felder = new T.InstancedMesh(new T.PlaneGeometry(56, 88), stoff(bar.mat("#fff", { map: feldBild, roughness: 0.9, envMapIntensity: 0.3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), n);
    felder.renderOrder = -2; // unter den weichen Schatten
    felder.receiveShadow = true;
    felder.frustumCulled = false;
    tischG.add(felder);
    const maleFelder = () => (drachen(feldBild.image.getContext("2d"), 768, 1207), (feldBild.needsUpdate = true));
    maleFelder();
    if (document.fonts) document.fonts.load('20px "Lilita One"').then(() => (zeichne(), maleFelder()), () => {}); // prettier-ignore
    const platte = new T.Mesh(new T.BufferGeometry(), stoff(bar.mat("#fff", { map: filz, roughness: 0.94, envMapIntensity: 0.3 })));
    platte.rotation.x = -Math.PI / 2;
    platte.receiveShadow = true;
    tischG.add(platte);
    const holz = bar.tex(512, 512, (g, w, h) => bar.planks(g, w, h, 4, "#6d4227", 77), 3, 3),
      rand = new T.Mesh(new T.BufferGeometry(), bar.mat("#fff", { map: holz, roughness: 0.5, side: T.DoubleSide }));
    rand.castShadow = rand.receiveShadow = true;
    tischG.add(rand);
    // Säule, Fußplatte und Hocker, alles gedrechselt
    const holzD = mat("#4a2a18", { roughness: 0.45 }),
      stahl = mat("#b9b4ac", { metalness: 1, roughness: 0.28 }),
      leder = mat("#5a1a16", { roughness: 0.42, envMapIntensity: 0.9 }),
      saeule = new T.Mesh(new T.BufferGeometry(), holzD);
    saeule.position.y = -125;
    saeule.castShadow = saeule.receiveShadow = true;
    tischG.add(saeule);
    const polster = bar.lathe([[19, -4], [21, -1], [21, 3], [18, 6.5], [10, 8], [0, 8.4]], 40), // prettier-ignore
      gestell = bar.lathe([[17, 0], [16.4, 1.2], [5, 3], [2.4, 6], [2.4, 58], [6, 60]], 28), // prettier-ignore
      hocker = [polster, gestell].map((g, i) => {
        const m = new T.InstancedMesh(g, i ? stahl : leder, n);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        root.add(m);
        return m;
      });
    // Leute, jeder im Hemd seiner Farbe. Auf meinem Platz sitze ich selbst: Beim Zielen sieht man nur die eigene Hand
    const leute = pl.map((_, i) => DFLeute.gast(a, i, { farbe: a.COL[i], w: M.w(i), r: TR, einfach: n > 9 && i != ich, schatten: i == ich || !HANDY }));
    leute.forEach((g) => {
      root.add(g.m.g);
      Object.assign(g, { tut: "schaut", seit: -9, zug: 0, zz: Math.random() * 9, hin: V(), w: 0, r: TR, geht: null });
    });
    // Flaschen, zwei je Platz
    const flaschen = pl.map((_, i) =>
      [0, 1].map((f) => {
        const b = bar.bottle(root);
        b.rotation.y = i + f * 2;
        b.ist = VOLL;
        b.ax = V(1, 0, 0);
        return b;
      }),
    );
    // Wie voll sind die zwei? Die linke wird zuerst leer
    const pegel = (i, f) => clamp(s.tr[i] - (f ? 0 : VOLL), 0, VOLL);
    // Korken: je Spieler ein Instanznetz mit seiner Farbe und zwei Buchstaben. Die Platzhalter tragen die weichen Schatten.
    const probe = bar.cap(0, true), // umgedreht: offene Seite oben, innen die Dichtung
      form = probe.geometry.clone(),
      glanz = probe.material;
    bar.sn.remove(probe);
    const korken = pl.map((p, i) => {
      const m = new T.InstancedMesh(
        form.clone(),
        bar.mat("#fff", {
          metalness: 1,
          roughness: 1,
          metalnessMap: glanz.metalnessMap,
          roughnessMap: glanz.roughnessMap,
          envMapIntensity: 1.1,
          // links Blech, rechts die Dichtung mit zwei Buchstaben
          map: bar.tex(512, 256, (g) => {
            g.fillStyle = a.COL[i];
            g.fillRect(0, 0, 256, 256);
            g.fillStyle = "#e9e4d6";
            g.fillRect(256, 0, 256, 256);
            g.beginPath();
            g.arc(384, 128, 94, 0, 7);
            g.fillStyle = a.COL[i];
            g.fill();
            g.strokeStyle = "rgba(0,0,0,.35)";
            g.lineWidth = 4;
            g.stroke();
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.font = big(104);
            g.lineJoin = "round";
            g.lineWidth = 9;
            g.strokeStyle = "rgba(20,12,8,.55)";
            g.strokeText(kurz(p), 384, 134, 150);
            g.fillStyle = "#fff8e6";
            g.fillText(kurz(p), 384, 134, 150);
          }),
        }),
        2,
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      root.add(m);
      return m;
    });
    const spur = Array.from({ length: 2 * n }, () => {
      const o = new T.Object3D();
      o.scale.setScalar(R / W.R);
      root.add(o);
      bar.blobs.push([o, 7.6, 0.7]);
      return o;
    });
    // Krone schwebt über dem Führenden, sein Platz leuchtet
    const krone = new T.Mesh(new T.CylinderGeometry(12, 9.5, 11, 10, 1, true), bar.mat("#ffc23d", { metalness: 0.9, roughness: 0.25, side: T.DoubleSide, envMapIntensity: 1.2 }));
    {
      const p = krone.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && i % 2) p.setY(i, -1);
      krone.geometry.computeVertexNormals();
    }
    krone.castShadow = true;
    root.add(krone);
    const schein = (c, r0, r1) => {
        const m = new T.Mesh(new T.RingGeometry(r0, r1, 48), new T.MeshBasicMaterial({ color: bar.lin(c), transparent: true, opacity: 0.9, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.12;
        root.add(m);
        return m;
      },
      kreisK = schein("#ffc23d", 1, 2), // leuchtet um die Felder des Führenden, Form siehe unten
      kreisI = schein("#ffffff", R + 2, R + 3.4);
    kreisK.geometry.dispose();
    kreisK.geometry = (() => {
      const g = new T.BufferGeometry(),
        p = [],
        ix = [],
        z0 = 45,
        l = UMRISS.length;
      UMRISS.forEach(([x, z]) => {
        const d = Math.hypot(x, z - z0);
        for (const e of [2, 4.4]) p.push(x * (1 + e / d), -(z0 + (z - z0) * (1 + e / d)), 0);
      });
      for (let i = 0; i < l; i++) {
        const [q, w, e, t] = [2 * i, 2 * i + 1, 2 * ((i + 1) % l), 2 * ((i + 1) % l) + 1];
        ix.push(q, w, e, w, t, e);
      }
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setIndex(ix);
      return g;
    })();
    kreisK.material.side = T.DoubleSide;
    kreisK.rotation.order = "YXZ";
    // Hindernisse: ein Turm aus Bierdeckeln oder ein volles Schnapsglas
    const dinge = [
      () => {
        const g = new T.Group();
        for (let q = 0; q < 5; q++) {
          const m = new T.Mesh(dingF.pappe, dingF.pappeM);
          m.position.set(Math.sin(q * 2.4) * 0.5, 0.75 + q * 1.5, Math.cos(q * 1.9) * 0.5);
          m.rotation.y = q * 1.1;
          m.castShadow = m.receiveShadow = true;
          g.add(m);
        }
        return g;
      },
      () => {
        const g = new T.Group();
        [dingF.glas, dingF.schnaps].forEach((f, q) => {
          const m = new T.Mesh(f, q ? dingF.schnapsM : dingF.glasM);
          m.castShadow = true;
          m.renderOrder = q ? 0 : 1;
          g.add(m);
        });
        return g;
      },
    ];
    let dingF = null, // Formen dafür, erst wenn eins gebraucht wird
      dingK = "";
    const dingM = []; // was gerade auf dem Tisch steht
    function ding(art) {
      dingF = dingF || {
        pappe: new T.CylinderGeometry(DING[0].r, DING[0].r, 1.4, 40),
        pappeM: [
          bar.mat("#d8c7a2", { roughness: 0.9 }),
          bar.mat("#fff", {
            roughness: 0.85,
            map: bar.tex(256, 256, (g) => {
              g.fillStyle = "#efe2c4";
              g.fillRect(0, 0, 256, 256);
              g.translate(128, 128);
              g.strokeStyle = "#b3301f";
              g.lineWidth = 12;
              g.beginPath();
              g.arc(0, 0, 106, 0, 7);
              g.stroke();
              g.fillStyle = "#b3301f";
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.font = big(66);
              g.fillText("Prost", 0, 4);
            }),
          }),
          bar.mat("#cbb890", { roughness: 0.9 }),
        ],
        glas: bar.lathe([[0, 0.1], [3.7, 0.1], [4.1, 0.6], [4.9, 11], [4.5, 11], [3.8, 2.4], [0, 2.2]], 36), // prettier-ignore
        glasM: bar.mat("#eef4f2", { roughness: 0.04, transparent: true, opacity: 0.3, side: T.DoubleSide, envMapIntensity: 1.6, depthWrite: false }),
        schnaps: bar.lathe([[0, 2.3], [3.75, 2.45], [4.3, 8.6], [0, 8.6]], 36), // prettier-ignore
        schnapsM: bar.mat("#c9781a", { roughness: 0.12, envMapIntensity: 0.9 }),
      };
      const o = dinge[art]();
      root.add(o);
      bar.blobs.push([o, DING[art].r + 3.5, 0.7]);
      return o;
    }
    // Szene nach dem Stand decken: Tischgröße, Felder, Flaschen, Hocker. weich = der Tisch schrumpft sichtbar
    let gedeckt = "",
      umbau = null; // { t, r } alter Radius, seit wann
    function decke(weich) {
      const k = s.da.join();
      if (k == gedeckt) return;
      gedeckt = k;
      const r0 = tischG.userData.r || TR,
        FI = TR - 3,
        s0 = 9 + TR * 0.05,
        form = (m, g) => (m.geometry.dispose(), (m.geometry = g));
      tischG.userData.r = TR;
      umbau = weich && !calm && r0 != TR ? { t: 0, r: r0 } : null;
      form(platte, new T.CircleGeometry(FI, 96));
      form(rand, bar.lathe([[FI - 0.4, -0.05], [FI, 0.25], [TR + 5, 0.25], [TR + 7, -0.6], [TR + 7.5, -3], [TR + 6.5, -6], [TR - 6, -7], [0, -7]].map(([r, y]) => [r, y - 0.3]), 120)); // prettier-ignore
      form(saeule, bar.lathe([[TR * 0.46, 0], [TR * 0.46, 3], [TR * 0.42, 6], [s0 * 1.5, 11], [s0, 22], [s0 * 0.86, 50], [s0 * 1.1, 74], [s0 * 0.8, 84], [s0 * 1.3, 104], [s0 * 2.2, 118]], 56)); // prettier-ignore
      zeichne();
      const Mt = new T.Matrix4(),
        Rx = new T.Matrix4().makeRotationX(-Math.PI / 2);
      felder.count = s.da.length;
      s.da.forEach((i, j) => {
        Mt.makeRotationY(P.w(j)).multiply(new T.Matrix4().makeTranslation(0, 0.03, P.rf + (54 - 88) * MASS));
        felder.setMatrixAt(j, Mt.multiply(Rx).scale(v3.set(MASS, MASS, MASS)));
        flaschen[i].forEach((b, f) => {
          const o = P.flasche(j, f);
          b.fx = o.x;
          b.fz = o.z;
          if (!umbau) b.position.set(o.x, 0, o.z);
        });
      });
      felder.instanceMatrix.needsUpdate = true;
      flaschen.forEach((q, i) => q.forEach((b) => (b.visible = sitz[i] >= 0)));
      leute.forEach((g, i) => {
        if (sitz[i] < 0) return;
        g.w0 = g.w;
        g.r0 = g.r;
        if (!umbau) stelle(g, M.w(sitz[i]), TR);
      });
      nachbar = ich < 0 || sitz[ich] < 0 ? -1 : s.da.filter((i) => i != ich).sort((p, q) => weitWeg(p) - weitWeg(q))[0];
      lk = "";
      stuehle();
      bar.tisch(false, TR);
    }
    const stelle = (g, w, r) => g.drehe((g.w = w), (g.r = r)),
      weitWeg = (i) => {
        const o = M.ort(sitz[i], TR + 26);
        return Math.hypot(o.x - los[ich].x, o.z - los[ich].z);
      };
    function stuehle() {
      const m = new T.Matrix4();
      leute.forEach((g, i) => {
        // mein Hocker stünde mitten im Bild
        const da = i != ich && (sitz[i] >= 0 || (g.geht != null && g.geht < 9 && umbau));
        hocker.forEach((h, q) => h.setMatrixAt(i, da ? m.makeTranslation(Math.sin(g.w) * (g.r + 38), q ? -125 : -64, Math.cos(g.w) * (g.r + 38)) : NULL));
      });
      hocker.forEach((h) => (h.instanceMatrix.needsUpdate = true));
    }
    // Flugbahn: Perlen in der Luft zeigen den Anfang des Wegs, der Rest ist Gefühl
    const linie = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: bar.lin("#fff3d8"), transparent: true, opacity: 0.95, depthWrite: false }), 24);
    linie.frustumCulled = false;
    root.add(linie);
    let lk = "",
      lp = [];
    function vorschau(d) {
      const k = [d.w.toFixed(3), d.p.toFixed(3), art, s.nr].join();
      if (k == lk) return lp;
      lk = k;
      lp = [];
      const c = neu(ich),
        q = [],
        L = d.p * WEIT * 0.62;
      baueWelt();
      welt.wurf(c, +d.w.toFixed(4), +tempo(d.p * WEIT, art).toFixed(1), art, ich % 2 ? -1 : 1);
      let weg = 0;
      for (let i = 0; i < 700 && weg < L && welt.schritt([c]); i++) {
        const s1 = ab({ ...c, i: ich });
        if (s1 - weg > 0.9 || !i) q.push([...c.p]);
        weg = Math.max(weg, s1);
      }
      const m = clamp(Math.round(L / 7), 2, 24);
      for (let i = 0; i < m; i++) lp.push(q[Math.min(q.length - 1, Math.round(((i + 1) / m) * (q.length - 1)))]);
      return lp;
    }
    // Namen über den Köpfen und Punkte beim Zählen
    const schild = pl.map((p, i) => {
      if (i == ich) return null;
      const e = document.createElement("div"),
        b = document.createElement("b"),
        m = document.createElement("span");
      m.textContent = p.name;
      e.className = "rname";
      e.style.setProperty("--t", a.COL[i]);
      e.append(m, b);
      if (p.bot) {
        const z = document.createElement("i"); // Zeichen für Computer, auf der Ecke: So wird das Schild am vollen Tisch nicht breiter
        z.textContent = DFBots.ZEICHEN;
        z.style.cssText = "position:absolute;left:-3px;top:-9px;font:12px/14px sans-serif";
        e.prepend(z);
      }
      ui.append(e);
      return { e, b };
    });
    const plus = [];

    // -------- Bedienung
    let art = 0; // 0 Bogen, 1 flach
    const BILD = [
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 18C7 4 15 4 19 15"/><path d="M14.500 13.500 19.300 16 21 10.800"/></svg>Bogen',
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 15h17"/><path d="m15.500 10.500 5 4.500-5 4.500"/><path d="M4 10h6M7 6h3"/></svg>Flach',
      ],
      knopf =
        ich >= 0 &&
        a.button(
          BILD[0],
          () => {
            if (regel.knopf && regel.knopf()) return;
            art = 1 - art;
            snd.tick(0.8);
            buzz(8);
            if (mein && darf() && mein.k == s.nr) (mein.a = art), melde();
          },
          "wurfart",
        );
    if (knopf) knopf.setAttribute("aria-label", "Wurfart wechseln: Bogen oder flach");
    let stufe = 0,
      drag = null,
      mein = null, // {k: Wurf, w, p}
      neuT = 0,
      mt = 0,
      alt = {}, // zuletzt gesehener Stand, daraus werden Geräusche und Meldungen
      ruhe = 0,
      nachbar = -1,
      fk = null;
    const darf = () => s.ph == "ziel" && ich >= 0 && wirft(ich),
      zug = (e) => {
        // Ziehen nach unten schnippt nach vorn. Vorn ist von meinem Platz aus immer die Tischmitte.
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y,
          l = Math.hypot(dx, dy),
          w = M.w(sitz[ich]),
          q = -dx,
          v = dy;
        drag.p = clamp((l - 6) / drag.L, 0, 1);
        // Raster im Finger: Alle zehn Prozent ein kleiner Ruck, wie beim Spannen einer Feder
        const st = Math.floor(drag.p * 10);
        if (st != stufe) (stufe = st), buzz(st == 10 ? 18 : 6), snd.tick(0.15 + drag.p * 0.5);
        if (l > 4) drag.w = Math.atan2(-Math.sin(w) * v + Math.cos(w) * q, -Math.cos(w) * v - Math.sin(w) * q);
      },
      melde = () => {
        neuT = mt;
        a.send({ z: [+mein.w.toFixed(4), +mein.p.toFixed(3), mein.a], k: mein.k });
      },
      loslassen = () => {
        const d = drag;
        drag = null;
        if (!d || d.p < 0.05 || d.w == null || !darf() || d.k != s.nr) return;
        mein = { k: d.k, w: d.w, p: d.p, a: art };
        melde();
        snd.tick(1);
        buzz(12);
      };
    a.on("pointerdown", (e) => {
      if (!darf() && regel.tippt && s.ph == "ziel") regel.tippt(e);
      if (!darf() || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, w: null, k: s.nr, L: clamp(Math.min(innerWidth, innerHeight) * 0.42, 110, 190) };
      try {
        e.target.setPointerCapture(e.pointerId);
      } catch (x) {}
    });
    a.on("pointermove", (e) => drag && e.pointerId == drag.id && zug(e));
    a.on("pointerup", (e) => drag && e.pointerId == drag.id && (zug(e), loslassen()));
    a.on("pointercancel", (e) => drag && e.pointerId == drag.id && (drag = null));
    const Q = new T.Quaternion(),
      Mx = new T.Matrix4(),
      E = V(R / W.R, R / W.R, R / W.R),
      NULL = new T.Matrix4().makeScale(0, 0, 0),
      v2 = V(),
      v3 = V(),
      OBEN = V(0, 1, 0);

    function wechsel() {
      // Übergänge, auf jedem Handy aus dem Stand abgelesen
      const o = alt;
      if (o.ph != s.ph || o.r != s.r || o.nr != s.nr) {
        seitPh = mt;
        if (s.ph == "flug" && o.ph == "ziel") {
          los1 = false;
          drag = null;
          if (ich >= 0 && wirft(ich) && K[s.v * n + ich].st == 3) a.tell("Zu spät!", "Dein Korken bleibt liegen.");
        }
        if ((s.ph == "zahl" || s.ph == "szahl") && o.ph) zeige();
        if (o.ph == "zahl" || o.ph == "szahl") plus.splice(0).forEach((e) => e.e.remove());
        regel.wechsel(o);
      }
      alt = { ph: s.ph, r: s.r, v: s.v, nr: s.nr, zeigt: o.zeigt };
    }
    // Aufpralle aus der Flugrechnung: Töne, Funken, wackelnde Flaschen, erschrockene Gäste
    let los1 = false;
    function klang(was, u, c, o) {
      if (was == "tisch") snd.tick(Math.min(1, u / 170));
      else if (was == "korken") {
        snd.cap(Math.min(1, u / 210));
        if (u > 60) a.puff((c.p[0] + o.p[0]) / 2, c.p[1] + 1, (c.p[2] + o.p[2]) / 2, "funke", Math.min(1.5, u / 170));
      } else if (was == "glas") {
        snd.glass(Math.min(1, u / 230));
        const b = flaschen[o.i][o.f],
          x = c.p[0] - o.x,
          z = c.p[2] - o.z,
          d = Math.hypot(x, z) || 1;
        if (u > 30) {
          b.t = 0;
          b.w = Math.min(0.11, u / 2600);
          b.ax.set(-z / d, 0, x / d);
          if (u > 80) a.puff(c.p[0], c.p[1] + 1, c.p[2], "funke", Math.min(1.3, u / 200));
        }
      } else if (was == "ding") {
        s.hi[o.h] && s.hi[o.h][2] ? snd.glass(Math.min(0.7, u / 300)) : snd.tick(Math.min(1, u / 150));
        if (dingM[o.h]) (dingM[o.h].userData.t = 0), (dingM[o.h].userData.w = Math.min(0.09, u / 3000));
      } else if (was == "leib") {
        a.noise(0.06, 300, 1, 0.3, "bandpass", 140);
        leute[o.i].schreck = 1.2;
      } else if (was == "boden") {
        snd.floor(Math.min(1, u / 480));
        a.puff(c.p[0], bar.FL + 1, c.p[2], "staub", 0.7);
      }
      if (c.i == ich && u > 40) buzz(10);
    }
    function zeige() {
      s.erg.forEach(([i, j, p, x, z]) => {
        const e = document.createElement("div");
        e.className = "rplus";
        e.style.setProperty("--t", a.COL[i]);
        e.textContent = "+" + p;
        ui.append(e);
        plus.push({ e, x, z });
      });
      s.da.forEach((i) => {
        const g = leute[i],
          p = s.erg.some((q) => q[0] == i),
          t = s.erg.some((q) => q[1] == i);
        if (s.ph != "zahl" && !wirft(i)) return;
        g.tut = t && s.ph == "zahl" ? "trinkt" : p ? "jubelt" : "aergert";
        g.trinkt = flaschen[i].find((b) => b.ist > 0.3) || flaschen[i][1];
        g.seit = mt + (g.tut == "trinkt" ? 0.2 : Math.random() * 0.35);
      });
      const p = s.erg.filter((q) => q[0] == ich).reduce((m, q) => m + q[2], 0),
        t = s.erg.filter((q) => q[1] == ich).reduce((m, q) => m + q[2], 0);
      regel.gezaehlt(p, t);
      if (ich < 0 || sitz[ich] < 0) return;
      if (p) snd.good();
      else if (t) snd.plop();
      buzz(t ? [30, 40, 30] : 15);
    }
    function rueck(dt) {
      if (!umbau) return;
      const e = ease(Math.min(1, (umbau.t += dt) / 1.6)),
        k = umbau.r / TR;
      tischG.scale.set(k + (1 - k) * e, 1, k + (1 - k) * e);
      s.da.forEach((i, j) => {
        const g = leute[i],
          w = M.w(j) - g.w0;
        stelle(g, g.w0 + Math.atan2(Math.sin(w), Math.cos(w)) * e, g.r0 + (TR - g.r0) * e);
      });
      if (umbau.t >= 1.6) umbau = null;
      stuehle();
    }
    // Aus welcher Richtung schaue ich? Wer raus ist, behält seine Seite; null = Zuschauer
    let meinW = null;
    const blickW = () => (ich < 0 ? null : (meinW = sitz[ich] >= 0 ? M.w(sitz[ich]) : (meinW ?? (regel.platzWar ? regel.platzWar(ich) : 0))));

    /* Das bekommt die Spielart in die Hand */
    const t = {
      a,
      n,
      pl,
      ich,
      echt,
      punkte,
      wurf,
      zaehlen,
      get s() {
        return s;
      },
      get K() {
        return K;
      },
      get P() {
        return P;
      },
      get los() {
        return los;
      },
      get mt() {
        return mt;
      },
      sitzt: (i) => sitz[i] >= 0,
      ding,
      // Rechner: neue Tischrunde, alle Korken weg
      platz(da) {
        s.da = da;
        setze();
        K = frisch();
      },
      phase(ph) {
        s.ph = ph;
        wait = 0;
      },
    };
    const regel = spielart(t),
      wirft = (i) => sitz[i] >= 0 && (!regel.wirft || regel.wirft(i));
    Object.assign(s, regel.neu);
    K = frisch();
    decke(false);
    return {
      start() {
        wurf(0);
        a.sync();
      },
      step,
      input(id, m) {
        const i = pl.findIndex((p) => p.id == id),
          [w, p, f] = m.z || [];
        if (i >= 0 && regel.eingabe && !m.z) return regel.eingabe(i, m);
        if (i < 0 || s.ph != "ziel" || m.k != s.nr || !wirft(i) || !Number.isFinite(w) || !Number.isFinite(p)) return;
        wunsch[i] = [w, clamp(p, 0, 1), f ? 1 : 0];
        s.g[i] = 1;
      },
      // Liegende Korken als kurze Zahlenreihe, bereite und verschwundene nur als 0 oder 3
      state: () => ({ ...s, ft: undefined, k: K.map((c) => (c.st == 1 || c.st == 2 ? F.kurz(c) : c.st)) }),
      nums: () => [s.ft],
      load(q, p) {
        const { k, ...r } = q;
        if (r.ph != s.ph || r.nr != s.nr) (wunsch = {}), (kopf = {}), (wait = 0), (bt = pl.map(() => 1 + Math.random() * 3));
        const um = r.da.join() != s.da.join();
        s = r;
        if (um) setze();
        decke(!!alt.ph); // wer gerade erst dazukommt, sieht gleich den kleinen Tisch
        s.ft = p[0];
        zeit = s.z;
        K = k.map((c, i) => (Array.isArray(c) ? Object.assign(F.lang(c), { i: i % n }) : Object.assign(neu(i % n), { st: c })));
      },
      draw(dt, p) {
        mt += dt;
        frist = a.denkzeit || clamp(dt * 125, 2, 6);
        decke(!!alt.ph);
        wechsel();
        rueck(dt);
        // Zeit ist um, der Finger liegt noch auf dem Glas: so abschicken, wie er steht
        if (drag && (s.z <= 0 || drag.k != s.nr)) loslassen();
        // Kam mein Zug nicht an (Funkloch, neuer Rechner)? Noch einmal schicken
        if (mein && darf() && mein.k == s.nr && !s.g[ich] && mt - neuT > 1.2) melde();
        const flug = s.ph == "flug" && !!s.w,
          ft = flug ? p[0] : -99,
          Z = flug ? lauf(Math.max(0, Math.floor(ft)), klang) : K,
          mich = ich >= 0 ? Z[s.v * n + ich] : null,
          w0 = blickW();
        if (!flug && s.ph != "flug" && !a.boss()) bahn = null;
        if (flug && ft >= 0 && !los1) {
          los1 = true;
          const w = ich >= 0 && s.w[ich];
          snd.flick(w ? 0.4 + w[3] * 0.6 : 0.5);
          for (let i = 1; i < Math.min(4, n); i++) setTimeout(() => snd.flick(0.3 + Math.random() * 0.3), i * 40);
          if (w) buzz(22);
        }
        const zielt = drag && drag.w != null ? drag : mein && darf() && mein.k == s.nr ? mein : null;
        Z.forEach((c, j) => {
          const o = spur[j],
            i = c.i;
          o.visible = c.st < 3;
          o.position.set(c.p[0], c.p[1] - H / 2, c.p[2]); // der weiche Schatten
          o.updateMatrixWorld();
          Q.set(c.q[0], c.q[1], c.q[2], c.q[3]);
          v3.set(c.p[0] - (c.a[0] * H) / 2, c.p[1] - (c.a[1] * H) / 2, c.p[2] - (c.a[2] * H) / 2);
          if (o.visible && (c.st == 0 || (flug && ft < 0 && j == s.v * n + i))) {
            Q.setFromAxisAngle(OBEN, M.w(sitz[i])); // jeder liest seine Buchstaben
            // Der gespannte Finger zieht den Korken ein Stück mit
            const d = i == ich ? zielt || (flug && s.w[i] ? { w: s.w[i][0], p: s.w[i][3] } : null) : null;
            if (d) v3.x -= Math.sin(d.w) * d.p * 2.6, (v3.z -= Math.cos(d.w) * d.p * 2.6);
          }
          korken[i].setMatrixAt(j < n ? 0 : 1, o.visible ? Mx.compose(v3, Q, E) : NULL);
        });
        korken.forEach((m) => (m.instanceMatrix.needsUpdate = true));
        // Leute
        leute.forEach((g, i) => {
          if (sitz[i] < 0 || (regel.geht && regel.geht(i))) {
            // steht auf und geht
            if (g.geht == null) g.geht = sitz[i] < 0 && !alt.zeigt ? 99 : 0;
            g.geht += dt;
            g.weg = g.geht > 4.6;
            if (!g.weg) g.geh(dt, mt, g.geht);
            return;
          }
          g.geht = null;
          g.weg = false;
          const c = Z[s.v * n + i],
            w = s.w && s.w[i],
            ph = s.ph;
          g.schreck = Math.max(0, (g.schreck || 0) - dt);
          if (wirft(i) && (ph == "ziel" || (flug && ft < 220 && w))) {
            const eig = i == ich ? zielt : null,
              z = eig ? eig.p : flug && w ? w[3] : s.g[i] ? 0.6 : 0.12 + 0.3 * Math.max(0, Math.sin(mt * 0.9 + g.zz));
            g.zug += (z - g.zug) * (1 - Math.exp(-dt * (i == ich ? 22 : 6)));
            const u = flug && w ? w[0] : eig ? eig.w : g.w + Math.PI + (i == ich ? 0 : 0.5 * Math.sin(mt * 0.37 + g.zz));
            g.uw = g.uw == null ? u : g.uw + Math.atan2(Math.sin(u - g.uw), Math.cos(u - g.uw)) * (1 - Math.exp(-dt * (i == ich || flug ? 26 : 4)));
            g.hin.set(Math.sin(g.uw), 0, Math.cos(g.uw));
            g.tut = "zielt";
          } else if (regel.jubelt && regel.jubelt(i)) g.tut != "jubelt" && ((g.tut = "jubelt"), (g.seit = mt));
          else if (ph != "zahl" && ph != "szahl") g.tut = "schaut";
          const sch = flug ? (ft + AUSHOLEN) / 240 : -1,
            eigen = c && c.st < 3 && (flug || Math.sin(mt * 0.6 + g.zz) > 0),
            m = s.da.length,
            nb = leute[s.da[(sitz[i] + 1 + (Math.floor(mt / 3 + g.zz) % Math.max(1, m - 1))) % m]],
            nv = leute[s.da[(sitz[i] + 1) % m]];
          g.bewege(dt, mt, {
            tut: g.tut,
            seit: g.seit,
            zug: g.zug,
            hin: g.hin,
            R,
            korken: los[i],
            schnipp: sch,
            spannung: flug ? 0.7 : 0,
            flasche: g.trinkt,
            frei: i == ich ? null : w0 == null ? 0 : clamp((Math.cos(g.w - w0) + 0.15) / 0.6, 0, 1),
            // Beim Zielen heben alle immer wieder den Kopf und mustern die anderen
            blick: g.tut == "zielt" && !flug && i != ich && Math.sin(mt * 0.8 + g.zz * 3) > -0.35 && m > 1 ? (nb == g ? nv : nb).m.mouth().add(V(0, 9, 0)) : g.tut == "zielt" && !flug ? V(los[i].x + g.hin.x * 60, 0, los[i].z + g.hin.z * 60) : eigen ? V(c.p[0], Math.max(-20, c.p[1]), c.p[2]) : m > 1 && nb != g ? nb.m.mouth().add(V(0, 7, 0)) : V(0, 0, 0),
          });
        });
        flaschen.forEach((q, i) => {
          if (sitz[i] < 0) return;
          q.forEach((b, f) => {
            const z = pegel(i, f),
              g = leute[i];
            b.ist += (z - b.ist) * Math.min(1, dt * (z > b.ist ? 9 : b.hand || g.tut != "trinkt" || mt - g.seit > 3 ? 2.5 : 0));
            b.fill(b.ist / VOLL);
            b.t += dt;
            if (b.hand) g.halte(b);
            else {
              const k = 1 - Math.exp(-dt * (umbau ? 4 : 14));
              b.position.lerp(v3.set(b.fx, 0, b.fz), k);
              b.quaternion.setFromAxisAngle(b.ax, b.t < 2 && !calm ? b.w * Math.exp(-b.t * 3.2) * Math.sin(b.t * 24) : 0);
            }
            if (s.ph != "zahl") b.hand = null;
          });
        });
        // Hindernisse
        const dk = JSON.stringify(s.hi);
        if (dk != dingK) {
          const vor = dingK ? JSON.parse(dingK).length : 0;
          dingK = dk;
          dingM.splice(0).forEach((o) => root.remove(o));
          s.hi.forEach(([x, z, art], j) => {
            const o = ding(art);
            o.position.set(x, 0, z);
            o.userData = { t: 9, w: 0, neu: j >= vor && alt.zeigt ? -0.09 * (j - vor) : 9 };
            dingM.push(o);
          });
        }
        dingM.forEach((o) => {
          const u = o.userData;
          if (u.neu < 9) {
            const f = Math.max(0, 1 - Math.max(0, u.neu) / 0.3); // fällt das letzte Stück auf den Tisch
            o.position.y = calm ? 0 : 16 * f * f;
            o.visible = u.neu >= 0;
            if (u.neu < 0.3 && (u.neu += dt) >= 0.3) snd.tick(0.5);
            else if (u.neu >= 0.3) (u.neu = 9), (o.position.y = 0);
          }
          u.t += dt;
          o.rotation.z = u.t < 1.5 && !calm ? u.w * Math.exp(-u.t * 5) * Math.sin(u.t * 34) : 0;
        });
        // Krone
        const kr = s.kr ?? -1;
        krone.visible = kr >= 0 && kr != ich;
        kreisK.visible = kr >= 0;
        if (kr >= 0) {
          krone.position.copy(leute[kr].m.mouth());
          krone.position.y += 34 + Math.sin(mt * 2) * 1.2;
          krone.rotation.y = mt * 0.6;
          kreisK.position.set(Math.sin(P.w(sitz[kr])) * (P.rf - 88 * MASS), 0.1, Math.cos(P.w(sitz[kr])) * (P.rf - 88 * MASS));
          kreisK.rotation.y = P.w(sitz[kr]);
          kreisK.scale.set(MASS, MASS, MASS);
          kreisK.material.opacity = 0.65 + 0.35 * Math.sin(mt * 3);
        }
        // Mein Korken pulst, bis ich gezogen habe; danach steht die Ziellinie
        const fest = mein && darf() && mein.k == s.nr ? mein : null,
          d = drag && drag.w != null && drag.p > 0.02 ? drag : fest;
        kreisI.visible = darf() && !d;
        if (kreisI.visible) {
          kreisI.position.x = los[ich].x;
          kreisI.position.z = los[ich].z;
          kreisI.scale.setScalar(1 + 0.18 * (0.5 + 0.5 * Math.sin(mt * 5)));
        }
        linie.visible = !!d && darf();
        if (linie.visible) {
          const q = vorschau(d);
          q.forEach((o, i) => {
            const k = (1.15 - (0.75 * i) / q.length) * (TR > 130 && !drag ? 1.5 : 1);
            linie.setMatrixAt(i, Mx.makeScale(k, k, k).setPosition(o[0], Math.max(0.6, o[1]), o[2]));
          });
          linie.count = q.length;
          linie.material.color.setRGB(1, 0.86 - d.p * 0.62, 0.6 - d.p * 0.55); // je fester, desto röter
          linie.instanceMatrix.needsUpdate = true;
          linie.material.opacity = drag ? 0.95 : 0.6;
        }
        // Schilder
        const nahe = !!drag || flug;
        document.body.classList.toggle("nahdran", nahe); // Meldungen aus dem Bild
        if (knopf) {
          const kb = (regel.knopfBild && regel.knopfBild()) || (darf() ? BILD[art] : "");
          knopf.hidden = !kb;
          if (kb && knopf.bild != kb) knopf.innerHTML = knopf.bild = kb;
        }
        schild.forEach((q, i) => {
          if (!q) return;
          q.e.style.display = sitz[i] < 0 ? "none" : "";
          if (sitz[i] < 0) return;
          const g = leute[i],
            o = { x: Math.sin(g.w) * (g.r + 33), z: Math.cos(g.w) * (g.r + 33) },
            c = a.proj(v3.set(o.x, 74, o.z)),
            hinten = v2.copy(v3.set(o.x, 74, o.z)).sub(bar.cam.position).dot(bar.cam.getWorldDirection(v3)) < 20,
            t = String(s.pk[i]) + (s.ph == "ziel" && s.g[i] ? " ✓" : "");
          if (q.t != t) {
            q.b.textContent = q.t = t;
            q.w = q.e.offsetWidth / 2 + 4; // damit am Rand nichts abgeschnitten wird
          }
          q.e.style.transform = `translate(-50%,-100%) translate(${clamp(c.x, q.w, innerWidth - q.w).toFixed(1)}px,${Math.max(66, c.y).toFixed(1)}px)`;
          q.e.style.visibility = hinten || nahe || g.geht > 0.8 ? "hidden" : ""; // beim Zielen und Fliegen stören Schilder
          q.e.classList.toggle("off", !pl[i].bot && !a.here(pl[i].id));
          q.e.classList.toggle("kr", regel.marke ? regel.marke(i) : i == kr);
        });
        plus.forEach((q) => {
          const c = a.proj(v3.set(q.x, 6, q.z));
          q.e.style.transform = `translate(-50%,-50%) translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
        });
        a.hud(regel.hud());
        const tr = s.da.filter(wirft),
          da = tr.filter((i) => s.g[i]).length;
        a.tip(
          s.ph != "ziel"
            ? regel.tip
              ? regel.tip()
              : ""
            : drag
              ? `Loslassen zum Schnippen, noch ${s.z} s`
              : fest
                ? `Steht! ${da} von ${tr.length} sind fertig` + (s.z > 1 ? `, noch ${s.z} s` : "")
                : darf()
                  ? `${regel.wurfname()}: zurückziehen, noch ${s.z} s`
                  : (regel.tip && regel.tip()) || `Alle zielen, noch ${s.z} s`,
        );
        if (regel.male) regel.male(dt);
        /* Kamera. Überblick: über meinem Platz, der ganze Tisch passt ins Bild. Beim Ziehen hinter die eigene Hand,
           beim Flug dem eigenen Korken nach, danach zurück in den Überblick. */
        const as = innerWidth / innerHeight,
          fov = as < 1 ? 70 : 50,
          tv = Math.tan((fov * Math.PI) / 360),
          raus = ich >= 0 && sitz[ich] < 0, // steht hinter den anderen und schaut steiler auf den Tisch
          hoch = raus ? 1.2 : as < 1 ? 0.96 : 0.74, // Blickwinkel von oben
          ab1 = Math.max((TR + 4) / (tv * as), (TR * Math.sin(hoch) + 40) / (tv * (as < 1 ? 0.9 : 0.8))),
          w = w0 ?? (calm ? 0.4 : mt * 0.05);
        let O = V(Math.sin(w) * Math.cos(hoch) * ab1, Math.sin(hoch) * ab1, Math.cos(w) * Math.cos(hoch) * ab1),
          L = V(0, 0, 0),
          zoom = fov,
          rate = 4,
          fern = false;
        const ziele = !!drag && drag.w != null,
          fliegt = flug && mich && s.w[ich] && !calm;
        if (ziele || (fliegt && ft < 4)) {
          const u = ziele ? drag.w : s.w[ich][0],
            te = ziele ? drag.p : s.w[ich][3],
            dx = Math.sin(u),
            dz = Math.cos(u),
            m = 5 + te * 3;
          O = V(los[ich].x - dx * 60 - dz * (9 - m), 74 + te * 6, los[ich].z - dz * 60 + dx * (9 - m)); // hoch genug, dass man die Zahlen in den Feldern liest
          L = V(los[ich].x + dx * 62, 0, los[ich].z + dz * 62);
          zoom = (as < 1 ? 68 : 62) - te * 6;
          rate = ziele ? 6 : 9;
          fern = true;
          fk = null;
        } else if (fliegt && (bahn.rege || mt - ruhe < 0.5) && mich.st < 3 && !(mich.st == 2 && mich.p[1] < -60)) {
          // hinterher: tief, knapp hinter dem Korken, der Blick schon etwas voraus
          const [x, y, z] = mich.p,
            v = Math.hypot(mich.v[0], mich.v[2]);
          if (bahn.rege) ruhe = mt;
          fk = fk || { x: Math.sin(s.w[ich][0]), z: Math.cos(s.w[ich][0]) };
          const h = 15 + Math.max(0, y) * 0.55 + 16 * (1 - Math.min(1, v / 160)),
            b = 38 + 14 * (1 - Math.min(1, v / 160));
          O = V(x - fk.x * b + fk.z * 7, h, z - fk.z * b - fk.x * 7);
          L = V(x + fk.x * 14, Math.max(0, y * 0.8), z + fk.z * 14);
          zoom = 62;
          rate = 9;
          fern = true;
        }
        // Von mir selbst sieht man nur den Arm. Durch andere fährt die Kamera nicht hindurch, sie verschwinden kurz
        const C = bar.cam.position,
          eng = s.da.length > 10 && ich >= 0 && (ziele || (fliegt && ft < 60)) ? nachbar : -1; // am vollen Tisch läge sein Arm vor meinem Korken
        leute.forEach((g, i) => {
          const an = C.y > 84 || Math.hypot(C.x - g.m.g.position.x, C.z - g.m.g.position.z) > 38;
          g.m.fp(i == ich && g.geht == null);
          if (g.geht != null) g.m.g.visible = !g.weg && an;
          else if (i == ich) g.m.g.visible = g.tut == "trinkt" || Math.hypot(C.x - los[i].x, C.y, C.z - los[i].z) < 130; // von weitem sähe man einen abgeschnittenen Ärmel
          else g.m.g.visible = i != eng && an;
        });
        bar.sn.fog.near = ab1 + TR * 1.3;
        bar.sn.fog.far = bar.sn.fog.near + 770;
        a.cam({ P: O, L, zoom: zoom / (as < 1 ? 1 : 0.81), rate, o: as < 1 ? 0.02 : fern ? 0 : 0.05 });
        alt.zeigt = true;
      },
      end() {
        document.body.classList.remove("nahdran");
        for (const o of Object.values(dingF || {}).flat()) o.map && o.map.dispose(), o.dispose(); // hängt nicht immer in der Szene
        bar.sn.fog.near = 330;
        bar.sn.fog.far = 1100;
        leute.forEach((g) => (g.m.fp(false), g.m.schuhSchatten(), (g.m.g.visible = true), root.remove(g.m.g))); // bleiben im Vorrat
      },
    };
  }
  return { plan, baue, ueberlege, uhr: (g) => g, R, DING, MASS };
})();
if (typeof module != "undefined") module.exports = DFRundtisch;
