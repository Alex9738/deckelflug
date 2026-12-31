/* Online-Verbindung: verschlüsselte Nachrichten über einen öffentlichen MQTT-Vermittler (WebSocket).
   Raum und Schlüssel stehen nur im Link hinter dem #, der Vermittler sieht nur Zeichensalat. */
window.DFNet = (() => {
  const BROKER = window.DF_BROKER || ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://test.mosquitto.org:8081/mqtt"];
  // Neue Räume: zuerst HiveMQ (gemessen rund 45 ms hin und zurück, EMQX rund 370 ms). Die Nummern in BROKER stehen in alten Links und bleiben.
  const ORDER = BROKER.length > 1 ? [1, 0, 2] : [0];
  const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
    rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  let lib = null;
  const load = () =>
    (lib =
      lib ||
      new Promise((ok, no) => {
        if (window.mqtt) return ok();
        const e = document.createElement("script");
        e.src = "mqtt.min.js";
        e.onload = ok;
        e.onerror = () => ((lib = null), no(new Error("mqtt")));
        document.head.append(e);
      }));
  // Link-Teil: Vermittlernummer + Raum (12 Zeichen) + Schlüssel (22 Zeichen)
  const parse = (h) => {
    const m = /^#?spiel-(\d)([\w-]{12})([\w-]{22})$/.exec(h || "");
    return m && BROKER[+m[1]] ? { b: +m[1], room: m[2], key: m[3] } : null;
  };
  function dial(i, id) {
    return new Promise((ok, no) => {
      const c = window.mqtt.connect(BROKER[i], { clientId: "df" + id + b64(rnd(6)), keepalive: 20, reconnectPeriod: 1500, connectTimeout: 6000, clean: true });
      const to = setTimeout(() => (c.end(true), no(new Error("timeout"))), 7000);
      c.once("connect", () => (clearTimeout(to), ok(c)));
      c.on("error", () => {});
    });
  }
  // at = Ergebnis von parse() zum Beitreten, null für einen neuen Raum
  async function open(at, id, on) {
    await load();
    let c = null,
      b = at ? at.b : 0;
    if (at) c = await dial(b, id);
    else for (b of ORDER) if ((c = await dial(b, id).catch(() => null))) break;
    if (!c) throw new Error("kein Vermittler");
    const room = at ? at.room : b64(rnd(9)),
      raw = at ? at.key : b64(rnd(16)),
      key = await crypto.subtle.importKey("raw", un64(raw), "AES-GCM", false, ["encrypt", "decrypt"]),
      topic = "deckelflug/1/" + room,
      sid = b64(rnd(6)),
      seen = {};
    let n = 0,
      out = Promise.resolve(),
      inn = Promise.resolve();
    c.on("message", (t, p) => {
      inn = inn.then(async () => {
        try {
          const u = new Uint8Array(p),
            d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, key, u.slice(12))));
          if (d.s == sid) return; // eigene Nachricht
          // Schnelle Nachrichten (f) dürfen verloren gehen, von ihnen zählt nur die neueste. Sichere kommen beim Vermittler
          // manchmal erst nach einer neueren schnellen an: Sie werden nie als veraltet verworfen, nur doppelte fallen weg.
          const q = (seen[d.s] = seen[d.s] || { f: 0, r: new Set() });
          if (d.f) {
            if (d.n <= q.f) return;
            q.f = d.n;
          } else {
            if (q.r.has(d.n)) return;
            q.r.add(d.n);
            if (q.r.size > 400) q.r.delete(q.r.values().next().value);
          }
          on.msg(d.m, d.i);
        } catch (e) {
          if (e.name != "OperationError") console.error(e);
        }
      });
    });
    // Zwei Themen: der Raum für alle und eins nur für mich. Eingaben gehen nur an den Rechner, sonst wächst der Verkehr quadratisch.
    await new Promise((ok, no) => c.subscribe([topic, topic + "/" + id], { qos: 1 }, (e) => (e ? no(e) : ok())));
    c.on("connect", () => on.state(true));
    c.on("close", () => on.state(false));
    return {
      link: "#spiel-" + b + room + raw,
      send(m, fast, to) {
        const d = { s: sid, i: id, n: ++n, f: fast ? 1 : 0, m };
        out = out.then(async () => {
          const iv = rnd(12),
            x = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(d)))),
            u = new Uint8Array(12 + x.length);
          u.set(iv);
          u.set(x, 12);
          if (!fast || c.connected) c.publish(to ? topic + "/" + to : topic, u, { qos: fast ? 0 : 1 });
        });
        return out;
      },
      close: () => out.then(() => c.end(false)),
    };
  }
  return { open, parse, id: () => b64(rnd(6)) };
})();
