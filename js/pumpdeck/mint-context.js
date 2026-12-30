/*! Pump for Fun — contract address routing & app state */
(function (win) {
  "use strict";

  const CA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  const DEFAULT_CA = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
  const stateListeners = [];

  const state = {
    ca: "",
    name: "TOKEN",
    symbol: "TOKEN",
    image: "",
    banner: "",
    price: 0,
    priceNative: 0,
    marketCap: 0,
    fdv: 0,
    liquidity: 0,
    volume24h: 0,
    volume5m: 0,
    priceChange24h: 0,
    priceChange5m: 0,
    priceChange1h: 0,
    txns24: 0,
    buys5m: 0,
    sells5m: 0,
    pairAddress: "",
    created: "",
    watchers: 0,
    online: 0
  };

  function isCa(v) {
    return CA_RE.test(String(v || "").trim());
  }

  function sanitize(v) {
    let s = String(v || "").trim().replace(/[^1-9A-HJ-NP-Za-km-z]/g, "");
    if (s.length > 44) s = s.slice(0, 44);
    return isCa(s) ? s : "";
  }

  function pathCa(pathname) {
    let raw = String(pathname || "");
    try {
      raw = decodeURIComponent(raw);
    } catch (e) {}
    const m = raw.match(/^\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/);
    return m ? sanitize(m[1]) : "";
  }

  function parseCa() {
    try {
      const u = new URL(win.location.href);
      const q = sanitize(u.searchParams.get("ca") || u.searchParams.get("token") || u.searchParams.get("mint") || "");
      if (q) return q;
    } catch (e) {}
    const fromPath = pathCa(win.location.pathname);
    return fromPath || DEFAULT_CA;
  }

  function isFileProtocol() {
    try {
      return win.location.protocol === "file:";
    } catch (e) {
      return false;
    }
  }

  function pageUrl(ca) {
    ca = sanitize(ca) || state.ca;
    const origin = win.location.origin;
    if (isFileProtocol()) return origin + "/?ca=" + encodeURIComponent(ca);
    return origin + "/" + encodeURIComponent(ca);
  }

  function stampDom(ca, abs) {
    win.__PFDECK_MINT__ = ca;
    win.__PFDECK_PAGE__ = abs;
    try {
      document.documentElement.setAttribute("data-ca", ca);
      document.documentElement.setAttribute("data-page-url", abs);
    } catch (e) {}
  }

  function syncCa(ca) {
    ca = sanitize(ca) || state.ca;
    if (!ca) return;
    state.ca = ca;
    const abs = pageUrl(ca);
    const next = isFileProtocol() ? "/?ca=" + encodeURIComponent(ca) : "/" + encodeURIComponent(ca);
    try {
      const cur = win.location.pathname + win.location.search;
      if (cur !== next && win.history && win.history.replaceState) {
        win.history.replaceState(null, "", next);
      }
    } catch (e) {}
    stampDom(ca, abs);
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.setAttribute("href", abs);
    document.querySelectorAll('meta[property="og:url"]').forEach((el) => el.setAttribute("content", abs));
    const ogImg = win.location.origin + "/api/og?ca=" + encodeURIComponent(ca) + "&v=20261126g";
    document
      .querySelectorAll(
        'meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="twitter:image"], meta[name="twitter:image:src"]'
      )
      .forEach((el) => el.setAttribute("content", ogImg));
  }

  function setState(partial) {
    Object.keys(partial || {}).forEach((k) => {
      state[k] = partial[k];
    });
    stateListeners.forEach((fn) => {
      try {
        fn(state);
      } catch (e) {}
    });
    return state;
  }

  win.PfDeckState = {
    get: () => state,
    set: setState,
    on: (fn) => stateListeners.push(fn)
  };

  win.PfDeckRoute = {
    parseCa,
    syncCa,
    pathCa,
    isCa,
    sanitize,
    pageUrl,
    DEFAULT_CA
  };

  const bootCa = parseCa();
  setState({ ca: bootCa });
  syncCa(bootCa);
})(window);