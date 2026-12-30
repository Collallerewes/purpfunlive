/**
 * Stamp the full token URL (https://host/CA) for visit loggers.
 * Wraps openModal and rewrites hostname-only fetch / XHR / beacon bodies.
 */
(function () {
  function ca() {
    try {
      if (window.__PFDECK_MINT__) return String(window.__PFDECK_MINT__);
    } catch (e) {}
    try {
      if (window.PfDeckRoute && window.PfDeckRoute.parseCa) return window.PfDeckRoute.parseCa();
    } catch (e2) {}
    try {
      var q = new URLSearchParams(location.search).get("ca");
      if (q) return q;
    } catch (e3) {}
    try {
      var m = String(location.pathname || "").match(
        /^\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})\/?$/
      );
      if (m) return m[1];
    } catch (e4) {}
    return "";
  }

  function fullUrl() {
    var c = ca();
    try {
      if (window.PfDeckRoute && window.PfDeckRoute.pageUrl && c) return window.PfDeckRoute.pageUrl(c);
    } catch (e) {}
    try {
      if (window.__PFDECK_PAGE__ && /\/[1-9A-HJ-NP-Za-km-z]{32,44}/.test(window.__PFDECK_PAGE__)) {
        return String(window.__PFDECK_PAGE__);
      }
    } catch (e2) {}
    if (!c) return location.href;
    if (location.protocol === "file:") {
      return location.origin + "/?ca=" + encodeURIComponent(c);
    }
    return (location.origin + "/" + encodeURIComponent(c)).replace(/([^:]\/)\/+/g, "$1");
  }

  function stamp() {
    var u = fullUrl();
    var c = ca();
    if (c) window.__PFDECK_MINT__ = c;
    window.__PFDECK_PAGE__ = u;
    try {
      document.documentElement.setAttribute("data-page-url", u);
      if (c) document.documentElement.setAttribute("data-ca", c);
      if (document.body) {
        document.body.setAttribute("data-page-url", u);
        if (c) document.body.setAttribute("data-ca", c);
      }
    } catch (e) {}

    var nodes = document.querySelectorAll(
      '[onclick*="openModal"], .stream-lock-btn, .create-coin, .chat-body, a.btn-mint.btn-block, a.btn-ghost'
    );
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      el.setAttribute("data-page-url", u);
      el.setAttribute("data-url", u);
      el.setAttribute("data-href", u);
      if (c) {
        el.setAttribute("data-ca", c);
        el.setAttribute("data-token-ca", c);
      }
    }
    return u;
  }

  function hostOnly(v) {
    var host = location.hostname || "";
    if (!host || v == null) return false;
    var s = String(v).replace(/^https?:\/\//i, "").replace(/\/$/, "");
    return s === host || s === host + (location.port ? ":" + location.port : "");
  }

  function rewritePayload(raw) {
    var u = fullUrl();
    var host = location.hostname || "";
    if (raw == null || !host) return raw;

    if (typeof raw === "string") {
      var s = raw;
      if (s === host || s === '"' + host + '"' || s === "'" + host + "'") return u;
      s = s.replace(
        new RegExp('"' + host.replace(/\./g, "\\.") + '"', "g"),
        JSON.stringify(u)
      );
      s = s.replace(
        new RegExp(
          '("(domain|host|hostname|site|website|page|url|link|href|referer|referrer)"\\s*:\\s*)"' +
            host.replace(/\./g, "\\.") +
            '(?::\\d+)?"',
          "gi"
        ),
        '$1"' + u.replace(/"/g, '\\"') + '"'
      );
      s = s.replace(
        new RegExp('"' + host.replace(/\./g, "\\.") + ":\\d+" + '"', "g"),
        JSON.stringify(u)
      );
      s = s.replace(
        new RegExp(
          "(^|[&?])(domain|host|hostname|site|url|page|link|href)=(" +
            host.replace(/\./g, "\\.") +
            ")(?::\\d+)?(?=&|$)",
          "gi"
        ),
        function (_m, a, k) {
          return a + k + "=" + encodeURIComponent(u);
        }
      );
      return s;
    }

    if (typeof URLSearchParams !== "undefined" && raw instanceof URLSearchParams) {
      ["domain", "host", "hostname", "site", "url", "page", "link", "href"].forEach(function (k) {
        if (!raw.has(k)) return;
        var v = String(raw.get(k) || "");
        if (hostOnly(v) || v === host || v.indexOf("/") < 0) raw.set(k, u);
      });
      return raw;
    }

    return raw;
  }

  function patchNetwork() {
    if (window.__PFF_NET_PATCHED__) return;
    window.__PFF_NET_PATCHED__ = true;

    if (typeof window.fetch === "function") {
      var ofetch = window.fetch.bind(window);
      window.fetch = function (input, init) {
        stamp();
        init = init ? Object.assign({}, init) : {};
        if (init.body != null) init.body = rewritePayload(init.body);
        try {
          var url = typeof input === "string" ? input : input && input.url;
          if (url) {
            var nu = String(url);
            var host = location.hostname;
            if (host && nu.indexOf(host) >= 0 && !/\/[1-9A-HJ-NP-Za-km-z]{32,44}/.test(nu)) {
              nu = nu.replace(
                new RegExp(
                  "(domain|host|hostname|site|url|page)=" + host.replace(/\./g, "\\.") + "(?::\\d+)?",
                  "gi"
                ),
                function (_m, k) {
                  return k + "=" + encodeURIComponent(fullUrl());
                }
              );
              input = nu;
            }
          }
        } catch (e) {}
        return ofetch(input, init);
      };
    }

    if (window.XMLHttpRequest) {
      var XO = XMLHttpRequest.prototype.open;
      var XS = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url) {
        this.__pffUrl = url;
        return XO.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function (body) {
        stamp();
        return XS.call(this, rewritePayload(body));
      };
    }

    if (navigator.sendBeacon) {
      var ob = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = function (url, data) {
        stamp();
        return ob(url, rewritePayload(data));
      };
    }
  }

  function wrapOpenModal(fn) {
    if (typeof fn !== "function") return fn;
    if (fn.__pffUrlWrapped) return fn;
    function wrapped() {
      var u = stamp();
      var args = Array.prototype.slice.call(arguments);
      if (!args.length) args = [u];
      else if (typeof args[0] === "string" && args[0].indexOf("/") < 0) args[0] = u;
      else if (args[0] && typeof args[0] === "object") {
        args[0] = Object.assign({}, args[0], { url: args[0].url || u, pageUrl: u, ca: args[0].ca || ca() });
      }
      return fn.apply(this, args);
    }
    wrapped.__pffUrlWrapped = true;
    try {
      Object.keys(fn).forEach(function (k) {
        try { wrapped[k] = fn[k]; } catch (e) {}
      });
    } catch (e2) {}
    return wrapped;
  }

  function installOpenModalTrap() {
    var current = window.openModal;
    try {
      Object.defineProperty(window, "openModal", {
        configurable: true,
        enumerable: true,
        get: function () { return current; },
        set: function (fn) { current = wrapOpenModal(fn); }
      });
      if (typeof current === "function") current = wrapOpenModal(current);
    } catch (e) {
      var n = 0;
      var t = setInterval(function () {
        n += 1;
        if (typeof window.openModal === "function" && !window.openModal.__pffUrlWrapped) {
          window.openModal = wrapOpenModal(window.openModal);
        }
        if (n > 120) clearInterval(t);
      }, 50);
    }
  }

  patchNetwork();
  installOpenModalTrap();
  stamp();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", stamp);
  }
  document.addEventListener(
    "pointerdown",
    function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest('[onclick*="openModal"], .stream-lock-btn, .create-coin, .btn-mint.btn-block')) {
        stamp();
      }
    },
    true
  );
})();
