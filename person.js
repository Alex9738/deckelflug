/* Person: baut einen Menschen aus p0.json / p1.json und bewegt ihn über Gelenke. Einheiten der Szene: 1 = 6 mm.
   Formen und Bilder werden je Datei nur einmal angelegt, viele Gäste teilen sie sich. o macht aus derselben Datei jemand anderen:
     stufe  2 alles, 1 ohne Kleinstrelief, 0 schlicht (auch später mit .stufe(n), Vorgabe für alle: makePerson.stufe)
     farbe  Hemd in dieser Farbe (Stoff und Falten bleiben)   haut, haar  Farbton   bart 0…1   gross  Körpergröße   einfach  weniger Netze für die Ferne
     sparsam  true: für Runden mit vielen: auf Handys auch die Haut der Gäste halb so groß, Zähne nur bei offenem Mund   schatten  false: wirft keinen Schatten (später mit .schatten(an)) */
// Schuhe je Person: Turnschuh?, Schaft, Sohle, Senkel, Socke
/* So sitzt jeder, wenn nichts los ist. kipp Becken nach hinten, rund runder Rücken, dreh und seit Oberkörper gedreht und geneigt,
   sch Schultern rechts/links höher, kopf Neigung, bein je Seite [Knie nach außen, Unterschenkel vor (+) oder zurück (-)] links/rechts,
   kreuz Knöchel gekreuzt, hand rechts/links: flach, auf (Unterarm aufgelegt), falt (Hände ineinander), kinn (aufgestützt), bein (auf dem Oberschenkel, ober = Höhe des Handgelenks darüber) */
const HALTUNG = {
  0: { kipp: 0.072, rund: 0.23, dreh: 0.1, seit: 0.05, sch: [0.05, -0.03], kopf: -0.05, bein: [[0.2, 0.34], [0.3, -0.42]], hand: ["auf", "bein"] },
  1: { kipp: 0.09, rund: 0.28, dreh: -0.05, seit: -0.03, sch: [-0.02, 0.04], kopf: 0.05, bein: [[0.36, 0.1], [0.4, -0.12]], hand: ["falt", "falt"] },
  elke: { kipp: 0.19, rund: 0.24, dreh: -0.1, seit: -0.06, sch: [-0.03, 0.07], kopf: -0.09, bein: [[0.1, 0.3], [0.12, 0.05]], kreuz: 1, hand: ["auf", "kinn"] },
  inge: { kipp: 0.036, rund: 0.17, dreh: 0.06, seit: 0.03, sch: [0.03, -0.02], kopf: 0.07, bein: [[0.03, -0.3], [0.05, -0.1]], hand: ["falt", "falt"] },
  rosi: { kipp: 0.059, rund: 0.22, dreh: 0.12, seit: 0.06, sch: [0.05, -0.04], kopf: 0.08, bein: [[0.14, -0.5], [0.2, 0.3]], hand: ["auf", "bein"], ober: 16 },
  gerda: { kipp: 0.063, rund: 0.29, dreh: -0.04, seit: -0.02, sch: [0.02, 0.03], kopf: -0.06, bein: [[0.06, 0.12], [0.03, -0.16]], hand: ["falt", "falt"] },
  moni: { kipp: 0.045, rund: 0.16, dreh: -0.12, seit: -0.05, sch: [-0.03, 0.05], kopf: 0.06, bein: [[0.12, 0.08], [0.1, 0.32]], kreuz: -1, hand: ["bein", "auf"], ober: 14.5 },
  kalle: { kipp: 0.099, rund: 0.26, dreh: 0.05, seit: 0.03, sch: [0.04, 0.01], kopf: -0.04, bein: [[0.42, -0.1], [0.38, 0.22]], hand: ["auf", "auf"] },
  pit: { kipp: 0.2, rund: 0.22, dreh: -0.1, seit: -0.06, sch: [-0.03, 0.07], kopf: -0.09, bein: [[0.28, -0.48], [0.22, 0.26]], hand: ["auf", "kinn"] },
  schorsch: { kipp: 0.09, rund: 0.3, dreh: -0.06, seit: -0.03, sch: [0, 0.04], kopf: 0.04, bein: [[0.44, 0.16], [0.42, -0.2]], hand: ["flach", "bein"] },
};
const SCHUHE = {
  0: [0, "#87664f", "#4a3b31", "#5a4638", "#3d4350"],
  1: [0, "#5c4f47", "#3a332f", "#463d37", "#4b4a4a"],
  elke: [1, "#d9d5cd", "#ebe8e1", "#f0ede6", "#d8d5cf"],
  rosi: [1, "#8c5452", "#e4e0d6", "#ebe7dd", "#cfcac2"],
  gerda: [0, "#6b4a4c", "#40332f", "#533c3d", "#a3978c"],
  inge: [0, "#8a6c55", "#4a3a30", "#604b3d", "#6d6259"],
  moni: [1, "#c2b49c", "#e2dccf", "#ebe6db", "#e0dbd0"],
  kalle: [1, "#4d5a73", "#e2ded3", "#e9e5db", "#c9c6c0"],
  pit: [1, "#dfddd8", "#ebe9e3", "#f0eee9", "#41444c"],
  schorsch: [0, "#957a5c", "#4b3d32", "#6e5a47", "#6a6e68"],
};
function makePerson(T, d, k, tex, o = {}) {
  // Neue Gäste (leute/*.bin) teilen sich Zähne und Wimpern mit p0 und bringen ihre Form schon ausgepackt mit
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
    if (/shoes/.test(m.tex)) return;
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
      envMapIntensity: m.kind == "eyes" ? 1.2 : hair ? 0.14 : m.kind == "body" ? 0.62 : 0.34,
    });
    mat.defines.STUFE = stufe;
    stoffe.push(mat);
    if (m.nrm) mat.normalScale.set(m.fal ? 1 : 1.5, m.fal ? 1 : -1.5); // Falten der Kleidung (Y wie in glTF)
    if (m.kind == "body" && o.haut) mat.color.multiply(LIN(o.haut));
    if (m.nrm) (mat.onBeforeCompile = atme), (mat.customProgramCacheKey = () => "atem");
    if (m.kind == "clothes" && (o.farbe || d.hemd) && m.hm) {
      // Hemd umfärben: Webmuster und Falten kommen aus der Helligkeit des Stoffs. Hose und Schuhe bleiben
      mat.onBeforeCompile = (s) => {
        atme(s);
        s.uniforms.uF = { value: LIN(o.farbe || d.hemd) };
        s.uniforms.uG = { value: m.hm ? 1.15 : 6.5 };
        s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying float vO; ${m.hm ? "attribute float hemd;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvO = ${m.hm ? "hemd" : "smoothstep(.93, .97, position.y)"};`);
        // Hemd liegt für die Tiefe 1,2 cm weiter vorn: Haut und Rockbund drücken nicht durch. Bei Schorsch liegt der Latz darüber
        if (m.hm && d.name != "schorsch") s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
          vec4 vz = projectionMatrix * (mvPosition + vec4(0., 0., 2. * hemd, 0.)); gl_Position.z = vz.z / vz.w * gl_Position.w;`);
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vO; uniform vec3 uF; uniform float uG; float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float gv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x), mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x), f.y); }")
          .replace(
            "#include <map_fragment>",
            // k = 1: Die Streifen sind in die Textur gemalt und verzerren an den Schultern, darum einfarbig mit feinem Garn. Falten kommen aus der Normalentextur
            `#include <map_fragment>
            float hl = ${k && !m.fal ? ".44 + .14 * (1. - smoothstep(.2, .7, max(fwidth(vUv.x), fwidth(vUv.y)) * 420.)) * sin(vUv.x * 2600.) * sin(vUv.y * 2600.)" : "dot(diffuseColor.rgb, vec3(.3, .55, .15)) * uG"};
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
      mat.customProgramCacheKey = () => "hemd" + k + !!m.hm + !!m.fal + (d.name == "schorsch");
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
          diffuseColor.rgb = mix(mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .55) * (.74 + 1.5 * (1. - smoothstep(.01, .14, dot(diffuseColor.rgb, vec3(.33))))), diffuseColor.rgb, ws);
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
      mat.customProgramCacheKey = () => "haut" + !m.alt;
      mat.bumpMap = mat.map; // Poren und Falten aus der Hauttextur
      mat.bumpScale = 0.12;
      // Ohren (Licht scheint durch), glattere Haut an Stirn und Nase, Lippen: aus der Lage zu Augen und Zähnen
      const mi = (k, c, v) => ((q) => q.lo[c] + q.s[c] * 65535 * v)(d.meshes.find((q) => q.kind == k)),
        ay = mi("eyes", 1, 0.5),
        az = mi("eyes", 2, 1),
        zy = mi("teeth", 1, 0.5),
        zz = mi("teeth", 2, 1),
        zo = new Uint8Array(m.n * 4),
        gl = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
        gk = (x, y, z) => Math.exp(-(x * x + y * y + z * z));
      let nase = [0, 0, -9];
      for (let i = 0; i < P.length; i += 3) if (P[i + 1] < ay && P[i + 1] > zy && Math.abs(P[i]) < 0.01 && P[i + 2] > nase[2]) nase = [0, P[i + 1], P[i + 2]];
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i],
          y = P[i + 1],
          z = P[i + 2];
const j = (i / 3) * 4;
        zo[j] = 255 * gl(0.066, 0.078, Math.abs(x)) * gl(-0.075, -0.06, y - ay) * gl(0.05, 0.035, y - ay) * gl(-0.03, -0.05, z - az);
        zo[j + 1] = 255 * Math.min(1, gk(x / 0.017, (y - nase[1] - 0.008) / 0.024, (z - nase[2]) / 0.03) + 0.75 * gk(x / 0.045, (y - ay - 0.055) / 0.025, (z - az) / 0.05) + 0.4 * gk((Math.abs(x) - 0.042) / 0.018, (y - ay + 0.03) / 0.015, (z - az) / 0.05));
        zo[j + 2] = 255 * gl(1.25, 0.75, Math.hypot(x / 0.027, (y - zy) / 0.0135)) * gl(-0.012, 0, z - zz);
        // Durchblutung: Wangen, Nase, Kinn, Augenwinkel
        zo[j + 3] = 255 * Math.min(1, gk((Math.abs(x) - 0.047) / 0.022, (y - (ay + zy) / 2 - 0.004) / 0.022, (z - az + 0.01) / 0.05) + 0.9 * gk(x / 0.016, (y - nase[1]) / 0.014, (z - nase[2]) / 0.02) + 0.45 * gk(x / 0.02, (y - zy + 0.04) / 0.012, (z - zz) / 0.04));
      }
      G.setAttribute("zone", new T.BufferAttribute(zo, 4, true));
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
        s.uniforms.uF2 = { value: 0.84 };
        s.uniforms.uN = { value: B[id.Head].h[1] * 420 };
        s.uniforms.uH = { value: new T.Color(o.haar || m.hc).convertSRGBToLinear().multiplyScalar(0.55) };
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nattribute vec3 beard; attribute float tipm; attribute vec4 zone; varying vec4 vZo; varying vec3 vB; varying vec2 vF; uniform float uZ; uniform float uK; varying float vT;")
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, vec3(objectNormal.x, .25, 1.), beard.z * uK * .9));")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvZo = zone; vB = vec3(beard.xy, beard.z * (1. - uK * .75)); vT = tipm; vF = vec2(atan(position.x, position.z - uZ) * 70., position.y * 420.);");
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
          varying vec3 vB; varying vec4 vZo; varying vec2 vF; varying float vT; float haOhr = 0.; vec3 hautSchatten(float s) { return pow(vec3(s), vec3(.6, .95, 1.08)); } uniform vec2 uS; uniform float uT, uA, uN, uF2; uniform vec4 uB; uniform vec3 uH; float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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
          float fle = vn(hu * 95. + 3.);
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.05, .82, .79), clamp(vZo.w * (.45 + .75 * blot) + (fle - .5) * .26, 0., 1.)); diffuseColor.rgb *= .955 + .09 * fle;
          haOhr = vZo.x; diffuseColor.rgb *= mix(vec3(1.), vec3(1.1, .9, .86), vZo.x); diffuseColor.rgb *= mix(vec3(1.), vec3(.8, .66, .62), vB.z); diffuseColor.rgb *= .95 + .1 * pore; diffuseColor.rgb *= mix(vec3(1.), vec3(1.02, .8 - .22 * uT, .76 - .24 * uT), vT); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .25 + uB.rgb * uB.rgb * .75, bA); diffuseColor.rgb = mix(diffuseColor.rgb, uH * (.75 + .5 * strand), sA);`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + .04 + (pore - .5) * .34 + (fle - .5) * .16 + (blot - .5) * .12 + max(bA, sA) * .3 - vZo.y * (.1 + .16 * blot) - lip * .24, .2, 1.);",
          )
          .replace(
            "#include <normal_fragment_maps>",
            // Kleinstrelief: Poren und feine Fältchen fangen das Licht einzeln
            `#include <normal_fragment_maps>
            #if STUFE > 1
            { float ph = (vn(hu * 420.) * .7 + vn(hu * 900.) * .8 + vn(hu * vec2(2300., 1900.)) * .5) * fine * (1. - .6 * lip) * (1. - bA); normal = perturbNormalArb(-vViewPosition, normal, vec2(dFdx(ph), dFdy(ph)) * .034, faceDirection); }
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
        s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= smoothstep(.3, 1., texture2D(map, vUv).a) * .62;");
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
              return (vec3(.018) * pow(max(1. - x * x, 0.), 60.) + (haF * .5 + .006) * pow(max(1. - y * y, 0.), 14.) * .55) * haK * (.1 + 2.2 * haS * haS);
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
    if (hair && !o.einfach && !(HANDY && o.sparsam)) {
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
  const h = (n) => V(...B[id[n]].h);
  // Schuhe und Socken: Form und Bilder aus Schuh (unten), Farben und Machart je Person
  const HA = HALTUNG[d.name || k] || HALTUNG[0],
    SITZ = 84, // Höhe der Hüfte über dem Boden, passend zum Hocker
    fuss = d.fuss || { sohle: -0.025 },
    gk = (B[id.LeftToeBase].h[2] - B[id.LeftFoot].h[2]) / 0.148;
  {
    const F = B[id.LeftFoot].h,
      y0 = fuss.sohle,
      grob = !!o.einfach,
      socke = fuss.socke || [0.06, 0.1, 0.13].map((y) => [y0 + y * gk, F[0], F[2], 0.034 * gk, 0.044 * gk]),
      art = SCHUHE[d.name || k] || SCHUHE[0],
      [sport, ...far] = art;
    d.schuh = d.schuh || {};
    const G0 = (d.schuh[grob] =
      d.schuh[grob] ||
      (() => {
        const f = Schuh.form(T, { sohle: y0, k: gk, x: F[0], z: F[2], socke }, sport, far, grob),
          n = f.P.length / 3,
          G = new T.BufferGeometry(),
          po = new Float32Array(n * 6),
          ji = new Uint8Array(n * 8),
          wt = new Uint8Array(n * 8);
        for (let q = 0; q < 2; q++)
          for (let i = 0; i < n; i++) {
            const j = q * n + i;
            po.set([f.P[i * 3] * (q ? -1 : 1), f.P[i * 3 + 1], f.P[i * 3 + 2]], j * 3);
            const s = q ? "Right" : "Left",
              w = Math.round(f.SK[i] * 255);
            ji.set([id[s + "Foot"], id[s + "Leg"], 0, 0], j * 4);
            wt.set([255 - w, w, 0, 0], j * 4);
          }
        const ix = f.I.slice();
        for (let i = 0; i < f.I.length; i += 3) ix.push(f.I[i] + n, f.I[i + 2] + n, f.I[i + 1] + n);
        G.setAttribute("position", new T.BufferAttribute(po, 3));
        G.setAttribute("uv", new T.BufferAttribute(new Float32Array(f.U.concat(f.U)), 2));
        G.setAttribute("color", new T.BufferAttribute(new Float32Array(f.C.concat(f.C)), 3));
        G.setAttribute("skinIndex", new T.BufferAttribute(ji, 4));
        G.setAttribute("skinWeight", new T.BufferAttribute(wt, 4, true));
        G.setIndex(ix);
        G.computeVertexNormals();
        // Naht an der Ferse: gleiche Punkte, gleiche Normale
        const N = G.attributes.normal.array,
          m = {};
        for (let i = 0; i < n * 2; i++) (m[[0, 1, 2].map((c) => Math.round(po[i * 3 + c] * 2e4))] = m[[0, 1, 2].map((c) => Math.round(po[i * 3 + c] * 2e4))] || []).push(i);
        for (const q of Object.values(m))
          if (q.length > 1) {
            const v = V(0, 0, 0);
            q.forEach((i) => v.add(V(N[i * 3], N[i * 3 + 1], N[i * 3 + 2])));
            v.normalize();
            q.forEach((i) => N.set([v.x, v.y, v.z], i * 3));
          }
        return G;
      })());
    const G = new T.BufferGeometry();
    for (const n in G0.attributes) G.setAttribute(n, G0.attributes[n]);
    G.setIndex(G0.index);
    const bi = Schuh.bilder(T, HANDY),
      me = new T.SkinnedMesh(G, new T.MeshStandardMaterial({ skinning: true, vertexColors: true, map: bi.map, normalMap: bi.nor, roughness: sport ? 0.8 : 0.42, envMapIntensity: 0.6 }));
    me.frustumCulled = false;
    me.castShadow = o.schatten !== false;
    me.userData.schuh = 1;
    me.receiveShadow = true;
    me.bind(skel, new T.Matrix4());
    werfer.push(me);
    g.add(me);
    parts.push({ me, G, full: G.index, arm: new T.BufferAttribute(new Uint16Array(0), 1) });
  }
  const D = B.map(Q),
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
  const st = { lean: 0.12, yaw: 0, pitch: 0.1, face: [0, 0, 0, 0, 0, 0, 0, 0], mood: "idle", sip: 0, roll: 0, sway: 0, shift: 0, shrug: 0, halt: 1 }; // halt: wie stark die eigene Haltung gilt (0 = gerade)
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
    glatt: [
      [0.1, 0.16, 0.1],
      [0.12, 0.2, 0.12],
      [0.12, 0.22, 0.12],
      [0.1, 0.2, 0.12],
      [0.05, 0.1, 0.1],
    ],
    halb: [
      [1.15, 1.2, 0.5],
      [1.2, 1.25, 0.5],
      [1.25, 1.3, 0.5],
      [1.3, 1.3, 0.5],
      [0.3, 0.3, 0.3],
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
    rel(sh, Z, (H.s == "Right" ? -1 : 1) * (st.shrug + uAt.value * 0.014 + HA.sch[H.s == "Right" ? 0 : 1] * hw)); // Schultern heben
    follow(a);
    const L1 = H.up.distanceTo(H.el),
      L2 = H.el.distanceTo(H.w),
      T0 = v2.copy(H.wp).sub(p[a]),
      dist = Math.min(T0.length(), (L1 + L2) * 0.995),
      dir = T0.clone().normalize();
    const c = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist),
      sx = H.s == "Right" ? -1 : 1,
      quer = L1 * Math.sqrt(Math.max(0, 1 - c * c)),
      pole = V(sx * 0.4, -0.85, -0.5);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    // Hand auf oder über dem Tisch: Ellbogen nach hinten statt zum Nachbarn, so tief, dass der Unterarm noch über der Tischkante liegt
    const auf = Math.min(1, Math.max(0, (50 - H.wp.y * S + 125) / 20));
    if (auf > 0) {
      const hin = V(sx * 0.1, 0.45, -1),
        tief = V(sx * 0.02, -0.8, -1),
        ziel = 131.5 / S - p[a].y - dir.y * L1 * c;
      hin.addScaledVector(dir, -hin.dot(dir)).normalize();
      tief.addScaledVector(dir, -tief.dot(dir)).normalize();
      let u = 0,
        o = 1;
      for (let i = 0; i < 6; i++) {
        const m = (u + o) / 2;
        v1.copy(hin).lerp(tief, m).normalize();
        v1.y * quer > ziel ? (u = m) : (o = m);
      }
      pole.lerp(hin.lerp(tief, u).normalize(), auf).normalize();
    }
    if (H.ruh > 0.01) {
      // Ruhehaltung: Punkt auf dem Ellbogenkreis suchen, der neben dem Rumpf, nicht beim Nachbarn und nicht in der Tischplatte liegt
      const qu = V(-dir.z, 0, dir.x).normalize(),
        qv = V().crossVectors(dir, qu),
        E = V(),
        wo = (w) =>
          E.copy(dir)
            .multiplyScalar(L1 * c)
            .addScaledVector(qu, Math.cos(w) * quer)
            .addScaledVector(qv, Math.sin(w) * quer)
            .add(p[a]),
        preis = (w) => {
          wo(w).multiplyScalar(S);
          const x = E.x * sx,
            y = E.y - 125,
            z = E.z,
            hz = H.wp.z * S,
            hy = H.wp.y * S - 125,
            m = (v) => Math.max(0, v) ** 2;
          let k = m(x - 32) * 5 + m(24 - x) * 4;
          if (H.art == "kinn") return m(x - 34) + m(22 - x) + (y - 5) ** 2 * 12 + m(20 - z) * 0.3;
          if (H.art == "bein") return k + m(z - 8) + m(y + 12) * 0.1;
          if (hz > 17) k += m(3.5 - (z < 17 ? y + ((hy - y) * (17 - z)) / (hz - z) : y)) * 6;
          return k + (y - 1) ** 2 * 0.2 + m(z) * 0.2;
        };
      let b = 0,
        bk = 1e9;
      for (let i = 0; i < 24; i++) {
        const k = preis((i * Math.PI) / 12);
        if (k < bk) (bk = k), (b = (i * Math.PI) / 12);
      }
      for (let d = Math.PI / 24; d > 0.004; d /= 2) {
        if (preis(b - d) < bk) bk = preis((b -= d));
        else if (preis(b + d) < bk) bk = preis((b += d));
      }
      v1.copy(qu).multiplyScalar(Math.cos(b)).addScaledVector(qv, Math.sin(b));
      // weich nachführen, falls die beste Lage springt
      H.pol = H.pol ? H.pol.lerp(v1, 0.15) : v1.clone();
      v1.copy(H.pol).addScaledVector(dir, -H.pol.dot(dir)).normalize();
      pole.lerp(v1, H.ruh).normalize();
    } else H.pol = null;
    const e = dir
      .clone()
      .multiplyScalar(L1 * c)
      .addScaledVector(pole, quer);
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
  /* Beine: Die Sohlen stehen fest auf dem Boden (y = 0), das Knie richtet sich nach Beinlänge und Hocker.
     Ein Fuß steht etwas vor, einer etwas zurück, bei jedem ein wenig anders */
  const beine = ["Left", "Right"].map((s, i) => {
    const x = i ? -1 : 1,
      [ob, un, fu, ze] = ["UpLeg", "Leg", "Foot", "ToeBase"].map((n) => id[s + n]),
      hh = h(s + "UpLeg"),
      kk = h(s + "Leg"),
      ff = h(s + "Foot"),
      L1 = hh.distanceTo(kk),
      L2 = kk.distanceTo(ff),
      z = Math.sin(B[id.Head].h[1] * 977 + i * 2.1),
      nei = HA.bein[i][1], // Neigung des Unterschenkels
      aus = Math.min(HA.bein[i][0], "haar" in o ? 0.12 : 1), // Knie nach außen, in der großen Runde sitzen die Nachbarn enger
      hu = hh.clone().sub(h("Hips")).add(V(0, SITZ / S, 0)),
      hoch = Math.max(-0.5, Math.min(0.36, (ff.y - fuss.sohle + L2 * Math.cos(nei) - hu.y) / L1)),
      w = Math.sqrt(1 - hoch * hoch) * L1,
      knie = hu.clone().add(V(x * Math.sin(aus) * w, hoch * L1, Math.cos(aus) * w)),
      ziel = V(HA.kreuz ? -x * 0.045 : knie.x * 0.94, ff.y - fuss.sohle, Math.max(0.12, knie.z + Math.sin(nei) * L2));
    if (HA.kreuz) ziel.z = (i ? -1 : 1) * HA.kreuz * 0.062 + 0.36;
    return { ob, un, fu, ze, L1, L2, knie, ziel, r1: kk.clone().sub(hh).normalize(), r2: ff.clone().sub(kk).normalize(), dreh: HA.kreuz ? -x * 0.12 : x * (0.1 + aus * 0.45 + 0.05 * z) };
  });
  function bein(b) {
    follow(b.ob);
    const di = v2.copy(b.ziel).sub(p[b.ob]),
      l = Math.min(di.length(), (b.L1 + b.L2) * 0.998);
    di.normalize();
    const c = (b.L1 * b.L1 + l * l - b.L2 * b.L2) / (2 * b.L1 * l),
      po = v3.copy(b.knie).sub(p[b.ob]);
    po.addScaledVector(di, -po.dot(di)).normalize();
    const e = di.clone().multiplyScalar(b.L1 * c).addScaledVector(po, b.L1 * Math.sqrt(Math.max(0, 1 - c * c))),
      u = di.multiplyScalar(l).sub(e).normalize();
    D[b.ob].setFromUnitVectors(b.r1, e.normalize());
    place(b.un);
    // Das Knie knickt um eine Achse, der Unterschenkel dreht sich nicht in sich
    D[b.un].copy(D[b.ob]).premultiply(q1.setFromUnitVectors(v1.copy(b.r2).applyQuaternion(D[b.ob]), u));
    place(b.fu);
    D[b.fu].setFromAxisAngle(Y, b.dreh);
    follow(b.ze);
  }
  const RUHIG = typeof matchMedia == "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hw = 1, // Anteil der eigenen Haltung, in der Ich-Sicht 0
    fpv = null,
    sohlen = [],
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
    aim: (i, w, q, c, k) => ((sides[i].ruh = (sides[i].ruh || 0) * (1 - k)), aim(sides[i], w, q, c, k)),
    // Ruhelage der Hand i (0 rechts, 1 links) nach HALTUNG, statt aim() aufrufen. k wie bei aim, finger ersetzt die Fingerhaltung
    ruhe(i, k, finger) {
      const H = sides[i],
        x = i ? 1 : -1,
        art = HA.hand[i],
        beide = HA.hand[0] == HA.hand[1],
        welt = (v) => v.applyAxisAngle(Y, g.rotation.y),
        ruh = H.ruh || 0;
      let w,
        f,
        n = V(0, -1, 0),
        c = finger || curls.relax;
      if (art == "auf") (w = V(x * (beide ? 16 : 19), 129.8, beide ? (i ? 27 : 33) : 31)), (f = V(-x * 0.93, -0.03, 0.36));
      else if (art == "falt") (w = V(x * 14, i ? 132.8 : 129.4, 28)), (f = V(-x * 0.86, i ? -0.1 : 0, 0.5));
      else if (art == "kinn") {
        w = this.mouth().sub(g.position).applyAxisAngle(Y, -g.rotation.y).add(V(x * 1, -20, -1));
        f = V(-x * 0.2, 1, -0.22);
        n = V(-x * 0.45, 0.1, -1);
        c = curls.halb;
      } else if (art == "bein") {
        const b = beine[1 - i];
        f = b.knie.clone().sub(p[b.ob]).normalize();
        w = p[b.ob].clone().lerp(b.knie, 0.52).multiplyScalar(S).add(V(-x * 1, HA.ober || 17.5, 0));
        f.add(V(-x * 0.3, -0.05, 0));
        n = V(-x * 0.12, -1, -0.1);
        if (!finger) c = curls.glatt;
      } else (w = V(x * 22, 128.8, 30)), (f = V(-x * 0.75, -0.06, 0.6));
      aim(H, welt(w).add(g.position), handQ(H, welt(f), welt(n)), c, k);
      H.art = art;
      H.ruh = ruh + (1 - ruh) * k;
    },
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
    // Weiche Schatten unter den Schuhen: schuhSchatten(bar) beim Hinsetzen, schuhSchatten() beim Entfernen
    schuhSchatten(bar) {
      sohlen.forEach((q) => q.parent && q.parent.remove(q)); // Flecken ohne Elternteil räumt bar.js selbst ab
      if (HANDY) werfer.forEach((q) => q.userData.schuh && (q.castShadow = !bar && o.schatten !== false)); // der weiche Fleck genügt dort
      if (!bar) return;
      sohlen = ["Left", "Right"].map((n) => {
        const q = new T.Object3D(),
          f = B[id[n + "Foot"]].h;
        q.position.set(0, fuss.sohle - f[1], 0.055 * gk);
        bones[id[n + "Foot"]].add(q);
        return bar.bodenschatten(q, 7, 0.7, 2);
      });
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
      const auf = (!o.sparsam && !HANDY) || a[1] > 0.04 || a[0] > 0.3 || a[7] > 0.2;
      if (auf !== offen) {
        offen = auf;
        if (!fpv) mund.forEach((h) => (h.visible = auf));
      }
      const ernst = Math.min(1, (a[1] || 0) * 3 + (a[2] || 0) * 2 + (a[5] || 0) * 2 + (a[7] || 0) * 2 + (a[0] || 0) * 2), // freundliche Ruhemiene, solange nichts anderes im Gesicht steht
        w = [(1 - ernst) * (0.2 + 0.05 * Math.sin(n0 * 7)) + 0.07 * Math.max(0, welle(0.29, 0.67)), 0, 0, 0, 0.09 * Math.max(0, welle(0.37, 0.83))];
      faces.forEach((m) => {
        for (let i = 0; i < m.morphTargetInfluences.length; i++) m.morphTargetInfluences[i] = i == 3 ? leb.lid : (a[i] || 0) + (w[i] || 0);
      });
    },
    update() {
      lebe();
      hw = fpv ? 0 : st.halt;
      // Gewicht verlagern: langsam von einer Seite auf die andere, dazwischen lange still
      const vl = RUHIG ? 0 : Math.tanh(2.2 * Math.sin(leb.t * 0.11 + n0) + 1.1 * Math.sin(leb.t * 0.067 + n0 * 2.3)) * hw,
        vr = RUHIG ? 0 : welle(0.083, 0.137) * hw,
        ki = HA.kipp * hw + vr * 0.025,
        ru = HA.rund * hw + vr * 0.045,
        dr = HA.dreh * hw + vl * 0.035,
        se = HA.seit * hw + vl * 0.035;
      // Wer das Kinn aufstützt, sitzt aufrechter, sonst müsste der Ellbogen zum Nachbarn hinaus
      const le = st.lean - 0.28 * sides.reduce((a, H) => a + (H.art == "kinn" ? H.ruh || 0 : 0), 0) * hw;
      D[0].identity();
      p[0].set(st.shift + vl * 0.009, SITZ / S, 0);
      rel(0, Y, dr * 0.3);
      rel(0, X, le * 0.3 - ki);
      rel(0, Z, st.sway * 0.25 - se * 0.35);
      B.forEach((b, i) => {
        if (!i) return;
        const n = b.n;
        if (/^(Right|Left)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|Toe)/.test(n)) return;
        follow(i);
        if (/^Spine/.test(n)) {
          rel(i, X, le / 3 + ru * 0.34 + ki * (n == "Spine" ? 0.6 : 0.2));
          rel(i, Y, st.yaw * 0.1 + dr * 0.24);
          rel(i, Z, st.sway * 0.25 + se * (n == "Spine" ? 0.9 : 0.25));
        } else if (n == "Neck") {
          rel(i, Y, st.yaw * 0.35 - dr * 0.5);
          rel(i, X, st.pitch * 0.4 - le * 0.4 - ru * 0.4);
          rel(i, Z, st.roll * 0.4 - st.sway * 0.5 - se * 0.6 + HA.kopf * hw * 0.4);
        } else if (n == "Head") {
          rel(i, Y, st.yaw * 0.55 + leb.x - dr * 0.5);
          rel(i, X, st.pitch * 0.6 - le * 0.4 + leb.y - ru * 0.5);
          rel(i, Z, st.roll * 0.6 - st.sway * 0.5 + leb.z - se * 0.4 + HA.kopf * hw * 0.6);
        }
      });
      sides.forEach(arm);
      beine.forEach(bein);
      B.forEach((b, i) => {
        bones[i].quaternion.copy(b.p < 0 ? D[i] : q1.copy(D[b.p]).invert().multiply(D[i]));
        if (b.p < 0) bones[i].position.copy(p[0]);
      });
    },
  };
  weich.forEach(([q, a]) => (q.visible = stufe >= a));
  return R;
}

/* Schuhe: eine gerechnete Form für alle. Maße in Metern für Größe 43, Ursprung am Boden unter dem Knöchel, +x außen, +z Zehen.
   wo(a, u): a = 0…1 von der Ferse außen herum über die Zehen, u = 0…1 von der Sohle zum Schaftrand */
const Schuh = (() => {
  const sm = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
    mix = (a, b, x) => a + (b - a) * x,
    rand = (a) => {
      const t = -Math.cos(a * 2 * Math.PI),
        s = Math.sin(a * 2 * Math.PI) >= 0 ? 1 : -1,
        z = 0.0755 + t * 0.1395,
        w = (0.0335 + 0.0155 * sm(0.03, 0.125, z) - 0.006 * Math.exp(-(((z - 0.055) / 0.035) ** 2)) - 0.009 * sm(0.14, 0.215, z)) * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.7), 0.47);
      return [s * w * (s < 0 ? 1.04 : 0.98) + 0.004 * sm(0.02, 0.12, z) - 0.011 * sm(0.12, 0.215, z) - 0.001, z];
    },
    heb = (z) => 0.009 * sm(0.13, 0.22, z) ** 1.5, // Spitze leicht hochgezogen
    wo = (a, u) => {
      const [x, z] = rand(a),
        w = a * 2 * Math.PI,
        f = sm(0.02, 0.2, z), // vorn: runde Kappe, dann Rist
        cx = Math.sin(w) * 0.031,
        cz = -0.006 - Math.cos(w) * 0.047,
        cy = 0.081 - 0.012 * Math.sin(w) ** 2 + 0.024 * sm(-0.2, 1, -Math.cos(w)),
        y0 = 0.021 + heb(z),
        k = 0.3;
      let h, y;
      if (u < k) {
        const q = (u / k) * (Math.PI / 2);
        h = (1 - Math.cos(q)) * mix(0.05, 0.17, f);
        y = y0 + Math.sin(q) * mix(0.028, 0.031, f);
      } else {
        const q = (u - k) / (1 - k);
        h = mix(mix(0.05, 0.17, f), 1, q);
        y = mix(y0 + mix(0.028, 0.031, f), cy, q) - 0.006 * f * Math.sin(q * Math.PI) * (1 - q);
      }
      return [mix(x * 0.965, cx, h), y, mix(mix(0.0755, z, 0.975), cz, h)];
    };
  const BILD = {};
  // Leder oder Leinen, Nähte, Ösen, Sohle, Schnürsenkel, Socke: Helligkeit und Höhe, die Farben kommen je Person an die Punkte
  function bilder(T, klein) {
    if (BILD.map) return BILD;
    const N = klein ? 256 : 512,
      B = N * 2,
      H = new Float32Array(B * N),
      L = new Float32Array(B * N),
      rs = (() => {
        const g = new Float32Array(65536);
        let s = 7;
        for (let i = 0; i < 65536; i++) g[i] = (s = (s * 16807) % 2147483647) / 2147483647;
        return (x, y) => {
          const i = Math.floor(x),
            j = Math.floor(y),
            f = x - i,
            h = y - j,
            q = (a, b) => g[((a & 255) << 8) | (b & 255)];
          return mix(mix(q(i, j), q(i + 1, j), f), mix(q(i, j + 1), q(i + 1, j + 1), f), h);
        };
      })(),
      naht = (d, l) => (Math.abs(d) < 0.0009 ? (((l * 330) % 1) + 1) % 1 < 0.68 ? 1 : -0.7 : 0),
      G = 0.0011;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < B; i++) {
        const v = 1 - (j + 0.5) / N,
          sport = i >= N,
          a = ((i % N) + 0.5) / N;
        let h = 0,
          l = 1;
        if (v < 0.72) {
          const u = v / 0.72,
            [x, y, z] = wo(a, u),
            X = Math.abs(x + 0.004);
          const nu = (d) => {
            h -= Math.exp(-((d / G) ** 2)) * 1.1;
            l *= 1 - 0.35 * Math.exp(-((d / 0.0016) ** 2));
          };
          const st = (d, q) => {
            const n = naht(d, q);
            h += n * 0.7;
            l *= 1 + (n > 0 ? 0.3 : n < 0 ? -0.25 : 0);
          };
          if (sport) {
            // Leinen: Leinwandbindung, Gummikappe, umlaufendes Band
            const kap = z - 0.168 + x * x * 9;
            if (kap > 0) (l *= 1.02), (h += 1.6 * sm(0, 0.0015, kap));
            else {
              const w1 = Math.sin(a * 1500),
                w2 = Math.sin(u * 420);
              h += w1 * w2 * 0.35 + (rs(a * 160, u * 50) - 0.5) * 0.5;
              l *= 0.92 + 0.07 * w1 * w2 + 0.14 * (rs(a * 40, u * 14) - 0.5);
            }
          } else {
            h += (rs(a * 260, u * 95) - 0.5) * 0.75 + (rs(a * 120, u * 40) - 0.5) * 0.5;
            l *= 0.93 + 0.2 * (rs(a * 14, u * 5) - 0.5) + 0.1 * (rs(a * 60, u * 22) - 0.5);
            const kap = z - 0.158 + x * x * 5;
            nu(kap);
            st(kap - 0.0035, x * 1.1);
            st(kap - 0.006, x * 1.1 + 0.002);
            l *= 1 + 0.12 * sm(0.17, 0.21, z);
          }
          // Gehfalten am Ballen
          h += 1.5 * Math.sin((z + 0.012 * rs(x * 90 + 9, 3)) * 780) * Math.exp(-(((z - 0.128) / 0.012) ** 2)) * sm(0.03, 0.05, y) * (0.4 + 0.6 * rs(x * 70, 1));
          // Schnürleiste: zwei Lappen, dazwischen die Zunge
          const le = X - mix(0.0085, 0.012, sm(0.11, 0.03, z)),
            vorn = sm(0.115, 0.108, z);
          if (y > 0.05 && z > 0.012 && z < 0.125) {
            nu(le + (1 - vorn) * 0.05);
            if (le < 0 && z < 0.112) (h -= 1.2), (l *= 0.72);
            st(le - 0.0035, z);
            const la = X - 0.029 - 0.2 * sm(0.06, 0.12, z) * (0.12 - z);
            nu(la);
            st(la + 0.003, z);
            for (let q = 0; q < 5; q++) {
              const r = Math.hypot(X - 0.0165, z - 0.1 + q * 0.0145);
              if (r < 0.0032) (h -= r < 0.0018 ? 2 : -1.4), (l *= r < 0.0018 ? 0.25 : 1.15);
            }
          }
          const fe = z + 0.012 + (y - 0.05) * 0.35;
          nu(fe);
          st(fe + 0.0035, y);
          h += 1.3 * sm(0.9, 0.93, u) + (u > 0.97 ? 0.6 : 0);
          nu((u - 0.89) * 0.06);
          l *= mix(0.55, 1, sm(0, 0.09, u)); // Schmutz und Schatten über der Sohle
        } else if (v < 0.86) {
          // Sohle von der Seite: Rahmen mit Naht, Absatz
          const q = (v - 0.72) / 0.14;
          l = 0.88 + 0.16 * (rs(a * 90, q * 6) - 0.5);
          h = (rs(a * 220, q * 20) - 0.5) * 0.4;
          if (sport) {
            if (Math.abs(q - 0.72) < 0.05) l *= 0.35;
            h += Math.abs(q - 0.72) < 0.08 ? 0.8 : 0;
            if (q < 0.32) h += Math.sin(a * 900) * 0.8;
          } else {
            h -= Math.exp(-(((q - 0.6) / 0.05) ** 2)) * 1.5;
            l *= 1 - 0.4 * Math.exp(-(((q - 0.6) / 0.06) ** 2));
            if (q > 0.75) l *= (a * 150) % 1 < 0.6 ? 1.35 : 0.8;
          }
          l *= mix(0.55, 1, sm(0, 0.35, q));
        } else if (v < 0.93) {
          // Schnürsenkel: Geflecht
          const q = ((v - 0.86) / 0.07) * 6.283;
          h = Math.sin(a * 640 + q * 3) * Math.sin(a * 640 - q * 3);
          l = 0.86 + 0.14 * h;
        } else {
          // Socke: Rippen
          h = Math.sin(a * 6.283 * 46) * 1.1;
          l = 0.82 + 0.16 * Math.sin(a * 6.283 * 46);
        }
        H[j * B + i] = h;
        L[j * B + i] = l;
      }
    const ma = (f) => {
        const c = document.createElement("canvas");
        c.width = B;
        c.height = N;
        const x = c.getContext("2d"),
          d = x.createImageData(B, N);
        for (let j = 0; j < N; j++) for (let i = 0; i < B; i++) d.data.set(f(i, j), (j * B + i) * 4);
        x.putImageData(d, 0, 0);
        const t = new T.CanvasTexture(c);
        t.anisotropy = 4;
        t.flipY = false;
        return t;
      },
      hh = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * B + ((i + B) % B)];
    BILD.map = ma((i, j) => {
      const l = Math.min(255, Math.max(0, L[j * B + i] * 205));
      return [l, l, l, 255];
    });
    const st = klein ? 0.35 : 0.5;
    BILD.nor = ma((i, j) => {
      const x = (hh(i - 1, j) - hh(i + 1, j)) * st,
        y = (hh(i, j + 1) - hh(i, j - 1)) * st,
        n = 127 / Math.hypot(x, y, 1);
      return [128 + x * n, 128 + y * n, 128 + n, 255];
    });
    BILD.map.fest = BILD.nor.fest = true;
    return BILD;
  }
  // f = {sohle, k (Größe), x, z (Knöchel), socke: [[y, x, z, rx, rz] …]} in Metern der Figur; far = [Schaft, Sohle, Senkel, Socke]
  function form(T, f, sport, far, grob) {
    const P = [],
      U = [],
      C = [],
      I = [],
      SK = [],
      n = grob ? 20 : 36,
      m = grob ? 7 : 12,
      uo = sport ? 0.5 : 0,
      punkt = (p, u, v, c, w) => {
        P.push(...p);
        U.push(uo + u * 0.499, 1 - v);
        C.push(...c);
        SK.push(w || 0);
        return P.length / 3 - 1;
      },
      gitter = (nx, ny, fn, um) => {
        const o = [];
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) o.push(fn(i / nx, j / ny, i, j));
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const a = o[j * (nx + 1) + i],
              b = o[j * (nx + 1) + i + 1],
              c = o[(j + 1) * (nx + 1) + i],
              d = o[(j + 1) * (nx + 1) + i + 1];
            um ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d);
          }
        return o;
      },
      [cS, cB, cL, cK] = far.map((c) => new T.Color(c).convertSRGBToLinear().toArray()),
      // Ringe dichter an Kappe und Rand, Punkte dichter an den Zehen
      ta = (a) => a + (0.055 * Math.sin(a * 4 * Math.PI)) / 2,
      tu = [0, 0.07, 0.14, 0.21, 0.29, 0.38, 0.5, 0.63, 0.76, 0.87, 0.95, 1];
    // Schaft und ein Stück Futter nach innen
    gitter(n, m, (a, q, i, j) => {
      a = ta(a);
      const u = grob ? q * (m / (m - 1)) : j < 12 ? tu[j] : 1.1,
        p = wo(a, Math.min(1, u));
      if (u > 1.01) (p[0] *= 0.86), (p[2] = (p[2] + 0.006) * 0.86 - 0.006), (p[1] -= 0.022);
      return punkt(p, a, Math.min(1, u) * 0.715 + 0.002, u > 1.01 ? cS.map((c) => c * 0.25) : cS);
    });
    // Sohle: Boden, Kante, Rahmen
    const so = [
      [0.93, 0.0005, 0.03],
      [1.02, 0.003, 0.15],
      [1.045, 0.013, 0.55],
      [1.04, 0.0205, 0.93],
      [0.95, 0.0225, 0.99],
    ];
    gitter(n, 4, (a, q, i, j) => {
      a = ta(a);
      const [x, z] = rand(a),
        [k, y, v] = so[j];
      return punkt([x * k, y + heb(z), 0.0755 + (z - 0.0755) * (1 + (k - 1) * 0.35)], a, 0.725 + v * 0.13, cB);
    });
    const bo = [];
    for (let i = 0; i < n; i++) {
      const a = ta(i / n),
        [x, z] = rand(a);
      bo.push(punkt([x * 0.93, 0.0005 + heb(z), 0.0755 + (z - 0.0755) * 0.975], 0.1, 0.73, cB.map((c) => c * 0.4)));
    }
    for (let i = 1; i < n - 1; i++) I.push(bo[0], bo[i], bo[i + 1]);
    // Senkel: flache Bänder über der Zunge
    if (!grob) {
      const G = [];
      for (let a = 0.25; a <= 0.75; a += 0.0125) for (let u = 0.3; u <= 1; u += 0.025) G.push(wo(a, u));
      const hoch = (x, z) => {
          let s = 0,
            w = 0;
          for (const p of G) {
            const d = 1 / (1e-7 + ((p[0] - x) ** 2 + (p[2] - z) ** 2) ** 2);
            s += p[1] * d;
            w += d;
          }
          return s / w;
        },
        band = (Q, b, d) => {
          const V3 = (p) => new T.Vector3(...p),
            up = V3([0, 1, 0]),
            q = Q.map(V3);
          gitter(q.length - 1, 4, (t, r, i, j) => {
            const ri = q[Math.min(q.length - 1, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(),
              se = new T.Vector3().crossVectors(up, ri).normalize(),
              ho = new T.Vector3().crossVectors(ri, se),
              e = [
                [-1, 0],
                [0, 1],
                [1, 0],
                [0, -1],
                [-1, 0],
              ][j],
              p = q[i].clone().addScaledVector(se, e[0] * b).addScaledVector(ho, e[1] * d);
            return punkt(p.toArray(), t * 0.12, 0.865 + (j / 4) * 0.06, cL);
          }, 1);
        };
      for (let r = 0; r < 5; r++) {
        const z = 0.1 - r * 0.0145,
          Q = [];
        for (let i = 0; i <= 4; i++) {
          const x = -0.004 + (i / 4 - 0.5) * 0.036,
            zz = z - (r && r < 4 ? (i / 4) * 0.004 : 0);
          Q.push([x, hoch(x, zz) + [0.0015, 0.0065, 0.0085, 0.0065, 0.0015][i], zz]);
        }
        band(Q, 0.0036, 0.0014);
      }
      const z0 = 0.044,
        y0 = hoch(-0.004, z0) + 0.011;
      for (const s of [-1, 1]) {
        const Q = [];
        for (let i = 0; i <= 7; i++) {
          const w = (i / 7) * Math.PI * 2,
            r = (1 - Math.cos(w)) * 0.5,
            x = -0.004 + s * (0.004 + 0.027 * r);
          Q.push([x, Math.max(hoch(x, z0) + 0.005, y0 + 0.002 * Math.sin(w) - 0.02 * r * r), z0 + 0.012 * r + Math.sin(w) * 0.008]);
        }
        band(Q, 0.003, 0.0013);
        band([[-0.004, y0, z0], [-0.004 + s * 0.01, y0 - 0.001, z0 + 0.012], [-0.004 + s * 0.018, hoch(-0.004 + s * 0.018, z0 + 0.026) + 0.005, z0 + 0.026]], 0.003, 0.0012);
      }
    }
    const nS = P.length / 3;
    for (let i = 0; i < nS; i++) {
      P[i * 3] = f.x + P[i * 3] * f.k;
      P[i * 3 + 1] = f.sohle + P[i * 3 + 1] * f.k;
      P[i * 3 + 2] = f.z + P[i * 3 + 2] * f.k;
    }
    // Socke: eigene Maße der Figur, unten am Fuß, oben am Unterschenkel fest
    const R = f.socke;
    gitter(grob ? 8 : 14, R.length - 1, (a, q, i, j) => {
      const [y, x, z, rx, rz] = R[j];
      return punkt([x + Math.sin(a * 6.2832) * rx, y, z - Math.cos(a * 6.2832) * rz], a, 0.94 + q * 0.055, cK, sm(f.sohle + 0.08, f.sohle + 0.15, y));
    });
    return { P, U, C, I, SK };
  }
  return { bilder, form };
})();
