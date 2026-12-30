/*! Pump for Fun — UI click sounds */
(function (win) {
  "use strict";

  const VOLUME = 0.22;
  const FILES = {
    join: "/audio/click-join.wav",
    go: "/audio/click-go.wav",
    enter: "/audio/entry-tone.wav"
  };
  const buffers = {};
  let lastPlay = 0;
  let unlocked = false;

  function loadClip(name) {
    try {
      const a = new Audio(FILES[name]);
      a.preload = "auto";
      a.volume = VOLUME;
      buffers[name] = a;
    } catch (err) {}
  }

  Object.keys(FILES).forEach(loadClip);

  function playClone(node, level) {
    if (!node) return null;
    const clone = node.cloneNode();
    clone.volume = level == null ? VOLUME : level;
    const p = clone.play();
    return p && typeof p.then === "function" ? p : Promise.resolve();
  }

  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    Object.keys(buffers).forEach((k) => {
      const a = buffers[k];
      if (!a) return;
      a.volume = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      try {
        a.pause();
        a.currentTime = 0;
      } catch (e) {}
      a.volume = VOLUME;
    });
  }

  ["pointerdown", "keydown", "touchstart"].forEach((ev) => {
    win.addEventListener(ev, () => unlockAudio(), { once: true, passive: true });
  });

  function play(name) {
    if (name !== "join" && name !== "go") return;
    const a = buffers[name];
    if (!a) return;
    const now = Date.now();
    if (now - lastPlay < 220) return;
    lastPlay = now;
    const p = playClone(a, VOLUME);
    if (p && p.catch) p.catch(() => {});
  }

  function bindClickSounds() {
    document.addEventListener("pointerdown", (ev) => {
      if (ev.button) return;
      const t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest("#pfGateAck, .stream-lock-btn, .trade-card .btn-block, .chat-send, .btn-ghost")) {
        play("join");
        return;
      }
      if (
        t.closest(
          ".create-coin, .top-actions .btn-mint, .nav-item, .promo-btn, .banner-dl, .chip-btn, .btn-share, .clip"
        )
      ) {
        play("go");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindClickSounds);
  } else {
    bindClickSounds();
  }

  win.PfDeckAudio = { play, unlock: unlockAudio };
})(window);