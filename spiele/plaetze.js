/* Rundensystem: macht aus einer Spielerzahl Farben, Plätze, Tischgröße und Reihenfolge. Rechnet nur, zeichnet nichts.
     DFPlaetze.MAX            so viele Leute passen in eine Lobby (gemessen, siehe README „Große Runde“)
     DFPlaetze.COL[i]         Farbe von Platz i, beliebig viele
     DFPlaetze.tisch(n)       runder Tisch: { n, R, w(i), ort(i, r, q), sicht(i, x, z) }
     DFPlaetze.wahl(pl, max, jeTeam)   wer spielt, wenn nicht alle gleichzeitig dran sind (wer am längsten zugeschaut hat, zuerst)
     DFPlaetze.auffuellen(pl, n)       freie Plätze mit Computergästen besetzen */
window.DFPlaetze = (() => {
  const MAX = window.DF_MAX || 16;
  // Die ersten vier sind die alten Teamfarben, danach möglichst weit auseinander
  const COL = ["#2f6fe0", "#c92f45", "#e9a52b", "#2f9e5b", "#8a4fd0", "#e8702a", "#22a9b8", "#e36aa8", "#8fbf2f", "#8a5a35", "#4b5fa8", "#d9cdb8", "#7a1f3d", "#1f6b62", "#b79ae0", "#6b7280"];
  // Darüber hinaus im goldenen Winkel weiter
  for (let i = COL.length; i < 64; i++) {
    const h = (i * 137.5) % 360,
      l = i % 2 ? 0.42 : 0.62,
      f = (n) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - 0.6 * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
          .toString(16)
          .padStart(2, "0");
      };
    COL.push("#" + f(0) + f(8) + f(4));
  }
  const GAESTE = ["Der Wirt", "Kalle", "Oma Gerda", "Jupp", "Rosi", "Tante Inge", "Uli", "Manni", "Der Postbote", "Hilde", "Schorsch", "Moni", "Pit", "Elke", "Der Neue", "Heinz"];
  /* Runder Tisch: Platz 0 sitzt bei +z, die anderen der Reihe nach rundherum. Jeder braucht rund 66 Einheiten Kante,
     und seine Felder müssen vorn neben die der Nachbarn passen, deshalb wächst der Tisch mit. w = Richtung nach außen, r = Abstand zur Mitte, q = nach rechts aus Sicht des Sitzenden. */
  const tisch = (n) => {
    const R = Math.round(Math.max(98 + 3.5 * n, 10.5 * n + 32, n > 2 ? 48 / (2 * Math.tan(Math.PI / n)) + 70 : 0)),
      w = (i) => (i / n) * Math.PI * 2;
    return {
      n,
      R,
      w,
      ort: (i, r, q = 0) => ({ x: Math.sin(w(i)) * r + Math.cos(w(i)) * q, z: Math.cos(w(i)) * r - Math.sin(w(i)) * q }),
      // Punkt der Szene in die Sicht des Sitzenden: v = nach vorn (zur Mitte), q = nach rechts
      sicht: (i, x, z) => ({ v: -(Math.sin(w(i)) * x + Math.cos(w(i)) * z), q: Math.cos(w(i)) * x - Math.sin(w(i)) * z }),
    };
  };
  // p.z = so oft mitgespielt
  const wahl = (pl, max, jeTeam = 99) => {
    const t = [0, 0],
      dabei = new Set(
        pl
          .map((p, i) => [p, i])
          .sort((a, b) => (a[0].z || 0) - (b[0].z || 0) || a[1] - b[1])
          .filter(([p]) => t[0] + t[1] < max && t[p.k ? 1 : 0] < jeTeam && ++t[p.k ? 1 : 0])
          .map(([p]) => p),
      );
    return pl.filter((p) => dabei.has(p));
  };
  const auffuellen = (pl, n) => [...pl, ...Array.from({ length: Math.max(0, n - pl.length) }, (_, i) => ({ id: "#" + i, name: GAESTE[i % GAESTE.length], bot: true }))];
  return { MAX, COL, tisch, wahl, auffuellen };
})();
