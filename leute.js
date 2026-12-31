/* Gäste am runden Tisch: Aussehen und Bewegung. Die Menschen selbst baut person.js.
     DFLeute.gast(a, i, { farbe, w, r, einfach, schatten })   setzt jemanden an den Platz mit Richtung w und Tischradius r
     .drehe(w, r)          an einen anderen Platz setzen
     .geh(dt, t, u)        steht auf und geht vom Tisch weg, u = Sekunden seit dem Aufstehen
     .bewege(dt, t, l)   l = { tut: "zielt" | "schaut" | "jubelt" | "aergert" | "trinkt", seit, blick, korken, hin, zug, schnipp, flasche } */
window.DFLeute = (() => {
  const HAUT = [null, "#e9c3a4", "#fff2e6", "#9a6a4c", "#e2b391", "#6d4733", "#f4d9c6", "#c08a66"],
    HAAR = ["#6e4c2e", "#241a14", "#b98a4e", "#15110f", "#8f4a26", "#1b1512", "#a9a39b", "#4a3322"],
    GROSS = [1, 1.03, 0.95, 1.01, 0.97, 1.04, 0.98, 0.94],
    BART = [null, null, 0, 0.8, 0.5, 0.35, 0.9, 0];
  // Schnippgriff: locker eingehakt, gespannt, Treffer, ausgestreckt
  const C0 = [0.5, 0.95, 0.45],
    C1 = [0.4, 1.5, 0.4],
    CT = [0.34, 0.5, 0.22],
    CE = [0.02, 0.08, 0.04];
  // Wer sieht aus wie wer? Stammgäste wie in bots.js, Mitspieler der Reihe nach unter denen, die noch frei sind
  const wer = (p) => (p && p.bot ? DFBots.von(p).figur : null),
    FREI = [0, "elke", "pit", "moni", 1, "schorsch", "rosi", "kalle", "inge", "gerda"];
  function figur(a, i) {
    const pl = a.players || [],
      weg = pl.map(wer).filter(Boolean).map((w) => w[0]),
      p = pl[i];
    let w = null;
    if (p && p.bot) w = wer(p);
    else if (p) w = FREI.filter((n) => !weg.includes(n))[pl.slice(0, i).filter((q) => !q.bot).length];
    w = [].concat(w == null ? i % 2 : w);
    return typeof w[0] == "string" && !a.da(w[0]) ? [i % 2] : w;
  }
  const vorrat = {}; // einmal gebaute Gäste bleiben für die nächste Runde da
  let runde = 0;
  // Wer in dieser Runde nicht mehr dabei ist, gibt seinen Grafikspeicher frei
  const aufraeumen = () => {
    for (const s in vorrat) {
      if (vorrat[s].runde == runde) continue;
      vorrat[s].m.g.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        for (const n of ["map", "normalMap"]) o.material[n] && o.material[n].dispose();
        o.material.dispose();
        o.skeleton && o.skeleton.dispose();
      });
      delete vorrat[s];
    }
  };
  function gast(a, i, o) {
    if (!i) runde++;
    let cw = Math.cos(o.w),
      sw = Math.sin(o.w);
    const { T, V, clamp, ease, calm } = a,
      [k, hf] = figur(a, i),
      neu = typeof k == "string",
      j = i % 8,
      art = { farbe: o.farbe, einfach: o.einfach, sparsam: true, schatten: o.schatten },
      schl = [i, k, hf, o.farbe, !!o.einfach, o.schatten !== false].join(),
      platz = (vorrat[schl] = vorrat[schl] || { m: a.mensch(k, neu ? { ...art, haar: hf } : { ...art, haut: HAUT[j], haar: i > 1 || k ? HAAR[j] : null, bart: BART[j], gross: GROSS[j] }) }),
      m = platz.m,
      ort = (x, y, z) => V(x * cw + (z + dz) * sw, y, (z + dz) * cw - x * sw),
      dir = (x, y, z) => V(x * cw + z * sw, y, z * cw - x * sw),
      up = V(0, 1, 0),
      vor = dir(0, 0, -1),
      re = dir(1, 0, 0),
      st = m.st,
      mix = (p, q, x) => p.map((v, n) => v + (q[n] - v) * x),
      n0 = i * 2.7;
    let dz = o.r + 26 - 151, // die Haltungen sind für jemanden gerechnet, der bei z = 151 sitzt
      wo = o.w,
      ro = o.r;
    const wende = (w) => {
      cw = Math.cos(w);
      sw = Math.sin(w);
      vor.copy(dir(0, 0, -1));
      re.copy(dir(1, 0, 0));
      m.g.rotation.y = w + Math.PI;
    };
    const drehe = (w, r = ro) => {
      wo = w;
      ro = r;
      dz = r + 26 - 151;
      wende(w);
      m.g.position.copy(ort(0, -125, 151));
    };
    platz.runde = runde;
    if (i == (a.players || []).length - 1) aufraeumen();
    drehe(o.w);
    m.schuhSchatten(a.bar);
    m.p0 = m.pinch(0, C0);
    m.p1 = m.pinch(0, C1);
    const F0 = m.fist(0),
      F1 = m.fist(1),
      l0 = { t: 0 };
    let lt = 0,
      va = 0,
      alt = "";
    // Finger beim Schnippen: te = Spannung, x = 0…1 bis zum Treffer, 1…2 ausgestreckt
    const griff = (te, x) => {
      const c = mix(C0, C1, te),
        th = mix(m.p0, m.p1, te);
      return [
        x <= 1 ? mix(c, CT, x) : mix(CT, CE, Math.min(1, x - 1)),
        [0.1 - te * 0.3, 0.32 - te * 0.22, 0.2 - te * 0.12],
        [0.14 - te * 0.42, 0.42 - te * 0.32, 0.25 - te * 0.15],
        [0.18 - te * 0.5, 0.48 - te * 0.38, 0.3 - te * 0.2],
        x ? mix(th, [th[0] - 0.25, th[1] * 0.6, th[2] * 0.4, th[3]], Math.min(1, x)) : th,
      ];
    };
    function bewege(dt, t, l) {
      const kf = 1 - Math.exp(-dt * 9),
        tt = t - l.seit;
      if (alt != l.tut + l.seit) {
        alt = l.tut + l.seit;
        va = (va + 1 + ((Math.random() * 2) | 0)) % 3;
      }
      const kg = kf * Math.min(1, 0.3 + tt * 3),
        en = 0.3 + 0.7 * Math.exp(-Math.max(0, tt - 2.2) / 2),
        br = Math.sin(t * 1.5 + n0) * 0.012;
      let lean = 0.17 + br,
        yaw = 0,
        pitch = 0.2,
        roll = 0,
        shrug = 0.02 + Math.sin(t * 1.5 + n0 - 0.4) * 0.018,
        sway = Math.sin(t * 0.43 + n0) * 0.035 + Math.sin(t * 0.17 + i) * 0.03,
        see = l.blick,
        fc = [0.18 + 0.12 * Math.sin(t * 0.31 + n0), 0, 0, 0, 0, 0, 0, 0],
        f,
        n,
        ks = kf;
      const hand = (h, p, f, n, c, k) => m.aim(h, p, m.handQ(h, f, n), c, k),
        links = () => {
          f = vor.clone().multiplyScalar(0.6).addScaledVector(re, 0.75).addScaledVector(up, -0.06);
          const tr = l.tut != "zielt" && Math.sin(t * 0.7 + n0) > 0.72 ? 1 : 0; // trommelt ab und zu
          hand(1, ort(-34, 3.8, 127), f, V(0, -1, 0), tr ? m.curls.relax.map((q, u) => (u < 4 ? [q[0] - 0.12 + 0.3 * Math.max(0, Math.sin(t * 11 + u * 0.9)), q[1], q[2]] : q)) : m.curls.relax, tr ? 1 - Math.exp(-dt * 25) : kf);
        };
      if (l.tut == "zielt") {
        const x = l.schnipp < 0 ? 0 : clamp(l.schnipp / 0.045, 0, 2),
          te = l.zug,
          pu = l.schnipp < 0 ? te : 0,
          d = l.hin,
          sd = V(-d.z, 0, d.x),
          yw = 0.5 + pu * 0.05,
          rl = 0.55 - pu * 0.05;
        f = d.clone().multiplyScalar(Math.cos(yw)).addScaledVector(sd, -Math.sin(yw)).addScaledVector(up, pu * 0.12);
        n = up.clone().multiplyScalar(-Math.cos(rl)).addScaledVector(d, -Math.sin(yw) * Math.sin(rl)).addScaledVector(sd, -Math.cos(yw) * Math.sin(rl));
        const q = m.handQ(0, f, n),
          weg = l.schnipp > 0.28 ? ease(clamp((l.schnipp - 0.28) / 0.45, 0, 1)) : 0,
          p = V(l.korken.x, 1.9, l.korken.z).addScaledVector(d, -l.R - 1.1 - pu * 8.5 - 14 * weg).sub(m.off(m.tip(0, CT), q));
        p.y += 7 * weg + (l.schnipp < 0 ? 1.6 : 0);
        if (pu && !calm) {
          const z = Math.pow(clamp((pu - 0.35) / 0.65, 0, 1), 1.6) * 0.5;
          p.x += (Math.sin(t * 47) + 0.5 * Math.sin(t * 71)) * z;
          p.y += Math.sin(t * 53) * z * 0.7;
        }
        m.tense(pu);
        m.aim(0, p, q, griff(te, x), l.schnipp >= 0 && l.schnipp < 0.3 ? 1 - Math.exp(-dt * 90) : kf);
        // Wer nicht ich ist, sitzt aufrechter; wer nah an der Kamera sitzt, lehnt sich zurück und gibt die Sicht frei
        lean = l.frei == null ? 0.32 + te * 0.06 + br : 0.2 - 0.2 * l.frei + te * 0.05 + br;
        fc[2] = 0.12 + te * 0.4;
        fc[0] = 0;
        links();
      } else if (l.tut == "jubelt") {
        const w = Math.sin(t * 6.5 + n0) * en,
          ha = Math.abs(Math.sin(t * 8.2 + n0)) * en;
        if (va == 0) {
          f = up.clone().addScaledVector(vor, 0.15);
          hand(0, ort(40, 92 + w * 5, 128), f, vor.clone().addScaledVector(re, -0.5), F0, kg);
          hand(1, ort(-40, 90 - w * 5, 128), f, vor.clone().addScaledVector(re, 0.5), F1, kg);
          lean = -0.02 + w * 0.03;
        } else if (va == 1) {
          const e = Math.exp(-((tt * 1.1) % 1.6) * 3) * en;
          f = up.clone().addScaledVector(vor, 0.35).addScaledVector(re, -0.25);
          hand(0, ort(33, 48 - e * 13, 118), f, re.clone().multiplyScalar(-1).addScaledVector(vor, -0.3), F0, 1 - Math.exp(-dt * 12));
          links();
          lean = 0.1 + e * 0.12;
        } else {
          for (const h of [0, 1]) {
            const s = h ? -1 : 1;
            f = re.clone().multiplyScalar(s).addScaledVector(up, 0.75).addScaledVector(vor, 0.35);
            hand(h, ort(s * 44, 60 + s * w * 3, 116), f, up.clone().addScaledVector(vor, 0.6).addScaledVector(re, -0.3 * s), m.curls.relax, kg);
          }
          lean = -0.05 + w * 0.02;
          roll = Math.sin(t * 2.1) * 0.08 * en;
        }
        shrug = 0.05 + ha * 0.08;
        fc = [0.7, 0.03 + ha * 0.14, 0, ha * 0.05, 0.25 * en, 0, 0.55 + 0.45 * en, 0];
      } else if (l.tut == "aergert") {
        const no = Math.sin(t * 5.2) * Math.exp(-Math.max(0, tt - 1.8) / 1.6) * clamp(tt * 2, 0, 1);
        if (va == 0) {
          const H = m.mouth();
          for (const h of [0, 1]) {
            const s = h ? -1 : 1;
            f = up.clone().multiplyScalar(0.45).addScaledVector(re, -0.75 * s).addScaledVector(vor, -0.35);
            hand(h, H.clone().addScaledVector(re, 17 * s).addScaledVector(up, 19).addScaledVector(vor, -9), f, up.clone().multiplyScalar(-0.75).addScaledVector(re, -0.5 * s).addScaledVector(vor, -0.2), m.curls.relax, kg);
          }
          lean = 0.2;
          fc = [0, 0.08 + 0.26 * en, 0.15, 0, 0.8 * en, 0, 0, 0.75 * en];
        } else if (va == 1) {
          const u = tt < 0.42 ? ease(clamp(tt / 0.42, 0, 1)) : 1 - clamp((tt - 0.42) / 0.09, 0, 1);
          f = vor.clone().addScaledVector(up, u * 0.7).addScaledVector(re, -0.35);
          hand(0, ort(33, 6 + u * 26, 124), f, re.clone().multiplyScalar(-1), F0, 1 - Math.exp(-dt * (tt < 0.4 ? 5 + tt * 25 : 40)));
          links();
          lean = 0.22 + (tt > 0.45 ? 0.1 * Math.exp(-(tt - 0.45) * 4) : 0);
          fc = [0, 0.1 * en, 0.5, 0.1, 0, 0.95 * en, 0.12 * en, 0];
        } else {
          const z = Math.exp(-(((tt - 0.9) / 0.7) ** 2));
          for (const h of [0, 1]) {
            const s = h ? -1 : 1;
            f = re.clone().multiplyScalar(s).addScaledVector(vor, 0.75).addScaledVector(up, 0.2);
            hand(h, ort(s * 36, 21 + z * 9, 114), f, up.clone().addScaledVector(re, -0.25 * s), m.curls.relax, kg);
          }
          shrug = 0.03 + z * 0.22;
          roll = 0.14 * z;
          fc = [0.1, 0.08, 0.45, 0, 0.8 * z, 0, 0, 0.15];
        }
        yaw = no * 0.3;
      } else if (l.tut == "trinkt" && l.flasche) {
        // Nimmt die eigene Flasche aus den Ringen, setzt an, stellt sie zurück
        const B = l.flasche,
          b0 = V(B.fx, 0, B.fz),
          hin = ease(clamp(tt / 0.5, 0, 1)),
          e = ease(clamp((tt - 0.55) / 0.65, 0, 1)) - ease(clamp((tt - 2.2) / 0.65, 0, 1)),
          los = ease(clamp((tt - 2.95) / 0.35, 0, 1)),
          ax = up.clone().lerp(vor.clone().multiplyScalar(-0.93).addScaledVector(up, -0.28), e).normalize(),
          halt = b0.addScaledVector(up, 15).lerp(m.mouth().addScaledVector(vor, 1.1).addScaledVector(ax, -27), e);
        n = re.clone().multiplyScalar(-1).addScaledVector(vor, 0.25 * (1 - e));
        n.addScaledVector(ax, -n.dot(ax)).normalize();
        const h = m.bottleQ(0, n, ax),
          p = halt.addScaledVector(h.f, -14.5).addScaledVector(n, -8 - 6 * (1 - hin) - 8 * los);
        m.aim(0, p, h.q, tt > 0.4 && !los ? m.curls.grip : m.curls.relax, 1 - Math.exp(-dt * (tt < 0.5 ? 10 : 26)));
        B.hand = tt > 0.52 && tt < 2.95 ? m : null;
        links();
        lean = 0.17 + 0.2 * (1 - e) * (1 - los) - e * 0.02;
        pitch = 0.2 - e * 0.55 + Math.sin(t * 7) * 0.018 * e;
        fc = [0, e * 0.07, 0, e * 0.38, 0, 0, 0, e * 0.7];
        if (e > 0.15) see = null;
        sway *= 1 - e;
      } else {
        f = vor.clone().multiplyScalar(0.7).addScaledVector(re, -0.62).addScaledVector(up, -0.05);
        hand(0, ort(32, 3.8, 127), f, V(0, -1, 0), m.curls.relax, kf);
        links();
        if (l.spannung) (lean = 0.26 + br), (fc[4] = l.spannung * 0.6);
        if (l.frei) lean = Math.min(lean, 0.2) - 0.2 * l.frei;
      }
      if (see) {
        const q = m.look(see);
        yaw = clamp(q.yaw, -1.2, 1.2) * 0.62 + yaw;
        pitch = clamp(q.pitch, -0.2, 1) * 0.62;
      }
      const zu = (n, z, k) => (st[n] += (z - st[n]) * k);
      zu("lean", lean, kf * 0.6);
      zu("yaw", yaw, kf * 0.5);
      zu("pitch", pitch, kf * 0.6);
      zu("roll", roll, kf * 0.4);
      zu("sway", sway, kf * 0.5);
      zu("shrug", shrug, kf);
      // Augen springen in kleinen Schritten, Lider folgen, unregelmäßig blinzeln
      if (t > (st.gt || 0)) {
        st.gt = t + 0.5 + Math.random() * 2.2;
        st.gx = (Math.random() - 0.5) * (see ? 0.22 : 0.7);
        st.gy = (Math.random() - 0.5) * (see ? 0.12 : 0.35);
      }
      const q = see && m.look(see),
        gx = clamp((q ? q.ex / 0.3 : 0) + st.gx, -1.5, 1.5),
        gy = clamp((q ? q.ey / 0.3 : 0) + st.gy, -0.9, 1.1);
      ks = 1 - Math.exp(-dt * 26);
      st.ex = (st.ex || 0) + (gx - (st.ex || 0)) * ks;
      st.ey = (st.ey || 0) + (gy - (st.ey || 0)) * ks;
      m.gaze(st.ex, st.ey);
      if (st.bt == null || t > st.bt + 0.2 + (st.bw || 2)) {
        st.bt = t;
        st.bw = Math.random() < 0.15 ? 0.1 : 1.6 + Math.random() * 3.6;
      }
      const u = t - st.bt,
        lid = u < 0.2 ? Math.sin((u / 0.2) * Math.PI) : 0;
      fc[3] = Math.max(fc[3] + clamp(st.ey, 0, 1) * 0.22, lid);
      for (let v = 0; v < 8; v++) st.face[v] += (fc[v] - st.face[v]) * (v == 3 ? ks : kf);
      m.face(st.face);
      m.update();
    }
    /* Beine: person.js kennt nur das Sitzen, darum werden Hüfte und Knie danach überschrieben.
       Welche Gelenke das sind, verrät ihre Lage: Das Netz nennt keine Namen. */
    let bein = null;
    const beine = () => {
      m.update();
      m.g.updateMatrixWorld(true);
      const kn = m.heads[0].skeleton.bones,
        p = V(0, 0, 0),
        find = (n) => {
          const z = m.ort(n);
          return kn.reduce((b, k) => ((k.d = k.getWorldPosition(p).distanceTo(z)), !b || k.d < b.d ? k : b), null);
        },
        l = ["Right", "Left"].map((s) => [find(s + "UpLeg"), find(s + "Leg"), find(s + "Foot")]),
        y = l[0].reduce((s, k) => s - k.position.y, 0);
      return { h: kn[0], l, y: y + 0.085 }; // Hüfthöhe im Stehen, Knöchel 8,5 cm über dem Boden
    };
    const qx = new T.Quaternion(),
      ACHSE = V(1, 0, 0);
    function geh(dt, t, u) {
      if (u - dt <= 0 || !bein) bein = bein || beine();
      const auf = ease(clamp(u / 0.75, 0, 1)),
        um = ease(clamp((u - 0.65) / 0.7, 0, 1)),
        s = 95 * (Math.max(0, u - 0.8) - 0.5 * (1 - Math.exp(-2 * Math.max(0, u - 0.8)))), // läuft weich an
        gang = clamp((u - 0.8) / 0.5, 0, 1),
        ph = s / 21 + i,
        r = ro + 26 + 8 * auf + s,
        q = -30 * ease(clamp((u - 0.5) / 0.9, 0, 1)); // am Hocker vorbei
      wende(wo + Math.PI * um);
      m.g.position.set(Math.sin(wo) * r + Math.cos(wo) * q, -125, Math.cos(wo) * r - Math.sin(wo) * q);
      const k = 1 - Math.exp(-dt * 9),
        zu = (n, z) => (st[n] += (z - st[n]) * k);
      zu("lean", 0.05 + 0.5 * Math.sin(Math.PI * auf));
      zu("yaw", 0);
      zu("pitch", 0.28); // geht mit gesenktem Kopf
      zu("roll", 0);
      zu("sway", Math.sin(ph) * 0.04 * gang);
      zu("shrug", 0);
      for (let v = 0; v < 8; v++) st.face[v] += ((v == 4 ? 0.4 : 0) - st.face[v]) * k;
      m.face(st.face);
      m.gaze(0, 0.2);
      for (const h of [0, 1]) {
        const x = h ? -1 : 1,
          H = m.sides[h],
          L = (H.up.distanceTo(H.el) + H.el.distanceTo(H.w)) * m.S * 0.96,
          sw2 = Math.sin(ph) * x * 0.42 * gang,
          p = m.ort((h ? "Left" : "Right") + "Arm").addScaledVector(up, -L * Math.cos(sw2)).addScaledVector(vor, L * Math.sin(sw2) + 2).addScaledVector(re, 4 * x),
          f = up.clone().multiplyScalar(-1).addScaledVector(vor, 0.25 + sw2);
        m.aim(h, p, m.handQ(h, f, re.clone().multiplyScalar(-x)), m.curls.relax, 1 - Math.exp(-dt * 14));
      }
      m.update();
      const huf = bein.h.position;
      huf.y += (bein.y + Math.abs(Math.cos(ph)) * 0.018 * gang - 0.01 * gang - huf.y) * auf;
      bein.l.forEach((l, h) => {
        const w = Math.sin(ph + (h ? 0 : Math.PI)) * gang, // Arme und Beine gegengleich
          hoch = Math.max(0, Math.cos(ph + (h ? 0 : Math.PI))) * gang;
        l[0].quaternion.slerp(qx.setFromAxisAngle(ACHSE, -0.42 * w - 0.25 * hoch), auf);
        l[1].quaternion.slerp(qx.setFromAxisAngle(ACHSE, 0.06 + 0.75 * hoch), auf);
      });
    }
    return {
      m,
      drehe,
      geh,
      // Ferne Gäste bewegen sich nur in jedem zweiten Bild
      bewege(dt, t, l) {
        lt += dt;
        if (o.einfach && l.schnipp < 0 && l0.t++ % 2 != i % 2) return;
        bewege(lt, t, l);
        lt = 0;
      },
      // Flasche in die Hand legen
      halte(B) {
        const H = m.sides[0],
          n2 = m.off(H.n.clone().divideScalar(m.S), H.q),
          f2 = m.off(H.f.clone().divideScalar(m.S), H.q),
          a2 = m.off(H.ax.clone().multiplyScalar(H.sgn / m.S), H.q).normalize();
        B.quaternion.setFromUnitVectors(up, a2);
        B.position.copy(m.wrist(0)).addScaledVector(f2, 14.5).addScaledVector(n2, 8).addScaledVector(a2, -15);
        if (B.position.y < 0) B.position.y = 0;
      },
    };
  }
  return { gast };
})();
