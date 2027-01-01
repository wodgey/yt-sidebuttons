"use strict";
// An unlisted website: offer to add it
function offer(tab, panel, options) {
  let url;
  try { url = new URL(tab.url); } catch { /* internal page */ }
  if (!url || !/^https?:$/.test(url.protocol)) return panel.replaceChildren(el("p", {}, "Not supported here."), options);
  const host = url.hostname.replace(/^www\./, "");
  const add = () => {
    // nothing may be awaited before request(). The entry is saved at once because
    // the popup can close; it does nothing unless permission is granted
    const asked = browser.permissions.request({ origins: [`*://*.${host}/*`] });
    browser.storage.sync.set({ ["site." + host]: { custom: true, enabled: true } });
    asked.then((ok) => panel.replaceChildren(
      el("p", {}, ok ? "Added. Reload the page." : "Permission refused, nothing added."), options));
  };
  panel.replaceChildren(el("p", {}, host + " is not listed."), el("button", { onclick: add }, "Add this site"), el("p", {}), options);
}

async function draw() {
  const store = await browser.storage.sync.get(null);
  loadCustom(store);
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let id;
  try { id = siteFor(new URL(tab.url).hostname); } catch { /* internal page */ }
  const options = el("a", { href: "#", onclick: () => { browser.runtime.openOptionsPage(); window.close(); } }, "All options");
  const panel = document.getElementById("panel");
  const granted = id && (await browser.permissions.contains({ origins: originsFor(id) }));
  if (!id || (SITES[id].custom && !granted)) return offer(tab, panel, options);
  if (!granted) {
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
