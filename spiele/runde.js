/* Große Runde: jeder gegen jeden am runden Tisch, alle schnippen gleichzeitig. Hier stehen nur die Regeln, Tisch und Flug kommen aus rundtisch.js. */
DFGames.add({
  id: "runde",
  name: "Große Runde",
  min: 1,
  max: DFPlaetze.MAX,
  tisch: true,
  fein: 1,
  sprung: 90,
  kurz: "Kronkorken für viele: Der Tisch wächst mit, alle zielen gleichzeitig, dann fliegen alle Korken auf einmal. Jeder gegen jeden.",
  regeln: [
    "Jeder hat einen eigenen Platz mit zwei Flaschen, einem gelben Feld mit 1, 2 und 3 und dem roten Feld „Theke“ zwischen den Flaschen.",
    "Irgendwo auf dem Bildschirm zurückziehen und loslassen: Der Korken fliegt in die Gegenrichtung, weiter ziehen heißt weiter fliegen.",
    "Mit dem Knopf rechts wählst du die Wurfart: „Bogen“ fliegt über andere Korken hinweg, „Flach“ rauscht über den Tisch und räumt ab. Die Punkte zeigen den Anfang der Flugbahn.",
    "Alle zielen gleichzeitig, und keiner sieht, wohin die anderen zielen. Haben alle losgelassen oder ist die Zeit um, fliegen alle Korken auf einmal.",
    "Bis dahin darfst du neu zielen, so oft du willst. Es zählt der letzte Zug.",
    "Jede Runde hat zwei Würfe. Die Korken vom ersten bleiben liegen: Mit dem zweiten kannst du fremde Korken aus deinen Feldern kicken oder deinen eigenen weiter nach vorn schieben.",
    "Danach zählt jeder Korken in fremden Feldern 1, 2 oder 3 Schlücke, die Theke 4. Berühren reicht, das bessere Feld gilt. So viele Punkte bekommt der Schütze, und so viele Schlücke trinkt, wem das Feld gehört. Eigene Felder und der Boden zählen nichts.",
    "Wer allein vorne liegt, trägt die Krone. Seine Felder zählen doppelt. Nach fünf Runden gewinnt, wer die meisten Schlücke verteilt hat.",
    "Freie Plätze und alle, die gerade weg sind, spielt der Computer. Computer haben ein 🤖 am Namen und sehen nur, was alle sehen.",
  ],
  icon: '<circle cx="24" cy="24" r="14" fill="#1d1b1c" stroke="#8a5a35" stroke-width="4"/><path d="m24 23-4-4.500 4-6.500 4 6.500zM24 25l-4 4.500 4 6.500 4-6.500zM23 24l-4.500-4-6.500 4 6.500 4zM25 24l4.500-4 6.500 4-6.500 4z" fill="#f4b51e"/><circle cx="24" cy="5" r="4" fill="#2f6fe0"/><circle cx="37.4" cy="10.6" r="4" fill="#c92f45"/><circle cx="43" cy="24" r="4" fill="#e9a52b"/><circle cx="37.4" cy="37.4" r="4" fill="#2f9e5b"/><circle cx="24" cy="43" r="4" fill="#8a4fd0"/><circle cx="10.6" cy="37.4" r="4" fill="#e8702a"/><circle cx="5" cy="24" r="4" fill="#22a9b8"/><circle cx="10.6" cy="10.6" r="4" fill="#e36aa8"/>',
  create: (api) =>
    DFRundtisch.baue(api, (t) => {
      const { a, pl, ich } = t,
        RUNDEN = 5,
        ZEIT = [16, 11]; // Zeit zum Zielen: allererster Wurf, danach
      function fertig() {
        const s = t.s,
          m = Math.max(...s.pk),
          v = pl.filter((_, i) => s.pk[i] == m),
          q = s.ab.indexOf(Math.max(...s.ab));
        a.finish({
          title: v.length > 1 ? "Unentschieden!" : v[0].name + " gewinnt!",
          text: v.length > 1 ? v.map((p) => p.name).join(" und ") + " haben gleich viel verteilt." : `Am meisten getrunken hat ${pl[q].name}: ${s.ab[q]} ${s.ab[q] == 1 ? "Schluck" : "Schlücke"}.`,
          rows: pl.map((p, i) => ({ name: p.name, val: s.pk[i], col: a.COL[i], bot: !!p.bot, x: s.ab[i] })).sort((p, q) => q.val - p.val || p.x - q.x).map(({ x, ...r }) => r), // prettier-ignore
        });
      }
      return {
        neu: { kr: -1 }, // wer trägt die Krone
        zeit: (v) => ZEIT[t.s.r == 1 && !v ? 0 : 1],
        mal: (j) => (t.s.kr == j ? 2 : 1), // die Felder unter der Krone zählen doppelt
        nachFlug() {
          const s = t.s;
          if (!s.v) return t.wurf(1);
          t.zaehlen(this.mal);
          const m = Math.max(...s.pk),
            v = s.pk.map((p, i) => i).filter((i) => s.pk[i] == m);
          s.kr = v.length == 1 ? v[0] : v.includes(s.kr) ? s.kr : -1;
          a.sync();
        },
        weiter(wait) {
          if (wait < 4) return;
          if (t.s.r >= RUNDEN) return fertig();
          t.s.r++;
          t.wurf(0);
        },
        wurfname: () => (t.s.v ? "Zweiter Wurf" : "Erster Wurf"),
        wechsel(o) {
          const s = t.s;
          if (s.ph == "ziel" && !s.v && o.r != s.r) a.tell(s.r == RUNDEN ? "Letzte Runde!" : "Runde " + s.r, s.r == 1 ? "Zieh irgendwo zurück und lass los." : s.kr == ich && ich >= 0 ? "Du hast die Krone. Alle zielen auf dich!" : s.kr >= 0 ? pl[s.kr].name + " hat die Krone, dort zählt alles doppelt." : "");
        },
        gezaehlt(p, q) {
          if (ich < 0) return;
          const sch = (x) => x + (x == 1 ? " Schluck" : " Schlücke");
          a.tell(p ? `Du verteilst ${sch(p)}` : q ? `Du trinkst ${sch(q)}` : "Nichts passiert", p && q ? `und trinkst selbst ${q}.` : p ? a.any(["Sauber!", "Treffer!", "Prost, ihr anderen!"]) : q ? a.any(["Zum Wohl!", "Die hatten es auf dich abgesehen.", "Rache im nächsten Wurf!"]) : "Kein Korken von dir liegt in fremden Feldern.");
        },
        // Runde, ich, wer vorne liegt. Alle anderen Punkte stehen über den Köpfen.
        hud() {
          const s = t.s,
            m = Math.max(...s.pk),
            vo = s.pk.indexOf(m);
          return [
            { name: "Runde", val: s.r + "/" + RUNDEN, col: "#ffb52e" },
            ...(ich >= 0 ? [{ name: "Du", val: s.pk[ich], col: a.COL[ich], on: s.kr == ich }] : []),
            ...(m && vo != ich ? [{ name: pl[vo].name, val: m, col: a.COL[vo], on: s.kr == vo }] : []),
          ];
        },
      };
    }),
});
