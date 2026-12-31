/* Bar: Raum, Tisch, Matte, Flaschen, Korken. Liefert alles, was das Spiel bewegt.
   Leistung: Der Raum ist zu wenigen Netzen verschmolzen, sein Licht steckt in den Eckpunktfarben (backe()).
   Echte Lichter gibt es nur für Tisch und Figuren: Lampe mit Schatten, Himmelslicht, bis zu zwei Randlichter.
   setQ(0 hoch | 1 mittel | 2 niedrig), puff(x, y, z, art, stärke) siehe unten. */
function makeBar(T, W) {
  const cv = document.getElementById("c"),
    rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  rd.outputEncoding = T.sRGBEncoding;
  rd.toneMapping = T.ACESFilmicToneMapping;
  rd.toneMappingExposure = 1.0;
  rd.shadowMap.enabled = true;
  rd.shadowMap.type = T.PCFSoftShadowMap;
  rd.shadowMap.autoUpdate = false;
  const sn = new T.Scene(),
    cam = new T.PerspectiveCamera(50, 1, 3, 1600),
    V = (x, y, z) => new T.Vector3(x, y, z),
    lin = (c) => new T.Color(c).convertSRGBToLinear(),
    PI = Math.PI;
  const put = (geo, m, x, y, z, p, sh) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = !!sh;
    o.receiveShadow = true;
    (p || sn).add(o);
    return o;
  };
  const box = (a, b, c, i, j, k) => new T.BoxGeometry(a, b, c, i, j, k),
    cyl = (a, b, h, n, o) => new T.CylinderGeometry(a, b, h, n, 1, o),
    mat = (c, q) => new T.MeshStandardMaterial({ color: lin(c), roughness: 0.7, envMapIntensity: 0.5, ...q }),
    lathe = (p, n) =>
      new T.LatheGeometry(
        p.map((q) => new T.Vector2(q[0], q[1])),
        n || 48,
      );
  // Umgebung für Spiegelungen: schwarzer Raum (r128 löscht es.background beim Rechnen ohnehin), schmale helle Flächen geben klare Reflexe
  const es = new T.Scene();
  [
    [-16, 60, 8, 28, 2, 20, "#ffe6c4", 9],
    [-70, 14, -34, 2, 60, 7, "#ffe2bd", 11],
    [-70, 14, -18, 2, 60, 7, "#ffe2bd", 11],
    [70, 20, 14, 2, 64, 12, "#b9ccff", 4],
    [40, 16, 70, 10, 50, 2, "#ffd9b0", 3.5],
    [-34, 18, 70, 8, 50, 2, "#dfe6ff", 2.5],
    [0, 5, -80, 120, 10, 2, "#ffb070", 1.8],
    [0, -50, 0, 200, 2, 200, "#3a2416", 1],
  ].forEach(([x, y, z, a, b, c, k, i]) => {
    const m = new T.Mesh(box(a, b, c), new T.MeshBasicMaterial({ color: lin(k).multiplyScalar(i) }));
    m.position.set(x, y, z);
    es.add(m);
  });
  const envGo = () => {
    const g = new T.PMREMGenerator(rd);
    sn.environment = g.fromScene(es, 0.02).texture;
    g.dispose();
  };
  envGo();
  sn.background = lin("#0d0807");
  sn.fog = new T.Fog(lin("#120b08"), 330, 1100);
  // Licht
  const sun = new T.SpotLight("#ffe8cc", 1.2, 900, 0.56, 0.85, 0);
  sun.position.set(-70, 330, 40);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 160;
  sun.shadow.camera.far = 500;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.4;
  sun.shadow.radius = 3;
  sn.add(sun, sun.target);
  const hemi = new T.HemisphereLight("#fff0e0", "#54392a", 0.42),
    rim = [
      ["#9db8ff", 0.42, -150, 38, -120],
      ["#ffb27a", 0.34, 170, 34, 60],
    ].map(([c, i, x, y, z]) => {
      const l = new T.DirectionalLight(c, i);
      l.position.set(x, y, z);
      return l;
    });
  sn.add(hemi, ...rim);
  // Texturen
  const aniso = rd.capabilities.getMaxAnisotropy(),
    tex = (w, h, f, rx, ry, data) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      f(c.getContext("2d"), w, h);
      const q = new T.CanvasTexture(c);
      if (!data) q.encoding = T.sRGBEncoding;
      q.wrapS = q.wrapT = T.RepeatWrapping;
      q.repeat.set(rx || 1, ry || 1);
      q.anisotropy = Math.min(8, aniso);
      return q;
    };
  let sd = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  function planks(g, w, h, n, base, seed, bump) {
    sd = seed;
    for (let i = 0; i < n; i++) {
      const b = w / n,
        x = i * b;
      g.save();
      g.beginPath();
      g.rect(x, 0, b, h);
      g.clip();
      g.fillStyle = bump ? "#9a9a9a" : base;
      g.fillRect(x, 0, b, h);
      const t = rnd();
      if (!bump) {
        g.fillStyle = t < 0.5 ? `rgba(25,8,0,${t * 0.5})` : `rgba(255,200,130,${(t - 0.5) * 0.22})`;
        g.fillRect(x, 0, b, h);
      }
      for (let j = 0; j < 70; j++) {
        const u = x + rnd() * b,
          a = (rnd() - 0.5) * b * 0.22,
          d = rnd() < 0.75;
        g.strokeStyle = bump
          ? `rgba(0,0,0,${0.05 + rnd() * 0.16})`
          : d
            ? `rgba(38,14,3,${0.05 + rnd() * 0.17})`
            : `rgba(255,205,140,${0.03 + rnd() * 0.07})`;
        g.lineWidth = b * (0.003 + rnd() * rnd() * 0.022);
        g.beginPath();
        g.moveTo(u, -5);
        g.bezierCurveTo(u + a, h * 0.3, u - a, h * 0.65, u + a * 0.6, h + 5);
        g.stroke();
      }
      if (rnd() < 0.7) {
        const u = x + b * (0.25 + rnd() * 0.5),
          y = rnd() * h;
        for (let k = 6; k > 0; k--) {
          g.strokeStyle = bump ? "rgba(0,0,0,.12)" : `rgba(35,12,2,${0.1 + (6 - k) * 0.05})`;
          g.lineWidth = b * 0.012;
          g.beginPath();
          g.ellipse(u, y, b * 0.017 * k, b * 0.045 * k, 0, 0, 7);
          g.stroke();
        }
      }
      g.restore();
      g.fillStyle = bump ? "#111" : "rgba(12,4,0,.75)";
      g.fillRect(x - b * 0.008, 0, b * 0.016, h);
    }
  }
  // Verschmelzen: add() sammelt Teile je Gruppe, flush() macht daraus ein Netz
  const grp = {},
    e_ = new T.Euler(),
    q_ = new T.Quaternion(),
    m_ = new T.Matrix4(),
    add = (key, geo, col, x, y, z, rx, ry, rz) => {
      m_.compose(V(x, y, z), q_.setFromEuler(e_.set(rx || 0, ry || 0, rz || 0)), V(1, 1, 1));
      geo.applyMatrix4(m_);
      (grp[key] = grp[key] || []).push([geo, Array.isArray(col) ? col : lin(col).toArray()]);
    },
    flush = (key, m, light) => {
      let n = 0,
        k = 0;
      grp[key].forEach(([g]) => {
        n += g.attributes.position.count;
        k += g.index ? g.index.count : g.attributes.position.count;
      });
      const P = new Float32Array(n * 3),
        N = new Float32Array(n * 3),
        U = new Float32Array(n * 2),
        C = new Float32Array(n * 3),
        I = n > 65535 ? new Uint32Array(k) : new Uint16Array(k);
      let v = 0,
        i = 0;
      grp[key].forEach(([g, c]) => {
        const p = g.attributes.position,
          a = p.count;
        P.set(p.array, v * 3);
        N.set(g.attributes.normal.array, v * 3);
        U.set(g.attributes.uv.array, v * 2);
        for (let j = 0; j < a; j++) {
          const s = light ? light(P, N, (v + j) * 3) : [1, 1, 1];
          for (let o = 0; o < 3; o++) C[(v + j) * 3 + o] = c[o] * s[o];
        }
        const L = g.index ? g.index.count : a;
        for (let j = 0; j < L; j++) I[i++] = v + (g.index ? g.index.array[j] : j);
        v += a;
      });
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(P, 3));
      g.setAttribute("normal", new T.BufferAttribute(N, 3));
      g.setAttribute("uv", new T.BufferAttribute(U, 2));
      g.setAttribute("color", new T.BufferAttribute(C, 3));
      g.setIndex(new T.BufferAttribute(I, 1));
      const o = new T.Mesh(g, m);
      o.matrixAutoUpdate = false;
      sn.add(o);
      delete grp[key];
      return o;
    };
  // Raumlicht zum Einbacken: Lampen als [Farbe, Stärke, Reichweite, x, y, z]
  const FL = -125,
    LT = [
      ["#ffb873", 1.0, 250, -120, 160, -480],
      ["#ffb873", 1.0, 250, 120, 160, -480],
      ["#ff6a44", 0.7, 230, -210, 125, 505],
      ["#ff6a44", 0.5, 210, 0, 250, -500],
      ["#ffdcae", 1.0, 190, 90, 190, 500],
      ["#7f9ce0", 0.7, 230, -330, 115, -160],
      ["#7f9ce0", 0.7, 230, -330, 115, 60],
      ...[
        [-170, -380],
        [0, -380],
        [170, -380],
        [-150, 300],
        [170, 300],
      ].map(([x, z]) => ["#ffc487", 1.05, 300, x, 138, z]),
      ["#ffe2c0", 0.55, 420, 0, 150, 0],
    ].map(([c, i, r, x, y, z]) => [lin(c).multiplyScalar(i).toArray(), r, x, y, z]),
    smooth = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
    backe = (P, N, i) => {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2],
        o = [0.19, 0.145, 0.125];
      LT.forEach(([c, r, a, b, d]) => {
        const u = a - x,
          v = b - y,
          w = d - z,
          l = Math.hypot(u, v, w) + 1e-3;
        if (l > r) return;
        const k = Math.pow(1 - l / r, 1.6) * (0.12 + 0.88 * Math.max(0, (u * N[i] + v * N[i + 1] + w * N[i + 2]) / l));
        for (let j = 0; j < 3; j++) o[j] += c[j] * k;
      });
      let s = 0.6 + 0.4 * smooth(FL, FL + 70, y); // Ecken am Boden dunkler
      if (y < FL + 1) {
        const q = Math.max(Math.abs(x) - W.TX, Math.abs(z) - W.TZ - 40);
        s = 0.25 + 0.75 * smooth(-30, 90, q);
      }
      return o.map((c) => c * s * 1.7);
    };
  // Hintergrundmaterial: ohne Lichtrechnung, Textur über den Mip-Versatz leicht unscharf
  const bgs = [],
    weich = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        "#ifdef USE_MAP\ndiffuseColor *= mapTexelToLinear(texture2D(map, vUv, 1.3));\n#endif",
      );
    },
    bg = (q) => {
      const m = new T.MeshBasicMaterial({ vertexColors: true, ...q });
      m.onBeforeCompile = weich;
      bgs.push(m);
      return m;
    };
  // Raum
  const fg = new T.PlaneGeometry(1100, 1300, 40, 48);
  add("floor", fg, "#fff", 0, FL, 0, -PI / 2);
  flush("floor", bg({ map: tex(1024, 1024, (g, w, h) => planks(g, w, h, 6, "#5b3a24", 11), 5, 5) }), backe);
  const bricks = (g, w, h, bump) => {
    sd = 5;
    g.fillStyle = bump ? "#222" : "#37221a";
    g.fillRect(0, 0, w, h);
    const bw = w / 8,
      bh = h / 16;
    for (let y = 0; y < 16; y++)
      for (let x = -1; x < 8; x++) {
        const q = rnd();
        g.fillStyle = bump
          ? `rgb(${(150 + q * 70) | 0},${(150 + q * 70) | 0},${(150 + q * 70) | 0})`
          : `rgb(${(98 + q * 48) | 0},${(46 + q * 24) | 0},${(32 + q * 16) | 0})`;
        g.fillRect(x * bw + ((y % 2) * bw) / 2 + 4, y * bh + 4, bw - 8, bh - 8);
        for (let j = 0; j < 5; j++) {
          g.fillStyle = `rgba(0,0,0,${rnd() * 0.16})`;
          g.fillRect(x * bw + ((y % 2) * bw) / 2 + 4 + rnd() * bw * 0.8, y * bh + 4 + rnd() * bh * 0.7, bw * 0.16, bh * 0.2);
        }
      }
  };
  const PAN = "#fff",
    TRIM = "#52301c",
    BRASS = "#d9a441",
    STEEL = "#cfc6ba",
    BLACK = "#15100d";
  [
    [0, -560, 0, 1100],
    [0, 560, PI, 1100],
    [-400, 0, PI / 2, 1300],
    [400, 0, -PI / 2, 1300],
  ].forEach(([x, z, r, w]) => {
    add("wall", new T.PlaneGeometry(w, 520, 30, 14), "#fff", x, FL + 260, z, 0, r);
    add("pan", box(w, 120, 5, 30, 4, 1), PAN, x * 0.994, FL + 60, z * 0.994, 0, r);
    add("flat", box(w, 6, 10, 30, 1, 1), TRIM, x * 0.992, FL + 121, z * 0.992, 0, r);
  });
  // Tresen und Regal hinter Rot
  add("pan", box(560, 178, 60, 24, 6, 2), PAN, 0, FL + 89, -400);
  add("flat", box(580, 8, 78, 24, 1, 3), TRIM, 0, FL + 181, -396);
  add("metal", cyl(2.4, 2.4, 560, 10), BRASS, 0, FL + 26, -362, 0, 0, PI / 2);
  for (let i = 0; i < 8; i++) add("flat", box(56, 120, 3, 2, 3, 1), TRIM, -245 + i * 70, FL + 92, -369);
  add("flat", box(500, 230, 4, 16, 8, 1), "#24130c", 0, 170, -552);
  const gb = [],
    hue = ["#2d5a33", "#6b3413", "#9c7026", "#5c1c22", "#27505f", "#a89f8b", "#33190a"],
    hell = (c, k) => lin(c).multiplyScalar(k).toArray();
  [84, 138, 192].forEach((y, k) => {
    add("flat", box(500, 4, 30, 16, 1, 2), TRIM, 0, y, -536);
    add("glow", box(490, 1.2, 1.2), hell("#ffca7a", 1.1), 0, y - 3, -522);
    for (let i = 0; i < 32; i++)
      gb.push([
        -238 + i * 15.3 + (((i * 7) % 5) - 2),
        y + 2,
        -538 + (((i * 3) % 5) - 2) * 2,
        0.66 + ((i * 13 + k * 7) % 6) * 0.05,
        hue[(i * 5 + k * 3 + (i >> 2)) % 7],
      ]);
  });
  // Regalflaschen: Glanz und dunkle Ränder als Eckpunktfarbe
  const bgeo = lathe(
      [
        [5.6, 0],
        [6, 2],
        [6, 24],
        [2.4, 33],
        [2.2, 42],
        [0, 42],
      ],
      14,
    ),
    bm = new T.Matrix4();
  {
    const p = bgeo.attributes.position,
      c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)),
        k = 0.22 + 0.5 * Math.max(0, Math.cos(a)) ** 2 + 1.5 * Math.max(0, Math.cos(a + 0.7)) ** 24 + (0.3 * p.getY(i)) / 42;
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    bgeo.setAttribute("color", new T.BufferAttribute(c, 3));
  }
  const bi = new T.InstancedMesh(bgeo, bg({}), gb.length);
  gb.forEach(([x, y, z, k, c], i) => {
    bm.makeScale(k, k, k);
    bm.setPosition(x, y, z);
    bi.setMatrixAt(i, bm);
    bi.setColorAt(i, lin(c));
  });
  bi.frustumCulled = false;
  sn.add(bi);
  [-150, 150].forEach((x) => {
    add("metal", cyl(4, 5, 36, 16), BRASS, x, 75, -396);
    add("metal", cyl(3, 3, 36, 12), BRASS, x, 92, -396, 0, 0, PI / 2);
    [-12, 0, 12].forEach((d) => {
      add("flat", cyl(1.6, 1.1, 15, 8), BLACK, x + d, 103, -388);
      add("metal", cyl(1, 1, 10, 8), BRASS, x + d, 87, -388);
    });
  });
  // Neonschild
  const neon = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  neon.map = tex(1024, 384, (g, w, h) => {
    const go = () => {
      g.clearRect(0, 0, w, h);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.font = '150px "Lilita One",Impact,sans-serif';
      [
        [46, "#ff3b1f", 5],
        [20, "#ff6a3a", 7],
        [0, "#ffe9dc", 3.5],
      ].forEach(([b, c, l]) => {
        g.shadowBlur = b;
        g.shadowColor = c;
        g.strokeStyle = c;
        g.lineWidth = l;
        g.strokeText("Deckelflug", w / 2, h / 2 - 20);
        g.beginPath();
        g.moveTo(180, 300);
        g.quadraticCurveTo(512, 345, 844, 300);
        g.stroke();
      });
    };
    go();
    if (document.fonts)
      document.fonts
        .load('150px "Lilita One"')
        .then(() => {
          go();
          neon.map.needsUpdate = true;
        })
        .catch(() => {});
  });
  add("neon", new T.PlaneGeometry(190, 71), "#fff", -210, 125, 553, 0, PI);
  add("neon", new T.PlaneGeometry(190, 71), "#fff", 0, 255, -546);
  flush("neon", neon);
  // Rückwand: Dartscheibe, Bilder, Fenster
  const dart = tex(256, 256, (g) => {
    const c = 128;
    g.fillStyle = "#14100e";
    g.fillRect(0, 0, 256, 256);
    const ring = (r, a, b) => {
      for (let i = 0; i < 20; i++) {
        g.fillStyle = i % 2 ? a : b;
        g.beginPath();
        g.moveTo(c, c);
        g.arc(c, c, r, ((i - 0.5) * PI) / 10, ((i + 0.5) * PI) / 10);
        g.fill();
      }
    };
    ring(100, "#8d1f22", "#1f5a34");
    ring(94, "#e3d3ad", "#191412");
    ring(62, "#8d1f22", "#1f5a34");
    ring(56, "#e3d3ad", "#191412");
    g.fillStyle = "#1f5a34";
    g.beginPath();
    g.arc(c, c, 9, 0, 7);
    g.fill();
    g.fillStyle = "#8d1f22";
    g.beginPath();
    g.arc(c, c, 4, 0, 7);
    g.fill();
  });
  add("dart", new T.CircleGeometry(38, 40), "#fff", 90, 120, 548.6, 0, PI);
  flush("dart", bg({ map: dart }), backe);
  add("flat", cyl(39.5, 39.5, 6, 40), BLACK, 90, 120, 552, -PI / 2);
  [
    [210, 130, 60, 84, "#28414a"],
    [285, 125, 50, 66, "#6b3f1f"],
    [0, 140, 46, 60, "#51342b"],
  ].forEach(([x, y, w, h, c]) => {
    add("flat", box(w + 7, h + 7, 4), TRIM, x, y, 555);
    add("flat", box(w, h, 5), c, x, y, 554);
  });
  [-160, 60].forEach((z) => {
    add("flat", box(6, 150, 110), TRIM, -396, 110, z);
    add("moon", box(7, 138, 98), hell("#1b2f58", 1), -396, 110, z);
    add("flat", box(8, 138, 3), TRIM, -395, 110, z);
    add("flat", box(8, 3, 98), TRIM, -395, 110, z);
  });
  flush("moon", new T.MeshBasicMaterial({ vertexColors: true, fog: false }));
  // Hängelampen, Lichterkette. Lichthöfe und Partikel teilen sich einen Billboard-Shader.
  const quads = (n, additive) => {
    const g = new T.InstancedBufferGeometry(),
      p = new T.PlaneGeometry(1, 1);
    g.index = p.index;
    g.setAttribute("position", p.attributes.position);
    g.setAttribute("uv", p.attributes.uv);
    const a = { ip: 3, ic: 4, is: 2 }; // Ort; Farbe+Deckkraft; Größe, Phase (Höfe) bzw. deckend (Partikel)
    for (const k in a) g.setAttribute(k, (a[k] = new T.InstancedBufferAttribute(new Float32Array(n * a[k]), a[k])));
    const m = new T.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uK: { value: 1 } },
        defines: additive ? { HOF: 1 } : {},
        vertexShader: `attribute vec3 ip; attribute vec4 ic; attribute vec2 is; uniform float uT; uniform float uK; varying vec2 vU; varying vec4 vC; varying float vS;
          void main(){ vU = uv * 2. - 1.; vC = ic; vS = is.y; vec4 p = modelViewMatrix * vec4(ip, 1.); p.xy += position.xy * is.x;
          #ifdef HOF
            vC.a *= uK * (is.y > 0. ? .75 + .25 * sin(uT * 2.2 + is.y) : 1.); vS = 0.;
          #endif
          gl_Position = projectionMatrix * p; }`,
        fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vS;
          void main(){ float d = length(vU); if (d > 1.) discard;
          #ifdef HOF
            float f = pow(1. - d, 2.4) * .55 + smoothstep(.2, 0., d) * .6;
          #else
            float f = smoothstep(1., .35, d);
          #endif
          f *= vC.a; gl_FragColor = vec4(vC.rgb * f, f * vS); }`,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
      }),
      o = new T.Mesh(g, m);
    g.instanceCount = n;
    o.frustumCulled = false;
    sn.add(o);
    return { o, m, ...a };
  };
  const hof = [],
    fairy = []; // früher einzelne Sprites; das Funkeln rechnet jetzt der Shader
  [
    [-170, -380],
    [0, -380],
    [170, -380],
    [-150, 300],
    [170, 300],
  ].forEach(([x, z]) => {
    const p = [
      [18, 0],
      [5, 14],
      [3, 16],
    ];
    add("flat", lathe(p, 24), "#23382f", x, 150, z);
    add("glow", lathe([[17.4, 0], [4.4, 13]], 24), hell("#ffc98a", 0.5), x, 150, z); // prettier-ignore
    add("flat", cyl(0.5, 0.5, 240, 5), BLACK, x, 285, z);
    add("glow", new T.SphereGeometry(5, 12, 8), hell("#fff0c8", 1.7), x, 152, z);
    hof.push([x, 149, z, 84, 0]);
  });
  for (let i = 0; i <= 30; i++) {
    const u = i / 30,
      x = -280 + 560 * u,
      y = 52 - Math.abs(Math.sin(u * PI * 5)) * 12;
    add("glow", new T.SphereGeometry(1.2, 6, 4), hell("#ffe2b0", 1.5), x, y, -357);
    hof.push([x, y, -356, 15, 1 + i * 1.7]);
  }
  const hofe = quads(hof.length, 1);
  hof.forEach(([x, y, z, k, f], i) => {
    hofe.ip.setXYZ(i, x, y, z);
    hofe.ic.setXYZW(i, 1, 0.72, 0.4, 0.8);
    hofe.is.setXY(i, k, f);
  });
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  flush("glow", glow);
  flush("wall", bg({ map: tex(1024, 1024, (g, w, h) => bricks(g, w, h), 5, 2.4) }), backe);
  flush("pan", bg({ map: tex(512, 512, (g, w, h) => planks(g, w, h, 5, "#4a2c1b", 23), 7, 1) }), backe);
  // Hocker
  const stool = (x, z, y, fern) => {
    add(
      fern ? "flat" : "matt",
      lathe(
        [
          [20, -2],
          [20, 3],
          [18, 5],
          [0, 5],
        ].map(([a, b]) => [a, b]),
        28,
      ),
      "#4b1c19",
      x,
      y,
      z,
    );
    add("metal", cyl(19.6, 19.6, 1.6, 28), BRASS, x, y - 2.6, z);
    add("metal", cyl(2.6, 2.6, y - FL - 4, 10), STEEL, x, (y + FL) / 2, z);
    add(
      "metal",
      lathe(
        [
          [18, 0],
          [17, 1],
          [4, 3],
          [0, 3],
        ],
        24,
      ),
      STEEL,
      x,
      FL,
      z,
    );
  };
  [
    [-220, -330],
    [-125, -322],
    [125, -322],
    [220, -330],
  ].forEach((q) => stool(...q, FL + 118, 1));
  flush("flat", bg({}), backe);
  const metal = mat("#fff", { vertexColors: true, metalness: 1, roughness: 0.3, envMapIntensity: 0.75 });
  flush("metal", metal, (P, N, i) => Array(3).fill(P[i + 1] < -60 ? 0.35 : 0.8));
  // Tisch
  const sh = (w, h, r) => {
    const q = new T.Shape(),
      a = w / 2,
      b = h / 2;
    q.moveTo(-a + r, -b);
    q.lineTo(a - r, -b);
    q.quadraticCurveTo(a, -b, a, -b + r);
    q.lineTo(a, b - r);
    q.quadraticCurveTo(a, b, a - r, b);
    q.lineTo(-a + r, b);
    q.quadraticCurveTo(-a, b, -a, b - r);
    q.lineTo(-a, -b + r);
    q.quadraticCurveTo(-a, -b, -a + r, -b);
    return q;
  };
  const ringe = (g, w, h) => {
      // Abdrücke von Gläsern im Lack
      sd = 31;
      for (let i = 0; i < 7; i++) {
        const x = rnd() * w,
          y = rnd() * h,
          a = rnd() * 6;
        g.strokeStyle = `rgba(30,10,0,${0.1 + rnd() * 0.12})`;
        g.lineWidth = 5 + rnd() * 5;
        g.beginPath();
        g.ellipse(x, y, 42, 42 * ((h / w) * (W.TX / W.TZ)), 0, a, a + 3.5 + rnd() * 2.6);
        g.stroke();
      }
    },
    wmap = (b) => {
      const f = (g, w, h) => {
          planks(g, w, h, 5, "#6d4227", 77, b);
          if (!b) ringe(g, w, h);
        },
        q = tex(b ? 512 : 1024, b ? 1024 : 2048, f, 1 / (W.TX * 2), 1 / (W.TZ * 2), b);
      q.offset.set(0.5, 0.5);
      return q;
    },
    wood = mat("#fff", { map: wmap(), bumpMap: wmap(1), bumpScale: 0.22, roughness: 0.5, envMapIntensity: 0.5 });
  const tt = put(new T.ShapeGeometry(sh(W.TX * 2, W.TZ * 2, 5), 8), wood, 0, W.TY, 0);
  tt.rotation.x = -PI / 2;
  const SIDE = "#4e2d18",
    ex = new T.ExtrudeGeometry(sh(W.TX * 2 - 1, W.TZ * 2 - 1, 5), { depth: 5, bevelSize: 0.5, bevelThickness: 0.8, bevelSegments: 4 });
  add("matt", ex, SIDE, 0, W.TY - 0.85, 0, PI / 2);
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([a, b]) => add("matt", box(9, 118, 9), SIDE, a * (W.TX - 9), FL + 59, b * (W.TZ - 10)));
  add("matt", box(W.TX * 2 - 24, 9, 4), SIDE, 0, -12, W.TZ - 10);
  add("matt", box(W.TX * 2 - 24, 9, 4), SIDE, 0, -12, 10 - W.TZ);
  // Gummikante der Matte: umlaufend etwas breiter, liegt auf dem Tisch
  add("gummi", box(W.HX * 2 + 1.1, 0.5, W.HZ * 2 + 1.1), "#0b1512", 0, W.TY + 0.25, 0);
  add("gummi", box(W.HX * 2 + 0.3, 0.7, W.HZ * 2 + 0.3), "#14251f", 0, -0.37, 0);
  const tb = flush("matt", mat("#fff", { vertexColors: true, roughness: 0.5, envMapIntensity: 0.4 }));
  tb.castShadow = tb.receiveShadow = true;
  // Hocker am Tisch: eigene Netze, damit sie mit dem Tisch verschwinden können
  stool(0, 160, -64);
  stool(0, -160, -64);
  const hk = [flush("matt", tb.material), flush("metal", metal, (P, N, i) => Array(3).fill(P[i + 1] < -60 ? 0.35 : 0.8))];
  hk[0].castShadow = hk[0].receiveShadow = true;
  // Große Runde bringt ihren eigenen Tisch mit; r = Radius, den die Lampe ausleuchten soll
  const tisch = (an, r) => {
    tt.visible = tb.visible = hk[0].visible = hk[1].visible = an;
    sun.angle = an ? 0.56 : Math.min(1.05, Math.atan((r * 1.35 + 40) / 330));
    sun.shadow.normalBias = [0.4, 0.7, 0.9][Q] * (an ? 1 : sun.angle / 0.56);
    fr = 0;
  };
  const gu = flush("gummi", mat("#fff", { vertexColors: true, roughness: 0.5, envMapIntensity: 0.4 }));
  gu.receiveShadow = true;
  // Matte (eigenes Design): zwei Zielseiten mit Ringen
  const mc = document.createElement("canvas"),
    PX = 11;
  mc.width = W.HX * 2 * PX;
  mc.height = W.HZ * 2 * PX;
  const mg = mc.getContext("2d");
  mg.scale(PX, PX);
  mg.translate(W.HX, W.HZ);
  function mat2d() {
    const g = mg,
      CR = "#efe2c6",
      DK = "#12302a",
      f = (n) => n + 'px "Lilita One",Impact,sans-serif',
      c = (x, y, r) => {
        g.beginPath();
        g.arc(x, y, r, 0, 7);
      },
      crown = (r) => {
        g.beginPath();
        for (let i = 0; i <= 420; i++) {
          const a = (i / 420) * PI * 2,
            q = W.edge(r, a);
          g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        g.closePath();
      };
    g.fillStyle = "#153a30";
    g.fillRect(-W.HX, -W.HZ, W.HX * 2, W.HZ * 2);
    let v = g.createRadialGradient(0, 0, 20, 0, 0, 118);
    v.addColorStop(0, "rgba(50,110,88,.2)");
    v.addColorStop(0.6, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,.34)");
    g.fillStyle = v;
    g.fillRect(-W.HX, -W.HZ, W.HX * 2, W.HZ * 2);
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Mittellinie, für den Schriftzug unterbrochen
    g.strokeStyle = CR;
    g.globalAlpha = 0.3;
    g.lineWidth = 0.5;
    g.beginPath();
    for (const k of [-1, 1]) {
      g.moveTo(k * 11, 0);
      g.lineTo(k * (W.HX - 4), 0);
    }
    g.stroke();
    g.globalAlpha = 1;
    for (const s of [0, 1]) {
      g.save();
      if (s) g.rotate(PI);
      // Ablagebögen der Ecken zuerst, damit die Felder darüberliegen
      [-1, 1].forEach((k) => {
        g.fillStyle = "#efe2c60f";
        c(k * W.HX, W.HZ, W.CR);
        g.fill();
        g.strokeStyle = CR;
        g.globalAlpha = 0.8;
        g.lineWidth = 0.5;
        g.setLineDash([2, 1.5]);
        g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
      });
      g.translate(0, W.GZ);
      g.save();
      g.shadowColor = "rgba(0,0,0,.5)";
      g.shadowBlur = 1.6 * PX;
      g.fillStyle = "#000";
      crown(W.RINGS[0][0]);
      g.fill();
      g.restore();
      W.RINGS.forEach(([r, col]) => {
        g.fillStyle = col;
        crown(r);
        g.fill();
        v = g.createRadialGradient(0, 0, r * 0.55, 0, 0, r * 1.05); // gedruckte Tiefe zum Rand
        v.addColorStop(0, "rgba(60,20,0,0)");
        v.addColorStop(1, "rgba(60,20,0,.26)");
        g.fillStyle = v;
        g.fill();
        g.strokeStyle = CR;
        g.lineWidth = 0.6;
        g.stroke();
      });
      g.fillStyle = CR;
      g.beginPath();
      g.ellipse(0, 0, 6, 7.5, 0, 0, 7);
      g.fill();
      g.strokeStyle = "#6e1b13";
      g.lineWidth = 0.8;
      g.stroke();
      // Zahlen: in Blickrichtung gestreckt wie Straßenmarkierungen, aufrecht für den Schützen gegenüber
      g.rotate(PI);
      const zahl = (t, x, y, n, col) => {
        g.save();
        g.translate(x, y);
        g.scale(1, 1.45);
        g.font = f(n);
        g.fillStyle = col;
        g.fillText(t, 0, n * 0.03);
        g.restore();
      };
      zahl("+1", 0, 0, 6.2, "#6e1b13");
      zahl("3", 0, 10.4, 4, "#fff3da");
      zahl("2", 0, 18, 6.6, DK);
      zahl("1", 0, 28.4, 7.4, DK);
      for (const k of [-1, 1]) {
        zahl("2", k * 14.6, 10.6, 5, DK);
        zahl("1", k * 23, 17, 5.8, DK);
      }
      g.restore();
    }
    g.save();
    g.rotate(-PI / 2);
    g.font = f(13);
    g.fillStyle = "rgba(0,0,0,.4)";
    g.fillText("Deckelflug", 0.35, 0.35);
    g.fillStyle = CR;
    g.fillText("Deckelflug", 0, 0);
    g.restore();
    // Rand: dunkle Kante, Goldlinie, Naht
    g.strokeStyle = "rgba(5,16,13,.75)";
    g.lineWidth = 1.6;
    g.strokeRect(-W.HX + 0.6, -W.HZ + 0.6, W.HX * 2 - 1.2, W.HZ * 2 - 1.2);
    g.strokeStyle = "#b9853a";
    g.lineWidth = 0.6;
    g.strokeRect(-W.HX + 2.3, -W.HZ + 2.3, W.HX * 2 - 4.6, W.HZ * 2 - 4.6);
    g.strokeStyle = "#7d9a86";
    g.lineWidth = 0.26;
    g.setLineDash([1, 0.6]);
    g.strokeRect(-W.HX + 1.35, -W.HZ + 1.35, W.HX * 2 - 2.7, W.HZ * 2 - 2.7);
    g.setLineDash([]);
  }
  mat2d();
  const mt = new T.CanvasTexture(mc);
  mt.encoding = T.sRGBEncoding;
  mt.anisotropy = aniso;
  if (document.fonts)
    document.fonts
      .load('9px "Lilita One"')
      .then(() => {
        mat2d();
        mt.needsUpdate = true;
      })
      .catch(() => {});
  // Gewebe: RG Neigung, B Höhe (Leinwandbindung), A weiches Rauschen für Pfützen
  const webe = (() => {
    const n = 256,
      d = new Uint8Array(n * n * 4),
      h = new Float32Array(n * n),
      w = (i) => (i + n) % n;
    sd = 91;
    const o = [...Array(26)].map(() => [1 + ((rnd() * 4) | 0), 1 + ((rnd() * 4) | 0), rnd() * 6.3, rnd() < 0.5 ? -1 : 1]);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = (x / 8) | 0,
          b = (y / 8) | 0,
          u = Math.sin(((x % 8) + 0.5) * (PI / 8)),
          v = Math.sin(((y % 8) + 0.5) * (PI / 8));
        h[y * n + x] = ((a + b) % 2 ? u * (0.55 + 0.45 * v) : v * (0.55 + 0.45 * u)) + (rnd() - 0.5) * 0.25;
      }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        let s = 0;
        o.forEach(([a, b, p, k]) => (s += Math.sin(((x * a + k * y * b) / n) * PI * 2 + p)));
        d[i * 4] = 128 + (h[y * n + w(x - 1)] - h[y * n + w(x + 1)]) * 70;
        d[i * 4 + 1] = 128 + (h[w(y - 1) * n + x] - h[w(y + 1) * n + x]) * 70;
        d[i * 4 + 2] = Math.max(0, Math.min(255, h[i] * 220));
        d[i * 4 + 3] = Math.max(0, Math.min(255, 128 + s * 22));
      }
    const q = new T.DataTexture(d, n, n, T.RGBAFormat);
    q.wrapS = q.wrapT = T.RepeatWrapping;
    q.magFilter = T.LinearFilter;
    q.minFilter = T.LinearMipmapLinearFilter;
    q.generateMipmaps = true;
    q.anisotropy = Math.min(4, aniso);
    q.needsUpdate = true;
    return q;
  })();
  const uN = { value: 0 }, // Nässe 0..1
    uA = { value: 1 }, // Raumhelligkeit für durchscheinendes Glas
    mm = mat("#fff", { map: mt, roughness: 0.86, envMapIntensity: 0.35 });
  mm.onBeforeCompile = (s) => {
    s.uniforms.uN = uN;
    s.uniforms.uW = { value: webe };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uN; uniform sampler2D uW;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 mp = vUv * vec2(${(W.HX * 2).toFixed(1)}, ${(W.HZ * 2).toFixed(1)});
        vec4 gw = texture2D(uW, mp / 16.);
        float pf = uN * smoothstep(.4, .74, texture2D(uW, mp / 74.).a * .8 + texture2D(uW, mp / 23.).a * .2);
        diffuseColor.rgb *= (.86 + .24 * gw.b) * (1. - .3 * uN - .08 * pf);`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .4, uN), .1, pf);")
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nvec2 nw = (gw.rg - .5) * (1. - pf) * .7; normal = normalize(normal + (viewMatrix * vec4(nw.x, 0., -nw.y, 0.)).xyz);",
      );
  };
  const mp = put(new T.PlaneGeometry(W.HX * 2, W.HZ * 2), mm, 0, 0, 0);
  mp.rotation.x = -PI / 2;
  // Tropfen auf der nassen Matte
  const tr = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 5, 0, PI * 2, 0, PI / 2),
    mat("#dfeaf0", { transparent: true, opacity: 0.32, roughness: 0.03, envMapIntensity: 2.2, depthWrite: false }),
    90,
  );
  sd = 47;
  for (let i = 0; i < 90; i++) {
    const r = 0.35 + rnd() * rnd() * 1.5;
    bm.makeScale(r * (0.8 + rnd() * 0.5), r * 0.42, r * (0.8 + rnd() * 0.5));
    bm.setPosition((rnd() - 0.5) * (W.HX * 2 - 6), 0.02, (rnd() - 0.5) * (W.HZ * 2 - 6));
    tr.setMatrixAt(i, bm);
  }
  tr.frustumCulled = false;
  tr.visible = false;
  sn.add(tr);
  // Kontaktschatten: weiche Flecken unter allem, was auf dem Tisch steht [Objekt, Radius, Stärke]
  const blobs = [],
    BM = 72,
    bl = (() => {
      const g = new T.InstancedBufferGeometry(),
        p = new T.PlaneGeometry(2, 2),
        a = new T.InstancedBufferAttribute(new Float32Array(BM * 3), 3),
        b = new T.InstancedBufferAttribute(new Float32Array(BM * 2), 2);
      g.index = p.index;
      g.setAttribute("position", p.attributes.position);
      g.setAttribute("ip", a);
      g.setAttribute("ir", b);
      const o = new T.Mesh(
        g,
        new T.ShaderMaterial({
          vertexShader: `attribute vec3 ip; attribute vec2 ir; varying vec2 vU; varying float vA;
            void main(){ vU = position.xy; vA = ir.y; gl_Position = projectionMatrix * viewMatrix * vec4(ip + vec3(position.x, 0., -position.y) * ir.x, 1.); }`,
          fragmentShader: `varying vec2 vU; varying float vA; void main(){ float d = 1. - length(vU); if (d < 0.) discard; gl_FragColor = vec4(.02, .01, .005, vA * d * d * (3. - 2. * d)); }`,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        }),
      );
      o.frustumCulled = false;
      o.renderOrder = -1;
      sn.add(o);
      return { o, g, a, b };
    })();
  let eben = false; // andere Spiele: eine Fläche auf Höhe 0 statt der Matte
  const matte = (an) => {
    eben = !an;
    mp.visible = gu.visible = an;
  };
  const schatten = () => {
    let n = 0;
    for (let i = blobs.length - 1; i >= 0; i--) {
      const [o, r, k] = blobs[i];
      if (!o.parent) {
        blobs.splice(i, 1); // vom Spiel entfernt
        continue;
      }
      if (!o.visible || n >= BM) continue;
      const e = o.matrixWorld.elements,
        x = e[12],
        z = e[14],
        on = eben || (Math.abs(x) < W.HX && Math.abs(z) < W.HZ),
        y = on ? 0 : W.TY,
        h = Math.max(0, e[13] - y);
      if ((!on && (Math.abs(x) > W.TX || Math.abs(z) > W.TZ)) || e[13] < y - 1 || h > 24) continue;
      bl.a.setXYZ(n, x, y + 0.035, z);
      bl.b.setXY(n++, r * (1 + h * 0.05), k * (1 - h / 24) ** 2);
    }
    bl.g.instanceCount = n;
    bl.o.visible = n > 0;
    bl.a.needsUpdate = bl.b.needsUpdate = true;
  };
  // Flaschen: ein Netz je Flasche, Füllstand, Schaum und Etikett rechnet der Shader
  const lab = tex(1024, 256, (g) => {
    g.fillStyle = "#efe3c8";
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#7d1d14";
    g.fillRect(0, 0, 1024, 20);
    g.fillRect(0, 236, 1024, 20);
    for (const x of [256, 768]) {
      g.fillStyle = "#17362f";
      g.beginPath();
      g.ellipse(x, 128, 150, 84, 0, 0, 7);
      g.fill();
      g.strokeStyle = "#d98f2b";
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = "#efe3c8";
      g.font = "700 54px Georgia,serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("HELLES", x, 118);
      g.font = "26px Georgia,serif";
      g.fillText("Hausbräu", x, 164);
    }
  });
  const GP = "uniform float uA; varying vec3 vO; varying float vH;",
    GO = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );",
    // Reflexe und flache Blickwinkel decken stärker als der Rest des Glases
    glanz = (k) =>
      `float gf = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      float gs = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.4));
      gl_FragColor = vec4(outgoingLight, clamp(max(diffuseColor.a + gf * ${k}, gs), 0., 1.));`,
    fgeo = lathe(
      [
        [5.2, 0.1],
        [5.8, 0.5],
        [6.05, 1.4],
        [6.05, 5.5],
        [6.05, 17.5],
        [6, 22.5],
        [5.7, 24.6],
        [4.9, 26.8],
        [3.4, 30],
        [2.5, 32.6],
        [2.15, 35.5],
        [2.05, 39.6],
        [2.5, 39.8],
        [2.6, 40.4],
        [2.45, 41],
        [2.45, 41.8],
        [2.2, 42],
        [1.7, 42],
        [1.6, 38],
      ],
      40,
    ),
    flasche = (uF) => {
      const m = mat("#fff", { map: lab, transparent: true, roughness: 0.05, envMapIntensity: 0.95 });
      m.onBeforeCompile = (s) => {
        s.uniforms.uF = uF;
        s.uniforms.uA = uA;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uF; varying vec3 vO; varying float vH;")
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvO = position; vH = uF < 0. ? 99. : dot(mat3(modelMatrix) * vec3(position.x, position.y - uF, position.z), vec3(0., 1., 0.));",
          );
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\n" + GP)
          .replace(
            "#include <map_fragment>",
            `float et = step(5.5, vO.y) * step(vO.y, 17.5);
            vec3 pap = mapTexelToLinear(texture2D(map, vec2(vUv.x - .14, (vO.y - 5.5) / 12.))).rgb;
            float voll = smoothstep(.12, -.12, vH), schaum = smoothstep(1.5, 1.2, vH) * (1. - voll);
            vec3 gl = mix(vec3(.03, .011, .003), vec3(.02, .006, .001), voll); gl = mix(gl, vec3(.22, .11, .035), schaum);
            diffuseColor = vec4(mix(gl, pap, et), max(et, mix(mix(.66, .97, voll), .93, schaum)));`,
          )
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .75, et);")
          .replace(
            "#include <emissivemap_fragment>",
            `float dl = saturate(dot(normal, normalize(vViewPosition)));
            totalEmissiveRadiance += (1. - et) * uA * mix(vec3(.035, .011, .002) * (1. - dl), vec3(.075, .019, .001) * dl * dl * dl * (.55 + .45 * smoothstep(0., 26., vO.y)), voll);`,
          )
          .replace(GO, glanz(".35"));
      };
      return m;
    };
  function bottle(p) {
    const b = new T.Group(),
      uF = { value: 0 };
    (p || sn).add(b);
    put(fgeo, flasche(uF), 0, 0, 0, b, 1).renderOrder = 1;
    blobs.push([b, 11, 0.7]);
    b.t = 9;
    b.w = 0;
    b.ax = V(1, 0, 0);
    b.fill = (k) => (uF.value = k > 0.02 ? 0.8 + k * 25.5 : -1);
    b.fill(1);
    return b;
  }
  // Kronkorken
  const R = W.R,
    capGeo = (() => {
      const p = [
          [0, 1.86],
          [0.5, 1.86],
          [0.72, 1.8],
          [0.84, 1.58],
          [0.9, 1.1],
          [1, 0.06],
          [0.95, 0],
          [0.84, 0.5],
          [0.78, 1.35],
          [0.6, 1.6],
          [0, 1.6],
        ],
        geo = lathe(
          p.map((q) => [q[0] * R, q[1]]),
          126,
        ),
        a = geo.attributes.position,
        u = geo.attributes.uv;
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i);
        u.setXY(i, 0.5 + x / R / 2.12, 0.5 - z / R / 2.12);
        if (y < 1.55) {
          const q = 1 + 0.055 * (1 - y / 1.6) * Math.cos(Math.atan2(z, x) * 21);
          a.setX(i, x * q);
          a.setZ(i, z * q);
        }
      }
      geo.computeVertexNormals();
      return geo;
    })();
  const capMat = ["#2458c4", "#b3263a"].map(
    (col) =>
      new T.MeshStandardMaterial({
        metalness: 0.82,
        roughness: 0.3,
        envMapIntensity: 1.35,
        map: tex(256, 256, (g) => {
          g.fillStyle = col;
          g.fillRect(0, 0, 256, 256);
          g.strokeStyle = "#f7ead0";
          g.lineWidth = 6;
          g.beginPath();
          g.arc(128, 128, 82, 0, 7);
          g.stroke();
          g.fillStyle = "#f7ead0";
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i * PI) / 5 - PI / 2,
              r = i % 2 ? 24 : 58;
            g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
          }
          g.fill();
          g.strokeStyle = "rgba(0,0,0,.25)";
          g.lineWidth = 14;
          g.beginPath();
          g.arc(128, 128, 116, 0, 7);
          g.stroke();
        }),
      }),
  );
  const cap = (k) => {
    const m = put(capGeo, capMat[k], 0, 0, 0, null, 1);
    blobs.push([m, 6.2, 0.62]);
    return m;
  };
  // Hindernisse
  const og = { glas: new T.Group() },
    klar = (s) => {
      s.fragmentShader = s.fragmentShader.replace(GO, glanz(".6"));
    },
    trink = mat("#eef4f2", { roughness: 0.04, transparent: true, opacity: 0.12, side: T.DoubleSide, envMapIntensity: 1.5, depthWrite: false });
  trink.onBeforeCompile = klar;
  put(
    lathe([
      [0, 0.15],
      [4.2, 0.15],
      [5, 9.6],
      [4.7, 9.6],
      [4, 1.5],
      [0, 1.5],
    ]),
    trink,
    0,
    0,
    0,
    og.glas,
    1,
  ).renderOrder = 1;
  put(
    lathe([
      [3.9, 1.6],
      [4.35, 6.4],
      [0, 6.4],
    ]),
    mat("#6d1710", { roughness: 0.1, envMapIntensity: 0.8 }),
    0,
    0,
    0,
    og.glas,
  );
  sn.add(og.glas);
  blobs.push([og.glas, 8.5, 0.6]);
  // Bierpfütze: flache Kuppe mit Glanz, Schaumbläschen am Rand
  const pr = (a) => 13 * (1 + 0.07 * Math.sin(a * 3) + 0.05 * Math.cos(a * 5) + 0.02 * Math.sin(a * 11));
  {
    const n = 72,
      ri = [0, 0.2, 0.4, 0.6, 0.8, 0.93, 1, 1.025],
      hi = [0.3, 0.3, 0.3, 0.3, 0.27, 0.2, 0.08, 0],
      g = new T.PlaneGeometry(1, 1, n, ri.length - 1),
      p = g.attributes.position;
    for (let j = 0; j < ri.length; j++)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * PI * 2,
          r = pr(a) * ri[j];
        p.setXYZ(j * (n + 1) + i, Math.cos(a) * r, Math.sin(a) * r, hi[j]);
      }
    g.computeVertexNormals();
    const no = g.attributes.normal; // leichte Wellen, sonst spiegelt die Fläche nur eine Farbe
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i);
      no.setXY(i, no.getX(i) + 0.1 * Math.sin(x * 0.5 + y * 0.22), no.getY(i) + 0.1 * Math.cos(y * 0.45 - x * 0.18));
    }
    add("nass", g, "#7d4406", 0, 0, 0);
    sd = 63;
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 0.5 + ((rnd() * 5) | 0) * 1.3,
        r = pr(a) * (0.97 - rnd() * rnd() * 0.3),
        k = 0.16 + rnd() * 0.4;
      add("nass", new T.SphereGeometry(k, 7, 4), hell("#fff0d2", 1.4), Math.cos(a) * r, Math.sin(a) * r, 0.22);
    }
  }
  const bier = mat("#fff", { vertexColors: true, roughness: 0.03, transparent: true, opacity: 0.5, envMapIntensity: 1.7 });
  bier.onBeforeCompile = klar;
  og.nass = flush("nass", bier);
  og.nass.matrixAutoUpdate = true;
  og.nass.receiveShadow = true;
  og.nass.position.y = 0.02;
  og.nass.rotation.x = -PI / 2;
  og.deckel = put(
    new T.CylinderGeometry(10, 10, 0.35, 64),
    mat("#fff", {
        roughness: 0.95,
        map: tex(512, 512, (g) => {
          g.fillStyle = "#e6d6b4";
          g.fillRect(0, 0, 512, 512);
          g.strokeStyle = "#7d1d14";
          g.lineWidth = 12;
          for (const q of [232, 206]) {
            g.beginPath();
            g.arc(256, 256, q, 0, 7);
            g.stroke();
          }
          g.fillStyle = "#7d1d14";
          g.textAlign = "center";
          g.font = "700 78px Georgia,serif";
          g.fillText("HELLES", 256, 270);
          g.font = "40px Georgia,serif";
          g.fillText("Hausbräu", 256, 330);
          g.strokeStyle = "rgba(90,50,10,.25)";
          g.lineWidth = 16;
          g.beginPath();
          g.arc(300, 230, 130, 0.4, 5.2);
          g.stroke();
        }),
      }),
    0,
    0.18,
    0,
  );
  og.deckel.geometry.clearGroups();
  for (let i = 0; i < 130; i++) og.deckel.geometry.attributes.uv.setXY(i, 0.5, 0.01); // Rand: Pappfarbe
  og.deckel.rotation.y = 0.6;
  // Zielpunkte: das Spiel bewegt Platzhalter, gezeichnet wird ein Instanznetz (Deckkraft als Größe)
  const dg = new T.CircleGeometry(0.8, 16);
  dg.rotateX(-PI / 2);
  const di = new T.InstancedMesh(dg, new T.MeshBasicMaterial({ color: lin("#fff3d8"), transparent: true, opacity: 0.85, depthWrite: false }), 24),
    dots = [...Array(10)].map(() => {
      const o = new T.Object3D();
      o.visible = false;
      o.material = { opacity: 1 };
      return o;
    });
  di.frustumCulled = false;
  sn.add(di);
  const punkte = () => {
    let n = 0;
    dots.forEach((o) => {
      if (!o.visible || n >= 24) return;
      const k = (0.6 + 0.7 * o.material.opacity) * o.scale.x;
      bm.makeScale(k, 1, k);
      bm.setPosition(o.position);
      di.setMatrixAt(n++, bm);
    });
    di.count = n;
    di.visible = n > 0;
    if (n) di.instanceMatrix.needsUpdate = true;
  };
  const texImg = (url, srgb) => {
    const im = new Image(),
      q = new T.Texture(im);
    im.onload = () => {
      q.needsUpdate = true;
    };
    im.src = url;
    q.flipY = false;
    if (srgb) q.encoding = T.sRGBEncoding;
    q.anisotropy = 4;
    return q;
  };
  /* Partikel: puff(x, y, z, art, stärke = 1)
     art "funke" Korken trifft Korken/Flasche, "bier" Spritzer (Flasche getroffen, Pfütze, nasse Matte),
     "splitter" braune Glassplitter, "staub" Aufschlag auf Holz/Boden. stärke 0.3 bis 2 skaliert Menge und Tempo. */
  const PN = 64,
    pq = quads(PN),
    pz = [...Array(PN)].map(() => ({ l: 0 })),
    ART = {
      funke: { n: 7, v: 70, up: 45, g: 260, l: 0.32, s: 0.7, c: [1, 0.82, 0.5], a: 1, d: 0 },
      bier: { n: 9, v: 34, up: 60, g: 300, l: 0.6, s: 1.1, c: [0.85, 0.55, 0.18], a: 0.85, d: 0.9 },
      splitter: { n: 8, v: 45, up: 60, g: 300, l: 0.6, s: 0.9, c: [0.32, 0.15, 0.05], a: 1, d: 1 },
      staub: { n: 5, v: 16, up: 8, g: -4, l: 0.7, s: 5, c: [0.75, 0.66, 0.55], a: 0.2, d: 0.7 },
    };
  let pi = 0,
    ruhig = false;
  pq.o.visible = false;
  pq.o.renderOrder = 5;
  function puff(x, y, z, art, k = 1) {
    const q = ART[art] || ART.funke,
      n = Math.max(1, Math.round(q.n * Math.min(2, k) * (ruhig ? 0.4 : 1) * (Q == 2 ? 0.6 : 1)));
    for (let i = 0; i < n; i++) {
      const p = pz[(pi = (pi + 1) % PN)],
        a = Math.random() * PI * 2,
        v = q.v * (0.4 + Math.random() * 0.6) * (0.6 + 0.4 * k);
      p.q = q;
      p.x = x;
      p.y = y;
      p.z = z;
      p.u = Math.cos(a) * v;
      p.w = Math.sin(a) * v;
      p.v = q.up * (0.4 + Math.random() * 0.6) * (0.6 + 0.4 * k);
      p.l = p.L = q.l * (0.6 + Math.random() * 0.4);
      p.s = q.s * (0.6 + Math.random() * 0.8);
    }
    pq.o.visible = true;
  }
  function partikel(dt) {
    if (!pq.o.visible) return;
    let on = 0;
    pz.forEach((p, i) => {
      if (p.l <= 0) return pq.is.setX(i, 0);
      p.l -= dt;
      const q = p.q,
        f = Math.max(0, p.l / p.L);
      p.v -= q.g * dt;
      p.x += p.u * dt;
      p.y += p.v * dt;
      p.z += p.w * dt;
      if (p.y < 0.1 && Math.abs(p.x) < W.TX && Math.abs(p.z) < W.TZ && p.y > -4) {
        p.y = 0.1;
        p.v *= -0.25;
        p.u *= 0.5;
        p.w *= 0.5;
      }
      pq.ip.setXYZ(i, p.x, p.y, p.z);
      const h = q.d ? 0.35 + 0.65 * uA.value : 1;
      pq.ic.setXYZW(i, q.c[0] * h, q.c[1] * h, q.c[2] * h, q.a * Math.min(1, f * 2));
      pq.is.setXY(i, p.s * (q.g < 0 ? 1.6 - 0.8 * f : 0.5 + 0.5 * f), q.d);
      on++;
    });
    pq.ip.needsUpdate = pq.ic.needsUpdate = pq.is.needsUpdate = true;
    if (!on) pq.o.visible = false;
  }
  // Qualität: 0 hoch, 1 mittel, 2 niedrig. Die Pixelzahl regelt game.js.
  let Q = 0,
    fr = 0;
  function setQ(q) {
    if (q === Q) return;
    const pcf = q == 2 ? T.PCFShadowMap : T.PCFSoftShadowMap;
    Q = q;
    rim[1].visible = q < 1;
    rim[0].visible = q < 2;
    const s = [2048, 1024, 768][q];
    if (sun.shadow.mapSize.x != s) {
      sun.shadow.mapSize.set(s, s);
      sun.shadow.normalBias = [0.4, 0.7, 0.9][q];
      if (sun.shadow.map) sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    if (rd.shadowMap.type != pcf) {
      rd.shadowMap.type = pcf;
      sn.traverse((o) => o.material && [].concat(o.material).forEach((m) => (m.needsUpdate = true)));
    }
    fr = 0;
  }
  // Läuft vor jedem Bild, nachdem alle Matrizen stehen
  sn.onBeforeRender = () => {
    schatten();
    punkte();
    if (fr++ % (Q + 1) == 0) rd.shadowMap.needsUpdate = true; // Schatten bei wenig Leistung seltener
  };
  // Nach Kontextverlust lädt three.js Netze und Texturen neu, die Spiegelumgebung muss neu gerechnet werden
  cv.addEventListener("webglcontextrestored", () => {
    sun.shadow.map = null;
    neuEnv = true;
    fr = 0;
  });
  // Ereignisse: Licht aus, Wackeltisch, nasse Matte
  const mond = lin("#8fa9ff"),
    glut = lin("#ff5a34"),
    F0 = [sun, hemi, ...rim].map((l) => [l, l.intensity, l.color.clone()]),
    ZD = [
      [0.36, mond],
      [0.3, mond],
      [0.75, mond],
      [0.8, glut],
    ];
  let dk = 0,
    dz = -1,
    neuEnv = false;
  function mood(ev, t, dt, calm) {
    ruhig = !!calm;
    if (neuEnv) envGo();
    neuEnv = false;
    const an = (v, z, k) => {
      v += (z - v) * Math.min(1, dt * k);
      return Math.abs(v - z) < 0.002 ? z : v;
    };
    dk = an(dk, ev == "dunkel" ? 1 : 0, 4);
    uN.value = an(uN.value, ev == "nass" ? 1 : 0, 3);
    tr.visible = uN.value > 0.05;
    tr.material.opacity = 0.32 * uN.value;
    // Der Strom zuckt ab und zu, die Neonschrift flackert
    const z = dk && !calm ? Math.max(0, Math.sin(t * 1.7) - 0.93) * 14 * (Math.sin(t * 43) > -0.2 ? 0.22 : 0) : 0,
      d = Math.max(0, dk - z);
    if (d != dz) {
      dz = d;
      F0.forEach(([l, i, c], j) => {
        l.intensity = i * (1 + (ZD[j][0] - 1) * d);
        l.color.copy(c).lerp(ZD[j][1], d * 0.8);
      });
      uA.value = 1 - d * 0.65;
      bgs.forEach((m) => m.color.setRGB(1 - d * 0.82, 1 - d * 0.76, 1 - d * 0.62));
      glow.color.setScalar(1 - d * 0.9);
      hofe.m.uniforms.uK.value = 1 - d * 0.94;
      sn.traverse((o) => {
        const m = o.material;
        if (!m || m.envMapIntensity === undefined) return;
        if (m.userData.e0 === undefined) m.userData.e0 = m.envMapIntensity;
        m.envMapIntensity = m.userData.e0 * (1 - d * 0.62);
      });
    }
    neon.opacity = dk && !calm && Math.sin(t * 9) + Math.sin(t * 23.7) > 1.55 ? 0.35 : 1;
    if (!calm) hofe.m.uniforms.uT.value = t;
    const w = ev == "wackel" && !calm;
    cam.up.set(w ? Math.sin(t * 2.6) * 0.035 : 0, 1, 0).normalize();
    // Wackeltisch: Lampe pendelt, die Schatten wandern mit
    sun.position.x = an(sun.position.x, w ? -70 + Math.sin(t * 2.6 + 0.6) * 38 : -70, 6);
    partikel(dt);
  }
  return { matte, tisch, mat, put, tex, lathe, planks, trink, lin, mood, T, rd, sn, cam, V, bottle, cap, og, dots, fairy, texImg, FL, puff, setQ, blobs };
}
