/* QR-Code für den Einladungslink. Nur Byte-Modus, Fehlerstufe L, bis 134 Zeichen. DFQR(text) liefert Zeilen aus true/false oder null. */
window.DFQR = (text) => {
  const data = [...new TextEncoder().encode(text)],
    // je Version: Datenbytes, Prüfbytes je Block, Blöcke
    V = [0, [19, 7, 1], [34, 10, 1], [55, 15, 1], [80, 20, 1], [108, 26, 1], [136, 18, 2]],
    v = V.findIndex((q) => q && data.length + 2 <= q[0]);
  if (v < 1) return null;
  const [cap, ec, nb] = V[v],
    n = 17 + 4 * v;
  // Bits: Modus 0100, Länge, Daten, Ende, Füllbytes
  let bits = "0100" + data.length.toString(2).padStart(8, "0") + data.map((b) => b.toString(2).padStart(8, "0")).join("") + "0000";
  const by = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; by.length < cap; i++) by.push(i % 2 ? 17 : 236);
  // Reed-Solomon über GF(256)
  const ex = [],
    lg = [];
  for (let i = 0, x = 1; i < 255; i++) {
    ex[i] = x;
    lg[x] = i;
    x = x & 128 ? (x << 1) ^ 285 : x << 1;
  }
  const mul = (a, b) => (a && b ? ex[(lg[a] + lg[b]) % 255] : 0);
  let gen = [1];
  for (let i = 0; i < ec; i++) {
    const g = [...gen, 0];
    gen.forEach((c, j) => (g[j + 1] ^= mul(c, ex[i])));
    gen = g;
  }
  const blk = [...Array(nb)].map((_, i) => by.slice((i * cap) / nb, ((i + 1) * cap) / nb)),
    chk = blk.map((b) => {
      const r = [...b, ...Array(ec).fill(0)];
      b.forEach((_, i) => {
        const f = r[i];
        gen.forEach((c, j) => (r[i + j] ^= mul(c, f)));
      });
      return r.slice(b.length);
    }),
    mix = (l) => l[0].flatMap((_, i) => l.map((b) => b[i]));
  bits = [...mix(blk), ...mix(chk)].map((b) => b.toString(2).padStart(8, "0")).join("");
  // Feste Muster
  const m = [...Array(n)].map(() => Array(n).fill(null)),
    set = (x, y, d) => x >= 0 && y >= 0 && x < n && y < n && (m[y][x] = d);
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) set(cx + x, cy + y, [0, 1, 3].includes(Math.max(Math.abs(x), Math.abs(y))));
  for (let i = 8; i < n - 8; i++) set(i, 6, i % 2 == 0), set(6, i, i % 2 == 0);
  if (v > 1) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) != 1);
  const fmt = (k) => {
    let r = (8 | k) << 10; // Stufe L = 01
    for (let i = 14; i > 9; i--) if ((r >> i) & 1) r ^= 1335 << (i - 10);
    const f = (((8 | k) << 10) | r) ^ 21522,
      b = (i) => !!((f >> i) & 1);
    for (let i = 0; i < 6; i++) set(8, i, b(i));
    set(8, 7, b(6));
    set(8, 8, b(7));
    set(7, 8, b(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i));
    set(8, n - 8, true);
  };
  fmt(0);
  const free = m.map((r) => r.map((d) => d === null)),
    MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + ((x / 3) | 0)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  let i = 0;
  for (let x = n - 1, up = true; x > 0; x -= 2, up = !up) {
    if (x == 6) x--;
    for (let j = 0; j < n; j++) for (const q of [x, x - 1]) {
      const y = up ? n - 1 - j : j;
      if (free[y][q]) m[y][q] = bits[i++] == "1";
    }
  }
  // Maske mit den wenigsten störenden Mustern nehmen
  let best = null;
  const roh = m.map((r) => [...r]);
  for (let k = 0; k < 8; k++) {
    roh.forEach((r, y) => r.forEach((d, x) => free[y][x] && (m[y][x] = d != (MASK[k](x, y) == 0))));
    fmt(k);
    let s = 0,
      an = 0;
    const lin = [...m, ...m.map((_, x) => m.map((r) => r[x]))].map((r) => r.map((d) => (d ? 1 : 0)).join(""));
    for (const l of lin) {
      for (const q of l.match(/0{5,}|1{5,}/g) || []) s += q.length - 2;
      for (const p of ["10111010000", "00001011101"]) for (let a = l.indexOf(p); a >= 0; a = l.indexOf(p, a + 1)) s += 40;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      an += m[y][x] ? 1 : 0;
      if (x && y && m[y][x] == m[y - 1][x] && m[y][x] == m[y][x - 1] && m[y][x] == m[y - 1][x - 1]) s += 3;
    }
    s += Math.floor(Math.abs((an / n / n) * 100 - 50) / 5) * 10;
    if (!best || s < best.s) best = { s, m: m.map((r) => [...r]) };
  }
  return best.m;
};
