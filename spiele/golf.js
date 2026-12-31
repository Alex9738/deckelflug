/* Betrunkenes Minigolf: eine WG-Party als Modell auf dem Tisch. Alle spielen gleichzeitig, jeder mit eigenem Ball.
   Mit jedem Schlag schwankt die Zielrichtung mehr. Die Katze klaut Bälle, Leute laufen durchs Bild, das Loch ist ein Hausschuh.
   Maße in cm auf dem Tisch: x -60..60, z 126 (vorn) bis -126. */
DFGames.add({
  id: "golf",
  name: "Betrunkenes Minigolf",
  min: 1,
  max: 8,
  sprung: 45,
  kurz: "Mit dem Ball quer durch die WG-Party bis in den Hausschuh. Die Katze klaut Bälle, und mit jedem Schlag schwankst du mehr.",
  regeln: [
    "Alle schlagen gleichzeitig, jeder seinen eigenen Ball. Drei Zimmer, wer am Ende die wenigsten Schläge hat, gewinnt.",
    "Irgendwo auf dem Bildschirm ziehen und loslassen: Der Ball fliegt in die Gegenrichtung. Weiter ziehen heißt fester schlagen.",
    "Jeder Schlag ist ein Schluck. Der Pfeil schwankt immer mehr, also im richtigen Moment loslassen.",
    "Die Katze holt sich gern einen liegenden Ball und legt ihn irgendwo wieder hin. Wer sie hart trifft, verscheucht sie.",
    "Partygäste laufen durchs Bild und treten auch mal gegen den Ball. Bälle dürfen sich gegenseitig wegstoßen.",
    "Nach 10 Schlägen oder 90 Sekunden ist das Zimmer vorbei. Wer dann nicht drin ist, bekommt 12 Schläge.",
  ],
  icon: '<path d="M6 40h36" stroke="#2f9e5b" stroke-width="3" stroke-linecap="round"/><path d="M20 38c-2-9 1-15 8-15 8 0 14 5 14 11 0 3-1 4-3 4z" fill="#c92f45"/><path d="M20 38c-1-4-1-8 1-11 5 1 8 5 8 11z" fill="#5b1220"/><circle cx="12" cy="34" r="4.5" fill="#fbf3e4"/><path d="M27 23V7l11 4-11 5" stroke="#ffb52e" stroke-width="2.5" fill="#ffb52e" stroke-linejoin="round"/>',
  create(a) {
    const { T, bar, V, clamp, lerp, root, snd, noise, ring, buzz, calm, any } = a,
      R = 2.3,
      FR = 62, // Rollbremse
      VMAX = 270,
      MAXS = 10,
      ZEIT = 90,
      STRAFE = 12;
    const pl = a.players.map((p) => ({ ...p }));
    if (pl.length < 2) pl.push({ id: "#wirt", name: "Der Wirt", bot: true });
    const ichI = pl.findIndex((p) => p.id == a.me);
    /* Zimmer. w: Wände [x1,z1,x2,z2], k: Kästen [Art,x,z,Breite,Tiefe,Höhe], r: Runde [Art,x,z,Radius],
       z: Zonen [Art,x,z,Radius], l: Leute (Wegpunkte, Tempo), schuh [x,z,Drehung], weg: Hilfspunkte für den Computer */
    const ZIMMER = [
      {
        name: "Der Flur",
        boden: "diele",
        start: [0, 108],
        schuh: [30, -98, 0.25],
        w: [[-60, 54, 14, 54], [-14, -14, 60, -14]],
        k: [["regal", -50, 88, 14, 40, 9], ["kiste", 24, 14, 17, 13, 9], ["kiste", -40, -62, 17, 13, 9], ["regal", 52, 26, 10, 30, 9]],
        r: [["schirm", -22, 24, 4.5], ["pflanze", -4, -58, 5]],
        z: [["bier", -40, 18, 13]],
        l: [{ p: [[-46, 36], [44, 36]], v: 21 }, { p: [[-20, -34], [46, -78]], v: 17 }],
        katze: [48, 100],
        spots: [[0, 84], [-30, 34], [40, 4], [-46, -30], [10, -84]],
        weg: [[36, 60], [38, 38], [0, 2], [-36, -4], [-36, -30], [12, -72]],
      },
      {
        name: "Die Küche",
        boden: "fliese",
        start: [-38, 110],
        schuh: [-34, -104, -0.5],
        w: [[-60, -52, 6, -52], [36, -52, 60, -52]],
        k: [["theke", -51, 4, 18, 92, 11], ["insel", 6, 26, 40, 26, 10], ["kuehl", 50, 98, 20, 20, 26]],
        r: [["hocker", -8, 52, 3.2], ["hocker", 20, 52, 3.2], ["hocker", 6, 0, 3.2], ["pflanze", 50, -112, 5]],
        z: [["bier", 38, -6, 15], ["bier", -20, 70, 10]],
        l: [{ p: [[-28, 84], [-28, -34], [16, -34]], v: 20 }, { p: [[44, 60], [44, -34]], v: 16 }, { p: [[-44, -76], [44, -80]], v: 24 }],
        katze: [50, 74],
        spots: [[-20, 96], [40, 46], [-30, -20], [20, -40], [44, -96]],
        weg: [[34, 74], [38, 20], [21, -40], [21, -66], [0, -86]],
      },
      {
        name: "Das Wohnzimmer",
        boden: "diele",
        start: [0, 112],
        schuh: [0, -106, 0],
        w: [[-60, 62, -26, 62], [26, 62, 60, 62]],
        k: [["sofa", 0, 40, 46, 17, 11], ["tisch", -20, -76, 30, 12, 7], ["box", -51, -40, 14, 14, 20], ["box", 51, -40, 14, 14, 20], ["regal", -53, 100, 11, 34, 9]],
        r: [["pflanze", 52, 114, 5], ["schirm", 50, 10, 4.5]],
        z: [["teppich", 0, -12, 33], ["bier", -40, 24, 11]],
        l: [{ t: [0, -14, 17, 0], v: 1.1 }, { t: [0, -14, 17, 2.09], v: 1.1 }, { t: [0, -14, 17, 4.19], v: 1.1 }, { p: [[-46, -62], [46, -62]], v: 26 }],
        katze: [-44, 78],
        spots: [[0, 80], [-46, 40], [44, 36], [-34, -84], [36, -98]],
        weg: [[-38, 56], [38, 56], [-42, 10], [42, 10], [-40, -20], [40, -20], [-42, -88], [16, -72]],
      },
    ];
    ZIMMER.forEach((z) => z.r.push(["korb", ...z.katze, 8.5]));
    let s = { h: 0, ph: "spiel", z: ZEIT, b: [], tot: pl.map(() => 0), k: { p: "schlaf", b: -1 }, bass: 0 },
      B = [], // Bälle {x,z,vx,vz}
      K = { x: 0, z: 0, a: 0, t: 6 }, // Katze
      u = 0, // Uhr des Zimmers, daraus ergeben sich alle Laufwege
      zeit = ZEIT,
      wait = 0,
      bots = [];
    const Z = () => ZIMMER[s.h],
      da = (i) => !pl[i].bot && a.here(pl[i].id);
    // Wo ist ein Gast zur Zeit t? Läuft seine Punkte hin und her, tanzt oder steht kurz
    function gast(l, t) {
      if (l.t) {
        const w = t * l.v + l.t[3],
          r = l.t[2] + 4 * Math.sin(t * 1.7 + l.t[3]);
        return { x: l.t[0] + Math.cos(w) * r, z: l.t[1] + Math.sin(w) * r, a: -w - Math.PI / 2 + Math.sin(t * 6) * 0.4, g: 1, tanz: 1 };
      }
      if (!l.L) {
        l.L = [0];
        for (let i = 1; i < l.p.length; i++) l.L.push(l.L[i - 1] + Math.hypot(l.p[i][0] - l.p[i - 1][0], l.p[i][1] - l.p[i - 1][1]));
      }
      const ges = l.L[l.L.length - 1],
        T1 = ges / l.v,
        P = 1.6, // Pause an den Enden
        q = t % (2 * (T1 + P)),
        hin = q < T1 + P,
        d = hin ? Math.min(ges, q * l.v) : ges - Math.min(ges, (q - T1 - P) * l.v);
      let i = 1;
      while (i < l.L.length - 1 && l.L[i] < d) i++;
      const f = (d - l.L[i - 1]) / (l.L[i] - l.L[i - 1]),
        [x0, z0] = l.p[i - 1],
        [x1, z1] = l.p[i],
        m = hin ? 1 : -1;
      return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, a: Math.atan2((x1 - x0) * m, (z1 - z0) * m), g: (hin ? q : q - T1 - P) < T1 ? 1 : 0 };
    }
    const kaesten = () => (Z().K = Z().K || [
        ...Z().k.map(([, x, z, w, d]) => [x, z, w / 2, d / 2]),
        ...Z().w.map(([x1, z1, x2, z2]) => [(x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) / 2 + 1.5, Math.abs(z2 - z1) / 2 + 1.5]),
      ]),
      ruht = (i) => s.b[i] && !s.b[i].f && !s.b[i].g && Math.hypot(B[i].vx, B[i].vz) < 0.01;
    function aufbau() {
      const [x, z] = Z().start;
      const br = pl.length > 4 ? Math.ceil(pl.length / 2) : pl.length; // ab fünf in zwei Reihen
      B = pl.map((_, i) => ({ x: x + ((i % br) - (br - 1) / 2) * (br < pl.length ? 9 : 7), z: z - Math.floor(i / br) * 9, vx: 0, vz: 0 }));
      s.b = pl.map(() => ({ s: 0, f: 0, g: 0 }));
      s.k = { p: "schlaf", b: -1 };
      K = { x: Z().katze[0], z: Z().katze[1], a: 0.6, t: 9 + Math.random() * 4 };
      s.ph = "spiel";
      zeit = ZEIT;
      u = Math.random() * 5;
      wait = 0;
      bots = [];
      a.sync();
    }
    function schlag(i, w, p) {
      if (s.ph != "spiel" || !ruht(i) || s.b[i].s >= MAXS) return;
      const v = 28 + (VMAX - 28) * p;
      B[i].vx = Math.sin(w) * v;
      B[i].vz = Math.cos(w) * v;
      s.b[i].s++;
      a.event({ hit: p, i });
      a.sync();
    }
    const stoss = (b, nx, nz, e, v0 = 0) => {
      const h = b.vx * nx + b.vz * nz - v0;
      if (h < 0) {
        b.vx -= (1 + e) * h * nx;
        b.vz -= (1 + e) * h * nz;
        if (h < -25) return -h;
      }
      return 0;
    };
    const laut = {};
    const knall = (art, v) => {
      if (!v || u - (laut[art] || -1) < 0.12) return;
      laut[art] = u;
      a.event({ tok: art, v: +Math.min(1, v / 200).toFixed(2) });
    };
    function rollen(dt) {
      const zi = Z(),
        ks = kaesten(),
        gs = zi.l.map((l) => [gast(l, u), gast(l, u + 0.05)]),
        [sx, sz, sa] = zi.schuh,
        cs = Math.cos(sa),
        sn = Math.sin(sa);
      B.forEach((b, i) => {
        const q = s.b[i];
        if (q.f || q.g) return;
        const v = Math.hypot(b.vx, b.vz);
        if (v > 0) {
          let fr = FR;
          for (const [art, x, z, r] of zi.z) if (Math.hypot(b.x - x, b.z - z) < r) fr = art == "bier" ? 20 : 118;
          const n = Math.max(0, v - (fr + v * 0.25) * dt) / v;
          b.vx *= n;
          b.vz *= n;
          if (v * n < 2.5) b.vx = b.vz = 0;
          b.x += b.vx * dt;
          b.z += b.vz * dt;
        }
        // Rand, Kästen, Runde
        for (const [nx, nz, d] of [[1, 0, b.x + 62.5], [-1, 0, 62.5 - b.x], [0, 1, b.z + 128.5], [0, -1, 128.5 - b.z]])
          if (d < R) {
            b.x += nx * (R - d);
            b.z += nz * (R - d);
            knall("wand", stoss(b, nx, nz, 0.68));
          }
        for (const [x, z, w, d] of ks) {
          const dx = b.x - x,
            dz = b.z - z,
            px = clamp(dx, -w, w),
            pz = clamp(dz, -d, d);
          let ex = dx - px,
            ez = dz - pz,
            m = Math.hypot(ex, ez);
          if (m >= R) continue;
          if (m < 0.001) {
            // Mittelpunkt im Kasten: über die nächste Seite hinaus
            if (w - Math.abs(dx) < d - Math.abs(dz)) (ex = Math.sign(dx) || 1), (ez = 0), (m = -(w - Math.abs(dx)));
            else (ex = 0), (ez = Math.sign(dz) || 1), (m = -(d - Math.abs(dz)));
          } else (ex /= m), (ez /= m);
          b.x += ex * (R - m);
          b.z += ez * (R - m);
          knall("wand", stoss(b, ex, ez, 0.68));
        }
        const rund = (x, z, r, vx, vz, e, art) => {
          const dx = b.x - x,
            dz = b.z - z,
            m = Math.hypot(dx, dz) || 0.01;
          if (m >= r + R) return;
          const nx = dx / m,
            nz = dz / m;
          b.x += nx * (r + R - m);
          b.z += nz * (r + R - m);
          knall(art, stoss(b, nx, nz, e, vx * nx + vz * nz) || (vx || vz ? 40 : 0));
        };
        for (const [, x, z, r] of zi.r) rund(x, z, r, 0, 0, 0.75, "wand");
        for (const [g, h] of gs) rund(g.x, g.z, 4.2, ((h.x - g.x) / 0.05) * 1.4, ((h.z - g.z) / 0.05) * 1.4, 0.5, "fuss");
        // Hausschuh: hinten offen, Sohle bei lz 0..14, Kappe bei lz < 0
        const dx = b.x - sx,
          dz = b.z - sz,
          lx = dx * cs - dz * sn,
          lz = dx * sn + dz * cs;
        if (Math.abs(lx) < 9 && lz > -13 && lz < 14) {
          if (Math.abs(lx) < 6 && lz < 1.5 && lz > -9 && Math.hypot(b.vx, b.vz) < 235) {
            q.f = 1;
            b.x = sx - 3 * sn;
            b.z = sz - 3 * cs;
            b.vx = b.vz = 0;
            a.event({ drin: i, s: q.s });
            a.sync();
            return;
          }
          if (lz < 1) {
            // außen an der Kappe
            const m = Math.hypot(lx / 8.3, (lz + 1) / 12) || 0.01;
            if (m < 1.25) {
              let nx = lx / 69,
                nz = (lz + 1) / 144;
              const k = Math.hypot(nx, nz) || 1;
              nx /= k;
              nz /= k;
              const wx = nx * cs + nz * sn,
                wz = -nx * sn + nz * cs;
              b.x += wx * (1.25 - m) * 8;
              b.z += wz * (1.25 - m) * 8;
              knall("schuh", stoss(b, wx, wz, 0.35));
            }
          }
        }
        // Katze
        if (s.k.p != "schlaf" || v > 40) {
          const m = Math.hypot(b.x - K.x, b.z - K.z);
          if (m < 6.5 && v > 75 && s.k.b != i) {
            const vorher = s.k;
            if (vorher.b >= 0 && s.b[vorher.b].g) loslassen();
            s.k = { p: "heim", b: -1 };
            K.eil = 1;
            stoss(b, (b.x - K.x) / (m || 1), (b.z - K.z) / (m || 1), 0.4);
            a.event({ fauch: 1 });
          }
        }
      });
      // Ball gegen Ball
      for (let i = 0; i < B.length; i++)
        for (let j = i + 1; j < B.length; j++) {
          if (s.b[i].f || s.b[j].f || s.b[i].g || s.b[j].g) continue;
          const p = B[i],
            o = B[j],
            dx = o.x - p.x,
            dz = o.z - p.z,
            m = Math.hypot(dx, dz) || 0.01;
          if (m >= 2 * R) continue;
          const nx = dx / m,
            nz = dz / m,
            e = R - m / 2 + 0.005,
            h = (p.vx - o.vx) * nx + (p.vz - o.vz) * nz;
          p.x -= nx * e;
          p.z -= nz * e;
          o.x += nx * e;
          o.z += nz * e;
          if (h > 0) {
            p.vx -= h * 0.95 * nx;
            p.vz -= h * 0.95 * nz;
            o.vx += h * 0.95 * nx;
            o.vz += h * 0.95 * nz;
            knall("ball", h + 20);
          }
        }
      // Boxen schieben im Takt
      const takt = Math.floor(u / 1.9);
      if (takt != s.bass) {
        s.bass = takt;
        for (const [art, x, z] of zi.k)
          if (art == "box")
            B.forEach((b, i) => {
              const dx = b.x - x,
                dz = b.z - z,
                m = Math.hypot(dx, dz);
              if (s.b[i].f || s.b[i].g || m > 32) return;
              b.vx += (dx / m) * (95 - m * 1.8);
              b.vz += (dz / m) * (95 - m * 1.8);
            });
      }
    }
    function loslassen() {
      const i = s.k.b;
      if (i < 0) return;
      s.b[i].g = 0;
      B[i].x = clamp(K.x + Math.sin(K.a) * 5, -58, 58);
      B[i].z = clamp(K.z + Math.cos(K.a) * 5, -124, 124);
      B[i].vx = B[i].vz = 0;
    }
    function katze(dt) {
      const k = s.k,
        zi = Z(),
        geh = (x, z, v) => {
          const dx = x - K.x,
            dz = z - K.z,
            m = Math.hypot(dx, dz);
          if (m < 1.5) return true;
          const w = Math.atan2(dx, dz);
          let d = w - K.a;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          K.a += clamp(d, -9 * dt, 9 * dt);
          K.x += (dx / m) * Math.min(m, v * dt);
          K.z += (dz / m) * Math.min(m, v * dt);
          return false;
        };
      if (k.p == "schlaf") {
        if ((K.t -= dt) > 0) return;
        // Am liebsten den Ball, der am weitesten ist
        const L = B.map((b, i) => ({ i, d: Math.hypot(b.x - zi.schuh[0], b.z - zi.schuh[1]) })).filter(({ i }) => ruht(i) && s.b[i].s > 0);
        L.sort((p, q) => p.d - q.d);
        if (!L.length) return void (K.t = 0.7);
        s.k = { p: "jagt", b: (Math.random() < 0.6 ? L[0] : L[Math.floor(Math.random() * L.length)]).i };
        K.t = 7;
        a.event({ miau: 1 });
      } else if (k.p == "jagt") {
        const b = B[k.b];
        if (s.b[k.b].f || (K.t -= dt) < 0) return void (s.k = { p: "heim", b: -1 });
        if (Math.hypot(b.x - K.x, b.z - K.z) < 5.5 && Math.hypot(b.vx, b.vz) < 70) {
          s.b[k.b].g = 1;
          b.vx = b.vz = 0;
          const L = zi.spots.filter(([x, z]) => Math.hypot(x - K.x, z - K.z) > 30);
          s.k = { p: "traegt", b: k.b, o: L[Math.floor(Math.random() * L.length)] };
          a.event({ klau: k.b });
        } else geh(b.x, b.z, 66);
      } else if (k.p == "traegt") {
        const fertig = geh(k.o[0], k.o[1], 48),
          b = B[k.b];
        b.x = K.x + Math.sin(K.a) * 6;
        b.z = K.z + Math.cos(K.a) * 6;
        if (fertig) {
          loslassen();
          s.k = { p: "heim", b: -1 };
        }
      } else if (geh(zi.katze[0], zi.katze[1], K.eil ? 95 : 34)) {
        s.k = { p: "schlaf", b: -1 };
        K.t = 10 + Math.random() * 7;
        K.eil = 0;
      }
    }
    // Freie Sicht für den Computer
    function sicht(x0, z0, x1, z1) {
      const m = Math.hypot(x1 - x0, z1 - z0),
        n = Math.ceil(m / 2);
      for (let i = 1; i < n; i++) {
        const x = x0 + ((x1 - x0) * i) / n,
          z = z0 + ((z1 - z0) * i) / n;
        for (const [kx, kz, w, d] of kaesten()) if (Math.abs(x - kx) < w + 3 && Math.abs(z - kz) < d + 3) return false;
        for (const [, kx, kz, r] of Z().r) if (Math.hypot(x - kx, z - kz) < r + 3) return false;
      }
      return true;
    }
    function denk(i) {
      const zi = Z(),
        b = B[i],
        [sx, sz, sa] = zi.schuh,
        ziel = [sx + Math.sin(sa) * 2, sz + Math.cos(sa) * 2],
        vor = [sx + Math.sin(sa) * 22, sz + Math.cos(sa) * 22],
        P = [...zi.weg, vor, ziel],
        n = P.length;
      // Kürzester Weg über die Hilfspunkte
      const D = P.map((_, j) => (j == n - 1 ? 0 : 1e9));
      for (let r = 0; r < n; r++)
        for (let p = 0; p < n; p++)
          for (let q = 0; q < n; q++) {
            if (p == q || D[q] > 1e8) continue;
            if (q == n - 1 && Math.sin(sa) * (P[p][0] - sx) + Math.cos(sa) * (P[p][1] - sz) < 8) continue; // nur von hinten in den Schuh
            const e = D[q] + Math.hypot(P[p][0] - P[q][0], P[p][1] - P[q][1]) + 26;
            if (e < D[p] && sicht(...P[p], ...P[q])) D[p] = e;
          }
      let best = 1e9,
        g = zi.weg[0],
        letzter = false;
      P.forEach((p, j) => {
        const m = Math.hypot(p[0] - b.x, p[1] - b.z);
        if (m < 7 && j < n - 1) return;
        if (j == n - 1 && Math.sin(sa) * (b.x - sx) + Math.cos(sa) * (b.z - sz) < 6) return;
        if (D[j] + m < best && sicht(b.x, b.z, ...p)) (best = D[j] + m), (g = p), (letzter = j == n - 1);
      });
      const m = Math.hypot(g[0] - b.x, g[1] - b.z) + (letzter ? 14 : 0);
      // Tempo für die Strecke: v' = -(FR + v/4)
      let v = 20,
        weit = 0;
      while (weit < m && v < VMAX) {
        v += 4;
        weit = 0;
        for (let q = v; q > 0; q -= (FR + q * 0.25) * 0.02) weit += q * 0.02;
      }
      const w = Math.atan2(g[0] - b.x, g[1] - b.z) + (Math.random() - 0.5) * (0.12 + 0.03 * s.b[i].s);
      return { w, p: clamp(((v - 28) / (VMAX - 28)) * (1 + (Math.random() - 0.5) * 0.16), 0.02, 1), t: 1.2 + Math.random() * 2.2 };
    }
    function step(dt) {
      if (s.ph == "pause") {
        if ((wait += dt) < 5) return;
        if (s.h + 1 < ZIMMER.length) {
          s.h++;
          aufbau();
        } else {
          const L = pl.map((p, i) => ({ name: p.name, val: s.tot[i], col: a.COL[i] })).sort((p, q) => p.val - q.val),
            eins = L.filter((p) => p.val == L[0].val);
          a.event({ sieg: 1 });
          a.finish({
            title: eins.length > 1 ? "Unentschieden!" : L[0].name + " gewinnt!",
            text: any(["Die Katze schläft jetzt im Schuh.", "Wer hat eigentlich den zweiten Schuh?", "Die Nachbarn haben geklingelt."]),
            rows: L.map((p) => ({ ...p, val: p.val + " Schläge" })),
          });
        }
        return;
      }
      u += dt;
      zeit -= dt;
      s.z = Math.max(0, Math.ceil(zeit));
      rollen(dt);
      katze(dt);
      pl.forEach((_, i) => {
        if (da(i) || !ruht(i) || s.b[i].s >= MAXS) return void (bots[i] = null);
        const q = (bots[i] = bots[i] || denk(i));
        if ((q.t -= dt) < 0) {
          bots[i] = null;
          schlag(i, q.w, q.p);
        }
      });
      s.b.forEach((q, i) => {
        if (!q.f && q.s >= MAXS && ruht(i) && s.k.b != i) {
          q.f = 2;
          a.say(pl[i].name + " hat genug", "10 Schläge, weiter im nächsten Zimmer.");
        }
      });
      if (zeit <= 0) s.b.forEach((q) => (q.f = q.f || 2));
      if (s.b.every((q) => q.f)) {
        s.b.forEach((q, i) => (s.tot[i] += q.f == 1 ? q.s : STRAFE));
        s.b.forEach((q) => (q.p = 1));
        s.ph = "pause";
        wait = 0;
        a.event({ ende: 1 });
        a.sync();
      }
    }

    // -------- Szene
    const { mat, lin } = bar,
      { M, teil, weg, gast: mensch, lache, zimmer, ende } = DFGames.figuren(a);
    let raum = null,
      gaeste = [],
      boxen = [],
      schuhG = null,
      gebaut = -1,
      pfeilZ = null;
    const membran = bar.lathe([[1, 0.02], [0.96, 0.1], [0.88, 0.1], [0.82, 0.02], [0.4, -0.12], [0.36, -0.02], [0.2, 0.06], [0, 0.08]], 36),
      pfeilG = new T.ConeGeometry(2.6, 5, 20),
      pfeilM = bar.mat("#ffb52e", { roughness: 0.35, emissive: bar.lin("#c97a10"), emissiveIntensity: 0.6 });
    // Zimmer, Möbel und Hausschuh kommen fertig ausgeleuchtet aus Blender (tools/blender/stuben.py), hier nur, was sich bewegt
    zimmer("wg0", "wg1");
    function bau() {
      if (raum) weg(raum);
      raum = new T.Group();
      root.add(raum);
      gebaut = s.h;
      boxen = [];
      const zi = Z();
      zimmer("wg" + s.h, s.h + 1 < ZIMMER.length ? "wg" + (s.h + 1) : "");
      zi.z.forEach(([art, x, z, r]) => {
        if (art != "bier") return;
        const o = lache(r * 1.08, "#8a4204", x + z, 0.62);
        o.position.set(x, 0.16, z);
        raum.add(o);
      });
      // Membranen der Boxen, sie schlagen im Takt
      zi.k.forEach(([art, x, z, w, , h]) => {
        if (art != "box") return;
        const g = new T.Group(),
          zu = x < 0 ? 1 : -1;
        g.position.set(x + (zu * w) / 2 + zu * 0.12, 0.05, z);
        g.zu = zu;
        for (const [Y, r] of [[h * 0.34, 4.7], [h * 0.77, 2.5]]) {
          const c = teil(g, membran, M("#1c1b1d", { roughness: 0.62 }), 0, Y, 0, r, r, r, false);
          c.rotation.z = (-zu * Math.PI) / 2;
        }
        raum.add(g);
        boxen.push(g);
      });
      const [x, z] = zi.schuh;
      pfeilZ = teil(raum, pfeilG, pfeilM, x, 24, z, 1, 1, 1, false);
      pfeilZ.rotation.x = Math.PI;
      gaeste.forEach((g) => (root.remove(g.g), g.b && root.remove(g.b)));
      gaeste = zi.l.map((_, i) => mensch(["#c98a1e", "#2f7a68", "#a8405a", "#3f62b8", "#7a4a9a"][(i + s.h * 2) % 5], i + s.h * 3, { becher: i % 3 != 1 }));
      gaeste.forEach((g) => bar.blobs.push([g.g, 6.5, 0.5]));
    }
    // Bälle mit Ring in Spielerfarbe
    const golfball = DFDinge.golfball(a);
    const baelle = pl.map((_, i) => {
      const g = new T.Group();
      g.kern = golfball(lin(a.COL[i]).lerp(lin("#ffffff"), 0.03));
      g.kern.position.y = R;
      g.kern.scale.setScalar(R);
      g.kern.castShadow = g.kern.receiveShadow = true;
      g.add(g.kern);
      const r = new T.Mesh(new T.RingGeometry(3.3, 4.1, 32), new T.MeshBasicMaterial({ color: lin(a.COL[i]), transparent: true, opacity: 0.9, depthWrite: false }));
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.14;
      g.ring = r;
      g.add(r);
      root.add(g);
      bar.blobs.push([g, 3.2, 0.6]);
      return g;
    });
    // Katze
    const kz = DFDinge.katze(a);
    root.add(kz);
    bar.blobs.push([kz, 6, 0.6]);
    // Zielpunkte
    const pfeil = new T.Group(),
      pm = new T.MeshBasicMaterial({ color: lin("#fff3cf"), transparent: true, opacity: 0.95, depthWrite: false });
    for (let i = 0; i < 9; i++) {
      const o = new T.Mesh(new T.CircleGeometry(1.05 - i * 0.05, 14), pm);
      o.rotation.x = -Math.PI / 2;
      pfeil.add(o);
    }
    root.add(pfeil);

    // -------- Bedienung
    let drag = null,
      mt = 0,
      intro = 0,
      gesehen = -1,
      sperre = 0, // eben geschlagen, bis der Rechner antwortet
      bassAlt = 0,
      wink = 0;
    const tanz = (i) => {
      // Schwanken: mit jedem Schlag mehr
      const k = Math.min(0.34, 0.04 + 0.045 * (s.b[i]?.s || 0));
      return k * (0.75 * Math.sin(mt * 2.1) + 0.25 * Math.sin(mt * 3.7 + 1));
    };
    const darf = () => s.ph == "spiel" && ichI >= 0 && intro <= 0 && mt > sperre && s.b[ichI] && !s.b[ichI].f && !s.b[ichI].g && s.b[ichI].s < MAXS && still;
    let still = false;
    a.on("pointerdown", (e) => {
      if (intro > 0.5) intro = 0.5;
      if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, w: 0 };
    });
    a.on("pointermove", (e) => {
      if (!drag || e.pointerId != drag.id) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y,
        m = Math.hypot(dx, dy);
      drag.p = m < 12 ? 0 : clamp((m - 12) / 135, 0, 1);
      if (m >= 12) drag.w = Math.atan2(-dx, -dy);
    });
    const los = (e) => {
      if (!drag || e.pointerId != drag.id) return;
      const d = drag;
      drag = null;
      if (e.type != "pointerup" || d.p <= 0 || !darf()) return;
      a.send({ w: +(d.w + tanz(ichI)).toFixed(3), p: +d.p.toFixed(3), h: s.h, s: s.b[ichI].s });
      sperre = mt + 0.9;
      if (!a.boss()) snd.wood(0.3 + d.p * 0.5);
    };
    a.on("pointerup", los);
    a.on("pointercancel", los);

    return {
      start: aufbau,
      step,
      input(id, m) {
        const i = pl.findIndex((p) => p.id == id);
        if (i < 0 || m.h != s.h || !s.b[i] || m.s != s.b[i].s || !Number.isFinite(m.w) || !Number.isFinite(m.p)) return;
        schlag(i, m.w, clamp(m.p, 0, 1));
      },
      state: () => ({ ...s, b: s.b.map((q) => [q.s, q.f, q.g]), bass: 0 }),
      nums: () => [...B.flatMap((b) => [b.x, b.z]), K.x, K.z, K.a, u, ...B.flatMap((b) => [b.vx, b.vz])],
      load(q, p) {
        const n = pl.length;
        s = { ...q, b: q.b.map(([s, f, g]) => ({ s, f, g })) };
        B = pl.map((_, i) => ({ x: p[i * 2], z: p[i * 2 + 1], vx: p[n * 2 + 4 + i * 2], vz: p[n * 2 + 5 + i * 2] }));
        K = { x: p[n * 2], z: p[n * 2 + 1], a: p[n * 2 + 2], t: s.k.p == "schlaf" ? 6 : 4 };
        u = p[n * 2 + 3];
        s.bass = Math.floor(u / 1.9);
        zeit = s.z || ZEIT;
        wait = 0;
        bots = [];
      },
      event(e) {
        if (e.hit != null) {
          if (e.i != ichI || a.boss()) snd.wood(0.3 + e.hit * 0.5);
          if (e.i == ichI) buzz(12);
        } else if (e.tok) {
          if (e.tok == "wand") snd.wood(e.v * 0.7);
          else if (e.tok == "ball") snd.glass(e.v * 0.5);
          else noise(0.07, 380, 1, 0.3 * e.v + 0.05, "bandpass", 200);
        } else if (e.drin != null) {
          snd.plop();
          snd.good();
          const n = pl[e.drin].name;
          a.tell(e.s == 1 ? n + ": Ass!" : n + " ist drin!", e.s == 1 ? "Mit einem einzigen Schlag." : e.s + " Schläge");
          if (e.drin == ichI) buzz([30, 40, 30]);
        } else if (e.miau) {
          ring([620, 930], 0.25, 0.09, 0, 1.25);
          ring([760, 1140], 0.3, 0.09, 0.18, 0.72);
        } else if (e.klau != null) {
          a.tell(e.klau == ichI ? "Die Katze hat deinen Ball!" : "Die Katze klaut!", e.klau == ichI ? "" : "Der Ball von " + pl[e.klau].name + " ist weg.");
          if (e.klau == ichI) buzz(40);
        } else if (e.fauch) {
          noise(0.5, 3400, 0.6, 0.3, "bandpass", 5200);
          a.tell("Getroffen!", "Die Katze haut ab.");
        } else if (e.sieg) snd.win();
        else if (e.ende) snd.good();
      },
      draw(dt, p) {
        mt += dt;
        if (!s.b.length) return a.cam({ P: V(0, 190, 150), L: V(0, 0, 0), zoom: 50 });
        const n = pl.length;
        if (gebaut != s.h) {
          bau();
          intro = 3.2;
          drag = null;
          a.tell(Z().name, "Zimmer " + (s.h + 1) + " von " + ZIMMER.length);
        }
        intro -= dt;
        const zt = p[n * 2 + 3];
        still = ichI >= 0 && Math.hypot(p[n * 2 + 4 + ichI * 2] || 0, p[n * 2 + 5 + ichI * 2] || 0) < 0.5;
        baelle.forEach((g, i) => {
          const x = p[i * 2],
            z = p[i * 2 + 1],
            q = s.b[i],
            f = q.f == 1,
            alt = g.alt || [x, z],
            dx = x - alt[0],
            dz = z - alt[1],
            m = Math.hypot(dx, dz);
          g.alt = [x, z];
    g.visible = q.f != 2;
          g.position.set(x, q.g ? 5.2 : f ? 1 : 0.12, z);
          g.ring.visible = !q.f && !q.g;
          g.ring.scale.setScalar(i == ichI && still && !q.s && darf() ? 1 + 0.15 * Math.sin(mt * 5) : 1);
          if (m > 0.001 && m < 20) g.kern.rotateOnWorldAxis(V(dz / m, 0, -dx / m), m / R);
        });
        // Gäste
        gaeste.forEach((g, i) => {
          const q = gast(Z().l[i], zt),
            l = Z().l[i];
          g.g.position.set(q.x, 0.12, q.z);
          let d = q.a - g.g.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          g.g.rotation.y += g.da ? d * (1 - Math.exp(-dt * 7)) : d;
          g.lebe(dt, zt, { tut: q.tanz ? "tanzt" : q.g ? "geht" : "steht", v: q.tanz ? 0 : q.g ? l.v : 0, schwankt: true, trinkt: !q.tanz && !q.g });
        });
        const bt = Math.floor(zt / 1.9),
          bu = (zt / 1.9) % 1;
        boxen.forEach((g) => g.children.forEach((c) => (c.position.x = g.zu * 0.5 * Math.max(0, 1 - bu * 6) * Math.cos(bu * 60))));
        if (boxen.length && bt != bassAlt && s.ph == "spiel") ring([58], 0.3, 0.3, 0, 0.6);
        bassAlt = bt;
        // Katze
        const kx = p[n * 2],
          kzz = p[n * 2 + 1],
          pp = s.k.p,
          lauf = pp != "schlaf",
          dk = (p[n * 2 + 2] - kz.rotation.y) % (2 * Math.PI);
        kz.position.set(kx, 0.08, kzz);
        kz.rotation.y += Math.atan2(Math.sin(dk), Math.cos(dk)) * (1 - Math.exp(-dt * 14));
        kz.position.y = lauf ? 0.14 : 1.2;
        kz.stellung(lauf ? 1 : 0, mt, dt);
        pfeilZ.position.y = 22 + Math.sin(mt * 3) * 2;
        pfeilZ.rotation.y = mt * 1.5;
        // Zielen
        const me = ichI >= 0 ? s.b[ichI] : null,
          zeig = drag && drag.p > 0 && darf();
        pfeil.visible = !!zeig;
        const bx = ichI >= 0 ? p[ichI * 2] : 0,
          bz = ichI >= 0 ? p[ichI * 2 + 1] : 0;
        if (zeig) {
          const w = drag.w + tanz(ichI),
            L = 7 + 46 * drag.p;
          pfeil.children.forEach((o, i) => {
            const d = 5 + (L * i) / 8;
            o.position.set(bx + Math.sin(w) * d, 0.2, bz + Math.cos(w) * d);
          });
          pm.color.set(drag.p > 0.85 ? "#ff8a5c" : drag.p > 0.5 ? "#ffd27a" : "#fff3cf");
        }
        // Anzeige
        a.hud(pl.map((q, i) => ({ name: q.name, val: s.tot[i] + (s.ph == "pause" ? 0 : s.b[i].s), col: a.COL[i], on: s.b[i].f == 1, off: !q.bot && !a.here(q.id) })));
        const rest = s.z <= 20 ? ` (noch ${s.z} s)` : "";
        a.tip(
          s.ph == "pause"
            ? s.h + 1 < ZIMMER.length
              ? "Gleich geht es im nächsten Zimmer weiter"
              : "Das war das letzte Zimmer"
            : intro > 0
              ? "Da hinten steht der Schuh"
              : !me || me.f
                ? me && me.f == 2
                  ? "Für dich ist hier Schluss" + rest
                  : "Drin! Warte auf die anderen" + rest
                : me.g
                  ? "Die Katze hat deinen Ball" + rest
                  : darf()
                    ? (me.s ? `Schlag ${me.s + 1} von ${MAXS}` : "Ziehen und loslassen") + rest
                    : rest.trim(),
        );
        // Kamera
        const tall = clamp(innerHeight / innerWidth, 0.6, 2.2),
          [sx, sz] = Z().schuh;
        if (s.ph == "pause") return a.cam({ P: V(0, 80, sz + 74), L: V(sx * 0.5, 0, sz + 4), zoom: 50, rate: 2.5 });
        let x = bx,
          z = bz,
          r = 5;
        if (intro > 1.7) (x = sx), (z = sz + 12);
        else if (intro > 0) r = 2.6;
        else if (!me || me.f) {
          // Zuschauen: beim ersten, der noch spielt
          const i = s.b.findIndex((q) => !q.f);
          if (i >= 0) (x = p[i * 2]), (z = p[i * 2 + 1]);
          r = 3;
        }
        const schw = calm || !me ? 0 : Math.min(8, 1 + me.s) * 0.7;
        a.cam({
          P: V(x * 0.72 + Math.sin(mt * 0.9) * schw, 104 + 10 * (tall < 1.2 ? -2 : 0), z + 68),
          L: V(x * 0.72 - Math.sin(mt * 0.7) * schw * 0.4, 0, z - 20),
          zoom: tall > 1.2 ? 54 : 50,
          rate: r,
          o: 0,
        });
      },
      end() {
        if (raum) weg(raum);
        ende();
      },
    };
  },
});
