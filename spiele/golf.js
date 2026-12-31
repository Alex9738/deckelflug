/* Betrunkenes Minigolf: eine WG-Party als Puppenstube auf dem Tisch. Alle spielen gleichzeitig, jeder mit eigenem Ball.
   Mit jedem Schlag schwankt die Zielrichtung mehr. Die Katze klaut Bälle, Leute laufen durchs Bild, das Loch ist ein Hausschuh.
   Maße in cm auf dem Tisch: x -60..60, z 126 (vorn) bis -126. */
DFGames.add({
  id: "golf",
  name: "Betrunkenes Minigolf",
  min: 1,
  max: 4,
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
      B = pl.map((_, i) => ({ x: x + (i - (pl.length - 1) / 2) * 7, z, vx: 0, vz: 0 }));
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
    const G = {},
      { mat, lin } = bar,
      M = (c, q) => (G[c] = G[c] || mat(c, q)),
      kiste = new T.BoxGeometry(1, 1, 1),
      kugel = new T.SphereGeometry(1, 18, 14),
      rohr = new T.CylinderGeometry(1, 1, 1, 18);
    let raum = null,
      gaeste = [],
      boxen = [],
      schuhG = null,
      gebaut = -1,
      pfeilZ = null;
    const teil = (p, g, m, x, y, z, w = 1, h = 1, d = 1, sh = true) => {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.castShadow = sh;
      o.receiveShadow = true;
      p.add(o);
      return o;
    };
    const BODEN = {
      diele: (g, w, h) => bar.planks(g, w, h, 9, "#a8703f", 41),
      fliese: (g, w, h) => {
        const n = 10,
          q = w / n;
        for (let j = 0; j * q < h; j++)
          for (let i = 0; i < n; i++) {
            g.fillStyle = (i + j) % 2 ? "#e6dcc6" : "#7fa39a";
            g.fillRect(i * q, j * q, q, q);
            g.strokeStyle = "#00000030";
            g.lineWidth = 2;
            g.strokeRect(i * q, j * q, q, q);
          }
      },
    };
    const hut = (c, i) => {
      const g = new T.Group();
      g.i = i;
      // Partygast: Beine, Pulli, Kopf, Haare, ein Arm mit Becher
      g.bein = [-1, 1].map((x) => {
        const b = new T.Group();
        b.position.set(x * 1.7, 9, 0);
        teil(b, rohr, M(["#2d3a5c", "#4a3a30", "#38424a"][i % 3]), 0, -4, 0, 1.35, 8, 1.35);
        teil(b, kugel, M("#efe6d8"), 0, -8.2, 0.9, 1.45, 0.95, 2.5);
        g.add(b);
        return b;
      });
      const k = (g.leib = new T.Group());
      k.position.y = 9;
      g.add(k);
      teil(k, kugel, M(c), 0, 4.2, 0, 3.9, 5.6, 3.1);
      const haut = M(["#e8b48c", "#a86f4a", "#f0c6a2", "#7a4a30"][i % 4]);
      teil(k, kugel, haut, 0, 12.3, 0, 3.2, 3.5, 3.2);
      teil(k, kugel, M(["#3a2316", "#c98a3a", "#1d1714", "#a3452a"][i % 4], { roughness: 1 }), 0, 13.6, -0.8, 3.5, 3, 3.3);
      for (const x of [-1.15, 1.15]) teil(k, kugel, M("#1a120e"), x, 12.5, 2.95, 0.42, 0.55, 0.35, false);
      g.arm = [-1, 1].map((x) => {
        const b = new T.Group();
        b.position.set(x * 3.6, 7, 0);
        teil(b, rohr, M(c), x * 0.4, -2.6, 0, 1.05, 5.6, 1.05);
        teil(b, kugel, haut, x * 0.4, -5.8, 0, 1.15, 1.15, 1.15);
        k.add(b);
        return b;
      });
      const becher = teil(g.arm[1], rohr, M("#c92f45"), 0.4, -7, 0.4, 1.3, 2.6, 1.3);
      becher.rotation.x = Math.PI;
      return g;
    };
    function weg(o) {
      o.traverse((q) => {
        if (q.material && q.material.eigen) {
          q.material.map && q.material.map.dispose();
          q.material.dispose();
        }
        if (q.geometry && q.geometry.eigen) q.geometry.dispose();
      });
      for (let i = bar.blobs.length - 1; i >= 0; i--) {
        let p = bar.blobs[i][0];
        while (p && p != o) p = p.parent;
        if (p) bar.blobs.splice(i, 1);
      }
      root.remove(o);
    }
    const eig = (o) => ((o.eigen = true), o);
    function bau() {
      if (raum) weg(raum);
      raum = new T.Group();
      root.add(raum);
      gebaut = s.h;
      boxen = [];
      const zi = Z(),
        tapete = ["#7c3f34", "#3f6b63", "#5a4570"][s.h],
        wandM = eig(mat(tapete, { roughness: 0.9 })),
        leisteM = M("#f3e7cf", { roughness: 0.6 });
      const f = new T.Mesh(eig(new T.PlaneGeometry(128, 260)), eig(mat("#fff", { map: bar.tex(512, 1024, BODEN[zi.boden]), roughness: 0.45, envMapIntensity: 0.6 })));
      f.rotation.x = -Math.PI / 2;
      f.position.y = -0.02;
      f.receiveShadow = true;
      raum.add(f);
      const wand = (x, z, w, d, h) => {
        teil(raum, kiste, wandM, x, h / 2, z, w, h, d);
        teil(raum, kiste, leisteM, x, h + 0.3, z, w + 0.8, 0.8, d + 0.8);
        teil(raum, kiste, leisteM, x, 0.8, z, w + 0.5, 1.6, d + 0.5, false);
      };
      wand(-64, 0, 3, 260, 8);
      wand(64, 0, 3, 260, 8);
      wand(0, -130, 131, 3, 15);
      wand(0, 130, 131, 3, 4);
      zi.w.forEach(([x1, z1, x2, z2]) => wand((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + 3, Math.abs(z2 - z1) + 3, 8));
      // Bilder an der Rückwand
      [[-38, "#e9a52b"], [2, "#2f6fe0"], [40, "#c92f45"]].forEach(([x, c], i) => {
        teil(raum, kiste, M("#2b1a10"), x, 9, -128.2, 15 - i * 2, 9, 0.6, false);
        teil(raum, kiste, M(c), x, 9, -127.8, 13 - i * 2, 7, 0.5, false);
      });
      zi.z.forEach(([art, x, z, r]) => {
        if (art == "bier") {
          const o = new T.Mesh(eig(new T.CircleGeometry(1, 40)), M("#c9801a", { transparent: true, opacity: 0.62, roughness: 0.03, envMapIntensity: 1.6, depthWrite: false }));
          o.rotation.x = -Math.PI / 2;
          const p = o.geometry.attributes.position;
          for (let i = 1; i < p.count; i++) {
            const w = Math.atan2(p.getY(i), p.getX(i)),
              k = 0.92 + 0.09 * Math.sin(w * 3 + x) + 0.06 * Math.sin(w * 5 + z);
            p.setXY(i, p.getX(i) * k, p.getY(i) * k);
          }
          o.position.set(x, 0.05, z);
          o.scale.set(r, r, 1);
          raum.add(o);
          const b = teil(raum, rohr, M("#c92f45"), x + r * 0.5, 1.3, z - r * 0.6, 1.3, 4, 1.3);
          b.rotation.set(Math.PI / 2, 0, 0.8);
        } else {
          [["#7a2636", 1], ["#e9c46a", 0.86], ["#7a2636", 0.78], ["#24435e", 0.45]].forEach(([c, k], i) => {
            const o = new T.Mesh(eig(new T.CircleGeometry(r * k, 48)), M(c, { roughness: 1 }));
            o.rotation.x = -Math.PI / 2;
            o.position.set(x, 0.03 + i * 0.03, z);
            o.receiveShadow = true;
            raum.add(o);
          });
        }
      });
      zi.k.forEach(([art, x, z, w, d, h]) => {
        const g = new T.Group();
        g.position.set(x, 0, z);
        raum.add(g);
        const K1 = (c, X, Y, ZZ, W, HH, D) => teil(g, kiste, M(c), X, Y, ZZ, W, HH, D);
        if (art == "kiste") {
          K1("#c9962e", 0, h * 0.42, 0, w, h * 0.84, d);
          K1("#5a3a12", 0, h * 0.85, 0, w - 1.6, 0.3, d - 1.6);
          for (let i = -1; i < 2; i++) for (const j of [-0.5, 0.5]) teil(g, rohr, M("#5a2f0c", { roughness: 0.15 }), i * 4.7, h * 0.8, j * 5, 1.5, h * 0.9, 1.5);
        } else if (art == "regal") {
          K1("#8a5a34", 0, h / 2, 0, w, h, d);
          const n = Math.floor(d / 9);
          for (let i = 0; i < n; i++) {
            const Z1 = (i - (n - 1) / 2) * 9;
            for (const X of [-1.9, 1.9]) teil(g, kugel, M(["#c92f45", "#2f6fe0", "#efe6d8", "#3a3a3a", "#2f9e5b"][(i * 2 + s.h) % 5]), X, h + 1.2, Z1, 1.5, 1.4, 3.4);
          }
        } else if (art == "theke" || art == "insel") {
          K1(art == "theke" ? "#e9e0cc" : "#33566b", 0, h * 0.45, 0, w - 1.5, h * 0.9, d - 1.5);
          K1("#4d3524", 0, h * 0.95, 0, w, h * 0.1, d);
          if (art == "theke") {
            K1("#2b2b2e", 1, h + 0.2, d * 0.3, w - 5, 0.5, 15);
            for (const q of [-3.5, 3.5]) teil(g, rohr, M("#0f0f10"), 1, h + 0.5, d * 0.3 + q, 2.6, 0.3, 2.6);
            K1("#b9c3c8", 1, h + 0.2, -d * 0.1, w - 5, 0.6, 14);
            for (let i = 0; i < 4; i++) teil(g, rohr, M(["#2f7a4a", "#5a2f0c", "#2f7a4a", "#8a1f2f"][i], { roughness: 0.15 }), -2 + (i % 2) * 4, h + 3.5, -d * 0.34 - i * 3, 1.1, 7, 1.1);
          } else {
            const p = teil(g, rohr, M("#e8b45a"), -9, h + 0.5, 0, 6, 1, 6);
            p.receiveShadow = true;
            for (let i = 0; i < 6; i++) teil(g, rohr, M("#b3301f"), -9 + Math.cos(i * 1.05) * 3.6, h + 1.1, Math.sin(i * 1.05) * 3.6, 1, 0.3, 1);
            for (let i = 0; i < 3; i++) teil(g, rohr, M("#c92f45"), 5 + i * 4, h + 1.7, (i % 2) * 6 - 3, 1.4, 3.4, 1.4);
          }
        } else if (art == "kuehl") {
          K1("#dfe7ea", 0, h / 2, 0, w, h, d);
          K1("#9fb0b6", 0, h * 0.62, d / 2 + 0.1, w - 1, 0.5, 0.3);
          K1("#6c7a80", -w * 0.35, h * 0.4, d / 2 + 0.6, 0.9, 8, 1);
          [["#e9a52b", -2, 9], ["#c92f45", 4, 12], ["#2f6fe0", 3, 6]].forEach(([c, X, Y]) => K1(c, X, Y, d / 2 + 0.2, 3, 2.4, 0.3));
        } else if (art == "sofa") {
          K1("#2f6d5e", 0, h * 0.27, 0, w, h * 0.54, d);
          K1("#285c50", 0, h * 0.5, d / 2 - 2.5, w, h, 5);
          for (const q of [-1, 1]) K1("#285c50", q * (w / 2 - 2.5), h * 0.4, 0, 5, h * 0.8, d);
          for (const q of [-1, 1]) teil(g, kugel, M(q < 0 ? "#e9a52b" : "#c92f45"), q * 13, h * 0.72, 1, 4.5, 3.8, 2);
        } else if (art == "tisch") {
          K1("#7a4a28", 0, h - 0.7, 0, w, 1.4, d);
          K1("#5a3418", 0, (h - 1.4) / 2, 0, w - 3, h - 1.4, d - 3);
          for (let i = 0; i < 4; i++) teil(g, rohr, M(["#5a2f0c", "#2f7a4a", "#5a2f0c", "#c92f45"][i], { roughness: 0.15 }), -10 + i * 6.5, h + 2, (i % 2) * 4 - 2, 1.1, 5, 1.1);
        } else if (art == "box") {
          K1("#1d1a1c", 0, h / 2, 0, w, h, d);
          const f2 = (g.f = new T.Group());
          g.add(f2);
          const zu = x < 0 ? 1 : -1;
          f2.position.x = (zu * w) / 2;
          for (const [Y, r] of [[h * 0.34, 4.8], [h * 0.77, 2.6]]) {
            const c = teil(f2, rohr, M("#4a4448"), zu * 0.1, Y, 0, r, 0.6, r);
            c.rotation.z = Math.PI / 2;
            const e = teil(f2, kugel, M("#a89a90", { roughness: 0.3 }), zu * 0.4, Y, 0, 0.7, r * 0.4, r * 0.4);
            e.castShadow = false;
          }
          boxen.push(g);
        }
      });
      zi.r.forEach(([art, x, z, r]) => {
        if (art == "korb") return;
        const g = new T.Group();
        g.position.set(x, 0, z);
        raum.add(g);
        bar.blobs.push([g, r * 1.9, 0.6]);
        if (art == "schirm") {
          teil(g, rohr, M("#46525c", { metalness: 0.5, roughness: 0.4 }), 0, 5, 0, r, 10, r);
          for (let i = 0; i < 3; i++) {
            const o = teil(g, rohr, M(["#c92f45", "#2f6fe0", "#1a1a1c"][i]), Math.cos(i * 2.1) * 2, 11, Math.sin(i * 2.1) * 2, 0.9, 13, 0.9);
            o.rotation.set(Math.sin(i * 2) * 0.15, 0, Math.cos(i * 2) * 0.15);
          }
        } else if (art == "pflanze") {
          teil(g, rohr, M("#b5603a"), 0, 3.5, 0, r * 0.9, 7, r * 0.9);
          for (let i = 0; i < 8; i++) {
            const o = teil(g, kugel, M(i % 2 ? "#2f7a4a" : "#3f9458", { roughness: 0.8 }), Math.cos(i * 0.79) * 4, 11 + (i % 3) * 2, Math.sin(i * 0.79) * 4, 1.7, 5, 0.6);
            o.rotation.set(Math.sin(i * 0.79) * 0.7, -i * 0.79, -Math.cos(i * 0.79) * 0.7);
          }
        } else {
          teil(g, rohr, M("#c92f45", { roughness: 0.4 }), 0, 8, 0, r + 1.2, 1.6, r + 1.2);
          teil(g, rohr, M("#c9c2b8", { metalness: 0.9, roughness: 0.25 }), 0, 4, 0, 0.9, 7, 0.9);
          teil(g, rohr, M("#c9c2b8", { metalness: 0.9, roughness: 0.25 }), 0, 0.4, 0, r, 0.8, r);
        }
      });
      // Hausschuh: Sohle und Kappe, hinten offen
      const c = ["#c92f45", "#2f6fe0", "#2f9e5b"][s.h],
        karo = eig(
          mat("#fff", {
            roughness: 0.95,
            side: T.DoubleSide,
            map: bar.tex(128, 128, (g, w, h) => {
              g.fillStyle = c;
              g.fillRect(0, 0, w, h);
              for (let i = 0; i < 4; i++) {
                g.fillStyle = "#00000040";
                g.fillRect(i * 32, 0, 12, h);
                g.fillRect(0, i * 32, w, 12);
                g.fillStyle = "#ffffff66";
                g.fillRect(i * 32 + 20, 0, 3, h);
                g.fillRect(0, i * 32 + 20, w, 3);
              }
            }, 3, 2),
          }),
        ),
        sh = (schuhG = new T.Group()),
        form = new T.Shape();
      for (let i = 0; i <= 40; i++) {
        const w = (i / 40) * Math.PI * 2,
          y = Math.sin(w),
          x = Math.cos(w) * (7.3 + (y > 0 ? 0.9 : -0.6) * Math.abs(y));
        form[i ? "lineTo" : "moveTo"](x, y * 14.5);
      }
      const so = eig(new T.ExtrudeGeometry(form, { depth: 0.7, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.3, bevelSegments: 2 }));
      so.rotateX(-Math.PI / 2);
      teil(sh, so, M("#d9c7a4", { roughness: 1 }), 0, 0.1, 1).receiveShadow = true;
      const ka = eig(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
        kp = ka.attributes.position,
        ix = ka.index.array,
        neu = [];
      for (let i = 0; i < kp.count; i++) kp.setZ(i, Math.min(kp.getZ(i), 0.12));
      for (let i = 0; i < ix.length; i += 3) {
        // hinten offen lassen
        if (![0, 1, 2].every((j) => kp.getZ(ix[i + j]) > 0.119)) neu.push(ix[i], ix[i + 1], ix[i + 2]);
      }
      ka.setIndex(neu);
      teil(sh, ka, karo, 0, 0.6, -1, 8.3, 8.2, 12.6);
      teil(sh, kugel, M("#fbf3e4", { roughness: 1 }), 0, 8.6, -3, 2.2, 1.9, 2.2);
      const [x, z, w] = zi.schuh;
      sh.position.set(x, 0, z);
      sh.rotation.y = w;
      raum.add(sh);
      pfeilZ = teil(raum, new T.ConeGeometry(3, 6, 4), new T.MeshBasicMaterial({ color: lin("#ffb52e") }), x, 24, z, 1, 1, 1, false);
      pfeilZ.geometry.eigen = pfeilZ.material.eigen = true;
      pfeilZ.rotation.x = Math.PI;
      // Körbchen
      const ko = teil(raum, eig(new T.TorusGeometry(7, 1.9, 8, 26)), M("#9a6a3a", { roughness: 1 }), zi.katze[0], 1.5, zi.katze[1]);
      ko.rotation.x = Math.PI / 2;
      teil(raum, rohr, M("#c92f45", { roughness: 1 }), zi.katze[0], 0.6, zi.katze[1], 6.5, 1, 6.5);
      gaeste = zi.l.map((_, i) => {
        const g = hut(["#e9a52b", "#3f8f7a", "#c2566a", "#5a78c9"][(i + s.h * 2) % 4], i + s.h);
        raum.add(g);
        bar.blobs.push([g, 6.5, 0.6]);
        return g;
      });
    }
    // Bälle mit Ring in Spielerfarbe
    const baelle = pl.map((_, i) => {
      const g = new T.Group();
      g.kern = teil(g, kugel, mat("#fff", { roughness: 0.25, envMapIntensity: 0.8 }), 0, R, 0, R, R, R);
      g.kern.material.color.copy(lin(a.COL[i])).lerp(lin("#ffffff"), 0.1);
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
    const kz = new T.Group(),
      fell = mat("#d98232", { roughness: 1 }),
      hell = mat("#f6e4c8", { roughness: 1 });
    kz.leib = new T.Group();
    kz.add(kz.leib);
    teil(kz.leib, kugel, fell, 0, 4.3, -1, 2.7, 2.7, 5);
    teil(kz.leib, kugel, hell, 0, 3.7, 1.5, 2.1, 2.2, 2.9);
    for (let i = 0; i < 3; i++) teil(kz.leib, kugel, M("#9a5218", { roughness: 1 }), 0, 6.3 - i * 0.15, -0.2 - i * 1.7, 1.9, 0.8, 0.55);
    const kk = (kz.kopf = new T.Group());
    kk.position.set(0, 6.7, 4.5);
    kz.leib.add(kk);
    teil(kk, kugel, fell, 0, 0, 0, 2.5, 2.25, 2.2);
    teil(kk, kugel, hell, 0, -0.7, 1.5, 1.2, 0.9, 1);
    teil(kk, kugel, M("#d86a78"), 0, -0.3, 2.45, 0.35, 0.25, 0.2, false);
    for (const x of [-1, 1]) {
      const o = teil(kk, new T.ConeGeometry(0.95, 2.1, 4), fell, x * 1.45, 2.3, -0.2);
      o.rotation.z = -x * 0.2;
      teil(kk, kugel, M("#e6d24a"), x * 0.95, 0.35, 1.9, 0.55, 0.6, 0.35, false);
      teil(kk, kugel, M("#14100c"), x * 0.95, 0.35, 2.2, 0.2, 0.5, 0.15, false);
    }
    kz.bein = [[-1.4, 2.2], [1.4, 2.2], [-1.4, -3.8], [1.4, -3.8]].map(([x, z]) => {
      const g = new T.Group();
      g.position.set(x, 3.4, z);
      teil(g, rohr, fell, 0, -1.6, 0, 0.7, 3.4, 0.7);
      teil(g, kugel, hell, 0, -3, 0.35, 0.85, 0.55, 1.1);
      kz.leib.add(g);
      return g;
    });
    kz.schw = [0, 1, 2, 3].map((i) => teil(kz.leib, kugel, i == 3 ? hell : fell, 0, 5, -6 - i * 1.7, 0.8, 0.8, 1.4));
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
          g.position.set(x, q.g ? 4.2 : f ? 0.6 : 0, z);
          g.ring.visible = !q.f && !q.g;
          g.ring.scale.setScalar(i == ichI && still && !q.s && darf() ? 1 + 0.15 * Math.sin(mt * 5) : 1);
          if (m > 0.001 && m < 20) g.kern.rotateOnWorldAxis(V(dz / m, 0, -dx / m), m / R);
        });
        // Gäste
        gaeste.forEach((g, i) => {
          const q = gast(Z().l[i], zt),
            w = Math.sin(zt * (q.tanz ? 9 : 8) + i) * (q.g ? 0.62 : 0);
          g.position.set(q.x, q.tanz ? Math.abs(Math.sin(zt * 6.6 + i)) * 1.5 : 0, q.z);
          g.rotation.y = q.a;
          g.bein[0].rotation.x = w;
          g.bein[1].rotation.x = -w;
          g.leib.rotation.z = Math.sin(zt * 3.3 + i * 2) * (q.tanz ? 0.16 : 0.07);
          g.arm[0].rotation.x = q.tanz ? -2.5 + Math.sin(zt * 6.6 + i) * 0.5 : -w * 0.8;
          g.arm[1].rotation.x = -1.35 + Math.sin(zt * 2 + i) * 0.15;
        });
        const bt = Math.floor(zt / 1.9),
          bu = (zt / 1.9) % 1;
        boxen.forEach((g) => g.f.scale.set(1 + 2.5 * Math.max(0, 1 - bu * 6), 1, 1));
        if (boxen.length && bt != bassAlt && s.ph == "spiel") ring([58], 0.3, 0.3, 0, 0.6);
        bassAlt = bt;
        // Katze
        const kx = p[n * 2],
          kzz = p[n * 2 + 1],
          pp = s.k.p,
          lauf = pp != "schlaf",
          h = lauf ? Math.sin(mt * 19) : 0;
        kz.position.set(kx, lauf ? Math.abs(Math.sin(mt * 9.5)) * 1.5 : -1.3, kzz);
        kz.rotation.y = p[n * 2 + 2];
        kz.bein.forEach((g, i) => (g.rotation.x = lauf ? h * (i == 0 || i == 3 ? 0.8 : -0.8) : 1.45));
        kz.kopf.position.y = lauf ? 6.7 : 4.6;
        kz.kopf.rotation.x = lauf ? 0 : 0.45;
        kz.leib.scale.y = lauf ? 1 : 0.84 + 0.03 * Math.sin(mt * 1.9);
        kz.schw.forEach((o, i) => {
          const w = Math.sin(mt * (lauf ? 5 : 0.9) - i * 0.7);
          o.position.set(w * i * 0.55 + (lauf ? 0 : i * 1.3), lauf ? 5 + i * 1.1 : 3, -5.6 - i * (lauf ? 1.15 : 1));
        });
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
      },
    };
  },
});
