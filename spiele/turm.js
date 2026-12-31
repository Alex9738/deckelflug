/* Wackelturm: reihum einen Stein ziehen und oben drauflegen. Die anderen haben je einmal Pusten, Rütteln und Taube.
   Standfestigkeit wird gerechnet, nicht simuliert: Für jede Lage zählt, ob der Schwerpunkt von allem darüber noch
   auf den Steinen dieser Lage steht. Dazu schwankt der ganze Turm wie ein Pendel. */
DFGames.add({
  id: "turm",
  name: "Wackelturm",
  min: 1,
  max: 4,
  leute: true,
  kurz: "Reihum einen Stein ziehen und oben drauflegen. Die anderen pusten, rütteln am Tisch oder schicken eine Taube.",
  regeln: [
    "Wer dran ist, fasst einen Stein an und zieht ihn langsam heraus. Schnelles Ziehen und feste Steine bringen den Turm ins Schwanken.",
    "Neben dem Turm wischen dreht die Ansicht. Die oberste volle Lage und alles darüber bleibt liegen.",
    "Der Stein pendelt dann über dem Turm. Tippen legt ihn ab, am besten genau in der Mitte.",
    "Wer nicht dran ist, darf stören: einmal pusten, einmal am Tisch rütteln, einmal eine Taube schicken. Jede Gemeinheit geht nur einmal pro Partie.",
    "Für einen Zug sind 30 Sekunden Zeit, dann macht es der Wirt für dich, und der ist nicht zimperlich.",
    "Bei wem der Turm umfällt, der hat verloren und zahlt die nächste Runde.",
  ],
  icon: '<g fill="#d9a35c"><rect x="14" y="37" width="20" height="5" rx="1"/><rect x="14" y="25" width="20" height="5" rx="1"/></g><g fill="#b97a3a"><rect x="14" y="31" width="6" height="5" rx="1"/><rect x="28" y="31" width="6" height="5" rx="1"/></g><g fill="#ffb52e"><rect x="25" y="19" width="18" height="5" rx="1"/></g><g fill="#b97a3a"><rect x="14" y="13" width="6" height="5" rx="1"/><rect x="21" y="13" width="6" height="5" rx="1"/><rect x="28" y="13" width="6" height="5" rx="1"/><rect x="14" y="19" width="6" height="5" rx="1"/></g><path d="M5 12c3-3 6 3 9 0M4 20c2-2 4 2 6 0" stroke="#fbf3e4" stroke-width="2.2" stroke-linecap="round"/>',
  create(a) {
    const { T, bar, V, clamp, lerp, root, ui, snd, noise, ring, buzz, calm, any } = a,
      LG = 36, // Stein: lang, breit, hoch
      BR = 12,
      H = 6.6,
      N = 36,
      ZEIT = 30,
      RAUS = 33; // so weit gezogen ist er frei
    const pl = a.players.map((p) => ({ ...p }));
    if (pl.length < 2) pl.push({ id: "#wirt", name: "Der Wirt", bot: true });
    const ichI = pl.findIndex((p) => p.id == a.me);
    let s = { ph: "zug", c: 0, seed: 1, b: -1, n: pl.map(() => 0), k: pl.map(() => [1, 1, 1]), sab: null, cd: 3, z: ZEIT, ht: 0, wer: -1, fj: 0, fd: [1, 0], zug: 0 },
      blk = [], // {l Lage, i Platz 0..2, o Versatz längs}; l = -1: in der Hand
      sw = [0, 0, 0, 0], // Neigung x, z und Tempo
      yaw = 0.62, // Blick dessen, der dran ist
      tgt = 0,
      zeit = ZEIT,
      wait = 0,
      bot = null,
      f = [0, 0],
      ft = 0,
      hov = 0;
    const zufall = (n) => {
        const x = Math.sin((n + 1) * 12.9898 + s.seed * 7.13) * 43758.5453;
        return x - Math.floor(x);
      },
      fest = (n) => 0.18 + 0.82 * zufall(n) ** 1.3, // wie fest der Stein sitzt
      top = () => blk.reduce((m, b) => Math.max(m, b.l), 0),
      voll = (l) => blk.filter((b) => b.l == l).length > 2,
      frei = (n) => {
        const b = blk[n],
          t = top();
        return b && b.l >= 0 && b.l < t - (voll(t) ? 0 : 1);
      },
      da = (i) => !pl[i].bot && a.here(pl[i].id),
      dran = () => ichI == s.c && s.ph != "faellt",
      platz = () => {
        const t = top();
        if (voll(t)) return [t + 1, 1];
        return [t, [1, 0, 2].find((i) => !blk.some((b) => b.l == t && b.i == i))];
      };
    // Kleinster Abstand des Schwerpunkts zum Rand der Auflage, über alle Lagen. ohne = Stein, der gedanklich fehlt
    function halt(ohne = -1, plus = null) {
      const t = top(),
        L = [];
      for (let l = 0; l <= t; l++) L.push([]);
      blk.forEach((b, n) => b.l >= 0 && n != ohne && L[b.l].push(b));
      if (plus) (L[plus[0]] = L[plus[0]] || []).push({ l: plus[0], i: plus[1], o: 0 });
      let m = 0,
        x = 0,
        z = 0,
        y = 0,
        best = { m: 99, j: 0, d: [1, 0] },
        ex = 0,
        ez = 0,
        voll_ = 0;
      if (s.sab && s.sab.a == 2 && s.sab.t > 1.3 && s.sab.t < 7.5) {
        m = 2.6;
        x = m * Math.cos(s.sab.w) * 12;
        z = m * Math.sin(s.sab.w) * 12;
        y = m * (t + 1) * H;
      }
      for (let j = L.length - 1; j >= 0; j--) {
        const q = j % 2, // gerade Lagen liegen längs x, ungerade längs z
          l = L[j];
        let a0 = 99,
          a1 = -99,
          b0 = 99,
          b1 = -99;
        for (const b of l) {
          if (Math.abs(b.o) < 25) {
            a0 = Math.min(a0, Math.max(-LG / 2, b.o - LG / 2));
            a1 = Math.max(a1, Math.min(LG / 2, b.o + LG / 2));
            b0 = Math.min(b0, (b.i - 1.5) * BR);
            b1 = Math.max(b1, (b.i - 0.5) * BR);
          }
        }
        voll_ += l.length / 3;
        if (m && j < L.length - 1) {
          const hy = y / m - (j + 1) * H, // Hebel
            cx = x / m + sw[0] * hy,
            cz = z / m + sw[1] * hy,
            [x0, x1, z0, z1] = q ? [b0, b1, a0, a1] : [a0, a1, b0, b1];
          for (const [v, d] of [[cx - x0, [-1, 0]], [x1 - cx, [1, 0]], [cz - z0, [0, -1]], [z1 - cz, [0, 1]]]) if (v < best.m) best = { m: v, j, d };
          // Einseitige Auflage: Der Turm lehnt sich sichtbar zur Lücke
          ex -= (x0 + x1) * 0.00035;
          ez -= (z0 + z1) * 0.00035;
        }
        for (const b of l) {
          m++;
          y += (j + 0.5) * H;
          x += q ? (b.i - 1) * BR : b.o;
          z += q ? b.o : (b.i - 1) * BR;
        }
      }
      best.eq = [ex + (x / m) * 0.004, ez + (z / m) * 0.004];
      best.steif = 0.45 + (0.55 * voll_) / L.length;
      return best;
    }
    const folge = (o, ziel, n, dt) => {
      const v = clamp((ziel - o) * 7, -75, 75) * (1.15 - 0.45 * fest(n));
      return [o + v * dt, v];
    };
    function neuerZug() {
      s.ph = "zug";
      s.b = -1;
      s.zug++;
      zeit = ZEIT;
      tgt = 0;
      bot = null;
      a.sync();
    }
    function umfallen(h) {
      s.ph = "faellt";
      s.wer = s.c;
      s.fj = h.j;
      s.fd = h.d;
      wait = 0;
      a.event({ fall: 1 });
      a.sync();
    }
    function ablegen(o) {
      const n = blk.findIndex((b) => b.l < 0),
        [l, i] = platz();
      if (n < 0) return;
      o = clamp(o, -14, 14);
      Object.assign(blk[n], { l, i, o: o * 0.75 });
      const q = l % 2;
      sw[2 + q] += o * 0.006 + 0.03 * Math.sign(o || 1);
      s.n[s.c]++;
      s.ph = "ruhe";
      s.b = -1;
      wait = 0;
      a.event({ leg: Math.abs(o) });
      a.sync();
    }
    // Der Computer zieht: Er sucht einen Stein, ohne den der Turm noch gut steht
    function denk() {
      let L = [];
      if (s.b >= 0) L = [{ n: s.b, p: 0 }];
      else {
        const [tl, ti] = platz();
        blk.forEach((b, n) => frei(n) && L.push({ n, p: Math.min(halt(n, [tl, ti]).m, 5.6) * 3 - fest(n) * 4 + Math.random() * 3 }));
        L.sort((x, y) => y.p - x.p);
      }
      return { n: L[0].n, d: s.b >= 0 && blk[s.b].o ? Math.sign(blk[s.b].o) : Math.random() < 0.5 ? 1 : -1, v: 15 + Math.random() * 13, t: 0, w: 1 + Math.random(), g: 1.5 + Math.random() * 4 };
    }
    function gemein(i, k, w) {
      if (!s.k[i] || !s.k[i][k] || i == s.c || s.sab || s.cd > 0 || (s.ph != "zug" && s.ph != "legen")) return;
      s.k[i][k] = 0;
      s.sab = { a: k, t: 0, w, i };
      a.event({ sab: k, i });
      a.sync();
    }
    function step(dt) {
      if (s.ph == "faellt") {
        if ((wait += dt) > 3.6) {
          const w = pl[s.wer];
          a.finish({
            title: w.name + (w.bot ? " hat ihn umgeworfen!" : " wirft den Turm um!"),
            text: any(["Die nächste Runde ist damit bezahlt.", "Wer aufräumt, ist ja klar.", "Das hat man bis auf die Straße gehört."]),
            rows: pl.map((p, i) => ({ name: p.name, val: i == s.wer ? "verloren" : s.n[i] + (s.n[i] == 1 ? " Stein" : " Steine"), col: a.COL[i], o: i == s.wer })).sort((x, y) => x.o - y.o).map(({ name, val, col }) => ({ name, val, col })),
          });
        }
        return;
      }
      // Kräfte auf den Turm
      f = [0, 0];
      if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
      if (s.sab) {
        const q = s.sab;
        q.t += dt;
        if (q.a == 0) {
          const g = q.t < 1.7 ? 2.5 * Math.min(1, q.t * 3) * (0.75 + 0.45 * Math.sin(q.t * 9)) : 0;
          f = [Math.cos(q.w) * g, Math.sin(q.w) * g];
        } else if (q.a == 1 && q.t < 1.5) {
          if ((ft -= dt) < 0) {
            ft = 0.07;
            q.r = [Math.random() - 0.5, Math.random() - 0.5];
          }
          const r = q.r || [0, 0];
          f = [r[0] * 7.5, r[1] * 7.5];
        } else if (q.a == 2 && q.t > 1.3 && q.t - dt <= 1.3) {
          sw[2] += Math.cos(q.w) * 0.09;
          sw[3] += Math.sin(q.w) * 0.09;
          a.event({ lande: 1 });
        }
        if (q.t > [2.4, 2, 8.6][q.a]) {
          s.sab = null;
          s.cd = 2.5;
        }
      }
      // Wer fehlt, wird vertreten; nach Ablauf der Zeit auch
      if (s.ph != "ruhe") zeit -= dt;
      const wer = da(s.c) && zeit > 0;
      if (!wer && s.ph == "zug") {
        bot = bot || denk();
        bot.t += dt;
        if (bot.t > bot.w) {
          s.b = bot.n;
          tgt = clamp(tgt + bot.d * bot.v * dt * (zeit <= 0 ? 1.5 : 1), -40, 40);
        }
      } else if (!wer && s.ph == "legen") {
        bot = bot || { g: 5, t: 0 };
        bot.t += dt;
        if (s.ht > 1.1 && Math.abs(hov) < bot.g) return ablegen(hov);
      } else bot = null;
      if (pl[1].bot && s.c == 0 && s.ph == "zug" && s.b >= 0 && Math.random() < dt * 0.12) gemein(1, Math.floor(Math.random() * 3), Math.random() * 6.28);
      if (s.ph == "zug" && s.b >= 0) {
        const b = blk[s.b],
          [o, v] = folge(b.o, tgt, s.b, dt),
          q = b.l % 2,
          F = 1.35 * fest(s.b) * Math.sign(v) * (Math.abs(v) / 20) ** 1.5;
        b.o = o;
        f[q] += F;
        if (Math.abs(o) > RAUS) {
          b.l = -1;
          b.o = 0;
          s.ph = "legen";
          s.ht = 0;
          zeit = Math.max(zeit, 9);
          bot = null;
          a.event({ raus: 1 });
          a.sync();
        }
      }
      if (s.ph == "legen") {
        s.ht += dt;
        hov = 13.5 * Math.sin(s.ht * 2.5 + 1.2) + 1.5 * Math.sin(s.ht * 4.1);
      }
      const h = halt(),
        k = 46 * h.steif;
      for (const q of [0, 1]) {
        sw[2 + q] += (-k * (sw[q] - h.eq[q]) - 1.5 * sw[2 + q] + f[q]) * dt;
        sw[q] += sw[2 + q] * dt;
      }
      s.eng = h.m < 2.2 ? 1 : 0;
      if (h.m < 0) return umfallen(h);
      if (s.ph == "ruhe" && (wait += dt) > 1.6) {
        s.c = (s.c + 1) % pl.length;
        neuerZug();
      }
      s.z = Math.max(0, Math.ceil(zeit));
    }

    // -------- Szene
    const holz = bar.tex(128, 512, (g, w, h) => bar.planks(g, w, h, 1, "#c99552", 33)),
      form = new T.Shape();
    const e = 0.35,
      bx = LG / 2 - 0.12 - e,
      by = H / 2 - 0.03 - e;
    form.moveTo(-bx, -by);
    form.lineTo(bx, -by);
    form.lineTo(bx, by);
    form.lineTo(-bx, by);
    const geo = new T.ExtrudeGeometry(form, { depth: BR - 0.24 - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 2, steps: 1 });
    geo.translate(0, 0, -(BR - 0.24 - 2 * e) / 2);
    {
      const p = geo.attributes.position,
        n = geo.attributes.normal,
        uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = Math.abs(n.getX(i)) > 0.8;
        uv.setXY(i, (p.getZ(i) + (x ? 0 : p.getY(i))) / 14 + 0.5, x ? p.getY(i) / 90 : p.getX(i) / LG + 0.5);
      }
    }
    const steine = new T.InstancedMesh(geo, bar.mat("#fff", { map: holz, roughness: 0.62, envMapIntensity: 0.45 }), N);
    steine.castShadow = steine.receiveShadow = true;
    steine.frustumCulled = false;
    root.add(steine);
    const TON = ["#ffffff", "#e8c9a0", "#f6e2c4", "#d9b184"].map((c) => bar.lin(c)),
      col = new T.Color();
    const sockel = new T.Group();
    root.add(sockel);
    bar.blobs.push([sockel, 27, 0.8]);
    // Taube
    const taube = new T.Group(),
      gr = bar.mat("#8d96a6", { roughness: 0.85 }),
      dk = bar.mat("#4b5262", { roughness: 0.8 }),
      gn = bar.mat("#4f8a7c", { roughness: 0.35, metalness: 0.3 }),
      or = bar.mat("#e08a3a"),
      kug = new T.SphereGeometry(1, 16, 12),
      tp = (g, m, x, y, z, sx, sy, sz, p = taube) => {
        const o = new T.Mesh(g, m);
        o.position.set(x, y, z);
        o.scale.set(sx, sy, sz);
        o.castShadow = true;
        p.add(o);
        return o;
      };
    tp(kug, gr, 0, 6.5, 0, 4.2, 4, 6.6).rotation.x = -0.25;
    tp(kug, gn, 0, 9.6, 4.4, 2.5, 3.2, 2.6);
    const kopf = new T.Group();
    kopf.position.set(0, 12.4, 5.6);
    taube.add(kopf);
    tp(kug, gr, 0, 0.6, 0, 2.3, 2.3, 2.5, kopf);
    tp(new T.ConeGeometry(0.7, 2.6, 8), or, 0, 0.3, 3, 1, 1, 1, kopf).rotation.x = Math.PI / 2;
    for (const x of [-1, 1]) {
      tp(kug, bar.mat("#fff"), x * 1.7, 1.1, 1.1, 0.85, 0.85, 0.85, kopf);
      tp(kug, bar.mat("#14100e"), x * 2.2, 1.1, 1.4, 0.42, 0.42, 0.42, kopf);
      tp(new T.CylinderGeometry(0.3, 0.3, 3.4, 6), or, x * 1.5, 1.7, 0.6, 1, 1, 1);
    }
    tp(kug, dk, 0, 6.6, -7.4, 2.4, 0.6, 4.4).rotation.x = 0.2;
    const flug = [-1, 1].map((x) => {
      const g = new T.Group();
      g.position.set(x * 3.4, 8.2, 0.6);
      tp(kug, dk, x * 5.5, 0, -0.8, 6.4, 0.55, 3.9, g);
      taube.add(g);
      return g;
    });
    taube.visible = false;
    root.add(taube);
    // Pusten: helle Streifen
    const wind = Array.from({ length: 9 }, (_, i) => {
      const o = new T.Mesh(new T.PlaneGeometry(38, 1.5), new T.MeshBasicMaterial({ color: bar.lin("#fff3dc"), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
      o.k = i / 9;
      o.visible = false;
      root.add(o);
      return o;
    });

    // -------- Bedienung
    let my = 0.62, // eigener Blickwinkel
      frei_ = false, // selbst gedreht?
      drag = null,
      lo = 0, // eigener Stein, sofort sichtbar
      lt = 0,
      sent = 0,
      mt = 0,
      wackel = 0,
      seen = -1,
      trum = null;
    const ray = new T.Raycaster(),
      BT = [
        ["Pusten", '<path d="M3 9h12a3.5 3.5 0 1 0-3.5-3.5M3 14h16a3 3 0 1 1-3 3M3 19h8"/>'],
        ["Rütteln", '<path d="M4 9h16M6 9v10M18 9v10M2 4l2 2M22 4l-2 2M12 3v3"/>'],
        ["Taube", '<path d="M3 13c5 1 6-6 11-7a4 4 0 0 1 5 2l3 1-3 1c0 6-4 9-9 9-4 0-6-2-7-6zM11 19l-1 3M14 18.5l1 3"/>'],
      ],
      leiste = document.createElement("div");
    leiste.className = "gbar";
    ui.append(leiste);
    const bt = BT.map(([n, i], k) => {
      const b = a.button(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i}</svg>${n}`, () => a.send({ sab: k, w: Math.PI * 1.5 - my }));
      leiste.append(b);
      return b;
    });
    const treffer = (e) => {
      for (const [dx, dy] of [[0, 0], [0, -9], [0, 9], [-12, 0], [12, 0]]) {
        ray.setFromCamera({ x: ((e.clientX + dx) / innerWidth) * 2 - 1, y: 1 - ((e.clientY + dy) / innerHeight) * 2 }, bar.cam);
        const h = ray.intersectObject(steine)[0];
        if (h) return h.instanceId;
      }
      return -1;
    };
    a.on("pointerdown", (e) => {
      if (drag) return;
      if (dran() && s.ph == "legen") return a.send({ leg: +hzeig.toFixed(1), zug: s.zug });
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, n: -1 };
      if (!dran() || s.ph != "zug") return;
      const n = treffer(e);
      if (n < 0) return;
      if (s.b >= 0 && s.b != n && Math.abs(blk[s.b].o) > 2) return a.tell("Angefasst ist angefasst", "Zieh den Stein weiter, den du begonnen hast.");
      if (!frei(n)) return blk[n].l >= 0 && a.tell("Der bleibt liegen", "Zieh weiter unten.");
      const q = blk[n].l % 2,
        c = V(0, blk[n].l * H, 0),
        A = a.proj(c),
        B = a.proj(q ? V(0, blk[n].l * H, 10) : V(10, blk[n].l * H, 0)),
        dx = (B.x - A.x) / 10,
        dy = (B.y - A.y) / 10,
        m = Math.hypot(dx, dy) || 1,
        g = Math.max(m, 4);
      lo = lt = blk[n].o;
      Object.assign(drag, { n, u: dx / m / g, v: dy / m / g, o: lo });
      buzz(8);
    });
    a.on("pointermove", (e) => {
      if (!drag || e.pointerId != drag.id) return;
      if (drag.n < 0) {
        my -= (e.clientX - drag.x) * 0.009;
        drag.x = e.clientX;
        frei_ = true;
        if (dran()) schick({ y: +my.toFixed(2) });
        return;
      }
      lt = clamp(drag.o + (e.clientX - drag.x) * drag.u + (e.clientY - drag.y) * drag.v, -42, 42);
      if (s.ph == "zug") schick({ b: drag.n, o: +lt.toFixed(1), zug: s.zug });
    });
    const schick = (m) => {
      if (performance.now() - sent < 85) return;
      sent = performance.now();
      a.send(m, true);
    };
    const hoch = (e) => {
      if (!drag || e.pointerId != drag.id) return;
      if (drag.n >= 0 && s.ph == "zug") {
        if (Math.abs(lt) < 2) lt = 0;
        a.send({ b: drag.n, o: +lt.toFixed(1), zug: s.zug, up: 1 });
      }
      drag = null;
    };
    a.on("pointerup", hoch);
    a.on("pointercancel", hoch);

    // Pose eines Steins im schwankenden Turm
    const q1 = new T.Quaternion(),
      q2 = new T.Quaternion(),
      eu = new T.Euler(),
      M = new T.Matrix4(),
      EINS = V(1, 1, 1),
      ps = V(0, 0, 0);
    let hzeig = 0;
    function pose(n, p, sx, sz) {
      const b = blk[n],
        ht = (top() + 1) * H;
      let { l, i, o } = b,
        y,
        quer;
      if (l < 0) {
        const [tl, ti] = platz();
        hzeig = p[3];
        l = tl;
        i = ti;
        o = p[3];
        y = l * H + H / 2 + (taube.visible ? 21 : 9) + Math.sin(mt * 3) * 0.6;
        quer = 1;
      } else {
        y = l * H + H / 2;
        if (n == s.b) o = dran() && drag && drag.n == n ? lo : p[4];
      }
      const q = l % 2,
        r = (zufall(n + 50) - 0.5) * 0.035,
        w = y * (0.5 + 0.5 * Math.min(1.2, y / ht));
      ps.set((q ? (i - 1) * BR : o) + sx * w, y, (q ? o : (i - 1) * BR) + sz * w);
      eu.set(sz * 1.1, 0, -sx * 1.1);
      q1.setFromEuler(eu);
      eu.set(quer ? Math.sin(mt * 2.1) * 0.05 : 0, r + (q ? Math.PI / 2 : 0), 0);
      q1.multiply(q2.setFromEuler(eu));
      return M.compose(ps, q1, EINS);
    }
    // Einsturz: jeder Stein fliegt für sich, nur fürs Auge
    function brich(p) {
      const [dx, dz] = s.fd,
        yj = (s.fj + 1) * H;
      trum = blk.map((b, n) => {
        pose(n, p, p[0], p[1]);
        const y = ps.y,
          h = Math.max(0, y - yj),
          bleibt = b.l >= 0 && b.l <= s.fj,
          R = () => Math.random() - 0.5;
        return { p: ps.clone(), q: q1.clone(), v: bleibt ? V(R() * 6, 0, R() * 6) : V(dx * (10 + h * 1.4) + R() * 85, R() * 60, dz * (10 + h * 1.4) + R() * 85), w: bleibt ? V(0, 0, 0) : V(dz * 1.6 + R() * 5, R() * 4, -dx * 1.6 + R() * 5), r: bleibt && Math.random() < 0.8, t: 0 };
      });
    }
    function brocken(dt) {
      const d = Math.min(dt, 0.033);
      trum.forEach((k, n) => {
        if (!k.r) {
          k.v.y -= 620 * d;
          k.p.addScaledVector(k.v, d);
          const w = k.w.length();
          if (w > 0.01) k.q.premultiply(q2.setFromAxisAngle(ps.copy(k.w).divideScalar(w), w * d));
          if (Math.abs(k.p.x) < 68 && Math.abs(k.p.z) < 136 && k.p.y > -12) {
            let h = H / 2;
            for (const o of trum) if (o.r && o != k && Math.hypot(o.p.x - k.p.x, o.p.z - k.p.z) < 15 && o.p.y < k.p.y + 3) h = Math.max(h, Math.min(o.p.y + H * 0.95, 60));
            if (k.p.y < h) {
              k.p.y = h;
              if (k.v.y < -60) {
                snd.wood(Math.min(1, -k.v.y / 260));
                k.v.y *= -0.22;
                k.v.x *= 0.62;
                k.v.z *= 0.62;
                k.w.multiplyScalar(0.5);
              } else {
                k.r = true;
                eu.setFromQuaternion(k.q, "YXZ");
                k.f = new T.Quaternion().setFromEuler(new T.Euler(0, eu.y, 0));
              }
            }
          } else if (k.p.y < -118) {
            k.p.y = -118;
            k.r = true;
            snd.wood(0.4);
          }
        } else if (k.f) k.q.slerp(k.f, 1 - Math.exp(-dt * 14));
        steine.setMatrixAt(n, M.compose(k.p, k.q, EINS));
      });
    }
    return {
      start() {
        s.seed = 1 + Math.floor(Math.random() * 999);
        s.c = Math.floor(Math.random() * pl.length);
        s.k = pl.map(() => [1, 1, 1]);
        sw = [0, 0, 0, 0];
        blk = Array.from({ length: N }, (_, n) => ({ l: Math.floor(n / 3), i: n % 3, o: (Math.random() - 0.5) * 1.2 }));
        neuerZug();
      },
      step,
      input(id, m) {
        const i = pl.findIndex((p) => p.id == id);
        if (i < 0) return;
        if (m.sab != null) return Number.isFinite(m.w) && gemein(i, m.sab, m.w);
        if (i != s.c || zeit <= 0) return;
        if (m.y != null) yaw = +m.y || 0;
        else if (m.zug != s.zug) return;
        else if (m.leg != null) s.ph == "legen" && ablegen(+m.leg || 0);
        else if (s.ph == "zug" && Number.isInteger(m.b) && Number.isFinite(m.o)) {
          if (s.b != m.b) {
            if (!frei(m.b) || (s.b >= 0 && Math.abs(blk[s.b].o) > 2)) return;
            if (s.b >= 0) blk[s.b].o = 0;
            s.b = m.b;
          }
          tgt = clamp(m.o, -42, 42);
        }
      },
      state: () => ({ ...s, z: s.ph == "ruhe" ? 0 : s.z, ht: 0, cd: s.cd > 0 ? 1 : 0, sab: s.sab && { a: s.sab.a, i: s.sab.i, w: +s.sab.w.toFixed(2), t: 0 }, bl: blk.map((b, n) => [b.l < 0 ? -1 : b.l * 3 + b.i, n == s.b ? 0 : +b.o.toFixed(1)]).flat() }),
      nums: () => [sw[0] * 50, sw[1] * 50, yaw, hov, s.b >= 0 ? blk[s.b].o : 0, sw[2] * 50, sw[3] * 50, s.sab ? s.sab.t : 0, s.ht],
      load(q, p) {
        const { bl, ...r } = q;
        s = r;
        blk = [];
        for (let i = 0; i < bl.length; i += 2) blk.push(bl[i] < 0 ? { l: -1, i: 0, o: 0 } : { l: Math.floor(bl[i] / 3), i: bl[i] % 3, o: bl[i + 1] });
        sw = [p[0] / 50, p[1] / 50, p[5] / 50, p[6] / 50];
        yaw = p[2];
        hov = p[3];
        if (s.b >= 0) blk[s.b].o = tgt = p[4];
        if (s.sab) s.sab.t = p[7];
        s.ht = p[8];
        zeit = s.z || ZEIT;
        s.cd = s.cd ? 2 : 0;
        bot = null;
      },
      event(q) {
        if (q.sab != null) {
          const n = pl[q.i].name;
          if (q.sab == 0) {
            a.tell(n + " pustet!", "");
            noise(1.7, 700, 0.6, 0.32, "bandpass", 380);
          } else if (q.sab == 1) {
            a.tell(n + " rüttelt am Tisch!", "");
            buzz([40, 30, 40, 30, 60]);
            [0, 130, 290, 420, 600, 760, 950].forEach((d) => setTimeout(() => snd.wood(0.7), d));
            wackel = 1.5;
          } else {
            a.tell(n + " schickt eine Taube!", "");
            [0, 0.16, 0.32, 0.48, 0.64].forEach((d) => setTimeout(() => noise(0.08, 900, 0.8, 0.12, "bandpass", 500), d * 1000));
          }
        } else if (q.lande) {
          ring([480, 520], 0.16, 0.1, 0, 0.8);
          ring([430, 470], 0.22, 0.1, 0.2, 0.8);
        } else if (q.raus) {
          snd.wood(0.35);
          if (dran()) buzz(20);
        } else if (q.leg != null) {
          snd.wood(0.4 + q.leg / 24);
          if (ichI == s.c) buzz(15);
        } else if (q.fall) {
          noise(0.9, 300, 0.7, 0.5, "lowpass", 120);
          buzz([60, 40, 120]);
          a.moods("sad", "cheer");
          wackel = 0.7;
        }
      },
      draw(dt, p) {
        mt += dt;
        const ich = dran();
        let sx = p[0] / 50,
          sz = p[1] / 50;
        if (seen != s.zug) {
          seen = s.zug;
          frei_ = false;
          if (drag && drag.n >= 0) drag = null;
          if (ich) {
            my = ((my % 6.283) + 6.283) % 6.283;
            a.tell("Du bist dran", s.zug < 4 ? "Zieh einen Stein langsam heraus." : "");
            buzz([20, 40, 20]);
          }
        }
        // Eigener Stein folgt dem Finger sofort, der Rechner rechnet dasselbe nach
        if (drag && drag.n >= 0) lo = folge(lo, lt, drag.n, dt)[0];
        if (!ich && !frei_) my += (p[2] - my) * (1 - Math.exp(-dt * 4));
        if (s.ph == "faellt") {
          if (!trum) brich(p);
          brocken(dt);
        } else {
          trum = null;
          for (let n = 0; n < blk.length; n++) steine.setMatrixAt(n, pose(n, p, sx, sz));
        }
        for (let n = 0; n < blk.length; n++) {
          col.copy(TON[n % 7 % 4]);
          if (n == s.b || blk[n].l < 0 || (drag && drag.n == n)) col.multiplyScalar(1.55);
          steine.setColorAt(n, col);
        }
        steine.instanceMatrix.needsUpdate = true;
        if (steine.instanceColor) steine.instanceColor.needsUpdate = true;
        // Reiben des Steins
        if (s.ph == "zug" && s.b >= 0) {
          const v = Math.abs(p[4] - (pose.o || 0)) / Math.max(dt, 0.001);
          if (v < 200) snd.slide(v * 5);
          pose.o = p[4];
        }
        if (s.eng && s.ph != "faellt" && Math.random() < dt * 2.2) ring([95 + Math.random() * 40, 210], 0.14, 0.12, 0, 1.4);
        const hy = (top() + 1) * H,
          st = s.sab ? p[7] : 0;
        // Taube
        taube.visible = !!s.sab && s.sab.a == 2 && s.ph != "faellt";
        if (taube.visible) {
          const w = s.sab.w,
            c = Math.cos(w),
            z = Math.sin(w),
            k = st < 1.3 ? 1 - st / 1.3 : st > 7.5 ? (st - 7.5) / 1.1 : 0,
            e2 = k * k;
          taube.position.set(c * 10 + sx * hy + c * 150 * e2, hy + 70 * e2 + (k ? 0 : Math.abs(Math.sin(mt * 2)) * 0.4), z * 10 + sz * hy + z * 150 * e2);
          taube.rotation.y = Math.atan2(-c, -z) + (st > 7.5 ? Math.PI : 0);
          flug.forEach((g, i) => {
            const y = i ? 1 : -1;
            g.rotation.z = k ? y * Math.sin(mt * 32) * 0.95 : y * -1.35;
            g.scale.setScalar(k ? 1 : 0.72);
          });
          kopf.rotation.y = k ? 0 : Math.round(Math.sin(mt * 1.7)) * 0.7;
          kopf.position.z = 5.6 + (k ? 0 : Math.max(0, Math.sin(mt * 6)) * 0.9);
        }
        wind.forEach((o, i) => {
          const an = !!s.sab && s.sab.a == 0 && st < 1.9;
          o.visible = an;
          if (!an) return;
          const u = (st * 1.5 + o.k * 1.7) % 1,
            w = s.sab.w,
            d = -80 + u * 170,
            sd = ((i % 3) - 1) * 15 + Math.sin(i * 5) * 5;
          o.position.set(Math.cos(w) * d - Math.sin(w) * sd, 22 + ((i * 37) % 9) * (hy / 11), Math.sin(w) * d + Math.cos(w) * sd);
          o.rotation.y = -w;
          o.material.opacity = 0.7 * Math.sin(u * Math.PI);
        });
        // Anzeige
        const c = s.k[ichI] || [0, 0, 0],
          darf = !ich && (s.ph == "zug" || s.ph == "legen") && ichI >= 0;
        leiste.hidden = ich || s.ph == "faellt" || ichI < 0;
        bt.forEach((b, k) => {
          b.disabled = !darf || !c[k] || !!s.sab || s.cd > 0;
          b.classList.toggle("weg", !c[k]);
        });
        a.hud(pl.map((q, i) => ({ name: q.name, val: s.n[i], col: a.COL[i], on: i == s.c, off: !q.bot && !a.here(q.id) })));
        const rest = s.ph != "ruhe" && s.z <= 10 && s.z > 0 ? ` (noch ${s.z} s)` : "";
        a.tip(
          s.ph == "faellt"
            ? ""
            : s.ph == "ruhe"
              ? "Hält er?"
              : ich
                ? s.ph == "legen"
                  ? "Tippen zum Ablegen" + rest
                  : drag && drag.n >= 0
                    ? (fest(drag.n) > 0.62 ? "Der sitzt fest. Ganz langsam!" : fest(drag.n) > 0.38 ? "Geht so. Langsam ziehen." : "Der ist locker.") + rest
                    : "Stein anfassen und ziehen, daneben wischen dreht" + rest
                : pl[s.c].name + (s.ph == "legen" ? " legt ab" : " zieht") + rest,
        );
        // Kamera
        const tall = clamp(innerHeight / innerWidth, 0.6, 2.2),
          lg = s.ph == "legen" ? 1 : 0,
          r = (tall > 1.2 ? 178 : 150) + (hy - 79) * 0.9,
          W = wackel > 0 && !calm ? Math.sin(mt * 47) * 1.6 * Math.min(1, wackel) : 0;
        wackel -= dt;
        root.position.x = W * 0.35;
        if (s.ph == "faellt") return a.cam({ P: V(Math.sin(my) * 190, 125, Math.cos(my) * 190), L: V(s.fd[0] * 22, 12, s.fd[1] * 22), zoom: 52, rate: 2, o: 0 });
        a.cam({
          P: V(Math.sin(my) * r * (1 - 0.28 * lg) + W, hy * (0.72 + 0.5 * lg) + 26, Math.cos(my) * r * (1 - 0.28 * lg)),
          L: V(0, hy * (0.47 + 0.4 * lg), 0),
          zoom: tall > 1.2 ? 46 : 50,
          rate: drag && drag.n < 0 ? 14 : 4.5,
          o: 0.02,
        });
      },
    };
  },
});
