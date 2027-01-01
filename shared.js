"use strict";
// Loaded by the content script, background, popup and options pages
var SITES = {
  youtube:    { name: "YouTube", hosts: ["youtube.com"], player: "#movie_player", fs: ".ytp-fullscreen-button" },
  prime:      { name: "Prime Video", hosts: ["primevideo.com", "amazon.co.uk"],
                player: "#dv-web-player, .webPlayerSDKContainer", fs: ".atvwebplayersdk-fullscreen-button" },
  floatplane: { name: "Floatplane", hosts: ["floatplane.com"], fs: ".vjs-fullscreen-control" },
  netflix:    { name: "Netflix", hosts: ["netflix.com"], experimental: true, fs: '[data-uia^="control-fullscreen"]' },
  disney:     { name: "Disney+", hosts: ["disneyplus.com"], experimental: true },
  hulu:       { name: "Hulu (US)", hosts: ["hulu.com"], experimental: true },
};
var DEFAULTS = {
  back: 10, forward: 10, split: false, swap: false, windowed: true, middle: true,
  wheel: true, wheelWindowed: false, label: true, controls: true,
};
var originsFor = (id) => SITES[id].hosts.map((h) => `*://*.${h}/*`);
var siteFor = (hostname) => Object.keys(SITES).find((id) =>
  SITES[id].hosts.some((h) => hostname === h || hostname.endsWith("." + h)));
// Sites added from the toolbar are stored as "site.<hostname>" with custom: true
function loadCustom(store) {
  for (const id in SITES) if (SITES[id].custom) delete SITES[id];
  for (const [key, value] of Object.entries(store)) {
    const host = key.slice(5);
    if (key.startsWith("site.") && value.custom) SITES[host] = { name: host, hosts: [host], custom: true };
  }
}
// stored keys: "general" and "site.<id>"
function resolve(store, id) {
  const general = { ...DEFAULTS, ...store.general };
  const site = { enabled: !SITES[id].experimental, useGeneral: true, ...store["site." + id] };
  return { ...general, ...(site.useGeneral ? {} : site), enabled: site.enabled, useGeneral: site.useGeneral };
}
