/*! Pump for Fun — simulated live chat feed */
(function (win) {
  "use strict";

  const HANDLES = [
    "alpha_ape_", "moonboy.sol", "whale.gg", "jito_max", "pack_lead", "sol_sage",
    "chart_kid", "degenorb", "liq_lord", "nyx.sol", "fastlane", "orb_mint",
    "gm_machine", "size_in", "cupsy", "relay_bot", "holder_x", "devwatch",
    "jay_fun", "c0kin_dev", "ribbon", "lateentry", "curve_cat"
  ];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function clock() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function colorClass(name) {
    let n = 0;
    String(name || "")
      .split("")
      .forEach((ch) => {
        n += ch.charCodeAt(0);
      });
    return "c" + (n % 3);
  }

  function makeMessage(t) {
    const sym = t.symbol ? "$" + t.symbol : "$TOKEN";
    const ca = t.ca && win.PfDeckMarket ? win.PfDeckMarket.shortCa(t.ca) : "";
    const mc = t.marketCap && win.PfDeckMarket ? win.PfDeckMarket.fmtUsd(t.marketCap) : "";
    const amt = (Math.random() * 8 + 0.05).toFixed(2);
    const u = pick(HANDLES);
    return pick([
      { u, t: "joined GM everyone" },
      { u, t: "joined" + (ca ? " · CA " + ca : "") },
      { u, t: "just bought " + amt + " " + sym },
      { u, t: "aping " + sym },
      { u, t: "this curve is wild " + sym },
      { u, t: mc ? "MC " + mc : "watching " + sym },
      { u, t: "nice entry" },
      { u, t: "don't fade " + sym },
      { u, t: "holder activity on " + sym }
    ]);
  }

  function paintTokenSpan(el, raw, t) {
    const sym = t.symbol ? "$" + t.symbol : "";
    el.textContent = "";
    if (!sym || raw.indexOf(sym) < 0) {
      el.textContent = raw;
      return;
    }
    const parts = raw.split(sym);
    parts.forEach((part, i) => {
      if (part) el.appendChild(document.createTextNode(part));
      if (i < parts.length - 1) {
        const tok = document.createElement("i");
        tok.className = "tok";
        tok.textContent = sym;
        el.appendChild(tok);
      }
    });
  }

  function renderLine(item, t) {
    const el = document.createElement("div");
    el.className = "chat-line";
    el.innerHTML = "<i class='av'></i><div><b></b><span></span></div><em></em>";
    el.querySelector("b").textContent = item.u;
    el.querySelector("b").className = colorClass(item.u);
    paintTokenSpan(el.querySelector("span"), item.t, t);
    el.querySelector("em").textContent = clock();
    const hue = (item.u.charCodeAt(0) * 17) % 360;
    el.querySelector(".av").style.background = "hsl(" + hue + " 42% 38%)";
    return el;
  }

  const live = document.getElementById("pfChatLog");
  if (!live) return;
  const lock = document.querySelector(".chat-lock");
  const delayMin = 160;
  const delayMax = 380;
  let frosted = false;

  function pushLine() {
    const t = (win.PfDeckState && win.PfDeckState.get()) || {};
    const item = makeMessage(t);
    live.appendChild(renderLine(item, t));
    while (live.children.length > 14) live.removeChild(live.firstChild);
    live.scrollTop = live.scrollHeight;
  }

  pushLine();
  pushLine();
  pushLine();

  (function schedule() {
    pushLine();
    setTimeout(schedule, delayMin + Math.random() * (delayMax - delayMin));
  })();

  setTimeout(() => {
    if (frosted) return;
    frosted = true;
    live.classList.remove("is-clear");
    live.classList.add("is-blurred");
    if (lock) {
      lock.classList.remove("is-wait");
      lock.classList.add("is-on");
    }
  }, 2600);
})(window);