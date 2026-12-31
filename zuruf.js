/* Zurufe: kurze Sprüche an alle, während online gespielt wird. Reine Anzeige, ändert nichts am Spiel.
   DFZuruf({ senden(i), ich() }) legt Knopf, Auswahl und Blasen an und liefert
     zeig(id, name, farbe, i)  Spruch i von Spieler id anzeigen (Unsinn und zu schnelle Folgen werden ignoriert)
     an(menue)                 Knopf unter diesem Menüknopf zeigen, null blendet ihn aus */
window.DFZuruf = ({ senden, ich }) => {
  const RUF = ["Prost!", "Stark!", "Haha!", "Mist!", "Pures Glück!", "Gib Gas!"],
    PAUSE = 1200,
    zuletzt = {};
  const el = (t, id, wohin) => {
    const e = document.createElement(t);
    e.id = id;
    wohin.append(e);
    return e;
  };
  const stil = document.createElement("style");
  stil.textContent = `
    #ruf{position:fixed;z-index:5;width:44px;height:44px;padding:0;border-radius:14px;background:#1b120ed9;color:#fbf3e4;pointer-events:auto;display:grid;place-items:center}
    #rufe{position:fixed;z-index:6;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px;border-radius:18px;background:#1b120ef2;pointer-events:auto}
    #rufe button{min-height:44px;padding:0 14px;background:#ffffff1a}
    #blasen{position:fixed;z-index:5;left:calc(10px + var(--sl));top:calc(112px + var(--st));display:grid;gap:6px;justify-items:start;pointer-events:none}
    #blasen span{max-width:min(230px,60vw);padding:7px 13px 8px;border-radius:4px 14px 14px;border-left:5px solid var(--t);background:#fbf3e4;color:#1b120e;font-weight:800;animation:ruf .2s ease-out}
    #ruf[hidden],#rufe[hidden]{display:none}
    @keyframes ruf{from{opacity:0;transform:translateY(-6px)}}
    @media(prefers-reduced-motion:reduce){#blasen span{animation:none}}`;
  document.head.append(stil);
  const knopf = document.createElement("button"),
    wahl = el("div", "rufe", document.body),
    blasen = el("div", "blasen", document.body);
  knopf.id = "ruf";
  knopf.hidden = wahl.hidden = true;
  knopf.setAttribute("aria-label", "Zuruf an alle");
  knopf.setAttribute("aria-expanded", false);
  knopf.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v12h-9l-5 4v-4H4z"/><path d="M8.5 10h.01M12 10h.01M15.5 10h.01" stroke-width="2.8"/></svg>';
  document.body.append(knopf);
  wahl.setAttribute("role", "group");
  wahl.setAttribute("aria-label", "Zurufe");
  blasen.setAttribute("aria-live", "polite");
  const auf = (ja) => {
    wahl.hidden = !ja;
    knopf.setAttribute("aria-expanded", ja);
  };
  knopf.onclick = () => auf(wahl.hidden);
  addEventListener("pointerdown", (e) => !wahl.hidden && !wahl.contains(e.target) && !knopf.contains(e.target) && auf(false), true);
  const frei = (id) => !(Date.now() - zuletzt[id] < PAUSE);
  RUF.forEach((r, i) => {
    const b = document.createElement("button");
    b.textContent = r;
    b.onclick = () => {
      auf(false);
      if (frei(ich())) senden(i);
    };
    wahl.append(b);
  });
  return {
    zeig(id, name, farbe, i) {
      if (!Number.isInteger(i) || !RUF[i] || !frei(id)) return false;
      zuletzt[id] = Date.now();
      [...blasen.children].filter((b) => b.dataset.id == id).forEach((b) => b.remove());
      const b = document.createElement("span");
      b.dataset.id = id;
      b.style.setProperty("--t", farbe);
      b.textContent = name + ": " + RUF[i];
      blasen.append(b);
      while (blasen.children.length > 4) blasen.firstChild.remove();
      setTimeout(() => b.remove(), 2800);
      return true;
    },
    an(menue) {
      const r = menue && menue.getBoundingClientRect(),
        da = !!(r && r.width);
      if (knopf.hidden == da) knopf.hidden = !da;
      if (!da) return auf(false);
      knopf.style.top = wahl.style.top = blasen.style.top = r.bottom + 8 + "px";
      knopf.style.right = innerWidth - r.right + "px";
      wahl.style.right = innerWidth - r.left + 8 + "px";
    },
  };
};
