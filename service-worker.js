const KEY = "proofpack_state";

chrome.runtime.onInstalled.addListener(async () => {
  const {state} = await chrome.storage.local.get(KEY);
  if (!state) await chrome.storage.local.set({[KEY]: {
    version: 1,
    cases: [],
    activeCaseId: null,
    settings: {includeUrl:true, includeTitle:true, includeTime:true}
  }});
});

chrome.commands.onCommand.addListener(async command => {
  if (command === "capture-current-page") {
    try { await capture(); } catch (e) { console.error(e); }
  }
});

async function capture() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  if (!tab || !/^https?:/i.test(tab.url || "")) throw new Error("Open a normal web page first.");
  const image = await chrome.tabs.captureVisibleTab(tab.windowId, {format:"png"});
  let meta = {};
  try { meta = await chrome.tabs.sendMessage(tab.id, {type:"META"}); } catch {}
  const now = new Date().toISOString();
  const domain = (() => { try { return new URL(tab.url).hostname; } catch { return ""; } })();

  const result = await chrome.storage.local.get(KEY);
  const state = result[KEY] || {version:1,cases:[],activeCaseId:null,settings:{}};
  let c = state.cases.find(x => x.id === state.activeCaseId);
  if (!c) {
    c = {
      id: crypto.randomUUID(),
      number: `PP-${new Date().getFullYear()}-${String(state.cases.length+1).padStart(4,"0")}`,
      name: `${domain || "Web"} Case`,
      category: "General",
      status: "Active",
      priority: "Normal",
      createdAt: now,
      updatedAt: now,
      summary: "",
      notes: "",
      tags: [],
      evidence: [],
      timeline: []
    };
    state.cases.unshift(c);
    state.activeCaseId = c.id;
  }

  const e = {
    id: crypto.randomUUID(),
    type: "screenshot",
    title: meta.title || tab.title || "Untitled page",
    url: tab.url,
    domain,
    capturedAt: now,
    image,
    note: "",
    tags: [],
    selected: true,
    metadata: {
      description: meta.description || "",
      canonical: meta.canonical || "",
      selectedText: meta.selectedText || ""
    }
  };
  c.evidence.unshift(e);
  c.timeline.push({
    id: crypto.randomUUID(),
    at: now,
    title: "Evidence captured",
    detail: e.title,
    evidenceId: e.id
  });
  c.updatedAt = now;
  await chrome.storage.local.set({[KEY]: state});
  return e;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "CAPTURE") {
    capture().then(e => sendResponse({ok:true,evidence:e})).catch(e => sendResponse({ok:false,error:e.message}));
    return true;
  }
});

