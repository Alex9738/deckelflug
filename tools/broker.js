// Lokaler MQTT-Vermittler nur zum Testen: node tools/broker.js <port>
const M = "/home/claude/fmt/node_modules/";
(async () => {
  const aedes = require(M + "aedes"), { WebSocketServer, createWebSocketStream } = require(M + "ws");
  const a = aedes();
  const s = new WebSocketServer({ port: +process.argv[2], host: "127.0.0.1", handleProtocols: () => "mqtt" });
  s.on("connection", (w, r) => { const d = createWebSocketStream(w); d.on("error", () => {}); a.handle(d, r); });
  s.on("listening", () => console.log("bereit"));
})();
