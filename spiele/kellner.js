/* Kellner-Chaos: zu viert ein Tablett tragen, jeder zieht an seiner Ecke.
   Das Tablett ist mit Absicht träge: So fällt die Verzögerung im Netz nicht auf. Der eigene Daumen wird sofort angezeigt.
   Maße in cm auf dem Tisch, Theke hinten bei z = -118. */
DFGames.add({
  id: "kellner",
  name: "Kellner-Chaos",
  min: 1,
  max: 4,
  sprung: 40,
  kurz: "Alle zusammen: Vier Leute tragen ein Tablett, jeder zieht an seiner Ecke. Bringt die Gläser heil zu den Gästen.",
  regeln: [
    "Ihr spielt zusammen. Jeder steuert mit dem Daumen den Kellner an seiner Ecke. Das Tablett geht dahin, wo alle zusammen hinziehen.",
    "An der Theke kurz stehen bleiben, dann stellt der Wirt Gläser drauf.",
    "Gäste mit Sprechblase warten. Fahrt nah heran und werdet langsam, dann nehmen sie sich ihre Gläser. Je schneller, desto mehr Trinkgeld.",
    "Ruckartig losziehen, bremsen oder anstoßen lässt die Gläser rutschen. Wer gegen die anderen zieht, dessen Ecke sackt ab.",
    "Zerbrochenes kostet 1 €, ein Gast, der genervt geht, kostet 3 €.",
    "Feierabend ist nach zweieinhalb Minuten. Fehlt jemand, trägt eine Aushilfe die Ecke und zieht einfach mit.",
  ],
  icon: '<ellipse cx="24" cy="30" rx="19" ry="5" fill="#c9c2b8"/><ellipse cx="24" cy="29" rx="16" ry="3.6" fill="#8d877d"/><path d="M11 17h8l-1 12h-6z" fill="#e9a52b"/><path d="M29 15h8l-1 13h-6z" fill="#c92f45"/><path d="M20 12h8l-1 16h-6z" fill="#ffb52e"/><path d="M20 12a3 3 0 0 1 4-3 3 3 0 0 1 4 3z" fill="#fbf3e4"/><path d="M5 36l-3 6M43 36l3 6M14 37l-1 6M34 37l1 6" stroke="#fbf3e4" stroke-width="2.4" stroke-linecap="round"/>',
  create(a) {
    const { T, bar, V, clamp, lerp, root, ui, snd, noise, ring, buzz, calm, any } = a,
      ZEIT = 150,
      VM = 46, // Höchsttempo
      TR = 2.1, // Trägheit: 1/Sekunden bis zum Tempo
      HAFT = 54, // ab dieser Beschleunigung rutschen Gläser
      GLEIT = 26,
      TB = 15, // halbe Tablettbreite
      ECK = 17.5,
      MAXG = 6,
      HOCH = 14.6, // so hoch tragen sie das Tablett
      ECKE = [[-1, 1], [1, -1], [1, 1], [-1, -1]], // erst gegenüber, dann der Rest
      TISCH = [[-40, -40, -1], [40, -26, 1], [-40, 40, -1], [40, 54, 1], [0, 108, 0]],
      WAND = [[-51, 8, 11, 2], [51, 14, 11, 2], [0, -118, 48, 8]], // x, z, halbe Breite, halbe Tiefe
      NASS = [0, -34, 15],
      LAUF = [{ x: 50, z: -66, v: 13 }, { x: 50, z: 76, v: 16 }];
    const ichI = a.ich;
    let s = { z: ZEIT, eu: 0, g: 0, k: 0, w: 0, t: TISCH.map(() => [0, 0, 0]), gl: Array(MAXG).fill(0), end: 0 },
      P = { x: 0, z: -80, f: 0, vx: 0, vz: 0, w: 0, tx: 0, tz: 0 }, // Tablett
      U = [[0, 0], [0, 0], [0, 0], [0, 0]], // wie die Ecken ziehen
      gl = Array.from({ length: MAXG }, () => ({ x: 0, z: 0, vx: 0, vz: 0 })),
      zeit = ZEIT,
      uhr = 0,
      ein = {}, // Daumen je Spieler {x, z, t}
      lade = 0,
      gib = 0,
      neu = 1.5,
      wait = 0,
      rumms = -9;
    const slot = (i) => [((i % 3) - 1) * 8.5, i < 3 ? -5 : 5],
      zahl = () => s.gl.reduce((n, v) => n + v, 0),
      eckeW = (i, x = P.x, z = P.z, f = P.f) => {
        const [ex, ez] = ECKE[i],
          c = Math.cos(f),
          q = Math.sin(f);
        return [x + (ex * c + ez * q) * ECK, z + (-ex * q + ez * c) * ECK];
      },
      gast = (l, t) => {
        const T1 = (2 * l.x) / l.v,
          q = (t + l.z) % (2 * T1 + 3),
          hin = q < T1 + 1.5;
        return { x: hin ? Math.min(l.x, -l.x + q * l.v) : Math.max(-l.x, l.x - (q - T1 - 1.5) * l.v), z: l.z, r: hin ? 1 : -1, g: q < T1 || (q > T1 + 1.5 && q < 2 * T1 + 1.5) };
      };
    function step(dt) {
      if (s.end) {
        if ((wait += dt) > 2.2) {
          const st = s.eu >= 120 ? 3 : s.eu >= 75 ? 2 : s.eu >= 35 ? 1 : 0;
          a.finish({
            title: ["Das üben wir noch", "Ganz ordentlich!", "Starke Truppe!", "Traum-Team!"][st],
            text: `${"★".repeat(st)}${"☆".repeat(3 - st)}  ${s.eu} € Trinkgeld`,
            rows: [{ name: "Gläser gebracht", val: s.g, col: "#2f9e5b" }, { name: "Zerbrochen", val: s.k, col: "#c92f45" }, { name: "Gäste gegangen", val: s.w, col: "#e9a52b" }],
          });
        }
        return;
      }
      uhr += dt;
      zeit -= dt;
      s.z = Math.max(0, Math.ceil(zeit));
      // Ecken: echte Spieler, sonst zieht die Aushilfe etwas verspätet mit
      let mx = 0,
        mz = 0,
        n = 0;
      const echt = [0, 1, 2, 3].map((i) => {
        const p = a.players[i];
        if (!p || !a.here(p.id)) return null;
        const e = ein[p.id],
          q = e && uhr - e.t < 0.9 ? [e.x, e.z] : [0, 0];
        mx += q[0];
        mz += q[1];
        n++;
        return q;
      });
      if (n) (mx /= n), (mz /= n);
      for (let i = 0; i < 4; i++) {
        const z = echt[i] || [mx, mz],
          k = 1 - Math.exp(-dt * (echt[i] ? 14 : 5));
        U[i][0] += (z[0] - U[i][0]) * k;
        U[i][1] += (z[1] - U[i][1]) * k;
      }
      const ux = U.reduce((q, u) => q + u[0], 0) / 4,
        uz = U.reduce((q, u) => q + u[1], 0) / 4,
        nass = Math.hypot(P.x - NASS[0], P.z - NASS[1]) < NASS[2] + 6 ? 0.42 : 1,
        vx0 = P.vx,
        vz0 = P.vz;
      P.vx += (ux * VM - P.vx) * TR * nass * dt;
      P.vz += (uz * VM - P.vz) * TR * nass * dt;
      let dreh = 0;
      for (let i = 0; i < 4; i++) {
        const [cx, cz] = eckeW(i),
          rx = (cx - P.x) / ECK,
          rz = (cz - P.z) / ECK;
        dreh += rz * (U[i][0] - ux) - rx * (U[i][1] - uz);
      }
      P.w += (dreh * 0.42 - P.w) * 2.6 * dt;
      P.x += P.vx * dt;
      P.z += P.vz * dt;
      P.f += P.w * dt;
      // Anstoßen: Kellner sind Kreise an den Ecken
      let stoss = 0;
      const druck = (cx, cz, nx, nz, e, gvx = 0, gvz = 0) => {
        P.x += nx * e;
        P.z += nz * e;
        const rx = cx - P.x,
          rz = cz - P.z,
          v = (P.vx + P.w * rz - gvx) * nx + (P.vz - P.w * rx - gvz) * nz;
        if (v < 0) {
          P.vx -= v * nx * 1.12;
          P.vz -= v * nz * 1.12;
          P.w -= (v * (rz * nx - rx * nz)) / 900;
          stoss = Math.max(stoss, -v);
        }
      };
      const L = LAUF.map((l) => [gast(l, uhr), l.v]);
      for (let i = 0; i < 4; i++) {
        const r = 4;
        let [cx, cz] = eckeW(i);
        if (cx < -62 + r) druck(cx, cz, 1, 0, -62 + r - cx);
        if (cx > 62 - r) druck(cx, cz, -1, 0, cx - 62 + r);
        if (cz < -128 + r) druck(cx, cz, 0, 1, -128 + r - cz);
        if (cz > 128 - r) druck(cx, cz, 0, -1, cz - 128 + r);
        [cx, cz] = eckeW(i);
        for (const [x, z, w, d] of WAND) {
          const px = clamp(cx, x - w, x + w),
            pz = clamp(cz, z - d, z + d),
            m = Math.hypot(cx - px, cz - pz);
          if (m < r && m > 0.001) druck(cx, cz, (cx - px) / m, (cz - pz) / m, r - m);
          else if (m <= 0.001) druck(cx, cz, 0, cz > z ? 1 : -1, d + r - Math.abs(cz - z));
        }
        [cx, cz] = eckeW(i);
        for (const [x, z] of TISCH) {
          const m = Math.hypot(cx - x, cz - z) || 0.01;
          if (m < 9 + r) druck(cx, cz, (cx - x) / m, (cz - z) / m, 9 + r - m);
        }
        for (const [g, v] of L) {
          const m = Math.hypot(cx - g.x, cz - g.z) || 0.01;
          if (m < 4 + r) druck(cx, cz, (cx - g.x) / m, (cz - g.z) / m, 4 + r - m, g.g ? g.r * v : 0, 0);
        }
      }
      // Tische dürfen auch nicht unters Tablett geraten
      for (const [x, z] of TISCH) {
        const m = Math.hypot(P.x - x, P.z - z) || 0.01;
        if (m < 26) druck(P.x, P.z, (P.x - x) / m, (P.z - z) / m, 26 - m);
      }
      if (stoss > 14 && uhr - rumms > 0.35) {
        rumms = uhr;
        a.event({ bums: +Math.min(1, stoss / 50).toFixed(2) });
      }
      // Neigung: Wer anders zieht als der Rest, dessen Ecke sackt ab
      let kx = 0,
        kz = 0;
      for (let i = 0; i < 4; i++) {
        const h = Math.max(0, Math.hypot(U[i][0] - ux, U[i][1] - uz) - 0.15) * 5.2;
        kx += (ECKE[i][0] * h) / (4 * ECK);
        kz += (ECKE[i][1] * h) / (4 * ECK);
      }
      P.tx += (kx - P.tx) * 5 * dt;
      P.tz += (kz - P.tz) * 5 * dt;
      // Gläser rutschen: Trägheit im Bezug zum Tablett plus Gefälle
      const c = Math.cos(P.f),
        q = Math.sin(P.f),
        ax = (P.vx - vx0) / dt,
        az = (P.vz - vz0) / dt,
        bx = -(ax * c - az * q),
        bz = -(ax * q + az * c),
        gx = clamp(bx, -900, 900) + P.tx * 620,
        gz = clamp(bz, -900, 900) + P.tz * 620,
        g = Math.hypot(gx, gz);
      gl.forEach((o, i) => {
        if (!s.gl[i]) return;
        const v = Math.hypot(o.vx, o.vz);
        if (v < 0.5 && g < HAFT) o.vx = o.vz = 0;
        else {
          o.vx += gx * dt;
          o.vz += gz * dt;
          const w = Math.hypot(o.vx, o.vz) || 1,
            r = Math.max(0, w - GLEIT * dt) / w;
          o.vx = clamp(o.vx * r, -60, 60);
          o.vz = clamp(o.vz * r, -60, 60);
          o.x += o.vx * dt;
          o.z += o.vz * dt;
        }
        for (let j = 0; j < i; j++) {
          if (!s.gl[j]) continue;
          const e = gl[j],
            dx = o.x - e.x,
            dz = o.z - e.z,
            m = Math.hypot(dx, dz) || 0.01;
          if (m >= 6.4) continue;
          const nx = dx / m,
            nz = dz / m,
            h = (o.vx - e.vx) * nx + (o.vz - e.vz) * nz;
          o.x += (nx * (6.4 - m)) / 2;
          o.z += (nz * (6.4 - m)) / 2;
          e.x -= (nx * (6.4 - m)) / 2;
          e.z -= (nz * (6.4 - m)) / 2;
          if (h < 0) {
            o.vx -= h * nx * 0.8;
            o.vz -= h * nz * 0.8;
            e.vx += h * nx * 0.8;
            e.vz += h * nz * 0.8;
            if (h < -9) a.event({ kling: 1 });
          }
        }
        // Der Rand hält langsame Gläser auf
        for (const q of ["x", "z"])
          if (Math.abs(o[q]) > TB - 2.5 && Math.abs(o["v" + q]) < 13 && Math.abs(o[q]) < TB) {
            o[q] = Math.sign(o[q]) * (TB - 2.5);
            if (o["v" + q] * o[q] > 0) o["v" + q] *= -0.2;
          }
        if (Math.abs(o.x) > TB || Math.abs(o.z) > TB) {
          s.gl[i] = 0;
          s.k++;
          s.eu = Math.max(0, s.eu - 1);
          const X = clamp(o.x, -TB - 2, TB + 2),
            ZZ = clamp(o.z, -TB - 2, TB + 2);
          a.event({ bruch: [Math.round(P.x + X * c + ZZ * q), Math.round(P.z - X * q + ZZ * c)] });
        }
      });
      const v = Math.hypot(P.vx, P.vz);
      // Theke: Der Wirt stellt nach
      if (P.z < -75 && Math.abs(P.x) < 46 && v < 12 && zahl() < MAXG) {
        if ((lade += dt) > 0.55) {
          lade = 0;
          for (let i = 0; i < MAXG; i++) {
            const [x, z] = slot(i);
            if (s.gl[i] || gl.some((o, j) => s.gl[j] && Math.hypot(o.x - x, o.z - z) < 6.4)) continue;
            s.gl[i] = 1;
            Object.assign(gl[i], { x, z, vx: 0, vz: 0 });
            a.event({ stell: 1 });
            break;
          }
        }
      } else lade = 0;
      // Tische: [Wunsch, Geduld 0..100, schon serviert]
      gib = Math.max(0, gib - dt);
      s.t.forEach((t, i) => {
        if (t[0] > 0) {
          const [x, z] = TISCH[i];
          t.g = (t.g ?? t[1]) - (dt * 100) / 46;
          t[1] = Math.max(0, Math.ceil(t.g / 5) * 5);
          if (gib <= 0 && v < 17 && zahl() && Math.hypot(P.x - x, P.z - z) < 38) {
            // Das Glas, das dem Tisch am nächsten steht
            const dx = x - P.x,
              dz = z - P.z,
              lx = dx * c - dz * q,
              lz = dx * q + dz * c;
            let b = -1,
              d = 1e9;
            gl.forEach((o, j) => {
              const m = Math.hypot(o.x - lx, o.z - lz);
              if (s.gl[j] && m < d) (d = m), (b = j);
            });
            s.gl[b] = 0;
            s.g++;
            s.eu += 2;
            t[0]--;
            t[2]++;
            gib = 0.42;
            a.event({ hier: i, j: b });
            if (!t[0]) {
              const tr = 1 + Math.round(t.g / 25);
              s.eu += tr;
              t.g = 0;
              t[1] = 0;
              t.weg = uhr + 9;
              a.event({ satt: i, tr });
            }
          } else if (t.g <= 0) {
            t[0] = t[1] = t[2] = 0;
            t.g = 0;
            t.weg = uhr + 7;
            s.w++;
            s.eu = Math.max(0, s.eu - 3);
            a.event({ sauer: i });
          }
        } else if (t[2] && uhr > (t.weg || 0)) t[2] = 0;
      });
      if ((neu -= dt) < 0) {
        const fr = s.t.map((t, i) => (!t[0] && !t[2] && uhr > (t.weg || 0) ? i : -1)).filter((i) => i >= 0),
          offen = s.t.filter((t) => t[0]).length;
        neu = 1;
        if (fr.length && offen < (zeit > 100 ? 2 : 3)) {
          const i = fr[Math.floor(Math.random() * fr.length)];
          s.t[i] = [1 + Math.floor(Math.random() * (zeit > 110 ? 2 : 3)), 100, 0];
          neu = 6;
          a.event({ ruf: i });
        }
      }
      if (zeit <= 0) {
        s.end = 1;
        wait = 0;
        a.event({ aus: 1 });
        a.sync();
      }
    }

    // -------- Szene
    const { M, kiste, teil, gast: mensch, lache, zimmer, ende } = DFGames.figuren(a),
      { mat, lin } = bar;
    // Gastraum mit Theke, Tischen und Hockern: fertig ausgeleuchtet aus Blender (tools/blender/stuben.py)
    zimmer("saal");
    const wirt = mensch("#efe9dc", 1);
    wirt.g.position.set(8, 2.2, -124.6);
    {
      const o = lache(NASS[2] * 1.05, "#bcd2dc", 1.4, 0.2);
      o.position.set(NASS[0], 0.16, NASS[1]);
      root.add(o);
    }
    // Tische mit Gästen, Blase und Gläsern
    const blase = [1, 2, 3].map((n) => {
      const t = bar.tex(160, 160, (g) => {
        g.fillStyle = "#fbf3e4";
        g.beginPath();
        g.moveTo(62, 122);
        g.lineTo(80, 156);
        g.lineTo(98, 122);
        g.fill();
        g.beginPath();
        g.arc(80, 70, 62, 0, 7);
        g.fill();
        for (let i = 0; i < n; i++) {
          const x = 80 + (i - (n - 1) / 2) * 34;
          g.fillStyle = "#e08a12";
          g.fillRect(x - 12, 58, 24, 38);
          g.fillStyle = "#fff";
          g.strokeStyle = "#b9a27a";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x - 6, 54, 8, 0, 7);
          g.arc(x + 6, 53, 8, 0, 7);
          g.fill();
          g.strokeRect(x - 12, 58, 24, 38);
        }
      });
      return new T.SpriteMaterial({ map: t, depthTest: false, toneMapped: false });
    });
    const krug = DFDinge.seidel(a, { r: 5, h: 14.5 }),
      glas = () => {
        const g = new T.Group(),
          k = krug();
        k.scale.setScalar(0.49);
        k.fuellung(0.97);
        g.add(k);
        g.bewegt = k.bewegt;
        return g;
      };
    const tische = TISCH.map(([x, z, seite], i) => {
      const g = new T.Group();
      g.position.set(x, 0, z);
      root.add(g);
      g.leute = [0, 1].map((k) => {
        const w = seite ? (seite * Math.PI) / 2 + (k ? 0.75 : -0.75) : k ? 0.8 : -0.8,
          f = mensch(["#2f7a68", "#a8405a", "#3f62b8", "#c98a1e", "#7a4a9a"][(i * 2 + k) % 5], i * 2 + k);
        f.g.position.set(x + Math.sin(w) * 14, 0.05, z + Math.cos(w) * 14);
        f.g.rotation.y = w + Math.PI;
        return f;
      });
      g.gl = [0, 1, 2].map((k) => {
        const o = glas(k);
        o.position.set(Math.cos(k * 2.1 + i) * 4.6, 9.75, Math.sin(k * 2.1 + i) * 4.6);
        g.add(o);
        return o;
      });
      g.bl = new T.Sprite(blase[0]);
      g.bl.position.set(0, 34, 0);
      g.bl.renderOrder = 8;
      g.add(g.bl);
      const bk = (c, o) => {
        const m = new T.Sprite(new T.SpriteMaterial({ color: lin(c), depthTest: false, toneMapped: false }));
        m.renderOrder = o;
        m.position.set(0, 25, 0);
        g.add(m);
        return m;
      };
      g.b0 = bk("#1b120e", 9);
      g.b1 = bk("#2f9e5b", 10);
      return g;
    });
    const laeufer = LAUF.map((_, i) => {
      const f = mensch(["#7a4a9a", "#c98a1e"][i], i + 5, { becher: true });
      bar.blobs.push([f.g, 6.5, 0.6]);
      return f;
    });
    // Tablett
    const tab = new T.Group();
    root.add(tab);
    const silber = mat("#cfd3d6", { metalness: 0.9, roughness: 0.28, envMapIntensity: 1 });
    {
      // Blech mit runden Ecken und hochgezogenem Rand
      const ring = (h, e) => {
          const s1 = new T.Shape(),
            b = TB + e,
            r = 3.2 + e;
          s1.moveTo(-b + r, -b);
          for (const [X, Y, w] of [[b - r, -b + r, -Math.PI / 2], [b - r, b - r, 0], [-b + r, b - r, Math.PI / 2], [-b + r, -b + r, Math.PI]]) s1.absarc(X, Y, r, w, w + Math.PI / 2, false);
          s1.closePath(); // sonst fehlt hinten ein Stück Rand
          return s1.getPoints(8).map((q) => [q.x, h, q.y]);
        },
        P = [],
        I = [],
        L = [ring(-0.5, 0.2), ring(-0.35, 0.9), ring(0.95, 1.5), ring(1.15, 1.8), ring(1.05, 1.95), ring(0.85, 1.7), ring(-0.6, 1), ring(-0.75, 0.2)],
        N = L[0].length;
      L.forEach((q) => q.forEach((v) => P.push(...v)));
      for (let j = 0; j < L.length - 1; j++)
        for (let i = 0; i < N - 1; i++) {
          const e = j * N + i;
          I.push(e, e + 1, e + N, e + 1, e + N + 1, e + N);
        }
      for (const [j, u] of [[0, 1], [L.length - 1, 0]]) {
        const m = P.length / 3;
        P.push(0, L[j][0][1], 0);
        for (let i = 0; i < N - 1; i++) u ? I.push(m, j * N + i + 1, j * N + i) : I.push(m, j * N + i, j * N + i + 1);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      silber.side = T.DoubleSide;
      teil(tab, g, silber, 0, 0, 0);
      const s2 = new T.Shape();
      ring(0, -0.4).forEach(([X, , Y], i) => s2[i ? "lineTo" : "moveTo"](X, Y));
      const k2 = new T.ShapeGeometry(s2);
      k2.rotateX(-Math.PI / 2);
      const gummi = bar.tex(128, 128, (g, w, h) => {
        g.fillStyle = "#23302c";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = ["#1b2623", "#2c3b36", "#202c28"][i % 3];
          g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
      }, 0.12, 0.12);
      teil(tab, k2, mat("#fff", { map: gummi, roughness: 0.92 }), 0, -0.36, 0);
    }
    const vis = gl.map((_, i) => {
      const o = glas(i);
      tab.add(o);
      return o;
    });
    bar.blobs.push([tab, 20, 0.5]);
    const pm = [0, 1, 2, 3].map((i) => new T.MeshBasicMaterial({ color: lin(a.players[i] ? a.COL[i] : "#b9b0a6"), transparent: true, opacity: 0.9, depthWrite: false }));
    const kell = [0, 1, 2, 3].map((i) => {
      const f = mensch(a.players[i] ? a.COL[i] : "#6d6660", i + 2);
      bar.blobs.push([f.g, 6.5, 0.6]);
      // Pfeil am Boden: wohin zieht diese Ecke?
      const p = new T.Group(),
        s1 = new T.Mesh(new T.PlaneGeometry(1.8, 1), pm[i]),
        s2 = new T.Mesh(new T.CircleGeometry(2.6, 3), pm[i]);
      s1.rotation.x = s2.rotation.x = -Math.PI / 2;
      s2.rotation.z = Math.PI / 2;
      p.add(s1, s2);
      p.s1 = s1;
      p.s2 = s2;
      root.add(p);
      f.pf = p;
      const r = new T.Mesh(new T.RingGeometry(5, 6, 30), pm[i]);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.12;
      root.add(r);
      f.ring = r;
      return f;
    });
    const scherben = [];

    // -------- Bedienung: Daumen irgendwo aufsetzen und ziehen
    const st = document.createElement("style"),
      knopf = document.createElement("div");
    st.textContent = `.stick{position:absolute;width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;background:#1b120e66;border:3px solid var(--sc,#fff)}
      .stick i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:var(--sc,#fff)} .stick.ruht{opacity:.45}
      .zettel{position:absolute;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:#fbf3e4;color:#241503;display:grid;place-items:center;font:900 20px/1 var(--big);border:4px solid var(--q)}
      .zettel[hidden]{display:none} .zettel i{position:absolute;inset:-13px;transform:rotate(var(--w))} .zettel i::after{content:"";position:absolute;left:50%;top:-1px;margin-left:-7px;border:7px solid transparent;border-bottom-color:#fbf3e4;border-top:0}`;
    knopf.className = "stick ruht";
    knopf.innerHTML = "<i></i>";
    knopf.style.setProperty("--sc", ichI >= 0 ? a.COL[ichI] : "#fff");
    // Wer außerhalb des Bildes wartet, bekommt einen Zettel am Rand
    const zettel = TISCH.map(() => {
      const e = document.createElement("div");
      e.className = "zettel";
      e.innerHTML = '<i></i><b></b>';
      e.hidden = true;
      ui.append(e);
      return e;
    });
    ui.append(st, knopf);
    let drag = null,
      ich = [0, 0],
      sent = 0,
      mt = 0,
      los = true,
      gesagt = false,
      zapp = 0;
    const heimat = () => {
      knopf.style.left = "50%";
      knopf.style.top = `calc(100% - ${innerHeight > innerWidth ? 142 : 96}px - var(--sb))`;
      knopf.firstChild.style.transform = "";
      knopf.classList.add("ruht");
    };
    heimat();
    const melde = (sicher) => {
      if (ichI < 0) return;
      sent = performance.now();
      a.send({ j: [+ich[0].toFixed(2), +ich[1].toFixed(2)] }, !sicher);
    };
    a.on("pointerdown", (e) => {
      if (drag || s.end) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      knopf.style.left = e.clientX + "px";
      knopf.style.top = e.clientY + "px";
      knopf.classList.remove("ruht");
    });
    a.on("pointermove", (e) => {
      if (!drag || e.pointerId != drag.id) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y,
        m = Math.hypot(dx, dy) || 1,
        k = clamp((m - 5) / 50, 0, 1),
        z = Math.min(m, 50);
      ich = [(dx / m) * k, (dy / m) * k];
      knopf.firstChild.style.transform = `translate(${(dx / m) * z}px,${(dy / m) * z}px)`;
      if (performance.now() - sent > 80) melde();
    });
    const hoch = (e) => {
      if (!drag || e.pointerId != drag.id) return;
      drag = null;
      ich = [0, 0];
      melde(true);
      heimat();
    };
    a.on("pointerup", hoch);
    a.on("pointercancel", hoch);

    const W1 = V(0, 0, 0);
    return {
      start() {
        a.sync();
      },
      step,
      input(id, m) {
        if (!Array.isArray(m.j)) return;
        let [x, z] = m.j.map((v) => (Number.isFinite(v) ? v : 0));
        const l = Math.max(1, Math.hypot(x, z));
        ein[id] = { x: x / l, z: z / l, t: uhr };
      },
      state: () => ({ ...s, t: s.t.map((t) => [t[0], t[1], t[2]]), gl: [...s.gl] }),
      nums: () => [P.x, P.z, P.f * 10, P.tx * 100, P.tz * 100, uhr, P.vx, P.vz, P.w * 10, ...U.flatMap((u) => [u[0] * 10, u[1] * 10]), ...gl.flatMap((o) => [o.x, o.z])],
      load(q, p) {
        s = { ...q, t: q.t.map((t) => [...t]), gl: [...q.gl] };
        P = { x: p[0], z: p[1], f: p[2] / 10, tx: p[3] / 100, tz: p[4] / 100, vx: p[6], vz: p[7], w: p[8] / 10 };
        uhr = p[5];
        U = U.map((_, i) => [p[9 + i * 2] / 10, p[10 + i * 2] / 10]);
        gl = gl.map((_, i) => ({ x: p[17 + i * 2], z: p[18 + i * 2], vx: 0, vz: 0 }));
        s.t.forEach((t) => (t.weg = uhr + 5));
        zeit = s.z || (s.end ? 0 : 1);
        ein = {};
        neu = 3;
        wait = 0;
        rumms = -9;
      },
      event(e) {
        if (e.bums) {
          snd.wood(0.4 + e.bums * 0.6);
          buzz(20 + e.bums * 40);
        } else if (e.kling) snd.glass(0.25);
        else if (e.stell) {
          snd.glass(0.12);
          snd.wood(0.25);
        } else if (e.bruch) {
          const [x, z] = e.bruch;
          snd.glass(1);
          noise(0.25, 3200, 0.7, 0.25, "bandpass", 1800);
          a.puff(x, 3, z, "splitter", 1.6);
          a.puff(x, 3, z, "bier", 1.2);
          buzz(40);
          const o = lache(4 + Math.random() * 3, "#8a4204", x + z, 0.55);
          o.position.set(x, 0.16 + scherben.length * 0.002, z);
          root.add(o);
          scherben.push(o);
          if (scherben.length > 16) root.remove(scherben.shift());
        } else if (e.hier != null) {
          snd.glass(0.3);
          ring([880], 0.12, 0.1, 0, 1.2);
        } else if (e.satt != null) {
          snd.good();
          a.tell("+" + e.tr + " € Trinkgeld", any(["Danke, ihr Lieben!", "Prost!", "Stimmt so."]));
        } else if (e.sauer != null) {
          ring([220, 165], 0.4, 0.2, 0, 0.7);
          a.tell("Der Gast ist weg!", "Zu lange gewartet, 3 € weniger.");
        } else if (e.ruf != null) ring([1320, 1760], 0.18, 0.1);
        else if (e.aus) {
          snd.win();
          a.tell("Feierabend!", "");
          drag = null;
          ich = [0, 0];
          heimat();
        }
      },
      draw(dt, p) {
        mt += dt;
        if (!gesagt) {
          gesagt = true;
          a.tell("Kellner-Chaos", ichI >= 0 ? "Du trägst die Ecke in deiner Farbe." : "");
        }
        if (drag && performance.now() - sent > 260) melde();
        const x = p[0],
          z = p[1],
          f = p[2] / 10,
          v = Math.hypot(p[6], p[7]),
          zt = p[5];
        tab.position.set(x, HOCH + Math.sin(mt * 13) * Math.min(0.35, v * 0.012), z);
        tab.rotation.set(0, f, 0);
        tab.rotateX(p[4] / 100 * 1.9);
        tab.rotateZ((-p[3] / 100) * 1.9);
        vis.forEach((o, i) => {
          o.visible = !!s.gl[i];
          const X = p[17 + i * 2],
            ZZ = p[18 + i * 2];
          o.position.set(X, -0.34, ZZ);
          const r = o.alt ? Math.hypot(X - o.alt[0], ZZ - o.alt[1]) / Math.max(dt, 0.004) : 0;
          o.rotation.z = lerp(o.rotation.z, Math.min(0.2, r * 0.008) * Math.sin(mt * 22 + i), 0.3);
          // Das Bier schwappt mit der Beschleunigung
          const vx = o.alt ? (X - o.alt[0]) / Math.max(dt, 0.004) + p[6] : 0,
            vz = o.alt ? (ZZ - o.alt[1]) / Math.max(dt, 0.004) + p[7] : 0;
          if (o.visible) o.bewegt(dt, o.va ? clamp((vx - o.va[0]) / Math.max(dt, 0.004), -900, 900) : 0, o.va ? clamp((vz - o.va[1]) / Math.max(dt, 0.004), -900, 900) : 0);
          o.va = [vx, vz];
          o.alt = [X, ZZ];
        });
        kell.forEach((k, i) => {
          const [cx, cz] = eckeW(i, x, z, f),
            u = i == ichI ? ich : [p[9 + i * 2] / 10, p[10 + i * 2] / 10],
            m = Math.hypot(u[0], u[1]),
            [ax, az] = eckeW(i, x, z, f).map((q, j) => (q - (j ? z : x)) / ECK),
            px = cx + ax * 0.4 + u[0] * 1.2,
            pz = cz + az * 0.4 + u[1] * 1.2;
          k.g.position.set(px, 0.12, pz);
          // Alle schauen zum Tablett und gehen vorwärts, seitwärts oder rückwärts mit
          const ziel = Math.atan2(x - px, z - pz);
          let d = ziel - k.g.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          k.g.rotation.y += k.da ? d * (1 - Math.exp(-dt * 9)) : d;
          const vor = Math.sin(ziel) * p[6] + Math.cos(ziel) * p[7];
          k.lebe(dt, mt, { tut: "traegt", v: v > 2 ? (vor < -3 ? -1 : 1) * v : 0, hoch: HOCH - 0.8, zu: null });
          k.m.st.lean += 0.12 * m;
          k.ring.position.set(px, 0.24, pz);
          k.ring.scale.setScalar(i == ichI ? 1.12 + 0.06 * Math.sin(mt * 4) : 0.85);
          k.pf.visible = m > 0.08;
          k.pf.position.set(cx + (u[0] / (m || 1)) * 7, 0.26, cz + (u[1] / (m || 1)) * 7);
          k.pf.rotation.y = Math.atan2(-u[0], -u[1]);
          const L = 2 + m * 9;
          k.pf.s1.scale.y = L;
          k.pf.s1.position.z = -L / 2;
          k.pf.s2.position.z = -L - 1;
        });
        laeufer.forEach((l, i) => {
          const g = gast(LAUF[i], zt);
          l.g.position.set(g.x, 0.12, g.z);
          const d = Math.atan2(Math.sin((g.r * Math.PI) / 2 - l.g.rotation.y), Math.cos((g.r * Math.PI) / 2 - l.g.rotation.y));
          l.g.rotation.y += l.da ? d * (1 - Math.exp(-dt * 6)) : d;
          l.lebe(dt, zt, { tut: g.g ? "geht" : "steht", v: g.g ? LAUF[i].v : 0, schwankt: true, trinkt: !g.g });
        });
        tische.forEach((g, i) => {
          const [n, q, da] = s.t[i],
            eng = n && q <= 30;
          g.bl.visible = g.b0.visible = g.b1.visible = n > 0;
          if (n) {
            g.bl.material = blase[n - 1];
            const k = 15 + (eng ? Math.sin(mt * 12) * 1.2 : Math.sin(mt * 3 + i) * 0.4);
            g.bl.scale.set(k, k, 1);
            g.b0.scale.set(13.5, 2.6, 1);
            g.b1.scale.set(Math.max(0.1, (12.3 * q) / 100), 1.5, 1);
            g.b1.material.color.set(q > 60 ? "#1f7a3a" : q > 30 ? "#d98a10" : "#c41c2c");
          }
          g.gl.forEach((o, k) => (o.visible = k < da));
          const c = a.proj(W1.set(TISCH[i][0], 20, TISCH[i][1])),
            e = zettel[i],
            Y = clamp(c.y, 92, innerHeight - 100),
            mitte = innerWidth / 2,
            // unten in der Mitte liegt der Daumen
            X = clamp(Y > innerHeight - 230 && Math.abs(c.x - mitte) < 100 ? mitte + (c.x < mitte ? -100 : 100) : c.x, 34, innerWidth - 34),
            fern = n > 0 && !s.end && (c.x < 30 || c.x > innerWidth - 30 || c.y < 88 || c.y > innerHeight - 96);
          e.hidden = !fern;
          if (fern) {
            e.style.transform = `translate(${X.toFixed(0)}px,${Y.toFixed(0)}px)`;
            e.style.setProperty("--w", Math.atan2(c.x - X, Y - c.y || 1).toFixed(2) + "rad");
            e.style.setProperty("--q", q > 60 ? "#2f9e5b" : q > 30 ? "#e9a52b" : "#e5484d");
            e.lastChild.textContent = n;
          }
          g.leute.forEach((l, k) => {
            l.lebe(dt, mt * (eng ? 1.6 : 1), { tut: n ? "ruft" : "sitzt", v: 0, zu: n ? W1.set(x, 14, z).clone() : null });
          });
        });
        wirt.g.rotation.y = 0;
        wirt.lebe(dt, mt * (z < -75 ? 1.5 : 0.7), { tut: "steht", v: 0, zapft: true });
        // Anzeige
        const n = zahl(),
          offen = s.t.some((t) => t[0]);
        a.hud([
          { name: "Trinkgeld", val: s.eu + " €", col: "#2f9e5b" },
          { name: "Zeit", val: Math.floor(s.z / 60) + ":" + String(s.z % 60).padStart(2, "0"), col: s.z <= 20 ? "#c92f45" : "#e9a52b" },
        ]);
        a.tip(s.end ? "" : z < -75 && n < MAXG && v < 14 ? "Der Wirt stellt Gläser drauf" : !n ? "Holt Gläser an der Theke" : offen ? "Bringt sie zu den Sprechblasen" : "Gleich ruft jemand");
        const tall = clamp(innerHeight / innerWidth, 0.6, 2.2);
        a.cam({ P: V(x * 0.55, 128, clamp(z, -92, 100) + 82), L: V(x * 0.55, 0, clamp(z, -92, 100) - 8), zoom: tall > 1.2 ? 55 : 48, rate: 3.5, o: 0.05 });
      },
      end: ende,
    };
  },
});
