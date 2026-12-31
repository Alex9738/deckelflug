/* Kleiner MQTT-3.1.1-Vermittler nur zum Testen: node tools/broker.js <port> [Verzögerung in ms] [Schwankung in ms]
   Kann genau das, was net.js braucht: verbinden, abonnieren, senden mit QoS 0 und 1. Einmal vorher: cd tools && npm install */
const { WebSocketServer } = require("ws");
const [port, lag, jit] = process.argv.slice(2).map(Number),
  subs = new Map(), // Verbindung -> Themen
  s = new WebSocketServer({ port, host: "127.0.0.1", perMessageDeflate: false, handleProtocols: () => "mqtt" });
const pack = (head, body) => {
  const l = [];
  let n = body.length;
  do l.push((n % 128) | (n > 127 ? 128 : 0)), (n = n >> 7);
  while (n);
  return Buffer.concat([Buffer.from([head, ...l]), body]);
};
s.on("connection", (w) => {
  let buf = Buffer.alloc(0),
    pid = 0,
    due = 0;
  subs.set(w, new Set());
  w.on("close", () => subs.delete(w));
  w.on("error", () => {});
  // Reihenfolge bleibt trotz Schwankung erhalten, wie bei einer echten Leitung
  w.later = (f) => {
    if (!lag) return f();
    due = Math.max(due, Date.now() + lag / 2 + Math.random() * (jit || 0));
    setTimeout(f, due - Date.now());
  };
  const send = (b) => w.readyState == 1 && w.send(b);
  w.deliver = (topic, data, qos) => {
    const t = Buffer.from(topic),
      h = Buffer.from([t.length >> 8, t.length & 255]);
    pid = (pid % 65535) + 1;
    w.later(() => send(pack(0x30 | (qos << 1), Buffer.concat(qos ? [h, t, Buffer.from([pid >> 8, pid & 255]), data] : [h, t, data]))));
  };
  const packet = (head, b) => {
    const type = head >> 4;
    if (type == 1) send(Buffer.from([0x20, 2, 0, 0]));
    else if (type == 12) send(Buffer.from([0xd0, 0]));
    else if (type == 8) {
      const ok = [];
      for (let i = 2; i < b.length; ) {
        const n = b.readUInt16BE(i);
        subs.get(w)?.add(b.toString("utf8", i + 2, i + 2 + n));
        ok.push(b[i + 2 + n]);
        i += n + 3;
      }
      send(Buffer.from([0x90, 2 + ok.length, b[0], b[1], ...ok]));
    } else if (type == 3) {
      const n = b.readUInt16BE(0),
        qos = (head >> 1) & 3,
        topic = b.toString("utf8", 2, 2 + n),
        data = Buffer.from(b.subarray(2 + n + (qos ? 2 : 0)));
      if (qos) send(Buffer.from([0x40, 2, b[2 + n], b[3 + n]]));
      w.later(() => subs.forEach((t, c) => t.has(topic) && c.deliver(topic, data, qos)));
    } else if (type == 14) w.close();
  };
  w.on("message", (m) => {
    buf = Buffer.concat([buf, m]);
    for (;;) {
      let n = 0,
        i = 1,
        k = 1;
      for (; i < buf.length && i < 5; i++, k *= 128) {
        n += (buf[i] & 127) * k;
        if (buf[i] < 128) break;
      }
      if (i >= buf.length || buf[i] > 127 || buf.length < i + 1 + n) return;
      const p = buf.subarray(i + 1, i + 1 + n);
      packet(buf[0], p);
      buf = buf.subarray(i + 1 + n);
    }
  });
});
s.on("listening", () => console.log("bereit"));
