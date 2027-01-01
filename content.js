"use strict";
let ID, SITE, cfg = { enabled: false };
const load = () => browser.storage.sync.get(null).then((s) => {
  loadCustom(s);
  ID = siteFor(location.hostname);
  SITE = SITES[ID];
  cfg = ID ? resolve(s, ID) : { enabled: false };
});
load();
browser.storage.onChanged.addListener(load);

const onScreen = (v) => v.offsetWidth && v.readyState;
const area = (v) => v.offsetWidth * v.offsetHeight;

// Some players (BBC iPlayer) bury the <video> inside shadow DOM, which querySelectorAll skips
function deepAll(root, selector, out = []) {
  const own = root.openOrClosedShadowRoot ?? root.shadowRoot;
  if (own) deepAll(own, selector, out);
  out.push(...root.querySelectorAll(selector));
  for (const node of root.querySelectorAll("*")) {
    const shadow = node.openOrClosedShadowRoot ?? node.shadowRoot;
    if (shadow) deepAll(shadow, selector, out);
  }
  return out;
}
const parentOf = (node) => node.parentElement ?? node.getRootNode().host;

let cached, missed = 0;
function biggest(root) {
  let list = [...root.querySelectorAll("video")].filter(onScreen);
  if (!list.length && root === document) {
    // searching every shadow root is slow, so remember the answer
    if (cached?.isConnected && onScreen(cached)) return cached;
    if (Date.now() - missed < 500) return;
    list = deepAll(document, "video").filter(onScreen);
    if (!list.length) missed = Date.now();
  }
  return (cached = list.sort((a, b) => area(b) - area(a))[0]);
}

// The outermost box about the same size as the video: normally the player with its controls
function playerBox(video) {
  const v = video.getBoundingClientRect();
  let box = parentOf(video);
  for (let up = parentOf(box); up && up !== document.body && up !== document.documentElement; up = parentOf(up)) {
    const r = up.getBoundingClientRect();
    if (r.width > v.width * 1.05 || r.height > v.height * 1.25) break;
    box = up;
  }
  return box;
}
const FS_GUESS = 'button[class*="fullscreen" i], button[aria-label*="full" i], button[title*="full" i]';

// { player, video, hovering } for the player under the pointer (or the fullscreen one)
function find(e) {
  let player, video, hovering;
  if (SITE.player) {
    player = e.target instanceof Element ? e.target.closest(SITE.player) : null;
    video = player && biggest(player);
    hovering = Boolean(video);
    if (!video && document.fullscreenElement) {
      player = [...document.querySelectorAll(SITE.player)].find(biggest);
      video = player && biggest(player);
    }
  } else {
    // no known player element: go by where the video is on screen
    video = biggest(document);
    if (video) {
      const r = video.getBoundingClientRect();
      hovering = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      player = video.closest(".video-js") ?? playerBox(video);
    }
  }
  return video ? { player, video, hovering } : null;
}

let label, timer, total = 0;
function show(video, text) {
  if (!cfg.label) return;
  label ??= document.createElement("div");
  const r = video.getBoundingClientRect();
  label.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.top + r.height * 0.45}px;` +
    "transform:translate(-50%,-50%);z-index:2147483647;padding:8px 16px;border-radius:6px;" +
    "background:#000c;color:#fff;font:24px system-ui;pointer-events:none";
  label.textContent = text;
  (document.fullscreenElement ? video.parentNode : document.documentElement).append(label);
  clearTimeout(timer);
  timer = setTimeout(() => { label.remove(); total = 0; }, 800);
}

function key(player, name, keyCode) {
  player.dispatchEvent(new KeyboardEvent("keydown",
    { key: name, code: name.length === 1 ? "Key" + name.toUpperCase() : name, keyCode, which: keyCode, bubbles: true, cancelable: true }));
}

// Netflix crashes if video.currentTime is set, so use its own player object
function netflixSeek(delta) {
  try {
    const api = window.wrappedJSObject.netflix.appContext.state.playerApp.getAPI().videoPlayer;
    const player = api.getVideoPlayerBySessionId(api.getAllPlayerSessionIds()[0]);
    player.seek(player.getCurrentTime() + delta * 1000);
    return true;
  } catch {
    return false;
  }
}

// A pretend mouse movement, so the site shows its full controls
let wiggle = 0;
function wake(video) {
  const r = video.getBoundingClientRect();
  wiggle = (wiggle + 7) % 40;
  video.dispatchEvent(new MouseEvent("mousemove",
    { bubbles: true, composed: true, clientX: r.left + r.width / 2 + wiggle, clientY: r.top + r.height / 2 }));
}

// Returns true if our own label should show the skip
function seek({ player, video }, seconds, forward) {
  const delta = forward ? seconds : -seconds;
  if (ID === "youtube" && seconds === 10) return key(player, forward ? "l" : "j", forward ? 76 : 74), false;
  if (ID === "youtube" && seconds === 5) return key(player, forward ? "ArrowRight" : "ArrowLeft", forward ? 39 : 37), false;
  if (ID === "prime" && seconds === 10) {
    const button = player.querySelector(`.atvwebplayersdk-fastseek${forward ? "forward" : "back"}-button`);
    if (button) return button.click(), false;
  }
  if (ID === "netflix") return netflixSeek(delta);
  video.currentTime += delta;
  return true;
}

function skip(found, forward) {
  const seconds = cfg.split && !forward ? cfg.back : cfg.forward;
  if (seek(found, seconds, forward)) {
    const delta = forward ? seconds : -seconds;
    total = Math.sign(total) === Math.sign(delta) ? total + delta : delta;
    show(found.video, (total > 0 ? "+" : "\u2212") + Math.abs(total) + "s");
  }
  if (cfg.controls) wake(found.video);
}

// Mouse 4 / 5
for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    if (!cfg.enabled || (e.button !== 3 && e.button !== 4)) return;
    const found = find(e);
    if (!found || (!document.fullscreenElement && !(cfg.windowed && found.hovering))) return;
    // cancelling mouseup is what stops Firefox navigating
    if (type !== "pointerdown" && type !== "pointerup") e.preventDefault();
    e.stopImmediatePropagation();
    if (type === "mouseup") skip(found, (e.button === 4) !== cfg.swap);
  }, true);
}

// Middle click toggles fullscreen.
// Entering needs about:config full-screen-api.mouse-event-allow-left-button-only = false
for (const type of ["mousedown", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    if (!cfg.enabled || !cfg.middle || e.button !== 1) return;
    const found = find(e);
    if (!found?.hovering || (e.target instanceof Element && e.target.closest("a"))) return;
    e.preventDefault(); // on mousedown this stops auto-scroll
    e.stopImmediatePropagation();
    if (type !== "mouseup") return;
    const button = (SITE.fs && found.player.querySelector(SITE.fs)) || (!SITE.player && deepAll(found.player, FS_GUESS)[0]);
    if (button) button.click();
    else if (document.fullscreenElement) document.exitFullscreen();
    else found.player.requestFullscreen(); // the player, not the whole page
  }, true);
}

// Wheel changes volume
let last = 0;
window.addEventListener("wheel", (e) => {
  if (!cfg.enabled || !cfg.wheel || !e.deltaY || e.ctrlKey) return;
  const found = find(e);
  if (!found?.hovering || (!document.fullscreenElement && !cfg.wheelWindowed)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.timeStamp - last < 60) return; // tame touchpads
  last = e.timeStamp;
  const up = e.deltaY < 0;
  if (ID === "youtube") return key(found.player, up ? "ArrowUp" : "ArrowDown", up ? 38 : 40);
  const v = found.video;
  v.volume = Math.min(1, Math.max(0, v.volume + (up ? 0.05 : -0.05)));
  if (up) v.muted = false;
  show(v, `Volume ${Math.round(v.volume * 100)}%`);
}, { capture: true, passive: false });
