/* Flugphysik für Kronkorken: starre Scheiben mit Lage, Drall und Trägheit. Sie fliegen, kreiseln, kippen, prallen ab und
   können verkehrt herum oder angelehnt liegen bleiben.
   Gerechnet wird nur mit + - * / und Wurzel, und jede Startzahl ist gerundet: So kommt auf jedem Gerät bis zur letzten
   Stelle derselbe Flug heraus. Übers Netz gehen deshalb nur die Startwerte, und niemand sieht einen ruckelnden Korken.
   Maße: 1 Einheit = 6 mm, y nach oben, Tischplatte auf 0. Ein Korken ist {st, p:[x,y,z], q:[x,y,z,w], v:[…], l:[Drehimpuls]}. */
window.DFFlug = (() => {
  const DT = 1 / 240,
    G = 1635, // Erdbeschleunigung in diesen Einheiten
    ZACKEN = 12,
    r6 = (x) => Math.round(x * 1e6) / 1e6,
    KREIS = Array.from({ length: ZACKEN }, (_, i) => [r6(Math.cos((i / ZACKEN) * 2 * Math.PI)), r6(Math.sin((i / ZACKEN) * 2 * Math.PI))]);
  const rund = (x, n = 1e3) => Math.round(x * n) / n;
  /* o: {R, H, tisch: Radius (weglassen = endlos), boden, mu, prall, stangen: [{x, z, y0, y1, r, e, art, deckel}]} deckel = oben flach, darauf bleibt etwas liegen
     hoer(art, Stärke, Korken, Gegenstand) meldet Aufprälle für Ton und Wackeln */
  function welt(o) {
    const R = o.R,
      h = o.H / 2,
      TI = o.tisch || 1e9,
      BO = o.boden ?? -125,
      MU = o.mu ?? 0.155,
      E = o.prall ?? 0.34,
      Ia = 1 / (0.5 * R * R), // Kehrwerte der Trägheit, Masse 1: um die eigene Achse, quer dazu
      Id = 1 / (0.25 * R * R + (o.H * o.H) / 12),
      weit = 2 * Math.sqrt(R * R + h * h),
      ST = (o.stangen || []).map((s) => ({ ...s, x: rund(s.x), z: rund(s.z) }));
    // Achse und Drehtempo aus Lage und Drehimpuls
    const frisch = (c) => {
      const [x, y, z, w] = c.q,
        a = c.a,
        l = c.l;
      a[0] = 2 * (x * y - w * z);
      a[1] = 1 - 2 * (x * x + z * z);
      a[2] = 2 * (y * z + w * x);
      const k = (a[0] * l[0] + a[1] * l[1] + a[2] * l[2]) * (Ia - Id);
      c.w[0] = l[0] * Id + a[0] * k;
      c.w[1] = l[1] * Id + a[1] * k;
      c.w[2] = l[2] * Id + a[2] * k;
    };
    const wach = (c) => {
      c.ruhe = 0;
      c.auf = true;
    };
    // Wie leicht gibt der Korken am Hebel (rx,ry,rz) in Richtung n nach?
    const nach = (c, rx, ry, rz, nx, ny, nz) => {
      const x = ry * nz - rz * ny,
        y = rz * nx - rx * nz,
        z = rx * ny - ry * nx,
        k = c.a[0] * x + c.a[1] * y + c.a[2] * z;
      return 1 + (x * x + y * y + z * z) * Id + k * k * (Ia - Id);
    };
    const stoss = (c, rx, ry, rz, jx, jy, jz) => {
      c.v[0] += jx;
      c.v[1] += jy;
      c.v[2] += jz;
      c.l[0] += ry * jz - rz * jy;
      c.l[1] += rz * jx - rx * jz;
      c.l[2] += rx * jy - ry * jx;
      frisch(c);
    };
    // Ein Berührpunkt: n zeigt zu c hin, d ist ein zweiter Korken oder null. Liefert das Aufpralltempo
    function kontakt(c, d, px, py, pz, nx, ny, nz, tief, e, mu) {
      const ax = px - c.p[0],
        ay = py - c.p[1],
        az = pz - c.p[2],
        bx = d ? px - d.p[0] : 0,
        by = d ? py - d.p[1] : 0,
        bz = d ? pz - d.p[2] : 0;
      let ux = c.v[0] + c.w[1] * az - c.w[2] * ay,
        uy = c.v[1] + c.w[2] * ax - c.w[0] * az,
        uz = c.v[2] + c.w[0] * ay - c.w[1] * ax;
      if (d) {
        ux -= d.v[0] + d.w[1] * bz - d.w[2] * by;
        uy -= d.v[1] + d.w[2] * bx - d.w[0] * bz;
        uz -= d.v[2] + d.w[0] * by - d.w[1] * bx;
      }
      // Eindringen sanft beheben, damit Stapel nicht zittern
      const s = tief > 0.03 ? (tief - 0.03) * (d ? 0.22 : 0.4) : 0;
      c.p[0] += nx * s;
      c.p[1] += ny * s;
      c.p[2] += nz * s;
      if (d) {
        d.p[0] -= nx * s;
        d.p[1] -= ny * s;
        d.p[2] -= nz * s;
      }
      const u = ux * nx + uy * ny + uz * nz;
      if (u >= 0) return 0;
      const j = (-(1 + (u < -28 ? e : 0)) * u) / (nach(c, ax, ay, az, nx, ny, nz) + (d ? nach(d, bx, by, bz, nx, ny, nz) : 0));
      let tx = ux - u * nx,
        ty = uy - u * ny,
        tz = uz - u * nz,
        f = 0;
      const t = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (t > 1e-6) {
        tx /= t;
        ty /= t;
        tz /= t;
        f = Math.min(mu * j, t / (nach(c, ax, ay, az, tx, ty, tz) + (d ? nach(d, bx, by, bz, tx, ty, tz) : 0)));
      }
      const x = nx * j - tx * f,
        y = ny * j - ty * f,
        z = nz * j - tz * f;
      stoss(c, ax, ay, az, x, y, z);
      if (d) stoss(d, bx, by, bz, -x, -y, -z);
      return -u;
    }
    // Zacken Nummer i auf der Ober- (s = 1) oder Unterseite (s = -1) in den Raum legen
    const P = [0, 0, 0];
    function zacke(c, i, s) {
      const [x, y, z, w] = c.q,
        a = KREIS[i][0] * R,
        b = KREIS[i][1] * R,
        k = s * h;
      P[0] = c.p[0] + a * (1 - 2 * (y * y + z * z)) + k * c.a[0] + b * 2 * (x * z + w * y);
      P[1] = c.p[1] + a * 2 * (x * y + w * z) + k * c.a[1] + b * 2 * (y * z - w * x);
      P[2] = c.p[2] + a * 2 * (x * z - w * y) + k * c.a[2] + b * (1 - 2 * (x * x + y * y));
    }
    // Randpunkt von c, der am weitesten in Richtung (dx,dy,dz) liegt
    function rand(c, dx, dy, dz, s) {
      const k = dx * c.a[0] + dy * c.a[1] + dz * c.a[2],
        x = dx - k * c.a[0],
        y = dy - k * c.a[1],
        z = dz - k * c.a[2],
        m = R / (Math.sqrt(x * x + y * y + z * z) || 1);
      P[0] = c.p[0] + x * m + s * c.a[0] * h;
      P[1] = c.p[1] + y * m + s * c.a[1] * h;
      P[2] = c.p[2] + z * m + s * c.a[2] * h;
    }
    // Steckt P in der Scheibe d? Dann Berührung zwischen c und d
    function inScheibe(c, d) {
      const x = P[0] - d.p[0],
        y = P[1] - d.p[1],
        z = P[2] - d.p[2],
        k = x * d.a[0] + y * d.a[1] + z * d.a[2],
        ta = h - Math.abs(k);
      if (ta <= 0) return 0;
      const rx = x - k * d.a[0],
        ry = y - k * d.a[1],
        rz = z - k * d.a[2],
        r = Math.sqrt(rx * rx + ry * ry + rz * rz),
        tr = R - r;
      if (tr <= 0) return 0;
      if (tr < ta * 1.6 && r > 0.01) return kontakt(c, d, P[0], P[1], P[2], rx / r, ry / r, rz / r, tr, 0.72, 0.18);
      const s = k > 0 ? 1 : -1;
      return kontakt(c, d, P[0], P[1], P[2], d.a[0] * s, d.a[1] * s, d.a[2] * s, ta, 0.3, 0.18);
    }
    function paar(c, d, hoer) {
      const x = d.p[0] - c.p[0],
        y = d.p[1] - c.p[1],
        z = d.p[2] - c.p[2];
      if (x * x + y * y + z * z > weit * weit || (!c.auf && !d.auf)) return;
      let m = 0;
      const nimm = (u) => {
        if (u > m) m = u;
      };
      for (const s of [0, 1, -1]) {
        rand(c, x, y, z, s * 0.98);
        nimm(inScheibe(c, d));
        rand(d, -x, -y, -z, s * 0.98);
        nimm(inScheibe(d, c));
      }
      if (Math.abs(y) > h * 0.8 || Math.abs(c.a[1]) < 0.97 || Math.abs(d.a[1]) < 0.97)
        for (let i = 0; i < ZACKEN; i++)
          for (const s of [1, -1]) {
            zacke(c, i, s);
            nimm(inScheibe(c, d));
            zacke(d, i, s);
            nimm(inScheibe(d, c));
          }
      if (m > 6) {
        wach(c);
        wach(d);
      }
      if (m > 12 && hoer) hoer("korken", m, c, d);
    }
    function schritt(K, hoer) {
      let rege = false;
      for (const c of K) {
        if (c.st == 0 || c.st == 3 || !c.auf) continue;
        rege = true;
        c.v[1] -= G * DT;
        const dl = 1 - 0.25 * DT; // Luft bremst das Taumeln kaum
        c.v[0] *= 1 - 0.05 * DT;
        c.v[2] *= 1 - 0.05 * DT;
        c.l[0] *= dl;
        c.l[1] *= dl;
        c.l[2] *= dl;
        frisch(c);
        // Boden und Tischplatte
        const oben = c.p[1] > -14;
        let m = 0,
          n = 0;
        if (oben ? c.p[1] < R + h + 1 : c.p[1] < BO + R + h + 1)
          for (let u = 0; u < 2; u++)
            for (let i = 0; i < ZACKEN; i++)
              for (const s of [1, -1]) {
                zacke(c, u ? ZACKEN - 1 - i : i, s);
                const y = oben ? 0 : BO;
                if (P[1] >= y + 0.02) continue;
                const r2 = P[0] * P[0] + P[2] * P[2];
                if (oben && r2 > TI * TI) {
                  continue;
                }
                n++;
                const k = kontakt(c, null, P[0], y, P[2], 0, 1, 0, y - P[1], oben ? E : 0.42, oben ? MU : 0.3);
                if (k > m) m = k;
              }
        if (m > 24 && hoer) hoer(oben ? "tisch" : "boden", m, c);
        // Flaschen, Gläser, Leute
        for (const t of ST) {
          const dx = c.p[0] - t.x,
            dz = c.p[2] - t.z,
            q = t.r + R + h;
          if (dx * dx + dz * dz > q * q || c.p[1] > t.y1 + R || c.p[1] < t.y0 - R) continue;
          let g = 0;
          const pruef = () => {
            if (P[1] > t.y1 || P[1] < t.y0) return;
            const x = P[0] - t.x,
              z = P[2] - t.z,
              // schmaler Hals: Flaschen werden oben dünner
              rr = t.hals && P[1] > t.hals ? t.r * 0.42 : t.r,
              d = Math.sqrt(x * x + z * z);
            if (d >= rr || d < 1e-6) return;
            if (t.deckel && t.y1 - P[1] < rr - d && t.y1 - P[1] < 2.5) {
              const k = kontakt(c, null, P[0], P[1], P[2], 0, 1, 0, t.y1 - P[1], t.e, 0.2);
              if (k > g) g = k;
              return;
            }
            if (rr - d > 2.5 && t.y1 - P[1] < rr - d) return;
            const k = kontakt(c, null, P[0], P[1], P[2], x / d, 0, z / d, rr - d, t.e, 0.12);
            if (k > g) g = k;
          };
          for (const s of [0, 1, -1]) {
            rand(c, -dx, 0, -dz, s);
            pruef();
          }
          if (Math.abs(c.a[1]) < 0.97)
            for (let i = 0; i < ZACKEN; i++) {
              zacke(c, i, 1);
              pruef();
              zacke(c, i, -1);
              pruef();
            }
          if (g > 14 && hoer) hoer(t.art, g, c, t);
        }
        if (c.st == 1 && c.p[1] < -4) c.st = 2; // vom Tisch
        // Zur Ruhe kommen
        const w = c.w,
          v = c.v,
          t = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + (w[0] * w[0] + w[1] * w[1] + w[2] * w[2]) * R * R * 0.3;
        if (n && t < 260) {
          // Rollwiderstand: Ausklappern hört irgendwann auf
          const k = 1 - 5 * DT;
          c.l[0] *= k;
          c.l[1] *= k;
          c.l[2] *= k;
        }
        if (t < 90) {
          if (++c.ruhe > 26) {
            c.auf = false;
            c.v[0] = c.v[1] = c.v[2] = c.l[0] = c.l[1] = c.l[2] = c.w[0] = c.w[1] = c.w[2] = 0;
          }
        } else c.ruhe = 0;
      }
      for (let i = 0; i < K.length; i++) {
        if (K[i].st == 0 || K[i].st == 3) continue;
        for (let j = i + 1; j < K.length; j++) if (K[j].st != 0 && K[j].st != 3) paar(K[i], K[j], hoer);
      }
      for (const c of K) {
        if (c.st == 0 || c.st == 3 || !c.auf) continue;
        const q = c.q,
          w = c.w,
          k = DT / 2,
          [x, y, z, s] = q;
        c.p[0] += c.v[0] * DT;
        c.p[1] += c.v[1] * DT;
        c.p[2] += c.v[2] * DT;
        q[0] = x + (w[0] * s + w[1] * z - w[2] * y) * k;
        q[1] = y + (w[1] * s + w[2] * x - w[0] * z) * k;
        q[2] = z + (w[2] * s + w[0] * y - w[1] * x) * k;
        q[3] = s + (-w[0] * x - w[1] * y - w[2] * z) * k;
        const m = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
        q[0] *= m;
        q[1] *= m;
        q[2] *= m;
        q[3] *= m;
        frisch(c);
      }
      return rege;
    }
    /* Schnippen: Richtung w, Tempo v, art 0 = Flug im Bogen, 1 = flach über den Tisch. Der Finger trifft unten am Rand,
       deshalb dreht er sich schnell um die eigene Achse und die Nase geht etwas hoch. */
    const HOCH = [0.95, 0.05];
    function wurf(c, w, v, art, dreh) {
      const sx = rund(Math.sin(w), 1e5),
        sz = rund(Math.cos(w), 1e5),
        k = 1 / Math.sqrt(1 + HOCH[art] * HOCH[art]);
      v = rund(v);
      c.st = 1;
      c.v = [rund(sx * v * k), rund(v * k * HOCH[art]), rund(sz * v * k)];
      const s = (dreh < 0 ? -1 : 1) * (art ? 16 : 30),
        kipp = art ? 0 : 1.8 + v * 0.003;
      c.l = [rund((-sz * kipp) / Id), rund(s / Ia), rund((sx * kipp) / Id)];
      wach(c);
      frisch(c);
    }
    // Weite bei diesem Tempo, auf leerem Tisch
    const leer = o.tisch || o.stangen ? welt({ ...o, tisch: 0, stangen: null }) : null;
    function probe(v, art, bahn) {
      const c = korken(0, 0, 0),
        L = leer || W;
      L.wurf(c, 0, v, art, 1);
      for (let i = 0; i < 1500 && L.schritt([c]); i++) if (bahn && i % 3 == 0) bahn.push([c.p[0], c.p[1], c.p[2]]);
      return c.p[2];
    }
    const tafel = [null, null];
    // Tempo für eine gewünschte Weite: einmal durchprobieren, dann nachschlagen
    function tempo(weite, art) {
      if (!tafel[art]) {
        const t = (tafel[art] = [[0, 0]]);
        for (let v = 40; v < 1500; v *= 1.09) {
          const d = probe(v, art);
          if (d > t[t.length - 1][0]) t.push([d, v]);
          if (d > (o.weit || 500)) break;
        }
      }
      const t = tafel[art];
      let i = 1;
      while (i < t.length - 1 && t[i][0] < weite) i++;
      const [a, b] = [t[i - 1], t[i]];
      return b ? a[1] + ((b[1] - a[1]) * (weite - a[0])) / (b[0] - a[0]) : 0;
    }
    const W = { schritt, wurf, tempo, probe, frisch, ST };
    return W;
  }
  // Neuer Korken an der Stelle; y ist die Höhe der Unterseite
  const korken = (x, y, z, H = 0) => ({ st: 0, p: [rund(x), rund(y + H / 2), rund(z)], q: [0, 0, 0, 1], v: [0, 0, 0], l: [0, 0, 0], w: [0, 0, 0], a: [0, 1, 0], ruhe: 0, auf: false });
  // Kurzform fürs Netz und zurück. Wer rechnet, rechnet selbst mit den gerundeten Zahlen weiter
  const kurz = (c) => {
      const a = [c.st, ...c.p.map((x) => rund(x)), ...c.q.map((x) => rund(x, 1e4))];
      return c.auf ? [...a, ...c.v.map((x) => rund(x)), ...c.l.map((x) => rund(x))] : a;
    },
    lang = (a) => {
      const c = korken(0, 0, 0);
      c.st = a[0];
      c.p = a.slice(1, 4);
      c.q = a.slice(4, 8);
      if (a.length > 8) (c.v = a.slice(8, 11)), (c.l = a.slice(11, 14)), (c.auf = true);
      return c;
    };
  return { welt, korken, kurz, lang, DT, G };
})();
