/*! Shell controls: nav drawer, trade presets, search, copy CA — no loader logic */
(function (win) {
  "use strict";

  var sidebar = document.getElementById("pfNavRail");
  var navDim = document.getElementById("pfNavScrim");
  var openNav = document.getElementById("pfNavOpen");

  function layerOpen(id, visibleClass) {
    var el = document.getElementById(id);
    return !!(el && el.classList.contains(visibleClass));
  }

  function lockBody() {
    var blocked =
      layerOpen("pfDeckGate", "is-shown") ||
      !!(sidebar && sidebar.classList.contains("is-open"));
    document.body.classList.toggle("is-locked", blocked);
  }

  win.addEventListener("pfdeck:shell-lock", lockBody);

  document.querySelectorAll(".banner-x, .promo-x").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var box = btn.closest(".banner, .pf-rail-promo");
      if (box) box.style.display = "none";
    });
  });

  document.querySelectorAll(".side-tabs [data-side]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".side-tabs [data-side]").forEach(function (b) {
        b.classList.remove("is-on");
      });
      btn.classList.add("is-on");
      var cta = document.querySelector(".trade-card .btn-block");
      if (cta) {
        cta.textContent = btn.getAttribute("data-side") === "sell" ? "Log in to sell" : "Log in to buy";
      }
    });
  });

  var presetRoot = document.getElementById("pfAmtChips");
  if (presetRoot) {
    presetRoot.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-amt]");
      if (!btn) return;
      document.querySelectorAll("#pfAmtChips [data-amt]").forEach(function (b) {
        b.classList.remove("is-on");
      });
      btn.classList.add("is-on");
      var inp = document.getElementById("pfTradeQty");
      var v = btn.getAttribute("data-amt");
      if (inp) inp.value = v === "max" ? "10.00" : Number(v).toFixed(2);
      if (win.PfDeckMarket) win.PfDeckMarket.updateQuote();
    });
  }

  var tradeAmount = document.getElementById("pfTradeQty");
  if (tradeAmount) {
    tradeAmount.addEventListener("input", function () {
      if (win.PfDeckMarket) win.PfDeckMarket.updateQuote();
    });
  }

  var copyCa = document.getElementById("pfCopyMint");
  if (copyCa) {
    copyCa.addEventListener("click", function () {
      var ca = copyCa.getAttribute("data-ca") || "";
      if (!ca || !navigator.clipboard) return;
      navigator.clipboard.writeText(ca).then(function () {
        var hint = document.getElementById("pfCopyMintHint");
        if (!hint) return;
        hint.textContent = "Copied";
        setTimeout(function () {
          hint.textContent = "Copy";
        }, 1200);
      }).catch(function () {});
    });
  }

  document.querySelectorAll('a[href="#"]').forEach(function (a) {
    a.addEventListener("click", function (ev) {
      if (a.id === "pfGateAck") return;
      if (a.closest("#pfDeckGate")) return;
      if (a.classList.contains("interact-button") || a.closest(".interact-button")) return;
      ev.preventDefault();
    });
  });

  function setNav(on) {
    if (!sidebar) return;
    sidebar.classList.toggle("is-open", on);
    if (navDim) {
      navDim.classList.toggle("is-on", on);
      navDim.hidden = !on;
    }
    lockBody();
  }

  if (openNav) openNav.addEventListener("click", function () { setNav(true); });
  if (navDim) navDim.addEventListener("click", function () { setNav(false); });
  win.addEventListener("resize", function () {
    if (win.innerWidth > 840) setNav(false);
  });

  var searchInput = document.querySelector(".search input");
  if (searchInput) {
    searchInput.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var raw = String(searchInput.value || "").trim();
      var ca = win.PfDeckRoute && win.PfDeckRoute.sanitize ? win.PfDeckRoute.sanitize(raw) : "";
      if (!ca) return;
      win.PfDeckRoute.syncCa(ca);
      if (win.PfDeckMarket) win.PfDeckMarket.loadAll(ca);
    });
  }

  lockBody();
})(window);