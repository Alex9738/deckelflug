/* Spielregeln von Deckelflug als reine Logik: kein Bild, kein Ton, kein eigener Zufall.
   Läuft im Browser als DFRegeln und in Node über require. Der Stand G ist reines JSON. Keine Funktion verändert, was man ihr
   gibt: Wer etwas ändert, bekommt den neuen Stand zurück.

   ABLAUF EINER RUNDE
     let G = DFRegeln.neu({ zufall: Math.random });
     while ((n = DFRegeln.naechster(G, korken))) {           // wer darf, und welche Korken?
       G = DFRegeln.schnippe(G, nr, korken);                 // VOR dem Flug melden, nr aus n.korken
       … Flug rechnen, korken aktualisieren …
     }
     let w = DFRegeln.werte(G, korken, DFFeld.wert);
     ({ G, wertung: w } = DFRegeln.joker(G, w, team));       // nur wenn ein Team seinen Joker spielt
     const e = DFRegeln.trinke(G, w, [verteilung0, verteilung1]);
     G = e.G;                                                // schon die nächste Runde, oder G.sieger steht fest
     korken = DFRegeln.aufstellung(G, DFFeld.start);

   EINGABEN
     team, seite  0 = Blau (+z), 1 = Rot (-z). Team k sitzt auf Seite k.
     korken       [{k, i, x, z, st, auf}]: k Besitzer, i Ecke zu Beginn, auf = Nummer (Platz in dieser Liste) des Korkens
                  darunter oder null. st "fall" heißt vom Tisch. Ein eigener Radius r je Korken geht auch.
     wert(x, z, r, seite)  wie DFFeld.wert: 0 bis 3, 4 = Theke
     ecke(x, z, r)         wie DFFeld.ecke. Weglassen: dann wird das globale DFFeld genommen.

   STAND G
     schluck    Schlücke in einer vollen Flasche
     spieler    [n0, n1] Spieler je Team
     start      Team, das die erste Runde beginnt
     runde      0, 1, 2 …
     zusatz     true, solange eine Zusatzrunde läuft
     flaschen   [[a, b], [c, d]] Schlücke je Flasche
     joker      [true, true]: noch da?
     getrunken  [a, b] Schlücke bisher, an der Theke ausgetrunkene eingeschlossen
     schuss     Schüsse in dieser Runde
     zug        {platz, schon, rest}: innerer Merker der Reihenfolge
     schraeg    1: Ecke i zählt auf beiden Seiten nach x, schräg gegenüber von i liegt 1-i. 0: beide zählen aus Sicht des
                Spielers, dann liegt i schräg gegenüber von i.
     sieger     null, 0 oder 1

   RÜCKGABEN
     ziehe(zufall)          {karten: [bool, bool], start}; true = Karte mit dem Startzeichen
     neu({num, start, zufall, spieler, schluck, schraeg})  G. num = Flaschen je Team (2). Ohne start wird mit zufall gezogen.
     reihenfolge(G)         [{team, spieler, ecke} × 4]
     naechster(G, korken, ecke)     {team, spieler, ecke, korken: [Nummern], rest} oder null = alle waren dran.
                            rest = Schüsse, die dieser Zug noch hat, diesen eingeschlossen
     schnippe(G, nr, korken, ecke)  G. Fehler, wenn der Korken nicht dran ist
     werte(G, korken, wert) Wertung {
         zusatz,
         korken: [{seite, wert} oder null je Korken],
         felder: [a, b]     Summe der Felder 1 bis 3, die Team k erreicht hat
         theke: [a, b]      Korken in der Theke AUF SEITE k. Mehr als 0: Team k muss austauschen
         schluck: [a, b]    trinkt Team k in dieser Runde; in der Zusatzrunde seine Punkte
         gestrichen: [a, b] so viele Schlücke hat der Joker von Team k gestrichen
         zuerst             Team, das zuerst trinkt }
     darfJoker(G, wertung, team)    bool
     joker(G, wertung, team)        {G, wertung, ok}. ok = false: nichts geändert, Joker nicht verbraucht
     trinke(G, wertung, [v0, v1])   {G, sieger, zusatz, ablauf}. v = [Schlücke Flasche 0, Flasche 1] oder null = Computer verteilt.
         ablauf der Reihe nach: {art: "theke", team, getrunken: [a, b], flaschen: [a, b]} und
         {art: "schluck", team, getrunken: [a, b], flaschen: [a, b]}; flaschen = Stand danach.
         zusatz = true: beide leer bei gleicher Zahl, oder Gleichstand in der Zusatzrunde. Es folgt eine Zusatzrunde.
     verteile(G, wertung, team, v)  [a, b] gültig gemacht: nichts geht verloren, zu viel für eine Flasche geht in die andere
     kiJoker(G, wertung, team)      bool
     kiVerteile(G, wertung, team)   [a, b]
     rest(G, team)          Schlücke in beiden Flaschen
     aufstellung(G, start)  korken für den Rundenbeginn

   SELBST FESTGELEGT
     Abprallen von Flaschen: erlaubt, der Korken spielt normal weiter. Es zählt nur, wo er liegt, also braucht es keine Ausnahme.
     Gleichstand beim Trinken: Das Team, das die Runde begonnen hat, trinkt zuerst. Den Ausgang ändert das nie, denn leeren
       beide bei gleicher Zahl, folgt die Zusatzrunde.
     Theke: Der Korken dort bringt keine Schlücke, nur den Austausch. In der Zusatzrunde zählt er 4.
     Joker in der Zusatzrunde: erlaubt, wenn noch da. Er streicht Felder, nie die 4 der Theke.
     Kein Joker ins Leere: Hat der Gegner keine Schlücke, bleibt die Karte.
     Berührt ein Korken an der Mitte beide Seiten gleich gut, zählt die Seite, auf der seine Mitte liegt; genau auf der Linie keine.
     Jeder Korken höchstens einmal je Zug. Bleibt er in der Ecke liegen, ist der Schuss trotzdem weg. */
(() => {
  const SCHLUCK = 7,
    THEKE = 4,
    SCHWELLE = 4, // so viele Schlücke muss der Computer streichen können, damit sich der Joker ohne Not lohnt
    R = 3.5;
  const kopie = (o) => JSON.parse(JSON.stringify(o)),
    summe = (a) => a.reduce((x, y) => x + y, 0),
    feld = () => (typeof DFFeld == "undefined" ? null : DFFeld),
    radius = (c) => c.r ?? feld()?.MASS?.R ?? R,
    rest = (G, k) => summe(G.flaschen[k]);

  function ziehe(zufall) {
    const start = zufall() < 0.5 ? 0 : 1;
    return { karten: [start == 0, start == 1], start };
  }
  function neu({ num = 2, start, zufall, spieler = [1, 1], schluck = SCHLUCK, schraeg = 1 } = {}) {
    if (start == null) {
      if (!zufall) throw new Error("neu braucht start oder zufall");
      start = ziehe(zufall).start;
    }
    return {
      schluck,
      spieler: [...spieler],
      start,
      runde: 0,
      zusatz: false,
      flaschen: [0, 1].map(() => Array(num).fill(schluck)),
      joker: [true, true],
      getrunken: [0, 0],
      schuss: 0,
      zug: { platz: 0, schon: [], rest: null },
      schraeg,
      sieger: null,
    };
  }

  const beginner = (G) => (G.start + G.runde) % 2;
  function reihenfolge(G) {
    const a = beginner(G),
      e = (G.runde >> 1) % 2, // dasselbe Team beginnt jede zweite Runde, dann mit dem anderen Spieler
      d = G.schraeg ? 1 - e : e,
      // zu dritt in einem Team rücken die Spieler weiter, damit jeder drankommt
      wer = (team, ecke) => ({ team, spieler: (2 * G.runde + ecke) % G.spieler[team], ecke });
    return [wer(a, e), wer(1 - a, d), wer(a, 1 - e), wer(1 - a, 1 - d)];
  }
  function naechster(G, korken, ecke = feld()?.ecke) {
    if (!ecke) throw new Error("naechster braucht ecke oder DFFeld");
    if (G.sieger != null) return null;
    const alle = reihenfolge(G);
    for (let p = G.zug.platz; p < 4; p++) {
      const z = alle[p],
        dran = p == G.zug.platz ? G.zug : { schon: [], rest: null },
        da = [];
      korken.forEach((c, nr) => {
        const e = c.st == "fall" || dran.schon.includes(nr) ? null : ecke(c.x, c.z, radius(c));
        if (e && e.seite == z.team && e.i == z.ecke) da.push(nr);
      });
      const n = Math.min(da.length, dran.rest ?? da.length);
      if (n) return { ...z, korken: da, rest: n };
    }
    return null;
  }
  function schnippe(G, nr, korken, ecke) {
    const n = naechster(G, korken, ecke);
    if (!n || !n.korken.includes(nr)) throw new Error("Korken " + nr + " ist nicht dran");
    const H = kopie(G),
      p = reihenfolge(G).findIndex((z) => z.team == n.team && z.ecke == n.ecke);
    H.zug = { platz: p, schon: [...(p == G.zug.platz ? G.zug.schon : []), nr], rest: n.rest - 1 };
    H.schuss++;
    return H;
  }

  // Schlücke und Trinkfolge aus Feldern, Theke und gespielten Jokern
  function rechne(G, w) {
    w.schluck = [0, 1].map((k) => w.felder[k] - w.gestrichen[1 - k] + (w.zusatz ? THEKE * w.theke[1 - k] : 0));
    w.zuerst = w.schluck[0] == w.schluck[1] ? beginner(G) : w.schluck[0] > w.schluck[1] ? 0 : 1;
    return w;
  }
  function werte(G, korken, wert) {
    const w = { zusatz: G.zusatz, korken: [], felder: [0, 0], theke: [0, 0], schluck: [0, 0], gestrichen: [0, 0], zuerst: 0 };
    korken.forEach((c, nr) => {
      w.korken[nr] = null;
      if (c.st == "fall" || c.auf != null) return;
      const v = [0, 1].map((s) => wert(c.x, c.z, radius(c), s)),
        s = v[0] != v[1] ? (v[0] > v[1] ? 0 : 1) : c.z > 0 ? 0 : c.z < 0 ? 1 : -1;
      if (s < 0 || !v[s]) return;
      w.korken[nr] = { seite: s, wert: v[s] };
      if (v[s] == THEKE) w.theke[s]++;
      else w.felder[1 - s] += v[s];
    });
    return rechne(G, w);
  }

  const streichbar = (w, team) => w.felder[1 - team] - w.gestrichen[team],
    darfJoker = (G, w, team) => G.sieger == null && G.joker[team] && streichbar(w, team) > 0;
  function joker(G, wertung, team) {
    if (!darfJoker(G, wertung, team)) return { G, wertung, ok: false };
    const H = kopie(G),
      w = kopie(wertung);
    H.joker[team] = false;
    w.gestrichen[team] = w.felder[1 - team];
    return { G: H, wertung: rechne(H, w), ok: true };
  }

  // Flaschen, aus denen Team k trinkt: nach der Theke sind sie voll
  const vor = (G, w, k) => (w.theke[k] && !w.zusatz ? G.flaschen[k].map(() => G.schluck) : [...G.flaschen[k]]);
  // 0 oder 1 = gewonnen, "zusatz" = Zusatzrunde, null = es geht normal weiter
  function ausgang(G, w) {
    const [a, b] = w.schluck,
      mehr = a == b ? "zusatz" : a > b ? 0 : 1;
    if (w.zusatz) return mehr;
    const leer = [0, 1].map((k) => w.schluck[k] >= summe(vor(G, w, k)));
    return leer[0] && leer[1] ? mehr : leer[0] ? 0 : leer[1] ? 1 : null;
  }

  function kiVerteile(G, w, team) {
    const f = vor(G, w, team),
      v = f.map(() => 0);
    let n = w.zusatz ? 0 : Math.min(w.schluck[team], summe(f));
    // Angefangene Flasche zuerst leeren. Verloren geht nie ein Schluck, deshalb ist keine Aufteilung stärker als eine andere.
    f.map((x, i) => i)
      .sort((i, j) => f[i] - f[j] || i - j)
      .forEach((i) => {
        v[i] = Math.min(n, f[i]);
        n -= v[i];
      });
    return v;
  }
  function verteile(G, w, team, wunsch) {
    if (!Array.isArray(wunsch)) return kiVerteile(G, w, team);
    const f = vor(G, w, team);
    let n = w.zusatz ? 0 : Math.min(w.schluck[team], summe(f));
    const v = f.map((x, i) => {
      const a = Math.min(n, x, Math.max(0, Math.floor(+wunsch[i]) || 0));
      n -= a;
      return a;
    });
    f.forEach((x, i) => {
      const a = Math.min(n, x - v[i]);
      v[i] += a;
      n -= a;
    });
    return v;
  }
  function trinke(G, w, verteilung) {
    if (G.sieger != null) throw new Error("Das Spiel ist vorbei");
    const H = kopie(G),
      ablauf = [],
      aus = ausgang(G, w),
      sieger = aus === 0 || aus === 1 ? aus : null,
      v = [0, 1].map((k) => verteile(G, w, k, (verteilung || [])[k])),
      schluck = (art, team, getrunken, flaschen) => {
        H.getrunken[team] += summe(getrunken);
        H.flaschen[team] = flaschen;
        ablauf.push({ art, team, getrunken, flaschen: [...flaschen] });
      };
    if (!w.zusatz) {
      const folge = [w.zuerst, 1 - w.zuerst];
      for (const k of folge) if (w.theke[k]) schluck("theke", k, H.flaschen[k], vor(G, w, k));
      for (const k of folge) {
        if (summe(v[k]))
          schluck(
            "schluck",
            k,
            v[k],
            H.flaschen[k].map((x, i) => x - v[k][i]),
          );
        if (k === sieger) break; // gewonnen ist gewonnen, der andere trinkt nicht mehr
      }
    }
    H.sieger = sieger;
    H.zusatz = aus == "zusatz";
    if (sieger == null) {
      H.runde++;
      H.schuss = 0;
      H.zug = { platz: 0, schon: [], rest: null };
    }
    return { G: H, sieger, zusatz: H.zusatz, ablauf };
  }

  /* Joker des Computers: Er rechnet alle vier Fälle durch (ich streiche oder nicht, der Gegner streicht oder nicht) und
     spielt die Karte, wenn sie eine Niederlage verhindert oder den Sieg bringt. Sonst nur gegen eine große Runde. */
  function kiJoker(G, w, team, schwelle = SCHWELLE) {
    if (!darfJoker(G, w, team)) return false;
    const er = 1 - team,
      note = (g, x) => {
        const a = ausgang(g, x);
        return a === team ? 1 : a === er ? -1 : 0;
      },
      faelle = (g, x) => {
        const n = [note(g, x)];
        if (darfJoker(g, x, er)) {
          const j = joker(g, x, er);
          n.push(note(j.G, j.wertung));
        }
        return n;
      },
      ich = joker(G, w, team),
      ohne = faelle(G, w),
      mit = faelle(ich.G, ich.wertung),
      a = Math.min(...mit) - Math.min(...ohne) || summe(mit) - summe(ohne);
    if (a) return a > 0;
    if (w.zusatz || note(G, w)) return false;
    return Math.min(streichbar(w, team), summe(vor(G, w, er))) >= schwelle;
  }

  const aufstellung = (G, start) => [0, 1].flatMap((k) => [0, 1].map((i) => ({ k, i, ...start(k, i), st: "go", auf: null })));

  const DFRegeln = { SCHLUCK, THEKE, ziehe, neu, reihenfolge, naechster, schnippe, werte, darfJoker, joker, trinke, verteile, kiJoker, kiVerteile, rest, aufstellung };
  if (typeof window != "undefined") window.DFRegeln = DFRegeln;
  if (typeof module != "undefined" && module.exports) module.exports = DFRegeln;
})();
