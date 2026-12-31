/* Person: baut einen Menschen aus p0.json / p1.json und bewegt ihn über Gelenke. Einheiten der Szene: 1 = 6 mm.
   Formen und Bilder werden je Datei nur einmal angelegt, viele Gäste teilen sie sich. o macht aus derselben Datei jemand anderen:
     stufe  2 alles, 1 ohne Kleinstrelief, 0 schlicht (auch später mit .stufe(n), Vorgabe für alle: makePerson.stufe)
     farbe  Hemd in dieser Farbe (Stoff und Falten bleiben)   haut, haar  Farbton   bart 0…1   gross  Körpergröße   einfach  weniger Netze für die Ferne
     sparsam  true: für Runden mit vielen: auf Handys auch die Haut der Gäste halb so groß, Zähne nur bei offenem Mund   schatten  false: wirft keinen Schatten (später mit .schatten(an)) */
function makePerson(T, d, k, tex, o = {}) {
  // Neue Gäste (leute/*.bin) teilen sich Zähne, Wimpern und Schuhe mit p0 und bringen ihre Form schon ausgepackt mit
  const S = (1000 / 6) * (o.gross || 1),
    B = d.bones,
    id = {};
  B.forEach((b, i) => (id[b.n] = i));
  if (!d.buf) {
    const raw = atob(d.bin);
    d.buf = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) d.buf[i] = raw.charCodeAt(i);
    d.bin = null;
  }
  const buf = d.buf;
  const view = (C, [o, n]) => new C(buf.buffer, o, n);
  const V = (x, y, z) => new T.Vector3(x, y, z),
    Q = () => new T.Quaternion();
  const g = new T.Group();
  g.scale.setScalar(S);
  g.position.set(0, -125, k ? -151 : 151);
  g.rotation.y = k ? 0 : Math.PI;
  const bones = B.map((b) => new T.Bone());
  B.forEach((b, i) => {
    const p = V(...b.h);
    if (b.p >= 0) {
      p.sub(V(...B[b.p].h));
      bones[b.p].add(bones[i]);
    }
    bones[i].position.copy(p);
  });
  g.add(bones[0]);
  g.updateMatrixWorld(true);
  const inv = B.map((b) => new T.Matrix4().makeTranslation(-b.h[0], -b.h[1], -b.h[2])),
    skel = new T.Skeleton(bones, inv),
    heads = [],
    faces = [],
    parts = [],
    uT = { value: 0 },
    uK = { value: 0 }, // Lidschluss
    uAt = { value: 0 }, // Atem 0…1
    uLa = { value: new T.Vector3(0, 0.6, 0.8) }, // Richtung der Lampe, die sich in den Augen spiegelt
    stoffe = [],
    werfer = [],
    mund = [],
    weich = [];
  let stufe = o.stufe ?? (o.einfach ? 0 : (makePerson.stufe ?? (typeof matchMedia == "function" && matchMedia("(pointer: coarse)").matches ? 1 : 2)));
  // Brust hebt sich beim Atmen: Hemd und Haut darunter gleich
  const br = new T.Vector2(B[id.Spine2].h[1] + 0.02, B[id.Spine2].h[2]),
    atme = (s) => {
      s.uniforms.uAt = uAt;
      s.uniforms.uBr = { value: br };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uAt; uniform vec2 uBr;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float ay = (position.y - uBr.x) / .13; transformed += normal * uAt * .007 * exp(-ay * ay) * smoothstep(-.02, .09, position.z - uBr.y) * smoothstep(.22, .1, abs(position.x)); }");
    };
  let eyes = null;
  const HANDY = navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 1000; // wie klein in bar.js
  const bild = (n, srgb) => {
    const e = d.tex[n] ? d : d.basis;
    e.bilder = e.bilder || {};
    // Handys: alles mit halber Kantenlänge, die Haut der Gäste nur auf Wunsch (Nahsicht im klassischen Spiel). Beide Größen getrennt gemerkt
    const halb = !HANDY || !e.basis || !!o.sparsam || !/^haut/.test(n),
      w = n + srgb + halb,
      q = e.bilder[w] || (e.bilder[w] = tex(e.tex[n], srgb, halb));
    q.fest = true;
    return q;
  };
  const LIN = (c) => new T.Color(c).convertSRGBToLinear();
  // Gegenstück zu nachricht() in tools/menschen/bau.py: Unterschiede zum Nachbarn, Bytes getrennt
  const eng = ([o, n], c) => {
    const a = new Uint16Array(n),
      z = n / c;
    for (let j = 0; j < c; j++)
      for (let i = 0, v = 0; i < z; i++) {
        const q = o + j * z + i;
        a[i * c + j] = v += buf[q] + (buf[q + n] << 8);
      }
    return a;
  };
  const bauen = (m) => {
    const G = new T.BufferGeometry(),
      q = m.eng ? eng(m.pos, 3) : view(Uint16Array, m.pos),
      P = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) P[i] = m.lo[i % 3] + q[i] * m.s[i % 3];
    G.setAttribute("position", new T.BufferAttribute(P, 3));
    G.setAttribute("normal", new T.BufferAttribute(view(Int8Array, m.nor), 3, true));
    G.setAttribute("uv", new T.BufferAttribute(m.eng ? Float32Array.from(eng(m.uv, 2), (v, i) => m.ul[i % 2] + v * m.us[i % 2]) : view(Float32Array, m.uv), 2));
    G.setAttribute("skinIndex", new T.BufferAttribute(view(Uint8Array, m.ji), 4));
    G.setAttribute("skinWeight", new T.BufferAttribute(view(Uint8Array, m.wt), 4, true));
    if (m.st) G.setAttribute("strich", new T.BufferAttribute(view(Int8Array, m.st), 4, true)); // Strichrichtung der Haare
    if (m.hm) G.setAttribute("hemd", new T.BufferAttribute(view(Uint8Array, m.hm), 1, true));
    G.setIndex(new T.BufferAttribute(m.eng ? eng(m.idx, 1) : view(Uint16Array, m.idx), 1));
    if (m.mo) {
      G.morphTargetsRelative = true;
      G.morphAttributes.position = m.mo.map(([a, b, s]) => {
        const I = view(Uint16Array, a),
          D = view(Int16Array, b),
          o = new Float32Array(P.length);
        I.forEach((v, i) => {
          for (let c = 0; c < 3; c++) o[v * 3 + c] = D[i * 3 + c] * s;
        });
        return new T.BufferAttribute(o, 3);
      });
    }
    return { G, P };
  };
  d.meshes.forEach((m) => {
    if (m.kind == "teeth") g.userData.mouth = V(m.lo[0] + m.s[0] * 32767, m.lo[1] + m.s[1] * 32767, m.lo[2] + m.s[2] * 65535);
    if (o.einfach && /teeth|tongue|eyelashes/.test(m.kind)) return;
    const { G: G0, P } = m.form || (m.form = bauen(m)),
      G = new T.BufferGeometry(); // eigene Hülle, gemeinsame Daten: Die Ich-Sicht tauscht nur den Index
    for (const n in G0.attributes) G.setAttribute(n, G0.attributes[n]);
    G.setIndex(G0.index);
    G.morphAttributes = G0.morphAttributes;
    G.morphTargetsRelative = G0.morphTargetsRelative;
    const hair = m.kind == "hair",
      soft = m.kind == "eyebrows" || m.kind == "eyelashes" || m.kind == "eyes";
    const mat = new T.MeshStandardMaterial({
      skinning: true,
      morphTargets: !!G0.morphAttributes.position,
      map: bild(m.tex, true),
      normalMap: m.nrm ? bild(m.nrm, false) : null,
      color: LIN((hair || m.kind == "eyebrows") && o.haar ? o.haar : m.col || "#fff"),
      roughness: hair ? 0.62 : m.rough,
      side: m.ds ? T.DoubleSide : T.FrontSide,
      envMapIntensity: m.kind == "eyes" ? 1.5 : hair ? 0.35 : m.kind == "body" ? 0.85 : 0.5,
    });
    mat.defines.STUFE = stufe;
    stoffe.push(mat);
    if (m.nrm) mat.normalScale.set(m.fal ? 1 : 1.5, m.fal ? 1 : -1.5); // Falten der Kleidung (Y wie in glTF)
    if (m.kind == "body" && o.haut) mat.color.multiply(LIN(o.haut));
    if (m.nrm) (mat.onBeforeCompile = atme), (mat.customProgramCacheKey = () => "atem");
    if (m.kind == "clothes" && o.farbe && (m.hm || (!m.eng && m.n > 2600))) {
      // Hemd umfärben: Webmuster und Falten kommen aus der Helligkeit des Stoffs. Hose und Schuhe bleiben
      mat.onBeforeCompile = (s) => {
        atme(s);
        s.uniforms.uF = { value: LIN(o.farbe) };
        s.uniforms.uG = { value: m.hm ? 1.15 : 6.5 };
        s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying float vO; ${m.hm ? "attribute float hemd;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvO = ${m.hm ? "hemd" : "smoothstep(.93, .97, position.y)"};`);
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vO; uniform vec3 uF; uniform float uG; float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float gv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x), mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x), f.y); }")
          .replace(
            "#include <map_fragment>",
            // k = 1: Die Streifen sind in die Textur gemalt und verzerren an den Schultern, darum einfarbig mit feinem Garn. Falten kommen aus der Normalentextur
            `#include <map_fragment>
            float hl = ${k ? ".44 + .14 * (1. - smoothstep(.2, .7, max(fwidth(vUv.x), fwidth(vUv.y)) * 420.)) * sin(vUv.x * 2600.) * sin(vUv.y * 2600.)" : "dot(diffuseColor.rgb, vec3(.3, .55, .15)) * uG"};
            ${
              m.fal // Stoff der neuen Gäste: feine Maschen von nah, ungleichmäßiges Garn auch aus der Entfernung
                ? `vec2 gw = vUv * 1500.; float gn = 1. - smoothstep(.25, .9, max(fwidth(gw.x), fwidth(gw.y)));
            hl *= 1. + gn * .16 * (sin(gw.x * 3.14) * sin(gw.y * 3.14 + sin(gw.x * 3.14) * .8)) + .13 * (gv(vUv * vec2(620., 300.)) - .5) + .1 * (gv(vUv * vec2(170., 190.)) - .5); float gh_ = gn * sin(gw.x * 3.14) * sin(gw.y * 3.14 + sin(gw.x * 3.14) * .8) + .7 * gv(vUv * vec2(900., 420.));`
                : ""
            }
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(uF, vec3(dot(uF, vec3(.3, .59, .11))), .22) * .72 * (.12 + .88 * min(hl, 1.6)), vO);`,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>${
              m.fal
                ? `
            #if STUFE > 1
            { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), ka = cross(b, normal), kb = cross(normal, a); float d = dot(a, ka) * faceDirection; normal = normalize(abs(d) * normal - sign(d) * .012 * vO * (dFdx(gh_) * ka + dFdy(gh_) * kb)); }
            #endif`
                : ""
            }`,
          )
          .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>${m.fal ? "\nreflectedLight.indirectDiffuse *= 1. + .9 * vO * pow(1. - saturate(dot(normal, geometry.viewDir)), 3.);" : ""}`); // Flaum am Rand
      };
      mat.customProgramCacheKey = () => "hemd" + k + !!m.hm + !!m.fal;
    }
    if (m.kind == "eyes") {
      // Lidschatten: Augapfel oben und in den Winkeln abdunkeln
      const c = [0, 0, 0];
      let n = 0;
      for (let i = 0; i < P.length; i += 3)
        if (P[i] > 0) {
          for (let j = 0; j < 3; j++) c[j] += P[i + j];
          n++;
        }
      mat.roughness = 0.06;
      mat.customProgramCacheKey = () => "auge";
      mat.onBeforeCompile = (s) => {
        s.uniforms.uLa = uLa;
        s.uniforms.uC = { value: V(c[0] / n, c[1] / n, c[2] / n) };
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vE; varying vec3 vKu; uniform vec3 uC;")
          .replace("#include <morphtarget_vertex>", "#include <morphtarget_vertex>\nvE = vec3(abs(transformed.x) - uC.x, transformed.yz - uC.yz) * 100.; vKu = normalMatrix * (skinMatrix * vec4(transformed - vec3(sign(transformed.x) * uC.x, uC.yz), 0.)).xyz;");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vE; varying vec3 vKu; uniform vec3 uLa;").replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float ws = smoothstep(.2, .55, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
          diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .68, .64), ws) * mix(1., .22, smoothstep(-.02, .6, vE.y)) * mix(1., .62, smoothstep(.55, 1.15, abs(vE.x))) * mix(1., .75, smoothstep(-.25, -.7, vE.y));`,
        ).replace(
          "#include <lights_fragment_end>",
          // Feuchter Film: Die Lampe über dem Tisch spiegelt sich als klarer Punkt, gegenüber schwach das Fenster
          `#include <lights_fragment_end>
          { vec3 rf = reflect(-geometry.viewDir, normalize(vKu)), la = normalize((viewMatrix * vec4(uLa, 0.)).xyz), lb = normalize((viewMatrix * vec4(-uLa.x, uLa.y * .4, uLa.z, 0.)).xyz);
          float gl = smoothstep(.972, .984, dot(rf, la)) * .95 + smoothstep(.985, .992, dot(rf, lb)) * .16; gl *= 1. - .85 * smoothstep(.35, .62, vE.y);
          reflectedLight.directSpecular += vec3(1., .93, .82) * gl; diffuseColor.a = max(diffuseColor.a, gl); }`,
        );
      };
    }
    let bc0 = m.beard;
    if (m.kind == "body") {
      mat.customProgramCacheKey = () => "haut" + !!m.eng;
      mat.bumpMap = mat.map; // Poren und Falten aus der Hauttextur
      mat.bumpScale = 0.12;
      // Ohren (Licht scheint durch), glattere Haut an Stirn und Nase, Lippen: aus der Lage zu Augen und Zähnen
      const mi = (k, c, v) => ((q) => q.lo[c] + q.s[c] * 65535 * v)(d.meshes.find((q) => q.kind == k)),
        ay = mi("eyes", 1, 0.5),
        az = mi("eyes", 2, 1),
        zy = mi("teeth", 1, 0.5),
        zz = mi("teeth", 2, 1),
        zo = new Uint8Array(m.n * 3),
        gl = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
        gk = (x, y, z) => Math.exp(-(x * x + y * y + z * z));
      let nase = [0, 0, -9];
      for (let i = 0; i < P.length; i += 3) if (P[i + 1] < ay && P[i + 1] > zy && Math.abs(P[i]) < 0.01 && P[i + 2] > nase[2]) nase = [0, P[i + 1], P[i + 2]];
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i],
          y = P[i + 1],
          z = P[i + 2];
        zo[i] = 255 * gl(0.066, 0.078, Math.abs(x)) * gl(-0.075, -0.06, y - ay) * gl(0.05, 0.035, y - ay) * gl(-0.03, -0.05, z - az);
        zo[i + 1] = 255 * Math.min(1, gk(x / 0.017, (y - nase[1] - 0.008) / 0.024, (z - nase[2]) / 0.03) + 0.75 * gk(x / 0.045, (y - ay - 0.055) / 0.025, (z - az) / 0.05) + 0.4 * gk((Math.abs(x) - 0.042) / 0.018, (y - ay + 0.03) / 0.015, (z - az) / 0.05));
        zo[i + 2] = 255 * gl(1.25, 0.75, Math.hypot(x / 0.027, (y - zy) / 0.0135)) * gl(-0.012, 0, z - zz);
      }
      G.setAttribute("zone", new T.BufferAttribute(zo, 3, true));
      // Haut: weiches Licht, Poren, Bart
      bc0 = o.bart == null ? m.beard : [...(o.haar ? LIN(o.haar).toArray().map((v) => Math.sqrt(v) * 0.8) : m.beard.slice(0, 3)), m.beard[3] * o.bart];
      G.setAttribute("beard", new T.BufferAttribute(view(Uint8Array, m.bd), 3, true));
      const bc = bc0,
        J0 = view(Uint8Array, m.ji),
        W0 = view(Uint8Array, m.wt),
        tp = new Uint8Array(m.n);
      for (let i = 0; i < m.n * 4; i++) {
        const n = B[J0[i]].n;
        if (/Hand(Index|Middle|Ring|Pinky|Thumb)3/.test(n)) tp[i >> 2] = Math.min(255, tp[i >> 2] + W0[i]);
        else if (/Hand(Index|Middle|Ring|Pinky|Thumb)[12]/.test(n)) tp[i >> 2] = Math.min(255, tp[i >> 2] + W0[i] * 0.35);
      }
      G.setAttribute("tipm", new T.BufferAttribute(tp, 1, true));
      mat.onBeforeCompile = (s) => {
        atme(s);
        s.uniforms.uT = uT;
        s.uniforms.uK = uK;
        s.uniforms.uA = { value: o.licht == null ? 0.3 : o.licht };
        s.uniforms.uB = { value: new T.Vector4(...bc) };
        s.uniforms.uZ = { value: m.cz };
        s.uniforms.uS = { value: new T.Vector2(...(m.us2 || [1, 1])) };
        s.uniforms.uF2 = { value: m.eng ? 1 : 0.84 };
        s.uniforms.uN = { value: B[id.Head].h[1] * 420 };
        s.uniforms.uH = { value: new T.Color(o.haar || m.hc).convertSRGBToLinear().multiplyScalar(0.55) };
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nattribute vec3 beard; attribute float tipm; attribute vec3 zone; varying vec3 vZo; varying vec3 vB; varying vec2 vF; uniform float uZ; uniform float uK; varying float vT;")
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, vec3(objectNormal.x, .25, 1.), beard.z * uK * .9));")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvZo = zone; vB = vec3(beard.xy, beard.z * (1. - uK * .75)); vT = tipm; vF = vec2(atan(position.x, position.z - uZ) * 70., position.y * 420.);");
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
          varying vec3 vB; varying vec3 vZo; varying vec2 vF; varying float vT; float haOhr = 0.; vec3 hautSchatten(float s) { return pow(vec3(s), vec3(.6, .95, 1.08)); } uniform vec2 uS; uniform float uT, uA, uN, uF2; uniform vec4 uB; uniform vec3 uH; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`,
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
          // Poren und Härchen blenden aus, bevor sie in der Ferne flimmern
          diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, uF2);
          vec2 hu = vUv * uS, px = fwidth(hu); float fine = 1. - smoothstep(.25, .8, max(px.x, px.y) * 1500.), fw = max(fwidth(vF.x), fwidth(vF.y)) * 2., fib = 1. - smoothstep(.4, 1.3, fw);
          float pore = mix(.5, vn(hu * 1500.), fine), lip = vZo.z * smoothstep(.04, .14, diffuseColor.r - diffuseColor.g), strand = mix(.5, vn(vF * 2.), fib) * .5 + .5 * mix(.5, vn(vF * .9 + 7.), 1. - smoothstep(.4, 1.3, fw * .45)), blot = vn(hu * 34.);
          float bA = clamp(smoothstep(0., 1., vB.x) * uB.a * (.62 + .22 * blot + .55 * strand), 0., .93), sA = smoothstep(.05, .95, vB.y + (strand - .5) * .5 * fib) * .9;
          haOhr = vZo.x; diffuseColor.rgb *= mix(vec3(1.), vec3(1.1, .9, .86), vZo.x); diffuseColor.rgb *= mix(vec3(1.), vec3(.8, .66, .62), vB.z); diffuseColor.rgb *= .95 + .1 * pore; diffuseColor.rgb *= mix(vec3(1.), vec3(1.02, .8 - .22 * uT, .76 - .24 * uT), vT); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .25 + uB.rgb * uB.rgb * .75, bA); diffuseColor.rgb = mix(diffuseColor.rgb, uH * (.75 + .5 * strand), sA);`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + .04 + (pore - .5) * .22 + (blot - .5) * .14 + max(bA, sA) * .3 - vZo.y * (.1 + .16 * blot) - lip * .24, .2, 1.);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            // Kleinstrelief: Poren und feine Fältchen fangen das Licht einzeln
            `#include <normal_fragment_maps>
            #if STUFE > 1
            { float ph = (vn(hu * 900.) * .8 + vn(hu * vec2(2300., 1900.)) * .5) * fine * (1. - .6 * lip) * (1. - bA); normal = perturbNormalArb(-vViewPosition, normal, vec2(dFdx(ph), dFdy(ph)) * .02, faceDirection); }
            #endif`,
          )
          .replace("#include <lights_fragment_begin>", T.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= )(all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( spotShadowMap[^;]*);/, "$1hautSchatten($2);"))
          .replace(
            "#include <lights_fragment_end>",
            // Der beleuchtete Tisch wirft warmes Licht von unten ins Gesicht
            "#include <lights_fragment_end>\nfloat un = .62 - .38 * inverseTransformDirection(normal, viewMatrix).y; reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .84, .66) * un * uA * smoothstep(uN - 95., uN - 45., vF.y);",
          )
          .replace(
            "#include <lights_physical_pars_fragment>",
            T.ShaderChunk.lights_physical_pars_fragment
              .replace(
                "float dotNL = saturate( dot( geometry.normal, directLight.direction ) );",
                "float rawNL = dot( geometry.normal, directLight.direction ); float dotNL = saturate( rawNL );",
              )
              .replace(
                "vec3 irradiance = dotNL * directLight.color;",
                "vec3 wr = vec3(.34,.17,.11); vec3 irradiance = clamp((rawNL + wr) / (1. + wr), 0., 1.) * directLight.color + haOhr * clamp(.35 - rawNL * .8, 0., 1.) * vec3(.62, .13, .06) * directLight.color;",
              )
              .replace(/(directSpecular \+=[^;]*?)irradiance/g, "$1dotNL * PI * directLight.color"),
          );
      };
    }
    if (m.kind == "eyelashes")
      mat.onBeforeCompile = (s) => {
        // nur die Deckkraft der Textur nutzen, sonst helle Säume
        s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= smoothstep(.15, .8, texture2D(map, vUv).a) * .8;");
      };
    if (hair) {
      mat.alphaTest = 0.3;
      mat.alphaToCoverage = true;
      mat.bumpMap = mat.map;
      mat.bumpScale = 0.16;
      // Haare glänzen quer zum Strich. Neue Gäste haben die Strichrichtung in den Farbanteilen der Textur, bei p0 und p1 läuft sie vom Wirbel weg
      const kopf = B[id.Head].h;
      mat.onBeforeCompile = (s) => {
        s.uniforms.uW = { value: V(0, kopf[1] + 0.2, kopf[2] - 0.05) };
        s.vertexShader = s.vertexShader
          .replace("#include <common>", `#include <common>\nvarying vec3 vW; varying float vK; uniform vec3 uW;${m.st ? ' attribute vec4 strich;' : ''}`)
          .replace("#include <skinnormal_vertex>", `vec3 hw = ${m.st ? "strich.xyz" : "position - uW"}; vK = ${m.st ? "strich.w" : ".8"};\n#include <skinnormal_vertex>\nvW = normalMatrix * (skinMatrix * vec4(hw, 0.)).xyz;`);
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <lights_physical_pars_fragment>",
            `varying vec3 vW; varying float vK; vec3 haT = vec3(0., 1., 0.), haF = vec3(0.); float haS = .5, haK = 1.;
            vec3 haarGlanz(vec3 l, vec3 v, vec3 n) {
              vec3 h = normalize(l + v), a = normalize(haT + n * (.1 + .16 * (haS - .5))), b = normalize(haT - n * (.16 + .3 * (haS - .5)));
              float x = dot(a, h), y = dot(b, h);
              return (vec3(.03) * pow(max(1. - x * x, 0.), 60.) + (haF * .55 + .012) * pow(max(1. - y * y, 0.), 14.) * .55) * haK * (.1 + 2.2 * haS * haS);
            }
            ${T.ShaderChunk.lights_physical_pars_fragment.replace(/BRDF_Specular_GGX\(\s*directLight, geometry\.viewDir, geometry\.normal, material\.specularColor, material\.specularRoughness\s*\)/, "haarGlanz(directLight.direction, geometry.viewDir, geometry.normal)")}`,
          )
          .replace(
            "#include <map_fragment>",
            `vec4 h0 = texture2D(map, vUv); const vec3 LU = vec3(.299, .587, .114); float h1 = dot(h0.rgb, LU), hw = dot(texture2D(map, vUv, 4.5).rgb, LU), hs = clamp(.5 + (h1 - hw) * ${m.st ? "2.4" : "1.7"}, 0., 1.);
            diffuseColor.a *= h0.a; haS = hs;
            diffuseColor.rgb *= mix(.42, 1.16, hs) * mix(.55, 1., smoothstep(.15, .6, hw)); haF = sqrt(diffuseColor.rgb);`,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
            ${m.ku ? "normal *= faceDirection; geometryNormal = normal;" : ""} haT = vW; haK = max(vK, .3);
            haT -= normal * dot(haT, normal); haT = normalize(haT + vec3(1e-6));
            float rand = abs(dot(geometryNormal, normalize(vViewPosition))); diffuseColor.a *= smoothstep(0., .22, rand + (hs - .5) * .3);`,
          )
          .replace("#include <roughnessmap_fragment>", "float roughnessFactor = .75 - .2 * hs;");
      };
      mat.customProgramCacheKey = () => "haar" + !!m.st + !!m.ku;
    } else if (soft) {
      mat.transparent = true;
      mat.depthWrite = false;
    }
    const me = new T.SkinnedMesh(G, mat);
    me.frustumCulled = false;
    if (!soft && !/teeth|tongue/.test(m.kind)) werfer.push(me);
    me.castShadow = werfer.includes(me) && o.schatten !== false;
    me.receiveShadow = !soft && m.ku != 2;
    me.renderOrder = soft ? (m.kind == "eyes" ? 2 : 3) : 0;
    me.bind(skel, new T.Matrix4());
    g.add(me);
    if (hair && !o.einfach) {
      const s2 = mat.clone();
      s2.defines.STUFE = stufe;
      stoffe.push(s2);
      s2.onBeforeCompile = mat.onBeforeCompile;
      s2.customProgramCacheKey = mat.customProgramCacheKey;
      s2.alphaTest = 0.02;
      s2.alphaToCoverage = false;
      s2.transparent = true;
      s2.depthWrite = false;
      const h2 = new T.SkinnedMesh(G, s2);
      h2.frustumCulled = false;
      h2.receiveShadow = m.ku != 2;
      h2.renderOrder = 4;
      h2.bind(skel, new T.Matrix4());
      g.add(h2);
      weich.push([h2, 1]);
      heads.push(h2);
    }
    if (m.kind == "body" && m.fur && !o.einfach && o.bart !== 0) {
      // Vollbart: dünne Schalen über der Haut, jede mit weniger Haaren
      const A = view(Uint8Array, m.bd),
        I = G.index.array,
        F = [];
      for (let i = 0; i < I.length; i += 3) if (A[I[i] * 3] + A[I[i + 1] * 3] + A[I[i + 2] * 3] > 60) F.push(I[i], I[i + 1], I[i + 2]);
      const FG = G.clone();
      FG.setIndex(F);
      for (let l = 1; l <= 6; l++) {
        const fm = new T.MeshStandardMaterial({
          skinning: true,
          morphTargets: true,
          roughness: 0.8,
          envMapIntensity: 0.4,
          color: new T.Color(bc0[0] ** 2, bc0[1] ** 2, bc0[2] ** 2).multiplyScalar(0.8 + l * 0.22),
          transparent: true,
          depthWrite: false,
        });
        fm.onBeforeCompile = (s) => {
          s.uniforms.uZ = { value: m.cz };
          s.uniforms.uL = { value: new T.Vector3(l / 6, (m.fur / 1000) * (l / 6), m.beard[3]) };
          s.vertexShader = s.vertexShader
            .replace("#include <common>", "#include <common>\nattribute vec3 beard; varying float vB; varying vec2 vF; uniform vec3 uL; uniform float uZ;")
            .replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nvB = beard.x; vF = vec2(atan(position.x, position.z - uZ) * 70., position.y * 420.); transformed += (normalize(normal) + vec3(0., -.7, 0.) * uL.x) * uL.y * smoothstep(.1, .8, beard.x);",
            );
          s.fragmentShader = s.fragmentShader
            .replace(
              "#include <common>",
              `#include <common>
            varying float vB; varying vec2 vF; uniform vec3 uL; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`,
            )
            .replace(
              "#include <map_fragment>",
              `vec2 q = vF * 2. + vec2(vn(vF * .22) * 5., 0.); float far = smoothstep(.6, 1.7, max(fwidth(vF.x), fwidth(vF.y)) * 2.), hr = vn(q);
            float th = mix(1.05 - .8 * uL.z, .8, uL.x) + .5 * (1. - smoothstep(.0, .75, vB));
            diffuseColor.a = mix(smoothstep(th - .1, th + .1, hr), clamp(1.15 - th, 0., 1.) * .7 * uL.z * uL.z, far) * smoothstep(.04, .3, vB);
            diffuseColor.rgb *= .7 + .6 * hr;`,
            );
        };
        fm.extensions = { derivatives: true };
        fm.customProgramCacheKey = () => "bart";
        const sh = new T.SkinnedMesh(FG, fm);
        sh.frustumCulled = false;
        sh.receiveShadow = true;
        sh.renderOrder = 1;
        sh.bind(skel, new T.Matrix4());
        sh.morphTargetInfluences = m.mo.map(() => 0);
        g.add(sh);
        weich.push([sh, l % 2 ? 2 : 0]);
        faces.push(sh);
        heads.push(sh);
      }
    }
    if (m.mo) {
      me.morphTargetInfluences = m.mo.map(() => 0);
      m.kind == "eyes" ? (eyes = me) : faces.push(me);
    }
    if (/teeth|tongue/.test(m.kind)) mund.push(me);
    if (!/body|clothes/.test(m.kind)) heads.push(me);
    else {
      // Ich-Sicht: nur der rechte Arm bleibt sichtbar
      const J = view(Uint8Array, m.ji),
        Wt = view(Uint8Array, m.wt),
        I = G.index,
        ar = [],
        is = (v) => {
          let s = 0;
          for (let c = 0; c < 4; c++) if (/^Right(ForeArm|Hand)/.test(B[J[v * 4 + c]].n)) s += Wt[v * 4 + c];
          return s > 215;
        };
      for (let i = 0; i < I.count; i += 3)
        if (is(I.array[i]) && is(I.array[i + 1]) && is(I.array[i + 2])) ar.push(I.array[i], I.array[i + 1], I.array[i + 2]);
      parts.push({ me, G, full: I, arm: new T.BufferAttribute(new Uint16Array(ar), 1) });
    }
  });
  const h = (n) => V(...B[id[n]].h),
    D = B.map(Q),
    p = B.map(() => V(0, 0, 0)),
    X = V(1, 0, 0),
    Y = V(0, 1, 0),
    Z = V(0, 0, 1),
    q1 = Q(),
    q2 = Q(),
    v1 = V(),
    v2 = V(),
    v3 = V(),
    m1 = new T.Matrix4(),
    m2 = new T.Matrix4();
  // Handmaße in Ruhehaltung
  const sides = ["Right", "Left"].map((s) => {
    const w = h(s + "Hand"),
      f = h(s + "HandMiddle1")
        .sub(w)
        .normalize(),
      a = h(s + "HandIndex1").sub(h(s + "HandPinky1")),
      n = V().crossVectors(f, a).normalize();
    if (n.dot(h(s + "HandThumb3").sub(h(s + "HandIndex1"))) < 0) n.negate();
    const ax = V().crossVectors(f, n).normalize(),
      sgn = Math.sign(ax.dot(a)); // ax = Beugeachse
    return {
      s,
      w,
      f,
      n,
      ax,
      sgn,
      base: new T.Matrix4().makeBasis(f, n, ax).transpose(),
      up: h(s + "Arm"),
      el: h(s + "ForeArm"),
      th: V()
        .crossVectors(
          h(s + "HandThumb3")
            .sub(h(s + "HandThumb1"))
            .normalize(),
          n,
        )
        .normalize(),
      wp: V(),
      q: Q(),
      cur: null,
      curl: null,
    };
  });
  const FN = ["Index", "Middle", "Ring", "Pinky", "Thumb"];
  const rel = (i, ax, an) => {
    D[i].multiply(q1.setFromAxisAngle(ax, an));
  };
  const place = (i) => {
    const b = B[i],
      o = b.p;
    v1.set(b.h[0] - B[o].h[0], b.h[1] - B[o].h[1], b.h[2] - B[o].h[2]).applyQuaternion(D[o]);
    p[i].copy(p[o]).add(v1);
  };
  const follow = (i) => {
    D[i].copy(D[B[i].p]);
    place(i);
  };
  const toLocal = (w) => {
    v1.copy(w).sub(g.position);
    v1.applyAxisAngle(Y, -g.rotation.y).divideScalar(S);
    return v1.clone();
  };
  const dirLocal = (w) => w.clone().applyAxisAngle(Y, -g.rotation.y);
  const st = { lean: 0.12, yaw: 0, pitch: 0.1, face: [0, 0, 0, 0, 0, 0, 0, 0], mood: "idle", sip: 0, roll: 0, sway: 0, shift: 0, shrug: 0 };
  const curls = {
    relax: [
      [0.25, 0.35, 0.2],
      [0.3, 0.4, 0.25],
      [0.35, 0.45, 0.3],
      [0.4, 0.45, 0.3],
      [0.1, 0.15, 0.1],
    ],
    grip: [
      [0.75, 0.95, 0.5],
      [0.8, 1, 0.5],
      [0.85, 1, 0.5],
      [0.85, 1, 0.55],
      [0.35, 0.35, 0.3],
    ],
    fist: [
      [1.4, 1.65, 0.4],
      [1.45, 1.65, 0.4],
      [1.45, 1.65, 0.4],
      [1.35, 1.5, 0.4],
      [0.75, 0.6, 0.7],
    ],
  };
  // Fingerspitze relativ zum Handgelenk (in Ruhehaltung gedreht), für das Schnippen
  function tip(H, c) {
    const a = H.s + "HandIndex",
      q = Q(),
      o = h(a + "1").sub(H.w);
    for (let j = 0; j < 3; j++) {
      q.multiply(q2.setFromAxisAngle(H.ax, c[j]));
      const b = B[id[a + (j + 1)]];
      o.add(
        V(...b.t)
          .sub(V(...b.h))
          .applyQuaternion(q),
      );
    }
    return o;
  }
  // Schnippgriff: Daumen so beugen, dass seine Kuppe außen auf dem Nagel des Zeigefingers liegt
  function pinch(i, c) {
    const H = sides[i],
      q = Q(),
      I = H.s + "HandIndex",
      Th = H.s + "HandThumb",
      a = h(I + "1").sub(H.w);
    for (let j = 0; j < 3; j++) {
      q.multiply(q2.setFromAxisAngle(H.ax, c[j]));
      const b = B[id[I + (j + 1)]],
        l = V(...b.t)
          .sub(V(...b.h))
          .applyQuaternion(q);
      a.addScaledVector(l, j == 2 ? 0.72 : 1);
    }
    a.addScaledVector(H.n.clone().applyQuaternion(q), -0.0135);
    const o0 = h(Th + "1").sub(H.w),
      ls = [1, 2, 3].map((j) => {
        const b = B[id[Th + j]];
        return V(...b.t).sub(V(...b.h));
      }),
      o = V(),
      l = V(),
      lo = [-0.5, -0.1, -0.1, -1.3],
      hi = [1.1, 1.1, 1.2, 1.3];
    const E = (p) => {
      q.setFromAxisAngle(H.f, p[3]);
      o.copy(o0);
      for (let j = 0; j < 3; j++) {
        q.multiply(q2.setFromAxisAngle(H.th, p[j]));
        o.add(
          l
            .copy(ls[j])
            .multiplyScalar(j == 2 ? 0.8 : 1)
            .applyQuaternion(q),
        );
      }
      return o.distanceTo(a) * 100 + 0.05 * (p[0] * p[0] + (p[1] - 0.35) ** 2 + (p[2] - 0.35) ** 2 + p[3] * p[3] * 0.5);
    };
    let best = null,
      be = 1e9;
    for (const s3 of [-0.8, 0, 0.8])
      for (const s0 of [0, 0.6]) {
        let p = [s0, 0.4, 0.4, s3],
          e = E(p),
          st = 0.3;
        while (st > 0.004) {
          let ok = 0;
          for (let j = 0; j < 4; j++)
            for (const d of [-st, st]) {
              const r = p.slice();
              r[j] = Math.max(lo[j], Math.min(hi[j], r[j] + d));
              const v = E(r);
              if (v < e) {
                e = v;
                p = r;
                ok = 1;
              }
            }
          if (!ok) st /= 2;
        }
        if (e < be) {
          be = e;
          best = p;
        }
      }
    best.err = be;
    return best;
  }
  // Faust: Daumen quer über die Mittelglieder von Zeige- und Mittelfinger legen
  function fist(i, open) {
    const H = sides[i],
      q = Q(),
      o = V(),
      l = V(),
      c = curls.fist.map((r) => r.slice()),
      seg = (F, j) => V(...B[id[H.s + "Hand" + F + j]].t).sub(V(...B[id[H.s + "Hand" + F + j]].h)),
      a = V();
    for (const F of ["Index", "Middle"]) {
      const r = c[F == "Index" ? 0 : 1];
      q.setFromAxisAngle(H.ax, r[0]);
      o.copy(h(H.s + "Hand" + F + "1")).sub(H.w).add(l.copy(seg(F, 1)).applyQuaternion(q));
      q.multiply(q2.setFromAxisAngle(H.ax, r[1]));
      o.add(l.copy(seg(F, 2)).multiplyScalar(0.45).applyQuaternion(q)).add(l.copy(H.n).multiplyScalar(-0.013).applyQuaternion(q));
      a.addScaledVector(o, 0.5);
    }
    const T1 = h(H.s + "HandThumb1").sub(H.w),
      ls = [1, 2, 3].map((j) => seg("Thumb", j)),
      E = (p) => {
        q.setFromAxisAngle(H.f, p[3]);
        o.copy(T1);
        for (let j = 0; j < 3; j++) {
          q.multiply(q2.setFromAxisAngle(H.th, p[j]));
          o.add(l.copy(ls[j]).applyQuaternion(q));
        }
        return o.distanceTo(a) * 100 + 0.35 * (p[0] * p[0] + (p[1] - 0.3) ** 2 + (p[2] - 0.5) ** 2 + p[3] * p[3] * 0.5);
      };
    let best = [0.4, 0.4, 0.5, 0],
      be = E(best);
    for (let st = 0.5; st > 0.01; ) {
      let ok = 0;
      for (let j = 0; j < 4; j++)
        for (const d of [-st, st]) {
          const r = best.slice();
          r[j] = Math.max(-0.7, Math.min(1.4, r[j] + d));
          const v = E(r);
          if (v < be) {
            be = v;
            best = r;
            ok = 1;
          }
        }
      if (!ok) st /= 2;
    }
    c[4] = best;
    if (open) c[0] = [0.05, 0.08, 0.05]; // zeigender Finger
    return c;
  }
  function handQ(H, f, n) {
    const F = dirLocal(f).normalize(),
      N = dirLocal(n);
    N.addScaledVector(F, -N.dot(F)).normalize();
    m1.makeBasis(F, N, V().crossVectors(F, N)).multiply(H.base);
    return Q().setFromRotationMatrix(m1);
  }
  function aim(H, wrist, q, curl, k) {
    // wrist: Szenenkoordinaten
    const w = toLocal(wrist);
    if (!H.cur) {
      H.cur = 1;
      H.wp.copy(w);
      H.q.copy(q);
      H.curl = curl.map((c) => c.slice());
      return;
    }
    H.wp.lerp(w, k);
    H.q.slerp(q, k);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) H.curl[i][j] = (H.curl[i][j] || 0) + ((curl[i][j] || 0) - (H.curl[i][j] || 0)) * k;
  }
  function arm(H) {
    const sh = id[H.s + "Shoulder"],
      a = id[H.s + "Arm"],
      f = id[H.s + "ForeArm"],
      n = id[H.s + "Hand"];
    follow(sh);
    rel(sh, Z, (H.s == "Right" ? -1 : 1) * (st.shrug + uAt.value * 0.014)); // Schultern heben
    follow(a);
    const L1 = H.up.distanceTo(H.el),
      L2 = H.el.distanceTo(H.w),
      T0 = v2.copy(H.wp).sub(p[a]),
      dist = Math.min(T0.length(), (L1 + L2) * 0.995),
      dir = T0.clone().normalize();
    const c = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
      sx = H.s == "Right" ? -1 : 1,
      pole = V(sx * 0.75, -0.85, -0.25);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const e = dir
      .clone()
      .multiplyScalar(L1 * c)
      .addScaledVector(pole, L1 * Math.sqrt(Math.max(0, 1 - c * c)));
    v3.copy(H.el).sub(H.up).applyQuaternion(D[a]).normalize();
    D[a].premultiply(q1.setFromUnitVectors(v3, v1.copy(e).normalize()));
    follow(f);
    const w = dir.clone().multiplyScalar(dist).sub(e).normalize();
    v3.copy(H.w).sub(H.el).applyQuaternion(D[f]).normalize();
    D[f].premultiply(q1.setFromUnitVectors(v3, w));
    // Unterarm dreht sich mit der Hand mit
    q2.copy(H.q).multiply(q1.copy(D[f]).invert());
    const pr = q2.x * w.x + q2.y * w.y + q2.z * w.z;
    let an = 2 * Math.atan2(pr, q2.w);
    if (an > Math.PI) an -= 2 * Math.PI;
    if (an < -Math.PI) an += 2 * Math.PI;
    D[f].premultiply(q1.setFromAxisAngle(w, an * 0.55));
    place(n);
    D[n].copy(H.q);
    FN.forEach((F, i) => {
      for (let j = 0; j < 3; j++) {
        const b = id[H.s + "Hand" + F + (j + 1)];
        follow(b);
        if (i == 4 && !j && H.curl[4][3]) rel(b, H.f, H.curl[4][3]);
        const fs = i < 4 ? Math.min(1, (H.curl[i][0] - 1.05) * 3) : 0;
        if (fs > 0) {
          // Faust: Fingerspreizung der Ruhehaltung herausnehmen, damit alle Finger parallel in die Handfläche gehen
          const b1 = B[id[H.s + "Hand" + F + 1]];
          v1.set(...b1.t).sub(v2.set(...b1.h));
          const sp = Math.atan2(v1.dot(H.ax), v1.dot(H.f)) * fs;
          rel(b, v1.copy(H.ax).applyAxisAngle(H.n, j ? -sp : 0), H.curl[i][j]);
          if (!j) rel(b, H.n, sp);
        } else rel(b, i == 4 ? H.th : H.ax, H.curl[i][j]);
        if (H.spread && !j && i < 4) rel(b, H.n, H.spread[i]);
      }
    });
  }
  let fpv = null,
    offen = true;
  // Eigenes Leben: Atem ohne festen Takt, winzige Kopfbewegungen, unruhiger Blick, Lider öffnen langsamer als sie schließen
  const n0 = Math.random() * 99,
    leb = { t: 0, lid: 0, x: 0, y: 0, z: 0 },
    welle = (a, b) => Math.sin(leb.t * a + n0) * 0.6 + Math.sin(leb.t * b + n0 * 1.7) * 0.4,
    lebe = () => {
      const t = performance.now() / 1000,
        dt = Math.min(0.1, Math.max(0, t - leb.t));
      leb.t = t;
      const a = Math.sin(t * 1.45 + n0 + 0.7 * Math.sin(t * 0.21 + n0)) * 0.5 + 0.5;
      uAt.value = a * a * (3 - 2 * a) * (0.8 + 0.3 * Math.sin(t * 0.13 + n0));
      leb.x = welle(0.53, 0.91) * 0.012;
      leb.y = welle(0.41, 1.13) * 0.009 - uAt.value * 0.008;
      leb.z = welle(0.33, 0.77) * 0.008;
      uLa.value.set(0.42, 0.62, 0.9).applyAxisAngle(Y, g.rotation.y);
      return dt;
    };
  const R = {
    schatten(an) {
      werfer.forEach((q) => (q.castShadow = an));
    },
    stufe(n) {
      if (n == null || n === stufe) return stufe;
      stufe = n;
      stoffe.forEach((q) => ((q.defines.STUFE = n), (q.needsUpdate = true)));
      if (!fpv) weich.forEach(([q, a]) => (q.visible = n >= a));
      return n;
    },
    fp(on) {
      if (on === fpv) return;
      fpv = on;
      heads.forEach((h) => (h.visible = !on));
      if (!on) mund.forEach((h) => (h.visible = offen));
      if (!on) weich.forEach(([q, a]) => (q.visible = stufe >= a));
      parts.forEach((q) => {
        q.G.setIndex(on ? q.arm : q.full);
        q.me.visible = !on || q.arm.count > 0;
      });
    },
    g,
    st,
    ort: (n) => p[id[n]].clone().multiplyScalar(S).applyAxisAngle(Y, g.rotation.y).add(g.position),
    sides,
    curls,
    heads,
    tip: (i, c) => tip(sides[i], c),
    pinch,
    fist,
    tense(v) {
      uT.value = v;
    },
    // Hand so drehen, dass die gestreckte Zeigefingerspitze genau in Richtung f liegt
    pointQ(i, f, n, c) {
      const H = sides[i],
        a = tip(H, c).normalize(),
        b = H.n.clone().addScaledVector(a, -H.n.dot(a)).normalize(),
        F = dirLocal(f).normalize(),
        N = dirLocal(n);
      N.addScaledVector(F, -N.dot(F)).normalize();
      const o = new T.Matrix4().makeBasis(a, b, V().crossVectors(a, b)).transpose();
      m1.makeBasis(F, N, V().crossVectors(F, N)).multiply(o);
      return Q().setFromRotationMatrix(m1);
    },
    handQ: (i, f, n) => handQ(sides[i], f, n),
    S,
    aim: (i, w, q, c, k) => aim(sides[i], w, q, c, k),
    // Versatz vom Handgelenk (Ruhehaltung) in die Szene drehen
    off: (o, q) => o.clone().applyQuaternion(q).multiplyScalar(S).applyAxisAngle(Y, g.rotation.y),
    wrist: (i) => p[id[sides[i].s + "Hand"]].clone().multiplyScalar(S).applyAxisAngle(Y, g.rotation.y).add(g.position),
    bottleQ(i, n, u) {
      const H = sides[i],
        f = V().crossVectors(n, u).multiplyScalar(-H.sgn);
      if (V().crossVectors(f, n).dot(u) * H.sgn < 0) f.negate();
      return { q: handQ(H, f, n), f };
    },
    mouth() {
      return g.userData.mouth
        .clone()
        .sub(h("Head"))
        .applyQuaternion(D[id.Head])
        .add(p[id.Head])
        .multiplyScalar(S)
        .applyAxisAngle(Y, g.rotation.y)
        .add(g.position);
    },
    // Blickziel in Szenenkoordinaten: Winkel zum Rumpf (yaw, pitch) und Rest für die Augen
    look(w) {
      const e = toLocal(w).sub(p[id.Head]);
      e.y -= 0.09;
      const r = e.clone().applyQuaternion(D[id.Head].clone().invert());
      return { yaw: Math.atan2(e.x, e.z), pitch: Math.atan2(-e.y, Math.hypot(e.x, e.z)), ex: Math.atan2(r.x, r.z), ey: Math.atan2(-r.y, Math.hypot(r.x, r.z)) };
    },
    gaze(x, y) {
      if (eyes) {
        // Auch beim Fixieren steht ein Auge nie still
        const k = Math.floor(leb.t * 1.7 + n0),
          z = (i) => ((Math.sin(k * i) * 43758.5) % 1) * 0.045;
        eyes.morphTargetInfluences[0] = x + z(12.9);
        eyes.morphTargetInfluences[1] = y + z(78.2) * 0.6;
      }
    },
    face(a) {
      const t = performance.now() / 1000;
      leb.lid = Math.max(a[3] || 0, leb.lid * Math.exp(-Math.min(0.1, Math.max(0, t - (leb.lt || 0))) * 17));
      leb.lt = t;
      uK.value = Math.max(0, Math.min(1, leb.lid));
      // Sparsam: hinter geschlossenen Lippen kosten Zähne und Zunge nur Dreiecke. Von Nahem sieht man sie durch den Lippenspalt
      const auf = !o.sparsam || a[1] > 0.04 || a[0] > 0.3 || a[7] > 0.2;
      if (auf !== offen) {
        offen = auf;
        if (!fpv) mund.forEach((h) => (h.visible = auf));
      }
      const w = [0.05 * Math.max(0, welle(0.29, 0.67)), 0, 0, 0, 0.09 * Math.max(0, welle(0.37, 0.83))];
      faces.forEach((m) => {
        for (let i = 0; i < m.morphTargetInfluences.length; i++) m.morphTargetInfluences[i] = i == 3 ? leb.lid : (a[i] || 0) + (w[i] || 0);
      });
    },
    update() {
      lebe();
      D[0].identity();
      p[0].set(st.shift, 84 / S, 0);
      rel(0, X, st.lean * 0.3);
      rel(0, Z, st.sway * 0.25);
      B.forEach((b, i) => {
        if (!i) return;
        const n = b.n;
        if (/^(Right|Left)(Shoulder|Arm|ForeArm|Hand)/.test(n)) return;
        follow(i);
        if (/^Spine/.test(n)) {
          rel(i, X, st.lean / 3);
          rel(i, Y, st.yaw * 0.1);
          rel(i, Z, st.sway * 0.25);
        } else if (n == "Neck") {
          rel(i, Y, st.yaw * 0.35);
          rel(i, X, st.pitch * 0.4 - st.lean * 0.4);
          rel(i, Z, st.roll * 0.4 - st.sway * 0.5);
        } else if (n == "Head") {
          rel(i, Y, st.yaw * 0.55 + leb.x);
          rel(i, X, st.pitch * 0.6 - st.lean * 0.4 + leb.y);
          rel(i, Z, st.roll * 0.6 - st.sway * 0.5 + leb.z);
        } else if (/UpLeg/.test(n)) {
          rel(i, X, -1.48 - st.lean * 0.3);
          rel(i, Y, n[0] == "R" ? -0.12 : 0.12);
        } else if (/(Right|Left)Leg/.test(n)) rel(i, X, 1.45);
      });
      sides.forEach(arm);
      B.forEach((b, i) => {
        bones[i].quaternion.copy(b.p < 0 ? D[i] : q1.copy(D[b.p]).invert().multiply(D[i]));
        if (b.p < 0) bones[i].position.copy(p[0]);
      });
    },
  };
  weich.forEach(([q, a]) => (q.visible = stufe >= a));
  return R;
}
