"use strict";
let store = {}, granted = {}, tab = "general";

async function refresh() {
  store = await browser.storage.sync.get(null);
  loadCustom(store);
  for (const id in SITES) granted[id] = await browser.permissions.contains({ origins: originsFor(id) });
  draw();
}
const save = async (key, patch) => {
  await browser.storage.sync.set({ [key]: { ...store[key], ...patch } });
  refresh();
};
const active = (id) => granted[id] && resolve(store, id).enabled;

function settings(values, set) {
  const lengths = values.split
    ? [length("Skip back", values.back, (n) => set({ back: n })), length("Skip forward", values.forward, (n) => set({ forward: n }))]
    : [length("Skip length", values.forward, (n) => set({ back: n, forward: n }))];
  const box = (name, text) => check(text, values[name], (v) => set({ [name]: v }));
  return [
    ...lengths,
    check("Different back and forward lengths", values.split, (v) => set({ split: v, ...(!v && { back: values.forward }) })),
    box("swap", "Swap M4 / M5"),
    box("windowed", "Skip when not fullscreen (pointer over the video)"),
    box("middle", "Middle click toggles fullscreen"),
    el("small", {}, "To enter fullscreen this way, set ",
      el("code", {}, "full-screen-api.mouse-event-allow-left-button-only"), " to false in about:config."),
    box("wheel", "Scroll wheel changes volume in fullscreen"),
    box("wheelWindowed", "Also when not fullscreen (the page won't scroll over the video)"),
    box("controls", "Show the player's full controls on skip"),
    box("label", "Show the add-on's own on-screen label"),
  ];
}

async function remove(id) {
  // permission first: it has to happen inside the click
  await browser.permissions.remove({ origins: originsFor(id) });
  await browser.storage.sync.remove("site." + id);
  refresh();
}

function service(id) {
  const site = SITES[id];
  const row = check(site.name + (site.experimental ? " (experimental)" : ""), active(id), (on) => {
    // permissions.request only works directly inside the click, so nothing is awaited first
    if (on && !granted[id]) {
      browser.permissions.request({ origins: originsFor(id) })
        .then((ok) => (ok ? save("site." + id, { enabled: true }) : refresh()));
    } else {
      save("site." + id, { enabled: on });
    }
  });
  if (site.custom) row.append(" ", el("button", { onclick: (e) => { e.preventDefault(); remove(id); } }, "Remove"));
  return row;
}

function draw() {
  const shown = Object.keys(SITES).filter(active);
  if (tab !== "general" && tab !== "services" && !shown.includes(tab)) tab = "services";
  document.getElementById("tabs").replaceChildren(
    ...[["general", "General"], ["services", "Services"], ...shown.map((id) => [id, SITES[id].name])]
      .map(([id, name]) => el("button", { className: id === tab ? "on" : "", onclick: () => { tab = id; draw(); } }, name)));

  const panel = document.getElementById("panel");
  if (tab === "general") {
    panel.replaceChildren(el("small", {}, "Defaults for every service."),
      ...settings({ ...DEFAULTS, ...store.general }, (p) => save("general", p)));
  } else if (tab === "services") {
    panel.replaceChildren(...Object.keys(SITES).map(service),
      el("small", {}, "Reload any open tab after ticking a service. To add another site, open it and use the toolbar button."));
  } else {
    const cfg = resolve(store, tab);
    const { enabled, useGeneral, ...values } = cfg;
    const fields = el("fieldset", { disabled: useGeneral }, ...settings(values, (p) => save("site." + tab, p)));
    panel.replaceChildren(
      ...(SITES[tab].experimental ? [el("small", {}, "Experimental and untested. ",
        el("a", { href: "https://github.com/wodgey/yt-sidebuttons/issues", target: "_blank" }, "Report problems on GitHub."))] : []),
      // unticking copies the general values, ready to edit
      check("Use general settings", useGeneral, (v) => save("site." + tab, v ? { useGeneral: true } : { ...values, useGeneral: false })),
      fields);
  }
}

browser.permissions.onAdded.addListener(refresh);
browser.permissions.onRemoved.addListener(refresh);
refresh();
