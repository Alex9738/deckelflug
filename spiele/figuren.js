/* Bausteine für die Puppenstuben (Minigolf, Kellner-Chaos): Formen, Farben, Figuren. Je Runde einmal aufrufen. */
DFGames.figuren = ({ T, bar, root }) => {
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
    const gast = (c, i, kellner) => {
      const g = new T.Group();
      g.i = i;
      // Partygast: Beine, Pulli, Kopf, Haare, ein Arm mit Becher
      g.bein = [-1, 1].map((x) => {
        const b = new T.Group();
        b.position.set(x * 1.7, 9, 0);
        teil(b, rohr, M(kellner ? "#1d1b20" : ["#2d3a5c", "#4a3a30", "#38424a"][i % 3]), 0, -4, 0, 1.35, 8, 1.35);
        teil(b, kugel, M(kellner ? "#0f0e10" : "#efe6d8"), 0, -8.2, 0.9, 1.45, 0.95, 2.5);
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
        teil(b, rohr, M(kellner ? "#fbf3e4" : c), x * 0.4, -2.6, 0, 1.05, 5.6, 1.05);
        teil(b, kugel, haut, x * 0.4, -5.8, 0, 1.15, 1.15, 1.15);
        k.add(b);
        return b;
      });
      if (kellner) {
        teil(k, kugel, M("#fbf3e4"), 0, 6, 1.1, 2.2, 3.4, 2.4);
        for (const x of [-1, 1]) teil(k, kugel, M("#14100e"), x * 0.9, 8.6, 3, 0.9, 0.7, 0.5, false);
      } else teil(g.arm[1], rohr, M("#c92f45"), 0.4, -7, 0.4, 1.3, 2.6, 1.3).rotation.x = Math.PI;
      [...g.bein, ...g.arm].forEach((b) => backe(b));
      backe(k, g.arm);
      return g;
    };
    return { M, kiste, kugel, rohr, teil, eig, weg, backe, gast };
};
