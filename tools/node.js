/* game.js ohne Browser laden (Attrappen für Seite, Szene, Personen): node tools/node.js "SIM.series('mit','mit',2,1,200)" */
const fs = require("fs"),
  vm = require("vm"),
  path = require("path"),
  root = path.dirname(__dirname);
const T = require(root + "/three.min.js");
const els = {},
  el = () => ({ hidden: false, style: { setProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, textContent: "", innerHTML: "", value: "", className: "", firstChild: {}, lastChild: { style: { setProperty() {} } }, children: [], querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 500 }), addEventListener() {}, setAttribute() {}, replaceChildren() {}, append() {}, focus() {}, createTHead: el, createTBody: el, insertRow: el });
const obj = () => ({ position: new T.Vector3(), t: 9, w: 0, ax: new T.Vector3(1, 0, 0), fill() {} });
const box = {
  console, Math, performance, THREE: T, innerWidth: 390, innerHeight: 800, devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null, setItem() {} }, navigator: {},
  requestAnimationFrame() {}, addEventListener() {}, setTimeout, clearTimeout, setInterval, clearInterval,
  location: { hostname: "localhost", hash: "", pathname: "/" }, history: { replaceState() {} }, DFNet: { id: () => "test", parse: () => null }, DFZuruf: () => ({ zeig() {}, an() {} }),
  document: { getElementById: (i) => (els[i] = els[i] || el()), querySelectorAll: () => [], createElement: el, addEventListener() {} },
  makeBar: () => ({ FL: -125, leser() {}, setQ() {}, puff() {}, mood() {}, blobs: [], sn: { add() {}, remove() {} }, cam: new T.PerspectiveCamera(), rd: { setPixelRatio() {}, setSize() {}, render() {} }, bottle: obj, cap: obj, og: {}, dots: [], raum: async () => ({}) }),
  makePerson: () => ({ st: {}, schuhSchatten() {}, g: { position: new T.Vector3(), rotation: {}, traverse() {} } }), fetch: async () => ({ ok: true, json: async () => ({}) }),
};
box.Option = function () {}; // Auswahllisten im Menü
box.window = box;
vm.createContext(box);
for (const n of ["feld", "regeln", "bots", "spiele/plaetze"]) {
  let q = fs.readFileSync(`${root}/${n}.js`, "utf8");
  if (process.env.DF_T) q = q.replace(/THEKE_T: [\d.]+/, "THEKE_T: " + +process.env.DF_T); // andere Tiefe der Theke ausprobieren
  vm.runInContext(q, box);
}
vm.runInContext(fs.readFileSync(root + "/spiele.js", "utf8"), box);
let src = fs.readFileSync(root + "/game.js", "utf8");
const i = src.lastIndexOf("}");
src = src.slice(0, i) + "\nwindow.__ev=c=>eval(c);\n}";
src = src.replace("  function bogen() {", "  function bogen() {\n    return; // ohne Seite kein Fenster"); // Regeln und Ablauf bleiben echt
vm.runInContext(src, box);
setTimeout(() => {
  box.__ev(fs.readFileSync(__dirname + "/sim.js", "utf8"));
  const r = box.__ev(process.argv[2]);
  console.log(typeof r == "string" ? r : JSON.stringify(r));
  process.exit(0); // sonst hält der Takt der Seite node offen
}, 30);
