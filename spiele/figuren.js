/* Bausteine für die Puppenstuben (Minigolf, Kellner-Chaos): Formen, Farben, Menschen, fertige Zimmer. Je Runde einmal aufrufen. */
DFGames.figuren = (a) => {
    const { T, bar, root } = a;
    const G = {},
      M = (c, q) => (G[c + (q ? JSON.stringify(q) : "")] = G[c + (q ? JSON.stringify(q) : "")] || bar.mat(c, q)),
      kiste = new T.BoxGeometry(1, 1, 1),
      kugel = new T.SphereGeometry(1, 18, 14),
      rohr = new T.CylinderGeometry(1, 1, 1, 18);
    const teil = (p, g, m, x, y, z, w = 1, h = 1, d = 1, sh = true) => {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.castShadow = sh;
      o.receiveShadow = true;
      p.add(o);
      return o;
    };
    /* Viele kleine, unbewegte Teile zu wenigen Netzen zusammenbacken, sonst kommen ältere Handys nicht mit.
       halt: Gruppen, die sich eigenständig bewegen und deshalb bleiben, wie sie sind. */
    const back = {};
    function backe(o, halt = []) {
      const topf = {},
        alt = [];
      o.updateMatrixWorld(true);
      const inv = o.matrixWorld.clone().invert(),
        m4 = new T.Matrix4(),
        n3 = new T.Matrix3();
      (function geh(k) {
        if (halt.includes(k)) return;
        const m = k.material;
        if (k.isMesh && !k.isInstancedMesh && m.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && !m.emissive.getHex() && !k.children.length) {
          const art = m.metalness > 0.4 ? "metall" : m.roughness < 0.35 ? "glanz" : "matt";
          (topf[art] = topf[art] || []).push(k);
          alt.push(k);
        }
        k.children.forEach(geh);
      })(o);
      for (const art in topf) {
        const pos = [],
          nor = [],
          col = [],
          idx = [];
        for (const k of topf[art]) {
          const g = k.geometry,
            p = g.attributes.position.clone(),
            n = g.attributes.normal.clone(),
            c = k.material.color,
            b = pos.length / 3;
          m4.multiplyMatrices(inv, k.matrixWorld);
          p.applyMatrix4(m4);
          n.applyNormalMatrix(n3.getNormalMatrix(m4));
          for (let i = 0; i < p.count; i++) {
            pos.push(p.getX(i), p.getY(i), p.getZ(i));
            nor.push(n.getX(i), n.getY(i), n.getZ(i));
            col.push(c.r, c.g, c.b);
          }
          if (g.index) for (const i of g.index.array) idx.push(b + i);
          else for (let i = 0; i < p.count; i++) idx.push(b + i);
        }
        const g = eig(new T.BufferGeometry());
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
        g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        back[art] = back[art] || bar.mat("#fff", { vertexColors: true, ...{ metall: { metalness: 0.9, roughness: 0.28, envMapIntensity: 0.9 }, glanz: { roughness: 0.2 }, matt: { roughness: 0.75 } }[art] });
        const e = new T.Mesh(g, back[art]);
        e.castShadow = e.receiveShadow = true;
        o.add(e);
      }
      alt.forEach((k) => {
        k.parent.remove(k);
        if (k.geometry.eigen) k.geometry.dispose();
        if (k.material.eigen) k.material.dispose();
      });
      return o;
    }
    // Eigenes, das beim Umbau mit weg() freigegeben wird
    const eig = (o) => ((o.eigen = true), o);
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
    /* Echte Menschen in Puppengröße: 1 Einheit = 10 cm. gast(farbe, i, { traegt }) -> g mit g.lebe(dt, t, { tut, v, ... })
         tut  geht | tanzt | steht | traegt | sitzt | ruft     v  Tempo in Einheiten je Sekunde
         hoch  Höhe des Tabletts (traegt)   zu  Punkt, zu dem die Hände greifen und der Kopf schaut */
    const da = new Set(),
      V = (x, y, z) => new T.Vector3(x, y, z),
      auf = V(0, 1, 0),
      LOOK = [[0, "#fff", null, 1], [1, "#fff", null, 1], [0, "#a87858", "#15100d", 0.4], [1, "#efc9b4", "#8a5a2c", 0], [0, "#e8c8b0", "#7a3418", 0.7], [1, "#7c5440", "#0d0a09", 0.8], [0, "#f2d6c4", "#a8804a", 0], [1, "#c89a78", "#2a1a12", 0.2]]; // prettier-ignore
    const NEU = [null, null, "rosi", "kalle", "moni", "schorsch", "elke", "pit"];
    const becher = bar.lathe([[0, 0.05], [0.4, 0.05], [0.44, 0], [0.55, 1.35], [0.6, 1.38], [0.57, 1.42], [0.5, 1.3], [0.4, 0.12], [0, 0.12]], 16);
    const gast = (c, i, q = {}) => {
      const neu = NEU[i % LOOK.length],
        [k, haut, haar, bart] = neu && a.da(neu) ? [neu] : LOOK[i % LOOK.length],
        schl = [c, k, i % LOOK.length].join(),
        P = (DFGames.puppen = DFGames.puppen || {}),
        L = (P[schl] = P[schl] || []),
        m = L.find((m) => !m.g.parent) || L[L.push(a.mensch(k, { farbe: c, haut, haar, bart, gross: 0.06 * (0.96 + ((i * 37) % 9) / 100), fern: true })) - 1],
        o = { m, g: m.g, i, ph: i * 1.3 },
        S = 10 * (0.96 + ((i * 37) % 9) / 100),
        W = (x, y, z) => V(x, y, z).multiplyScalar(S).applyAxisAngle(auf, m.g.rotation.y).add(m.g.position),
        D = (x, y, z) => V(x, y, z).applyAxisAngle(auf, m.g.rotation.y);
      m.fp(false);
      m.g.visible = true;
      root.add(m.g);
      da.add(m.g);
      if (q.becher) {
        o.b = teil(root, becher, M("#b3202c", { roughness: 0.3 }), 0, 0, 0);
      }
      const bein = { y: 0, R: [0, 0, 0], L: [0, 0, 0] };
      o.lebe = (dt, t, l) => {
        const q = bar.stufe();
        if (q != m.stufe) {
          m.stufe = q; // schwache Geräte: nur der weiche Fleck am Boden statt echter Schatten
          m.g.traverse((k) => k.isMesh && (k.wirft = k.wirft === undefined ? k.castShadow : k.wirft, (k.castShadow = k.wirft && q < 2)));
        }
        const st = m.st,
          geht = l.v > 1,
          am = Math.min(1, (l.v || 0) / 11),
          kk = 1 - Math.exp(-dt * 12);
        o.ph += ((l.v || 0) * dt * Math.PI * 2) / 14.5;
        st.steh = l.tut == "sitzt" || l.tut == "ruft" ? null : bein;
        st.sitz = 0.6;
        let tief = 9;
        if (st.steh)
          for (const s of ["R", "L"]) {
            const w = o.ph + (s == "R" ? 0 : Math.PI);
            let h = geht ? 0.46 * am * Math.sin(w) + 0.04 : 0.03,
              kn = geht ? 0.1 + 0.95 * am * Math.pow(Math.max(0, Math.cos(w + 0.25)), 1.4) : 0.06;
            if (l.tut == "tanzt") {
              const z = Math.max(0, Math.sin(t * 6.6 + i + (s == "R" ? 0 : Math.PI)));
              h = 0.12 + 0.55 * z;
              kn = 0.25 + 0.75 * z;
            }
            const b = bein[s];
            b[0] += (h - b[0]) * Math.min(1, kk * 2.5);
            b[1] += (kn - b[1]) * Math.min(1, kk * 2.5);
            b[2] = (b[0] - b[1]) * 0.8;
            tief = Math.min(tief, 0.87 - 0.42 * Math.cos(b[0]) - 0.45 * Math.cos(b[0] - b[1]));
          }
        bein.y = -tief + 0.01;
        st.lean = l.tut == "tanzt" ? 0.12 + 0.1 * Math.sin(t * 6.6 + i) : l.tut == "sitzt" ? 0.22 : geht ? 0.1 * am : 0.04;
        st.sway = (l.tut == "tanzt" ? 0.22 : l.schwankt ? 0.13 : 0.04) * Math.sin(t * 3.3 + i * 2);
        st.yaw = l.tut == "tanzt" ? 0.3 * Math.sin(t * 1.9 + i) : 0.35 * Math.sin(t * 0.7 + i * 2.1);
        st.pitch = 0.08;
        if (l.zu) {
          const b = m.look(l.zu);
          st.yaw = Math.max(-1.1, Math.min(1.1, b.yaw));
          st.pitch = Math.max(-0.5, Math.min(0.6, b.pitch));
        }
        // Hände: 0 rechts, 1 links. Rechts liegt bei -x
        for (const j of [0, 1]) {
          const x = j ? 1 : -1,
            s = Math.sin(o.ph + (j ? 0 : Math.PI)) * am;
          let w, f, n, c = m.curls.relax;
          if (l.tut == "traegt") {
            const y = (l.hoch - m.g.position.y) / S - 0.035;
            w = W(x * 0.2, y, 0.34);
            f = D(-x * 0.25, 0.1, 1);
            n = D(0, 1, 0);
          } else if (l.tut == "ruft" && !j) {
            w = W(x * 0.3, 1.42 + 0.05 * Math.sin(t * 9 + i), 0.12 + 0.05 * Math.sin(t * 9 + i));
            f = D(0.15 * Math.sin(t * 9), 1, 0.1);
            n = D(0, 0, 1);
          } else if (o.b && !j) {
            const h = l.trinkt ? 0.24 : 0;
            w = W(x * (0.24 - h * 0.5), 1.1 + h + 0.02 * Math.sin(t * 2 + i), 0.34 - h * 0.35);
            n = D(1, 0, 0.2);
            f = m.bottleQ(0, n, auf).f;
            c = m.curls.grip;
          } else if (l.tut == "tanzt") {
            w = W(x * (0.34 + 0.06 * Math.sin(t * 3.3)), 1.5 + 0.16 * Math.sin(t * 6.6 + i + j), 0.22);
            f = D(0, 1, 0.15);
            n = D(-x * 0.5, 0, 1);
          } else if (l.tut == "sitzt" || l.tut == "ruft") {
            w = W(x * 0.2, 1.02, 0.42);
            f = D(-x * 0.5, 0, 1);
            n = D(0, -1, 0);
          } else {
            w = W(x * (0.27 + (l.zapft ? -0.08 : 0)), l.zapft ? 1.12 + 0.08 * Math.sin(t * 5 + j * 3) : 0.86 + Math.abs(s) * 0.05, l.zapft ? 0.42 : 0.03 + s * 0.24);
            f = l.zapft ? D(-x * 0.3, 0, 1) : D(0, -1, 0.1 + s * 0.5);
            n = l.zapft ? D(0, -1, 0) : D(-x, 0, 0);
          }
          m.aim(j, w, m.handQ(j, f, n), c, o.da ? Math.min(1, kk * (geht ? 4 : 1.6)) : 1);
          if (o.b && !j) {
            o.b.position.copy(m.wrist(0)).addScaledVector(f, 0.95).addScaledVector(n.normalize(), 0.62);
            o.b.position.y -= 0.7;
            o.b.rotation.set(l.trinkt ? 0.5 : 0, 0, 0);
          }
        }
        o.da = true;
        m.update();
      };
      return o;
    };
    // Lache: flach, mit rundem Rand und unregelmäßigem Umriss
    const lache = (r, c, sd = 0, op = 0.6) => {
      const p = [[0, 0.1], [0.55, 0.1], [0.86, 0.095], [0.95, 0.075], [0.985, 0.04], [1, 0]],
        N = 72,
        P = [],
        I = [];
      p.forEach(([q, h]) => {
        for (let i = 0; i <= N; i++) {
          const w = (i / N) * Math.PI * 2,
            k = 0.88 + 0.08 * Math.sin(w * 2 + sd) + 0.07 * Math.sin(w * 3 - sd * 2) + 0.05 * Math.sin(w * 5 + sd * 3) + 0.02 * Math.sin(w * 11 + sd);
          P.push(Math.sin(w) * q * k * r, h, Math.cos(w) * q * k * r);
        }
      });
      for (let j = 0; j < p.length - 1; j++)
        for (let i = 0; i < N; i++) {
          const e = j * (N + 1) + i,
            f = e + N + 1;
          I.push(e, f, e + 1, e + 1, f, f + 1);
        }
      const g = eig(new T.BufferGeometry());
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      const m = M(c, { transparent: true, opacity: op, roughness: 0.04, envMapIntensity: 2.2, depthWrite: false });
      // Glanz bleibt voll sichtbar, auch wo die Flüssigkeit klar ist; zum Rand hin wird sie dünner
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vD;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvD = smoothstep(.0, .1, position.y);");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vD;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\nvec3 glz = reflectedLight.directSpecular + reflectedLight.indirectSpecular; gl_FragColor.a = clamp(opacity * (.55 + .45 * vD) + max(glz.r, glz.g) * 1.6, 0., 1.);");
      };
      m.customProgramCacheKey = () => "lache";
      const o = new T.Mesh(g, m);
      o.renderOrder = -1;
      return o;
    };
    // Unsichtbarer Boden, der nur die Schatten der beweglichen Dinge zeigt; das Zimmer selbst ist fertig ausgeleuchtet
    const schatten = new T.Mesh(new T.PlaneGeometry(128, 260), new T.ShadowMaterial({ opacity: 0.42, depthWrite: false }));
    schatten.rotation.x = -Math.PI / 2;
    schatten.position.y = 0.17;
    schatten.receiveShadow = true;
    schatten.renderOrder = -1;
    root.add(schatten);
    // Zimmer zeigen; bis es geladen ist, bleibt der Tisch leer
    let stehtDa = "",
      tot = false;
    const zimmer = (name, danach) => {
      stehtDa = name;
      bar.stube(name).then(
        (g) => {
          g.position.y = 0.12; // knapp über der Tischplatte, sonst flimmert sie durch
          g.visible = !tot && stehtDa == name;
          if (!tot && danach) bar.stube(danach).catch(() => {});
          zeige(name);
        },
        (e) => console.error("Zimmer fehlt", e),
      );
    };
    const gezeigt = {};
    const zeige = (name) => {
      bar.stube(name).then((g) => (gezeigt[name] = g)).catch(() => {}); // prettier-ignore
      for (const k in gezeigt) gezeigt[k].visible = k == stehtDa && !tot;
    };
    const ende = () => {
      tot = true;
      stehtDa = "";
      bar.stubeWeg();
      for (let i = bar.blobs.length; i--; ) if (da.has(bar.blobs[i][0])) bar.blobs.splice(i, 1);
      da.forEach((g) => root.remove(g)); // Menschen bleiben für die nächste Partie im Speicher
    };
    return { M, kiste, kugel, rohr, teil, eig, weg, backe, gast, lache, zimmer, ende };
};
