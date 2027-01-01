"use strict";
// Experimental and added sites are registered only once their permission has been granted
async function register() {
  loadCustom(await browser.storage.sync.get(null));
  const want = [];
  for (const id of Object.keys(SITES).filter((i) => SITES[i].experimental || SITES[i].custom)) {
    if (await browser.permissions.contains({ origins: originsFor(id) })) want.push(id);
  }
  const have = (await browser.scripting.getRegisteredContentScripts()).map((s) => s.id);
  const stale = have.filter((id) => !want.includes(id));
  if (stale.length) await browser.scripting.unregisterContentScripts({ ids: stale });
  const fresh = want.filter((id) => !have.includes(id)).map((id) => ({ id, matches: originsFor(id),
    js: ["shared.js", "content.js"], runAt: "document_start", allFrames: true, persistAcrossSessions: true }));
  if (fresh.length) await browser.scripting.registerContentScripts(fresh);
}
let queue = Promise.resolve();
const sync = () => (queue = queue.then(register).catch(console.error));

// Coloured icon on supported, enabled sites; grey elsewhere
async function paint(tab) {
  const store = await browser.storage.sync.get(null);
  loadCustom(store);
  let id;
  try { id = siteFor(new URL(tab.url).hostname); } catch { /* no access to this URL */ }
  const on = id && resolve(store, id).enabled;
  browser.action.setIcon({ tabId: tab.id, path: on ? "icon.svg" : "icon-off.svg" });
}
const paintAll = async () => (await browser.tabs.query({})).forEach(paint);

// Carry over settings from 1.x
browser.runtime.onInstalled.addListener(async () => {
  const old = await browser.storage.local.get(["swap", "seconds", "windowed"]);
  const now = await browser.storage.sync.get("general");
  if (!now.general && Object.keys(old).length) {
    const { seconds, ...rest } = old;
    await browser.storage.sync.set(
      { general: { ...DEFAULTS, ...rest, ...(seconds && { back: seconds, forward: seconds }) } });
  }
  sync();
});
browser.runtime.onStartup.addListener(sync);
browser.permissions.onAdded.addListener(sync);
browser.permissions.onRemoved.addListener(sync);
browser.tabs.onUpdated.addListener((_id, change, tab) => { if (change.status || change.url) paint(tab); });
browser.storage.onChanged.addListener(() => { sync(); paintAll(); });
