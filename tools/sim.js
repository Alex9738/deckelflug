/* Läuft im Spiel-Scope (Game.js() oder tools/node.js): Schüsse und ganze Partien ohne Bild simulieren. */
window.SIM = (() => {
  const DT = 1 / 480,
    rnd = Math.random,
    ga = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());
  const land = () =>
    caps.forEach((c) => {
      if (c.st == "fly") (c.st = c == cur ? "spot" : "tray"), (c.y = c.fly.Y);
    });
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
          const d = Math.hypot(c.x - bxOf(k, j), c.z - (k ? -1 : 1) * W.GZ) - W.BR - W.R;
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
      S.num = 3;
      newGame();
      G.ev = ev[((i / 4) | 0) % ev.length];
      G.obs = table(G.ev);
      G.wind = rnd() < 0.5 ? 1 : -1;
      for (let j = 0; j < 4; j++, i++) {
        G.shot = j;
        turn();
        land();
        cur.x = (rnd() < 0.5 ? -1 : 1) * (28 + rnd() * 12);
        cur.z = (cur.k ? -1 : 1) * (90 + rnd() * 10);
        const foe = caps.filter((c) => c.k != cur.k && c.st == "go")[0],
          m = cur.k ? Math.PI / 2 : -Math.PI / 2,
          aim = foe && rnd() < 0.4 ? Math.atan2(foe.z - cur.z, foe.x - cur.x) : rnd() < 0.5 ? m + (rnd() * 2 - 1) : Math.atan2((cur.k ? 1 : -1) * W.GZ - cur.z, (rnd() * 2 - 1) * 25 - cur.x);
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
          if (!["go", "fall", "tray"].includes(c.st)) bad("Zustand " + c.st, i);
          if (Math.abs(c.x) > 381 || Math.abs(c.z) > 331 || c.y < bar.FL - 0.1) bad("weg", i);
          if (c.st == "fall" && c.y > bar.FL + 0.1) bad("schwebt", i);
          if (c.st == "go" && !c.cup && Math.abs(c.y - ground(c)) > 0.05) bad("Höhe", i);
          st.cup += c == shot.c && !!c.cup;
          st.fall += c == shot.c && c.st == "fall";
          st.edge += c == shot.c && c.st == "go" && !!c.rx;
        });
        caps.forEach((c) => (c.gate = false));
      }
    }
    st.avg = +(st.sum / st.shots).toFixed(2);
    return { st, er };
  }
  // Spielermodelle: Streuung Winkel (rad) und Kraft (Anteil); brain = 0..1 Anteil gut überlegter Schüsse
  const P = {
    anf: { a: 0.09, p: 0.17, kick: 0 },
    mit: { a: 0.045, p: 0.09, kick: 0.35 },
    gut: { a: 0.027, p: 0.055, kick: 0.6 },
    sehr: { a: 0.014, p: 0.03, kick: 0.8 },
  };
  function aimHuman(m) {
    const k = cur.k,
      s = k ? -1 : 1,
foes = caps.filter((c) => c.k != k && zone(c)).sort((a, b) => zone(b) - zone(a)),
      way = foes.length ? lanes(k, foes[0])[0] : 0,
      f = G.ev == "nass" ? 0.65 : 1;
    let x = (rnd() < 0.5 ? -1 : 1) * 34,
      z = s * 94,
      X = 0,
      Z = -s * 75,
      p,
      sy = 0;
    if (way && rnd() < m.kick) {
      x = way.x;
      z = way.z;
      X = foes[0].x;
      Z = foes[0].z;
      p = 0.8;
      sy = -0.8;
    } else {
      if (m.p < 0.06 && bonus(k) && rnd() < 0.5) Z = -s * 87;
      p = (Math.hypot(X - x, Z - z) / MAXD) * f;
    }
    let dr = 0;
    if (G.ev == "zug") dr = -G.wind * s * 0.12;
    const g = G.obs.find((o) => o.k == "glas");
    // Glas im Weg: andere Ecke
    if (g && Math.abs((g.x - x) * (Z - z) - (g.z - z) * (X - x)) / Math.hypot(X - x, Z - z) < g.r + W.R + 1 && !sy) x = -x;
    cur.x = x;
    cur.z = z;
    const mm = (-s * Math.PI) / 2,
      a = clamp(Math.atan2(Math.sin(Math.atan2(Z - z, X - x) - mm), Math.cos(Math.atan2(Z - z, X - x) - mm)), -1, 1) + mm;
    return [a + dr * (m.a < 0.06 ? 0.8 : 0) + ga() * m.a * (G.ev == "dreh" ? 1.3 : 1) + sway() * 0.5, clamp(p * (1 + ga() * m.p), 0.05, 1), 0, sy];
  }
  function match(A0, B0, num, lvl, mode = 1) {
    S.mode = mode;
    S.num = num;
    S.lvl = lvl;
    newGame();
    let shots = 0,
      gates = 0,
      kick = 0,
      flips = 0,
      lead = 0,
      T = 0;
    while (!G.over && shots < 400) {
      if (phase == "aim") {
        land();
        trans = null;
        const g0 = [...G.left];
        if (isAI()) {
          for (let i = 0; i < 2000 && phase == "aim"; i++) {
            t += 1 / 60;
            acc = 0;
            land();
            drift(1 / 60);
            ai();
          }
          if (phase == "aim") throw new Error("KI hängt");
          launch();
        } else fire(...aimHuman([P[A0], P[B0]][cur.k]));
        shots++;
        T += fly().s + 0.9 + 1.5 + 7; // Nachlauf, Kamerafahrt, Zielen
        if (shot.was.some((c) => !onMat(c) || c.st == "fall")) kick++;
        settle();
        if (G.left[0] > g0[0] || G.left[1] > g0[1]) gates++;
      }
      if (!$("note").hidden && !G.over) {
        const d = Math.sign(G.left[0] - G.left[1]);
        if (d && lead && d != lead) flips++;
        if (d) lead = d;
        $("note").hidden = true;
        const f = after;
        after = null;
        f();
        T += 5;
      }
    }
    const h = $("nt").textContent;
    const w = h.startsWith("Unent") ? 0.5 : h.startsWith(tn(0)) ? 1 : 0;
    return { r: G.round, w, gates, kick, flips, T, end: G.round >= G.max && Math.min(...G.left) > 0 ? 1 : 0, ok: !!G.over };
  }
  function series(A, B, num, lvl, n, mode) {
    const o = { r: 0, w: 0, gates: 0, kick: 0, flips: 0, T: 0, end: 0, ok: 0 },
      rs = [];
    for (let i = 0; i < n; i++) {
      const m = match(A, B, num, lvl, mode);
      for (const k in o) o[k] += m[k] / n;
      rs.push(m.r);
    }
    rs.sort((a, b) => a - b);
    for (const k in o) o[k] = +o[k].toFixed(2);
    o.r10 = rs[(n * 0.1) | 0];
    o.r90 = rs[(n * 0.9) | 0];
    o.min = +(o.T / 60).toFixed(1);
    delete o.T;
    return o;
  }
  return { aim: aimHuman, fuzz, match, series, fire, fly, land, over, P };
})();
0;
