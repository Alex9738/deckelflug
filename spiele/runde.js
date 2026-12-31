/* Große Runde: Kronkorken schnippen, jeder gegen jeden, alle gleichzeitig. Der runde Tisch wächst mit der Spielerzahl (plaetze.js).
   Alle zielen zugleich und verdeckt, dann fliegen alle Korken auf einmal. Deshalb dauert eine Runde mit 16 Leuten so lange wie mit 2,
   und die Verzögerung im Netz stört nicht: Übertragen wird nur, was jeder eingestellt hat, und danach der Flug.
   Maße in cm wie am Deckelflug-Tisch, Tischplatte auf Höhe 0. */
DFGames.add({
  id: "runde",
  name: "Große Runde",
  min: 1,
  max: DFPlaetze.MAX,
  tisch: true,
  fein: 1,
  sprung: 75,
  kurz: "Kronkorken für viele: Der Tisch wächst mit, alle zielen gleichzeitig, dann fliegen alle Korken auf einmal. Jeder gegen jeden.",
  regeln: [
    "Jeder hat seinen eigenen Platz mit einer Flasche und drei Ringen. Irgendwo auf dem Bildschirm zurückziehen und loslassen: Der Korken fliegt in die Gegenrichtung, weiter ziehen heißt weiter fliegen.",
    "Alle zielen gleichzeitig, und keiner sieht, wohin die anderen zielen. Haben alle losgelassen oder ist die Zeit um, fliegen alle Korken auf einmal.",
    "Bis dahin darfst du neu zielen, so oft du willst. Es zählt der letzte Zug.",
    "Jede Runde hat zwei Würfe. Die Korken vom ersten bleiben liegen: Mit dem zweiten kannst du fremde Korken aus deinen Ringen kicken oder deinen eigenen näher an eine Flasche schieben.",
    "Danach zählt jeder Korken in fremden Ringen: außen 1, dann 2, direkt an der Flasche 3 Schlücke. So viele Punkte bekommt der Schütze, und so viele Schlücke trinkt, wem die Ringe gehören. Eigene Ringe und der Boden zählen nichts.",
    "Wer allein vorne liegt, trägt die Krone. Seine Ringe zählen doppelt. Nach fünf Runden gewinnt, wer die meisten Schlücke verteilt hat.",
    "Freie Plätze und alle, die gerade weg sind, spielt der Computer.",
  ],
  icon: '<circle cx="24" cy="24" r="13" fill="#1d4a3d" stroke="#8a5a35" stroke-width="4"/><circle cx="24" cy="5" r="4" fill="#2f6fe0"/><circle cx="37.4" cy="10.6" r="4" fill="#c92f45"/><circle cx="43" cy="24" r="4" fill="#e9a52b"/><circle cx="37.4" cy="37.4" r="4" fill="#2f9e5b"/><circle cx="24" cy="43" r="4" fill="#8a4fd0"/><circle cx="10.6" cy="37.4" r="4" fill="#e8702a"/><circle cx="5" cy="24" r="4" fill="#22a9b8"/><circle cx="10.6" cy="10.6" r="4" fill="#e36aa8"/><path d="M20 27l8-7m-1 5 1-5-5 .5" stroke="#ffb52e" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  create(a) {
    const { T, bar, V, W, clamp, root, ui, snd, buzz, calm, any } = a,
      pl = a.players,
      n = pl.length,
      M = DFPlaetze.tisch(n),
      TR = M.R, // Tischradius
      ich = a.ich,
      R = 5, // Radius Korken
      RB = 6, // Radius Flasche
      ZONE = [15, 21, 27], // 3, 2, 1 Schlücke, gemessen von der Flasche zur Korkenmitte
      FR = 250, // Bremsung cm/s²
      WEIT = 2 * TR + 12, // so weit rutscht er bei voller Kraft
      RUNDEN = 5,
      VOLL = 9, // Schlücke je Flasche
      ZEIT = [16, 11]; // Zeit zum Zielen: allererster Wurf, danach
    const ziel = pl.map((_, i) => M.ort(i, TR - 30, -11)), // Flasche und Ringe
      los = pl.map((_, i) => M.ort(i, TR - 9, 27)); // von hier wird geschnippt
    const frisch = () => Array.from({ length: n * 2 }, (_, i) => ({ i: i % n, st: 3, x: los[i % n].x, z: los[i % n].z, y: 0, vx: 0, vz: 0, vy: 0 }));
    // -------- Stand. st der Korken: 0 bereit, 1 liegt oder rutscht, 2 fällt, 3 weg
    let s = { ph: "ziel", r: 1, v: 0, z: ZEIT[0], g: pl.map(() => 0), pk: pl.map(() => 0), ab: pl.map(() => 0), tr: pl.map(() => VOLL), kr: -1, erg: [], h: 0, kl: 0 },
      K = frisch(), // erst alle ersten, dann alle zweiten Würfe
      wunsch = {}, // Platz -> [Richtung, Kraft], kennt nur der Rechner
      zeit = ZEIT[0],
      wait = 0,
      bt = pl.map(() => 0);
    const echt = (i) => !pl[i].bot && a.here(pl[i].id),
      punkte = (c, j) => {
        const d = Math.hypot(c.x - ziel[j].x, c.z - ziel[j].z);
        return d < ZONE[0] ? 3 : d < ZONE[1] ? 2 : d < ZONE[2] ? 1 : 0;
      };
    function wurf(v) {
      s.ph = "ziel";
      s.v = v;
      s.g = pl.map(() => 0);
      s.erg = [];
      wunsch = {};
      zeit = ZEIT[s.r == 1 && !v ? 0 : 1];
      s.z = Math.ceil(zeit);
      if (!v) K = frisch();
      for (let i = 0; i < n; i++) {
        const c = K[v * n + i];
        Object.assign(c, { st: 0, ...los[i], y: 0, vx: 0, vz: 0, vy: 0 });
        // Liegt da noch einer? Zur Seite schieben
        for (const o of K)
          if (o != c && o.st == 1) {
            const dx = o.x - c.x,
              dz = o.z - c.z,
              d = Math.hypot(dx, dz) || 1;
            if (d < 2 * R + 0.6) {
              o.x = c.x + (dx / d) * (2 * R + 0.6);
              o.z = c.z + (dz / d) * (2 * R + 0.6);
            }
          }
      }
      bt = pl.map(() => 1.2 + Math.random() * 4);
      a.sync();
    }
    // Der Computer sucht sich jemanden aus, am liebsten den mit der Krone, und trifft nicht immer
    function denk(i) {
      const c = K[s.v * n + i],
        b = s.v ? K.filter((o) => o.st == 1 && o.i != i && punkte(o, i)) : [];
      let q,
        k = 1;
      if (b.length && Math.random() < 0.4) (q = b[0]), (k = 1.25);
      else {
        let j = Math.floor(Math.random() * (n - 1));
        if (j >= i) j++;
        if (s.kr >= 0 && s.kr != i && Math.random() < 0.35) j = s.kr;
        const w = Math.random() * 6.3,
          r = 12 + Math.random() * 10;
        q = { x: ziel[j].x + Math.cos(w) * r, z: ziel[j].z + Math.sin(w) * r };
      }
      const d = Math.hypot(q.x - c.x, q.z - c.z) * k;
      return [Math.atan2(q.x - c.x, q.z - c.z) + (Math.random() - 0.5) * 0.13, clamp((d / WEIT) * (1 + (Math.random() - 0.5) * 0.2), 0.08, 0.95)];
    }
    function abflug() {
      for (let i = 0; i < n; i++) {
        const c = K[s.v * n + i],
          w = wunsch[i] || (echt(i) ? null : denk(i));
        if (!w) {
          c.st = 3; // verschlafen
          continue;
        }
        const v = Math.sqrt(2 * FR * WEIT * w[1]);
        c.st = 1;
        c.vx = Math.sin(w[0]) * v;
        c.vz = Math.cos(w[0]) * v;
      }
      s.ph = "flug";
      wait = 0;
      a.sync();
    }
    // Ein Rechenschritt aller Korken; true, solange sich etwas bewegt
    function flug(dt) {
      let mv = false;
      for (const c of K) {
        if (c.st == 2) {
          c.vy -= 900 * dt;
          c.y += c.vy * dt;
          c.x += c.vx * dt;
          c.z += c.vz * dt;
          if (c.y < -110) c.st = 3;
          mv = true;
        }
        if (c.st != 1) continue;
        const v = Math.hypot(c.vx, c.vz);
        if (!v) continue;
        const k = Math.max(0, v - FR * dt) / v;
        c.vx *= k;
        c.vz *= k;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        if (k) mv = true;
        if (Math.hypot(c.x, c.z) > TR) c.st = 2;
        for (const f of ziel) {
          const dx = c.x - f.x,
            dz = c.z - f.z,
            d = Math.hypot(dx, dz);
          if (d >= R + RB || !d) continue;
          const nx = dx / d,
            nz = dz / d,
            u = c.vx * nx + c.vz * nz;
          c.x = f.x + nx * (R + RB);
          c.z = f.z + nz * (R + RB);
          if (u < 0) {
            c.vx -= 1.5 * u * nx;
            c.vz -= 1.5 * u * nz;
            if (u < -25) s.kl++;
          }
        }
      }
      for (let i = 0; i < K.length; i++) {
        const p = K[i];
        if (p.st != 1) continue;
        for (let j = i + 1; j < K.length; j++) {
          const q = K[j];
          if (q.st != 1) continue;
          const dx = q.x - p.x,
            dz = q.z - p.z,
            d2 = dx * dx + dz * dz;
          if (d2 >= 4 * R * R || !d2) continue;
          const d = Math.sqrt(d2),
            nx = dx / d,
            nz = dz / d,
            e = (2 * R - d) / 2,
            u = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz;
          p.x -= nx * e;
          p.z -= nz * e;
          q.x += nx * e;
          q.z += nz * e;
          if (u > 0) {
            const J = u * 0.91; // etwas Verlust, gleiche Masse
            p.vx -= J * nx;
            p.vz -= J * nz;
            q.vx += J * nx;
            q.vz += J * nz;
            if (u > 12) s.h++;
            mv = true;
          }
        }
      }
      return mv;
    }
    function zaehlen() {
      s.ph = "zahl";
      wait = 0;
      s.erg = [];
      for (const c of K)
        if (c.st == 1)
          for (let j = 0; j < n; j++) {
            const p = j == c.i ? 0 : punkte(c, j) * (s.kr == j ? 2 : 1);
            if (!p) continue;
            s.erg.push([c.i, j, p, Math.round(c.x), Math.round(c.z)]);
            s.pk[c.i] += p;
            s.ab[j] += p;
            s.tr[j] -= p;
            while (s.tr[j] <= 0) s.tr[j] += VOLL; // leer: der Wirt stellt eine neue hin
          }
      const m = Math.max(...s.pk),
        v = s.pk.map((p, i) => i).filter((i) => s.pk[i] == m);
      s.kr = v.length == 1 ? v[0] : v.includes(s.kr) ? s.kr : -1;
      a.sync();
    }
    function fertig() {
      const m = Math.max(...s.pk),
        v = pl.filter((_, i) => s.pk[i] == m),
        t = s.ab.indexOf(Math.max(...s.ab));
      a.finish({
        title: v.length > 1 ? "Unentschieden!" : v[0].name + " gewinnt!",
        text: v.length > 1 ? v.map((p) => p.name).join(" und ") + " haben gleich viel verteilt." : `Am meisten getrunken hat ${pl[t].name}: ${s.ab[t]} ${s.ab[t] == 1 ? "Schluck" : "Schlücke"}.`,
        rows: pl.map((p, i) => ({ name: p.name, val: s.pk[i], col: a.COL[i], x: s.ab[i] })).sort((p, q) => q.val - p.val || p.x - q.x).map(({ x, ...r }) => r), // prettier-ignore
      });
    }
    function step(dt) {
      if (s.ph == "ziel") {
        zeit -= dt;
        let offen = 0;
        for (let i = 0; i < n; i++) {
          if (!echt(i)) {
            if ((bt[i] -= dt) < 0) s.g[i] = 1;
          } else if (!wunsch[i]) (s.g[i] = 0), offen++;
        }
        if (!offen && pl.some((_, i) => echt(i))) zeit = Math.min(zeit, 0.8); // alle fertig: kurz Luft, falls einer noch einmal zieht
        s.z = Math.max(0, Math.ceil(zeit));
        if (zeit < -0.7) abflug(); // Zugabe für Züge, die noch unterwegs sind
      } else if (s.ph == "flug") {
        flug(dt / 2);
        if (flug(dt / 2)) wait = 0;
        else if ((wait += dt) > 0.5) s.v ? zaehlen() : wurf(1);
      } else if ((wait += dt) > 3.4) {
        if (s.r >= RUNDEN) return fertig();
        s.r++;
        wurf(0);
      }
    }

    // -------- Szene
    const { M: mat, kiste, kugel, rohr, teil, eig, backe } = DFGames.figuren(a),
      big = (px) => px + 'px "Lilita One",Impact,sans-serif',
      kurz = (p) => (p.name.match(/[\p{L}\p{N}]/gu) || ["?"]).slice(0, 2).join("");
    // Tisch: Filz mit den Plätzen, Holzrand, Fuß
    const GR = n > 6 ? 2048 : 1024,
      F = TR - 3,
      filz = bar.tex(GR, GR, (g) => zeichne(g));
    function zeichne(g) {
      const k = GR / 2 / F;
      g.setTransform(k, 0, 0, k, GR / 2, GR / 2); // Zentimeter, Mitte des Tischs
      g.fillStyle = "#153a30";
      g.fillRect(-F, -F, 2 * F, 2 * F);
      const v = g.createRadialGradient(0, 0, F * 0.1, 0, 0, F);
      v.addColorStop(0, "rgba(60,125,100,.32)");
      v.addColorStop(0.7, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,.4)");
      g.fillStyle = v;
      g.fillRect(-F, -F, 2 * F, 2 * F);
      const kreis = (r, c, b, d) => {
        g.beginPath();
        g.arc(0, 0, r, 0, 7);
        g.strokeStyle = c;
        g.lineWidth = b;
        g.setLineDash(d || []);
        g.stroke();
        g.setLineDash([]);
      };
      kreis(F - 2, "#b9853a", 0.8);
      kreis(F - 3.4, "#7d9a86", 0.35, [1.4, 0.9]);
      g.textAlign = "center";
      g.textBaseline = "middle";
      const lg = Math.min(20, F * 0.19);
      g.save();
      g.rotate(-M.w(Math.max(0, ich))); // jeder liest den Schriftzug von seinem Platz aus
      g.font = big(lg);
      g.fillStyle = "rgba(0,0,0,.4)";
      g.fillText("Deckelflug", 0.5, 0.6);
      g.fillStyle = "#efe2c6";
      g.globalAlpha = 0.85;
      g.fillText("Deckelflug", 0, 0);
      g.globalAlpha = 1;
      g.restore();
      pl.forEach((p, i) => {
        const z = ziel[i],
          l = los[i],
          krone = (r) => {
            g.beginPath();
            for (let j = 0; j <= 210; j++) {
              const w = (j / 210) * Math.PI * 2,
                q = W.edge(r, w);
              g.lineTo(Math.cos(w) * q, Math.sin(w) * q);
            }
            g.closePath();
          };
        g.save();
        g.translate(z.x, z.z);
        g.rotate(-M.w(i)); // unten ist beim Sitzenden
        [
          [ZONE[2], a.COL[i]],
          [ZONE[1], "#f1dfb6"],
          [ZONE[0], "#b3301f"],
        ].forEach(([r, c]) => {
          krone(r);
          g.fillStyle = c;
          g.fill();
          g.strokeStyle = "#efe2c6";
          g.lineWidth = 0.7;
          g.stroke();
        });
        // Zahlen stehen aufrecht für die Leute gegenüber
        g.rotate(Math.PI);
        [
          [13, "3", "#fff3da", 4.5],
          [18, "2", "#12302a", 5.5],
          [24, "1", "#fff3da", 5.5],
        ].forEach(([y, t, c, px]) => {
          g.font = big(px);
          g.fillStyle = c;
          for (const w of [0, 2.1, -2.1]) {
            g.save();
            g.rotate(w);
            g.fillText(t, 0, y);
            g.restore();
          }
        });
        g.restore();
        // Abschussplatz
        g.save();
        g.translate(l.x, l.z);
        g.beginPath();
        g.arc(0, 0, R + 1.8, 0, 7);
        g.fillStyle = "rgba(0,0,0,.28)";
        g.fill();
        g.strokeStyle = a.COL[i];
        g.lineWidth = 1.1;
        g.stroke();
        g.restore();
      });
    }
    if (document.fonts) document.fonts.load('20px "Lilita One"').then(() => (zeichne(filz.image.getContext("2d")), (filz.needsUpdate = true)), () => {}); // prettier-ignore
    const platte = new T.Mesh(new T.CircleGeometry(F, 96), bar.mat("#fff", { map: filz, roughness: 0.86, envMapIntensity: 0.35 }));
    platte.rotation.x = -Math.PI / 2;
    platte.receiveShadow = true;
    root.add(platte);
    const holz = bar.tex(512, 512, (g, w, h) => bar.planks(g, w, h, 4, "#6d4227", 77), 3, 3),
      rand = new T.Mesh(
        bar.lathe(
          [
            [F - 0.4, -0.05],
            [F, 0.25],
            [TR + 5, 0.25],
            [TR + 7, -0.6],
            [TR + 7.5, -3],
            [TR + 6.5, -6],
            [TR - 6, -7],
            [0, -7],
          ].map(([r, y]) => [r, y - 0.3]),
          120,
        ),
        bar.mat("#fff", { map: holz, roughness: 0.5, side: T.DoubleSide }),
      );
    rand.castShadow = rand.receiveShadow = true;
    root.add(rand);
    const moebel = new T.Group();
    root.add(moebel);
    teil(moebel, rohr, mat("#3d2314"), 0, -64, 0, 9 + TR * 0.05, 116, 9 + TR * 0.05);
    teil(moebel, rohr, mat("#4e2d18"), 0, -121, 0, TR * 0.45, 6, TR * 0.45);
    // Hocker unter jedem
    pl.forEach((_, i) => {
      if (i == ich) return;
      const o = M.ort(i, TR + 38);
      teil(moebel, rohr, mat("#4b1c19"), o.x, -62, o.z, 19, 6, 19);
      teil(moebel, rohr, mat("#5d564e"), o.x, -94, o.z, 2.6, 62, 2.6);
      teil(moebel, rohr, mat("#5d564e"), o.x, -123.5, o.z, 16, 2, 16);
    });
    backe(moebel);
    // Leute: ein Netz je Figur, der ganze Körper wippt
    const HAUT = ["#e8b48c", "#a86f4a", "#f0c6a2", "#7a4a30", "#d79a72"],
      HAAR = ["#3a2316", "#c98a3a", "#1d1714", "#a3452a", "#8d867c", "#5b3a22"],
      leute = pl.map((p, i) => {
        if (i == ich) return null; // ich sehe von meinem Platz aus
        const g = new T.Group(),
          o = M.ort(i, TR + 33),
          c = a.COL[i],
          h = mat(HAUT[(i * 3) % 5]),
          hr = mat(HAAR[(i * 5 + 1) % 6], { roughness: 1 }),
          art = i % 4;
        g.position.set(o.x, -58, o.z);
        g.rotation.y = M.w(i) + Math.PI; // schaut zur Mitte (+z der Figur)
        teil(g, kugel, mat("#2d3a5c"), 0, 2, 6, 21, 12, 22);
        teil(g, kugel, mat(c), 0, 36, 0, 23, 38, 17);
        teil(g, rohr, h, 0, 72, 0, 6, 10, 6);
        teil(g, kugel, h, 0, 90, 1, 15.5, 18, 16);
        teil(g, kugel, h, 0, 88, 17, 3, 3.4, 3.4);
        for (const x of [-1, 1]) {
          teil(g, kugel, h, x * 15.5, 89, 0, 3, 4.6, 3.4);
          teil(g, kugel, mat("#fbf6ec"), x * 5.8, 94, 13.6, 3.7, 4.3, 3);
          teil(g, kugel, mat("#1a120e"), x * 5.6, 93.6, 16, 1.9, 2.4, 1.3);
          teil(g, kiste, hr, x * 5.8, 100.5, 14.2, 7, 1.7, 2).rotation.z = -x * 0.12;
          // Oberarm und Unterarm, Hände auf der Tischkante
          const arm = (x1, y1, z1, x2, y2, z2, r, m) => {
            const e = teil(g, rohr, m, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, r, Math.hypot(x2 - x1, y2 - y1, z2 - z1), r);
            e.quaternion.setFromUnitVectors(V(0, 1, 0), V(x2 - x1, y2 - y1, z2 - z1).normalize());
          };
          teil(g, kugel, mat(c), x * 20, 58, 1, 8.5, 9, 8.5);
          arm(x * 21, 57, 1, x * 27, 46, 15, 6, mat(c));
          teil(g, kugel, mat(c), x * 27, 46, 15, 6.2, 6.2, 6.2);
          arm(x * 27, 46, 15, x * 17, 62, 30, 5, mat(c));
          teil(g, kugel, h, x * 16, 63, 33, 6, 4.6, 6.6);
        }
        teil(g, kiste, mat("#8d3a34"), 0, 80.5, 15, 7, 1.6, 2);
        if (art == 0) {
          // Mütze
          teil(g, kugel, mat("#23272f", { roughness: 1 }), 0, 98, -1, 17, 13, 17);
          teil(g, rohr, mat("#3b4250", { roughness: 1 }), 0, 98, 0, 17, 5, 17.4);
        } else if (art == 1) {
          // lange Haare
          teil(g, kugel, hr, 0, 97, -4, 17.4, 14, 16);
          teil(g, kugel, hr, 0, 82, -9, 17, 22, 10);
        } else if (art == 2) {
          // kurz, mit Bart
          teil(g, kugel, hr, 0, 99, -3, 16.6, 11, 16);
          teil(g, kugel, hr, 0, 78.5, 6, 12.5, 8, 10.5);
        } else {
          // Dutt
          teil(g, kugel, hr, 0, 98, -3.4, 17, 12.5, 16);
          teil(g, kugel, hr, 0, 114, -5, 7, 6.5, 7);
        }
        backe(g);
        root.add(g);
        return g;
      });
    // Flaschen
    const flaschen = pl.map((_, i) => {
      const b = bar.bottle(root);
      b.position.set(ziel[i].x, 0, ziel[i].z);
      b.rotation.y = i;
      b.ist = VOLL;
      return b;
    });
    // Korken: je Spieler ein Instanznetz mit seiner Farbe und zwei Buchstaben. Die Platzhalter tragen die weichen Schatten.
    const probe = bar.cap(0),
      form = probe.geometry;
    bar.sn.remove(probe);
    const korken = pl.map((p, i) => {
      const m = new T.InstancedMesh(
        form.clone(),
        bar.mat("#fff", {
          metalness: 0.6,
          roughness: 0.34,
          envMapIntensity: 1.2,
          map: bar.tex(128, 128, (g) => {
            const d = () => {
              g.fillStyle = a.COL[i];
              g.fillRect(0, 0, 128, 128);
              g.strokeStyle = "#f7ead0";
              g.lineWidth = 4;
              g.beginPath();
              g.arc(64, 64, 43, 0, 7);
              g.stroke();
              g.fillStyle = "#fff8e6";
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.font = big(46);
              g.fillText(kurz(p), 64, 67, 72);
            };
            d();
          }),
        }),
        2,
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      root.add(m);
      return m;
    });
    const spur = K.map((_, j) => {
      const o = new T.Object3D();
      o.scale.setScalar(R / W.R);
      root.add(o);
      bar.blobs.push([o, 8.5, 0.6]);
      o.a = -M.w(j % n) * -1;
      return o;
    });
    // Krone schwebt über dem Führenden, sein Platz leuchtet
    const krone = new T.Mesh(eig(new T.CylinderGeometry(12, 9.5, 11, 10, 1, true)), bar.mat("#ffc23d", { metalness: 0.9, roughness: 0.25, side: T.DoubleSide, envMapIntensity: 1.2 }));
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
      kreisK = schein("#ffc23d", ZONE[2] + 1.6, ZONE[2] + 3.4),
      kreisI = schein("#ffffff", R + 2, R + 3.4);
    // Ziellinie: Punkte bis zu zwei Dritteln des Wegs, der Rest ist Gefühl
    const linie = new T.InstancedMesh(new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: bar.lin("#fff3d8"), transparent: true, opacity: 0.9, depthWrite: false }), 22);
    linie.frustumCulled = false;
    root.add(linie);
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
      ui.append(e);
      return { e, b };
    });
    const plus = [];

    // -------- Bedienung
    let drag = null,
      mein = null, // {k: Wurf, w, p}
      neuT = 0,
      mt = 0,
      alt = {}, // zuletzt gesehener Stand, daraus werden Geräusche und Meldungen
      blick = null;
    const wurfnr = () => s.r * 2 + s.v,
      darf = () => s.ph == "ziel" && ich >= 0,
      zug = (e) => {
        // Ziehen nach unten schnippt nach vorn. Vorn ist von meinem Platz aus immer die Tischmitte.
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y,
          l = Math.hypot(dx, dy),
          w = M.w(ich),
          q = -dx,
          v = dy;
        drag.p = clamp((l - 6) / drag.L, 0, 1);
        if (l > 4) drag.w = Math.atan2(-Math.sin(w) * v + Math.cos(w) * q, -Math.cos(w) * v - Math.sin(w) * q);
      },
      melde = () => {
        neuT = mt;
        a.send({ z: [+mein.w.toFixed(3), +mein.p.toFixed(3)], k: mein.k });
      },
      loslassen = () => {
        const d = drag;
        drag = null;
        if (!d || d.p < 0.05 || d.w == null || !darf() || d.k != wurfnr()) return;
        mein = { k: d.k, w: d.w, p: d.p };
        melde();
        snd.tick(1);
        buzz(12);
      };
    a.on("pointerdown", (e) => {
      if (!darf() || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, w: null, k: wurfnr(), L: clamp(Math.min(innerWidth, innerHeight) * 0.42, 110, 190) };
      try {
        e.target.setPointerCapture(e.pointerId);
      } catch (x) {}
    });
    a.on("pointermove", (e) => drag && e.pointerId == drag.id && zug(e));
    a.on("pointerup", (e) => drag && e.pointerId == drag.id && (zug(e), loslassen()));
    a.on("pointercancel", (e) => drag && e.pointerId == drag.id && (drag = null));
    const Q = new T.Quaternion(),
      Y = V(0, 1, 0),
      Mx = new T.Matrix4(),
      E = V(R / W.R, R / W.R, R / W.R),
      NULL = new T.Matrix4().makeScale(0, 0, 0),
      v3 = V();

    function wechsel() {
      // Übergänge, auf jedem Handy aus dem Stand abgelesen
      const o = alt;
      if (o.ph != s.ph || o.r != s.r || o.v != s.v) {
        if (s.ph == "ziel" && !s.v && o.r != s.r) a.tell(s.r == RUNDEN ? "Letzte Runde!" : "Runde " + s.r, s.r == 1 ? "Zieh irgendwo zurück und lass los." : s.kr == ich && ich >= 0 ? "Du hast die Krone. Alle zielen auf dich!" : s.kr >= 0 ? pl[s.kr].name + " hat die Krone, dort zählt alles doppelt." : "");
        if (s.ph == "flug" && o.ph == "ziel") {
          for (let i = 0; i < Math.min(4, n); i++) setTimeout(() => snd.flick(0.5 + Math.random() * 0.5), i * 35);
          buzz(20);
          drag = null;
          if (ich >= 0 && K[s.v * n + ich].st == 3) a.tell("Zu spät!", "Dein Korken bleibt liegen.");
        }
        if (s.ph == "zahl" && o.ph) zeige();
        if (o.ph == "zahl") plus.splice(0).forEach((e) => e.e.remove());
      }
      if (s.h > (o.h ?? s.h)) snd.cap(clamp((s.h - o.h) / 4, 0.3, 1));
      if (s.kl > (o.kl ?? s.kl)) snd.glass(clamp((s.kl - o.kl) / 3, 0.35, 0.9));
      alt = { ph: s.ph, r: s.r, v: s.v, h: s.h, kl: s.kl };
    }
    function zeige() {
      s.erg.forEach(([i, j, p, x, z]) => {
        const e = document.createElement("div");
        e.className = "rplus";
        e.style.setProperty("--t", a.COL[i]);
        e.textContent = "+" + p;
        ui.append(e);
        plus.push({ e, x, z });
        if (leute[i]) leute[i].froh = 2.4;
        if (leute[j]) leute[j].trinkt = 2.4;
        flaschen[j].t = 0;
      });
      if (ich < 0) return;
      const p = s.erg.filter((q) => q[0] == ich).reduce((m, q) => m + q[2], 0),
        t = s.erg.filter((q) => q[1] == ich).reduce((m, q) => m + q[2], 0),
        sch = (x) => x + (x == 1 ? " Schluck" : " Schlücke");
      a.tell(p ? `Du verteilst ${sch(p)}` : t ? `Du trinkst ${sch(t)}` : "Nichts passiert", p && t ? `und trinkst selbst ${t}.` : p ? any(["Sauber!", "Treffer!", "Prost, ihr anderen!"]) : t ? any(["Zum Wohl!", "Die hatten es auf dich abgesehen.", "Rache im nächsten Wurf!"]) : "Kein Korken von dir liegt in fremden Ringen.");
      if (p) snd.good();
      else if (t) snd.plop();
      buzz(t ? [30, 40, 30] : 15);
    }
    return {
      start() {
        wurf(0);
      },
      step,
      input(id, m) {
        const i = pl.findIndex((p) => p.id == id),
          [w, p] = m.z || [];
        if (i < 0 || s.ph != "ziel" || m.k != s.r * 2 + s.v || !Number.isFinite(w) || !Number.isFinite(p)) return;
        wunsch[i] = [w, clamp(p, 0, 1)];
        s.g[i] = 1;
      },
      // Geschwindigkeit nur für Korken, die sich bewegen: So kann ein anderer mitten im Flug weiterrechnen
      state: () => ({ ...s, k: K.map((c) => (c.vx || c.vz || c.st == 2 ? [c.st, Math.round(c.vx), Math.round(c.vz), Math.round(c.vy)] : c.st)) }),
      nums: () => K.flatMap((c) => [c.x, c.z, c.y]),
      load(q, p) {
        const { k, ...r } = q;
        if (r.ph != s.ph || r.v != s.v || r.r != s.r) (wunsch = {}), (wait = 0), (bt = pl.map(() => 1 + Math.random() * 3));
        s = r;
        zeit = s.z;
        K = K.map((c, i) => {
          const [st, vx, vz, vy] = Array.isArray(k[i]) ? k[i] : [k[i], 0, 0, 0];
          return { i: c.i, st, vx, vz, vy, x: p[i * 3], z: p[i * 3 + 1], y: p[i * 3 + 2] };
        });
      },
      draw(dt, p) {
        mt += dt;
        wechsel();
        // Zeit ist um, der Finger liegt noch auf dem Glas: so abschicken, wie er steht
        if (drag && (s.z <= 0 || drag.k != wurfnr())) loslassen();
        // Kam mein Zug nicht an (Funkloch, neuer Rechner)? Noch einmal schicken
        if (mein && darf() && mein.k == wurfnr() && !s.g[ich] && mt - neuT > 1.2) melde();
        K.forEach((c, j) => {
          const o = spur[j],
            i = c.i,
            x = p[j * 3],
            z = p[j * 3 + 1],
            y = p[j * 3 + 2];
          o.visible = c.st < 3;
          if (o.ox != null && c.st == 1) o.a += Math.hypot(x - o.ox, z - o.oz) * 0.05; // dreht sich beim Rutschen
          if (c.st == 0) o.a = M.w(i);
          o.ox = x;
          o.oz = z;
          let px = x,
            pz = z;
          const d = i == ich && j == s.v * n + i && c.st == 0 ? drag || (mein && mein.k == wurfnr() ? mein : null) : null;
          if (d && d.w != null) {
            px -= Math.sin(d.w) * d.p * 5;
            pz -= Math.cos(d.w) * d.p * 5;
          }
          o.position.set(px, y, pz);
          o.updateMatrixWorld();
          korken[i].setMatrixAt(j < n ? 0 : 1, o.visible ? Mx.compose(o.position, Q.setFromAxisAngle(Y, o.a), E) : NULL);
        });
        korken.forEach((m) => (m.instanceMatrix.needsUpdate = true));
        flaschen.forEach((b, i) => {
          b.ist += (s.tr[i] - b.ist) * Math.min(1, dt * (s.tr[i] > b.ist ? 9 : 2.5));
          b.fill(b.ist / VOLL);
          b.t += dt;
          b.rotation.z = b.t < 1.4 && !calm ? Math.sin(b.t * 24) * 0.09 * Math.exp(-b.t * 3) : 0;
        });
        leute.forEach((g, i) => {
          if (!g) return;
          const u = mt * (1.1 + (i % 3) * 0.17) + i * 2.1,
            f = (g.froh = Math.max(0, (g.froh || 0) - dt)),
            t = (g.trinkt = Math.max(0, (g.trinkt || 0) - dt));
          g.position.y = -58 + Math.sin(u) * 0.7 + (f && !calm ? Math.abs(Math.sin(mt * 9)) * 7 : 0);
          g.rotation.x = (s.ph == "ziel" && !s.g[i] ? 0.09 : 0.02) + (t ? -0.2 * Math.sin(Math.min(1, (2.4 - t) * 1.6) * Math.PI * 0.5) : 0);
          g.rotation.z = Math.sin(u * 0.6) * 0.02;
          g.rotation.order = "YXZ";
        });
        // Krone
        const kr = s.kr;
        krone.visible = kr >= 0 && kr != ich;
        kreisK.visible = kr >= 0;
        if (kr >= 0) {
          const o = M.ort(kr, TR + 33);
          krone.position.set(o.x, 66 + Math.sin(mt * 2) * 1.5 + (leute[kr] ? leute[kr].position.y + 58 : 0), o.z);
          krone.rotation.y = mt * 0.6;
          kreisK.position.x = ziel[kr].x;
          kreisK.position.z = ziel[kr].z;
          kreisK.material.opacity = 0.65 + 0.35 * Math.sin(mt * 3);
        }
        // Mein Korken pulst, bis ich gezogen habe; danach steht die Ziellinie
        const fest = mein && darf() && mein.k == wurfnr() ? mein : null,
          d = drag && drag.w != null && drag.p > 0.02 ? drag : fest;
        kreisI.visible = darf() && !d;
        if (kreisI.visible) {
          kreisI.position.x = los[ich].x;
          kreisI.position.z = los[ich].z;
          kreisI.scale.setScalar(1 + 0.18 * (0.5 + 0.5 * Math.sin(mt * 5)));
        }
        linie.visible = !!d && darf();
        if (linie.visible) {
          const L = d.p * WEIT * 0.66,
            m = Math.min(22, Math.max(1, Math.floor((L - 6) / 7)));
          for (let i = 0; i < m; i++) {
            const q = 9 + (i * (L - 6)) / m,
              k = (1.7 - (0.9 * i) / m) * (TR > 130 ? 1.35 : 1);
            linie.setMatrixAt(i, Mx.makeScale(k, 1, k).setPosition(los[ich].x + Math.sin(d.w) * q, 0.2, los[ich].z + Math.cos(d.w) * q));
          }
          linie.count = m;
          linie.instanceMatrix.needsUpdate = true;
          linie.material.opacity = drag ? 0.95 : 0.6;
        }
        // Schilder
        schild.forEach((q, i) => {
          if (!q) return;
          const o = M.ort(i, TR + 33),
            c = a.proj(v3.set(o.x, 60, o.z)),
            t = String(s.pk[i]) + (s.ph == "ziel" && s.g[i] ? " ✓" : "");
          if (q.t != t) {
            q.b.textContent = q.t = t;
            q.w = q.e.offsetWidth / 2 + 4; // damit am Rand nichts abgeschnitten wird
          }
          q.e.style.transform = `translate(-50%,-100%) translate(${clamp(c.x, q.w, innerWidth - q.w).toFixed(1)}px,${Math.max(66, c.y).toFixed(1)}px)`;
          q.e.classList.toggle("off", !pl[i].bot && !a.here(pl[i].id));
          q.e.classList.toggle("kr", i == kr);
        });
        plus.forEach((q) => {
          const c = a.proj(v3.set(q.x, 6, q.z));
          q.e.style.transform = `translate(-50%,-50%) translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
        });
        // Anzeige oben: Runde, Zeit, ich, wer vorne liegt. Alle anderen Punkte stehen über den Köpfen.
        const m = Math.max(...s.pk),
          vo = s.pk.indexOf(m);
        a.hud([
          { name: "Runde", val: s.r + "/" + RUNDEN, col: "#ffb52e" },
          ...(ich >= 0 ? [{ name: "Du", val: s.pk[ich], col: a.COL[ich], on: kr == ich }] : []),
          ...(m && vo != ich ? [{ name: pl[vo].name, val: m, col: a.COL[vo], on: kr == vo }] : []),
        ]);
        const da = s.g.filter(Boolean).length;
        a.tip(
          s.ph == "ziel"
            ? ich < 0
              ? `Alle zielen, noch ${s.z} s`
              : drag
                ? `Loslassen zum Schnippen, noch ${s.z} s`
                : fest
                  ? `Steht! ${da} von ${n} sind fertig` + (s.z > 1 ? `, noch ${s.z} s` : "")
                  : `${s.v ? "Zweiter Wurf" : "Erster Wurf"}: zurückziehen, noch ${s.z} s`
            : "",
        );
        // Kamera: über meinem Platz, der ganze Tisch passt ins Bild. Bei großen Tischen fährt sie beim Zielen näher heran.
        const as = innerWidth / innerHeight,
          fov = 46,
          tv = Math.tan((fov * Math.PI) / 360),
          hoch = as < 1 ? 1.02 : 0.82, // Blickwinkel von oben
          ab = Math.max((TR + 3) / (tv * as), (TR * Math.sin(hoch) + 34) / (tv * (as < 1 ? 0.86 : 0.76))),
          nah = drag && n > 8 && d ? 0.72 : 1,
          w = ich >= 0 ? M.w(ich) : calm ? 0.4 : mt * 0.05,
          zx = nah < 1 ? (los[ich].x + Math.sin(d.w) * d.p * WEIT * 0.5) * 0.5 : 0,
          zz = nah < 1 ? (los[ich].z + Math.cos(d.w) * d.p * WEIT * 0.5) * 0.5 : 0;
        blick = blick || { n: 1 };
        blick.n += (nah - blick.n) * (1 - Math.exp(-dt * 5));
        const D = ab * blick.n;
        bar.sn.fog.near = D + TR * 1.3; // die Kamera steht bei großen Tischen weiter weg, der Dunst beginnt erst dahinter
        bar.sn.fog.far = bar.sn.fog.near + 770;
        a.cam({
          P: V(zx + Math.sin(w) * Math.cos(hoch) * D, Math.sin(hoch) * D, zz + Math.cos(w) * Math.cos(hoch) * D),
          L: V(zx, 0, zz),
          zoom: fov,
          rate: 5,
          o: as < 1 ? 0.03 : 0.07, // im Querformat Platz für den Hinweis unten
        });
      },
      end() {
        bar.sn.fog.near = 330;
        bar.sn.fog.far = 1100;
      },
    };
  },
});
