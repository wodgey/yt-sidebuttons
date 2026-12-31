"use strict";
// Mouse button 3 = M4, 4 = M5
const settings = { swap: false, seconds: 10, windowed: true };
browser.storage.local.get(settings).then((v) => Object.assign(settings, v));
browser.storage.onChanged.addListener((changes) => {
  for (const [name, c] of Object.entries(changes)) settings[name] = c.newValue;
});

// YouTube's own shortcuts exist for 10s (J/L) and 5s (arrows): [back, forward]
const SHORTCUTS = {
  10: [["j", "KeyJ", 74], ["l", "KeyL", 76]],
  5: [["ArrowLeft", "ArrowLeft", 37], ["ArrowRight", "ArrowRight", 39]],
};

// No shortcut for 3s, so seek directly and show our own label
let label, timer;
function seek(player, delta) {
  const video = player.querySelector("video");
  if (!video) return;
  video.currentTime += delta;
  label ??= Object.assign(document.createElement("div"), { style:
    "position:absolute;top:45%;left:50%;transform:translateX(-50%);z-index:1000;" +
    "padding:8px 16px;border-radius:6px;background:#000a;color:#fff;font-size:24px;pointer-events:none" });
  label.textContent = (delta > 0 ? "+" : "\u2212") + Math.abs(delta) + "s";
  player.append(label);
  clearTimeout(timer);
  timer = setTimeout(() => label.remove(), 700);
}

function skip(player, forward) {
  const shortcut = SHORTCUTS[settings.seconds]?.[forward ? 1 : 0];
  if (!shortcut) return seek(player, forward ? settings.seconds : -settings.seconds);
  const [key, code, keyCode] = shortcut;
  player.dispatchEvent(new KeyboardEvent("keydown",
    { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
}

for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    const player = document.getElementById("movie_player");
    if ((e.button !== 3 && e.button !== 4) || !player) return;
    // fullscreen: anywhere. Otherwise (if enabled): only with the pointer over the video
    const hovering = e.target instanceof Node && player.contains(e.target);
    if (!document.fullscreenElement && !(settings.windowed && hovering)) return;
    // cancelling mouseup is what stops Firefox navigating
    if (type !== "pointerdown" && type !== "pointerup") e.preventDefault();
    e.stopImmediatePropagation();
    if (type === "mouseup") skip(player, (e.button === 4) !== settings.swap);
  }, true);
}

// Middle click on the video toggles fullscreen.
// Entering needs about:config full-screen-api.mouse-event-allow-left-button-only = false
for (const type of ["mousedown", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    if (e.button !== 1 || !(e.target instanceof Element)) return;
    const player = e.target.closest("#movie_player");
    if (!player || e.target.closest("a")) return; // links still open in a new tab
    e.preventDefault(); // on mousedown this stops auto-scroll
    e.stopImmediatePropagation();
    if (type === "mouseup") player.querySelector(".ytp-fullscreen-button")?.click();
  }, true);
}
