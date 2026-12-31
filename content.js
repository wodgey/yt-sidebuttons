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

const isYouTube = /(^|\.)youtube\.com$/.test(location.hostname);
const isFloatplane = /(^|\.)floatplane\.com$/.test(location.hostname);
const PLAYER = isYouTube ? "#movie_player" : "#dv-web-player, .webPlayerSDKContainer";
const FS_BUTTON = isYouTube ? ".ytp-fullscreen-button"
  : isFloatplane ? ".vjs-fullscreen-control" : ".atvwebplayersdk-fullscreen-button";

// The video actually on screen (Prime keeps hidden/spare <video> elements)
const videoIn = (player) =>
  [...player.querySelectorAll("video")].find((v) => v.offsetWidth && v.readyState);

// Floatplane: go by where the video is on screen, not by the site's class names
function findByPosition(x, y) {
  const video = [...document.querySelectorAll("video")].find((v) => v.offsetWidth && v.readyState);
  if (!video) return null;
  const r = video.getBoundingClientRect();
  return { player: video.closest(".video-js") ?? video.parentElement,
           hovering: x >= r.left && x <= r.right && y >= r.top && y <= r.bottom };
}

// The player under the pointer, or in fullscreen the one showing a video
function findPlayer({ target, clientX, clientY }) {
  if (isFloatplane) return findByPosition(clientX, clientY);
  const under = target instanceof Element ? target.closest(PLAYER) : null;
  if (under && videoIn(under)) return { player: under, hovering: true };
  if (!document.fullscreenElement) return null;
  const player = [...document.querySelectorAll(PLAYER)].find(videoIn);
  return player ? { player, hovering: false } : null;
}

// Seek directly and show our own label (YouTube 3s, and everything on Prime)
let label, timer;
function seek(player, delta) {
  const video = videoIn(player);
  if (!video) return;
  video.currentTime += delta;
  label ??= Object.assign(document.createElement("div"), { style:
    "position:absolute;top:45%;left:50%;transform:translateX(-50%);z-index:2147483647;" +
    "padding:8px 16px;border-radius:6px;background:#000a;color:#fff;font-size:24px;pointer-events:none" });
  label.textContent = (delta > 0 ? "+" : "\u2212") + Math.abs(delta) + "s";
  player.append(label);
  clearTimeout(timer);
  timer = setTimeout(() => label.remove(), 700);
}

function skip(player, forward) {
  const shortcut = isYouTube && SHORTCUTS[settings.seconds]?.[forward ? 1 : 0];
  // Prime, 10s: press the player's own skip button if it is there
  if (!isYouTube && !isFloatplane && settings.seconds === 10) {
    const button = player.querySelector(`.atvwebplayersdk-fastseek${forward ? "forward" : "back"}-button`);
    if (button) return button.click();
  }
  if (!shortcut) return seek(player, forward ? settings.seconds : -settings.seconds);
  const [key, code, keyCode] = shortcut;
  player.dispatchEvent(new KeyboardEvent("keydown",
    { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
}

for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    if (e.button !== 3 && e.button !== 4) return;
    // fullscreen: anywhere. Otherwise (if enabled): only with the pointer over the video
    const found = findPlayer(e);
    if (!found || (!document.fullscreenElement && !(settings.windowed && found.hovering))) return;
    // cancelling mouseup is what stops Firefox navigating
    if (type !== "pointerdown" && type !== "pointerup") e.preventDefault();
    e.stopImmediatePropagation();
    if (type === "mouseup") skip(found.player, (e.button === 4) !== settings.swap);
  }, true);
}

// Middle click on the video toggles fullscreen.
// Entering needs about:config full-screen-api.mouse-event-allow-left-button-only = false
for (const type of ["mousedown", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    if (e.button !== 1 || !(e.target instanceof Element)) return;
    const found = findPlayer(e);
    if (!found?.hovering || e.target.closest("a")) return; // links still open in a new tab
    e.preventDefault(); // on mousedown this stops auto-scroll
    e.stopImmediatePropagation();
    if (type !== "mouseup") return;
    const button = found.player.querySelector(FS_BUTTON);
    if (button) button.click();
    else if (document.fullscreenElement) document.exitFullscreen();
    else found.player.requestFullscreen();
  }, true);
}
