/* Große Runde: Kronkorken schnippen, jeder gegen jeden, alle gleichzeitig. Der runde Tisch wächst mit der Spielerzahl (plaetze.js).
   Alle zielen zugleich und verdeckt, dann fliegen alle Korken auf einmal. Deshalb dauert eine Runde mit 16 Leuten so lange wie mit 2,
   und die Verzögerung im Netz stört nicht: Übertragen wird nur, was jeder eingestellt hat. Den Flug rechnet jedes Handy selbst, auf die letzte Stelle gleich (flug.js).
   Maße in cm wie am Deckelflug-Tisch, Tischplatte auf Höhe 0. */
DFGames.add({
  id: "runde",
  name: "Große Runde",
  min: 1,
  max: DFPlaetze.MAX,
  tisch: true,
  fein: 1,
  sprung: 90,
  kurz: "Kronkorken für viele: Der Tisch wächst mit, alle zielen gleichzeitig, dann fliegen alle Korken auf einmal. Jeder gegen jeden.",
  regeln: [
    "Jeder hat seinen eigenen Platz mit einer Flasche und drei Ringen. Irgendwo auf dem Bildschirm zurückziehen und loslassen: Der Korken fliegt in die Gegenrichtung, weiter ziehen heißt weiter fliegen.",
    "Mit dem Knopf rechts wählst du die Wurfart: „Bogen“ fliegt über andere Korken hinweg, „Flach“ rauscht über den Tisch und räumt ab. Die Punkte zeigen den Anfang der Flugbahn.",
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
      R = 4.4, // Radius Korken
      H = (1.86 * R) / W.R, // seine Höhe
      RB = 6, // Radius Flasche
      ZONE = [15, 21, 27], // 3, 2, 1 Schlücke, gemessen von der Flasche zur Korkenmitte
      WEIT = 2 * TR + 12, // so weit rutscht er bei voller Kraft
      RUNDEN = 5,
      VOLL = 9, // Schlücke je Flasche
      ZEIT = [16, 11]; // Zeit zum Zielen: allererster Wurf, danach
    const ziel = pl.map((_, i) => M.ort(i, TR - 30, -11)), // Flasche und Ringe
      los = pl.map((_, i) => M.ort(i, TR - 9, 27)); // von hier wird geschnippt
    const F = DFFlug,
      stange = (i) => ({ ...ziel[i], y0: 0, y1: 46, hals: 29, r: RB, e: 0.45, art: "glas", i }),
      gast = (i) => ({ ...M.ort(i, TR + 28), y0: -70, y1: 62, r: 15, e: 0.12, art: "leib", i }),
      welt = F.welt({ R, H, tisch: TR + 6.5, boden: bar.FL, weit: WEIT * 1.05, stangen: [...pl.map((_, i) => stange(i)), ...pl.map((_, i) => gast(i))] }),
      neu = (i) => Object.assign(F.korken(los[i].x, 0, los[i].z, H), { i }),
      frisch = () => Array.from({ length: n * 2 }, (_, i) => Object.assign(neu(i % n), { st: 3 })),
      ab = (c) => Math.hypot(c.p[0] - los[c.i].x, c.p[2] - los[c.i].z);
    // -------- Stand. st der Korken: 0 bereit, 1 auf dem Tisch, 2 heruntergefallen, 3 weg
    // w = Würfe dieses Flugs, ft = wie weit der Flug ist, in Rechenschritten; vor 0 holt der Finger aus
    let s = { ph: "ziel", r: 1, v: 0, z: ZEIT[0], g: pl.map(() => 0), pk: pl.map(() => 0), ab: pl.map(() => 0), tr: pl.map(() => VOLL), kr: -1, erg: [], w: null, ft: 0 },
      K = frisch(), // erst alle ersten, dann alle zweiten Würfe
      wunsch = {}, // Platz -> [Richtung, Kraft, Art], kennt nur der Rechner
      bahn = null, // laufender Flug auf diesem Gerät
      zeit = ZEIT[0],
      wait = 0,
      bt = pl.map(() => 0);
    const echt = (i) => !pl[i].bot && a.here(pl[i].id),
      punkte = (c, j) => {
        const d = Math.hypot(c.p[0] - ziel[j].x, c.p[2] - ziel[j].z);
        return d < ZONE[0] ? 3 : d < ZONE[1] ? 2 : d < ZONE[2] ? 1 : 0;
      };
    function wurf(v) {
      s.ph = "ziel";
      s.v = v;
      s.g = pl.map(() => 0);
      s.erg = [];
      s.w = null;
      s.ft = 0;
      wunsch = {};
      zeit = ZEIT[s.r == 1 && !v ? 0 : 1];
      s.z = Math.ceil(zeit);
      if (!v) K = frisch();
      for (let i = 0; i < n; i++) {
        const c = (K[v * n + i] = neu(i));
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
    // Der Computer sucht sich jemanden aus, am liebsten den mit der Krone, und trifft nicht immer
    function denk(i) {
      const c = K[s.v * n + i],
        b = s.v ? K.filter((o) => o.st == 1 && o.i != i && punkte(o, i)) : [];
      let q,
        k = 1;
      let flach = +(Math.random() < 0.3);
      if (b.length && Math.random() < 0.4) (q = { x: b[0].p[0], z: b[0].p[2] }), (k = 1.25), (flach = 1);
      else {
        let j = Math.floor(Math.random() * (n - 1));
        if (j >= i) j++;
        if (s.kr >= 0 && s.kr != i && Math.random() < 0.35) j = s.kr;
        const w = Math.random() * 6.3,
          r = 12 + Math.random() * 10;
        q = { x: ziel[j].x + Math.cos(w) * r, z: ziel[j].z + Math.sin(w) * r };
      }
      const d = Math.hypot(q.x - c.p[0], q.z - c.p[2]) * k;
      return [Math.atan2(q.x - c.p[0], q.z - c.p[2]) + (Math.random() - 0.5) * 0.13, clamp((d / WEIT) * (1 + (Math.random() - 0.5) * 0.2), 0.08, 0.95), flach];
    }
    const AUSHOLEN = 11; // Rechenschritte, bis der Finger trifft
    function abflug() {
      s.w = pl.map((_, i) => {
        const w = wunsch[i] || (echt(i) ? null : denk(i));
        if (!w) K[s.v * n + i].st = 3; // verschlafen
        return w && [+w[0].toFixed(4), +welt.tempo(w[1] * WEIT, w[2] ? 1 : 0).toFixed(1), w[2] ? 1 : 0, w[1]];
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
      const k = s.r * 2 + s.v;
      if (!bahn || bahn.k != k) {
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
    function zaehlen() {
      s.ph = "zahl";
      wait = 0;
      s.erg = [];
      for (const c of K)
        if (c.st == 1)
          for (let j = 0; j < n; j++) {
            const p = j == c.i ? 0 : punkte(c, j) * (s.kr == j ? 2 : 1);
            if (!p) continue;
            s.erg.push([c.i, j, p, Math.round(c.p[0]), Math.round(c.p[2])]);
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
        s.ft += zeitlupe(s.ft) * dt * 240;
        lauf(Math.floor(s.ft), klang);
        if (bahn.rege) wait = 0;
        else if ((wait += dt) > 0.6) {
          K = bahn.K.map((c) => Object.assign(c, { auf: false }));
          bahn = null;
          s.w = null;
          s.ft = 0;
          s.v ? zaehlen() : wurf(1);
        }
      } else if ((wait += dt) > 4) {
        if (s.r >= RUNDEN) return fertig();
        s.r++;
        wurf(0);
      }
    }

    // -------- Szene
    const mat = (c, o) => bar.mat(c, o),
      big = (px) => px + 'px "Lilita One",Impact,sans-serif',
      kurz = (p) => (p.name.match(/[\p{L}\p{N}]/gu) || ["?"]).slice(0, 2).join("");
    // Tisch: Filz mit den Plätzen, Holzrand, Fuß
    const GR = n > 6 ? 2048 : 1024,
      FI = TR - 3,
      filz = bar.tex(GR, GR, (g) => zeichne(g));
    // Filz: feine Fasern, die aus der Nähe sichtbar werden und in der Ferne verschwinden, bevor sie flimmern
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
      m.customProgramCacheKey = () => "filz";
      return m;
    }
    function zeichne(g) {
      const k = GR / 2 / FI;
      g.setTransform(k, 0, 0, k, GR / 2, GR / 2); // Zentimeter, Mitte des Tischs
      g.fillStyle = "#153a30";
      g.fillRect(-FI, -FI, 2 * FI, 2 * FI);
      const v = g.createRadialGradient(0, 0, FI * 0.1, 0, 0, FI);
      v.addColorStop(0, "rgba(60,125,100,.32)");
      v.addColorStop(0.7, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,.4)");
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
      kreis(FI - 2, "#b9853a", 0.8);
      kreis(FI - 3.4, "#7d9a86", 0.35, [1.4, 0.9]);
      g.textAlign = "center";
      g.textBaseline = "middle";
      const lg = Math.min(20, FI * 0.19);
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
    const platte = new T.Mesh(new T.CircleGeometry(FI, 96), stoff(bar.mat("#fff", { map: filz, roughness: 0.94, envMapIntensity: 0.3 })));
    platte.rotation.x = -Math.PI / 2;
    platte.receiveShadow = true;
    root.add(platte);
    const holz = bar.tex(512, 512, (g, w, h) => bar.planks(g, w, h, 4, "#6d4227", 77), 3, 3),
      rand = new T.Mesh(
        bar.lathe(
          [
            [FI - 0.4, -0.05],
            [FI, 0.25],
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
    // Säule, Fußplatte und Hocker, alles gedrechselt
    const holzD = mat("#4a2a18", { roughness: 0.45 }),
      stahl = mat("#b9b4ac", { metalness: 1, roughness: 0.28 }),
      leder = mat("#5a1a16", { roughness: 0.42, envMapIntensity: 0.9 }),
      dreh = (p, m, x, y, z, seg = 40) => {
        const o = new T.Mesh(bar.lathe(p, seg), m);
        o.position.set(x, y, z);
        o.castShadow = o.receiveShadow = true;
        root.add(o);
        return o;
      },
      s0 = 9 + TR * 0.05;
    dreh([[TR * 0.46, 0], [TR * 0.46, 3], [TR * 0.42, 6], [s0 * 1.5, 11], [s0, 22], [s0 * 0.86, 50], [s0 * 1.1, 74], [s0 * 0.8, 84], [s0 * 1.3, 104], [s0 * 2.2, 118]], holzD, 0, -125, 0, 56); // prettier-ignore
    pl.forEach((_, i) => {
      if (i == ich) return; // mein Hocker stünde mitten im Bild
      const o = M.ort(i, TR + 38);
      dreh([[19, -4], [21, -1], [21, 3], [18, 6.5], [10, 8], [0, 8.4]], leder, o.x, -64, o.z); // prettier-ignore
      dreh([[17, 0], [16.4, 1.2], [5, 3], [2.4, 6], [2.4, 58], [6, 60]], stahl, o.x, -125, o.z, 28); // prettier-ignore
    });
    // Leute, jeder im Hemd seiner Farbe. Auf meinem Platz sitze ich selbst: Beim Zielen sieht man nur die eigene Hand
    const leute = pl.map((_, i) => DFLeute.gast(a, i, { farbe: a.COL[i], w: M.w(i), r: TR, einfach: n > 9 && i != ich }));
    leute.forEach((g) => {
      root.add(g.m.g);
      Object.assign(g, { tut: "schaut", seit: -9, zug: 0, zz: Math.random() * 9, hin: V() });
    });
    // Flaschen
    const flaschen = pl.map((_, i) => {
      const b = bar.bottle(root);
      b.position.set(ziel[i].x, 0, ziel[i].z);
      b.rotation.y = i;
      b.ist = VOLL;
      b.fx = ziel[i].x;
      b.fz = ziel[i].z;
      b.ax = V(1, 0, 0);
      return b;
    });
    // Korken: je Spieler ein Instanznetz mit seiner Farbe und zwei Buchstaben. Die Platzhalter tragen die weichen Schatten.
    const probe = bar.cap(0),
      form = probe.geometry.clone();
    bar.sn.remove(probe);
    // Innenseite: blankes Blech mit heller Dichtung. Ihre Bildpunkte liegen in der silbernen Ecke des Bilds
    {
      const p = form.attributes.position,
        u = form.attributes.uv,
        INNEN = [[0.84, 0.5], [0.78, 1.35], [0.6, 1.6], [0, 1.6]]; // prettier-ignore
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          q = Math.hypot(p.getX(i), p.getZ(i)) / W.R,
          k = INNEN.findIndex(([a, b]) => Math.abs(b - y) < 0.01 && Math.abs(a - q) < 0.06);
        if (k >= 0) u.setXY(i, k > 1 ? 0.03 : 0.97, 0.03);
      }
    }
    const korken = pl.map((p, i) => {
      const m = new T.InstancedMesh(
        form.clone(),
        bar.mat("#fff", {
          metalness: 0.78,
          roughness: 0.3,
          envMapIntensity: 1.3,
          map: bar.tex(256, 256, (g) => {
            g.fillStyle = a.COL[i];
            g.fillRect(0, 0, 256, 256);
            const v = g.createRadialGradient(128, 128, 30, 128, 128, 128);
            v.addColorStop(0, "rgba(255,255,255,.12)");
            v.addColorStop(0.7, "rgba(0,0,0,0)");
            v.addColorStop(0.86, "rgba(0,0,0,.28)");
            v.addColorStop(1, "rgba(235,235,235,.75)"); // an den Zacken ist der Lack ab
            g.fillStyle = v;
            g.fillRect(0, 0, 256, 256);
            g.strokeStyle = "#f7ead0";
            g.lineWidth = 6;
            g.beginPath();
            g.arc(128, 128, 88, 0, 7);
            g.stroke();
            g.fillStyle = "#fff8e6";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.font = big(96);
            g.fillText(kurz(p), 128, 134, 150);
            g.strokeStyle = "rgba(255,255,255,.16)";
            g.lineWidth = 1;
            for (let j = 0; j < 26; j++) {
              const x = Math.random() * 256,
                y = Math.random() * 256;
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x + Math.random() * 40 - 20, y + Math.random() * 40 - 20);
              g.stroke();
            }
            g.fillStyle = "#cfcfcb";
            g.fillRect(228, 228, 28, 28);
            g.fillStyle = "#dedbd0";
            g.fillRect(0, 228, 28, 28);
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
      kreisK = schein("#ffc23d", ZONE[2] + 1.6, ZONE[2] + 3.4),
      kreisI = schein("#ffffff", R + 2, R + 3.4);
    // Flugbahn: Perlen in der Luft zeigen den Anfang des Wegs, der Rest ist Gefühl
    const linie = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: bar.lin("#fff3d8"), transparent: true, opacity: 0.95, depthWrite: false }), 24);
    linie.frustumCulled = false;
    root.add(linie);
    let lk = "",
      lp = [];
    function vorschau(d) {
      const k = [d.w.toFixed(3), d.p.toFixed(3), art].join();
      if (k == lk) return lp;
      lk = k;
      lp = [];
      const c = neu(ich),
        q = [],
        L = d.p * WEIT * 0.62;
      welt.wurf(c, +d.w.toFixed(4), +welt.tempo(d.p * WEIT, art).toFixed(1), art, ich % 2 ? -1 : 1);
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
            art = 1 - art;
            knopf.innerHTML = BILD[art];
            snd.tick(0.8);
            buzz(8);
            if (mein && darf() && mein.k == wurfnr()) (mein.a = art), melde();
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
      weitWeg = (i) => Math.hypot(leute[i].m.g.position.x - los[ich].x, leute[i].m.g.position.z - los[ich].z),
      nachbar = ich < 0 ? -1 : pl.map((_, i) => i).filter((i) => i != ich).sort((a, b) => weitWeg(a) - weitWeg(b))[0],
      fk = null;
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
        if (!d || d.p < 0.05 || d.w == null || !darf() || d.k != wurfnr()) return;
        mein = { k: d.k, w: d.w, p: d.p, a: art };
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
      Mx = new T.Matrix4(),
      E = V(R / W.R, R / W.R, R / W.R),
      NULL = new T.Matrix4().makeScale(0, 0, 0),
      v2 = V(),
      v3 = V(),
      OBEN = V(0, 1, 0);

    function wechsel() {
      // Übergänge, auf jedem Handy aus dem Stand abgelesen
      const o = alt;
      if (o.ph != s.ph || o.r != s.r || o.v != s.v) {
        if (s.ph == "ziel" && !s.v && o.r != s.r) a.tell(s.r == RUNDEN ? "Letzte Runde!" : "Runde " + s.r, s.r == 1 ? "Zieh irgendwo zurück und lass los." : s.kr == ich && ich >= 0 ? "Du hast die Krone. Alle zielen auf dich!" : s.kr >= 0 ? pl[s.kr].name + " hat die Krone, dort zählt alles doppelt." : "");
        if (s.ph == "flug" && o.ph == "ziel") {
          los1 = false;
          drag = null;
          if (ich >= 0 && K[s.v * n + ich].st == 3) a.tell("Zu spät!", "Dein Korken bleibt liegen.");
        }
        if (s.ph == "zahl" && o.ph) zeige();
        if (o.ph == "zahl") plus.splice(0).forEach((e) => e.e.remove());
      }
      alt = { ph: s.ph, r: s.r, v: s.v };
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
        const b = flaschen[o.i],
          x = c.p[0] - o.x,
          z = c.p[2] - o.z,
          d = Math.hypot(x, z) || 1;
        if (u > 30) {
          b.t = 0;
          b.w = Math.min(0.11, u / 2600);
          b.ax.set(-z / d, 0, x / d);
          if (u > 80) a.puff(c.p[0], c.p[1] + 1, c.p[2], "funke", Math.min(1.3, u / 200));
        }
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
      leute.forEach((g, i) => {
        const p = s.erg.some((q) => q[0] == i),
          t = s.erg.some((q) => q[1] == i);
        g.tut = t ? "trinkt" : p ? "jubelt" : "aergert";
        g.seit = mt + (t ? 0.2 : Math.random() * 0.35);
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
          [w, p, f] = m.z || [];
        if (i < 0 || s.ph != "ziel" || m.k != s.r * 2 + s.v || !Number.isFinite(w) || !Number.isFinite(p)) return;
        wunsch[i] = [w, clamp(p, 0, 1), f ? 1 : 0];
        s.g[i] = 1;
      },
      // Liegende Korken als kurze Zahlenreihe, bereite und verschwundene nur als 0 oder 3
      state: () => ({ ...s, ft: undefined, k: K.map((c) => (c.st == 1 || c.st == 2 ? F.kurz(c) : c.st)) }),
      nums: () => [s.ft],
      load(q, p) {
        const { k, ...r } = q;
        if (r.ph != s.ph || r.v != s.v || r.r != s.r) (wunsch = {}), (wait = 0), (bt = pl.map(() => 1 + Math.random() * 3));
        s = r;
        s.ft = p[0];
        zeit = s.z;
        K = k.map((c, i) => (Array.isArray(c) ? Object.assign(F.lang(c), { i: i % n }) : Object.assign(neu(i % n), { st: c })));
      },
      draw(dt, p) {
        mt += dt;
        wechsel();
        // Zeit ist um, der Finger liegt noch auf dem Glas: so abschicken, wie er steht
        if (drag && (s.z <= 0 || drag.k != wurfnr())) loslassen();
        // Kam mein Zug nicht an (Funkloch, neuer Rechner)? Noch einmal schicken
        if (mein && darf() && mein.k == wurfnr() && !s.g[ich] && mt - neuT > 1.2) melde();
        const flug = s.ph == "flug" && !!s.w,
          ft = flug ? p[0] : -99,
          Z = flug ? lauf(Math.max(0, Math.floor(ft)), klang) : K,
          mich = ich >= 0 ? Z[s.v * n + ich] : null;
        if (!flug && s.ph != "flug" && !a.boss()) bahn = null;
        if (flug && ft >= 0 && !los1) {
          los1 = true;
          const w = ich >= 0 && s.w[ich];
          snd.flick(w ? 0.4 + w[3] * 0.6 : 0.5);
          for (let i = 1; i < Math.min(4, n); i++) setTimeout(() => snd.flick(0.3 + Math.random() * 0.3), i * 40);
          if (w) buzz(22);
        }
        const zielt = drag && drag.w != null ? drag : mein && darf() && mein.k == wurfnr() ? mein : null;
        Z.forEach((c, j) => {
          const o = spur[j],
            i = c.i;
          o.visible = c.st < 3;
          o.position.set(c.p[0], c.p[1] - H / 2, c.p[2]); // der weiche Schatten
          o.updateMatrixWorld();
          Q.set(c.q[0], c.q[1], c.q[2], c.q[3]);
          v3.set(c.p[0] - (c.a[0] * H) / 2, c.p[1] - (c.a[1] * H) / 2, c.p[2] - (c.a[2] * H) / 2);
          if (c.st == 0 || (flug && ft < 0 && j == s.v * n + i)) {
            Q.setFromAxisAngle(OBEN, M.w(i)); // jeder liest seine Buchstaben
            // Der gespannte Finger zieht den Korken ein Stück mit
            const d = i == ich ? zielt || (flug && s.w[i] ? { w: s.w[i][0], p: s.w[i][3] } : null) : null;
            if (d) v3.x -= Math.sin(d.w) * d.p * 2.6, (v3.z -= Math.cos(d.w) * d.p * 2.6);
          }
          korken[i].setMatrixAt(j < n ? 0 : 1, o.visible ? Mx.compose(v3, Q, E) : NULL);
        });
        korken.forEach((m) => (m.instanceMatrix.needsUpdate = true));
        // Leute
        leute.forEach((g, i) => {
          const c = Z[s.v * n + i],
            w = s.w && s.w[i],
            ph = s.ph;
          g.schreck = Math.max(0, (g.schreck || 0) - dt);
          if (ph == "ziel" || (flug && ft < 220 && w)) {
            const eig = i == ich ? zielt : null,
              z = eig ? eig.p : flug && w ? w[3] : s.g[i] ? 0.6 : 0.12 + 0.3 * Math.max(0, Math.sin(mt * 0.9 + g.zz));
            g.zug += (z - g.zug) * (1 - Math.exp(-dt * (i == ich ? 22 : 6)));
            const u = flug && w ? w[0] : eig ? eig.w : M.w(i) + Math.PI + (i == ich ? 0 : 0.5 * Math.sin(mt * 0.37 + g.zz));
            g.uw = g.uw == null ? u : g.uw + Math.atan2(Math.sin(u - g.uw), Math.cos(u - g.uw)) * (1 - Math.exp(-dt * (i == ich || flug ? 26 : 4)));
            g.hin.set(Math.sin(g.uw), 0, Math.cos(g.uw));
            g.tut = "zielt";
          } else if (ph != "zahl") g.tut = "schaut";
          const sch = flug ? (ft + AUSHOLEN) / 240 : -1,
            eigen = c && c.st < 3 && (flug || Math.sin(mt * 0.6 + g.zz) > 0),
            nb = leute[(i + 1 + (Math.floor(mt / 3 + g.zz) % Math.max(1, n - 1))) % n];
          g.bewege(dt, mt, {
            tut: g.tut,
            seit: g.seit,
            zug: g.zug,
            hin: g.hin,
            R,
            korken: los[i],
            schnipp: sch,
            spannung: flug ? 0.7 : 0,
            flasche: flaschen[i],
            frei: i == ich ? null : ich < 0 ? 0 : clamp((Math.cos(M.w(i) - M.w(ich)) + 0.15) / 0.6, 0, 1),
            // Beim Zielen heben alle immer wieder den Kopf und mustern die anderen
            blick: g.tut == "zielt" && !flug && i != ich && Math.sin(mt * 0.8 + g.zz * 3) > -0.35 && n > 1 ? (nb == g ? leute[(i + 1) % n] : nb).m.mouth().add(V(0, 9, 0)) : g.tut == "zielt" && !flug ? V(los[i].x + g.hin.x * 60, 0, los[i].z + g.hin.z * 60) : eigen ? V(c.p[0], Math.max(-20, c.p[1]), c.p[2]) : n > 1 && nb != g ? nb.m.mouth().add(V(0, 7, 0)) : V(0, 0, 0),
          });
        });
        flaschen.forEach((b, i) => {
          b.ist += (s.tr[i] - b.ist) * Math.min(1, dt * (s.tr[i] > b.ist ? 9 : b.hand || leute[i].tut != "trinkt" || mt - leute[i].seit > 3 ? 2.5 : 0));
          b.fill(b.ist / VOLL);
          b.t += dt;
          if (b.hand) leute[i].halte(b);
          else {
            const k = 1 - Math.exp(-dt * 14);
            b.position.lerp(v3.set(b.fx, 0, b.fz), k);
            b.quaternion.setFromAxisAngle(b.ax, b.t < 2 && !calm ? b.w * Math.exp(-b.t * 3.2) * Math.sin(b.t * 24) : 0);
          }
          if (s.ph != "zahl") b.hand = null;
        });
        // Krone
        const kr = s.kr;
        krone.visible = kr >= 0 && kr != ich;
        kreisK.visible = kr >= 0;
        if (kr >= 0) {
          krone.position.copy(leute[kr].m.mouth());
          krone.position.y += 34 + Math.sin(mt * 2) * 1.2;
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
        if (knopf) knopf.hidden = !darf();
        schild.forEach((q, i) => {
          if (!q) return;
          const o = M.ort(i, TR + 33),
            c = a.proj(v3.set(o.x, 74, o.z)),
            hinten = v2.copy(v3.set(o.x, 74, o.z)).sub(bar.cam.position).dot(bar.cam.getWorldDirection(v3)) < 20,
            t = String(s.pk[i]) + (s.ph == "ziel" && s.g[i] ? " ✓" : "");
          if (q.t != t) {
            q.b.textContent = q.t = t;
            q.w = q.e.offsetWidth / 2 + 4; // damit am Rand nichts abgeschnitten wird
          }
          q.e.style.transform = `translate(-50%,-100%) translate(${clamp(c.x, q.w, innerWidth - q.w).toFixed(1)}px,${Math.max(66, c.y).toFixed(1)}px)`;
          q.e.style.visibility = hinten || nahe ? "hidden" : ""; // beim Zielen und Fliegen stören Schilder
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
        /* Kamera. Überblick: über meinem Platz, der ganze Tisch passt ins Bild. Beim Ziehen hinter die eigene Hand,
           beim Flug dem eigenen Korken nach, danach zurück in den Überblick. */
        const as = innerWidth / innerHeight,
          fov = as < 1 ? 70 : 50,
          tv = Math.tan((fov * Math.PI) / 360),
          hoch = as < 1 ? 0.96 : 0.74, // Blickwinkel von oben
          ab1 = Math.max((TR + 4) / (tv * as), (TR * Math.sin(hoch) + 40) / (tv * (as < 1 ? 0.9 : 0.8))),
          w = ich >= 0 ? M.w(ich) : calm ? 0.4 : mt * 0.05;
        let P = V(Math.sin(w) * Math.cos(hoch) * ab1, Math.sin(hoch) * ab1, Math.cos(w) * Math.cos(hoch) * ab1),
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
          P = V(los[ich].x - dx * 62 - dz * (9 - m), 47 + te * 5, los[ich].z - dz * 62 + dx * (9 - m));
          L = V(los[ich].x + dx * 58, 4, los[ich].z + dz * 58);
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
          P = V(x - fk.x * b + fk.z * 7, h, z - fk.z * b - fk.x * 7);
          L = V(x + fk.x * 14, Math.max(0, y * 0.8), z + fk.z * 14);
          zoom = 62;
          rate = 9;
          fern = true;
        }
        // Von mir selbst sieht man nur den Arm. Durch andere fährt die Kamera nicht hindurch, sie verschwinden kurz
        const C = bar.cam.position,
          eng = n > 10 && ich >= 0 && (ziele || (fliegt && ft < 60)) ? nachbar : -1; // am vollen Tisch läge sein Arm vor meinem Korken
        leute.forEach((g, i) => {
          if (i == ich) g.m.fp(true), (g.m.g.visible = g.tut == "trinkt" || Math.hypot(C.x - los[i].x, C.y, C.z - los[i].z) < 130); // von weitem sähe man einen abgeschnittenen Ärmel
          else g.m.g.visible = i != eng && (C.y > 84 || Math.hypot(C.x - g.m.g.position.x, C.z - g.m.g.position.z) > 38);
        });
        bar.sn.fog.near = ab1 + TR * 1.3;
        bar.sn.fog.far = bar.sn.fog.near + 770;
        a.cam({ P, L, zoom: zoom / (as < 1 ? 1 : 0.81), rate, o: as < 1 ? 0.02 : fern ? 0 : 0.05 });
      },
      end() {
        document.body.classList.remove("nahdran");
        bar.sn.fog.near = 330;
        bar.sn.fog.far = 1100;
        leute.forEach((g) => (g.m.fp(false), (g.m.g.visible = true), root.remove(g.m.g))); // bleiben im Vorrat
      },
    };
  },
});
