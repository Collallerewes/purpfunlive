/*! First-visit onboard dialog (How it works) */
(function (win) {
  "use strict";

  var layer = document.getElementById("pfDeckGate");
  if (!layer) return;

  var STORAGE_KEY = "pfdeck_gate_ack";
  var OPEN_CLASS = "is-shown";

  function notifyChrome() {
    try {
      win.dispatchEvent(new CustomEvent("pfdeck:shell-lock"));
    } catch (e) {}
  }

  function close() {
    layer.classList.remove(OPEN_CLASS);
    layer.setAttribute("aria-hidden", "true");
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch (e2) {}
    notifyChrome();
  }

  function open() {
    layer.classList.add(OPEN_CLASS);
    layer.setAttribute("aria-hidden", "false");
    notifyChrome();
  }

  try {
    if (sessionStorage.getItem(STORAGE_KEY) === "1") {
      layer.classList.remove(OPEN_CLASS);
      layer.setAttribute("aria-hidden", "true");
    } else {
      layer.classList.add(OPEN_CLASS);
      layer.setAttribute("aria-hidden", "false");
    }
  } catch (e3) {}

  layer.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-gate-dismiss]")) {
      ev.preventDefault();
      close();
      return;
    }
    if (t.closest("#pfGateAck")) {
      ev.preventDefault();
      close();
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && layer.classList.contains(OPEN_CLASS)) close();
  });

  win.PfDeckGate = {
    open: open,
    close: close,
    isOpen: function () {
      return layer.classList.contains(OPEN_CLASS);
    }
  };
  notifyChrome();
})(window);