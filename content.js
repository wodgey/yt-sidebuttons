"use strict";
// Mouse button 3 = M4 (back), 4 = M5 (forward)
const KEYS = { 3: ["j", "KeyJ", 74], 4: ["l", "KeyL", 76] };

for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "auxclick"]) {
  window.addEventListener(type, (e) => {
    const k = KEYS[e.button];
    const player = document.getElementById("movie_player");
    if (!k || !player || !document.fullscreenElement) return;
    // cancelling mouseup is what stops Firefox navigating
    if (type !== "pointerdown" && type !== "pointerup") e.preventDefault();
    e.stopImmediatePropagation();
    if (type !== "mouseup") return;
    // send YouTube's own shortcut, so it draws its skip overlay
    const [key, code, keyCode] = k;
    player.dispatchEvent(new KeyboardEvent("keydown",
      { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
  }, true);
}
