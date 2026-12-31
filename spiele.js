/* Spielarten: Anmeldung und Leitung einer laufenden Runde. Das klassische Deckelflug selbst steht in game.js.

   Eine Spielart meldet sich in ihrer eigenen Datei (spiele/<id>.js) an:
     DFGames.add({
       id, name, min, max,     // Spielerzahl; fehlende Plätze spielt der Computer
       teams: true,            // zwei Teams (player.k = 0 Blau, 1 Rot) statt jeder für sich
       leute: true,            // die beiden Figuren am Tisch schauen zu
       tisch: true,            // bringt einen eigenen Tisch mit, der mit der Spielerzahl wächst; freie Plätze füllt die Lobby mit Computergästen
       fein: 1,                // Nachkommastellen in nums(), sonst 2
       kurz, regeln: [],       // ein Satz für die Lobby, Liste für die Regelseite
       icon,                   // SVG-Inhalt, viewBox 0 0 48 48
       create(api) {           // baut Szene und Bedienung auf, läuft auf jedem Handy
         return {
           start(),            // nur Rechner: Anfangsstand setzen
           step(dt),           // nur Rechner: 120-mal je Sekunde
           input(id, m),       // nur Rechner: Eingabe eines Spielers (von api.send)
           state(),            // alles, was nicht gleitet, als JSON
           nums(),             // Zahlen, die gleiten (Orte, Winkel); kommen bei den anderen geglättet an
           load(s, p),         // Stand übernehmen, danach muss step() damit weiterrechnen können
           draw(dt, p),        // alle: zeichnen. p = nums(), beim Rechner genau, sonst geglättet
           event(e),           // alle: einmaliges Ereignis (von api.event), z. B. Geräusche
           end(),              // zusätzlich aufräumen; api.root und api.ui verschwinden von selbst
         };
       },
     });

   Netz: Genau ein Handy ist der Rechner (boss). Es schickt etwa zehnmal je Sekunde den Stand, die anderen nur Eingaben.
   Fällt es aus, übernimmt der nächste erreichbare Spieler den letzten Stand. Die Nummer n wächst dabei um 1000,
   deshalb tritt ein zurückgekehrter alter Rechner von selbst zurück. */
window.DFGames = (() => {
  const list = [],
    COL = DFPlaetze.COL,
    STEP = 1 / 120,
    LATE = 0.13; // so viele Sekunden zeigen die anderen später an, damit zwischen zwei Ständen geglättet werden kann
  const add = (d) => list.push(d),
    get = (id) => list.find((d) => d.id == id);

  // env kommt aus game.js: Szene, Kamera, Ton, Netz
  function runde(env, def, players, id) {
    const { T, bar, $, say, me, live } = env,
      // Rechner ist der erste erreichbare Mitspieler; schauen nur noch Leute zu, der Gastgeber
      wer = () => players.find((p) => live(p.id))?.id || env.host() || me,
      zehn = 10 ** (def.fein ?? 2),
      root = new T.Group(),
      ui = document.createElement("div"),
      off = [], // Aufräumer
      film = [], // letzte Stände für die Glättung
      evq = [];
    let n = 0,
      boss = wer(),
      mine = false, // war ich im letzten Bild der Rechner?
      over = null,
      acc = 0,
      t = 0,
      sent = 0,
      dirty = 0,
      firm = true,
      key = "",
      hold = 0,
      lag = null, // Uhr des Rechners gegen meine
      last = null,
      dead = false,
      wish = null;
    ui.className = "gui";
    if (!players.some((p) => p.id == me)) {
      const z = document.createElement("p");
      z.className = "zuschauer";
      z.textContent = "Du schaust zu, gleich wird gewechselt";
      ui.append(z);
    }
    $("gui").replaceChildren(ui);
    bar.sn.add(root);
    const now = () => performance.now() / 1000,
      amBoss = () => boss == me,
      rund = (a) => a.map((v) => Math.round(v * zehn) / zehn);
    const listen = (e, name, f, o) => {
      e.addEventListener(name, f, o);
      off.push(() => e.removeEventListener(name, f, o));
    };
    const api = {
      ...env.tools,
      T,
      bar,
      root,
      ui,
      me,
      players,
      ich: players.findIndex((p) => p.id == me),
      col: (i) => COL[def.teams ? players[i].k : i],
      COL,
      here: live, // ist dieser Spieler gerade erreichbar?
      boss: amBoss,
      time: () => t,
      // Eingabe an den Rechner. fast = darf verloren gehen (Dauereingaben)
      send(i, fast) {
        if (over || dead) return;
        if (amBoss()) g.input(me, i);
        else say({ m: "in", r: id, i }, fast, boss);
      },
      // Einmaliges für alle, nur vom Rechner
      event(e) {
        if (!amBoss() || dead) return;
        say({ m: "ev", r: id, e, T: now() });
        fire(e);
      },
      say: (h, p) => api.event({ toast: [h, p] }),
      tell: env.toast,
      sync() {
        if (!amBoss() || dead) return;
        say(pack());
        key = "";
      },
      finish(r) {
        if (over || !amBoss()) return;
        over = r;
        say(pack());
        result();
      },
      cam: (c) => (wish = c),
      on: (name, f) =>
        listen($("c"), name, (e) => {
          if (!over && !env.menu()) f(e);
        }),
      hud(rows) {
        const k = JSON.stringify(rows);
        if (k == api.hud.k) return;
        api.hud.k = k;
        $("gchips").replaceChildren(
          ...rows.map((r) => {
            const e = document.createElement("div"),
              b = document.createElement("b"),
              s = document.createElement("span");
            e.className = "gchip" + (r.on ? " on" : "") + (r.off ? " off" : "");
            e.style.setProperty("--t", r.col);
            b.textContent = r.name;
            s.textContent = r.val ?? "";
            e.append(b, s);
            return e;
          }),
        );
        $("gchips").classList.toggle("eng", rows.length > 4);
      },
      // Hinweiszeile unten; leer = weg
      tip(x) {
        if (api.tip.k === x) return;
        api.tip.k = x;
        $("gtip").textContent = x || "";
        $("gtip").hidden = !x;
      },
      button(html, f, cls) {
        const b = document.createElement("button");
        b.className = "gbtn " + (cls || "");
        b.innerHTML = html;
        b.onclick = (e) => !over && f(e);
        ui.append(b);
        return b;
      },
    };
    const g = def.create(api);

    // Die Spielerliste steckt nur in den sicheren Ständen, die schnellen bleiben klein
    const pack = (fast) => ({ m: "st", r: id, g: def.id, pl: fast ? undefined : players, n: ++n, T: Math.round(now() * 1000) / 1000, o: over, s: g.state(), p: rund(g.nums()) });
    function fire(e) {
      if (e.toast) env.toast(...e.toast);
      else g.event && g.event(e);
    }
    function got(m, from) {
      if (dead || m.r != id) return;
      if (m.m == "in") {
        if (amBoss() && !over && players.some((p) => p.id == from)) g.input(from, m.i);
      } else if (m.m == "ev") {
        if (from == boss) evq.push(m);
      } else if (m.m == "st") {
        if (m.n <= n) return;
        n = m.n;
        if (boss != from) {
          boss = from;
          film.length = 0;
          lag = null;
        }
        hold = 0;
        const d = now() - m.T;
        lag = lag == null ? d : Math.min(lag + 0.002, d);
        last = m;
        film.push(m);
        if (film.length > 12) film.shift();
        if (g.load) g.load(m.s, m.p);
        if (m.o && !over) {
          over = m.o;
          result();
        }
      }
    }
    // Zwischenwert zur Anzeigezeit; große Sprünge werden nicht gezogen
    function glatt() {
      if (!film.length) return g.nums();
      const x = now() - lag - LATE;
      let i = film.length - 1;
      while (i > 0 && film[i].T > x) i--;
      const a = film[i],
        b = film[i + 1];
      if (!b || a.p.length != b.p.length || x <= a.T) return a.p;
      const k = Math.min(1, (x - a.T) / (b.T - a.T || 1));
      return a.p.map((v, j) => (Math.abs(b.p[j] - v) > (def.sprung || 60) ? b.p[j] : v + (b.p[j] - v) * k));
    }
    function frame(dt) {
      if (dead) return;
      t += dt;
      if (!live(boss)) boss = wer();
      const b = amBoss();
      if (b && !mine) {
        if (last) {
          g.load(last.s, last.p);
          n += 1000;
        } else if (!started) begin();
        acc = 0;
        key = "";
      }
      mine = b;
      if (b && !over && now() > hold) {
        acc = Math.min(0.1, acc + dt);
        for (; acc >= STEP && !over; acc -= STEP) g.step(STEP);
      }
      while (evq.length && (b || lag == null || evq[0].T <= now() - lag - LATE)) fire(evq.shift().e);
      wish = null;
      g.draw(dt, b ? g.nums() : glatt());
      if (b && now() > hold && now() - sent > 0.095) {
        const k = JSON.stringify([g.state(), rund(g.nums())]);
        if (k != key) {
          key = k;
          sent = dirty = now();
          firm = false;
          say(pack(true), true);
        } else if (!firm && now() - dirty > 0.35) {
          firm = true; // zur Ruhe gekommen: einmal sicher hinterher
          say(pack());
        }
      }
      return wish;
    }
    let started = false;
    function begin() {
      started = true;
      g.start();
      say(pack());
    }
    function result() {
      env.end({ ...over, rows: (over.rows || []).map((q) => (q.bot ? { ...q, name: q.name + " " + DFBots.ZEICHEN } : q)) }); // Computer bleiben auch in der Liste erkennbar
    }
    function end() {
      if (dead) return;
      dead = true;
      off.forEach((f) => f());
      if (g.end) g.end();
      root.traverse((o) => {
        if (o.geometry && !o.geometry.fest) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => !m.fest && (m.map && !m.map.fest && m.map.dispose(), m.bumpMap && !m.bumpMap.fest && m.bumpMap.dispose(), m.dispose()));
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
      // Schatten der entfernten Teile mitnehmen
      for (let i = bar.blobs.length - 1; i >= 0; i--) {
        let o = bar.blobs[i][0];
        while (o && o != root) o = o.parent;
        if (o) bar.blobs.splice(i, 1);
      }
      bar.sn.remove(root);
      ui.remove();
      api.hud([]);
      api.tip("");
    }
    return {
      def,
      id,
      players,
      g,
      api,
      got,
      frame,
      end,
      // Ich war kurz weg: erst hören, ob inzwischen jemand anderes rechnet
      nap: () => (hold = now() + 2.5),
      // Stand für jemanden, der (wieder) dazukommt
      full: () => amBoss() && say(pack()),
      get boss() {
        return boss;
      },
      get over() {
        return over;
      },
      get n() {
        return n;
      },
    };
  }
  return { list, add, get, runde, COL };
})();
