/* Bar: Raum, Tisch, Matte, Flaschen, Korken. Liefert alles, was das Spiel bewegt.
   Leistung: Der Raum ist zu wenigen Netzen verschmolzen, sein Licht steckt in den Eckpunktfarben (backe()).
   Echte Lichter gibt es nur für Tisch und Figuren: Lampe mit Schatten, Himmelslicht, bis zu zwei Randlichter.
   setQ(0 hoch | 1 mittel | 2 niedrig), puff(x, y, z, art, stärke) siehe unten. */
function makeBar(T, W) {
  const cv = document.getElementById("c"),
    rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  rd.outputEncoding = T.sRGBEncoding;
  // Tonwertkurve AgX (nach Troy Sobotka, Näherung von Benjamin Wrensch): Helles läuft weich aus, Farben kippen nicht ins Grelle
  T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
    /vec3 CustomToneMapping\([^}]*\}/,
    `vec3 CustomToneMapping(vec3 v) {
      v *= vec3(.96, 1., 1.1); // Weißabgleich: Die Kamera gleicht das Lampenlicht zum Teil aus
      v = mat3(.842479, .0423282, .0423757, .0784336, .8784686, .0784336, .0792237, .0791661, .879143) * v * toneMappingExposure;
      v = (clamp(log2(max(v, 1e-6)), -12.47393, 4.026069) + 12.47393) / 16.5;
      vec3 a = v * v, b = a * a;
      v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
      v = pow(max(v, 0.), vec3(1.2)); // etwas mehr Tiefe
      float l = dot(v, vec3(.2126, .7152, .0722)); v = l + 1.04 * (v - l);
      v = mat3(1.196879, -.0528969, -.0529716, -.0980209, 1.151903, -.0980435, -.0990297, -.0989612, 1.151074) * v;
      v += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; // Rauschen gegen Farbstufen im Dunkeln
      return pow(clamp(v, 0., 1.), vec3(2.2));
    }`,
  );
  rd.toneMapping = T.CustomToneMapping;
  rd.toneMappingExposure = 1.0;
  rd.shadowMap.enabled = true;
  rd.shadowMap.type = T.PCFShadowMap; // weiche Kante über shadow.radius
  rd.shadowMap.autoUpdate = false;
  // Randabdunklung wie bei einem Objektiv: ein stehendes Bild über der Zeichenfläche, kostet keine Rechenzeit im 3D
  const rand = document.createElement("div");
  rand.style.cssText = "position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 75% at 50% 48%,transparent 45%,rgba(6,3,1,.42) 110%)";
  cv.after(rand);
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
  const sun = new T.SpotLight("#fff0dc", 1.5, 900, 0.56, 0.85, 0);
  sun.position.set(-70, 330, 40);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.near = 160;
  sun.shadow.camera.far = 500;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.5;
  sun.shadow.radius = 3.2;
  sn.add(sun, sun.target);
  const hemi = new T.HemisphereLight("#f4ede4", "#4d4137", 0.1),
    rim = [
      ["#c2d0ec", 0.26, -150, 38, -120],
      ["#ffd3a8", 0.26, 170, 34, 60],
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
  function texImg(url, srgb, halb) {
    const im = new Image(),
      q = new T.Texture(im);
    im.onload = () => {
      if (halb && klein) {
        // Handys: halbe Kantenlänge, ein Viertel des Speichers
        const c = document.createElement("canvas");
        c.width = im.width / 2;
        c.height = im.height / 2;
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        q.image = c;
      }
      q.needsUpdate = true;
    };
    q.da = new Promise((ja) => (im.addEventListener("load", ja), im.addEventListener("error", ja)));
    im.src = url;
    q.flipY = false;
    if (srgb) q.encoding = T.sRGBEncoding;
    q.anisotropy = 4;
    return q;
  }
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
  const klein = navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 1000; // Handys bekommen die halbe Kantenlänge
  const holzBild = texImg(`raum/tisch${klein ? "_k" : ""}.webp`, true);
  holzBild.wrapS = holzBild.wrapT = T.MirroredRepeatWrapping;
  holzBild.anisotropy = Math.min(8, aniso);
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
  // Der Raum steht fertig ausgeleuchtet in raum/<name>.bin + .webp: in Blender gebaut und dort das Licht mit Strahlverfolgung
  // in die Texturen gerechnet (tools/blender). Hier kostet er deshalb nur zwei Netze ohne Lichtrechnung.
  const FL = -125,
    TRIM = "#52301c",
    BRASS = "#d9a441",
    STEEL = "#cfc6ba",
    bm = new T.Matrix4(),
    hell = (c, k) => lin(c).multiplyScalar(k).toArray(),
    uD = { value: 1e4 }, // darüber wird der Raum weggelassen: Balken und Decke, wenn die Kamera höher steht
    uR = { value: new T.Color(1, 1, 1) }; // Helligkeit des Raums, für das Ereignis Licht aus
  /* Verdeckung am Boden unter Tisch und Hockern: gerechnet als sichtbarer Anteil der Decke, dazu der Schatten der Lampe und
     die dunklen Ränder um Beine und Füße. r = 0 eckiger Tisch, sonst Halbmesser der großen Runde. Den Raum selbst backt Blender leer. */
  const BZ = 62, // Tischbeine weit innen: Vorn sitzen vier Leute, ihre Knie reichen bis z = ±100
    AO = [128, 224],
    aoD = new Uint8Array(AO[0] * AO[1] * 4),
    aoT = new T.DataTexture(aoD, ...AO, T.RGBAFormat),
    uAO = { value: aoT },
    uAM = { value: new T.Vector2(135, 225) }, // halbe Ausdehnung in Einheiten
    uEnv = { value: null };
  aoT.minFilter = aoT.magFilter = T.LinearFilter;
  function bodenAO(r) {
    const [w, h] = AO,
      m = uAM.value.set(r ? r * 1.75 : 135, r ? r * 1.75 : 225),
      hoehe = W.TY - 7 - FL,
      ecke = (a, b) => {
        a /= hoehe;
        b /= hoehe;
        const p = Math.hypot(1, a),
          q = Math.hypot(1, b);
        return ((a / p) * Math.atan(b / p) + (b / q) * Math.atan(a / q)) / (2 * PI);
      },
      scheibe = (d, R, H) => 0.5 * (1 - (d * d + H * H - R * R) / Math.sqrt((d * d + H * H + R * R) ** 2 - 4 * R * R * d * d)),
      weich = (d, b) => 1 / (1 + Math.exp(d / b)), // d < 0 innen
      L = [-20, 372, 20], // Lampe über dem Tisch in kneipe.py
      f = (L[1] - FL) / (L[1] - W.TY);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = ((i + 0.5) / w - 0.5) * 2 * m.x,
          z = ((j + 0.5) / h - 0.5) * 2 * m.y,
          sx = L[0] + (x - L[0]) / f, // Schatten zurück auf Höhe der Platte
          sz = L[2] + (z - L[2]) / f;
        let k;
        if (r) k = (1 - 0.85 * scheibe(Math.hypot(x, z), r, hoehe)) * (1 - 0.42 * weich(Math.hypot(sx, sz) - r, 3));
        else {
          k = 1 - 0.85 * (ecke(W.TX - x, W.TZ - z) + ecke(W.TX + x, W.TZ - z) + ecke(W.TX - x, W.TZ + z) + ecke(W.TX + x, W.TZ + z));
          k *= 1 - 0.42 * weich(Math.max(Math.abs(sx) - W.TX, Math.abs(sz) - W.TZ), 3);
          const bx = Math.max(0, Math.abs(Math.abs(x) - W.TX + 10) - 3.6),
            bz = Math.max(0, Math.abs(Math.abs(z) - BZ) - 3.6),
            b = Math.hypot(bx, bz),
            d = Math.hypot(Math.abs(x) - 33, Math.abs(z) - 160);
          k *= (1 - 0.7 * Math.exp(-b / 6)) * (1 - 0.35 * Math.exp(-b / 20));
          k *= (1 - 0.6 * scheibe(d, 20, 58)) * (1 - 0.75 * Math.exp(-Math.max(0, d - 17) / 8));
        }
        const rand = Math.min(1, 6 * (1 - Math.max(Math.abs(x) / m.x, Math.abs(z) / m.y)));
        aoD[(j * w + i) * 4] = 255 * (1 + (k - 1) * rand);
      }
    aoT.needsUpdate = true;
  }
  bodenAO(0);
  const bodenGL = `if (vP.y < ${(FL + 0.5).toFixed(1)}) {
      float sp = (vP.x + 520.) / 21., ci = floor(sp), cf = sp - ci, h1 = fract(sin(ci * 12.9898) * 43758.5), h2 = fract(h1 * 57.31);
      float mi = h2 < .17 ? .074 : h2 < .34 ? .24 : h2 < .5 ? .408 : h2 < .67 ? .573 : h2 < .84 ? .741 : .911; // eine der sechs Bohlen im Bild
      vec3 ma = texture2D(uH, vec2(mi + (cf - .5) * .128, vP.z / 268. + h1 * 9.)).rgb;
      float lu = dot(ma, vec3(.3, .55, .15)), fw = fwidth(vP.x), ab = texture2D(uW, vP.xz / 310.).a;
      diffuseColor.rgb *= mix(vec3(1.), pow(ma / vec3(.6, .47, .33), vec3(1.7)), .85) * (.8 + .4 * ab);
      diffuseColor.rgb *= 1. - .75 * (1. - smoothstep(.1, .22 + fw, min(cf, 1. - cf) * 21.)) * min(1., .35 / fw);
      // Spiegelung im Lack: Rundumbild auf die Wände des Raums bezogen, damit Lampen und Fenster an ihrem Platz bleiben
      vec3 bl = normalize(vP - uKam), nb = normalize(vec3((h1 - .5) * .022 + (cf - .5) * .035 + (lu - .45) * .05, 1., (h2 - .5) * .014));
      vec3 rf = reflect(bl, nb); rf.y = max(rf.y, .02);
      vec3 tt = (vec3(520., 392., 640.) * sign(rf) - vP) / rf; float tm = min(tt.x, min(tt.y, tt.z));
      vec3 zi = vP + rf * tm - vec3(0., 50., 0.); zi = normalize(zi);
      vec3 en = texture2DLodEXT(uEnv, vec2(atan(zi.z, zi.x) * .15915494 + .5, asin(clamp(zi.y, -1., 1.)) * .31830989 + .5), 1.5 * (1. - ab) + tm / 700.).rgb;
      diffuseColor.rgb += pow(en, vec3(3.2)) * 12. * uR * (.045 + .7 * pow(1. - max(0., -dot(bl, nb)), 4.)) * smoothstep(.05, .5, lu) * (.6 + .9 * ab);
      vec2 aq = vP.xz / uAM * .5 + .5;
      if (aq == clamp(aq, 0., 1.)) diffuseColor.rgb *= texture2D(uAO, aq).r;
    }`;
  // Kleines Rundumbild für den Boden: erst weichzeichnen, dann mit steiler Kurve in 8 Bit
  function bodenEnv(F, w, h) {
    const W2 = w / 2,
      H2 = h / 2,
      d = new Uint8Array(W2 * H2 * 4);
    for (let y = 0; y < H2; y++)
      for (let x = 0; x < W2; x++)
        for (let k = 0; k < 4; k++) {
          let v = 0,
            g = 0;
          for (let b = -2; b < 4; b++)
            for (let a = -2; a < 4; a++) {
              const q = Math.exp(-((a - 0.5) ** 2 + (b - 0.5) ** 2) / 5);
              v += q * Math.min(12, F[(Math.max(0, Math.min(h - 1, y * 2 + b)) * w + ((x * 2 + a + w) % w)) * 4 + k]);
              g += q;
            }
          d[(y * W2 + x) * 4 + k] = 255 * (v / g / 12) ** (1 / 3.2);
        }
    const q = new T.DataTexture(d, W2, H2, T.RGBAFormat);
    q.wrapS = T.RepeatWrapping;
    q.magFilter = T.LinearFilter;
    q.minFilter = T.LinearMipmapLinearFilter;
    q.generateMipmaps = true;
    q.needsUpdate = true;
    return q;
  }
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
  const raeume = {};
  let hofe = null,
    imRaum = "";
  // Lädt einen Raum (einmal) und zeigt ihn. on(geladen, gesamt) für den Ladebalken
  async function raum(name, on) {
    imRaum = name;
    if (!raeume[name]) raeume[name] = holeRaum(name, on);
    const r = await raeume[name].catch((e) => {
      delete raeume[name];
      throw e;
    });
    for (const k in raeume) raeume[k].then((q) => (q.visible = k == imRaum), () => {}); // prettier-ignore
    if (r.env && imRaum == name) sn.environment = r.env;
    hofe = r.hofe;
    return r;
  }
  // Gegenstück zu eng() in tools/blender/packe.py: n Einträge mit c Werten, gespeichert als Unterschiede in getrennten Bytes
  function weit(ab, s, n, c, gross) {
    const N = n * c,
      b = new Uint8Array(ab, s, N * (gross ? 4 : 2)),
      a = new (gross ? Uint32Array : Uint16Array)(N);
    for (let k = 0; k < c; k++)
      for (let i = 0, v = 0; i < n; i++) {
        const j = k * n + i;
        v += b[j] + (b[N + j] << 8) + (gross ? (b[2 * N + j] << 16) + (b[3 * N + j] << 24) : 0);
        a[i * c + k] = v;
      }
    return a;
  }
  async function holeRaum(name, on) {
    const u = "raum/" + name,
      bild = (d) =>
        new Promise((ja, nein) => {
          const im = new Image(),
            q = new T.Texture(im);
          im.onload = () => ((q.needsUpdate = true), ja(q));
          im.onerror = () => nein(new Error(d));
          im.src = d;
        }),
      r = await fetch(u + ".bin");
    if (!r.ok) throw new Error(u);
    const ab = await r.arrayBuffer(),
      n = new DataView(ab).getUint32(0, true),
      H = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))),
      o0 = 4 + n,
      g = new T.Group();
    const fertig = await Promise.all([
      ...H.teile.map((t) => bild(`${u}_${t.name}${klein ? "_k" : ""}.webp`).then((q) => (on && on(1), q))),
      bild(u + "_licht.webp").catch(() => null),
      holzBild.da,
    ]);
    H.teile.forEach((t, i) => {
      const G = new T.BufferGeometry(),
        q = weit(ab, o0 + t.pos, t.n, 3),
        P = new Float32Array(t.n * 3);
      for (let j = 0; j < P.length; j++) P[j] = t.lo[j % 3] + q[j] * t.s[j % 3];
      G.setAttribute("position", new T.BufferAttribute(P, 3));
      G.setAttribute("uv", new T.BufferAttribute(weit(ab, o0 + t.uv, t.n, 2), 2, true));
      G.setIndex(new T.BufferAttribute(weit(ab, o0 + t.idx, t.i, 1, t.gross), 1));
      fertig[i].anisotropy = Math.min(4, aniso);
      const m = new T.MeshBasicMaterial({ map: fertig[i], fog: false });
      const boden = t.name == "raum" && rd.capabilities.isWebGL2;
      m.fest = fertig[i].fest = G.fest = true;
      m.onBeforeCompile = (s) => {
        s.uniforms.uR = uR;
        s.uniforms.uD = uD;
        if (boden) Object.assign(s.uniforms, { uW: { value: webe }, uH: { value: holzBild }, uEnv, uAO, uAM, uKam: { value: cam.position } }); // cameraPosition füllt three.js bei diesem Material nicht
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec3 uR; uniform float uD; varying vec3 vP;" + (boden ? "uniform sampler2D uW, uH, uEnv, uAO; uniform vec2 uAM; uniform vec3 uKam;" : ""))
          .replace("#include <map_fragment>", `if (vP.y > uD) discard; diffuseColor.rgb = pow(texture2D(map, vUv).rgb, vec3(3.2)) * ${H.max.toFixed(2)} * uR;${boden ? bodenGL : ""}`);
      };
      m.customProgramCacheKey = () => "raum" + H.max + boden;
      const o = new T.Mesh(G, m);
      o.matrixAutoUpdate = false;
      o.renderOrder = -2;
      g.add(o);
    });
    g.hofe = quads(H.hof.length, 1);
    sn.remove(g.hofe.o);
    H.hof.forEach(([x, y, z, k, f], i) => {
      g.hofe.ip.setXYZ(i, x, y, z);
      g.hofe.ic.setXYZW(i, 1, 0.66, 0.34, k > 30 ? 0.32 : 0.5);
      g.hofe.is.setXY(i, k, f);
    });
    g.add(g.hofe.o);
    // Rundumbild für Spiegelungen: Farbe mal gemeinsamer Zweierpotenz im Alphakanal
    const im = fertig[H.teile.length] && fertig[H.teile.length].image;
    if (im) {
      const c = document.createElement("canvas"),
        w = (c.width = im.width),
        h = (c.height = im.height / 2); // obere Hälfte Farbe, untere Hälfte Exponent
      const x = c.getContext("2d", { willReadFrequently: true }),
        lies = (o) => (x.drawImage(im, 0, -o), x.getImageData(0, 0, w, h).data),
        a = lies(0),
        b = lies(h),
        F = new Float32Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const y = h - 1 - ((i / w) | 0),
          j = (y * w + (i % w)) * 4,
          k = 2 ** (b[i * 4] - 128) / 255;
        for (let v = 0; v < 3; v++) F[j + v] = a[i * 4 + v] * k;
        F[j + 3] = 1;
      }
      g.quelle = [F, w, h];
      uEnv.value = bodenEnv(F, w, h);
      spiegel(g);
    }
    g.visible = false;
    sn.add(g);
    return g;
  }
  function spiegel(g) {
    const [F, w, h] = g.quelle,
      q = new T.DataTexture(F, w, h, T.RGBAFormat, T.FloatType),
      p = new T.PMREMGenerator(rd);
    q.mapping = T.EquirectangularReflectionMapping;
    q.minFilter = q.magFilter = T.NearestFilter;
    q.needsUpdate = true;
    g.env = p.fromEquirectangular(q).texture;
    p.dispose();
    q.dispose();
  }
  // Hocker
  const stool = (x, z, y, fern) => {
    add(
      "matt",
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
  const metal = mat("#fff", { vertexColors: true, metalness: 1, roughness: 0.3, envMapIntensity: 0.75 });
  // Tisch
  // Holz: ein Bild der ganzen Platte (tools/blender/tisch.py). Glanz und Relief folgen aus seiner Helligkeit
  const wood = mat("#948573", { map: holzBild, bumpMap: holzBild, bumpScale: 0.12, roughness: 0.4, envMapIntensity: 0.75, vertexColors: true });
  wood.onBeforeCompile = (s) => {
    s.uniforms.uW = { value: webe };
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uW;").replace(
      "#include <roughnessmap_fragment>",
      // offene Poren sind matt, der Lack dazwischen glänzt und ist fleckig abgenutzt
      "float roughnessFactor = roughness + .5 * (.3 - dot(texelColor.rgb, vec3(.6))) + .3 * (texture2D(uW, vUv * vec2(1.3, 2.7)).a - .5);",
    );
  };
  // Gerundeter Balken a×b×c, Fasern längs der Achse l (0 x, 1 y, 2 z); u, v verschieben den Bildausschnitt
  const balken = (a, b, c, r, l, u, v, duenn) => {
    const s = r > 1.2 ? 6 : 4, // kleine Rundungen kommen mit weniger Stufen aus
      g = new T.BoxGeometry(2, 2, 2, s, s, s),
      p = g.attributes.position,
      no = g.attributes.normal,
      uv = g.attributes.uv,
      H = [a / 2, b / 2, c / 2],
      P = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      const f = ((i / (s + 1) ** 2) | 0) >> 1; // Achse der Fläche
      let e = 0;
      for (let k = 0; k < 3; k++) {
        const w = p.array[i * 3 + k],
          n = (Math.round((Math.abs(w) * s) / 2) * 6) / s, // 0 Mitte, 1..3 Rundung
          h = Math.sign(w) * (n ? H[k] - r * (1 - (s == 6 ? [0, 0, 0.42, 1][n] : n > 2 ? 1 : 0)) : 0),
          q = Math.max(r - H[k], Math.min(H[k] - r, h));
        P[k] = q;
        no.array[i * 3 + k] = h - q;
        e += (h - q) ** 2;
      }
      e = Math.sqrt(e) || 1;
      for (let k = 0; k < 3; k++) {
        no.array[i * 3 + k] /= e;
        P[k] += no.array[i * 3 + k] * r;
      }
      const q = f == l ? [(l + 1) % 3, (l + 2) % 3] : [3 - f - l, l]; // Stirnseite: Fasern enden hier
      uv.setXY(i, P[q[0]] / (W.TX * 2) + u, (P[q[1]] / (W.TZ * 2)) * (f == l ? 0.1 : 1) + v);
      if (duenn) {
        const k = 1 - duenn * (0.5 - P[1] / b); // Beine laufen nach unten zu
        P[0] *= k;
        P[2] *= k;
      }
      p.setXYZ(i, ...P);
    }
    return g;
  };
  const DI = 6.4; // Dicke der Platte
  add("holz", balken(W.TX * 2, DI, W.TZ * 2, 1.5, 2, 0.5, 0.5), "#fff", 0, W.TY - DI / 2, 0);
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([a, b], i) => add("holz", balken(10.5, W.TY - DI - FL, 10.5, 1.1, 1, [0.075, 0.24, 0.41, 0.74][i], i * 0.23, 0.3), "#c9bdb2", a * (W.TX - 10), (FL + W.TY - DI) / 2, b * BZ));
  [-1, 1].forEach((k) => {
    add("holz", balken(W.TX * 2 - 26, 10, 3, 0.7, 0, 0.57, 0.3 + k * 0.2), "#c9bdb2", 0, W.TY - DI - 5, k * BZ);
    add("holz", balken(3, 10, BZ * 2 - 6, 0.7, 2, 0.24 - k * 0.165, 0.5), "#c9bdb2", k * (W.TX - 9), W.TY - DI - 5, 0);
  });
  // Unter der Platte kommt wenig Licht an; bestoßene Kanten sind heller
  const tb = flush("holz", wood, (P, N, i) => {
    const y = P[i + 1],
      kante = Math.max(Math.abs(N[i]), Math.abs(N[i + 1]), Math.abs(N[i + 2])) < 0.95 ? 1.22 : 1,
      k = kante * (y > W.TY - DI + 0.1 ? 1 : N[i + 1] < -0.9 ? 0.3 : 0.55 + 0.45 * Math.min(1, (W.TY - DI - y) / 60));
    return [k, k, k];
  });
  tb.castShadow = tb.receiveShadow = true;
  // Gummikante der Matte: umlaufend etwas breiter, liegt auf dem Tisch
  add("gummi", box(W.HX * 2 + 1.1, 0.5, W.HZ * 2 + 1.1), "#0d0c0c", 0, W.TY + 0.25, 0);
  add("gummi", box(W.HX * 2 + 0.3, 0.7, W.HZ * 2 + 0.3), "#1b1819", 0, -0.37, 0);
  // Hocker am Tisch: eigene Netze, damit sie mit dem Tisch verschwinden können
  for (const x of [-33, 33]) for (const z of [-160, 160]) stool(x, z, -64);
  const hk = [flush("matt", mat("#fff", { vertexColors: true, roughness: 0.42, envMapIntensity: 0.7 })), flush("metal", metal, (P, N, i) => Array(3).fill(P[i + 1] < -60 ? 0.35 : 0.8))];
  hk[0].castShadow = hk[0].receiveShadow = true;
  // Große Runde bringt ihren eigenen Tisch mit; r = Radius, den die Lampe ausleuchten soll
  const tisch = (an, r) => {
    tb.visible = hk[0].visible = hk[1].visible = an;
    sun.angle = an ? 0.56 : Math.min(1.05, Math.atan((r * 1.35 + 40) / 330));
    sun.shadow.normalBias = [0.5, 0.7, 0.9][Q] * (an ? 1 : sun.angle / 0.56);
    bodenAO(an ? 0 : r);
    fr = 0;
  };
  const gu = flush("gummi", mat("#fff", { vertexColors: true, roughness: 0.5, envMapIntensity: 0.4 }));
  gu.receiveShadow = true;
  // Matte: gezeichnet von feld.js aus denselben Umrissen, nach denen gewertet wird
  const mc = document.createElement("canvas"),
    PX = 13;
  mc.width = W.HX * 2 * PX;
  mc.height = W.HZ * 2 * PX;
  const mat2d = () => window.DFFeld && window.DFFeld.male(mc.getContext("2d"), mc.width, mc.height);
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
  const uN = { value: 0 }, // Nässe 0..1
    uS = { value: 0 }, // wer die Matte liest: 0 Blau, 1 Rot
    uA = { value: 1 }, // Raumhelligkeit für durchscheinendes Glas
    mm = mat("#fff", { map: mt, roughness: 0.86, envMapIntensity: 0.35 });
  mm.onBeforeCompile = (s) => {
    s.uniforms.uN = uN;
    s.uniforms.uS = uS;
    s.uniforms.uW = { value: webe };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uN, uS; uniform sampler2D uW;")
      .replace(
        "#include <map_fragment>",
        // Für Rot dasselbe Bild um 180 Grad gedreht: Die Felder decken sich, nur die Schrift dreht sich. Kostet keinen weiteren Bildspeicher.
        `vec2 mp = vUv * vec2(${(W.HX * 2).toFixed(1)}, ${(W.HZ * 2).toFixed(1)});
        vec2 mq = abs(mp - vec2(${W.HX.toFixed(1)}, ${W.HZ.toFixed(1)}));
        float dreh = mq.x + mq.y > ${(W.HX + W.HZ - ((window.DFFeld && window.DFFeld.MASS.ECKE) || 28.5) - 0.3).toFixed(1)} ? 0. : uS; // Eckfelder behalten ihre Farbe
        diffuseColor *= mapTexelToLinear(mix(texture2D(map, vUv), texture2D(map, 1. - vUv), dreh));
        vec4 gw = texture2D(uW, mp / 9.);
        float pf = uN * smoothstep(.4, .74, texture2D(uW, mp / 74.).a * .8 + texture2D(uW, mp / 23.).a * .2);
        diffuseColor.rgb *= (.9 + .16 * gw.b) * (.93 + .14 * texture2D(uW, mp / 61.).a) * (1. - .3 * uN - .08 * pf);`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor + .12 * (texture2D(uW, mp / 47.).a - .5), .4, uN), .1, pf);")
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nvec2 nw = (gw.rg - .5) * (1. - pf) * .5; normal = normalize(normal + (viewMatrix * vec4(nw.x, 0., -nw.y, 0.)).xyz);",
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
  // Kontaktschatten: weiche Flecken unter allem, was auf dem Tisch steht: blobs.push([Objekt, Radius, Stärke]).
  // Am Boden (Schuhe, Hocker der Runde): bodenschatten(Objekt, Radius, Stärke, Länge), siehe unten
  const blobs = [],
    BM = 200,
    bl = (() => {
      const g = new T.InstancedBufferGeometry(),
        p = new T.PlaneGeometry(2, 2),
        a = new T.InstancedBufferAttribute(new Float32Array(BM * 3), 3),
        b = new T.InstancedBufferAttribute(new Float32Array(BM * 4), 4);
      g.index = p.index;
      g.setAttribute("position", p.attributes.position);
      g.setAttribute("ip", a);
      g.setAttribute("ir", b);
      const o = new T.Mesh(
        g,
        new T.ShaderMaterial({
          vertexShader: `attribute vec3 ip; attribute vec4 ir; varying vec2 vU; varying float vA; // ir: Radius, Stärke, Längsrichtung mal (Länge - 1)
            void main(){ vU = position.xy; vA = ir.y; vec2 p = vec2(position.x, -position.y); float l = length(ir.zw); if (l > 0.) p += ir.zw / l * dot(p, ir.zw); gl_Position = projectionMatrix * viewMatrix * vec4(ip + vec3(p.x, 0., p.y) * ir.x, 1.); }`,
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
      const [o, r, k, lang] = blobs[i];
      if (!o.parent) {
        blobs.splice(i, 1); // vom Spiel entfernt
        continue;
      }
      if (n >= BM) continue;
      let q = o;
      while (q && q.visible) q = q.parent;
      if (q) continue; // selbst oder darüber ausgeblendet
      const e = o.matrixWorld.elements,
        x = e[12],
        z = e[14];
      if (lang) {
        const h = Math.max(0, e[13] - FL),
          s = (lang - 1) / (Math.hypot(e[8], e[10]) || 1);
        if (h > 24) continue;
        bl.a.setXYZ(n, x, FL + 0.25, z);
        bl.b.setXYZW(n++, r * (1 + h * 0.05), k * (1 - h / 24) ** 2, e[8] * s, e[10] * s);
        continue;
      }
      const
        on = eben || (Math.abs(x) < W.HX && Math.abs(z) < W.HZ),
        y = on ? 0 : W.TY,
        h = Math.max(0, e[13] - y);
      if ((!on && (Math.abs(x) > W.TX || Math.abs(z) > W.TZ)) || e[13] < y - 1 || h > 24) continue;
      bl.a.setXYZ(n, x, y + 0.035, z);
      bl.b.setXYZW(n++, r * (1 + h * 0.05), k * (1 - h / 24) ** 2, 0, 0);
    }
    bl.g.instanceCount = n;
    bl.o.visible = n > 0;
    bl.a.needsUpdate = bl.b.needsUpdate = true;
  };
  /* Weicher Schatten unter einem Schuh oder Hockerfuß. o: Objekt in der Szene, sein Weltort zählt, auch als Kind eines Knochens.
     r halbe Breite, k Stärke 0..1, lang = Länge durch Breite, gestreckt entlang der z-Achse von o. Verblasst, wenn o vom Boden abhebt (bis 24). */
  const bodenschatten = (o, r = 7, k = 0.7, lang = 1) => (blobs.push([o, r, k, Math.max(1, lang)]), o);
  // Flaschen: ein Netz je Flasche, Füllstand, Schaum und Etikett rechnet der Shader
  const lab = tex(1024, 256, (g) => {
    const gold = "#b98a3c",
      grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#e2d3b2");
    grad.addColorStop(0.5, "#efe4cb");
    grad.addColorStop(1, "#d9c8a4");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#74190f";
    g.fillRect(0, 0, 1024, 22);
    g.fillRect(0, 234, 1024, 22);
    g.fillStyle = gold;
    for (const y of [23, 29, 224, 230]) g.fillRect(0, y, 1024, y == 23 || y == 230 ? 3 : 1.5);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const x of [256, 768]) {
      // Ähren links und rechts
      g.strokeStyle = g.fillStyle = gold;
      for (const k of [-1, 1]) {
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + k * 172, 206);
        g.quadraticCurveTo(x + k * 206, 130, x + k * 190, 62);
        g.stroke();
        for (let i = 0; i < 8; i++)
          for (const l of [-1, 1]) {
            g.beginPath();
            g.ellipse(x + k * (196 + 4 * Math.sin(i * 0.45)) + l * 6, 66 + i * 13, 3.4, 8, l * 0.5, 0, 7);
            g.fill();
          }
      }
      g.fillStyle = "#15332b";
      g.beginPath();
      g.ellipse(x, 128, 152, 84, 0, 0, 7);
      g.fill();
      g.strokeStyle = gold;
      for (const [w, d] of [[5, 0], [1.5, 9]]) { // prettier-ignore
        g.lineWidth = w;
        g.beginPath();
        g.ellipse(x, 128, 152 - d, 84 - d, 0, 0, 7);
        g.stroke();
      }
      g.fillStyle = "#efe4cb";
      g.font = "700 54px Georgia,serif";
      g.fillText("HELLES", x, 116);
      g.font = "italic 27px Georgia,serif";
      g.fillText("Hausbräu", x, 160);
      g.font = "12px Georgia,serif";
      g.fillText("FEIN GEHOPFT", x, 72);
      g.save();
      g.translate(x + 256, 128);
      g.fillStyle = "#4a3a26";
      g.font = "11px Georgia,serif";
      ["Gebraut mit Wasser,", "Gerstenmalz und Hopfen", "0,5 l   ·   4,9 % vol", "Gut gekühlt genießen"].forEach((t, i) => g.fillText(t, 0, i * 15 - 24));
      g.restore();
    }
    // Papierfasern und Feuchtigkeit
    sd = 19;
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(70,45,15,.07)" : "rgba(255,250,235,.09)";
      g.fillRect(rnd() * 1024, rnd() * 256, 2 + rnd() * 9, 1 + rnd());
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
      const m = mat("#fff", { map: lab, transparent: true, roughness: 0.05, envMapIntensity: 1.25 });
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
            pap *= .72 + .28 * smoothstep(0., .5, min(vO.y - 5.5, 17.5 - vO.y)); // Rand liegt im Schatten
            // Kondenswasser: Tropfen in einem Raster rund um das kalte Glas
            vec2 wt = vec2(vUv.x * 70., vO.y * 1.85), wc = floor(wt); wt = fract(wt) - .5;
            vec3 wr = fract(sin(vec3(dot(wc, vec2(127.1, 311.7)), dot(wc, vec2(269.5, 183.3)), dot(wc, vec2(419.2, 371.9)))) * 43758.5);
            wt -= (wr.xy - .5) * .55; float wg = .1 + .2 * wr.z * wr.z, tn = step(length(wt), wg) * step(.35, wr.z) * (1. - et) * voll * (1. - smoothstep(.12, .3, fwidth(vO.y) * 1.85));
            vec2 tw = tn * wt / wg;
            diffuseColor = vec4(mix(gl, pap, et), max(et, mix(mix(.66, .97, voll), .93, schaum)));`,
          )
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .68, et);")
          .replace("#include <normal_fragment_maps>", "vec3 no0 = normal; { vec3 q = normalize(cross(viewMatrix[1].xyz, normal)); normal = normalize(normal + .9 * (q * tw.x + viewMatrix[1].xyz * tw.y)); }")
          .replace(
            "#include <emissivemap_fragment>",
            `float dl = saturate(dot(no0, normalize(vViewPosition)));
            // Bier leuchtet bernsteinfarben: In der Mitte sieht man hindurch, am Rand bricht die Wölbung helles Licht von hinten herein
            float kante = smoothstep(.12, .3, dl) * (1. - smoothstep(.3, .52, dl));
            totalEmissiveRadiance += (1. - et) * uA * (mix(vec3(.04, .014, .003) * (1. - dl), (vec3(.15, .042, .003) * dl * dl + vec3(.13, .045, .005) * kante) * (.4 + .6 * smoothstep(0., 27., vO.y)), voll) + tn * .05 * vec3(1., .6, .25) * smoothstep(.2, -.6, tw.y));`,
          )
          .replace(GO, glanz(".35").replace("0., 1.));", "0., 1.) * opacity);"));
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
          84, // vier Abschnitte je Zacke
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
      // Das Profil läuft von oben nach unten, dadurch zeigen die Dreiecke nach innen: umdrehen
      const x = geo.index.array;
      for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]];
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
  // Umgedreht: offene Seite oben. Außen und an den Zacken Teamfarbe, innen helle Dichtung mit Wulst und Aufdruck.
  // Ein Netz, ein Material: Blech und Dichtung teilen sich ein Bild (links Blech, rechts Dichtung), Glanz steht im zweiten
  const offenGeo = (() => {
      const H = 1.86,
        p = [
          [0, 0],
          [0.5, 0],
          [0.72, 0.06],
          [0.84, 0.28],
          [0.9, 0.76],
          [0.985, 1.74],
          [0.99, H], // Kante der Zacken
          [0.94, H],
          [0.905, 1.72],
          [0.835, 0.95],
          [0.79, 0.5], // ab hier Dichtung
          [0.79, 0.5],
          [0.755, 0.6],
          [0.7, 0.58],
          [0.66, 0.44],
          [0.62, 0.4],
          [0, 0.4],
        ],
        n = p.length,
        geo = lathe(
          p.map((q) => [q[0] * R, q[1]]),
          84, // vier Abschnitte je Zacke
        ),
        a = geo.attributes.position,
        u = geo.attributes.uv;
      for (let i = 0; i < a.count; i++) {
        const j = i % n,
          x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i),
          zack = Math.cos(Math.atan2(z, x) * 21),
          f = j < 10 && y > 0.3 ? 1 + 0.055 * (y / H) * zack : 1;
        if (j > 10) u.setXY(i, 0.75 + (x / R / 0.8) * 0.235, 0.5 - (z / R / 0.8) * 0.47);
        else u.setXY(i, 0.04 + 0.4 * (j / 10), 0.5);
        a.setXYZ(i, x * f, y > 1.6 ? y + 0.09 * (zack - 1) : y, z * f);
      }
      geo.computeVertexNormals();
      return geo;
    })(),
    offenBild = (f, data) => tex(512, 256, f, 1, 1, data),
    offenGlanz = offenBild((g) => {
      g.fillStyle = "rgb(0,84,205)"; // G Rauheit, B Metall
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "rgb(0,120,0)";
      g.fillRect(256, 0, 256, 256);
    }, 1),
    offenMat = ["#2f6be6", "#cf2a3f"].map(
      (col) =>
        new T.MeshStandardMaterial({
          metalness: 1,
          roughness: 1,
          metalnessMap: offenGlanz,
          roughnessMap: offenGlanz,
          envMapIntensity: 1.1,
          map: offenBild((g) => {
            g.fillStyle = col;
            g.fillRect(0, 0, 256, 256);
            g.fillStyle = "#e9e4d6";
            g.fillRect(256, 0, 256, 256);
            // Verdeckung: Das Blech wird innen zum Grund hin dunkler, die Dichtung zum Rand
            const v = g.createLinearGradient(150, 0, 236, 0);
            v.addColorStop(0, "rgba(0,0,0,0)");
            v.addColorStop(1, "rgba(0,0,0,.55)");
            g.fillStyle = v;
            g.fillRect(150, 0, 100, 256);
            // Aufdruck: Ring und die drei Felder als Winkel
            g.translate(384, 128);
            const u = g.createRadialGradient(0, 0, 60, 0, 0, 122);
            u.addColorStop(0, "rgba(40,28,16,.06)");
            u.addColorStop(0.7, "rgba(40,28,16,.2)");
            u.addColorStop(1, "rgba(30,20,10,.62)");
            g.fillStyle = u;
            g.fillRect(-128, -128, 256, 256);
            sd = 23;
            g.lineWidth = 0.8;
            for (let i = 0; i < 26; i++) {
              const x = (rnd() - 0.5) * 170,
                y = (rnd() - 0.5) * 170;
              g.strokeStyle = `rgba(80,65,45,${0.1 + rnd() * 0.2})`;
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 40);
              g.stroke();
            }
            g.strokeStyle = col;
            g.globalAlpha = 0.6;
            g.lineWidth = 5;
            g.beginPath();
            g.arc(0, 0, 76, 0, 7);
            g.stroke();
            g.lineWidth = 9;
            for (const [y, b] of [
              [-30, 40],
              [-4, 28],
              [20, 16],
            ]) {
              g.beginPath();
              g.moveTo(-b, y);
              g.lineTo(0, y + b * 0.62);
              g.lineTo(b, y);
              g.stroke();
            }
          }),
        }),
    );
  // cap(k) liegt mit der Oberseite nach oben, cap(k, true) umgedreht
  const cap = (k, offen) => {
    const m = put(offen ? offenGeo : capGeo, (offen ? offenMat : capMat)[k], 0, 0, 0, null, 1);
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
    Q = q;
    rim[1].visible = q < 1;
    rim[0].visible = q < 2;
    const s = [1536, 1024, 768][q];
    if (sun.shadow.mapSize.x != s) {
      sun.shadow.mapSize.set(s, s);
      sun.shadow.normalBias = [0.5, 0.7, 0.9][q];
      sun.shadow.radius = [3.2, 2.2, 1.6][q];
      if (sun.shadow.map) sun.shadow.map.dispose();
      sun.shadow.map = null;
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
    if (neuEnv) envGo(), Object.values(raeume).forEach((q) => q.then((g) => (g.quelle && spiegel(g), g.visible && g.env && (sn.environment = g.env))));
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
    uD.value = cam.position.y > 350 ? 370 : 1e4;
    if (d != dz) {
      dz = d;
      F0.forEach(([l, i, c], j) => {
        l.intensity = i * (1 + (ZD[j][0] - 1) * d);
        l.color.copy(c).lerp(ZD[j][1], d * 0.8);
      });
      uA.value = 1 - d * 0.65;
      uR.value.setRGB(1 - d * 0.86, 1 - d * 0.8, 1 - d * 0.66);
      if (hofe) hofe.m.uniforms.uK.value = 1 - d * 0.94;
      sn.traverse((o) => {
        const m = o.material;
        if (!m || m.envMapIntensity === undefined) return;
        if (m.userData.e0 === undefined) m.userData.e0 = m.envMapIntensity;
        m.envMapIntensity = m.userData.e0 * (1 - d * 0.62);
      });
    }
    if (!calm && hofe) hofe.m.uniforms.uT.value = t;
    const w = ev == "wackel" && !calm;
    cam.up.set(w ? Math.sin(t * 2.6) * 0.035 : 0, 1, 0).normalize();
    // Wackeltisch: Lampe pendelt, die Schatten wandern mit
    sun.position.x = an(sun.position.x, w ? -70 + Math.sin(t * 2.6 + 0.6) * 38 : -70, 6);
    partikel(dt);
  }
  return { raum, matte, leser: (v) => (uS.value = v), tisch, mat, put, tex, lathe, planks, lin, mood, T, rd, sn, cam, V, bottle, cap, og, dots, texImg, FL, puff, setQ, blobs, bodenschatten };
}
