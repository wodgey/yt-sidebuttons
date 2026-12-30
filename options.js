"use strict";
const swap = document.getElementById("swap");

browser.storage.local.get({ swap: false, seconds: 10 }).then((s) => {
  swap.checked = s.swap;
  document.querySelector(`input[name="seconds"][value="${s.seconds}"]`).checked = true;
});

document.addEventListener("change", (e) => {
  const t = e.target;
  browser.storage.local.set(t === swap ? { swap: t.checked } : { seconds: Number(t.value) });
});
