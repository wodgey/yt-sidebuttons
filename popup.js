"use strict";
async function draw() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let id;
  try { id = siteFor(new URL(tab.url).hostname); } catch { /* internal page */ }
  const options = el("a", { href: "#", onclick: () => { browser.runtime.openOptionsPage(); window.close(); } }, "All options");
  const panel = document.getElementById("panel");
  if (!id) return panel.replaceChildren(el("p", {}, "Not supported here."), options);

  const store = await browser.storage.sync.get(null);
  if (!(await browser.permissions.contains({ origins: originsFor(id) }))) {
    return panel.replaceChildren(el("p", {}, `${SITES[id].name} is off. Turn it on under Services.`), options);
  }
  const cfg = resolve(store, id);
  const { enabled, useGeneral, ...values } = cfg;
  const key = "site." + id;
  // changing a value here gives this site its own settings
  const set = async (patch) => {
    await browser.storage.sync.set({ [key]: { ...store[key], ...values, useGeneral: false, ...patch } });
    draw();
  };
  const lengths = values.split
    ? [length("Skip back", values.back, (n) => set({ back: n })), length("Skip forward", values.forward, (n) => set({ forward: n }))]
    : [length("Skip length", values.forward, (n) => set({ back: n, forward: n }))];
  panel.replaceChildren(
    el("strong", {}, SITES[id].name),
    check("Enabled", enabled, async (v) => {
      await browser.storage.sync.set({ [key]: { ...store[key], enabled: v } });
      draw();
    }),
    ...lengths,
    check("Middle click fullscreen", values.middle, (v) => set({ middle: v })),
    options);
}
draw();
