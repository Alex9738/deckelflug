/* Deckelflug: Spielregeln, Physik, Kamera, Eingabe. x quer, z längs (Blau sitzt bei +z), y hoch. */
{
  if (!window.THREE) throw new Error("three.js fehlt");
  const $ = (i) => document.getElementById(i),
    W = {
      HX: 45,
      HZ: 105,
      GZ: 88,
      BX: 11,
      BR: 6,
      R: 3.5,
      CR: 22,
      TX: 66,
      TZ: 134,
      TY: -0.75,
      RINGS: [
        [34, "#e9c46a"],
        [23, "#e0852f"],
        [13, "#b3301f"],
      ],
    };
  W.edge = (r, a) => r * (1 + 0.05 * Math.cos(a * 21)); // Zielfelder in Kronkorkenform
  const SIP = 9,
    LAST = [0, 8, 12, 16], // Sperrstunde: letzte Runde je Flaschenzahl, die letzten zwei zählen doppelt
    WIND = 62,
    FR = 250,
    GR = 1635,
    MAXD = 300,
    GATE = 2.7, // so genau muss ein Korken zwischen den Flaschen liegen (cm vor/hinter der Linie)
    COL = ["#2f6fe0", "#c92f45"];
  let S = { mode: 1, num: 2, lvl: 1, names: ["Alex", "Ben", "Chris", "Dana"], sound: true };
  try {
    Object.assign(S, JSON.parse(localStorage.getItem("deckelflug") || "{}"));
    if (!Array.isArray(S.names) || S.names.length != 4) S.names = ["Alex", "Ben", "Chris", "Dana"];
  } catch (e) {}
  const save = () => {
    if (net) return; // Online-Namen und -Regeln nicht als eigene Einstellung merken
    try {
      localStorage.setItem("deckelflug", JSON.stringify(S));
    } catch (e) {}
  };
  const T = window.THREE,
    calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let bar = null,
    men = [],
    leib = [], // Körperdaten: 0 und 1 von Anfang an, weitere Gäste unter ihrem Namen
    G = null,
    caps = [],
    cur = null,
    phase = "menu",
    t = 0,
    A = 0,
    sp = [0, 0],
    drag = null,
    placing = false,
    top_ = false,
    shot = null,
    after = null,
    wait = 0,
    aiT = 0,
    plan = null,
    ac = null,
    bots = [[], []],
    trans = null,
    tray = null;
  const sgn = (k) => (k ? -1 : 1),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp = (a, b, k) => a + (b - a) * k,
    ease = (u) => u * u * (3 - 2 * u),
    open = () => !$("setup").hidden || !$("note").hidden;

  /* Ton: kurze Geräusche statt Dateien. Der AudioContext entsteht erst bei einer Berührung (iOS). */
  const puff = (...a) => !quiet && bar && bar.puff(...a);
  let quiet = false, // true, während der Computer im Kopf probiert
    out = null,
    nb = null,
    rub = null;
  const last1 = {},
    bus = () => {
      if (!S.sound || quiet || !ac || ac.state != "running") return null;
      return out;
    },
    // gleiche Geräusche nicht übereinander stapeln
    often = (k, ms) => {
      const n = ac ? ac.currentTime * 1000 : 0;
      if (n - (last1[k] ?? -1e9) < ms) return true;
      last1[k] = n;
      return false;
    };
  function wake() {
    if (!S.sound) return;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const cp = ac.createDynamicsCompressor();
        cp.threshold.value = -16;
        cp.ratio.value = 6;
        out = ac.createGain();
        out.gain.value = 0.8;
        out.connect(cp).connect(ac.destination);
        nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // Rutschen: Dauerrauschen, dessen Lautstärke dem Tempo folgt
        const loopy = (f, q, type) => {
          const a = ac.createBufferSource(),
            l = ac.createBiquadFilter(),
            g = ac.createGain();
          a.buffer = nb;
          a.loop = true;
          l.type = type;
          l.frequency.value = f;
          l.Q.value = q;
          g.gain.value = 0;
          a.connect(l).connect(g).connect(out);
          a.start();
          return { l, g };
        };
        rub = loopy(900, 0.8, "bandpass");
        // Bar-Gemurmel: zwei sehr leise Bänder, die langsam an- und abschwellen
        for (const [f, sp1, v] of [
          [260, 0.19, 0.011],
          [620, 0.31, 0.005],
        ]) {
          const b = loopy(f, 1.6, "bandpass"),
            o = ac.createOscillator(),
            g = ac.createGain();
          o.frequency.value = sp1;
          g.gain.value = v * 0.6;
          b.g.gain.value = v;
          o.connect(g).connect(b.g.gain);
          o.start();
        }
      }
      if (ac.state != "running") ac.resume();
    } catch (e) {}
  }
  ["pointerdown", "pointerup", "touchend", "click"].forEach((n) => addEventListener(n, wake, true));
  document.addEventListener("visibilitychange", () => {
    try {
      if (ac) document.hidden ? ac.suspend() : S.sound && ac.resume();
    } catch (e) {}
  });
  const noise = (dur, f, q, v, type = "bandpass", f2 = f, at = 0) => {
    const o = bus();
    if (!o) return;
    try {
      const s = ac.createBufferSource(),
        l = ac.createBiquadFilter(),
        g = ac.createGain(),
        n = ac.currentTime + at;
      s.buffer = nb;
      l.type = type;
      l.frequency.setValueAtTime(f, n);
      l.frequency.exponentialRampToValueAtTime(f2, n + dur);
      l.Q.value = q;
      g.gain.setValueAtTime(Math.max(0.0002, v), n);
      g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
      s.connect(l).connect(g).connect(o);
      s.start(n, Math.random() * 1.5, dur);
    } catch (e) {}
  };
  const ring = (fs, d, v, at = 0, f2 = 1) => {
    const o1 = bus();
    if (!o1) return;
    try {
      const det = 0.97 + Math.random() * 0.06;
      fs.forEach((f, i) => {
        const o = ac.createOscillator(),
          g = ac.createGain(),
          n = ac.currentTime + at,
          e = d / (i * 0.6 + 1);
        o.frequency.setValueAtTime(f * det, n);
        if (f2 != 1) o.frequency.exponentialRampToValueAtTime(f * det * f2, n + e);
        g.gain.setValueAtTime(0.0001, n);
        g.gain.linearRampToValueAtTime(Math.max(0.0002, v / (i + 1)), n + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, n + e);
        o.connect(g).connect(o1);
        o.start(n);
        o.stop(n + e + 0.02);
      });
    } catch (e) {}
  };
  const snd = {
    // p = Kraft: dumpfer Fingerschlag plus kurzer Blechklang
    flick: (p = 0.5) => {
      noise(0.03, 2600, 0.8, 0.25 + 0.3 * p, "bandpass", 900);
      ring([190], 0.06, 0.25 + 0.25 * p, 0, 0.5);
      ring([2350, 3900], 0.05, 0.03 + 0.05 * p);
    },
    cap: (v) => {
      if (often("cap", 25)) return;
      ring([2900, 4700, 7100], 0.05 + 0.07 * v, 0.03 + 0.12 * v);
      noise(0.02, 5200, 1, 0.12 * v);
    },
    // sanft = Pling, fest = Klirren mit Nachklang
    glass: (v) => {
      if (often("glass", 45)) return;
      ring([1780, 4180, 6650], 0.16 + 0.45 * v, 0.025 + 0.13 * v);
      if (v > 0.45) ring([2510, 5480], 0.3 * v, 0.05 * v, 0.018);
      noise(0.025, 3800, 0.7, 0.2 * v);
    },
    wood: (v) => {
      if (often("wood", 40)) return;
      noise(0.08, 480, 1.1, 0.5 * v, "bandpass", 180);
      ring([140], 0.08, 0.2 * v, 0, 0.6);
    },
    // Blech auf Gummi: kurz und stumpf
    tick: (v) => {
      if (often("tick", 30)) return;
      noise(0.03, 1500, 1, 0.16 * v, "bandpass", 500);
      ring([3300], 0.025, 0.03 * v);
    },
    // Blech auf Dielen
    floor: (v) => {
      if (often("floor", 30)) return;
      noise(0.05, 700, 1, 0.3 * v, "bandpass", 250);
      ring([3600, 5900], 0.09, 0.05 * v);
    },
    plop: () => {
      ring([240], 0.16, 0.35, 0, 2.6);
      noise(0.2, 900, 1, 0.12, "bandpass", 2600, 0.05);
      ring([1900, 4300], 0.4, 0.05, 0.03);
    },
    good: () => [523, 659, 784].forEach((f, i) => ring([f, f * 2], 0.28, 0.07, i * 0.09)),
    bottle: () => {
      noise(0.09, 2200, 0.7, 0.2, "bandpass", 5000);
      ring([420], 0.1, 0.2, 0, 0.5);
      [880, 1175].forEach((f, i) => ring([f, f * 2.4], 0.5, 0.07, 0.12 + i * 0.12));
    },
    win: () => [523, 659, 784, 1047].forEach((f, i) => ring([f, f * 2, f * 3], 0.5, 0.07, i * 0.12)),
    // Tempo v in cm/s; klingt von selbst aus, falls keine Meldung mehr kommt
    slide: (v, wet) => {
      if (!bus() || often("slide", 30)) return;
      const n = ac.currentTime,
        k = Math.min(1, v / 320);
      rub.l.frequency.setTargetAtTime((wet ? 1500 : 650) + 1300 * k, n, 0.03);
      rub.g.gain.cancelScheduledValues(n);
      rub.g.gain.setTargetAtTime(v < 8 ? 0 : (wet ? 0.04 : 0.075) * Math.pow(k, 0.7), n, 0.02);
      rub.g.gain.setTargetAtTime(0, n + 0.09, 0.04);
    },
  };
  const buzz = (n) => {
    try {
      !quiet && navigator.vibrate && navigator.vibrate(n);
    } catch (e) {}
  };

  /* Spielablauf */
  const duo = (k) => S.mode == 2 || (S.mode == 3 && !k) || (S.mode == 4 && !!k), // Team k hat zwei Spieler
    tn = (k) => (duo(k) ? S.names[k] + " + " + S.names[k + 2] : S.mode == 0 && k ? "Computer" : S.names[k]);
  const team = () => (G.shot + G.first) % 2,
    isAI = () => (net && net.run ? gone() && !far() : S.mode == 0 && team() == 1);
  const who = () => {
    const k = team();
    return duo(k) ? S.names[k + (G.shot > 1 ? 2 : 0)] : tn(k);
  };
  const trayPos = (c) => ({ x: sgn(c.k) * 55, z: sgn(c.k) * (88 + c.i * 10), y: W.TY });
  function table(ev) {
    if (!S.lvl) return [];
    const o = [],
      far = ev == "wander" ? 13 : 0; // Platz, den das wandernde Glas braucht
    for (const [k, q] of [
      ["glas", 5],
      ["nass", 13],
      ["deckel", 10],
    ])
      for (let i = 0; i < 60; i++) {
        const x = (Math.random() * 2 - 1) * (W.HX - q - 4 - (k == "glas" ? far : 0)),
          z = (Math.random() * 2 - 1) * (k == "glas" ? 26 : 34);
        if (o.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + q + 1 && (!far || p.k != "glas" || Math.abs(p.z - z) > p.r + q))) {
          o.push(k == "glas" && far ? { k, x, z, r: q, x0: x, amp: far, ph: 0, dir: Math.random() < 0.5 ? -1 : 1, v: 0 } : { k, x, z, r: q });
          break;
        }
      }
    return o;
  }
  function fresh() {
    caps.forEach((c) => bar.sn.remove(c.m));
    caps = [];
    for (const k of [0, 1])
      for (const i of [0, 1]) {
        const c = { k, i, st: "tray", vx: 0, vz: 0, y: 0, vy: 0, a: Math.random() * 6, w: 0, tl: 0, ph: 0, rx: 0, m: bar.cap(k) };
        Object.assign(c, trayPos(c));
        caps.push(c);
      }
  }
  const EV = {
    nass: ["Verschüttet!", "Alles rutschig. Weniger ziehen reicht."],
    wackel: ["Wackeltisch!", "Der Bierdeckel unterm Tischbein ist weg."],
    dunkel: ["Licht aus!", "Der Wirt hat die Rechnung nicht bezahlt."],
    dreh: ["Verdreht!", "Links ist rechts und rechts ist links."],
    tanz: ["Tanzende Flaschen!", "Ihr Lieblingslied läuft."],
    zug: ["Durchzug!", "Wer hat die Tür offen gelassen?"],
    wander: ["Das Glas haut ab!", "Es sucht jemanden, der abwäscht."],
    flummi: ["Gummi-Abend!", "Heute prallt alles doppelt so gern."],
  };
  const pickEv = () => {
      if (!S.lvl) return "";
      G.seen = G.seen || [];
      let k = Object.keys(EV).filter((e) => !G.seen.includes(e)); // erst alle einmal, dann von vorn
      if (!k.length) (G.seen = [G.ev]), (k = Object.keys(EV).filter((e) => e != G.ev));
      if (Math.random() > (S.lvl > 1 ? 0.9 : 0.75)) return "";
      const e = k[(Math.random() * k.length) | 0];
      G.seen.push(e);
      return e;
    },
    any = (a) => a[(Math.random() * a.length) | 0];
  // Meldungen: einblenden, stehen lassen, ausblenden (ohne CSS-Animation nutzbar)
  const showing = {};
  function flash(id, cls, ms) {
    const e = $(id);
    clearTimeout(showing[id]);
    e.className = "";
    void e.offsetWidth;
    e.className = cls;
    if (!ms) return;
    showing[id] = setTimeout(() => {
      e.classList.add("weg");
      showing[id] = setTimeout(() => (e.className = ""), 320);
    }, ms);
  }
  function toast(h, p) {
    if (net && net.run && !applying) say({ m: "toast", h, p });
    $("toast").innerHTML = "<b></b><span></span>";
    $("toast").firstChild.textContent = h;
    $("toast").lastChild.textContent = p || "";
    flash("toast", "show", 2900);
  }
  const stat = () => (G.stat = G.stat || { hit: [0, 0], kick: [0, 0], btl: [0, 0] }); // Zähler fürs Spielende
  const bxOf = (k, i) => (i ? 1 : -1) * W.BX + (G && G.off ? G.off[k] : 0);
  // Tanzende Flaschen und wanderndes Glas. Liegt ein Korken im Weg, drehen sie um, statt ihn zu durchdringen.
  function drift(dt) {
    if (!G) return;
    const free = (x, z, r, x0) =>
      !caps.some(
        (c) =>
          c.st == "go" &&
          !c.cup &&
          Math.hypot(c.vx, c.vz) < 25 &&
          Math.hypot(c.x - x, c.z - z) < r + W.R + 0.05 &&
          Math.abs(c.x - x) < Math.abs(c.x - x0),
      );
    // Liegt am Abschussplatz schon ein Korken, macht er dem neuen Platz
    if (cur && cur.st == "spot")
      for (const c of caps) {
        const d = Math.hypot(c.x - cur.x, c.z - cur.z);
        if (c.st != "go" || c.cup || d >= 2 * W.R + 0.05) continue;
        const u = Math.min(2 * W.R + 0.06 - d, dt * 40);
        c.x += (d < 0.01 ? 1 : (c.x - cur.x) / d) * u;
        c.z += (d < 0.01 ? 0 : (c.z - cur.z) / d) * u;
        c.y = ground(c);
        lie(c);
      }
    G.off = G.off || [0, 0];
    G.ph = G.ph || [0, 0];
    G.dir = G.dir || [1, -1];
    G.vb = [0, 0];
    for (const k of [0, 1]) {
      const old = G.off[k];
      if (G.ev != "tanz") {
        G.ph[k] = 0;
        G.off[k] = Math.abs(old) < 0.01 ? 0 : old * Math.exp(-dt * 4);
        continue;
      }
      const ph = G.ph[k] + dt * 1.6 * G.dir[k],
        n = 7 * Math.sin(ph);
      if ([-W.BX, W.BX].every((b) => free(b + n, sgn(k) * W.GZ, W.BR, b + old))) {
        G.ph[k] = ph;
        G.off[k] = n;
        G.vb[k] = (n - old) / dt;
      } else G.dir[k] *= -1;
    }
    for (const o of G.obs) {
      if (!o.amp) continue;
      const ph = o.ph + dt * 1.1 * o.dir,
        x = o.x0 + o.amp * Math.sin(ph);
      if (free(x, o.z, o.r, o.x)) {
        o.v = (x - o.x) / dt;
        o.ph = ph;
        o.x = x;
      } else (o.dir *= -1), (o.v = 0);
    }
    for (const c of caps) if (c.cup) (c.x = c.cup.x), (c.z = c.cup.z); // Korken im Glas fährt mit
  }
  function newGame() {
    G = { left: [S.num * SIP, S.num * SIP], drunk: [0, 0], shot: 0, first: 0, round: 1, side: [1, 1], obs: table(), ev: "", gates: [0, 0], max: LAST[S.num], seen: [], wer: naechste };
    besetze();
    vormerken();
    fresh();
    stat();
    hud.k = hud.w = "";
    $("toast").className = "";
    $("setup").hidden = $("note").hidden = true;
    moods("idle", "idle");
    turn();
  }
  function turn() {
    const k = team(),
      old = cur || shot;
    cur = caps.find((c) => c.k == k && c.i == (G.shot > 1 ? 1 : 0));
    const s = G.side[k];
    move(cur, s * (W.HX - 11), sgn(k) * (W.HZ - 11));
    if ((shot && shot.k != k) || !shot) trans = { t, from: bar.cam.position.clone(), look: look.clone(), s: sgn(k) };
    shot = null;
    if (men.some((m) => /cheer|sad/.test(m.st.mood) && t - m.st.since < 1)); // Reaktion auf den letzten Schuss läuft noch
    else if (Math.random() < 0.35 && men[1 - k]) {
      men[1 - k].st.mood = "drink";
      men[1 - k].st.since = t;
    } else if (men[1 - k]) men[1 - k].st.mood = "idle";
    phase = "aim";
    placing = false;
    drag = null;
    aiT = t + 2.1;
    plan = null;
    setSpin(0, 0);
    face();
    hud();
    pub(null);
    if (!applying && G.ev == "zug" && (!G.told || G.told != k + 1)) {
      G.told = k + 1;
      toast(G.shot ? "Es zieht!" : EV.zug[0], "Der Korken driftet nach " + (G.wind * sgn(k) > 0 ? "rechts" : "links") + ".");
    }
  }
  function move(c, x, z) {
    c.fly = { t, x: c.x, y: c.y, z: c.z, X: x, Y: x > W.HX || x < -W.HX ? W.TY : 0, Z: z, a: c.a };
    c.st = "fly";
    c.x = x;
    c.z = z;
    c.vx = c.vz = c.vy = c.w = c.tl = 0;
    c.rx = 0;
    c.tip = 0;
    c.cup = null;
    c.told = 0;
    c.gate = false;
  }
  function face() {
    A = Math.atan2(-sgn(cur.k) * (W.GZ - 13) - cur.z, 0 - cur.x);
  }
  function setSpin(x, y) {
    const d = Math.max(1, Math.hypot(x, y));
    sp = [x / d, y / d];
    $("dot").style.left = 50 + sp[0] * 36 + "%";
    $("dot").style.top = 50 + sp[1] * 36 + "%";
    const h = Math.abs(sp[0]) < 0.12 ? "" : sp[0] < 0 ? "Kurve links" : "Kurve rechts",
      v = sp[1] < -0.15 ? "Schieben" : sp[1] > 0.3 ? "Hüpfen" : "";
    $("sl").textContent = [v, h].filter(Boolean).join(" + ") || "Gerade";
    if ((x || y) && tip == 1) tip = 2;
  }
  function hud() {
    $("hud").hidden = !G || !$("setup").hidden;
    $("hud").classList.toggle("duo", S.mode > 1);
    if (!G) return;
    [
      ["a", 0],
      ["b", 1],
    ].forEach(([c, k]) => {
      $("n" + c).textContent = tn(k);
      $("t" + c).classList.toggle("on", phase != "aim" || team() == k);
      const l = G.left[k],
        n = Math.max(1, Math.ceil(l / SIP)),
        m = Math.min(5, Math.max(n, S.num));
      let h = "";
      for (let i = 0; i < m; i++) h += `<i style="--f:${clamp((l - i * SIP) / SIP, 0, 1) * 100}%"></i>`;
      $("f" + c).innerHTML = h + `<span>${l}</span>`;
      $("f" + c).setAttribute("aria-label", l + " Schlücke übrig");
      if (bots[k].length) {
        const lv = l > 2 * SIP ? [1, 1] : [Math.min(1, l / SIP), clamp((l - SIP) / SIP, 0, 1)];
        bots[k].forEach((b, i) => b.fill(lv[i]));
      }
    });
    const ok = phase == "aim" && !isAI() && !far();
    $("dock").classList.toggle("off", !ok || open());
    $("spin").style.setProperty("--t", COL[team()]);
    $("pl").textContent = placing ? "Fertig" : "Korken setzen";
    $("put").classList.toggle("go2", placing);
    $("view").hidden = placing || calm; // calm zeigt immer von oben
    $("vl").textContent = top_ ? "Normale Sicht" : "Von oben";
    $("view").setAttribute("aria-pressed", top_);
    $("spinbox").hidden = placing;
    const ev = EV[G.ev];
    $("evt").hidden = !ev || !$("note").hidden;
    if (ev) $("evn").textContent = ev[0].replace("!", "");
    // Wer ist dran: einmal pro Zug, bei Spielerwechsel groß als Weitergabe
    const key = open() || phase != "aim" ? "" : placing ? "put" : G.round + "/" + G.shot;
    if (key == hud.k) return;
    if (!key) {
      if (open()) {
        $("say").className = "";
        if (G.over) $("toast").className = "";
      }
      if (hud.k == "put") hud.k = "";
      return;
    }
    const back = hud.k == "put";
    hud.k = key;
    if (back) return void ($("say").className = "");
    const w = who(),
      pass = !placing && !isAI() && !net && S.mode && hud.w && hud.w != w;
    $("say").innerHTML = pass
      ? '<svg width="17" height="26" viewBox="0 0 17 26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="1.5" y="1.5" width="14" height="23" rx="3.5"/><path d="M7 20.5h3"/></svg><span></span>'
      : "<span></span>";
    $("say").lastChild.textContent = placing
      ? "Korken in eine Ecke schieben"
      : isAI()
        ? "Computer zielt"
        : pass
          ? "Handy an " + w
          : (net && !far() ? "Du" : w) + (G.round + G.shot > 1 ? (net && !far() ? " bist" : " ist") + " dran" : net && !far() ? " fängst an" : " fängt an");
    if (!placing) hud.w = w;
    $("say").style.setProperty("--t", COL[team()]);
    flash("say", placing ? "stay" : pass ? "pop big" : "pop", placing ? 0 : pass ? 2600 : 1900);
  }

  /* Kurze Anleitung am Tisch: läuft neben dem Spiel, blockiert nichts */
  const TIPS = [
    ["Ziehen und loslassen", "Finger auf den Korken, nach unten ziehen, loslassen. Weiter ziehen heißt fester schnippen."],
    ["Treffpunkt wählen", "Tippe auf den runden Korken unten links: Seite gibt eine Kurve, oben schiebt nach, unten lässt hüpfen."],
    ["Korken setzen", "Damit verschiebst du deinen Korken in der Ecke oder wechselst auf die andere Seite."],
  ];
  let tip = 0,
    tipSeen = -1;
  try {
    if (localStorage.getItem("deckelflug-tipp")) tip = 9;
  } catch (e) {}
  const tipEnd = () => {
    tip = 9;
    try {
      localStorage.setItem("deckelflug-tipp", "1");
    } catch (e) {}
  };
  function coach() {
    if (tip == 3) tipEnd();
    const on = tip < 3 && !!G && ready() && !placing && !(drag && drag.p);
    $("coach").hidden = !on;
    $("ghost").hidden = !on || tip > 0 || !!drag;
    $("dock").classList.toggle("dim", !!(drag && drag.p));
    $("spinbox").classList.toggle("hint", on && tip == 1);
    $("put").classList.toggle("hint", on && tip == 2);
    if (!on) return;
    $("say").className = "";
    if (tipSeen != tip) {
      tipSeen = tip;
      $("ch").textContent = TIPS[tip][0];
      $("cp").textContent = TIPS[tip][1];
      $("cc").textContent = tip + 1 + " von 3";
      $("cn").textContent = tip == 2 ? "Los geht's" : "Weiter";
    }
    if (!tip) {
      const q = spot();
      $("ghost").style.transform = `translate(${q.x}px,${q.y}px)`;
    }
  }
  $("cn").onclick = () => tip++;
  $("cx").onclick = tipEnd;
  const sway = () => {
    if (!G || !cur) return 0;
    const m = Math.min(0.07, G.drunk[cur.k] * 0.004) + (drag && drag.pull ? 0.002 + Math.min(0.06, Math.max(0, t - drag.t0 - 1.2) * 0.018) : 0);
    return m * (Math.sin(t * 2.3) + 0.5 * Math.sin(t * 3.7 + 1));
  };
  function shoot(a, p) {
    if (cur.st == "fly") return;
    shot = { k: cur.k, x: cur.x, z: cur.z, a, t, p, c: cur, sx: sp[0], sy: sp[1] };
    phase = "flick";
    if (net && net.run && !applying) say({ m: "shot", a, p, sp, x: cur.x, z: cur.z, t, G: { off: G.off, ph: G.ph, dir: G.dir, obs: G.obs } });
    if (!tip && !isAI() && !far()) tip = 1;
    hud();
  }
  function push(c, a, p, sx, sy) {
    const v = Math.sqrt(2 * FR * Math.max(0.05, p) * MAXD);
    c.vx = Math.cos(a) * v;
    c.vz = Math.sin(a) * v;
    c.st = "go";
    c.cv = sx;
    c.push = Math.max(0, -sy);
    c.vy = sy > 0.3 ? sy * Math.min(245, v * 0.8) : 0;
    c.y = c.vy ? 0.01 : 0;
    c.w = (10 + p * 26) * (sx < 0 ? -1 : 1);
    c.tl = 0.05;
  }
  function launch() {
    const c = shot.c;
    push(c, shot.a, shot.p, shot.sx, shot.sy);
    cur = null;
    phase = "move";
    wait = 0;
    acc = 0;
    shot.was = caps.filter((q) => q.k != c.k && q.st == "go" && onMat(q));
    shot.wz = shot.was.map((q) => Math.max(1, zone(q)));
    snd.flick(shot.p);
    buzz(14);
  }
  const onMat = (c) => Math.abs(c.x) < W.HX && Math.abs(c.z) < W.HZ,
    zone = (c) => {
      if (c.st != "go" || c.gate || !onMat(c)) return 0;
      if (c.cup) return 3;
      const dz = c.z + sgn(c.k) * W.GZ,
        d = Math.hypot(c.x, dz),
        a = Math.atan2(dz, c.x);
      return d < W.edge(W.RINGS[2][0], a) ? 3 : d < W.edge(W.RINGS[1][0], a) ? 2 : d < W.edge(W.RINGS[0][0], a) ? 1 : 0;
    };
  const moods = (a, b) => {
    if (net && net.run && !applying) say({ m: "mood", a, b });
    men.forEach((m, i) => {
      m.st.mood = [a, b][i];
      m.st.since = t;
    });
  };
  function note(h, p, res, btn, f) {
    $("nt").textContent = h;
    $("np").textContent = p;
    $("nr").hidden = !res;
    if (res)
      ["a", "b"].forEach((c, k) => {
        $("r" + c).textContent = tn(k);
        $("s" + c).textContent = res[k];
        $("u" + c).textContent = res[k] == 1 ? "Schluck" : "Schlücke";
      });
    $("ok").textContent = btn;
    $("nm").hidden = $("ns").hidden = !G.over;
    $("nm").textContent = net ? "Zur Lobby" : "Menü";
    if (G.over) stats(!res);
    after = f;
    $("note").hidden = false;
    $("note").scrollTop = 0;
    noteAt = Date.now();
    $("ok").disabled = far();
    if (far()) $("ok").textContent = "Warte auf " + who();
    pub({ h, p, res, btn, f: f.name });
    hud();
    $("ok").focus({ preventScroll: true });
  }
  function stats(head) {
    const z = stat(),
      e = $("ns"),
      row = (p, a, h, b) => {
        const q = p.insertRow();
        [a, h, b].forEach((v, i) => {
          const c = document.createElement(i == 1 ? "th" : "td");
          c.textContent = v;
          if (i != 1) c.style.setProperty("--t", COL[i ? 1 : 0]);
          q.append(c);
        });
      };
    e.replaceChildren();
    if (head) row(e.createTHead(), tn(0), "", tn(1));
    const b = e.createTBody();
    row(b, z.hit[0], "Treffer im Ring", z.hit[1]);
    row(b, z.kick[0], "Rauskicker", z.kick[1]);
    row(b, z.btl[0], "Flaschen spendiert", z.btl[1]);
  }
  // Korken liegt wirklich zwischen den Flaschen: seine Mitte berührt fast die Linie von Flasche zu Flasche
  const between = (c) => Math.abs(c.x - (bxOf(1 - c.k, 0) + bxOf(1 - c.k, 1)) / 2) < 5 && Math.abs(c.z + sgn(c.k) * W.GZ) < GATE,
    // Zuschlag: erst eine volle Flasche, dann eine halbe, danach zählt der Korken normal als 3
    bonus = (k) => (G.gates[k] < Math.min(2, S.num) ? (G.gates[k] ? SIP >> 1 : SIP) : 0),
    twice = () => (G.max && G.round >= G.max - 1 ? 2 : 1),
    sips = (n) => n + (n == 1 ? " Schluck" : " Schlücke"),
    vb = (k, a, b) => (duo(k) ? a : b);
  function settle() {
    phase = "idle";
    const me = shot.k,
      gone = shot.was.map((c, i) => (!onMat(c) || c.st == "fall" ? shot.wz[i] : 0)).filter(Boolean),
      sc = shot.c,
      far = -sgn(me) * sc.z,
      got = caps.filter((c) => c.st == "go" && !c.gate && !c.cup && between(c) && bonus(c.k));
    stat().kick[me] += gone.length;
    if (gone.length) {
      const n = Math.min(
        gone.reduce((a, b) => a + b),
        G.left[me],
      );
      G.left[me] -= n;
      G.drunk[me] += n;
      toast(
        gone.length > 1 ? "Doppelter Rauswurf!" : any(["Rausgekickt!", "Platzverweis!", "Tschüss, Korken!", "Hausverbot!", "Abgeräumt!"]),
        tn(me) + vb(me, " übernehmen ", " übernimmt ") + sips(n) + ".",
      );
      snd.good();
      moods(me ? "sad" : "cheer", me ? "cheer" : "sad");
      if (G.left[me] <= 0) {
        G.over = 1;
        snd.win();
        note(tn(me) + vb(me, " gewinnen!", " gewinnt!"), "Mit einem Rauswurf leer geworden.", null, "Revanche", newGame);
        return;
      }
      hud();
    } else if (sc.cup && !sc.told) {
      sc.told = 1;
      toast(any(["Plopp!", "Versenkt!"]), "Direkt ins Glas. Zählt wie die Mitte: 3.");
      snd.good();
      moods(me ? "sad" : "cheer", me ? "cheer" : "sad");
    } else if (sc.st == "fall")
      toast(
        any(["Der Boden hat Durst.", "Einer für den Staubsauger.", "Fenster getroffen? Fast.", "Und weg ist er.", "Fundbüro, dritte Tür links."]),
        shot.p > 0.75 ? "Zu fest geschnippt." : "Knapp daneben ist auch vorbei.",
      );
    else if (got.length);
    else if (shot.thru && !zone(sc)) toast(any(["Durchgeflutscht!", "Tunnelblick!"]), "Für die Flasche muss er dazwischen liegen bleiben.");
    else if (shot.glas && far < 45) toast(any(["Das Glas war zuerst da.", "Glas gewinnt.", "Vorfahrt missachtet."]), "Kurve oder Hüpfen hilft.");
    else if (far < 20) toast(any(["War das ein Schnippen?", "Der Korken macht Pause.", "Gemütlich.", "Halbe Strecke, voller Stolz."]), "Etwas mehr Kraft.");
    else if (!onMat(sc) && Math.max(Math.abs(sc.x) - W.TX, Math.abs(sc.z) - W.TZ) > -W.R) toast("Bloß nicht atmen!", "Der Korken hängt an der Tischkante.");
    else if (zone(sc) == 3) toast(any(["Mittenrein!", "Sauber!", "Wie gemalt."]), "Liegt auf der 3. Jetzt gut beschützen.");
    if (got.length) {
      const add = [0, 0];
      got.forEach((c) => {
        const b = bonus(c.k);
        if (!b) return;
        c.gate = true;
        add[1 - c.k] += b;
        G.left[1 - c.k] += b;
        G.gates[c.k]++;
        stat().btl[c.k]++;
      });
      const k = got[0].k,
        b = add[1 - k];
      moods(...(k ? ["sad", "cheer"] : ["cheer", "sad"]));
      snd.bottle();
      note(
        "Zwischen die Flaschen!",
        add[k]
          ? "Beide Teams bekommen Nachschub."
          : tn(1 - k) +
              vb(1 - k, " bekommen ", " bekommt ") +
              (b >= SIP ? "eine neue Flasche." : "eine halbe Flasche dazu.") +
              (bonus(k) ? "" : " Mehr hat der Kasten nicht: Ab jetzt zählt die Lücke normal."),
        null,
        b >= SIP ? "Neue Flasche steht" : "Weiter",
        next,
      );
    } else next();
  }
  function next() {
    G.shot++;
    if (G.shot < 4) return turn();
    G.shot = 3;
    const s = [0, 0],
      x = twice(),
      end = G.max && G.round >= G.max;
    caps.forEach((c) => (s[c.k] += zone(c) * x));
    caps.forEach((c) => zone(c) && stat().hit[c.k]++);
    const raw = [0, 1].map((k) => G.left[k] - s[k]);
    [0, 1].forEach((k) => {
      G.drunk[k] += s[k];
      G.left[k] = Math.max(0, raw[k]);
    });
    if (raw[0] <= 0 || raw[1] <= 0 || end) {
      const w = raw[0] == raw[1] ? -1 : raw[0] < raw[1] ? 0 : 1,
        both = raw[0] <= 0 && raw[1] <= 0;
      G.over = 1;
      snd.win();
      moods(w == 1 ? "sad" : "cheer", w == 0 ? "sad" : "cheer");
      note(
        w < 0 ? "Unentschieden!" : tn(w) + vb(w, " gewinnen!", " gewinnt!"),
        raw[0] > 0 && raw[1] > 0
          ? w < 0
            ? "Sperrstunde! Beide haben gleich viel übrig. Letzte Runde:"
            : `Sperrstunde! Weniger übrig: ${Math.min(...raw)} zu ${Math.max(...raw)}. Letzte Runde:`
          : both
            ? w < 0
              ? "Beide gleichzeitig leer, auf den Punkt gleich. Letzte Runde:"
              : "Beide leer, aber hier lagen mehr Punkte über. Letzte Runde:"
            : "Leer! Letzte Runde:",
        s,
        "Revanche",
        newGame,
      );
    } else {
      moods(s[0] ? "drink" : "idle", s[1] ? "drink" : "idle");
      G.round++;
      const x2 = twice() > 1,
        fin = G.round >= G.max;
      G.round--;
      note(
        "Runde " + G.round,
        (s[0] + s[1] ? "Das zählt diese Runde:" : "Kein Korken im Ring. Alle bleiben trocken.") +
          (fin ? " Achtung, letzte Runde! Sie zählt doppelt." : x2 ? " Der Wirt läutet: Die letzten zwei Runden zählen doppelt." : ""),
        s,
        "Weiter",
        nextRound,
      );
    }
  }
  function nextRound() {
    caps.forEach((c) => {
      const p = trayPos(c);
      move(c, p.x, p.z);
    });
    G.shot = 0;
    // Wer vorne liegt, fängt an: der Rückstand hat den letzten Schuss
    G.first = G.left[0] == G.left[1] ? 1 - G.first : G.left[0] < G.left[1] ? 0 : 1;
    G.round++;
    G.ev = pickEv();
    G.obs = table(G.ev);
    G.wind = Math.random() < 0.5 ? -1 : 1;
    G.told = 0;
    besetze();
    moods("idle", "idle");
    turn();
    if (G.ev && G.ev != "zug") toast(...EV[G.ev]);
  }

  /* Physik: gleiten, prallen, hüpfen, vom Tisch fallen */
  function wobble(c, k) {
    c.tl = Math.min(0.5, c.tl + k);
  }
  // Höhe der Unterlage; auf der Mattenkante liegt der Korken schräg
  const rim = (c) => Math.max(Math.abs(c.x) - W.HX, Math.abs(c.z) - W.HZ),
    ground = (c) => {
      const e = rim(c);
      return e < 0 ? 0 : e < W.R ? W.TY - (W.TY * W.R) / (W.R + e) : W.TY;
    };
  function step(dt) {
    let mv = false,
      fast = 0;
    const now = t - acc + ((shot && shot.dt) || 0); // genaue Zeit dieses Teilschritts
    drift(dt);
    if (shot && (shot.n = (shot.n || 0) + dt) > 9) return halt();
    for (const c of caps) {
      if (c.st != "go" && c.st != "fall") continue;
      if (c.cup) {
        c.x = c.cup.x;
        c.z = c.cup.z;
        c.y += (5.6 + Math.sin(now * 5) * 0.12 - c.y) * Math.min(1, dt * 9);
        c.vx = c.vz = c.vy = 0;
        c.tl *= Math.exp(-dt * 3);
        mv = mv || c.tl > 0.05;
        continue;
      }
      const v = Math.hypot(c.vx, c.vz);
      if (c.tl > 0.002) {
        c.ph += dt * (14 + 5 / (c.tl + 0.08));
        c.tl *= Math.exp(-dt * (c.y > 0.02 ? 1 : 6));
        mv = mv || c.tl > 0.03;
      } else c.tl = 0;
      if (c.st == "fall") {
        const g = bar.FL;
        if (c.tip) {
          // langsam über die Kante: erst kippen, dann fallen
          c.rw += (4 + 26 * Math.sin(Math.min(1.5, c.rx + 0.1))) * dt;
          c.rx += c.rw * dt;
          c.x += c.vx * dt;
          c.z += c.vz * dt;
          c.y = W.TY - W.R * 0.6 * (1 - Math.cos(c.rx));
          if (c.rx > 1.1) {
            c.tip = 0;
            c.vy = -25;
          }
          mv = true;
          continue;
        }
        c.vy -= GR * dt;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.y += c.vy * dt;
        c.rx += c.rw * dt;
        c.a += c.w * dt;
        if (c.y <= g) {
          c.y = g;
          if (c.vy < -60) {
            snd.floor(Math.min(1, -c.vy / 500));
            puff(c.x, c.y, c.z, "staub", 0.8);
            c.vy *= -0.36;
            c.vx *= 0.6;
            c.vz *= 0.6;
            c.rw *= -0.5;
          } else {
            c.vy = 0;
            c.rx = Math.atan2(Math.sin(c.rx), Math.cos(c.rx)) * Math.exp(-dt * 30);
            c.vx *= Math.exp(-dt * 6);
            c.vz *= Math.exp(-dt * 6);
            c.w *= Math.exp(-dt * 6);
          }
        }
        if (Math.abs(c.vy) > 1 || c.y > g + 0.01 || v > 4) mv = true;
        else c.vx = c.vz = c.vy = c.w = c.rx = 0;
        c.x = clamp(c.x, -380, 380);
        c.z = clamp(c.z, -330, 330);
        continue;
      }
      const mat = onMat(c),
        gy = ground(c),
        air = c.y > gy + 0.02 || c.vy > 0;
      if (v < 1.5 && !air) {
        c.vx = c.vz = c.vy = 0;
        c.y = gy;
        c.w = 0;
        lie(c);
        continue;
      }
      mv = true;
      let fr = air ? 0 : mat ? FR : FR * 1.25;
      if (G.ev == "nass" && mat) fr *= 0.62;
      if (!air && v > 6) {
        // Bild und Drift passen zusammen: gerutscht wird zur tieferen Seite
        if (G.ev == "wackel") c.vx -= Math.sin(now * 2.6) * 75 * dt;
        if (G.ev == "zug") c.vx += (G.wind || 1) * WIND * dt;
      }
      if (air) {
        c.vy -= GR * dt;
        c.y += c.vy * dt;
        if (c.y <= gy) {
          c.y = gy;
          const q = -c.vy;
          c.vy = q > 45 ? q * (G.ev == "flummi" ? 0.55 : 0.32) : 0;
          if (q > 30) {
            c.vx *= 0.86;
            c.vz *= 0.86;
            snd.tick(Math.min(1, q / 160));
            wobble(c, Math.min(0.3, q / 600));
          }
        }
      } else fast = Math.max(fast, v);
      if (!air && mat)
        for (const o of G.obs) if (o.k != "glas" && Math.hypot(c.x - o.x, c.z - o.z) < o.r) fr *= o.k == "nass" ? (G.ev == "nass" ? 0.6 : 0.3) : 2.6;
      const n = v > 0 ? Math.max(0, v - fr * dt) / v : 0;
      c.vx *= n;
      c.vz *= n;
      if (!air) c.w *= Math.exp(-dt * 1.4);
      if (c.cv && !air) {
        const q = c.cv * 0.55 * dt,
          a = Math.cos(q),
          b = Math.sin(q),
          x = c.vx;
        c.vx = x * a - c.vz * b;
        c.vz = x * b + c.vz * a;
      }
      const ox = c.x,
        oz = c.z;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.a += c.w * dt;
      if (!air) {
        const g2 = ground(c);
        if (g2 > c.y + 0.2) {
          // von außen gegen die Mattenkante: mit Schwung hinauf, sonst bleibt er liegen
          const s = Math.abs(ox) > W.HX && Math.abs(ox) - W.HX > Math.abs(oz) - W.HZ ? "x" : "z",
            u = "v" + s;
          snd.tick(0.6);
          if (Math.abs(c[u]) < 35) {
            c.x = ox;
            c.z = oz;
            c[u] *= -0.25;
          } else {
            c.y = g2;
            c.vx *= 0.7;
            c.vz *= 0.7;
            wobble(c, 0.12);
          }
        } else if (c.y - g2 < 0.5) c.y = g2;
      }
      lie(c);
      const gz = -sgn(c.k) * W.GZ;
      if (shot && c == shot.c && (oz - gz) * (c.z - gz) < 0 && Math.abs(c.x - (bxOf(1 - c.k, 0) + bxOf(1 - c.k, 1)) / 2) < W.BX - W.BR) shot.thru = 1;
      if (Math.abs(c.x) > W.TX || Math.abs(c.z) > W.TZ) {
        const sx = Math.abs(c.x) > W.TX,
          u = sx ? "vx" : "vz",
          d = Math.sign(sx ? c.x : c.z),
          low = v < 95 && c.y < W.TY + 0.3;
        c.st = "fall";
        c.vy = Math.min(0, c.vy);
        if (low) c[u] = d * Math.max(16, Math.abs(c[u]));
        c.tip = low ? 1 : 0;
        c.rw = low ? 1.5 : 5 + v * 0.05;
        c.rx = 0;
        c.fa = low ? Math.atan2(sx ? 0 : d, sx ? d : 0) : Math.atan2(c.vz, c.vx);
        snd.wood(0.4);
      }
    }
    // Zusammenstöße, mehrfach, damit auch ein Knäuel am Ende sauber liegt
    let bad = 0;
    for (let i = 0; i < 6; i++) {
      const e = pairs() + solids();
      if (!e) break;
      bad = e;
    }
    if (bad > 0.02) mv = true;
    if (fast) snd.slide(fast, G.ev == "nass");
    return mv;
  }
  // Schräglage auf der Mattenkante
  function lie(c) {
    const e = rim(c);
    if (e > 0 && e < W.R && c.y < ground(c) + 0.1) {
      const x = Math.abs(c.x) - W.HX > Math.abs(c.z) - W.HZ;
      c.rx = Math.atan2(-W.TY, W.R + e);
      c.fa = x ? (c.x > 0 ? 0 : Math.PI) : ((c.z > 0 ? 1 : -1) * Math.PI) / 2;
    } else c.rx = 0;
  }
  // Notbremse: nach 9 Sekunden liegt alles still
  function halt() {
    for (const c of caps) {
      if (c.st != "go" && c.st != "fall") continue;
      if (c.st == "fall") (c.y = bar.FL), (c.rx = 0);
      c.vx = c.vz = c.vy = c.w = c.tl = c.tip = 0;
      if (c.st == "go" && !c.cup) c.y = ground(c);
    }
    for (let i = 0; i < 60 && pairs() + solids(); i++);
    for (const c of caps) if (c.st == "go" && !c.cup) (c.vx = c.vz = c.vy = 0), (c.y = ground(c)), lie(c);
    return false;
  }
  // Flaschen und Glas; liefert die größte Korrektur
  function solids() {
    let bad = 0;
    for (const c of caps) {
      if (c.st != "go" || c.cup) continue;
      const near = (ox, oz, r) => {
        const dx = c.x - ox,
          dz = c.z - oz,
          d = Math.hypot(dx, dz);
        if (d >= r + W.R) return null;
        bad = Math.max(bad, r + W.R - d);
        return d < 0.01 ? [1, 0, d] : [dx / d, dz / d, d];
      };
      for (const o of G.obs) {
        if (o.k != "glas" || c.y > 9.6) continue;
        const n = near(o.x, o.z, o.r);
        if (!n) continue;
        if (shot && c == shot.c) shot.glas = 1;
        if (c.y > 7.5 && c.vy <= 0) {
          if (n[2] < 2.6) {
            c.cup = o;
            c.tl = 0.35;
            snd.plop();
            puff(c.x, 9, c.z, "bier", 1);
            buzz([10, 30, 20]);
          } else {
            // Glasrand: abspringen
            c.y = 9.61;
            c.vy = Math.max(45, -c.vy * 0.5);
            c.vx = c.vx * 0.6 + n[0] * 45;
            c.vz = c.vz * 0.6 + n[1] * 45;
            wobble(c, 0.2);
            snd.glass(0.5);
          }
          bad = 0;
          continue;
        }
        hit(c, n[0], n[1], o.x, o.z, o.r, G.ev == "flummi" ? 0.95 : 0.5, () => {}, o.v || 0);
      }
      for (const k of [0, 1])
        for (const i of [0, 1]) {
          const bx = bxOf(k, i),
            bz = sgn(k) * W.GZ,
            n = near(bx, bz, W.BR);
          if (n)
            hit(
              c,
              n[0],
              n[1],
              bx,
              bz,
              W.BR,
              G.ev == "flummi" ? 0.95 : 0.42,
              (q) => {
                const b = bots[k][i];
                if (quiet || !b) return;
                b.t = 0;
                b.w = Math.min(0.09, q / 3200);
                b.ax.set(-n[1], 0, n[0]);
              },
              G.vb[k],
            );
        }
    }
    return bad;
  }
  function pairs() {
    let bad = 0;
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) {
        const a = caps[i],
          b = caps[j];
        if (a.st != "go" || b.st != "go" || a.cup || b.cup || Math.abs(a.y - b.y) > 1.86) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          d = Math.hypot(dx, dz);
        if (d >= 2 * W.R) continue;
        const nx = d < 0.01 ? 1 : dx / d,
          nz = d < 0.01 ? 0 : dz / d,
          up = a.y > b.y ? a : b,
          e = up == a ? -1 : 1;
        if (Math.abs(a.y - b.y) > 1.2 && up.vy <= 0) {
          // von oben auf den anderen Korken: abspringen und herunterrutschen
          up.y = Math.min(a.y, b.y) + 1.87;
          up.vy = Math.max(38, -up.vy * 0.4);
          up.vx += e * nx * 28;
          up.vz += e * nz * 28;
          wobble(up, 0.2);
          snd.cap(0.4);
          continue;
        }
        const o = Math.min((2 * W.R - d) / 2 + 0.001, a.y > 0.1 || b.y > 0.1 ? 0.4 : 9); // in der Luft sanft trennen
        bad = Math.max(bad, o);
        a.x -= nx * o;
        a.z -= nz * o;
        b.x += nx * o;
        b.z += nz * o;
        const q = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (q <= 0) continue;
        const m = q * (G.ev == "flummi" ? 0.98 : 0.86);
        a.vx -= m * nx;
        a.vz -= m * nz;
        b.vx += m * nx;
        b.vz += m * nz;
        const s = ((a.vx - b.vx) * -nz + (a.vz - b.vz) * nx) * 0.04;
        a.w -= s;
        b.w -= s;
        b.w += q * 0.02;
        for (const [c, g, e] of [
          [a, b, 1],
          [b, a, -1],
        ]) {
          if (c.push) {
            // Schieben: der Getroffene fliegt weiter, der eigene Korken läuft nach
            const f = e * q * c.push;
            g.vx += nx * f * 0.25;
            g.vz += nz * f * 0.25;
            c.vx += nx * f * 0.35;
            c.vz += nz * f * 0.35;
            c.push = 0;
          }
          c.cv = 0;
          wobble(c, Math.min(0.3, q / 900));
          if (q > 140) (c.vy = Math.max(c.vy, q * 0.12)), (c.y += 0.03);
        }
        snd.cap(Math.min(1, q / 220));
        if (q > 60) puff((a.x + b.x) / 2, Math.max(a.y, b.y) + 0.6, (a.z + b.z) / 2, "funke", Math.min(1.6, q / 160));
        buzz(10);
      }
    return bad;
  }
  // ux = Tempo des Hindernisses quer (tanzende Flasche, wanderndes Glas)
  function hit(c, nx, nz, ox, oz, r, e, f, ux = 0) {
    const q = -((c.vx - ux) * nx + c.vz * nz);
    c.x = ox + nx * (r + W.R + 0.002);
    c.z = oz + nz * (r + W.R + 0.002);
    if (q <= 0) return;
    if (q < 6) e = 0; // sanftes Anlehnen ohne Zittern
    c.vx += (1 + e) * q * nx;
    c.vz += (1 + e) * q * nz;
    const tg = c.vx * -nz + c.vz * nx;
    c.vx -= -nz * tg * 0.12;
    c.vz -= nx * tg * 0.12;
    c.w += tg * 0.06;
    c.cv *= 0.3;
    wobble(c, Math.min(0.35, q / 700));
    if (q > 90) {
      c.vy = Math.max(c.vy, q * 0.16);
      c.y += 0.03;
    }
    f(q);
    if (q > 8) {
      snd.glass(Math.min(1, q / 240));
      if (q > 60) puff(c.x, c.y + 0.6, c.z, "funke", Math.min(1.4, q / 200));
      buzz(18);
    }
  }

  /* Computer: probiert Schüsse im Kopf mit der echten Physik durch, dann zittert die Hand je nach Stärke. */
  const AI = [
      { n: 10, top: 1, rep: 1, a: 0.07, p: 0.13, comp: 0.2 }, // Locker: zielt gerade, sieht keine Rauswürfe
      { n: 34, top: 4, rep: 3, a: 0.054, p: 0.1, comp: 0.5 }, // Schwer: Kurven, Rauswürfe, Eckwahl
      { n: 70, top: 7, rep: 5, a: 0.037, p: 0.072, comp: 0.8 }, // Profi: dazu die Lücke zwischen den Flaschen
    ],
    gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random()),
    // Standplätze in der Ecke, von denen aus man an der eigenen Flasche vorbei einen Korken trifft
    lanes = (k, e) => {
      const o = [];
      for (const d of [1, -1])
        for (const q of [4.6, 9, 13, 17]) {
          const x = d * (W.HX - 4.6),
            z = sgn(k) * (W.HZ - q),
            a = Math.atan2(e.z - z, e.x - x),
            l = Math.hypot(e.x - x, e.z - z),
            clear = [0, 1].every((i) => {
              const bx = bxOf(k, i) - x,
                bz = sgn(k) * W.GZ - z,
                u = (bx * (e.x - x) + bz * (e.z - z)) / l;
              return u < 0 || u > l || Math.abs(bx * (e.z - z) - bz * (e.x - x)) / l > W.BR + W.R + 0.4;
            });
          if (clear && Math.abs(front(a) - a) % 6.283 < 0.03) o.push({ x, z, a });
        }
      return o;
    };
  // Ein Schuss im Kopf: Wert aus Sicht des Schützen, danach ist alles wie vorher
  function imagine(q, na = 0, np = 0) {
    const c = cur,
      k = c.k,
      keep = caps.map((o) => ({ ...o })),
      g = { off: [...(G.off || [0, 0])], ph: [...(G.ph || [0, 0])], dir: [...(G.dir || [1, -1])], vb: [0, 0] },
      ob = G.obs.map((o) => ({ ...o })),
      t0 = t,
      a0 = acc,
      dt = 1 / 240;
    let v = 0;
    quiet = true;
    try {
      acc = 0;
      for (const end = q.lead || 0; t < t0 + end; t += 1 / 60) drift(1 / 60);
      const was = caps.filter((o) => o.k != k && o.st == "go" && onMat(o)),
        wz = was.map((o) => Math.max(1, zone(o)));
      c.x = q.x;
      c.z = q.z;
      push(c, front(q.a + na), clamp(q.p * (1 + np), 0.05, 1), q.sx, q.sy);
      for (let i = 0; i < 1100; i++) {
        t += dt;
        if (!step(dt)) break;
      }
      let win = 0;
      was.forEach((o, i) => {
        if (!onMat(o) || o.st == "fall") win += wz[i];
      });
      v += win * 1.05;
      if (win >= G.left[k]) v += 20;
      caps.forEach((o) => {
        const s = o.k == k ? 1 : -1;
        if (o.st == "go" && !o.gate && !o.cup && between(o) && bonus(o.k)) v += s * bonus(o.k) * 0.9;
        else v += s * zone(o);
      });
      if (c.st == "go" && onMat(c)) v += 0.4 - Math.min(0.4, Math.hypot(c.x, c.z + sgn(k) * W.GZ) / 250); // lieber knapp als weit weg
    } finally {
      caps.forEach((o, i) => Object.assign(o, keep[i]));
      G.obs.forEach((o, i) => Object.assign(o, ob[i]));
      caps.forEach((o) => {
        if (o.cup) o.cup = G.obs.find((b) => b.k == "glas");
      });
      Object.assign(G, g);
      t = t0;
      acc = a0;
      quiet = false;
    }
    return v;
  }
  function ideas() {
    const k = cur.k,
      s = sgn(k),
      L = AI[S.lvl],
      list = [],
      wet = G.ev == "nass" ? 0.62 : 1,
      gl = G.obs.find((o) => o.k == "glas"),
      add = (x, z, X, Z, f, sx = 0, sy = 0, da = 0) => {
        const p = (Math.hypot(X - x, Z - z) / MAXD) * wet * f;
        list.push({ x, z, a: front(Math.atan2(Z - z, X - x) + da), p: clamp(p, 0.12, 1), sx, sy, v: 0 });
      };
    const sides = S.lvl ? [G.side[k], -G.side[k]] : [G.side[k]],
      foes = S.lvl ? caps.filter((c) => c.k != k && c.st == "go" && !c.cup && onMat(c)) : [];
    for (const e of foes) for (const b of lanes(k, e)) for (const f of S.lvl > 1 ? [0.55, 0.9] : [0.8]) list.push({ ...b, p: f, sx: 0, sy: -0.8, v: 0 });
    const n = list.length * 0.6 + L.n;
    for (let i = 0; list.length < n; i++) {
      const d = sides[i % sides.length],
        x = d * (W.HX - 11),
        z = s * (W.HZ - 11),
        X = gauss() * 5,
        gate = S.lvl > 1 && i % 5 == 4 && bonus(k),
        Z = -s * (gate ? W.GZ : W.GZ - 13 + gauss() * 4),
        c = S.lvl && i % 3 == 1 ? (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6) : 0,
        hop = S.lvl && gl && i % 7 == 6 ? 0.95 : 0;
      add(x, z, gate ? X * 0.2 : X, Z, 0.94 + Math.random() * 0.14, hop ? 0 : c, hop, -c * (0.2 + Math.random() * 0.2));
    }
    return list;
  }
  // Wird in jedem Bild aufgerufen, solange der Computer dran ist: denken, Ecke wählen, zielen, ziehen, loslassen
  function ai() {
    const L = AI[S.lvl] || AI[1];
    if (!plan) plan = { list: ideas(), i: 0, done: [], a0: A, until: Math.max(aiT, t + 0.5) };
    const q = plan;
    if (!q.best) {
      for (let n = 0; n < 2; n++) {
        if (q.i < q.list.length) {
          const c = q.list[q.i++];
          c.lead = S.lvl ? Math.max(0, q.until - t) + 1.1 : 0;
          c.v = imagine(c);
          if (q.i == q.list.length) q.done = q.list.sort((a, b) => b.v - a.v).slice(0, L.top).map((c) => ({ c, n: 0, v: c.v * 0.5 }));
        } else {
          // die besten noch einmal mit zittriger Hand: was klappt auch, wenn es nicht perfekt läuft?
          const c = q.done.find((d) => d.n < L.rep);
          if (!c) {
            q.done.forEach((d) => (d.v /= d.n + 0.5));
            q.best = q.done.sort((a, b) => b.v - a.v)[0].c;
            const dim = G.ev == "dunkel" || G.ev == "dreh" ? 1.3 : 1; // auch der Computer sieht im Dunkeln schlechter
            q.fa = q.best.a + gauss() * L.a * dim;
            q.fp = clamp(q.best.p * (1 + gauss() * L.p), 0.08, 1);
            q.len = 0.75 + Math.random() * 0.35;
            if (Math.hypot(q.best.x - cur.x, q.best.z - cur.z) > 0.5) {
              G.side[cur.k] = q.best.x < 0 ? -1 : 1;
              move(cur, q.best.x, q.best.z);
            }
            setSpin(q.best.sx, q.best.sy);
            return;
          }
          c.n++;
          c.v += imagine(c.c, gauss() * L.a, gauss() * L.p);
        }
      }
      return;
    }
    const k = 1 - Math.exp(-0.09);
    A = A + Math.atan2(Math.sin(q.best.a - A), Math.cos(q.best.a - A)) * k;
    if (t < q.until) return;
    if (!q.go) q.go = t;
    const u = Math.min(1, (t - q.go) / q.len),
      p = q.fp * clamp(ease(Math.min(1, u * 1.25)) * 1.04 - (u > 0.9 ? 0.04 : 0), 0, 1);
    drag = { id: -1, p, a: front(lerp(A, q.fa, ease(u))), t0: q.go, pull: true };
    if (u < 1) return;
    const w = sway() * (1 - L.comp);
    drag = null;
    shoot(front(q.fa + w), q.fp);
  }

  /* Kamera */
  const V = (x, y, z) => new T.Vector3(x, y, z),
    pos = V(150, 90, 240),
    look = V(0, 0, 0),
    P = V(),
    L = V();
  let off = 0,
    offx = 0;
  function camera(dt) {
    const c = bar.cam,
      w = innerWidth,
      h = innerHeight,
      tall = clamp(h / w, 0.6, 2.2);
    let o = 0,
      ox = 0,
      rate = 5,
      zoom = 52;
    if (phase == "menu" || !$("setup").hidden) {
      const a = calm ? 0.7 : 0.7 + Math.sin(t * 0.13) * 0.35;
      P.set(Math.sin(a) * 250, 95, Math.cos(a) * 250);
      L.set(0, 22, 0);
      o = tall > 1.1 ? 0.27 : 0;
      rate = 1.6;
    } else if (!$("note").hidden) {
      // Wer etwas tut, kommt ganz ins Bild, und zwar in den freien Teil über dem Fenster
      const l = [0, 1].filter((k) => men[k] && men[k].st.mood != "idle").sort((a, b) => (men[a].st.mood == "sad") - (men[b].st.mood == "sad")),
        u = (t - (l.length ? men[l[0]].st.since || 0 : 0)) % 8.4,
        k = l.length ? l[l.length > 1 && u > 4.6 ? 1 : 0] : 1,
        md = men[k] ? men[k].st.mood : "idle",
        [y0, y1, wd] = { cheer: [28, 126, 112], sad: [10, 104, 100], drink: [14, 110, 100] }[md] || [0, 104, 104],
        bx = $("note").getBoundingClientRect(),
        quer = bx.left > w * 0.4, // im Querformat liegt das Fenster rechts
        up = quer ? h - 70 : Math.max(90, bx.top - 66),
        wf = quer ? bx.left : w,
        tn2 = 2 * Math.tan((c.fov * Math.PI) / 360),
        d = Math.min(300, (Math.max((y1 - y0) / up, wd / wf) * h) / tn2),
        a = 0.42 + (calm ? 0 : Math.sin(t * 0.3) * 0.1),
        s = sgn(k),
        ym = (y0 + y1) / 2;
      P.set(Math.sin(a) * d, ym + d * 0.12, s * 126 - s * Math.cos(a) * d);
      L.set(0, ym, s * 126);
      o = 0.5 - (66 + up / 2) / h;
      ox = 0.5 - wf / 2 / w;
      rate = 2.6;
    } else if (placing) {
      const k = cur.k;
      P.set(0, Math.max(110, 106 * tall), sgn(k) * (W.HZ + 22));
      L.set(0, 0, sgn(k) * (W.HZ - 26));
    } else if (top_ || (calm && !cur && phase != "flick")) {
      const s = sgn(cur ? cur.k : shot ? shot.k : 0);
      P.set(0, Math.max(255, 88 * tall), s * 14);
      L.set(0, 0, s * 0.1);
    } else if (cur || phase == "flick") {
      // Beim Anspannen rückt die Kamera etwas näher an die Hand
      const q = cur,
        a = A,
        cx = Math.cos(a),
        cz = Math.sin(a),
        te = calm ? 0 : phase == "flick" ? shot.p : drag && drag.pull ? drag.p : 0,
        b = 68,
        l = 62,
        m = 2 + te * 3.5; // seitlich mit, damit die ganze Hand im Bild bleibt
      zoom = (tall < 1 ? 74 : 62) - te * 5;
      P.set(q.x - cx * b + cz * (11 - m), 60, q.z - cz * b - cx * (11 - m));
      L.set(q.x + cx * l - cz * m, 0, q.z + cz * l + cx * m);
      o = tall < 1 ? 0.03 : 0;
      rate = 7;
    } else if (shot) {
      const q = shot.foc || shot.c,
        s = sgn(shot.k),
        x = clamp(q.x, -W.TX, W.TX),
        z = clamp(q.z, -W.TZ, W.TZ),
        cx = Math.cos(shot.a),
        cz = Math.sin(shot.a),
        side = Math.abs(q.x) >= W.TX - 1;
      if (q.st == "fall" && side) {
        // seitlich vom Tisch: über die Kante hinterherschauen
        const e = q.x < 0 ? -1 : 1;
        P.set(e * (W.TX + 14), 30, q.z + s * 48);
        L.set(q.x, q.y, q.z);
        zoom = 48;
        rate = 5.5;
      } else {
        // je näher an den Flaschen gegenüber, desto tiefer und dichter dran
        const n = ease(clamp((-z * s + 10) / 80, 0, 1));
        // Dicht hinter dem Korken her, beim Hüpfer tief und etwas seitlich: So sieht man, wie er sich dreht und aufsetzt
        const f = calm ? 0 : clamp(q.y / 7, 0, 1),
          w = 48 - 9 * f;
        P.set(lerp(shot.x, x, 0.62) - cx * w - cz * 15 * f, lerp(44, 34, n) - 12 * f, lerp(shot.z, z, lerp(0.7, 0.82, n)) - cz * w + cx * 15 * f);
        L.set(x * 0.85, n * 5 + Math.max(0, q.y) * 0.5, z - s * (12 - 6 * f));
        zoom = 51 - n * 4;
        rate = 5.5;
      }
    }
    camGo(dt, o, ox, rate, zoom);
  }
  // Kamera weich zu P/L führen; o, ox verschieben das Bild, damit ein Fenster nichts verdeckt
  function camGo(dt, o, ox, rate, zoom) {
    const c = bar.cam,
      w = innerWidth,
      h = innerHeight,
      k = calm ? 1 : 1 - Math.exp(-dt * rate);
    if (trans) {
      const u = Math.min(1, (t - trans.t) / 1.5),
        e = ease(u);
      pos.lerpVectors(trans.from, P, e);
      pos.x += Math.sin(u * Math.PI) * 120 * (trans.from.x < 0 ? -1 : 1);
      pos.y += Math.sin(u * Math.PI) * 40;
      look.lerpVectors(trans.look, L, e);
      if (u >= 1 || calm) trans = null;
    } else {
      pos.lerp(P, k);
      look.lerp(L, k);
    }
    if (h <= w) zoom *= 0.81;
    if (Math.abs(c.fov - zoom) > 0.05) {
      c.fov = lerp(c.fov, zoom, k);
      c.updateProjectionMatrix();
    }
    off += (o - off) * k;
    offx += (ox - offx) * k;
    c.position.copy(pos);
    c.lookAt(look);
    if (Math.abs(off) + Math.abs(offx) > 0.002) c.setViewOffset(w, h, offx * w, off * h, w, h);
    else c.clearViewOffset();
  }

  // Eigene Flaschen beim Zielen durchscheinend, damit sie die Matte nicht verdecken
  function fade(dt) {
    const k = top_ || placing || open() ? -1 : cur && phase == "aim" ? cur.k : shot ? shot.k : -1;
    bots.forEach((q, i) =>
      q.forEach((b) => {
        const z = i == k ? 0.2 : 1,
          v = b.vis === undefined ? 1 : b.vis;
        if (v == z) return;
        b.vis = Math.abs(v - z) < 0.01 ? z : lerp(v, z, calm ? 1 : 1 - Math.exp(-dt * 6));
        b.traverse((m) => {
          if (!m.isMesh) return;
          // Jede Flasche hat ihr eigenes Material. Nicht kopieren: clone() verliert die Glasrechnung aus onBeforeCompile
          m.material.opacity = b.vis;
          m.material.depthWrite = b.vis == 1;
        });
      }),
    );
  }

  // Zeitlupe bei Rauswurf, hartem Treffer und knappem Ausrollen. Bremst nur die Uhr, die Physik rechnet dieselben Schritte.
  let tempo = 1,
    slo = 0;
  function drama(dt) {
    const s = shot,
      go = (w, d) => {
        if (s[w]) return false;
        s[w] = 1;
        slo = Math.max(slo, d);
        return true;
      },
      end = (c) => {
        const v = Math.hypot(c.vx, c.vz) || 1,
          l = v / (2 * FR);
        return { ...c, x: c.x + c.vx * l, z: c.z + c.vz * l, l: l * v };
      };
    slo = Math.max(0, slo - dt);
    if (phase != "move" || !s || calm) slo = 0;
    else {
      const c = s.c,
        e = end(c);
      for (const q of s.was)
        if (q.st == "fall" || !onMat(q) || (!onMat(end(q)) && Math.min(W.HX - Math.abs(q.x), W.HZ - Math.abs(q.z)) < 4)) if (go("dk", 0.9)) s.foc = q;
      if (bots[1 - c.k].some((b) => b.t < 0.03 && b.w > 0.03)) go("dh", 0.3);
      if (c.st == "go" && c.y < 0.1 && e.l < 9 && e.l > 1 && (onMat(e) != onMat(c) || zone(e) != zone(c))) go("dn", 0.7);
    }
    const z = slo > 0 ? 0.28 : 1;
    tempo += (z - tempo) * (1 - Math.exp(-dt * (z < tempo ? 30 : 7)));
    return tempo > 0.995 ? 1 : tempo;
  }

  /* Personen: Schnipphand, Trinken, Reaktionen */
  // Schnippgriff: 0 = locker eingehakt, te = Spannung, x = 0..1 Treffer am Korken, 1..2 ausgestreckt
  const C0 = [0.5, 0.95, 0.45],
    C1 = [0.4, 1.5, 0.4],
    CT = [0.34, 0.5, 0.22],
    CE = [0.02, 0.08, 0.04],
    mixv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const HND = { yaw: 0.5, roll: 0.55, up: 0, dy: 0.05, dr: -0.05, du: 0.12, back: 8.5, lift: 1.6 };
  const FLK = (m, te, x) => {
    m.p0 = m.p0 || m.pinch(0, C0);
    m.p1 = m.p1 || m.pinch(0, C1);
    const c = mixv(C0, C1, te),
      th = mixv(m.p0, m.p1, te);
    return [
      x <= 1 ? mixv(c, CT, x) : mixv(CT, CE, x - 1),
      // übrige Finger: locker leicht gebeugt, unter Spannung steif gestreckt und gespreizt
      [0.1 - te * 0.3, 0.32 - te * 0.22, 0.2 - te * 0.12],
      [0.14 - te * 0.42, 0.42 - te * 0.32, 0.25 - te * 0.15],
      [0.18 - te * 0.5, 0.48 - te * 0.38, 0.3 - te * 0.2],
      x ? mixv(th, [th[0] - 0.25, th[1] * 0.6, th[2] * 0.4, th[3]], Math.min(1, x)) : th,
    ];
  };
  function people(dt) {
    const kf = 1 - Math.exp(-dt * 9),
      up = V(0, 1, 0);
    men.forEach((m, k) => {
      const s = sgn(k),
        st = m.st,
        me =
          (phase == "aim" && cur && cur.k == k && !placing) ||
          (phase == "flick" && shot.k == k) ||
          (phase == "move" && shot && shot.k == k && t - shot.t < 0.75),
        fwd = V(0, 0, -s),
        right = V(s, 0, 0);
      let q, f, n;
      const act = me ? "idle" : st.mood,
        tt = t - (st.since || 0),
        br = Math.sin(t * 1.5 + k * 2) * 0.012;
      let lean = 0.16 + br,
        yaw = 0,
        pitch = 0.18,
        fc = [0.16 + 0.1 * Math.sin(t * 0.31 + k * 3), 0, 0, 0],
        b = null;
      // Blick
      const c = phase == "move" && shot ? shot.c : cur;
      if (c) {
        yaw = clamp(Math.atan2(c.x * -s, Math.abs(c.z - s * 150)) * 0.9, -0.8, 0.8) * 1;
        pitch = clamp(0.85 - Math.abs(c.z - s * 150) / 330, 0.12, 0.6);
      }
      // Eigene Uhr je Stimmung: Variante auswürfeln, Ausschlag klingt langsam ab
      if (st.key !== st.mood + st.since) {
        st.key = st.mood + st.since;
        st.va = ((st.va || 0) + 1 + ((Math.random() * 3) | 0)) % 4;
      }
      const FI = (m.fi0 = m.fi0 || m.fist(0));
      const kg = kf * Math.min(1, 0.3 + tt * 3), // weich anfahren
        va = st.force == null ? st.va : st.force,
        en = 0.3 + 0.7 * Math.exp(-Math.max(0, tt - 2.5) / 2.5),
        opp = men[1 - k],
        slot = Math.floor((t + k * 3.7) / 6.5),
        inSlot = (t + k * 3.7) % 6.5;
      let roll = 0,
        tilt = me ? 0 : Math.sin(t * 0.43 + k * 2.1) * 0.035 + Math.sin(t * 0.17 + k) * 0.03,
        shift = me ? 0 : Math.sin(t * 0.17 + k) * 0.012,
        shrug = me ? 0 : 0.02 + Math.sin(t * 1.5 + k * 2 - 0.4) * 0.018,
        hy = 0.62,
        see = null;
      if (!me) {
        const foe = opp && opp.mouth().addScaledVector(up, 7);
        if (c) see = V(clamp(c.x, -90, 90), Math.max(c.y, -20), c.z);
        // zwischendurch dem Gegner ins Gesicht sehen, beim Zielen gespannt zusehen
        if (foe && (!c || (phase == "aim" && inSlot < 1.7 && !(drag && drag.pull)))) see = foe;
        if (!c && inSlot > 4.6) see = slot % 2 ? V(s * 30, 0, s * 40) : V(s * 47, 30, s * 110);
        if (c && phase == "aim" && drag && drag.pull) {
          lean = 0.24 + br;
          fc[5] = 0.3;
        }
        if (phase == "move" && c) {
          lean = 0.26 + br;
          fc[4] = clamp((t - shot.t) * 0.8, 0, 0.6);
          fc[1] = 0.05;
        }
        if (phase == "aim" && see === foe) {
          fc[0] = 0.4;
          roll = slot % 3 ? 0.07 : -0.09;
        }
      }
      if (me) {
        const a = phase == "aim" ? (drag && drag.p ? drag.a : A) + sway() : shot.a,
          te = phase == "aim" && drag && drag.pull ? drag.p : phase == "aim" ? 0 : shot.p,
          src = phase == "aim" ? cur : shot,
          dt2 = shot && phase != "aim" ? t - shot.t : -1,
          x = dt2 < 0 ? 0 : clamp(dt2 / 0.045, 0, 2),
          d = V(Math.cos(a), 0, Math.sin(a)),
          sd = V(-d.z, 0, d.x); // sd = rechts vom Schuss
        // yw = Hand schräg zum Schuss, rl = zur Kamera gekippt: So sieht man durch den Ring aus Daumen und Zeigefinger
        const pu = dt2 < 0 ? te : 0,
          yw = HND.yaw + pu * HND.dy,
          rl = HND.roll + pu * HND.dr;
        f = d
          .clone()
          .multiplyScalar(Math.cos(yw))
          .addScaledVector(sd, -Math.sin(yw))
          .addScaledVector(up, HND.up + pu * HND.du);
        n = up
          .clone()
          .multiplyScalar(-Math.cos(rl))
          .addScaledVector(d, -Math.sin(yw) * Math.sin(rl))
          .addScaledVector(sd, -Math.cos(yw) * Math.sin(rl));
        q = m.handQ(0, f, n);
        const o = m.off(m.tip(0, CT), q),
          rt = V(src.x, 1.9, src.z)
            .addScaledVector(d, -W.R - 1.1 - pu * HND.back)
            .sub(o),
          away = dt2 > 0.3 ? ease(clamp((dt2 - 0.3) / 0.45, 0, 1)) : 0;
        rt.addScaledVector(d, -14 * away);
        rt.y += 7 * away;
        if (dt2 < 0) rt.y += HND.lift; // Fingerkuppen über der Matte halten
        if (pu && !calm) {
          // Zittern: erst ab mittlerer Kraft, bei vollem Zug deutlich
          const tr = Math.pow(clamp((pu - 0.35) / 0.65, 0, 1), 1.6) * 0.5;
          rt.x += (Math.sin(t * 47) + 0.5 * Math.sin(t * 71)) * tr;
          rt.y += Math.sin(t * 53) * tr * 0.7;
        }
        m.tense(dt2 < 0 ? te : 0);
        m.aim(0, rt, q, FLK(m, te, x), dt2 >= 0 && dt2 < 0.3 ? 1 - Math.exp(-dt * 90) : kf);
        lean = 0.34 + te * 0.05;
        fc[2] = 0.12 + te * 0.4;
      } else if (act == "cheer") {
        const w = Math.sin(t * 6.5 + k) * en,
          ha = Math.abs(Math.sin(t * 8.2 + k)) * en; // Lachen
        see = va == 1 || va == 3 ? opp && opp.mouth().addScaledVector(up, 7) : null;
        if (va == 0) {
          // beide Fäuste hoch
          f = up.clone().addScaledVector(fwd, 0.15);
          n = fwd.clone().addScaledVector(right, -0.5);
          m.aim(0, V(s * 40, 98 + w * 5, s * 126), m.handQ(0, f, n), FI, kg);
          lean = -0.02 + w * 0.03;
        } else if (va == 1) {
          // Siegerfaust vor der Brust
          const e = Math.exp(-((tt * 1.1) % 1.6) * 3) * en;
          f = up.clone().addScaledVector(fwd, 0.35).addScaledVector(right, -0.25);
          n = right.clone().multiplyScalar(-1).addScaledVector(fwd, -0.3);
          m.aim(0, V(s * 33, 50 - e * 13, s * 116), m.handQ(0, f, n), FI, 1 - Math.exp(-dt * (tt < 0.5 ? 9 : 16)));
          lean = 0.1 + e * 0.12;
        } else if (va == 2) {
          // Arme weit offen
          f = right.clone().addScaledVector(up, 0.75).addScaledVector(fwd, 0.35);
          n = up.clone().addScaledVector(fwd, 0.6).addScaledVector(right, -0.3);
          m.aim(0, V(s * 66, 62 + w * 3, s * 116), m.handQ(0, f, n), m.curls.relax, kg);
          lean = -0.06 + w * 0.02;
          roll = Math.sin(t * 2.1) * 0.08 * en;
        } else {
          // auf den Gegner zeigen und lachen
          f = fwd.clone().addScaledVector(up, 0.12).addScaledVector(right, -0.2);
          n = right.clone().multiplyScalar(-1).addScaledVector(up, -0.4);
          m.aim(0, V(s * 27, 53 + w * 1.6, s * 82), m.handQ(0, f, n), (m.fp1 = m.fp1 || m.fist(0, 1)), kg);
          lean = 0.12 + ha * 0.04;
          roll = 0.1;
        }
        pitch = -0.04 + ha * 0.06;
        yaw = Math.sin(t * 0.9) * 0.18;
        shrug = 0.05 + ha * 0.08;
        fc = [0.7, 0.03 + ha * 0.14, 0, ha * 0.05, 0.25 * en, 0, 0.55 + 0.45 * en, 0];
      } else if (act == "sad") {
        const no = Math.sin(t * 5.2) * Math.exp(-Math.max(0, tt - 1.8) / 1.6) * clamp(tt * 2, 0, 1); // Kopfschütteln
        if (va == 0) {
          // Hände über dem Kopf zusammenschlagen
          f = up.clone().multiplyScalar(0.45).addScaledVector(right, -0.75).addScaledVector(fwd, -0.35);
          n = up.clone().multiplyScalar(-0.75).addScaledVector(right, -0.5).addScaledVector(fwd, -0.2);
          const H = m.mouth();
          m.aim(0, H.addScaledVector(right, 17).addScaledVector(up, 19).addScaledVector(fwd, -9), m.handQ(0, f, n), m.curls.relax, kg);
          lean = 0.2;
          pitch = 0.1 + 0.1 * (1 - en);
          fc = [0, 0.08 + 0.26 * en, 0.15, 0, 0.8 * en, 0, 0, 0.75 * en];
        } else if (va == 1) {
          // Kopf schütteln, Hände auf dem Tisch
          f = fwd.clone().multiplyScalar(0.75).addScaledVector(right, -0.6).addScaledVector(up, -0.05);
          n = up.clone().multiplyScalar(-1);
          m.aim(0, V(s * 30, 3.4, s * 124), m.handQ(0, f, n), m.curls.relax, kg);
          lean = 0.26;
          yaw = no * 0.3;
          pitch = 0.3;
          fc = [0, 0, 0.75, 0.25, 0, 0.45 * en, 0, 0];
        } else if (va == 2) {
          // Faust auf den Tisch
          const u = tt < 0.42 ? ease(clamp(tt / 0.42, 0, 1)) : 1 - clamp((tt - 0.42) / 0.09, 0, 1);
          f = fwd.clone().addScaledVector(up, u * 0.7).addScaledVector(right, -0.35);
          n = right.clone().multiplyScalar(-1);
          m.aim(0, V(s * 29, 5.6 + u * 26, s * 120), m.handQ(0, f, n), FI, 1 - Math.exp(-dt * (tt < 0.4 ? 5 + tt * 25 : 40)));
          lean = 0.22 + (tt > 0.45 ? 0.1 * Math.exp(-(tt - 0.45) * 4) : 0);
          yaw = tt > 1 ? no * 0.2 : 0;
          pitch = 0.22;
          fc = [0, 0.1 * en, 0.5, 0.1, 0, 0.95 * en, 0.12 * en, 0];
        } else {
          // Schulterzucken, Handflächen nach oben
          const z = Math.exp(-(((tt - 0.9) / 0.7) ** 2)) + 0.8 * Math.exp(-(((tt - 3) / 0.6) ** 2));
          f = right.clone().addScaledVector(fwd, 0.75).addScaledVector(up, 0.2);
          n = up.clone().addScaledVector(right, -0.25);
          m.aim(0, V(s * 41, 21 + z * 9, s * 112), m.handQ(0, f, n), m.curls.relax, kg);
          lean = 0.14;
          shrug = 0.03 + z * 0.22;
          roll = 0.14 * z;
          pitch = 0.05;
          see = opp && opp.mouth().addScaledVector(up, 7);
          fc = [0.1, 0.08, 0.45, 0, 0.8 * z, 0, 0, 0.15];
        }
      } else {
        // Flasche in der Hand, bei "drink" zum Mund
        const u0 = act == "drink" ? clamp(((tt - 0.3 - k * 0.25) % 5) / 0.9, 0, 1) - clamp((((tt - 0.3 - k * 0.25) % 5) - 3) / 0.9, 0, 1) : 0,
          e = tt < 0.3 && act == "drink" ? 0 : ease(clamp(u0, 0, 1)),
          M = m.mouth(),
          ax = up.clone().lerp(fwd.clone().multiplyScalar(-0.93).addScaledVector(up, -0.28), e).normalize(),
          grip = 15,
          base = V(s * 47, W.TY, s * 118),
          hold = base.clone().addScaledVector(up, grip),
          mo = M.clone()
            .addScaledVector(fwd, 1.1)
            .addScaledVector(ax, -(42 - grip));
        hold.lerp(mo, e);
        n = right
          .clone()
          .multiplyScalar(-1)
          .addScaledVector(fwd, 0.25 * (1 - e));
        n.addScaledVector(ax, -n.dot(ax)).normalize();
        const h = m.handN(0, n, ax);
        const wr = hold.clone().addScaledVector(h.f, -14.5).addScaledVector(n, -8);
        m.aim(0, wr, h.q, m.curls.grip, act == "drink" ? 1 - Math.exp(-dt * 14) : kf);
        pitch -= e * 0.55;
        lean -= e * 0.14;
        fc[1] = e * 0.1;
        if (act == "drink") {
          // Schlucken, danach zufrieden absetzen
          const cy = (tt - 0.3 - k * 0.25) % 5;
          see = e > 0.15 ? null : see;
          if (e > 0.5) yaw = 0;
          pitch += Math.sin(t * 7) * 0.018 * e;
          tilt *= 1 - e;
          roll *= 1 - e;
          fc = [e < 0.2 ? 0.55 : 0, e * 0.07, 0, e * 0.38, e < 0.2 && cy > 3.6 ? 0.4 : 0, 0, 0, e * 0.7];
        }
      }
      // Linke Hand
      if (act == "cheer" && va == 0) {
        f = up.clone().addScaledVector(fwd, 0.15);
        n = fwd.clone().addScaledVector(right, 0.5);
        m.aim(1, V(-s * 40, 96 - Math.sin(t * 6.5 + k) * 5 * en, s * 126), m.handQ(1, f, n), (m.fi1 = m.fi1 || m.fist(1)), kg);
      } else if (act == "cheer" && va == 2) {
        f = right.clone().multiplyScalar(-1).addScaledVector(up, 0.75).addScaledVector(fwd, 0.35);
        n = up.clone().addScaledVector(fwd, 0.6).addScaledVector(right, 0.3);
        m.aim(1, V(-s * 66, 62 - Math.sin(t * 6.5 + k) * 3 * en, s * 116), m.handQ(1, f, n), m.curls.relax, kg);
      } else if (act == "sad" && va == 0) {
        f = up.clone().multiplyScalar(0.45).addScaledVector(right, 0.75).addScaledVector(fwd, -0.35);
        n = up.clone().multiplyScalar(-0.75).addScaledVector(right, 0.5).addScaledVector(fwd, -0.2);
        m.aim(1, m.mouth().addScaledVector(right, -17).addScaledVector(up, 19).addScaledVector(fwd, -9), m.handQ(1, f, n), m.curls.relax, kg);
      } else if (act == "sad" && va == 3) {
        const z = Math.exp(-(((tt - 0.9) / 0.7) ** 2)) + 0.8 * Math.exp(-(((tt - 3) / 0.6) ** 2));
        f = right.clone().multiplyScalar(-1).addScaledVector(fwd, 0.75).addScaledVector(up, 0.2);
        n = up.clone().addScaledVector(right, 0.25);
        m.aim(1, V(-s * 41, 21 + z * 9, s * 112), m.handQ(1, f, n), m.curls.relax, kg);
      } else if (me) {
        f = fwd.clone().addScaledVector(up, -0.4);
        n = up.clone().multiplyScalar(-1);
        m.aim(1, V(-s * 34, -24, s * 158), m.handQ(1, f, n), m.curls.relax, kf);
      } else {
        f = fwd.clone().multiplyScalar(0.6).addScaledVector(right, 0.75).addScaledVector(up, -0.06);
        n = up.clone().multiplyScalar(-1);
        // abwartend mit den Fingern trommeln
        const tr = act == "idle" && slot % 3 == 1 && inSlot > 1 && inSlot < 4 ? 1 : 0,
          cu = tr ? m.curls.relax.map((q, i) => (i < 4 ? [q[0] - 0.12 + 0.3 * Math.max(0, Math.sin(t * 11 + i * 0.9)), q[1], q[2]] : q)) : m.curls.relax;
        m.aim(1, V(-s * 34, 3.6, s * 128), m.handQ(1, f, n), cu, tr ? 1 - Math.exp(-dt * 25) : kf);
      }
      // Blick: Kopf übernimmt den größeren Teil, die Augen den Rest
      if (see) {
        const l = m.look(see);
        yaw = clamp(l.yaw, -1.2, 1.2) * hy + (act == "sad" ? yaw : 0);
        pitch = clamp(l.pitch, -0.2, 1) * hy;
      }
      st.lean += (lean - st.lean) * kf * 0.6;
      st.yaw += (yaw - st.yaw) * kf * 0.5;
      st.pitch += (pitch - st.pitch) * kf * 0.6;
      st.roll += (roll - st.roll) * kf * 0.4;
      st.sway += (tilt - st.sway) * kf * 0.5;
      st.shift += (shift - st.shift) * kf * 0.5;
      st.shrug += (shrug - st.shrug) * kf;
      // Augen: kleine Blicksprünge
      if (t > (st.gt || 0)) {
        st.gt = t + 0.5 + Math.random() * 2.2;
        st.gx = (Math.random() - 0.5) * (see ? 0.22 : 0.7);
        st.gy = (Math.random() - 0.5) * (see ? 0.12 : 0.35);
      }
      const l2 = see && m.look(see),
        gx = clamp((l2 ? l2.ex / 0.3 : 0) + st.gx, -1.5, 1.5),
        gy = clamp((l2 ? l2.ey / 0.3 : 0) + st.gy, -0.9, 1.1),
        ks = 1 - Math.exp(-dt * 26);
      if (Math.abs(gx - (st.ex || 0)) > 0.9 && t > (st.bt || 0) + 1) st.bt = t; // Blinzeln bei großem Blickwechsel
      st.ex = lerp(st.ex || 0, gx, ks);
      st.ey = lerp(st.ey || 0, gy, ks);
      m.gaze(st.ex, st.ey);
      // Lider folgen dem Blick, dazu unregelmäßiges Blinzeln
      if (st.bt == null || t > st.bt + 0.2 + (st.bw || 2)) {
        st.bt = t;
        st.bw = Math.random() < 0.15 ? 0.1 : 1.6 + Math.random() * 3.6;
      }
      fc[3] = (fc[3] || 0) + clamp(st.ey, 0, 1) * 0.22;
      const bl = (t - st.bt) / 0.17;
      if (bl < 1) fc[3] = Math.max(fc[3], Math.sin(bl * Math.PI));
      for (let i = 0; i < 8; i++) st.face[i] += ((fc[i] || 0) - st.face[i]) * (i == 3 ? 0.7 : kf * 0.8);
      m.face(st.face);
      m.update();
      m.g.visible = !(placing && cur && cur.k == k);
      m.beer.visible = m.g.visible;
      const fp = (me && !trans) || (me && trans && t - trans.t > 1.05);
      m.fp(!!fp);
      // Flasche folgt der Hand
      const B = m.beer,
        held = !me && act != "cheer" && act != "sad";
      if (held) {
        const H = m.sides[0],
          n2 = m.off(H.n.clone().divideScalar(m.S), H.q),
          f2 = m.off(H.f.clone().divideScalar(m.S), H.q),
          a2 = m.off(H.ax.clone().multiplyScalar(H.sgn / m.S), H.q),
          w = m.wrist(0);
        B.quaternion.setFromUnitVectors(up, a2.normalize());
        B.position.copy(w).addScaledVector(f2, 14.5).addScaledVector(n2, 8).addScaledVector(a2, -15);
        if (B.position.y < W.TY) B.position.y = W.TY;
        B.last = B.position.clone();
      } else {
        B.position.lerp(me && (cur || shot) ? V((cur || shot).x > 0 ? -56 : 56, W.TY, s * 96) : V(s * (me ? 47 : 4), W.TY, s * (me ? 118 : 112)), me ? kf : kf * 0.6); // bei Gesten steht sie zwischen den Händen
        B.quaternion.slerp(new T.Quaternion(), kf);
      }
    });
  }

  /* Bild */
  const qa = T && new T.Quaternion(),
    qb = T && new T.Quaternion(),
    va = T && V(),
    YY = T && V(0, 1, 0);
  function render(dt) {
    if (R) return renderR(dt);
    caps.forEach((c) => {
      const m = c.m;
      if (c.st == "fly") {
        const f = c.fly,
          u = Math.min(1, (t - f.t) / 0.75),
          e = ease(u);
        c.y = lerp(f.y, f.Y, e) + Math.sin(u * Math.PI) * (f.y < -20 ? 60 : 16);
        m.position.set(lerp(f.x, f.X, e), c.y, lerp(f.z, f.Z, e));
        m.quaternion.setFromAxisAngle(YY, f.a + e * 5);
        if (u >= 1) {
          c.st = c == cur ? "spot" : "tray";
          c.y = f.Y;
          c.a = f.a + 5;
        }
        return;
      }
      va.set(Math.cos(c.ph), 0, Math.sin(c.ph));
      qa.setFromAxisAngle(YY, -c.a);
      qb.setFromAxisAngle(va, c.tl);
      m.quaternion.multiplyQuaternions(qb, qa);
      if (c.rx) {
        va.set(-Math.sin(c.fa), 0, Math.cos(c.fa));
        m.quaternion.premultiply(qb.setFromAxisAngle(va, -c.rx));
      }
      const pb = c == cur && drag && drag.pull ? drag.p * 2.2 : 0,
        a = pb ? drag.a + sway() : 0;
      m.position.set(c.x - Math.cos(a) * pb, c.y + Math.sin(c.tl) * W.R * 0.9 + 0.04, c.z - Math.sin(a) * pb);
    });
    for (const k in bar.og) {
      const o = G && G.obs.find((q) => q.k == k);
      bar.og[k].visible = !!o;
      if (o) {
        bar.og[k].position.x = o.x;
        bar.og[k].position.z = o.z;
      }
    }
    bar.mood(G && G.ev, t, dt, calm);
    bots.forEach((q, k) =>
      q.forEach((b, i) => {
        b.t += dt;
        b.position.x = bxOf(k, i);
        b.setRotationFromAxisAngle(b.ax, b.t < 2 ? b.w * Math.exp(-b.t * 3.6) * Math.cos(b.t * 21) * Math.min(1, b.t * 30) : 0);
      }),
    );
    const on = phase == "aim" && cur && cur.st == "spot" && !isAI() && !open() && !placing,
      nd = [10, 4, 0][S.lvl],
      a = on ? (drag && drag.p ? drag.a : A) + sway() : 0;
    bar.dots.forEach((m, j) => {
      m.visible = !!on && j < nd;
      if (m.visible) {
        const q = 8 + j * 5;
        m.position.set(cur.x + Math.cos(a) * q, 0.1, cur.z + Math.sin(a) * q);
        m.material.opacity = 0.85 * (1 - j / (nd + 1));
      }
    });
    people(dt);
    fade(dt);
    camera(dt);
    bar.rd.render(bar.sn, bar.cam);
  }
  // Bild für eine angemeldete Spielart: gleiche Bar, gleicher Tisch, aber Inhalt und Kamera kommen vom Spiel
  function renderR(dt) {
    for (const k in bar.og) bar.og[k].visible = false;
    bots.forEach((q) => q.forEach((b) => (b.visible = false)));
    bar.dots.forEach((m) => (m.visible = false));
    const c = R.frame(dt);
    if (!R) return; // Runde hat sich selbst beendet
    bar.mood("", t, dt, calm);
    if (R.def.leute) {
      people(dt);
      // Wer vor der Kamera sitzt, würde alles verdecken
      men.forEach((m, k) => sgn(k) * pos.z > 92 && (m.g.visible = m.beer.visible = false));
    } else men.forEach((m) => (m.g.visible = m.beer.visible = false));
    if (c) {
      P.copy(c.P);
      L.copy(c.L);
      trans = null;
      const e = !$("gend").hidden && innerWidth < innerHeight ? 0.16 : 0; // Ergebnis verdeckt unten: Bild nach oben
      camGo(dt, (c.o || 0) + e, 0, c.rate || 4, c.zoom || 52);
    }
    bar.rd.render(bar.sn, bar.cam);
  }
  let last = 0,
    acc = 0,
    paused = false,
    lost = false;
  /* Leistung: Stufen aus [Qualität, Pixelrate]. Es geht nur abwärts, damit nichts hin und her springt. */
  const ST = [
      [0, 2],
      [1, 1.6],
      [2, 1.25],
      [2, 0.9],
    ],
    qk = "deckelflug_q";
  let qs = navigator.deviceMemory <= 2 || (/Android/.test(navigator.userAgent) && navigator.hardwareConcurrency <= 4) ? 1 : 0,
    win = [],
    settleT = 2,
    slow = 0,
    was = null,
    lock = false;
  try {
    const o = JSON.parse(localStorage.getItem(qk) || "null"); // gemerkte Stufe gilt eine Woche
    if (o && ST[o.q] && Date.now() - o.t < 6048e5) qs = o.q;
  } catch (e) {}
  function level(n) {
    qs = n;
    win = [];
    slow = 0;
    settleT = 1.5; // Neuübersetzen der Shader nicht mitmessen
    try {
      localStorage.setItem(qk, JSON.stringify({ q: n, t: Date.now() }));
    } catch (e) {}
    size();
  }
  function perf(raw) {
    if (lock || raw <= 0 || raw > 0.25) return; // lange Lücke: Tabwechsel oder Laden
    if (settleT > 0) return void (settleT -= raw);
    if (win.push(raw) < 80) return;
    win.sort((a, b) => a - b);
    const m = win[40],
      fest = m > 0.0325 && m < 0.0342 && win[12] > 0.031; // gleichmäßig 30 Bilder/s: Stromsparmodus statt Überlast
    win = [];
    if (was && qs >= 2) {
      if (fest && m > was.m * 0.95) {
        lock = true; // Rückstufen half nicht: zurück zur Ausgangsstufe und dort bleiben
        return level(was.q);
      }
      was = null;
    }
    if (m < 0.0215) slow = 0;
    else if (++slow > 1) {
      if (qs == ST.length - 1) return void (lock = true);
      was = was || { q: qs, m };
      level(qs + 1);
    }
  }
  function size() {
    if (!bar) return;
    bar.setQ(ST[qs][0]);
    bar.rd.setPixelRatio(Math.min(ST[qs][1], devicePixelRatio || 1));
    bar.rd.setSize(innerWidth, innerHeight, false);
    bar.cam.aspect = innerWidth / innerHeight;
    bar.cam.fov = innerWidth >= innerHeight ? 42 : 52;
    bar.cam.updateProjectionMatrix();
  }
  // Safari meldet nach dem Drehen und beim Ein- und Ausfahren der Adressleiste erst alte, dann neue Maße
  let gr = "";
  const passt = () => {
      const k = innerWidth + "x" + innerHeight;
      if (k != gr) (gr = k), size();
    },
    spaeter = () => [0, 120, 400, 900].forEach((ms) => setTimeout(passt, ms));
  ["resize", "orientationchange", "pageshow"].forEach((n) => addEventListener(n, spaeter));
  if (window.visualViewport) visualViewport.addEventListener("resize", spaeter);
  // Bildschirm bleibt an, solange gespielt wird: Wer nur zuschaut, tippt lange nicht
  let wach = null;
  async function wachen() {
    const an = !document.hidden && (!!R || !!G || !!net);
    try {
      if (an && !wach && navigator.wakeLock) {
        wach = true;
        wach = await navigator.wakeLock.request("screen");
        wach.addEventListener("release", () => (wach = null));
      } else if (!an && wach && wach.release) wach.release();
    } catch (e) {
      wach = null; // Stromsparmodus oder verboten
    }
  }
  setInterval(() => wachen(), 5000);
  document.addEventListener("visibilitychange", () => wachen());
  const pause = () => {
    const p = document.hidden || lost;
    if (p == paused) return;
    paused = p;
    if (!p && !tick) {
      last = performance.now() / 1000;
      settleT = Math.max(settleT, 1);
      tick = requestAnimationFrame(loop);
    }
  };
  let tick = 0;
  document.addEventListener("visibilitychange", pause);
  ["webglcontextlost", "webglcontextrestored"].forEach((n, i) =>
    $("c").addEventListener(n, (e) => {
      e.preventDefault();
      lost = !i;
      pause();
    }),
  );
  function loop(ms) {
    tick = 0;
    if (paused) return; // Seite verborgen oder Grafik verloren: nichts rechnen
    const n = ms / 1000,
      raw = n - last,
      dt0 = Math.min(0.05, Math.max(0, raw)),
      dt = dt0 * drama(dt0);
    last = n;
    t += dt;
    perf(raw);
    if ($("setup").hidden && G && !R) {
      if (phase == "flick" && t - shot.t > 0.045) launch();
      if (phase == "move") {
        acc += dt;
        let mv = true;
        while (acc >= 1 / 480) {
          mv = step(1 / 480);
          acc -= 1 / 480;
        }
        if (mv) wait = 0;
        else if ((wait += dt) > 0.85) far() ? ((phase = "sync"), (wait = 0)) : settle();
      } else if (phase == "sync") {
        if (!far() && (wait += dt) > 2) settle();
      } else if (phase == "aim" && isAI() && !trans && cur.st == "spot") ai();
      if (phase != "move" && $("note").hidden) drift(dt);
      // Jubel und Ärger kurz stehen lassen, auch wenn schon der Nächste zielt
      if (phase == "aim") men.forEach((m) => /cheer|sad/.test(m.st.mood) && t - m.st.since > 2.4 && (m.st.mood = "idle"));
    }
    if (net) pump(), streamAim();
    render(dt);
    coach();
    tick = requestAnimationFrame(loop);
  }

  /* Eingabe */
  const cv = $("c"),
    sv = T && V(),
    ready = () => phase == "aim" && cur && cur.st == "spot" && !isAI() && !far() && !open() && !trans;
  const spot = () => {
      sv.set(cur.x, 1, cur.z).project(bar.cam);
      return { x: ((sv.x + 1) / 2) * innerWidth, y: ((1 - sv.y) / 2) * innerHeight };
    },
    // Zugweg in Pixeln: wächst mit dem Handy, bleibt aber immer bis zum unteren Rand ausziehbar
    reach = (y) => Math.max(70, Math.min(clamp(Math.min(innerWidth, innerHeight) * 0.436, 120, 195), innerHeight - y - 16)),
    pick = (e) => {
      sv.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5)
        .unproject(bar.cam)
        .sub(bar.cam.position);
      if (sv.y > -0.01) return null;
      const k = -bar.cam.position.y / sv.y;
      return { x: bar.cam.position.x + sv.x * k, z: bar.cam.position.z + sv.z * k };
    };
  function front(a) {
    const m = (-sgn(cur.k) * Math.PI) / 2,
      d = Math.atan2(Math.sin(a - m), Math.cos(a - m));
    return m + clamp(d, -1, 1);
  } // nur nach vorne
  function setCap(x, z) {
    const s = sgn(cur.k),
      k = x < 0 ? -1 : 1,
      m = W.CR - W.R;
    let dx = Math.max(W.R + 0.6, W.HX - Math.abs(x)),
      dz = Math.max(W.R + 0.6, W.HZ - z * s);
    const d = Math.hypot(dx, dz);
    if (d > m) {
      dx = Math.max(W.R + 0.6, (dx * m) / d);
      dz = Math.max(W.R + 0.6, (dz * m) / d);
    }
    G.side[cur.k] = k;
    cur.x = k * (W.HX - dx);
    cur.z = s * (W.HZ - dz);
    face();
  }
  const MINP = 0.09, // darunter zählt Loslassen als Abbruch
    grab = (x, y) => Math.hypot(x, y) < 76 || (y > 0 && y < 120 && x > -30 && x < 110); // Korken oder Hand
  cv.addEventListener("pointerdown", (e) => {
    if (!ready() || drag) return;
    const q = spot();
    drag = placing
      ? { id: e.pointerId, put: 1, p: 0 }
      : { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, a: A, t0: t, L: reach(e.clientY), pull: grab(e.clientX - q.x, e.clientY - q.y) };
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId != drag.id || !cur) return;
    if (drag.put) {
      const q = pick(e);
      if (q) setCap(q.x, q.z);
      return;
    }
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY;
    const rv = G.ev == "dreh" ? -1 : 1;
    if (!drag.pull) {
      A = front(A - dx * 0.004 * rv);
      drag.x = e.clientX;
      return;
    }
    const s = sgn(cur.k),
      back = Math.max(0, -dy);
    // Kraft nur mit Zug nach hinten, kurz nach dem Anfassen ist die Richtung noch träge
    const was = drag.p >= MINP,
      soft = Math.max(back, drag.L * 0.3);
    drag.p = back < 6 ? 0 : Math.min(1, Math.hypot(Math.min(Math.abs(dx), back * 1.6), back) / drag.L);
    drag.a = front(drag.p < 0.03 ? A : top_ ? Math.atan2(-soft * s, dx * s * rv) : A + Math.atan2(dx * rv, soft));
    if (was != drag.p >= MINP) {
      $("dock").classList.toggle("off", !was);
      buzz(6);
      if (was) {
        $("say").className = "";
        $("say").textContent = "Loslassen bricht ab";
      } else if ($("say").textContent == "Loslassen bricht ab") $("say").textContent = "";
    }
  });
  cv.addEventListener("pointerup", (e) => {
    if (!drag || e.pointerId != drag.id) return;
    const q = drag,
      w = sway();
    drag = null;
    if (q.pull && q.p >= MINP && ready()) shoot(q.a + w, q.p);
    else if (q.pull) hud();
  });
  cv.addEventListener("pointercancel", () => (drag = null));
  {
    let id = null;
    const el = $("spin"),
      mv = (e) => {
        const b = el.getBoundingClientRect(),
          x = (((e.clientX - b.left) / b.width) * 2 - 1) / 0.72,
          y = (((e.clientY - b.top) / b.height) * 2 - 1) / 0.72;
        Math.hypot(x, y) < 0.2 ? setSpin(0, 0) : setSpin(x, y);
      };
    el.addEventListener("pointerdown", (e) => {
      if (!ready()) return;
      id = e.pointerId;
      try {
        el.setPointerCapture(id);
      } catch (x) {}
      mv(e);
    });
    el.addEventListener("pointermove", (e) => e.pointerId === id && mv(e));
    ["pointerup", "pointercancel"].forEach((n) => el.addEventListener(n, () => (id = null)));
    el.addEventListener("keydown", (e) => {
      const q = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!q || !ready()) return;
      e.preventDefault();
      setSpin(sp[0] + q[0] * 0.25, sp[1] + q[1] * 0.25);
    });
  }
  $("put").onclick = () => {
    if (!ready()) return;
    placing = !placing;
    if (tip == 2) tip = 3;
    drag = null;
    hud();
  };
  $("view").onclick = () => {
    top_ = !top_;
    hud();
  };
  $("ok").onclick = () => {
    $("note").hidden = true;
    const f = after;
    after = null;
    f && f();
  };
  const segs = { mode: "mode", num: "num", lvl: "lvl" },
    form = () => {
      for (const k in segs) document.querySelectorAll("#" + k + " button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v == S[k]));
      document.querySelectorAll("#sound button").forEach((b) => b.setAttribute("aria-pressed", !!+b.dataset.v == S.sound));
      $("p2").hidden = S.mode != 2 && S.mode != 3;
      $("p3").hidden = S.mode != 2;
      $("p1").classList.toggle("solo", S.mode == 3);
      $("p1").hidden = S.mode == 0;
      $("p0").classList.toggle("solo", S.mode == 0);
      const run = !!G && (!G.over || !!(net && net.run));
      $("start").hidden = !!(net && net.run) || !$("err").hidden;
      $("resume").hidden = $("later").hidden = !run;
      $("setup").classList.toggle("paused", run);
      if (men.length) $("start").textContent = run ? "Neues Spiel" : "Spielen";
      $("optt").textContent = [S.num + (S.num == 1 ? " Flasche" : " Flaschen"), ["Locker", "Schwer", "Profi"][S.lvl], S.sound ? "" : "Ton aus"].filter(Boolean).join(", ");
      S.names.forEach((n, i) => ($("p" + i).value = n));
    },
    names = () => (net ? S.names : S.names = S.names.map((n, i) => $("p" + i).value.trim() || "Spieler " + (i + 1)));
  for (const k in segs)
    $(k).onclick = (e) => {
      const b = e.target.closest("button");
      if (b) {
        names();
        S[k] = +b.dataset.v;
        form();
        if (net) amHost() && lobbySend();
        else save();
      }
    };
  $("sound").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      names();
      S.sound = !!+b.dataset.v;
      form();
      save();
    }
  };
  const page = (n) => {
    for (const p of ["pgmain", "pgopt", "pgrules", "pgnet", "pgspiel"]) $(p).hidden = p != n;
    $("setup").scrollTop = 0;
    $("logo").hidden = n != "pgmain" && (n != "pgnet" || !!(net && net.in));
  };
  $("optb").onclick = () => page("pgopt");
  $("ruleb").onclick = () => page("pgrules");
  document.querySelectorAll("[data-back]").forEach((b) => (b.onclick = () => page(net || b.closest("#pgmain") ? "pgnet" : "pgmain")));
  $("tour").onclick = () => {
    if (!men.length) return page("pgmain");
    tip = 0;
    ($("resume").hidden ? $("start") : $("resume")).click();
  };
  [0, 1, 2, 3].forEach((i) => {
    const e = $("p" + i);
    e.onfocus = () => e.select();
    e.onchange = () => {
      names();
      save();
    };
  });
  addEventListener("keydown", (e) => {
    const s = !$("setup").hidden;
    if (e.key == "Escape") {
      if (!s) (G || R) && $("menu").click();
      else if (net) $("pgnet").hidden ? page("pgnet") : R || net.run ? weiter() : 0;
      else if ($("pgmain").hidden) page("pgmain");
      else if (!$("resume").hidden) $("resume").click();
    } else if (e.key == "Enter" && !e.repeat && e.target.tagName != "BUTTON") {
      if (e.target.tagName == "INPUT") e.target.blur();
      else if (!s) $("note").hidden || $("ok").click();
      else if (!$("pgnet").hidden) $(net ? "onstart" : "ongo").click();
      else if (!$("pgmain").hidden) ($("resume").hidden ? $("start") : $("resume")).click();
    }
  });
  // Kein Zoomen und kein Kontextmenü beim Spielen
  for (const n of ["gesturestart", "gesturechange", "dblclick", "contextmenu"])
    document.addEventListener(n, (e) => e.target.tagName != "INPUT" && e.preventDefault(), { passive: false });
  // Safari: Wischen vom Rand blättert sonst mitten im Schuss zur vorigen Seite. Zwei Finger zoomen nie.
  document.addEventListener(
    "touchstart",
    (e) => {
      const x = e.touches[0].clientX;
      if (e.cancelable && (e.touches.length > 1 || (e.target == $("c") && (x < 24 || x > innerWidth - 24)))) e.preventDefault();
    },
    { passive: false },
  );
  $("evt").onclick = () => EV[G.ev] && toast(...EV[G.ev]);
  $("nm").onclick = () => (net && amHost() ? ende() : $("menu").click());
  let old = null;
  $("menu").onclick = () => {
    if (R || (net && net.run)) return lobbyShow();
    old = JSON.stringify(S);
    drag = null;
    $("setup").dataset.note = $("note").hidden ? "" : 1;
    $("note").hidden = true;
    form();
    page("pgmain");
    $("toast").className = "";
    $("setup").hidden = false;
    hud();
  };
  $("resume").onclick = () => {
    names();
    const { sound, names: nm } = S; // Namen und Ton gelten sofort, der Rest erst im nächsten Spiel
    S = Object.assign(JSON.parse(old), { sound, names: nm });
    save();
    $("setup").hidden = true;
    if ($("setup").dataset.note) $("note").hidden = false;
    hud.k = "";
    hud();
  };
  $("start").onclick = () => {
    if (net) leave();
    names();
    save();
    shot = null;
    cur = null;
    newGame();
  };

  /* Online: Wer dran ist, rechnet. Sein Handy schickt danach den Stand an alle anderen. */
  const WEB = "https://alex9738.github.io/deckelflug/",
    canNet = /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname),
    myId = (() => {
      try {
        return (sessionStorage.dfId = sessionStorage.dfId || DFNet.id());
      } catch (e) {
        return DFNet.id();
      }
    })(),
    invite = DFNet.parse(location.hash);
  let net = null, // { c, players: [{id, name, k}], last: {id: ms}, run, seats }
    applying = false,
    noteAt = 0,
    seqn = 0; // zählt Spielstände, damit nie ein älterer einen neueren überschreibt
  const live = (id) => id == myId || (!!net && Date.now() - (net.last[id] || 0) < 14000),
    host = () => net && (net.players.find((p) => live(p.id)) || {}).id,
    amHost = () => host() == myId,
    seat = () => team() + (duo(team()) && G.shot > 1 ? 2 : 0),
    owner = () => (net && net.run && G ? net.seats[seat()] : null),
    boss = () => (live(owner()) ? owner() : host()),
    far = () => !!net && !!net.run && !!G && boss() != myId, // jemand anderes ist dran
    locked = () => !!net && ((net.run && !!G && !G.over) || (!!R && !R.over)), // Partie läuft: Plätze stehen fest
    gone = () => !!owner() && !live(owner()); // Platz verwaist: Computer spielt auf dem Handy des Gastgebers
  let R = null, // laufende Runde einer angemeldeten Spielart, siehe spiele.js
    tot = {}; // beendete Runden: späte Nachrichten daraus öffnen nichts mehr
  const say = (m, fast, to) => net && net.c.send(m, fast, to);
  const FN = { next, nextRound, newGame };
  function pack(n) {
    return {
      m: "sync",
      n: seqn,
      S: { mode: S.mode, num: S.num, lvl: S.lvl, names: S.names },
      seats: net.seats,
      G,
      caps: caps.map((c) => ({ st: c.st, x: c.x, y: c.y, z: c.z, a: c.a, tl: c.tl, rx: c.rx, tip: c.tip, gate: c.gate, told: c.told, cup: c.cup ? G.obs.indexOf(c.cup) : -1 })),
      note: n,
    };
  }
  let lastNote = null;
  const pub = (n) => {
    lastNote = n || null;
    if (!applying) seqn++;
    if (net && net.run && !applying) say(pack(n));
  };
  function apply(m, id) {
    const first = !net.run || !G;
    spielZu();
    net.g = DFGames.list[0].id;
    if (!first && (m.n < seqn || (m.n == seqn && id > myId))) return;
    seqn = m.n;
    applying = true;
    try {
      net.run = true;
      net.seats = m.seats;
      Object.assign(S, m.S);
      G = m.G;
      besetze();
      if (!caps.length) fresh();
      caps.forEach((c, i) => {
        const q = m.caps[i];
        if (q.st == "go" || q.st == "fall") Object.assign(c, q, { fly: null, vx: 0, vz: 0, vy: 0, w: 0, cup: G.obs[q.cup] || null });
        else if (c.st != "tray" && !m.note) {
          const p = trayPos(c);
          move(c, p.x, p.z);
        }
      });
      if (first || (!m.note && G.round == 1 && !G.shot)) $("setup").hidden = true;
      if (m.note) {
        shot = shot || null;
        cur = null;
        phase = "idle";
        const { h, p, res, btn, f } = m.note;
        note(h, p, res, btn, FN[f]);
      } else {
        $("note").hidden = true;
        turn();
      }
    } finally {
      applying = false;
    }
  }
  function got(m, id) {
    if (!net) return;
    const back = !!net.last[id] && !live(id) || net.last[id] === 0;
    net.last[id] = Date.now();
    if (m.m == "aim") {
      if (far() && phase == "aim" && cur && cur.st == "spot" && id == boss()) {
        A = m.A;
        cur.x = m.x;
        cur.z = m.z;
        sp = m.sp;
        drag = m.p == null ? null : { id: -2, pull: 1, p: m.p, a: m.a, t0: drag ? drag.t0 : t };
      }
      return;
    }
    if (m.m == "in" || m.m == "ev") return R && R.got(m, id);
    if (m.m == "st") {
      // Runde läuft und ich habe sie noch nicht (Start verpasst oder Seite neu geladen)
      if ((!R || (R.id != m.r && R.over)) && !tot[m.r] && men.length && m.pl) spielAuf(m.g, m.pl, m.r); // wer nicht mitspielt, schaut zu
      return R && R.got(m, id);
    }
    if (m.m == "start") {
      if (id == host() && men.length && (!R || R.id != m.r) && !tot[m.r]) spielAuf(m.g, m.pl, m.r);
      return;
    }
    if (m.m == "emo") return zuruf(id, m.i);
    if (m.m == "home") {
      if (id == host()) heim();
      return;
    }
    if (m.m == "weg") {
      // Seite im Hintergrund: In den anderen Spielarten springt sofort der Computer ein, statt 14 Sekunden zu warten
      if (R) net.last[id] = 1;
      return;
    }
    if (m.m == "ping" || m.m == "hi") {
      // Es antwortet der Erste außer dem Absender: Kommt der Gastgeber selbst zurück, kennt er die Runde nicht mehr
      if (id != myId && (net.players.find((q) => q.id != id && live(q.id)) || {}).id == myId) {
        const p = net.players.find((q) => q.id == id);
        if (p) p.name = m.name;
        else if (net.players.length < DFPlaetze.MAX) {
          // Neue sind gleich an der Reihe, aber nicht vor allen anderen. Läuft gerade etwas, schauen sie so lange zu.
          net.players.push({ id, name: m.name, k: count(0) > count(1) ? 1 : 0, z: Math.min(...net.players.map((q) => q.z || 0)) });
          if (net.players.length > net.N) zahl(net.players.length);
        }
        else if (m.m == "hi") say({ m: "full", to: id });
        if (m.m == "hi" || back) lobbySend();
      }
      if (R && id != myId && (m.m == "hi" || back)) R.full();
      // Wer einen älteren Stand hat (Nachricht ging bei einem Funkloch verloren), bekommt ihn noch einmal
      if (net.run && G && id != myId && m.sq != null && m.sq < seqn && !R) (net.old = net.old == id ? null : id) || (net.want = id);
      if (net.run && G && id != myId && (m.m == "hi" || back)) net.want = id;
      if (back) hud();
    } else if (m.m == "bye") {
      net.last[id] = 0;
      if (amHost() && !locked()) net.players = net.players.filter((p) => p.id != id);
      if (amHost()) lobbySend();
    } else if (m.m == "full") {
      if (m.to == myId && !net.players.some((p) => p.id == myId)) {
        leave();
        netErr(`Diese Lobby ist voll, mehr als ${DFPlaetze.MAX} passen nicht hinein.`);
      }
    } else if (m.m == "lobby") {
      if (m.players.some((p) => p.id == myId)) {
        net.in = true;
        net.players = m.players;
        if (!locked()) Object.assign(S, m.S);
        if (m.g) net.g = DFGames.get(m.g) ? m.g : DFGames.list[0].id; // unbekannte Spielart: andere Version der Seite
        if (m.N) net.N = m.N;
        cards();
      } else if (net.in && !locked() && (id < myId || net.players.some((p) => p.id == id))) say({ m: "hi", name: myName() }); // zwei Lobbys unter einem Link, oder ich war zu lange weg
    } else if (m.m == "team") {
      const p = net.players.find((q) => q.id == id);
      if (amHost() && p && !locked() && count(1 - p.k) < platz()) {
        p.k = 1 - p.k;
        lobbySend();
      }
    } else net.q.push([m, id]);
    lobby();
  }
  // Spielnachrichten der Reihe nach, aber nie mitten in einen Schuss hinein
  function pump() {
    if (!net) return;
    while (net.q.length && phase != "move" && phase != "flick" && men.length) {
      const [m, id] = net.q.shift();
      if (m.m == "sync") apply(m, id);
      else if (!G) continue;
      else if (m.m == "toast") {
        applying = true;
        toast(m.h, m.p);
        applying = false;
      } else if (m.m == "mood") {
        applying = true;
        moods(m.a, m.b);
        applying = false;
      } else if (m.m == "shot" && far() && cur && phase == "aim") {
        drag = null;
        Object.assign(cur, { st: "spot", x: m.x, z: m.z, y: 0, fly: null });
        sp = m.sp;
        Object.assign(G, m.G);
        applying = true;
        shoot(m.a, m.p);
        applying = false;
        shot.dt = m.t - t;
      }
    }
    // Jemand ist (wieder) da und braucht den Stand: ihn schickt, wer gerade rechnet, sonst der Erste, der ihn kennt
    if (net.want && G) {
      const w = net.want,
        from = boss() != w ? boss() : (net.players.find((p) => p.id != w && live(p.id)) || {}).id;
      if (from != myId) net.want = null;
      else if (phase == "sync") {
        net.want = null;
        settle();
      } else if (phase == "aim" || (phase == "idle" && lastNote)) {
        net.want = null;
        say(pack(phase == "aim" ? null : lastNote));
      }
    }
  }
  let aimed = "",
    aimT = 0;
  function streamAim() {
    if (!net || !net.run || phase != "aim" || !cur || cur.st != "spot" || far() || Date.now() - aimT < 110) return;
    const d = drag && drag.pull ? drag : null,
      m = { m: "aim", A: +A.toFixed(3), x: +cur.x.toFixed(1), z: +cur.z.toFixed(1), sp: sp.map((v) => +v.toFixed(2)), p: d ? +d.p.toFixed(3) : null, a: d ? +d.a.toFixed(3) : 0 },
      k = JSON.stringify(m);
    if (k == aimed) return;
    aimed = k;
    aimT = Date.now();
    say(m, true);
  }
  const count = (k) => net.players.filter((p) => p.k == k).length,
    platz = () => Math.max(2, Math.ceil(net.players.length / 2)); // so viele dürfen in ein Team
  const lobbySend = () => (say({ m: "lobby", players: net.players, S: { num: S.num, lvl: S.lvl }, g: net.g, N: net.N }), lobby());
  // Spielerzahl setzen. Ab fünf passt Klassisch nicht mehr für alle, dann schlägt die Lobby die Große Runde vor
  function zahl(n) {
    const v = net.N;
    net.N = clamp(n, 2, DFPlaetze.MAX);
    if (v <= 4 && net.N > 4 && !locked() && net.g == DFGames.list[0].id) net.g = "runde";
  }
  const rejoin = () => {
    if (R) R.nap();
    net.players.forEach((p) => net.last[p.id] && (net.last[p.id] = Date.now()));
    say({ m: "hi", name: myName() });
  };
  function beat() {
    if (!net) return;
    // Handy war weg (andere App, Bildschirm aus): erst nach dem Stand fragen, statt alle anderen für weg zu halten
    const nap = Date.now() - net.tb > 9000;
    if (nap) rejoin();
    net.tb = Date.now();
    // In großen Runden nur jeder zweite Herzschlag: Jeder Ping geht an alle, der Verkehr wächst sonst mit dem Quadrat
    net.bt = !net.bt;
    if (!nap && (!net.in || net.players.length < 7 || net.bt)) say({ m: net.in ? "ping" : "hi", name: myName(), sq: net.run ? seqn : undefined }, net.in);
    const h = host(),
      on = net.players.map((p) => live(p.id)).join();
    if (on != net.on) {
      const was = (net.on || "").split(",");
      net.players.forEach((p, i) => was[i] == "true" && !live(p.id) && (net.run || (R && !R.over)) && (R ? tell : toast)(p.name + " ist weg", "Der Computer übernimmt, bis die Verbindung wieder da ist."));
      net.on = on;
      if (net.run && G) hud();
          }
    const old = (p) => p.id != myId && Date.now() - (net.last[p.id] || net.t) > 90000;
    if (!locked() && h == myId && net.players.some(old)) {
      net.players = net.players.filter((p) => !old(p));
      lobbySend();
    }
    // Ergebnisfenster geht von selbst weiter, damit niemand warten muss
    if (net.run && !$("note").hidden) {
      $("ok").disabled = far();
      if (!far() && G && !G.over && Date.now() - noteAt > 15000) $("ok").click();
    }
    lobby();
  }
  const myName = () => $("onn").value.trim() || "Spieler";
  function netErr(x) {
    $("one").textContent = x;
    $("one").hidden = !x;
  }
  let binde = false; // Verbindung wird gerade aufgebaut
  async function enter(at) {
    netErr("");
    $("ongo").disabled = binde = true;
    $("ongo").textContent = "Verbinde …";
    try {
      sessionStorage.dfName = myName();
    } catch (e) {}
    try {
      const c = await DFNet.open(at, myId, { msg: got, state: (on) => (($("onoff").hidden = on), on && net && rejoin()) });
      keep = JSON.stringify(S);
      gaesteLaden();
      net = { c, players: at ? [] : [{ id: myId, name: myName(), k: 0 }], last: {}, q: [], run: false, in: !at, seats: [], g: DFGames.list[0].id, N: 4, t: Date.now(), tb: Date.now() };
      history.replaceState(null, "", c.link);
      history.pushState({ df: 1 }, "", c.link); // „Zurück“ landet erst in der Lobby, siehe popstate
      net.timer = setInterval(beat, 3000);
      beat();
    } catch (e) {
      console.error(e);
      netErr("Keine Verbindung zum Spielserver. Prüfe dein Internet und versuch es nochmal.");
    }
    binde = false;
    lobby();
  }
  let keep = null;
  function leave() {
    if (!net) return;
    say({ m: "bye" });
    net.c.close();
    clearInterval(net.timer);
    const run = net.run;
    spielZu();
    net = null;
    S = Object.assign(JSON.parse(keep), { sound: S.sound });
    if (run) leer();
    $("ok").disabled = false;
    page("pgnet");
    history.replaceState(null, "", location.pathname);
    form();
    hud();
    lobby();
  }
  addEventListener("pagehide", () => net && say({ m: "bye" }));
  addEventListener("pageshow", (e) => e.persisted && net && rejoin());
  // Zurück-Taste oder Zurückwischen wirft niemanden aus der Runde: Es öffnet die Lobby, verlassen geht nur dort
  addEventListener("popstate", () => {
    if (!net) return;
    history.pushState({ df: 1 }, "", net.c.link);
    if ($("setup").hidden) lobbyShow();
  });
  document.addEventListener("visibilitychange", () => {
    if (!net || !R) return;
    if (document.hidden) say({ m: "weg" });
    else rejoin();
  });
  // Tisch von Deckelflug abräumen
  function leer() {
    G = null;
    cur = shot = drag = null;
    placing = false;
    phase = "menu";
    caps.forEach((c) => bar.sn.remove(c.m));
    caps = [];
    $("note").hidden = true;
    $("dock").classList.add("off"); // sonst liegen die Knöpfe über der nächsten Spielart
    hud();
  }
  // Meldung nur auf diesem Handy
  const tell = (h, p) => {
    const a = applying;
    applying = true;
    toast(h, p);
    applying = a;
  };
  /* Angemeldete Spielarten: starten, zeigen, beenden. Der Ablauf selbst steht in spiele.js. */
  const EIN = { $, get T() { return T; }, get bar() { return bar; }, me: myId, live, host, say, toast: tell, menu: () => !$("setup").hidden, // prettier-ignore
    end: (res) => {
      const b = $("grows");
      $("gh").textContent = res.title;
      $("gp").textContent = res.text || "";
      b.className = (res.rows || []).length > 6 ? "eng" : "";
      b.replaceChildren(
        ...(res.rows || []).map((q) => {
          const tr = document.createElement("tr"),
            a = document.createElement("th"),
            v = document.createElement("td");
          a.textContent = q.name;
          a.style.setProperty("--t", q.col);
          v.textContent = q.val;
          tr.append(a, v);
          return tr;
        }),
      );
      $("gend").hidden = false;
      $("gui").hidden = true;
      endBtn();
      lobby();
    },
    tools: { V: (x, y, z) => new T.Vector3(x, y, z), calm, clamp, lerp, ease, snd, noise, ring, buzz, any, W, // prettier-ignore
      pick: (e, y = 0) => {
        sv.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5)
          .unproject(bar.cam)
          .sub(bar.cam.position);
        if (Math.abs(sv.y) < 0.001) return null;
        const k = (y - bar.cam.position.y) / sv.y;
        return k > 0 ? { x: bar.cam.position.x + sv.x * k, z: bar.cam.position.z + sv.z * k } : null;
      },
      proj: (v) => {
        sv.copy(v).project(bar.cam);
        return { x: ((sv.x + 1) / 2) * innerWidth, y: ((1 - sv.y) / 2) * innerHeight };
      },
      moods: (a, b) => men.forEach((m, i) => [a, b][i] && ((m.st.mood = [a, b][i]), (m.st.since = t))),
      puff: (...a) => puff(...a),
      mensch: (k, o) => makePerson(T, leib[k] || leib[0], k === 1 ? 1 : 0, bar.texImg, o),
      da: (n) => !!leib[n],
    } }; // prettier-ignore
  const endBtn = () => {
    const h = amHost();
    $("gagain").disabled = !h;
    $("gagain").textContent = h ? "Nochmal" : "Warte auf den Gastgeber";
    $("ghome").textContent = h ? "Andere Spielart" : "Zur Lobby";
  };
  function spielAuf(gid, pl, rid) {
    const def = DFGames.get(gid);
    spielZu();
    if (net.run) (net.run = false), leer();
    if (!def || !def.create) return tell("Neue Spielart!", "Bitte die Seite neu laden, dann bist du dabei.");
    net.g = gid;
    net.players.forEach((p) => p.id != myId && net.last[p.id] > 1 && (net.last[p.id] = Date.now()));
    bar.matte(false);
    if (def.tisch) bar.tisch(false, DFPlaetze.tisch(pl.length).R);
    document.body.classList.toggle("rundtisch", !!def.tisch);
    men.forEach((m) => (m.st.mood = "idle"));
    $("setup").hidden = $("gui").hidden = $("ghud").hidden = false;
    $("setup").hidden = $("gend").hidden = true;
    $("toast").className = $("say").className = "";
    $("hud").hidden = true;
    R = DFGames.runde(EIN, def, pl, rid);
    lobby();
  }
  function spielZu() {
    if (!R) return;
    tot[R.id] = 1;
    R.end();
    R = null;
    bar.matte(true);
    bar.tisch(true);
    document.body.classList.remove("rundtisch");
    bots.forEach((q) => q.forEach((b) => (b.visible = true)));
    men.forEach((m) => (m.st.mood = "idle"));
    $("ghud").hidden = $("gui").hidden = $("gend").hidden = true;
    $("toast").className = "";
  }
  // Alle zurück in die Lobby, mit denselben Leuten
  function heim() {
    spielZu();
    if (net.run) (net.run = false), leer();
    lobbyShow();
  }
  function lobbyShow() {
    old = JSON.stringify(S);
    drag = null;
    $("setup").dataset.note = $("note").hidden ? "" : 1;
    $("note").hidden = true;
    $("gend").hidden = true;
    form();
    page("pgnet");
    lobby();
    $("toast").className = "";
    $("setup").hidden = false;
    hud();
  }
  // Vom Menü zurück ins laufende Spiel
  function weiter() {
    if (R) {
      $("setup").hidden = true;
      $("gend").hidden = !R.over;
    } else if (net.run) $("resume").click();
  }
  const ende = () => {
    if (!amHost()) return;
    say({ m: "home" });
    heim();
  };
  $("onend").onclick = ende;
  $("gagain").onclick = () => los();
  $("ghome").onclick = () => (amHost() ? ende() : lobbyShow());
  $("gmenu").onclick = lobbyShow;
  $("onrules").onclick = () => {
    const d = DFGames.get(net.g);
    if (!d.regeln) return page("pgrules");
    $("rgh").textContent = d.name;
    $("rgl").replaceChildren(
      ...d.regeln.map((x) => {
        const e = document.createElement("li");
        e.textContent = x;
        return e;
      }),
    );
    page("pgspiel");
  };
  // Karten zum Aussuchen der Spielart
  function cards() {
    const e = $("ongames"),
      h = amHost() && !locked();
    if (e.children.length != DFGames.list.length)
      e.replaceChildren(
        ...DFGames.list.map((d) => {
          const b = document.createElement("button"),
            n = document.createElement("span");
          b.className = "card";
          b.innerHTML = `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">${d.icon}</svg>`;
          n.textContent = d.name;
          const m = document.createElement("small");
          m.textContent = "bis " + (d.max || 4);
          b.append(n, m);
          b.onclick = () => {
            if (!amHost() || locked()) return;
            net.g = d.id;
            lobbySend();
            snd.tick(1);
          };
          return b;
        }),
      );
    [...e.children].forEach((b, i) => {
      const on = DFGames.list[i].id == net.g;
      b.setAttribute("aria-pressed", on);
      b.disabled = !h && !on;
    });
    $("onpick").textContent = h ? "Such eine Spielart aus:" : locked() ? "Gerade läuft:" : "Der Gastgeber sucht aus:";
  }
  function lobby() {
    const on = !!net,
      inn = on && net.in,
      at = DFNet.parse(location.hash);
    $("onjoin").hidden = on && inn;
    $("onroom").hidden = !inn;
    $("pgnet").classList.toggle("inn", inn);
    if (!$("pgnet").hidden) $("logo").hidden = inn;
    $("onweb").hidden = canNet;
    $("ongo").hidden = !canNet || on;
    $("onwait").hidden = !on || inn;
    if (!on) $("ongo").textContent = at ? "Lobby beitreten" : "Lobby erstellen";
    $("ongo").disabled = !men.length || binde;
    if (binde || !men.length) $("ongo").textContent = binde ? "Verbinde …" : "Bar wird geladen …";
    $("onneu").hidden = !on || inn || Date.now() - net.t < 8000;
    $("onleave").hidden = !on;
    $("local").hidden = on || !!at;
    $("onbt").textContent = on ? "Zur Lobby" : "Online mit Freunden spielen";
    if (!inn) $("onhead").textContent = at ? "Du bist eingeladen" : "Deckelflug mit Freunden";
    $("onleave").textContent = inn ? "Verlassen" : "Abbrechen";
    if (on && !inn) $("onwait").textContent = Date.now() - net.t < 12000 ? "Verbunden. Suche die Lobby …" : "Noch niemand da. Der Gastgeber muss das Spiel offen haben, dann bist du sofort drin.";
    if (!inn) return;
    const h = host(),
      D = DFGames.get(net.g) || DFGames.list[0],
      deckel = !D.create,
      teams = deckel || D.teams,
      max = D.max || 4,
      ok = !deckel || (count(0) && count(1));
    cards();
    $("onhead").textContent = "Lobby";
    $("onteams").hidden = !teams;
    $("onleute").hidden = teams;
    plaetze(D, h);
    $("onkurz").textContent = D.kurz;
    for (const k of [0, 1]) {
      const e = $("on" + k);
      e.replaceChildren(
        ...Array.from({ length: Math.max(2, count(k) + (count(k) < platz() ? 1 : 0)) }, (_, i) => {
          const p = net.players.filter((q) => q.k == k)[i],
            b = document.createElement(p ? "div" : "button");
          b.className = "seat" + (p ? (live(p.id) ? "" : " off") : " free");
          if (p) {
            b.textContent = p.name;
            const s = document.createElement("small");
            s.textContent = [p.id == myId && "du", p.id == h && "Gastgeber", !live(p.id) && "offline"].filter(Boolean).join(", ");
            b.append(s);
          } else {
            const me = net.players.find((q) => q.id == myId);
            b.textContent = me && me.k != k && !locked() ? "Hierher wechseln" : "frei";
            b.disabled = !me || me.k == k || locked();
            b.onclick = () => {
              if (!amHost()) return say({ m: "team" });
              me.k = k;
              lobbySend();
            };
          }
          return b;
        }),
      );
    }
    const n = net.players.length,
      auf = !!R || net.run; // es läuft etwas, in das man zurückkann
    $("oninfo").textContent = !deckel
      ? n < 2
        ? "Schick den Link an deine Freunde. Zum Ausprobieren geht es auch allein, dann spielt der Computer mit."
        : D.teams && !(count(0) && count(1))
          ? "Ein Team ist leer, dort spielt der Computer."
          : D.tisch && net.N > n
            ? `${n} von ${net.N} sind da. Die freien Plätze spielt der Computer.`
            : n + " Spieler sind dabei."
      : n < 2 ? "Schick den Link an deine Freunde. Los geht es ab zwei Spielern." : !ok ? "In jedem Team muss jemand sitzen." : `${Math.max(count(0), count(1))} gegen ${Math.min(count(0), count(1))}, ${S.num} ${S.num == 1 ? "Flasche" : "Flaschen"}, ${["Locker", "Schwer", "Profi"][S.lvl]}`;
    if (n > max) $("oninfo").textContent = `Hier spielen ${max} gleichzeitig. ${n - max == 1 ? "Einer schaut" : n - max + " schauen"} zu, nach jeder Partie wird durchgewechselt.`;
    $("onset").hidden = h != myId || auf || !deckel;
    $("onend").hidden = h != myId || !auf;
    $("onstart").disabled = !auf && (h != myId || !ok || !men.length);
    $("onstart").textContent = auf ? "Weiterspielen" : !men.length ? "Bar wird geladen …" : h == myId ? "Spiel starten" : "Warte auf den Gastgeber";
    if (R && R.over) endBtn();
  }
  // Spielerzahl, Tischbild und (ohne Teams) die Leute mit ihren Farben
  let plk = "";
  function plaetze(D, h) {
    const N = net.N,
      ich = h == myId && !locked(),
      k = JSON.stringify([N, D.id, h, ich, net.players.map((p) => [p.id, p.name, live(p.id)])]);
    if (k == plk) return;
    plk = k;
    $("onn-").disabled = !ich || N <= Math.max(2, D.tisch ? 2 : net.players.length);
    $("onn+").disabled = !ich || N >= DFPlaetze.MAX;
    $("onzahl").textContent = N;
    $("onzahl").nextSibling.textContent = " Spieler";
    const r = 21,
      kopf = D.tisch ? N : Math.min(D.max || 4, N);
    $("ontisch").innerHTML =
      `<circle cx="32" cy="32" r="${r - 5}" fill="#1d4a3d" stroke="#8a5a35" stroke-width="4"/>` +
      Array.from({ length: kopf }, (_, i) => {
        const w = (i / kopf) * Math.PI * 2,
          da = net.players[i];
        return `<circle cx="${(32 + Math.sin(w) * 26).toFixed(1)}" cy="${(32 + Math.cos(w) * 26).toFixed(1)}" r="${kopf > 10 ? 3.6 : 4.8}" fill="${da ? DFPlaetze.COL[i] : "none"}" stroke="${da ? "#fbf3e4" : "#ffffff80"}" stroke-width="1.2"/>`;
      }).join("");
    $("onleute").replaceChildren(
      ...net.players.map((p, i) => {
        const e = document.createElement("div");
        e.className = "leut" + (live(p.id) ? "" : " off");
        e.style.setProperty("--t", DFPlaetze.COL[i]);
        e.textContent = p.name;
        const s = document.createElement("small");
        s.textContent = [p.id == myId && "du", p.id == h && "Gastgeber", !live(p.id) && "offline"].filter(Boolean).join(", ");
        if (s.textContent) e.append(s);
        return e;
      }),
    );
  }
  for (const [n, d] of [["onn-", -1], ["onn+", 1]])
    $(n).onclick = () => {
      if (!amHost() || locked()) return;
      zahl(net.N + d);
      snd.tick(1);
      lobbySend();
    };
  $("onb").onclick = () => {
    lobby();
    page("pgnet");
  };
  $("ongo").onclick = () => enter(DFNet.parse(location.hash));
  $("onleave").onclick = leave;
  // Alter Link, aber niemand da: die Lobby unter demselben Link selbst wieder aufmachen
  $("onneu").onclick = () => {
    if (!net || net.in) return;
    net.players = [{ id: myId, name: myName(), k: 0 }];
    net.in = true;
    lobbySend();
  };
  $("onset").onclick = () => page("pgopt");
  // Zurufe an alle, solange online gespielt wird
  const rufe = DFZuruf({
    ich: () => myId,
    senden: (i) => {
      say({ m: "emo", i });
      zuruf(myId, i);
    },
  });
  function zuruf(id, i) {
    const p = net && locked() && net.players.find((q) => q.id == id),
      s = p && R ? R.players.findIndex((q) => q.id == id) : -1;
    if (p && rufe.zeig(id, p.name, s < 0 ? COL[p.k] : DFPlaetze.COL[s], i)) snd.tick(0.5);
  }
  setInterval(() => rufe.an(net && locked() ? $(R ? "gmenu" : "menu") : null), 300);
  const einladung = () => WEB.replace(/.*/, location.origin + location.pathname) + net.c.link;
  // QR-Code: Freunde am selben Tisch halten nur die Handykamera hin
  $("onqr").onclick = () => {
    const m = $("qr").hidden && window.DFQR ? DFQR(einladung()) : null,
      s = $("qr").firstElementChild;
    $("qr").hidden = !m;
    $("onqr").setAttribute("aria-expanded", !!m);
    if (!m) return;
    s.setAttribute("viewBox", `0 0 ${m.length + 8} ${m.length + 8}`);
    s.lastElementChild.setAttribute("d", m.flatMap((r, y) => r.map((d, x) => (d ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join(""));
    $("qr").scrollIntoView({ block: "nearest" });
  };
  $("onlink").onclick = async () => {
    const u = einladung(),
      done = (x) => {
        $("onlt").textContent = x;
        setTimeout(() => ($("onlt").textContent = "Link verschicken"), 2200);
      };
    try {
      if (navigator.share && /Mobi|Android|iP/.test(navigator.userAgent)) return await navigator.share({ title: "Deckelflug", text: "Komm an den Tisch, wir spielen in der Kneipe:", url: u });
      await navigator.clipboard.writeText(u);
      done("Link kopiert");
    } catch (e) {
      if (e.name == "AbortError") return;
      $("onurl").value = u;
      $("onurl").hidden = false;
      $("onurl").select();
      done("Link unten markieren und kopieren");
    }
  };
  $("local").onclick = () => page("pgmain");
  $("onstart").onclick = () => (R || net.run ? weiter() : los());
  function los() {
    if (!amHost() || !men.length) return;
    const D = DFGames.get(net.g);
    if (D.create) {
      const da = net.players.filter((p) => live(p.id)), // wer offline ist, bekommt keinen Platz, solange andere warten
        wer = DFPlaetze.wahl(da.length > 1 ? da : net.players, D.tisch ? net.N : D.max, D.teams ? D.max / 2 : undefined),
        l = wer.map(({ id, name, k }) => ({ id, name, k })),
        pl = D.tisch ? DFPlaetze.auffuellen(l, net.N) : l,
        r = DFNet.id();
      wer.forEach((p) => (p.z = (p.z || 0) + 1));
      say({ m: "start", g: D.id, pl, r });
      lobbySend();
      return spielAuf(D.id, pl, r);
    }
    if (!count(0) || !count(1)) return;
    spielZu();
    const wer = DFPlaetze.wahl(net.players, 4, 2),
      a = wer.filter((p) => p.k == 0),
      b = wer.filter((p) => p.k == 1);
    if (net.players.length > 4) {
      wer.forEach((p) => (p.z = (p.z || 0) + 1));
      lobbySend();
    }
    S.mode = a.length > 1 && b.length > 1 ? 2 : a.length > 1 ? 3 : b.length > 1 ? 4 : 1;
    net.seats = [a[0], b[0], a[1] || a[0], b[1] || b[0]].map((p) => p.id);
    S.names = [a[0], b[0], a[1] || a[0], b[1] || b[0]].map((p) => p.name);
    net.run = true;
    page("pgnet");
    newGame();
  }
  try {
    $("onn").value = sessionStorage.dfName || (S.names[0] == "Alex" ? "" : S.names[0]);
  } catch (e) {}
  addEventListener("hashchange", () => !net && DFNet.parse(location.hash) && (lobby(), page("pgnet")));
  DFGames.list.unshift({
    id: "deckel",
    name: "Klassisch",
    max: 4,
    kurz: "1 gegen 1, 2 gegen 1 oder 2 gegen 2: Kronkorken über den Tisch schnippen, die anderen rauskicken, zuerst leer sein.",
    icon: '<circle cx="24" cy="25" r="17" stroke="#8f1d2e" stroke-width="6" stroke-dasharray="3.2 2.14"/><circle cx="24" cy="25" r="16" fill="#c92f45"/><path d="m24 15 2.9 6.1 6.6.9-4.8 4.7 1.2 6.7-5.9-3.2-5.9 3.2 1.2-6.7-4.8-4.7 6.6-.9z" fill="#fbf3e4"/>',
  });
  lobby();
  page("pgnet");

  /* Weitere Gäste: kommen im Hintergrund. Wer noch fehlt, wird von den beiden ersten vertreten.
     Online lädt die Lobby alle, sonst kommen nur die beiden, die als Nächste am Tisch sitzen. */
  const GAST = ["rosi", "kalle", "gerda", "inge", "pit", "elke", "moni", "schorsch"],
    geholt = {}, // Name -> Versprechen
    sitzt = [{}, {}], // je Seite: schon gebaute Leute
    sparsam = typeof DecompressionStream == "undefined" || !!navigator.connection?.saveData;
  let naechste = [0, 1]; // wer im nächsten klassischen Spiel bei Blau und Rot sitzt
  const gast = (n) => (geholt[n] = geholt[n] || holeGast(n).then(() => besetze(true), (e) => (delete geholt[n], console.warn("Gast fehlt", e))));
  function vormerken() {
    if (sparsam) return;
    const q = GAST.filter((n) => !naechste.includes(n)),
      zieh = () => q.splice(Math.floor(Math.random() * q.length), 1)[0];
    naechste = [zieh(), zieh()];
    if (leib.length) naechste.forEach(gast);
  }
  // Setzt die richtigen Leute an den Tisch. nach = gerade fertig geladen: dann nur tauschen, solange noch keiner spielt
  function besetze(nach) {
    if (!men.length || (nach && G && $("setup").hidden && (G.round > 1 || G.shot))) return;
    ((G && G.wer) || naechste).forEach((n, k) => {
      const alt = men[k];
      if (!leib[n]) return void (GAST.includes(n) && !sparsam && gast(n));
      if (alt.wer === n) return;
      const m = (sitzt[k][n] = sitzt[k][n] || makePerson(T, leib[n], n === 1 ? 1 : 0, bar.texImg, n === k ? {} : { farbe: DFPlaetze.COL[k] }));
      m.wer = n;
      m.g.position.set(0, -125, sgn(k) * 151);
      m.g.rotation.y = k ? 0 : Math.PI;
      m.handN = (i, a, u) => m.bottleQ(i, a, u);
      m.beer = alt.beer;
      m.st.mood = alt.st.mood;
      m.st.since = alt.st.since;
      bar.sn.remove(alt.g);
      // Grafikspeicher freigeben. Setzt sich derselbe Gast später wieder hin, lädt three.js die Daten von selbst neu hoch
      alt.g.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        for (const n of ["map", "normalMap"]) o.material[n] && o.material[n].dispose();
        o.material.dispose();
        o.skeleton && o.skeleton.dispose();
      });
      bar.sn.add(m.g);
      men[k] = m;
    });
  }
  async function holeGast(n) {
    const r = await fetch(`leute/${n}.bin`);
    if (!r.ok) throw new Error(n);
    const ab = await r.arrayBuffer(),
      k = new DataView(ab).getUint32(0, true),
      d = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, k)));
    let o = 4 + k + d.form;
    d.buf = new Uint8Array(await new Response(new Blob([ab.slice(4 + k, o)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    d.tex = {};
    for (const b in d.bilder) d.tex[b] = URL.createObjectURL(new Blob([ab.slice(o, (o += d.bilder[b]))], { type: "image/webp" }));
    delete d.bilder;
    d.basis = leib[0];
    leib[n] = d;
  }
  function gaesteLaden() {
    if (sparsam || !leib.length) return;
    const q = GAST.slice(),
      zug = async () => {
        for (let n; (n = q.shift()); ) await gast(n);
      };
    zug();
    zug();
  }

  /* Laden */
  async function get(u, on) {
    const r = await fetch(u);
    if (!r.ok) throw new Error(u);
    if (!r.body) return r.json();
    const len = +r.headers.get("content-length");
    if (len && !r.headers.get("content-encoding")) on(0, len);
    const rd = r.body.getReader(),
      a = [];
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      a.push(value);
      on(value.length);
    }
    return JSON.parse(await new Blob(a).text());
  }
  async function boot(d) {
    $("start").dataset.boot = 1;
    form();
    try {
      bar = makeBar(T, W);
    } catch (e) {
      window.dfFail("3D ließ sich nicht starten. Andere Tabs schließen kann helfen.", () => boot(d));
      console.error(e);
      return;
    }
    [0, 1].forEach(
      (k) =>
        (bots[k] = [-1, 1].map((i) => {
          const b = bar.bottle();
          b.position.set(i * W.BX, 0, sgn(k) * W.GZ);
          return b;
        })),
    );
    size();
    tick = requestAnimationFrame(loop);
    load(d);
  }
  async function load(d) {
    try {
      const n = [0, 0],
        all = [2.1e6, 2.1e6];
      const on = (k) => (l, len) => {
          n[k] += l;
          if (len) all[k] = len;
          const p = Math.min(99, ((n[0] + n[1]) / (all[0] + all[1])) * 100) | 0;
          $("start").style.setProperty("--p", p);
          $("start").textContent = `Bar wird geladen … ${p} %`;
          if (!net) {
            $("ongo").style.setProperty("--p", p);
            $("ongo").textContent = $("start").textContent;
          }
        };
      on(0)(0);
      // Der Raum darf fehlen: Dann spielt man vor dunklem Hintergrund, statt gar nicht
      const [ds] = await Promise.all([
        Promise.all(["p0.json", "p1.json"].map((u, k) => get(u, on(k)))),
        bar.raum("kneipe").catch((e) => console.error("Raum fehlt", e)),
      ]);
      leib = ds;
      ds.forEach((d, k) => {
        const m = makePerson(T, d, k, bar.texImg);
        m.handN = (i, n, u) => m.bottleQ(i, n, u);
        m.beer = bar.bottle();
        m.beer.fill(0.7);
        m.beer.position.set(sgn(k) * 47, W.TY, sgn(k) * 118);
        bar.sn.add(m.g);
        m.wer = k;
        sitzt[k][k] = m;
        men.push(m);
      });
      vormerken();
      if (net) gaesteLaden();
      $("start").disabled = false;
      form();
      lobby();
      if (d && d.G) {
        S = d.S;
        G = Object.assign({ gates: [0, 0], max: LAST[S.num], seen: [] }, d.G);
        fresh();
        form();
        $("setup").hidden = true;
        d.caps.forEach((c, i) => {
          if (c.st != "go") return;
          Object.assign(caps[i], c);
          caps[i].cup = G.obs.find((o) => o.k == "glas" && Math.hypot(o.x - c.x, o.z - c.z) < 2.6) || null;
        });
        turn();
      }
    } catch (e) {
      men.splice(0).forEach((m) => (bar.sn.remove(m.g), bar.sn.remove(m.beer)));
      window.dfFail("Die Bar konnte nicht geladen werden. Bitte die Internetverbindung prüfen.", () => load(d));
      console.error(e);
    }
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({
    S,
    G: phase == "aim" && G && !G.over && $("setup").hidden ? G : null,
    caps: caps.map((c) => ({ st: c.st == "go" ? "go" : "tray", x: c.x, z: c.z, y: c.y, a: c.a, gate: c.gate, vx: 0, vz: 0 })),
  }));
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
