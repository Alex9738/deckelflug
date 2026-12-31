/* Gegenstände, die mehrere Spiele brauchen. Einheiten der Szene: 1 = 6 mm.
     DFDinge.seidel(a) liefert neu({ farbe, r, h }) -> Gruppe mit .fuellung(0…1), .bewegt(dt, ax, az), .band(farbe)
     DFDinge.holz(material), DFDinge.taube(a), DFDinge.einsturz(...): siehe unten
   Das Bier schwappt wie ein Pendel: Seine Oberfläche stellt sich gegen die Beschleunigung schräg und schwingt nach. */
window.DFDinge = (() => {
  const RAUSCH = `float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
  function seidel(a, { r = 5, h = 19 } = {}) {
    const { T, bar, clamp } = a,
      boden = 1.9, // dicker Glasboden
      oben = h - 1.1, // so hoch steht das Bier, wenn es voll ist
      ri = r * 0.86;
    // Wand mit Facetten: außen acht flache Felder, innen glatt
    const glasG = bar.lathe([[0, 0.25], [r * 0.7, 0.25], [r * 0.9, 0], [r * 0.99, 0.35], [r, 1.1], [r * 0.985, 2.2], [r * 0.985, 4], [r * 0.985, 6], [r * 0.985, 8], [r * 0.985, h - 4.2], [r, h - 3.4], [r, h - 0.5], [r * 0.975, h - 0.1], [r * 0.94, h], [r * 0.9, h - 0.12], [ri, h - 0.5], [ri * 0.99, boden + 1], [ri * 0.9, boden + 0.15], [0, boden]], 96), // prettier-ignore
      p = glasG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        x = p.getX(i),
        z = p.getZ(i),
        q = Math.hypot(x, z);
      if (y > 1.9 && y < h - 3.9 && q > r * 0.95) {
        const w = ((((Math.atan2(z, x) / (2 * Math.PI)) * 10) % 1) + 1) % 1,
          k = 1 - 0.055 * (1 - Math.pow(Math.abs(w * 2 - 1), 6));
        p.setX(i, x * k);
        p.setZ(i, z * k);
      }
    }
    glasG.computeVertexNormals();
    const bogen = new T.CatmullRomCurve3([[r * 0.93, h * 0.83], [r * 1.35, h * 0.86], [r * 1.72, h * 0.74], [r * 1.78, h * 0.5], [r * 1.6, h * 0.3], [r * 1.25, h * 0.2], [r * 0.93, h * 0.2]].map(([x, y]) => new T.Vector3(x, y, 0))), // prettier-ignore
      henkelG = new T.TubeGeometry(bogen, 36, r * 0.155, 12),
      hp = henkelG.attributes.position;
    for (let i = 0; i < hp.count; i++) hp.setZ(i, hp.getZ(i) * 1.35); // flachoval, liegt besser in der Hand
    henkelG.computeVertexNormals();
    const bierG = new T.CylinderGeometry(ri * 0.985, ri * 0.93, 1, 40, 14);
    bierG.translate(0, 0.5, 0);
    const schaumG = new T.SphereGeometry(1, 40, 18, 0, 2 * Math.PI, 0, Math.PI / 2),
      bandG = new T.CylinderGeometry(r * 1.012, r * 1.012, 1.7, 48, 1, true);
    const klar = bar.trink.clone();
    klar.onBeforeCompile = bar.trink.onBeforeCompile;
    klar.opacity = 0.1;
    klar.envMapIntensity = 1.7;
    const schw = (s, u) => {
      s.uniforms.uN = u.n;
      s.uniforms.uH = u.h;
    };
    return (farbe) => {
      const o = new T.Group(),
        u = { n: { value: new T.Vector2() }, h: { value: oben } },
        bier = bar.mat("#9c4a04", { roughness: 0.08, envMapIntensity: 0.7 }),
        schaum = bar.mat("#fff4dc", { roughness: 0.95, envMapIntensity: 0.55 });
      // Oberfläche neigt sich, der Rand bleibt am Glas. Das Bier leuchtet dort, wo Licht hindurchfällt
      bier.onBeforeCompile = (s) => {
        schw(s, u);
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform vec2 uN; uniform float uH; varying vec3 vB;")
          .replace("#include <begin_vertex>", `vec3 transformed = position; float obn = position.y; transformed.y = ${boden.toFixed(2)} + obn * (uH - ${boden.toFixed(2)}) + dot(position.xz, uN) * obn; vB = vec3(position.x, transformed.y, position.z);`);
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vB; uniform float uH;\n" + RAUSCH).replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float mi = pow(saturate(dot(normal, normalize(vViewPosition))), 1.4), ti = smoothstep(${boden.toFixed(1)}, uH, vB.y);
          float bl = smoothstep(.86, .93, n3(vec3(vB.xz * 2.6, vB.y * 2.2))) * .5; // aufsteigende Perlen
          totalEmissiveRadiance += mix(vec3(.09, .018, .001), vec3(.52, .165, .008), mi * (.45 + .55 * ti)) + bl * vec3(.4, .26, .08);`,
        );
      };
      bier.customProgramCacheKey = () => "bier" + boden + oben;
      const kup = { value: 1 };
      schaum.onBeforeCompile = (s) => {
        schw(s, u);
        s.uniforms.uK = kup;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform vec2 uN; uniform float uH, uK; varying vec3 vB;\n" + RAUSCH)
          .replace(
            "#include <begin_vertex>",
            `float dk = 2.3 * uK; vec3 transformed = vec3(position.x * ${(ri * 0.985).toFixed(2)}, 0., position.z * ${(ri * 0.985).toFixed(2)});
            float blub = n3(vec3(transformed.xz * .5, 3.)) * .5 + n3(vec3(transformed.xz * 1.1, 8.)) * .14;
            transformed.y = uH - .25 + (position.y > .02 ? dk * (.55 + .5 * position.y + blub * .55 * min(1., position.y * 2.)) : 0.) + dot(transformed.xz, uN); vB = vec3(transformed.x, transformed.y - dot(transformed.xz, uN), transformed.z);`,
          );
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vB;\n" + RAUSCH)
          .replace("#include <map_fragment>", "#include <map_fragment>\nfloat na = 1. - smoothstep(.05, .22, fwidth(vB.x) + fwidth(vB.z)), po = mix(.5, n3(vB * 7.) * .4 + n3(vB * 15.) * .6, na); diffuseColor.rgb *= .86 + .16 * smoothstep(.25, .6, po);")
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.10, .075, .045);");
      };
      schaum.customProgramCacheKey = () => "schaum" + ri;
      const put = (g, m, y = 0) => {
        const q = new T.Mesh(g, m);
        q.position.y = y;
        o.add(q);
        return q;
      };
      put(bierG, bier);
      const sch = put(schaumG, schaum);
      const g = put(glasG, klar),
        hk = put(henkelG, klar),
        band = put(bandG, bar.mat(farbe, { roughness: 0.45, envMapIntensity: 0.8 }), h - 2);
      g.renderOrder = hk.renderOrder = 1;
      g.castShadow = hk.castShadow = true;
      const v = new T.Vector2();
      o.fuellung = (f) => {
        u.h.value = boden + 0.3 + (oben - boden - 0.3) * f;
        kup.value = clamp(f * 1.5, 0.12, 1);
        sch.visible = f > 0.04;
      };
      o.fuellung(1);
      // ax, az: Beschleunigung in Einheiten/s². Eigenschwingung aus dem Glasdurchmesser: rund 5 mal je Sekunde
      o.bewegt = (dt, ax, az) => {
        const n = u.n.value,
          W = 27,
          zx = clamp(-ax / 1635, -0.55, 0.55),
          zz = clamp(-az / 1635, -0.55, 0.55);
        for (let t = Math.min(dt, 0.06); t > 0; t -= 0.008) {
          const d = Math.min(t, 0.008);
          v.x += (W * W * (zx - n.x) - 3.4 * v.x) * d;
          v.y += (W * W * (zz - n.y) - 3.4 * v.y) * d;
          n.x = clamp(n.x + v.x * d, -0.5, 0.5);
          n.y = clamp(n.y + v.y * d, -0.5, 0.5);
        }
      };
      o.farbe = (c) => band.material.color.copy(bar.lin(c));
      return o;
    };
  }
  // Massives Holz: Jahresringe im Raum gerechnet, darum passen Seiten und Hirnholz zusammen. aS = eigene Stelle im Stamm je Stein
  const holz = (m) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aS; varying vec3 vM; varying float vS;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM = position; vS = aS;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vM; varying float vS; float hR;\n" + RAUSCH)
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          vec3 hp = vM + vec3(vS * 91., 0., 0.); vec2 mi = vec2(8. + 13. * fract(vS * 7.3), 14. * fract(vS * 3.1) - 7.);
          float kr = (n3(vec3(hp.x * .035, vM.yz * .12)) - .5) * 5.;
          float rr = length(vM.yz - mi) + kr + n3(vec3(hp.x * .12, vM.yz * .5)) * .5, ri_ = fract(rr * .62), sp = smoothstep(.45, .93, ri_) * (1. - smoothstep(.93, 1., ri_));
          float fw = fwidth(rr) * .62, na = 1. - smoothstep(.25, .8, fw); sp = mix(.27, sp, na);
          float fa = n3(vec3(hp.x * .55, vM.yz * 9.)), po = smoothstep(.62, .8, n3(vec3(hp.x * .9, vM.yz * 16.))), hi = smoothstep(16.8, 17.6, abs(vM.x));
          float nah = 1. - smoothstep(.04, .2, max(fwidth(vM.y), fwidth(vM.z)));
          vec3 hf = mix(vec3(.70, .42, .19), vec3(.42, .19, .065), sp * .72) * (.90 + .22 * mix(.5, fa, nah)) * (1. - .22 * po * nah);
          hf *= 1. - hi * .22; vec3 ab_ = abs(vM) - vec3(17.2, 2.7, 5.3); float kt = smoothstep(.0, .55, max(min(ab_.x, max(ab_.y, ab_.z)), min(ab_.y, ab_.z)));
          hf *= 1. + kt * .16; hR = sp * .12 + po * .1 * nah + hi * .15; diffuseColor.rgb *= hf;`,
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + hR - .05, .2, 1.);");
    };
    m.customProgramCacheKey = () => "massivholz";
    return m;
  };
  /* Taube, schaut nach +z, steht auf y = 0. Körper aus einem Stück entlang der Wirbelsäule geformt.
     .stellung(k, t)  k = 0 steht, 1 fliegt   .kopf  zum Nicken und Drehen */
  function taube(a) {
    const { T, bar } = a,
      o = new T.Group(),
      F = (c) => bar.lin(c);
    // Schlauch durch Ringe [y, z, breit, hoch, Farbe]
    const schlauch = (r, n = 22) => {
      const g = new T.BufferGeometry(),
        p = [],
        c = [],
        ix = [];
      const kv = new T.CatmullRomCurve3(r.map((q) => new T.Vector3(q[2], q[0], q[1])), false, "centripetal"),
        kh = new T.CatmullRomCurve3(r.map((q) => new T.Vector3(q[3], q[0], q[1])), false, "centripetal"),
        N = (r.length - 1) * 5;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          A = kv.getPoint(t),
          B = kh.getPoint(t),
          tg = kv.getTangent(t),
          l = Math.hypot(tg.y, tg.z) || 1,
          ny = tg.z / l,
          nz = -tg.y / l,
          q = t * (r.length - 1),
          j = Math.min(r.length - 2, Math.floor(q));
        const ck = F(r[j][4]).lerp(F(r[j + 1][4]), q - j);
        for (let k = 0; k <= n; k++) {
          const w = (k / n) * 2 * Math.PI,
            x = Math.sin(w) * Math.max(0.02, A.x),
            h = Math.cos(w) * Math.max(0.02, B.x);
          p.push(x, A.y + ny * h, A.z + nz * h);
          c.push(ck.r, ck.g, ck.b);
        }
      }
      for (let i = 0; i < N; i++)
        for (let k = 0; k < n; k++) {
          const e = i * (n + 1) + k,
            f = e + n + 1;
          ix.push(e, f, e + 1, e + 1, f, f + 1);
        }
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      return g;
    };
    const feder = (schiller) => {
      const m = bar.mat("#fff", { vertexColors: true, roughness: 0.78, envMapIntensity: 0.6, side: T.DoubleSide });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM = position;");
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vM;\n" + RAUSCH)
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            vec2 fq = vec2(atan(vM.x, vM.y - 7.) * 5., vM.z * 1.5 - vM.y * .6); fq.y += mod(floor(fq.x), 2.) * .5; vec2 fr = fract(fq) - .5;
            float sch = smoothstep(.2, .5, length(fr * vec2(1., .9) + vec2(0., .12))); diffuseColor.rgb *= (.93 + .13 * (1. - sch)) * (.86 + .28 * n3(vM * vec3(3.5, 3.5, 1.4)));`,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
            ${schiller ? "float sw = 1. - abs(dot(normal, normalize(vViewPosition))), hz = smoothstep(9.2, 10.4, vM.y) * (1. - smoothstep(12.6, 13.6, vM.y)); totalEmissiveRadiance += hz * .16 * mix(vec3(.02, .42, .22), vec3(.42, .06, .40), smoothstep(.25, .7, sw + .18 * n3(vM * 4.)));" : ""}`,
          );
      };
      m.customProgramCacheKey = () => "feder" + !!schiller;
      return m;
    };
    const add = (g, m, p = o) => {
      const q = new T.Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      p.add(q);
      return q;
    };
    const leib = feder(1),
      G1 = "#8b93a3",
      G2 = "#a3aab6",
      D = "#555c6b",
      H = "#3e5a5c";
    add(schlauch([[6.1, -8.2, 0.05, 0.05, G1], [6.2, -7, 1.3, 0.8, G1], [6.5, -4.6, 2.7, 2.2, G2], [6.8, -1.8, 3.6, 3.4, G2], [7.2, 1, 3.8, 3.9, G1], [8.5, 3.2, 3.1, 3.5, "#7d7f93"], [10.3, 4.3, 2.2, 2.4, H], [12, 4.7, 1.55, 1.7, H], [13, 4.9, 1.3, 1.4, D]]), leib); // prettier-ignore
    const kopf = new T.Group();
    o.add(kopf);
    o.kopf = kopf;
    add(schlauch([[11.4, 4.5, 1.2, 1.3, H], [12.6, 4.9, 1.5, 1.6, D], [13.7, 5.3, 1.62, 1.6, D], [14.5, 5.9, 1.35, 1.2, D], [14.7, 6.5, 0.05, 0.05, D]]), leib, kopf); // prettier-ignore
    const horn = bar.mat("#3a3230", { roughness: 0.45 }),
      rot = bar.mat("#b8483a", { roughness: 0.6 }),
      kug = new T.SphereGeometry(1, 14, 10),
      put = (m, x, y, z, a1, b1, c1, p = kopf) => {
        const q = add(kug, m, p);
        q.position.set(x, y, z);
        q.scale.set(a1, b1, c1);
        return q;
      };
    const schnabel = add(new T.ConeGeometry(0.5, 2.3, 12), horn, kopf);
    schnabel.position.set(0, 13.3, 7.7);
    schnabel.rotation.x = Math.PI / 2 + 0.16;
    schnabel.scale.x = 0.8;
    put(bar.mat("#e9e4dc", { roughness: 0.7 }), 0, 13.75, 7.05, 0.5, 0.34, 0.62); // Wachshaut
    for (const x of [-1, 1]) {
      put(bar.mat("#d9d2c8", { roughness: 0.8 }), x * 1.38, 13.75, 5.95, 0.3, 0.52, 0.52);
      put(bar.mat("#e2661c", { roughness: 0.12, envMapIntensity: 1.6 }), x * 1.5, 13.75, 5.98, 0.24, 0.4, 0.4);
      put(bar.mat("#050403", { roughness: 0.05, envMapIntensity: 2 }), x * 1.63, 13.75, 6, 0.14, 0.22, 0.22);
    }
    // Beine mit Zehen
    const bein = [-1, 1].map((x) => {
      const b = new T.Group();
      b.position.set(x * 1.45, 4, 0.4);
      o.add(b);
      const l = add(new T.CylinderGeometry(0.34, 0.28, 3.8, 10), rot, b);
      l.position.y = -1.9;
      for (const w of [-0.5, 0, 0.5, Math.PI]) {
        const z = add(new T.CylinderGeometry(0.12, 0.25, 2.1, 8), rot, b);
        z.rotation.set(Math.PI / 2, w, 0, "YXZ");
        z.position.set(Math.sin(w) * 1.05, -3.8, Math.cos(w) * 1.05);
      }
      return b;
    });
    // Flügel und Schwanz: einzelne gewölbte Federn
    const f = new T.PlaneGeometry(1, 1, 4, 10),
      fp = f.attributes.position,
      dunkel = (c0, c1) => {
        const g = f.clone(),
          c = [];
        for (let i = 0; i < fp.count; i++) {
          const v = fp.getY(i) + 0.5,
            q = F(c0).lerp(F(c1), v > 0.72 ? 1 : v * 0.35);
          c.push(q.r, q.g, q.b);
          g.attributes.position.setXYZ(i, fp.getX(i) * Math.pow(Math.max(0.02, 1 - Math.pow(v, 6)), 0.5) * (0.7 + 0.3 * Math.sin(v * 3)), -0.1 * Math.pow(fp.getX(i) * 2, 2), v);
        }
        g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
        g.computeVertexNormals();
        return g;
      },
      fg = dunkel(G2, "#4a505e"),
      fd = dunkel("#7b8392", "#2f343f"),
      fm = bar.mat("#fff", { vertexColors: true, roughness: 0.75, envMapIntensity: 0.5, side: T.DoubleSide });
    const schwanz = new T.Group();
    schwanz.position.set(0, 6.3, -6.4);
    o.add(schwanz);
    const sf = Array.from({ length: 9 }, (_, i) => {
      const q = add(fd, fm, schwanz);
      q.scale.set(2, 1, 7.6);
      q.position.y = i * 0.03;
      q.w = (i - 4) / 4;
      return q;
    });
    // Angelegte Flügel: glatte Schale über der Flanke, hinten die dunklen Handschwingen
    const schale = bar.mat("#fff", { vertexColors: true, roughness: 0.76, envMapIntensity: 0.55 });
    schale.onBeforeCompile = leib.onBeforeCompile;
    const zu = [-1, 1].map((x) => {
      const g = schlauch([[8.6, 4.4, 0.05, 0.05, G1], [8.4, 3.6, 0.75, 1.7, G1], [7.9, 1.4, 1.05, 2.8, G2], [7.3, -1.6, 1.05, 2.9, G2], [6.9, -2.4, 1.05, 2.8, "#343a46"], [6.8, -3.1, 1, 2.6, G2], [6.5, -4.6, 0.9, 2.1, G2], [6.4, -5.2, 0.85, 1.9, "#343a46"], [6.2, -6.2, 0.7, 1.5, "#4a505e"], [5.9, -8.4, 0.4, 0.8, "#2f343f"], [5.8, -10, 0.05, 0.05, "#2f343f"]]), // prettier-ignore
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i),
          y = p.getY(i);
        p.setX(i, p.getX(i) + x * (3.15 - 0.022 * (z - 1) * (z - 1) - 0.09 * Math.pow(Math.max(0, y - 7), 2)));
      }
      g.computeVertexNormals();
      return add(g, schale);
    });
    const flug = [-1, 1].map((x) => {
      const g = new T.Group();
      g.position.set(x * 2.7, 8.6, 2.4);
      g.x = x;
      o.add(g);
      g.f = Array.from({ length: 22 }, (_, i) => {
        const q = add(i < 13 ? fd : fg, fm, g);
        q.u = i < 13 ? i / 12 : (i - 13) / 8;
        q.deck = i >= 13;
        return q;
      });
      return g;
    });
    o.stellung = (k, t) => {
      const s = Math.sin(t * 34);
      sf.forEach((q) => (q.rotation.set(0.1, Math.PI + q.w * (0.16 + 0.5 * k), q.w * 0.12, "YXZ")));
      bein.forEach((b) => (b.rotation.x = k * 1.3));
      zu.forEach((q) => (q.visible = !k));
      flug.forEach((g) => {
        g.visible = !!k;
        g.rotation.set(k * 0.15, 0, g.x * (k ? 0.15 + s * 0.85 : 0), "YXZ");
        g.f.forEach((q, i) => {
          // u = 0 an der Schulter, 1 an der Spitze. Zusammengelegt liegen alle Federn nach hinten am Körper
          const u = q.u,
            L = q.deck ? 3.6 : 5.6 + 4.2 * u,
            zx = g.x * (0.55 + 0.5 * Math.sin(u * 2.4)),
            zy = -0.7 - u * 0.5 + (q.deck ? 0.35 : 0),
            zz = -1.6 - u * 2.6 + (q.deck ? 1.8 : 0),
            ax = g.x * u * (q.deck ? 11 : 12.5),
            az = -0.4 - u * u * 1.5 + (q.deck ? 0.8 : 0);
          q.position.set(zx + (ax - zx) * k, zy + (0.1 - zy) * k + (g.x * ax > 5 ? k * s * -0.12 * u * 4 : 0), zz + (az - zz) * k);
          q.scale.set(q.deck ? 2.3 : 1.9, 1, L + k * u * 2.5);
          q.rotation.set(-0.12 * (1 - k), Math.PI + g.x * (-0.08 * (1 - k) - k * (q.deck ? 0.2 : 0.1 + u * 1.15)), g.x * (1 - k) * (-1.05 + 0.25 * u) , "YXZ");
        });
      });
    };
    o.stellung(0, 0);
    return o;
  }
  /* Einsturz: Quader mit Masse, Drehträgheit, Reibung und Stößen. Kontakte entstehen an Punkten auf den Kanten.
     k = [{ p, v, w, q, ruht }], halb = halbe Maße, platte(x, z) = Höhe des Untergrunds dort, laut(Stärke) */
  function einsturz(k, halb, platte, laut) {
    const [hx, hy, hz] = halb,
      J = [3 / (hy * hy + hz * hz), 3 / (hx * hx + hz * hz), 3 / (hx * hx + hy * hy)],
      PT = [];
    for (const x of [-1, -0.34, 0.34, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) PT.push([x * hx, y * hy, z * hz]);
    const weit = 2 * Math.hypot(hx, hy, hz);
    k.forEach((b) => ((b.P = [b.p.x, b.p.y, b.p.z]), (b.V = [b.v.x, b.v.y, b.v.z]), (b.W = [b.w.x, b.w.y, b.w.z]), (b.M = new Float64Array(9)), (b.zt = 0)));
    const dreh = (b) => {
      const { x, y, z, w } = b.q,
        M = b.M;
      M[0] = 1 - 2 * (y * y + z * z), M[1] = 2 * (x * y - z * w), M[2] = 2 * (x * z + y * w); // prettier-ignore
      M[3] = 2 * (x * y + z * w), M[4] = 1 - 2 * (x * x + z * z), M[5] = 2 * (y * z - x * w); // prettier-ignore
      M[6] = 2 * (x * z - y * w), M[7] = 2 * (y * z + x * w), M[8] = 1 - 2 * (x * x + y * y); // prettier-ignore
    };
    k.forEach(dreh);
    // Drehwirkung: Trägheit in Weltrichtung angewandt auf r × n
    const wirk = (b, r, n) => {
      const M = b.M,
        a = r[1] * n[2] - r[2] * n[1],
        c = r[2] * n[0] - r[0] * n[2],
        d = r[0] * n[1] - r[1] * n[0],
        u = (M[0] * a + M[3] * c + M[6] * d) * J[0],
        v = (M[1] * a + M[4] * c + M[7] * d) * J[1],
        w = (M[2] * a + M[5] * c + M[8] * d) * J[2],
        o = [M[0] * u + M[1] * v + M[2] * w, M[3] * u + M[4] * v + M[5] * w, M[6] * u + M[7] * v + M[8] * w];
      return [o, 1 + o[0] * a + o[1] * c + o[2] * d];
    };
    const tempo = (b, r, i) => b.V[i] + b.W[(i + 1) % 3] * r[(i + 2) % 3] - b.W[(i + 2) % 3] * r[(i + 1) % 3];
    const stoss = (b, i, n, I, s) => {
      for (let j = 0; j < 3; j++) (b.V[j] += n[j] * i * s), (b.W[j] += I[j] * i * s);
    };
    function kontakt(C, A, B, x, y, z, n, tief) {
      const ra = [x - A.P[0], y - A.P[1], z - A.P[2]],
        rb = B && [x - B.P[0], y - B.P[1], z - B.P[2]];
      let vn = 0;
      for (let i = 0; i < 3; i++) vn += (tempo(A, ra, i) - (B ? tempo(B, rb, i) : 0)) * n[i];
      if (vn < -45) {
        A.ruht = false;
        A.zt = 0;
        if (B) (B.ruht = false), (B.zt = 0);
        laut(-vn);
      }
      const t1 = Math.abs(n[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0],
        d = t1[0] * n[0] + t1[1] * n[1];
      for (let i = 0; i < 3; i++) t1[i] -= n[i] * d;
      const l = Math.hypot(...t1);
      for (let i = 0; i < 3; i++) t1[i] /= l;
      const t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
      C.push({ A, B, ra, rb, ax: [n, t1, t2].map((q) => ({ n: q, s: 0 })), bias: Math.min(90, Math.max(0, tief - 0.1) * 45) + (vn < -60 ? -vn * 0.18 : 0) });
    }
    function schritt(h) {
      const C = [];
      for (const b of k) if (!b.ruht) b.V[1] -= 1635 * h;
      for (let i = 0; i < k.length; i++) {
        const A = k[i];
        // Untergrund
        if (!A.ruht && A.P[1] < platte(A.P[0], A.P[2]) + weit / 2 + 3)
          for (const q of PT) {
            const M = A.M,
              x = A.P[0] + M[0] * q[0] + M[1] * q[1] + M[2] * q[2],
              y = A.P[1] + M[3] * q[0] + M[4] * q[1] + M[5] * q[2],
              z = A.P[2] + M[6] * q[0] + M[7] * q[1] + M[8] * q[2],
              g = platte(x, z);
            if (y < g && y > g - 9) kontakt(C, A, null, x, y, z, [0, 1, 0], g - y);
          }
        for (let j = 0; j < k.length; j++) {
          const B = k[j];
          if (i == j || (A.ruht && B.ruht)) continue;
          const dx = A.P[0] - B.P[0],
            dy = A.P[1] - B.P[1],
            dz = A.P[2] - B.P[2];
          if (dx * dx + dy * dy + dz * dz > weit * weit) continue;
          const M = A.M,
            N = B.M;
          for (const q of PT) {
            const x = dx + M[0] * q[0] + M[1] * q[1] + M[2] * q[2],
              y = dy + M[3] * q[0] + M[4] * q[1] + M[5] * q[2],
              z = dz + M[6] * q[0] + M[7] * q[1] + M[8] * q[2],
              u = N[0] * x + N[3] * y + N[6] * z,
              v = N[1] * x + N[4] * y + N[7] * z,
              w = N[2] * x + N[5] * y + N[8] * z,
              a = hx - Math.abs(u),
              b = hy - Math.abs(v),
              c = hz - Math.abs(w);
            if (a < 0 || b < 0 || c < 0) continue;
            const e = b <= a && b <= c ? 1 : c <= a ? 2 : 0,
              s = (e == 1 ? v : e ? w : u) < 0 ? -1 : 1;
            kontakt(C, A, B, x + B.P[0], y + B.P[1], z + B.P[2], [N[e] * s, N[3 + e] * s, N[6 + e] * s], e == 1 ? b : e ? c : a);
          }
        }
      }
      for (const c of C)
        for (const q of c.ax) {
          [q.IA, q.ka] = c.A.ruht ? [null, 0] : wirk(c.A, c.ra, q.n);
          [q.IB, q.kb] = !c.B || c.B.ruht ? [null, 0] : wirk(c.B, c.rb, q.n);
          q.k = q.ka + q.kb;
        }
      for (let it = 0; it < 7; it++)
        for (const c of C)
          for (let e = 0; e < 3; e++) {
            const q = c.ax[e];
            if (!q.k) continue;
            let v = 0;
            for (let i = 0; i < 3; i++) v += (tempo(c.A, c.ra, i) - (c.B ? tempo(c.B, c.rb, i) : 0)) * q.n[i];
            const g = 0.3 * c.ax[0].s,
              alt = q.s;
            q.s = e ? Math.max(-g, Math.min(g, alt - v / q.k)) : Math.max(0, alt + (c.bias - v) / q.k);
            const d = q.s - alt;
            if (q.IA) stoss(c.A, d, q.n, q.IA, 1);
            if (q.IB) stoss(c.B, d, q.n, q.IB, -1);
          }
      for (const b of k) {
        if (b.ruht) continue;
        const { V, W, q } = b,
          s = Math.hypot(...V) + 8 * Math.hypot(...W);
        b.zt = s < 9 ? b.zt + h : 0;
        if (b.zt > 0.35) {
          b.ruht = true;
          V.fill(0);
          W.fill(0);
          continue;
        }
        for (let i = 0; i < 3; i++) (b.P[i] += V[i] * h), (V[i] *= 1 - 0.1 * h), (W[i] *= 1 - 0.8 * h);
        const { x, y, z, w } = q,
          f = h / 2;
        q.set(x + f * (W[0] * w + W[1] * z - W[2] * y), y + f * (W[1] * w + W[2] * x - W[0] * z), z + f * (W[2] * w + W[0] * y - W[1] * x), w - f * (W[0] * x + W[1] * y + W[2] * z)).normalize();
        dreh(b);
      }
    }
    return (dt) => {
      if (k.every((b) => b.ruht)) return false;
      const n = Math.max(1, Math.min(6, Math.round(dt * 240)));
      for (let i = 0; i < n; i++) schritt(Math.min(dt / n, 1 / 200));
      k.forEach((b) => b.p.set(...b.P));
      return true;
    };
  }
  return { seidel, holz, taube, einsturz };
})();
