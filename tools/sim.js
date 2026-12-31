/* Läuft im Spiel-Scope (Game.js() oder tools/node.js): Schüsse und ganze Partien ohne Bild simulieren. */
window.SIM = (() => {
  const DT = 1 / 480,
    rnd = Math.random,
    ga = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());
  const land = () => (lande(), (trans = null));
  // spult bis zum Ende des Schusses; chk prüft jeden Teilschritt
  function fly(chk) {
    let n = 0;
    acc = 0;
    const T = t;
    for (; n < 480 * 12; n++) {
      t += DT;
      const m = step(DT);
      chk && chk();
      if (!m) break;
    }
    return { n, s: t - T };
  }
  function fire(a, p, sx = 0, sy = 0) {
    setSpin(sx, sy);
    shoot(a, p);
    launch();
  }
  const over = (r = 0.02) => {
    const e = [];
    caps.forEach((c, i) => {
      if (![c.x, c.y, c.z, c.vx, c.vy, c.vz, c.a, c.rx, c.tl].every(Number.isFinite)) e.push("NaN");
      if (c.st != "go" || c.cup) return;
      [0, 1].forEach((k) =>
        [0, 1].forEach((j) => {
          const d = Math.hypot(c.x - DFFeld.flasche(k, j).x, c.z - DFFeld.flasche(k, j).z) - W.BR - W.R;
          if (d < -r) e.push("Flasche " + d.toFixed(2));
        }),
      );
      G.obs.forEach((o) => {
        const d = Math.hypot(c.x - o.x, c.z - o.z) - o.r - W.R;
        if (o.k == "glas" && c.y < 9.4 && d < -r) e.push("Glas " + d.toFixed(2));
      });
      caps.forEach((b, j) => {
        if (j <= i || b.st != "go" || b.cup || Math.abs(b.y - c.y) > 1.2) return;
        const d = Math.hypot(c.x - b.x, c.z - b.z) - 2 * W.R;
        if (d < -r) e.push("Korken " + d.toFixed(2));
      });
    });
    return e;
  };
  // n zufällige Schüsse, reihum alle Ereignisse
  function fuzz(n) {
    const er = {},
      st = { shots: 0, max: 0, sum: 0, cup: 0, fall: 0, stop: 0, edge: 0 },
      bad = (m, i) => ((er[m] = er[m] || { n: 0, first: i }), er[m].n++),
      ev = ["", ...Object.keys(EV)];
    for (let i = 0; i < n; ) {
      S.mode = 1;
      S.lvl = 1 + (i % 2);
      S.extras = true;
      newGame();
      ziehen(rnd() < 0.5 ? 0 : 1);
      neueRunde();
      land();
      G.ev = ev[((i / 4) | 0) % ev.length];
      G.obs = table(G.ev);
      G.wind = rnd() < 0.5 ? 1 : -1;
      // bis zu vier Schüsse; wer leergeräumt ist, setzt aus
      for (let j = 0; j < 4 && G.akt == "ziel"; j++, i++) {
        land();
        cur = caps[G.dran.korken[(rnd() * G.dran.korken.length) | 0]];
        const ort = inEcke((G.dran.ecke ? 1 : -1) * (12 + rnd() * 22), (team() ? -1 : 1) * (82 + rnd() * 22));
        if (frei(ort, cur)) Object.assign(cur, ort, { y: 0, rx: 0 });
        const foe = caps.filter((c) => c != cur && c.st == "go" && c.z * cur.z < 0)[0],
          m = team() ? Math.PI / 2 : -Math.PI / 2,
          aim = foe && rnd() < 0.4 ? Math.atan2(foe.z - cur.z, foe.x - cur.x) : rnd() < 0.5 ? m + (rnd() * 2 - 1) : Math.atan2((team() ? 1 : -1) * W.GZ - cur.z, (rnd() * 2 - 1) * 25 - cur.x);
        for (let w = 0.3 + rnd() * 3; w > 0; w -= 1 / 60) (t += 1 / 60), drift(1 / 60);
        const q0 = over();
        if (q0.length) bad("beim Zielen: " + q0[0].split(" ")[0], i);
        fire(aim, rnd() < 0.3 ? 1 : rnd(), rnd() < 0.5 ? 0 : rnd() * 2 - 1, rnd() < 0.5 ? 0 : rnd() * 2 - 1);
        const old = caps.map((c) => [c.x, c.z]);
        const r = fly(() => {
          const e = over(0.12);
          if (e.length) bad("unterwegs: " + e[0].split(" ")[0], i);
          caps.forEach((c, q) => {
            if (c.st == "go" && Math.hypot(c.x - old[q][0], c.z - old[q][1]) > 2) bad("Sprung", i), (er.info = [G.ev, q, shot.p, c.k, c.x, c.y, c.z, c.vx, c.vz, ...old[q], ...caps.map((c) => [c.st, c.x, c.y, c.z])]);
            old[q] = [c.x, c.z];
          });
        });
        st.shots++;
        st.sum += r.s;
        st.max = Math.max(st.max, r.s);
        if (r.s > 8.9) st.stop++;
        if (r.n >= 480 * 12) bad("endlos", i);
        over().forEach((m) => bad("am Ende: " + m.split(" ")[0], i));
        if (caps.length != 4 || new Set(caps.map((c) => c.m)).size != 4) bad("Korkenzahl", i);
        caps.forEach((c) => {
          if (!["go", "fall"].includes(c.st)) bad("Zustand " + c.st, i);
          if (Math.abs(c.x) > 381 || Math.abs(c.z) > 331 || c.y < bar.FL - 0.1) bad("weg", i);
          if (c.st == "fall" && c.y > bar.FL + 0.1) bad("schwebt", i);
          if (c.st == "go" && !c.cup && Math.abs(c.y - ground(c)) > 0.05) bad("Höhe", i);
          st.cup += c == shot.c && !!c.cup;
          st.fall += c == shot.c && c.st == "fall";
          st.edge += c == shot.c && c.st == "go" && !!c.rx;
        });
        try {
          DFRegeln.werte(G.r, korken(), DFFeld.wert).korken.forEach((q, n) => q && caps[n].cup && bad("Korken im Glas zählt", i));
        } catch (e) {
          bad("Regeln: " + e.message, i);
        }
        weiter1();
      }
    }
    st.avg = +(st.sum / st.shots).toFixed(2);
    return { st, er };
  }
  // Spielermodelle: Streuung Winkel (rad) und Kraft (Anteil), Ziel z, raeumt = wie oft er einen Korken von der eigenen Seite schießt
  const P = {
    anf: { a: 0.09, p: 0.17, z: 55, raeumt: 0 },
    mit: { a: 0.045, p: 0.09, z: 64, raeumt: 0.35 },
    gut: { a: 0.027, p: 0.055, z: 71, raeumt: 0.6 },
    sehr: { a: 0.014, p: 0.03, z: 73, raeumt: 0.8 },
  };
  function aimHuman(m) {
    const k = team(),
      s = k ? -1 : 1,
      e = caps.filter((c) => c != cur && liegt(c)?.seite == k).sort((a, b) => liegt(b).wert - liegt(a).wert)[0],
      way = e && rnd() < m.raeumt ? lanes(e, cur)[0] : null;
    let X = 0,
      Z = -s * m.z,
      p,
      sy = 0;
    if (way) {
      cur.x = way.x;
      cur.z = way.z;
      X = e.x;
      Z = e.z;
      p = 0.75;
      sy = -0.8;
    } else {
      // Gute Spieler zielen auf die Theke, wenn beim Gegner schon viel getrunken ist
      if (m.p < 0.06 && DFRegeln.rest(G.r, 1 - k) < 7 && rnd() < 0.5) Z = -s * W.GZ;
      p = (Math.hypot(X - cur.x, Z - cur.z) / MAXD) * (G.ev == "nass" ? 0.65 : 1);
    }
    const a = front(Math.atan2(Z - cur.z, X - cur.x) + (G.ev == "zug" && m.a < 0.06 ? -G.wind * s * 0.1 : 0));
    return [front(a + ga() * m.a * (G.ev == "dreh" ? 1.3 : 1) + sway() * 0.5), clamp(p * (1 + ga() * m.p), 0.05, 1), 0, sy];
  }
  // Ganze Partie. A0, B0 = Spielermodell oder "ki"; lvl = Stärke des Computers
  function match(A0, B0, lvl = 1, mode = 1, extras = false) {
    S.mode = mode;
    S.lvl = 1;
    // lvl = 1 bis 4 oder je Team ein Name aus bots.js
    probe = [0, 1].map((k) => { const l = [].concat(lvl), q = l[k] ?? l[0]; return DFBots.von(typeof q == "string" ? { bot: q } : { bot: true, name: "", st: q }); });
    S.extras = extras;
    const A = [A0, B0],
      o = { r: 0, w: 0, schuss: 0, theke: 0, joker: 0, zusatz: 0, raus: 0, aus: 0, wende: 0, T: 0, ok: 0, f: [0, 0, 0, 0, 0] };
    let vorn = 0;
    newGame();
    ziehen(rnd() < 0.5 ? 0 : 1);
    neueRunde();
    o.T = 8;
    for (let n = 0; G.akt != "ende" && n < 2000; n++) {
      if (G.akt == "ziel") {
        land();
        if (A[team()] == "ki") {
          aiT = 0;
          for (let i = 0; i < 4000 && phase == "aim"; i++) {
            t += 1 / 60;
            acc = 0;
            land();
            drift(1 / 60);
            ai();
          }
          if (phase == "aim") throw new Error("KI hängt");
          launch();
        } else fire(...aimHuman(P[A[team()]]));
        const c = shot.c;
        o.schuss++;
        o.T += fly().s + 0.9 + 1.5 + 7; // Nachlauf, Kamerafahrt, Zielen
        if (shot.was.some((c) => !onMat(c) || c.st == "fall")) o.raus++;
        const l = liegt(c);
        o.f[l && l.seite != shot.k ? l.wert : 0]++;
        settle();
        if (G.akt != "ziel" && G.akt == "wertung") o.aus += 4 - G.r.schuss;
      } else if (G.akt == "wertung") {
        const w = G.w;
        if (!w.zusatz && (w.theke[0] || w.theke[1])) o.theke++;
        o.T += 5;
        const will = [0, 1].map((k) => DFRegeln.kiJoker(G.r, w, k));
        for (const k of [0, 1])
          if (will[k]) ({ G: G.r, wertung: G.w } = DFRegeln.joker(G.r, G.w, k)), o.joker++, (o.T += 3.2);
        const e = DFRegeln.trinke(G.r, G.w);
        e.ablauf.forEach((a) => (o.T += DAUER(a)));
        if (e.ablauf.length) o.T += 3; // Verteilen
        o.zusatz += e.zusatz;
        G.r = e.G;
        const d = Math.sign(DFRegeln.rest(G.r, 0) - DFRegeln.rest(G.r, 1));
        if (d && vorn && d != vorn) o.wende++;
        if (d) vorn = d;
        danach();
      } else throw new Error("unerwartet: " + G.akt);
    }
    o.ok = +(G.akt == "ende");
    o.r = G.r.runde + 1;
    o.w = G.r.sieger == 0 ? 1 : 0;
    return o;
  }
  // Mittelwerte vieler Partien; f = Anteil der Schüsse, die nach dem Schuss in Feld 1, 2, 3 und Theke liegen
  function series(A, B, lvl, n, mode, extras) {
    const o = {},
      rs = [],
      f = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const m = match(A, B, lvl, mode, extras);
      m.f.forEach((v, j) => (f[j] += v));
      delete m.f;
      for (const k in m) o[k] = (o[k] || 0) + m[k] / n;
      rs.push(m.T / 60);
    }
    rs.sort((a, b) => a - b);
    for (const k in o) o[k] = +o[k].toFixed(2);
    const S1 = f.reduce((a, b) => a + b);
    o.f = f.slice(1).map((v) => +(v / S1).toFixed(3));
    o.min = +(o.T / 60).toFixed(1);
    o.min10 = +rs[(n * 0.1) | 0].toFixed(1);
    o.min90 = +rs[(n * 0.9) | 0].toFixed(1);
    delete o.T;
    return o;
  }
  return { aim: aimHuman, fuzz, match, series, fire, fly, land, over, P };
})();
0;
