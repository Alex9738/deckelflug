/* Kneipen-Curling: volle Biergläser über den Tresen schieben. Zu fest verschüttet, Wischen macht die Bahn frei.
   Bahn längs z: Abstoß bei +Z0, Ziel bei ZZ. Einheiten cm wie auf dem Tisch. */
DFGames.add({
  id: "curling",
  name: "Kneipen-Curling",
  min: 1,
  max: 8,
  teams: true,
  leute: true,
  kurz: "Volle Biergläser über den Tresen ins Ziel schieben. Wer zu fest schiebt, verschüttet. Das Team wischt die Bahn frei.",
  regeln: [
    "Zwei Teams schieben abwechselnd, jedes vier Gläser pro Runde. Gespielt werden drei Runden.",
    "Glas anfassen, zurückziehen, loslassen. Weiter ziehen heißt fester schieben. Daneben wischen dreht die Richtung.",
    "Zu viel Kraft oder ein harter Zusammenstoß, und das Bier schwappt über. Ist mehr als ein Drittel weg, zählt das Glas einen Punkt weniger.",
    "Klebrige Stellen bremsen. Rutscht ein Glas deines Teams, reibt alle mit dem Finger hin und her: Das wischt die Bahn vor dem Glas frei, es rutscht weiter.",
    "Am Rundenende zählt jedes Glas im Ziel: außen 1, dann 2, in der Mitte 3 Punkte. Gegner anstoßen ist erlaubt.",
    "Zu weit geschoben? Dann trinkt der Gast es aus, und es zählt nichts. Neben dem Tresen landet es auf dem Boden. Wer hinten liegt, hat in der nächsten Runde das letzte Glas.",
  ],
  icon: '<path d="M4 40h40" stroke="#ffb52e" stroke-width="3" stroke-linecap="round"/><path d="M14 13h17l-1.6 23a2 2 0 0 1-2 2h-9.8a2 2 0 0 1-2-2z" fill="#e9a52b"/><path d="M30.5 18h5.5a3 3 0 0 1 3 3v7a4 4 0 0 1-4 4h-5" stroke="#fbf3e4" stroke-width="3"/><path d="M12 14a5 5 0 0 1 4-7 6 6 0 0 1 11-1 5 5 0 0 1 6 8 3 3 0 0 1-4 2 4 4 0 0 1-6 1 4 4 0 0 1-6 0 3.5 3.5 0 0 1-5-3z" fill="#fbf3e4"/>',
  create(a) {
    const { T, bar, W, V, clamp, lerp, ease, root, ui, snd, noise, ring, buzz, calm, any } = a,
      R = 5.2, // Radius Glas
      Z0 = 112, // Abstoß
      ZZ = -64, // Zielmitte
      RINGE = [30, 20, 10],
      HX = 62,
      HZ = 131,
      GAST = -104, // dahinter greift der Gast zu
      FR = 62, // Bremsung auf sauberer Bahn (cm/s²)
      KLEB = 120, // zusätzliche Bremsung bei voller Klebrigkeit
      VMAX = 262,
      NX = 5, // Schmutzraster quer und längs
      NZ = 26,
      ZA = 86, // Schmutz liegt zwischen ZA und ZE
      ZE = -52,
      GLAS = 4,
      RUNDEN = 3;
    // -------- Stand
    let s = { ph: "ziel", i: 0, first: 0, round: 1, pts: [0, 0], last: null, dirt: [], over: 0, sw: 0 },
      gl = [], // Gläser {k, x, z, vx, vz, f Füllung, st: 0 wartet, 1 liegt, 2 fällt, y}
      wisch = {}, // Wischkraft je Spieler 0..1
      wait = 0,
      bot = null,
      aimR = null; // Zielrichtung des Spielers, der dran ist (für die anderen)
    const team = () => (s.i + s.first) % 2,
      num = () => s.i >> 1,
      // Spieler des Teams wechseln sich ab
      leute = (k) => a.players.map((p, i) => ({ ...p, i })).filter((p) => p.k == k),
      dran = () => {
        const l = leute(team());
        return l.length ? l[num() % l.length] : null;
      },
      ich = () => dran()?.id == a.me && s.ph == "ziel",
      name = (k) => (leute(k).length > 2 ? ["Team Blau", "Team Rot"][k] : leute(k).map((p) => p.name).join(" + ") || "Computer");
    const neu = () => {
      s.dirt = [];
      // Klebrige Streifen quer über die Bahn, in der Mitte dichter
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) s.dirt.push(+(Math.random() < 0.62 ? 0.35 + Math.random() * 0.65 : 0).toFixed(2));
      gl = [];
      for (let i = 0; i < GLAS * 2; i++) gl.push({ k: (i + s.first) % 2, x: 0, z: Z0, y: 0, vx: 0, vz: 0, f: 1, st: 0 });
      s.i = 0;
    };
    const zug = () => {
      s.ph = "ziel";
      const g = gl[s.i];
      g.st = 1;
      g.x = 0;
      g.z = Z0;
      bot = null;
      wait = 0;
      aimR = null;
      wisch = {};
      a.sync();
    };
    const feld = (x, z) => {
        const i = Math.floor(((x + 27) / 54) * NX),
          j = Math.floor(((ZA - z) / (ZA - ZE)) * NZ);
        return i < 0 || i >= NX || j < 0 || j >= NZ ? -1 : j * NX + i;
      },
      punkte = (g) => {
        if (g.st != 1) return 0;
        const d = Math.hypot(g.x, g.z - ZZ),
          p = d < RINGE[2] ? 3 : d < RINGE[1] ? 2 : d < RINGE[0] ? 1 : 0;
        return Math.max(0, p - (g.f < 0.66 ? 1 : 0));
      };
    function schieb(w, p) {
      const g = gl[s.i],
        v = Math.sqrt(p) * VMAX;
      g.vx = Math.sin(w) * v;
      g.vz = -Math.cos(w) * v;
      s.ph = "rutscht";
      wait = 0;
      const zu = Math.max(0, p - 0.62);
      a.event({ schub: p, k: g.k });
      if (zu) schwapp(g, zu * 1.7);
      a.sync();
    }
    function schwapp(g, n) {
      if (g.f <= 0.05 || n < 0.02) return;
      g.f = Math.max(0.05, g.f - n);
      a.event({ platsch: [Math.round(g.x), Math.round(g.z), +n.toFixed(2)] });
    }
    // Bremsarbeit auf den nächsten L cm in Richtung w
    function arbeit(x, z, w, L) {
      let e = 0;
      for (let q = 0; q < L; q += 2) {
        const f = feld(x + Math.sin(w) * q, z - Math.cos(w) * q);
        e += 2 * (FR + KLEB * (f < 0 ? 0 : s.dirt[f]));
      }
      return e;
    }
    // Welche Richtung und Kraft braucht der Computer? Er überschlägt die Bremsung auf dem Weg.
    function denk() {
      // Überschlag: So viel Schwung braucht es bis dorthin
      const k = team(),
        foe = gl.filter((g) => g.k != k && punkte(g) > 1),
        weg = foe.length && Math.random() < 0.45,
        X = weg ? foe[0].x : (Math.random() - 0.5) * 14,
        Z = weg ? foe[0].z : ZZ + (Math.random() - 0.5) * 12,
        w = Math.atan2(X, Z0 - Z);
      const e = arbeit(0, Z0, w, Math.hypot(X, Z0 - Z)) * 0.97;
      const p = ((2 * e) / VMAX / VMAX) * (weg ? 1.2 : 1) * (1 + (Math.random() - 0.5) * 0.2);
      return { w: w + (Math.random() - 0.5) * 0.05, p: clamp(p, 0.1, 0.97), t: 1.3 + Math.random() };
    }
    function step(dt) {
      if (s.ph == "ziel") {
        const d = dran();
        if (!d || !a.here(d.id)) {
          bot = bot || denk();
          bot.n = (bot.n || 0) + dt;
          aimR = { w: bot.w * Math.min(1, bot.n), p: bot.p * clamp((bot.n - 0.8) / (bot.t - 0.6), 0, 1) };
          if (bot.n > bot.t + 0.4) schieb(bot.w, bot.p);
        } else bot = null;
        return;
      }
      if (s.ph == "zaehlt") {
        if ((wait += dt) > 4.5) weiter();
        return;
      }
      let mv = false;
      const me = gl[s.i];
      // Wischen: die Kräfte des Teams zusammen, höchstens zwei zählen voll
      let q = 0;
      for (const id in wisch) {
        q += wisch[id];
        wisch[id] *= Math.exp(-dt * 3.2);
      }
      const l = leute(me.k);
      if (!l.some((p) => a.here(p.id)) && Math.hypot(me.vx, me.vz) > 5) {
        // Computer wischt nur, wenn das Glas sonst zu kurz bleibt
        const v2 = me.vx ** 2 + me.vz ** 2;
q = me.z > ZZ && v2 / 2 < arbeit(me.x, me.z, Math.atan2(me.vx, -me.vz), me.z - ZZ) ? 0.6 : 0;
      }
      q = Math.min(1.35, q);
      s.sw = +q.toFixed(2);
      if (me.st == 1 && q > 0.05)
        for (let d = 2; d < 34; d += 5)
          for (const x of [-7, 0, 7]) {
            const v = Math.hypot(me.vx, me.vz) || 1,
              f = feld(me.x + (me.vx / v) * d + x, me.z + (me.vz / v) * d);
            if (f >= 0 && s.dirt[f] > 0) s.dirt[f] = Math.max(0, +(s.dirt[f] - q * dt * 3.4).toFixed(3));
          }
      for (const g of gl) {
        if (g.st == 2) {
          g.vy -= 1635 * dt;
          g.y += g.vy * dt;
          g.x += g.vx * dt;
          g.z += g.vz * dt;
          if (g.y < -118) {
            g.st = 3;
            a.event({ bruch: [Math.round(g.x), Math.round(g.z)] });
          } else mv = true;
          continue;
        }
        if (g.st != 1) continue;
        const v = Math.hypot(g.vx, g.vz);
        if (v < 1.2) {
          g.vx = g.vz = 0;
          continue;
        }
        mv = true;
        const f = feld(g.x, g.z),
          n = Math.max(0, v - (FR * (g == me ? 1 - 0.12 * Math.min(1, q) : 1) + KLEB * (f < 0 ? 0 : s.dirt[f])) * dt) / v;
        g.vx *= n;
        g.vz *= n;
        g.x += g.vx * dt;
        g.z += g.vz * dt;
        if (g.z < GAST) {
          g.st = 3;
          a.event({ gast: g.k });
        } else if (Math.abs(g.x) > HX) {
          g.st = 2;
          g.vy = 0;
        }
      }
      for (let i = 0; i < gl.length; i++)
        for (let j = i + 1; j < gl.length; j++) {
          const p = gl[i],
            o = gl[j];
          if (p.st != 1 || o.st != 1) continue;
          const dx = o.x - p.x,
            dz = o.z - p.z,
            d = Math.hypot(dx, dz) || 0.01;
          if (d >= 2 * R) continue;
          const nx = dx / d,
            nz = dz / d,
            e = (2 * R - d) / 2 + 0.01,
            h = (p.vx - o.vx) * nx + (p.vz - o.vz) * nz;
          p.x -= nx * e;
          p.z -= nz * e;
          o.x += nx * e;
          o.z += nz * e;
          if (h <= 0) continue;
          const m = h * 0.9;
          p.vx -= m * nx;
          p.vz -= m * nz;
          o.vx += m * nx;
          o.vz += m * nz;
          mv = true;
          a.event({ kling: +Math.min(1, h / 150).toFixed(2) });
          if (h > 55) schwapp(p, (h - 55) / 240), schwapp(o, (h - 55) / 240);
        }
      if (mv) wait = 0;
      else if ((wait += dt) > 0.7) fertig();
    }
    function fertig() {
      s.sw = 0;
      const g = gl[s.i],
        p = punkte(g);
      if (g.st == 3 && g.y > -9) a.say(any(["Der Gast sagt danke!", "Prost, der Nächste bitte.", "Weg ist das Bier."]), "Zu weit, das Glas ist leer getrunken.");
      else if (g.st == 3) a.say(any(["Scherben bringen Glück.", "Das zahlt der Gast.", "Und tschüss!"]), "Runter vom Tresen, zählt nichts.");
      else if (g.z > 40) {
        g.st = 4; // zu kurz: wird abgeräumt
        a.say(any(["War das alles?", "Da fehlt Schwung."]), "Zu kurz, das Glas wird abgeräumt.");
      } else if (p == 3) a.say(any(["Punktlandung!", "Genau vor den Gast!", "Zum Wohl!"]), "3 Punkte, solange es keiner wegschubst.");
      else if (g.f < 0.66 && p >= 0 && Math.hypot(g.x, g.z - ZZ) < RINGE[0]) a.say("Halb verschüttet!", "Zählt einen Punkt weniger.");
      if (++s.i < gl.length) return zug();
      s.i--;
      const n = [0, 0];
      gl.forEach((g) => (n[g.k] += punkte(g)));
      s.last = n;
      s.pts = s.pts.map((v, k) => v + n[k]);
      s.ph = "zaehlt";
      wait = 0;
      a.event({ runde: n });
      a.sync();
    }
    function weiter() {
      if (s.round >= RUNDEN) {
        const [x, y] = s.pts,
          w = x == y ? -1 : x > y ? 0 : 1;
        a.event({ sieg: w });
        return a.finish({
          title: w < 0 ? "Unentschieden!" : name(w) + (leute(w).length == 2 ? " gewinnen!" : " gewinnt!"),
          text: any(["Der Wirt wischt den Rest auf.", "Der Tresen klebt, die Stimmung stimmt.", "Letzte Bestellung, bitte."]),
          rows: [0, 1].sort((p, q) => s.pts[q] - s.pts[p]).map((k) => ({ name: name(k), val: s.pts[k], col: a.COL[k] })),
        });
      }
      s.round++;
      // Wer hinten liegt, hat das letzte Glas
      s.first = s.pts[0] == s.pts[1] ? 1 - s.first : s.pts[0] > s.pts[1] ? 0 : 1;
      neu();
      zug();
    }

    // -------- Szene
    const lin = bar.lin;
    const top = bar.tex(512, 1024, (g, w, h) => {
      bar.planks(g, w, h, 5, "#5a3018", 91);
      const S = w / 132,
        M = (x, z) => [(x + 66) * S, ((z + 134) / 268) * h],
        Y = h / 268;
      g.save();
      const [cx, cz] = M(0, ZZ);
      ["#e9c46a", "#e0852f", "#b3301f"].forEach((c, i) => {
        g.fillStyle = c;
        g.globalAlpha = 0.88;
        g.beginPath();
        g.ellipse(cx, cz, RINGE[i] * S, RINGE[i] * Y, 0, 0, 7);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = "#2a1208";
        g.lineWidth = 2;
        g.stroke();
      });
      g.fillStyle = "#fbf3e4";
      g.textAlign = "center";
      g.textBaseline = "middle";
      [[25, 1], [15, 2], [0, 3]].forEach(([r, n]) => {
        g.save();
        g.translate(cx, cz + r * Y);
        g.scale(1, Y / S);
        g.font = `900 ${n == 3 ? 44 : 26}px "Lilita One",Impact,sans-serif`;
        g.fillText(n, 0, 2);
        g.restore();
      });
      g.strokeStyle = "#f7e2b4";
      g.lineWidth = 3;
      for (const z of [ZA + 6, 40]) {
        g.setLineDash(z == 40 ? [9, 9] : []);
        g.beginPath();
        g.moveTo(...M(-60, z));
        g.lineTo(...M(60, z));
        g.stroke();
      }
      g.restore();
    });
    const platte = new T.Mesh(new T.PlaneGeometry(132, 268), bar.mat("#fff", { map: top, roughness: 0.22, envMapIntensity: 0.85 }));
    platte.rotation.x = -Math.PI / 2;
    platte.position.y = -0.02;
    platte.receiveShadow = true;
    root.add(platte);
    // Messingleiste am Rand
    const messing = bar.mat("#d9a441", { metalness: 1, roughness: 0.28, envMapIntensity: 0.9 });
    for (const [x, z, w, l] of [[-65.6, 0, 1.2, 268], [65.6, 0, 1.2, 268], [0, 133.4, 132, 1.2], [0, -133.4, 132, 1.2]]) {
      const o = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, Math.max(w, l), 16), messing);
      if (l > w) o.rotation.x = Math.PI / 2;
      else o.rotation.z = Math.PI / 2;
      o.position.set(x, -0.3, z);
      o.castShadow = true;
      root.add(o);
    }
    // Klebrige Stellen: Raster als Textur mit weichen, unregelmäßigen Rändern. Multipliziert: 1 = sauber, dunkler = klebrig
    const UX = 40,
      UZ = 160,
      dd = new Uint8Array(UX * UZ * 4),
      rau = Float32Array.from({ length: UX * UZ }, (_, i) => {
        const x = (i % UX) * 0.55,
          y = Math.floor(i / UX) * 0.5;
        return 0.5 + 0.2 * Math.sin(x * 1.3 + 2 * Math.sin(y * 0.7)) + 0.2 * Math.sin(y * 1.1 + 2.4 * Math.sin(x * 0.6)) + 0.1 * Math.sin(x * 3.1 + y * 2.3);
      }),
      dt_ = new T.DataTexture(dd, UX, UZ, T.RGBAFormat);
    dt_.magFilter = dt_.minFilter = T.LinearFilter;
    let dkey = "";
    function schmutz() {
      const k = s.dirt.map((v) => Math.round(v * 9)).join("");
      if (k == dkey) return;
      dkey = k;
      const at = (i, j) => (i < 0 || i >= NX || j < 0 || j >= NZ ? 0 : s.dirt[j * NX + i] || 0);
      for (let v = 0, n = 0; v < UZ; v++)
        for (let u = 0; u < UX; u++, n++) {
          const x = ((u + 0.5) / UX) * NX - 0.5,
            y = ((v + 0.5) / UZ) * NZ - 0.5, // v = 0 liegt am Abstoß
            i = Math.floor(x),
            j = Math.floor(y),
            fx = x - i,
            fy = y - j,
            d = lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy),
            rand = Math.min(1, v / 14, (UZ - 1 - v) / 14, u / 4, (UX - 1 - u) / 4),
            q = rand * clamp((d - rau[n] * 0.45) * 4.5, 0, 1) * (0.62 + 0.38 * d),
            r = q * (1 - 0.25 * clamp((d - rau[n] * 0.45) * 2, 0, 1)); // dunkler Rand wie bei eingetrocknetem Bier
          dd[n * 4] = 255 * (1 - r * 0.62);
          dd[n * 4 + 1] = 255 * (1 - r * 0.76);
          dd[n * 4 + 2] = 255 * (1 - r * 0.88);
          dd[n * 4 + 3] = 255;
        }
      dt_.needsUpdate = true;
    }
    const dg = new T.PlaneGeometry(54, ZA - ZE);
    dg.rotateX(-Math.PI / 2);
    const dm = new T.Mesh(dg, new T.MeshBasicMaterial({ map: dt_, transparent: true, blending: T.MultiplyBlending, depthWrite: false, toneMapped: false }));
    dm.position.set(0, 0.03, (ZA + ZE) / 2);
    dm.renderOrder = -2;
    root.add(dm);
    // Gläser: ein farbiger Ring zeigt das Team
    const seidel = DFDinge.seidel(a, { r: R * 0.97 }),
      glas = () => {
        const o = seidel(a.COL[0]);
        root.add(o);
        bar.blobs.push([o, 9, 0.75]);
        return o;
      };
    // Meine Hand am Glas
    const hand = a.ich >= 0 ? DFLeute.gast(a, a.ich, { farbe: a.COL[a.players[a.ich].k], w: 0, r: 138 }) : null,
      hin = V(0, 0, -1);
    let losT = -1;
    if (hand) root.add(hand.m.g);
    const vis = Array.from({ length: GLAS * 2 }, glas);
    // Pfützen vom Verschütten
    const pf = [],
      pfM = bar.mat("#c97a12", { transparent: true, opacity: 0.55, roughness: 0.04, envMapIntensity: 1.5, depthWrite: false }),
      pfG = new T.CircleGeometry(1, 20);
    pfG.rotateX(-Math.PI / 2);
    // Wischspur und Zielpfeil
    const pfeil = new T.Group(),
      pm = new T.MeshBasicMaterial({ color: lin("#ffe9b8"), transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const o = new T.Mesh(new T.CircleGeometry(0.95 - i * 0.05, 14), pm);
      o.rotation.x = -Math.PI / 2;
      o.position.set(0, 0.1, -11 - i * 6.5);
      pfeil.add(o);
    }
    root.add(pfeil);
    const tuch = new T.Mesh(new T.BoxGeometry(15, 0.9, 7), bar.mat("#d8e4ea", { roughness: 1 }));
    tuch.castShadow = true;
    root.add(tuch);

    // -------- Bedienung
    let drag = null,
      A = 0,
      rub = null,
      gesendet = 0,
      wahl = 0;
    const kraft = document.createElement("div");
    kraft.className = "kraft";
    kraft.innerHTML = "<i></i><u></u>";
    ui.append(kraft);
    const st = document.createElement("style");
    st.textContent = `.kraft{position:absolute;right:calc(16px + var(--sr));top:34%;width:20px;height:210px;border-radius:12px;background:var(--glass);border:2px solid var(--line);overflow:hidden}
      .kraft i{position:absolute;inset:auto 0 0;height:0;background:linear-gradient(0deg,#2f9e5b,#e9a52b)} .kraft u{position:absolute;left:0;right:0;bottom:62%;top:0;background:repeating-linear-gradient(-45deg,#c92f4599 0 5px,#c92f4533 5px 10px);border-bottom:2px solid #ff8a7a}
      .kraft.zu i{background:#e5484d}`;
    ui.append(st);
    const ort = () => a.proj(V(0, 5, Z0));
    a.on("pointerdown", (e) => {
      if (drag || rub) return;
      if (ich()) {
        const q = ort();
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, w: A, pull: Math.hypot(e.clientX - q.x, e.clientY - q.y) < 95, L: clamp(innerHeight - e.clientY - 14, 90, 190) };
      } else if (s.ph == "rutscht") rub = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 };
    });
    a.on("pointermove", (e) => {
      if (rub && e.pointerId == rub.id) {
        rub.d += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
        rub.x = e.clientX;
        rub.y = e.clientY;
        return;
      }
      if (!drag || e.pointerId != drag.id) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.pull) {
        A = clamp(A + dx * 0.0016, -0.32, 0.32);
        drag.x = e.clientX;
      } else {
        drag.p = dy < 8 ? 0 : clamp(dy / drag.L, 0, 1);
        drag.w = clamp(A - dx * 0.0016, -0.32, 0.32);
      }
      if (performance.now() - gesendet > 110) {
        gesendet = performance.now();
        a.send({ w: +(drag.pull ? drag.w : A).toFixed(3), p: +drag.p.toFixed(2) }, true);
      }
    });
    const los = (e) => {
      if (rub && e.pointerId == rub.id) return (rub = null);
      if (!drag || e.pointerId != drag.id) return;
      const d = drag;
      drag = null;
      if (e.type == "pointerup" && d.pull && d.p > 0.07 && ich()) {
        a.send({ w: +d.w.toFixed(4), p: +d.p.toFixed(3), los: s.i, r: s.round });
        A = 0;
      }
    };
    a.on("pointerup", los);
    a.on("pointercancel", los);

    let mt = 0,
      look = 0,
      wt = 0,
      seen = "";
    return {
      start() {
        neu();
        zug();
      },
      step,
      input(id, m) {
        if (m.q != null) {
          const p = a.players.find((q) => q.id == id);
          if (s.ph == "rutscht" && p.k == gl[s.i].k) wisch[id] = clamp(m.q, 0, 1);
          return;
        }
        if (dran()?.id != id || s.ph != "ziel" || !Number.isFinite(m.w) || !Number.isFinite(m.p)) return;
        const w = clamp(m.w, -0.35, 0.35),
          p = clamp(m.p, 0, 1);
        if (m.los == null) aimR = { w, p };
        else if (m.los == s.i && m.r == s.round) schieb(w, p);
      },
      state: () => ({ ...s, dirt: s.dirt.map((v) => Math.round(v * 9)).join(""), gl: gl.map((g) => [g.k, g.st, +g.f.toFixed(2)]), a: aimR && [+aimR.w.toFixed(3), +aimR.p.toFixed(2)] }),
      nums: () => gl.flatMap((g) => [g.x, g.y, g.z, g.vx, g.vz]),
      load(q, p) {
        const { gl: h, a: r, dirt, ...rest } = q;
        s = { ...rest, dirt: [...dirt].map((c) => c / 9) };
        aimR = r && { w: r[0], p: r[1] };
        gl = h.map(([k, st, f], i) => ({ k, st, f, x: p[i * 5], y: p[i * 5 + 1], z: p[i * 5 + 2], vx: p[i * 5 + 3], vz: p[i * 5 + 4], vy: st == 2 ? -260 : 0 }));
      },
      event(e) {
        if (e.schub) {
          noise(0.12, 500, 0.8, 0.12 + 0.2 * e.schub, "bandpass", 900);
          ring([210], 0.08, 0.2, 0, 0.6);
          if (e.k == a.players[a.ich]?.k) buzz(15);
        } else if (e.platsch) {
          const [x, z, n] = e.platsch;
          noise(0.35, 1500, 0.7, 0.25, "bandpass", 500);
          a.puff(x, 19, z, "bier", 1 + n * 3);
          for (let i = 0; i < 2 + n * 8; i++) {
            const o = new T.Mesh(pfG, pfM),
              r = 1.5 + Math.random() * 6 * Math.sqrt(n);
            o.position.set(x + (Math.random() - 0.5) * 12, 0.05 + pf.length * 0.0008, z - Math.random() * 16);
            o.scale.set(r, 1, r * (0.8 + Math.random()));
            root.add(o);
            pf.push(o);
            if (pf.length > 46) root.remove(pf.shift());
          }
        } else if (e.kling != null) {
          snd.glass(e.kling);
          buzz(20);
        } else if (e.bruch) {
          snd.floor(1);
          ring([2100, 3700, 5200], 0.4, 0.12);
          a.puff(e.bruch[0], -118, e.bruch[1], "splitter", 2);
        } else if (e.gast != null) {
          snd.glass(0.4);
          [0, 0.22, 0.44].forEach((d) => setTimeout(() => noise(0.12, 420, 2, 0.16, "bandpass", 240), 200 + d * 1000));
          a.moods(null, "drink");
        } else if (e.runde) {
          snd.good();
          a.moods(e.runde[0] >= e.runde[1] ? "cheer" : "sad", e.runde[1] >= e.runde[0] ? "cheer" : "sad");
        } else if (e.sieg != null) {
          snd.win();
          a.moods(e.sieg == 1 ? "sad" : "cheer", e.sieg == 0 ? "sad" : "cheer");
        }
      },
      draw(dt, p) {
        const me = a.players[a.ich],
          g0 = gl[s.i] || {},
          my = me && g0.k == me.k,
          k = team(),
          mine = ich();
        if (seen != s.round + "/" + s.i + s.ph) {
          seen = s.round + "/" + s.i + s.ph;
          if (s.ph == "ziel") {
            A = 0;
            drag = rub = null;
            wahl = 0;
            if (mine) buzz([20, 40, 20]);
            if (s.i == 0) a.tell("Runde " + s.round + " von " + RUNDEN, s.round == 1 ? "Je vier Gläser. Näher zur Mitte zählt mehr." : "");
          }
        }
        wahl += dt;
        // Wischen: Strecke des Fingers in Kraft umrechnen und schicken
        if ((wt += dt) > 0.14) {
          if (rub && my && s.ph == "rutscht") {
            const q = clamp(rub.d / wt / 1100, 0, 1);
            rub.d = 0;
            if (q > 0.05) a.send({ q: +q.toFixed(2) }, true);
          }
          wt = 0;
        }
        vis.forEach((o, i) => {
          const g = gl[i];
          o.visible = !!g && g.st > 0 && g.st < 3 && p.length > i * 5;
          if (!o.visible) return;
          const [x, y, z, vx, vz] = p.slice(i * 5, i * 5 + 5),
            v = Math.hypot(vx, vz);
          let zz = z;
          if (g.st == 1 && v > 6) o.rotation.y += v * dt * 0.004 * (i % 2 ? 1 : -1); // dreht sich beim Rutschen langsam mit
          if (i == s.i && s.ph == "ziel") {
            const d = mine ? (drag && drag.pull ? drag : { w: A, p: 0 }) : aimR || { w: 0, p: 0 };
            zz += d.p * 14;
            o.rotation.y = lerp(o.rotation.y, -d.w, 0.3);
          } else if (g.st == 2) o.rotation.x -= dt * 6;
          else o.rotation.x = 0;
          o.position.set(x, y, zz);
          o.fuell = o.fuell == null || o.wer != s.round * 10 + g.k ? g.f : lerp(o.fuell, g.f, 1 - Math.exp(-dt * 9));
          o.wer = s.round * 10 + g.k;
          o.fuellung(o.fuell);
          if (o.k != g.k) o.farbe(a.COL[(o.k = g.k)]);
          // Beschleunigung aus der gezeigten Bewegung, gedreht in das Glas hinein
          const X = o.vor || [x, zz, 0, 0],
            ux = clamp((x - X[0]) / Math.max(dt, 0.004), -300, 300),
            uz = clamp((zz - X[1]) / Math.max(dt, 0.004), -300, 300),
            bx = clamp((ux - X[2]) / Math.max(dt, 0.004), -900, 900),
            bz = clamp((uz - X[3]) / Math.max(dt, 0.004), -900, 900),
            cw = Math.cos(o.rotation.y),
            sw = Math.sin(o.rotation.y);
          o.vor = [x, zz, ux, uz];
          if (!calm) o.bewegt(dt, bx * cw - bz * sw, bx * sw + bz * cw);
        });
        mt += dt;
        schmutz();
        // Meine Hand umfasst das Glas, gibt ihm den Schwung und lässt los
        if (hand) {
          const zielt = mine && s.ph == "ziel",
            z = zielt && drag && drag.pull ? drag.p : 0,
            w = zielt ? (drag && drag.pull ? drag.w : A) : null;
          if (zielt) losT = -1;
          else if (losT >= 0 || (s.ph == "rutscht" && hand.war)) losT = Math.max(0, losT) + dt;
          hand.war = zielt;
          if (w != null) hin.set(Math.sin(w), 0, -Math.cos(w));
          hand.m.fp(true);
          hand.m.g.visible = zielt || (losT >= 0 && losT < 0.75);
          if (hand.m.g.visible) hand.bewege(dt, mt, { tut: "schiebt", seit: 0, zug: z, hin, schnipp: 0, los: losT, hoehe: 6.6, korken: zielt ? V(0, 0, Z0 + z * 14) : V(hin.x * Math.min(losT, 0.1) * 150, 0, Z0 + hin.z * Math.min(losT, 0.1) * 150), blick: null });
        }
        // Pfeil und Kraft
        const d = mine ? (drag && drag.pull ? drag : { w: A, p: 0 }) : aimR;
        pfeil.visible = s.ph == "ziel" && !!d;
        if (d) {
          pfeil.position.set(0, 0, Z0);
          pfeil.rotation.y = -d.w;
        }
        kraft.hidden = !(mine && drag && drag.pull && drag.p > 0);
        if (!kraft.hidden) {
          kraft.firstChild.style.height = drag.p * 100 + "%";
          kraft.classList.toggle("zu", drag.p > 0.62);
        }
        // Lappen vor dem Glas
        const gx = p[s.i * 5] || 0,
          gz = p[s.i * 5 + 2] ?? Z0,
          zeigL = s.ph == "rutscht" && s.sw > 0.08 && g0.st == 1;
        tuch.visible = zeigL;
        if (zeigL) {
          tuch.position.set(gx + Math.sin(mt * 24) * 9, 0.5, gz - 17);
          tuch.rotation.y = Math.sin(mt * 24) * 0.3;
          noiseWisch();
        }
        snd.slide(s.ph == "rutscht" && g0.st == 1 ? Math.hypot(p[s.i * 5 + 3] || 0, p[s.i * 5 + 4] || 0) * 1.2 : 0, true);
        // Anzeige
        const l = leute(k),
          wer = dran();
        a.hud([0, 1].map((q) => ({ name: name(q), val: s.pts[q], col: a.COL[q], on: k == q && s.ph != "zaehlt", off: !!leute(q).length && !leute(q).some((x) => a.here(x.id)) })));
        a.tip(
          s.ph == "zaehlt"
            ? `Runde ${s.round}: ${s.last[0]} zu ${s.last[1]}`
            : s.ph == "rutscht"
              ? my
                ? "Reib hin und her, damit es weiter rutscht!"
                : "Die anderen schieben. Daumen drücken."
              : mine
                ? drag && drag.p > 0.62
                  ? "Vorsicht, das schwappt über!"
                  : "Zieh dein Glas zurück und lass los"
                : (wer ? wer.name : "Der Computer") + " schiebt",
        );
        // Kamera: beim Zielen hinter dem Glas, dann hinterher, beim Zählen über dem Ziel
        const tall = clamp(innerHeight / innerWidth, 0.6, 2.2);
        let P, L, zoom, rate, o = 0;
        if (s.ph == "zaehlt") {
          P = V(0, 74 + 16 * tall, ZZ + 52);
          L = V(0, 0, ZZ - 2);
          zoom = 58;
          rate = 2.5;
        } else if (s.ph == "ziel") {
          const w = d ? d.w : 0;
          P = V(-Math.sin(w) * 58, 52, Z0 + 62);
          L = V(Math.sin(w) * 60, 0, Z0 - 78);
          zoom = tall < 1 ? 60 : 50;
          rate = 4.5;
          o = 0.04;
        } else {
          const z = clamp(gz, ZZ - 6, Z0);
          P = V(gx * 0.4, 56, z + 74);
          L = V(gx * 0.6, 0, z - 34);
          zoom = 50;
          rate = 4;
        }
        a.cam({ P, L, zoom, rate, o });
      },
    };
    function noiseWisch() {
      if (mt - look < 0.13) return;
      look = mt;
      noise(0.09, 2600, 0.6, 0.05, "bandpass", 1700);
    }
  },
});
