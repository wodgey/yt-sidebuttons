"use strict";
const swap = document.getElementById("swap");
const windowed = document.getElementById("windowed");

browser.storage.local.get({ swap: false, seconds: 10, windowed: true }).then((s) => {
  swap.checked = s.swap;
  windowed.checked = s.windowed;
  document.querySelector(`input[name="seconds"][value="${s.seconds}"]`).checked = true;
});

document.addEventListener("change", (e) => {
  const t = e.target;
  browser.storage.local.set(t.type === "checkbox" ? { [t.id]: t.checked } : { seconds: Number(t.value) });
});
