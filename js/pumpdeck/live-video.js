/*! Pump for Fun — hero live video autoplay */
(function () {
  "use strict";

  const video = document.getElementById("pfStreamVideo");
  if (!video) return;

  video.loop = true;
  video.muted = false;
  video.volume = 1;

  function playLive() {
    video.muted = false;
    const p = video.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }

  video.addEventListener("canplay", playLive);
  playLive();
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, playLive, { once: true, passive: true });
  });
})();