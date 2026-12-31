/* Letzter am Tisch: Große Runde mit Rausfliegen. Hier stehen nur die Regeln, Tisch und Flug kommen aus rundtisch.js.
   DFLetzter ist die reine Logik (läuft auch in Node, siehe tools/letzter_test.js):
     raus(m)                    so viele fliegen, wenn m am Tisch sitzen; stufen(n) = ganze Leiter, 16 -> 16, 12, 8, 6, 4, 3, 2, 1
     teile(da, p, k)            { weg, stechen, offen }: wer nach Punkten p sicher raus ist, wer stechen muss, wie viele davon fliegen
     entscheide(liste, st, k)   Stechen: st[i] = [Punkte, Abstand zur Theke]; die k Schlechtesten
     frei(P, x, z, art, hi, K)  darf hier ein Hindernis stehen?   suche(…) nächste freie Stelle oder null
   Ablauf (s.ph): ziel, flug, ziel, flug, zahl, bei Gleichstand ziel, flug, szahl (s.sp = wer sticht), dann raus (Verlierer gehen), ruck (Tisch schrumpft) */
const DFLetzter = (() => {
  const raus = (m) => (m > 11 ? 4 : m > 8 ? 3 : m > 5 ? 2 : 1),
    stufen = (n) => {
      const l = [n];
      while (n > 1) l.push((n -= raus(n)));
      return l;
    },
    teile = (da, p, k) => {
      const g = [...da].sort((a, b) => p[a] - p[b]).map((i) => p[i])[k - 1],
        weg = da.filter((i) => p[i] < g).sort((a, b) => p[a] - p[b]),
        gleich = da.filter((i) => p[i] == g),
        offen = k - weg.length;
      return gleich.length == offen ? { weg: [...weg, ...gleich], stechen: [], offen: 0 } : { weg, stechen: gleich, offen };
    },
    entscheide = (liste, st, k) => [...liste].sort((a, b) => st[a][0] - st[b][0] || st[b][1] - st[a][1] || a - b).slice(0, k),
    hoechstens = (m) => (m > 8 ? 6 : m > 5 ? 5 : m > 3 ? 4 : 3); // Hindernisse auf einmal
  // Nicht auf Felder, Flaschen, Startplätze oder in die Schussbahn direkt vor jemandem, und immer passt ein Korken zwischen zweien durch
  function frei(P, x, z, art, hi = [], K = []) {
    const { DING, R } = DFRundtisch,
      r = DING[art].r;
    if (Math.hypot(x, z) > P.TR - 18) return false;
    for (let j = 0; j < P.n; j++) {
      if (P.wert(x, z, j, r + 1.5)) return false;
      for (const f of [0, 1]) {
        const b = P.flasche(j, f);
        if (Math.hypot(x - b.x, z - b.z) < r + 6 + 4) return false;
      }
      const l = P.los(j),
        d = Math.hypot(l.x, l.z),
        v = -((x - l.x) * l.x + (z - l.z) * l.z) / d, // nach vorn, zur Tischmitte
        q = ((x - l.x) * l.z - (z - l.z) * l.x) / d;
      if (v > -20 && v < 50 && Math.abs(q) < r + R + 5) return false;
    }
    return hi.every(([a, b, c]) => Math.hypot(x - a, z - b) > r + DING[c].r + 2 * R + 2) && K.every((c) => c.st != 1 || Math.hypot(x - c.p[0], z - c.p[2]) > r + R + 1);
  }
  function suche(P, x, z, art, hi, K, weit = 40) {
    x = Math.round(x);
    z = Math.round(z);
    if (frei(P, x, z, art, hi, K)) return [x, z];
    for (let r = 2; r <= weit; r += 2)
      for (let i = 0; i < 24; i++) {
        const a = Math.round(x + Math.cos((i / 24) * 6.2832) * r),
          b = Math.round(z + Math.sin((i / 24) * 6.2832) * r);
        if (frei(P, a, b, art, hi, K)) return [a, b];
      }
    return null;
  }
  return { raus, stufen, teile, entscheide, hoechstens, frei, suche };
})();
if (typeof module != "undefined") module.exports = DFLetzter;
else
  DFGames.add({
    id: "letzter",
    name: "Letzter am Tisch",
    min: 4,
    max: DFPlaetze.MAX,
    tisch: true,
    fein: 1,
    sprung: 90,
    kurz: "Große Runde mit Rausfliegen: Wer am wenigsten trifft, muss aufstehen. Der Tisch wird kleiner, bis nur noch einer sitzt. Ab 4 Plätzen.",
    regeln: [
      "Geschnippt wird wie in der Großen Runde: zurückziehen, loslassen, alle Korken fliegen gleichzeitig. Jede Runde hat zwei Würfe.",
      "Korken in fremden Feldern bringen 1, 2 oder 3 Punkte, die rote Theke zwischen den Flaschen 4. Berühren reicht, das bessere Feld gilt.",
      "Nach jeder Runde fliegen die mit den wenigsten Punkten raus. Danach fangen alle wieder bei null an.",
      "Wie viele fliegen, steht oben: „16 → 12“ heißt, vier müssen gehen. Zum Schluss sitzen zwei im Finale.",
      "Gleichstand an der Grenze? Dann wird gestochen: Nur die Betroffenen schnippen, jeder ein Mal. Ist es wieder gleich, bleibt, wessen Korken näher an einer fremden Theke liegt.",
      "Wer raus ist, steht auf, und der Tisch wird kleiner. Alle anderen rücken zusammen.",
      "Als Ausgeschiedener ärgerst du die anderen: Tippe beim ersten Wurf auf den Tisch und stell ein Schnapsglas oder einen Turm aus Bierdeckeln hin. Beim zweiten Wurf steht es im Weg.",
      "Felder, Startplätze und die Bahn direkt vor einem Spieler bleiben frei. Mehr als drei bis sechs Dinge stehen nie auf dem Tisch. Sind mehr Leute raus, wechselt ihr euch ab.",
      "Freie Plätze und alle, die gerade weg sind, spielt der Computer. Computer haben ein 🤖 am Namen und sehen nur, was alle sehen.",
    ],
    icon: '<circle cx="24" cy="24" r="12.500" fill="#1d1b1c" stroke="#8a5a35" stroke-width="4"/><path d="m24 27.500-5.500-5.500 5.500-5 5.500 5zM21.500 30h5l-2.500 2.500z" fill="#f4b51e"/><circle cx="24" cy="43" r="4.200" fill="#2f6fe0" stroke="#fbf3e4" stroke-width="1.600"/><g opacity=".5" stroke-width="2" stroke-dasharray="2.600 2"><circle cx="24" cy="5" r="3.600" stroke="#c92f45"/><circle cx="43" cy="24" r="3.600" stroke="#e9a52b"/><circle cx="5" cy="24" r="3.600" stroke="#2f9e5b"/></g><path d="m35 13 6-6m0 5.200V7h-5.200M13 13 7 7m0 5.200V7h5.200" stroke="#ff7a52" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>',
    create: (api) =>
      DFRundtisch.baue(api, (t) => {
        const { a, pl, ich } = t,
          L = DFLetzter,
          W = Math.PI * 2,
          DINGE = [
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="7" rx="8" ry="3"/><path d="M4 7v3.500c0 4 16 4 16 0V7M4 11.500V15c0 4 16 4 16 0v-3.500"/></svg>Turm',
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 4 2 16h8l2-16zM7 10h10"/></svg>Glas',
          ],
          name = (l) => l.map((i) => (i == ich ? "du" : pl[i].name)),
          liste = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " und " + l[l.length - 1] : l[0]),
          stellt = () => t.s.hs.includes(ich) && t.s.ph == "ziel" && !t.s.v && !t.s.sp;
        let wunsch = {}, // Hindernisse dieser Runde, kennt nur der Rechner
          zg = 0, // so lange läuft das Zielen schon
          art = 1,
          meins = null, // { k, x, z, o } mein Hindernis, bis es für alle dasteht
          meinT = 0;
        // Wer stellt diese Runde etwas hin? Menschen zuerst, dann wer am seltensten dran war
        function steller() {
          const s = t.s;
          s.hw = [];
          wunsch = {};
          s.hs = s.ex
            .map(([i]) => [i, t.echt(i) ? 0 : 1, s.hz[i], Math.random()])
            .sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[3] - q[3])
            .slice(0, L.hoechstens(s.da.length))
            .map(([i]) => i);
        }
        function aufstellen() {
          const s = t.s;
          s.hi = [];
          for (const i of s.hs) {
            let [x, z, art] = wunsch[i] || [],
              o = null;
            if (wunsch[i]) o = L.suche(t.P, x, z, art, s.hi, t.K);
            else if (!t.echt(i)) {
              art = +(Math.random() < 0.5);
              for (let q = 0; q < 90 && !o; q++) {
                const w = Math.random() * W,
                  r = Math.sqrt(Math.random()) * (t.P.TR - 18);
                x = Math.round(Math.sin(w) * r);
                z = Math.round(Math.cos(w) * r);
                if (L.frei(t.P, x, z, art, s.hi, t.K)) o = [x, z];
              }
            }
            if (!o) continue;
            s.hi.push([...o, art, i]);
            s.hz[i]++;
          }
        }
        function runde() {
          const s = t.s;
          s.pk = pl.map(() => 0);
          s.weg = [];
          s.nx = [];
          s.sp = null;
          steller();
          t.wurf(0);
        }
        // Stechen auswerten: nur Korken der Betroffenen, gezählt wird in allen fremden Feldern
        function stich() {
          const s = t.s,
            st = {};
          s.erg = [];
          s.sp.forEach((i) => (st[i] = [0, 999]));
          for (const c of t.K) {
            if (c.st != 1 || !st[c.i]) continue;
            s.da.forEach((j, q) => {
              if (j == c.i) return;
              const p = t.punkte(c, j),
                d = Math.round(t.P.weg(c.p[0], c.p[2], q) * 10) / 10;
              if (p) s.erg.push([c.i, j, p, Math.round(c.p[0]), Math.round(c.p[2])]);
              st[c.i] = [Math.max(st[c.i][0], p), Math.min(st[c.i][1], d)];
            });
          }
          const raus = L.entscheide(s.sp, st, s.offen),
            rest = s.sp.filter((i) => !raus.includes(i));
          s.knapp = raus.some((i) => rest.some((j) => st[i][0] == st[j][0])); // erst der Abstand hat entschieden
          s.weg = [...s.weg, ...raus];
          t.phase("szahl");
          a.sync();
        }
        function fertig() {
          const s = t.s,
            l = [s.da[0], ...s.ex.map(([i]) => i).reverse()];
          a.finish({
            title: pl[l[0]].name + " gewinnt!",
            text: `Als Letzter am Tisch, nach ${s.r} Runden. Zweiter Platz: ${pl[l[1]].name}.`,
            rows: l.map((i, k) => ({ name: pl[i].name, val: k + 1 + ".", col: a.COL[i], bot: !!pl[i].bot })),
          });
        }
        return {
          // weg = wer diese Runde fliegt, nx = wer gleich stechen muss, sp = wer gerade sticht, offen = so viele davon fliegen
          // ex = [Spieler, letzte Sitzrichtung], hs = wer jetzt etwas aufstellt, hw = wer schon gewählt hat, hz = wie oft jeder dran war
          neu: { weg: [], nx: [], sp: null, offen: 0, knapp: false, ex: [], hs: [], hw: [], hz: pl.map(() => 0) },
          zeit(v) {
            zg = 0;
            return t.s.sp ? 8 : t.s.r == 1 && !v ? 15 : 9;
          },
          wirft: (i) => !t.s.sp || t.s.sp.includes(i),
          // Sind alle fertig, bekommt ein Ausgeschiedener trotzdem ein paar Sekunden für sein Hindernis
          haelt: (z) => !t.s.v && !t.s.sp && z > 4 && t.s.hs.some((i) => t.echt(i) && !wunsch[i]),
          nachFlug() {
            const s = t.s;
            if (s.sp) return stich();
            if (!s.v) {
              aufstellen();
              return t.wurf(1);
            }
            t.zaehlen();
            const q = L.teile(s.da, s.pk, L.raus(s.da.length));
            s.weg = q.weg;
            s.nx = q.stechen;
            s.offen = q.offen;
            a.sync();
          },
          weiter(wait) {
            const s = t.s;
            if (s.ph == "zahl" && wait > 3.4) {
              if (s.nx.length) {
                s.sp = s.nx;
                s.nx = [];
                return t.wurf(0);
              }
            } else if (s.ph == "szahl" && wait > 2.8) s.sp = null;
            else if (s.ph == "raus" && wait > 2.4) {
              const m = s.da.length;
              s.weg.forEach((i) => s.ex.push([i, Math.round((s.da.indexOf(i) / m) * W * 100) / 100]));
              s.hi = [];
              t.platz(s.da.filter((i) => !s.weg.includes(i)));
              if (s.da.length < 2) return fertig();
              t.phase("ruck");
              return a.sync();
            } else if (s.ph == "ruck" && wait > 1.8) {
              s.r++;
              return runde();
            } else return;
            t.phase("raus");
            a.sync();
          },
          eingabe(i, m) {
            const s = t.s,
              [x, z, art] = m.h || [];
            if (s.ph != "ziel" || s.v || s.sp || m.k != s.nr || !s.hs.includes(i) || !Number.isFinite(x) || !Number.isFinite(z)) return;
            wunsch[i] = [x, z, art ? 1 : 0];
            if (!s.hw.includes(i)) s.hw.push(i);
          },
          geht: (i) => t.s.ph == "raus" && t.s.weg.includes(i),
          jubelt: (i) => t.s.ph == "raus" && t.s.da.length == 2 && !t.s.weg.includes(i),
          platzWar: (i) => (t.s.ex.find((e) => e[0] == i) || [0, 0])[1],
          marke: (i) => (t.s.ph == "zahl" || t.s.ph == "szahl" ? t.s.weg.includes(i) || t.s.nx.includes(i) : !!t.s.sp && t.s.sp.includes(i)),
          wurfname: () => (t.s.sp ? "Stechen, ein Wurf" : t.s.v ? "Zweiter Wurf" : "Erster Wurf"),
          tip() {
            const s = t.s;
            if (s.ph == "raus") return s.weg.includes(ich) ? "Du stehst auf." : "";
            if (s.ph == "ruck") return "Alle rücken zusammen.";
            if (s.ph != "ziel") return "";
            if (stellt()) return meins ? `Steht! Neu tippen verschiebt es, noch ${s.z} s` : `Tippe auf den Tisch, wo es stehen soll, noch ${s.z} s`;
            if (s.sp) return `Stechen: ${liste(name(s.sp.length > 4 ? s.sp.slice(0, 3) : s.sp))}${s.sp.length > 4 ? " und andere" : ""}, noch ${s.z} s`;
            return t.s.ex.some((e) => e[0] == ich) ? (s.v || s.hs.includes(ich) ? `Du schaust zu, noch ${s.z} s` : "Diese Runde stellen andere etwas auf.") : "";
          },
          wechsel(o) {
            const s = t.s,
              m = s.da.length;
            if (meins && meins.k != s.nr) {
              if (meins.o) a.root.remove(meins.o);
              meins = null;
            }
            if (s.ph == "ziel" && s.sp && o.ph != "ziel") a.tell("Stechen!", s.sp.includes(ich) ? "Du bist dabei. Ein Wurf, " + (s.offen == 1 ? "einer fliegt." : s.offen + " fliegen.") : (s.offen == 1 ? "Einer" : s.offen) + " von " + s.sp.length + (s.offen == 1 ? " fliegt." : " fliegen."));
            else if (s.ph == "ziel" && !s.v && o.r != s.r)
              a.tell(m == 2 ? "Finale!" : "Runde " + s.r, m == 2 ? "Wer weniger Punkte hat, muss gehen." : (L.raus(m) == 1 ? "Einer fliegt raus." : L.raus(m) + " fliegen raus.") + (s.r == 1 && ich >= 0 ? " Zieh zurück und lass los." : ""));
            else if (s.ph == "ziel" && s.v && s.hi.length && o.ph == "flug") a.tell(s.hi.length == 1 ? "Etwas steht im Weg!" : s.hi.length + " Dinge stehen im Weg!", "");
            else if (s.ph == "raus" && o.ph) {
              const w = s.weg.includes(ich);
              a.tell(w ? "Du bist raus!" : m == 2 ? pl[s.da.find((i) => !s.weg.includes(i))].name + " gewinnt!" : s.weg.length > 3 ? s.weg.length + " sind raus" : liste(name(s.weg)) + (s.weg.length > 1 ? " sind raus" : " ist raus"), w && m > 2 ? "Ab jetzt stellst du den anderen etwas in den Weg." : "");
              if (w) a.snd.plop(), a.buzz([60, 60, 120]);
            }
          },
          gezaehlt(p) {
            const s = t.s,
              pk = (x) => x + (x == 1 ? " Punkt" : " Punkte");
            if (s.ph == "szahl") {
              const drin = s.sp.includes(ich);
              return a.tell(drin ? (s.weg.includes(ich) ? "Verloren!" : "Gerettet!") : "Entschieden!", s.knapp ? "Gleich viele Punkte, der Abstand zur Theke entscheidet." : "");
            }
            if (ich < 0 || !s.da.includes(ich)) return a.tell(s.nx.length ? "Gleichstand!" : "Abgerechnet", s.nx.length ? "Gleich wird gestochen." : "");
            a.tell(pk(p), s.weg.includes(ich) ? "Das reicht nicht." : s.nx.includes(ich) ? "Gleichstand! Du musst stechen." : s.da.length == 2 ? (s.nx.length ? "" : "Das reicht!") : "Du bleibst sitzen.");
          },
          hud() {
            const s = t.s,
              m = s.da.length,
              drin = s.da.includes(ich);
            return [
              ...(drin || ich < 0 ? [{ name: "Runde", val: s.r, col: "#ffb52e" }] : []), // sonst passt es nicht in eine Zeile
              { name: m == 2 ? "Finale" : "Tisch", val: m < 3 ? m : m + " → " + (m - L.raus(m)), col: "#f4b51e" },
              ...(ich >= 0 ? [{ name: "Du", val: drin ? s.pk[ich] : "raus", col: a.COL[ich], off: !drin }] : []),
            ];
          },
          // ---- Hindernis aufstellen
          knopfBild: () => (stellt() ? DINGE[art] : null),
          knopf() {
            if (!stellt()) return false;
            art = 1 - art;
            if (meins) stelle(meins.x, meins.z);
            return true;
          },
          tippt(e) {
            if (!stellt()) return;
            const o = a.pick(e);
            if (o) stelle(o.x, o.z);
          },
          male(dt) {
            if (!meins) return;
            const u = Math.min(1, (meins.t += dt) / 0.22);
            meins.o.position.set(meins.x, a.calm ? 0 : 14 * (1 - u) * (1 - u), meins.z);
            // Ging es verloren (Funkloch, neuer Rechner)? Noch einmal schicken
            if (stellt() && !t.s.hw.includes(ich) && t.mt - meinT > 1.2) melde();
          },
        };
        function melde() {
          meinT = t.mt;
          a.send({ h: [meins.x, meins.z, meins.art], k: t.s.nr });
        }
        function stelle(x, z) {
          const o = L.suche(t.P, x, z, art, [], t.K);
          if (!o) return a.tell("Da geht es nicht", "Felder und Startplätze bleiben frei.");
          if (meins) a.root.remove(meins.o);
          meins = { k: t.s.nr, x: o[0], z: o[1], art, o: t.ding(art), t: 0 };
          meins.o.position.set(meins.x, 14, meins.z);
          a.snd.tick(0.7);
          a.buzz(12);
          melde();
        }
      }),
  });
