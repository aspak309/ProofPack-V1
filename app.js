/* ProofPack — main application controller */
const KEY = "proofpack_state";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const fmt = d => d ? new Date(d).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}) : "—";

const App = {
  state: {version:1,cases:[],activeCaseId:null,settings:{}},

  async init() {
    const stored = await chrome.storage.local.get(KEY);
    this.state = stored[KEY] || this.state;
    this.bind();
    this.render();
  },

  async save() {
    await chrome.storage.local.set({[KEY]: this.state});
  },

  activeCase() {
    return this.state.cases.find(c => c.id === this.state.activeCaseId) || this.state.cases[0] || null;
  },

  async capture() {
    const btn = $("#captureBtn");
    btn.disabled = true; btn.textContent = "Capturing…";
    const r = await chrome.runtime.sendMessage({type:"CAPTURE"});
    btn.disabled = false; btn.textContent = "＋ Capture";
    if (r?.ok) {
      this.state = (await chrome.storage.local.get(KEY))[KEY];
      this.toast("✓ Evidence captured and added to the active case.");
      this.render();
      this.show("evidence");
    } else this.toast("Capture failed: " + (r?.error || "Unknown error"), true);
  },

  bind() {
    $("#captureBtn").onclick = () => this.capture();
    $("#heroCapture").onclick = () => this.capture();
    $("#exportBtn").onclick = () => this.show("report");
    $("#printBtn").onclick = () => window.print();
    $("#settingsBtn").onclick = () => chrome.runtime.openOptionsPage();
    $("#newCaseBtn").onclick = () => this.newCase();
    $("#newCaseBtn2").onclick = () => this.newCase();
    $("#editCaseBtn").onclick = () => this.editCase();

    $("#backupBtn").onclick = () => this.backup();
    $("#restoreBtn").onclick = () => $("#restoreFile").click();
    $("#restoreFile").onchange = e => this.restore(e.target.files[0]);

    $$(".nav[data-view]").forEach(b => b.onclick = () => this.show(b.dataset.view));
    $("#searchEvidence").oninput = () => this.renderEvidence();
  },

  show(view) {
    $$(".view").forEach(v => v.classList.add("hidden"));
    $("#" + view + "View").classList.remove("hidden");
    $$(".nav[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    if (view === "evidence") this.renderEvidence();
    if (view === "timeline") this.renderTimeline();
    if (view === "report") this.renderReport();
    if (view === "cases") this.renderCases();
  },

  async newCase() {
    const name = prompt("Case name:");
    if (!name?.trim()) return;
    const now = new Date().toISOString();
    const c = {
      id: crypto.randomUUID(),
      number: `PP-${new Date().getFullYear()}-${String(this.state.cases.length+1).padStart(4,"0")}`,
      name:name.trim(), category:"General", status:"Active", priority:"Normal",
      createdAt:now, updatedAt:now, summary:"", notes:"", tags:[], evidence:[], timeline:[]
    };
    this.state.cases.unshift(c); this.state.activeCaseId = c.id;
    await this.save(); this.render(); this.toast("✓ New case created.");
  },

  async editCase() {
    const c = this.activeCase(); if (!c) return this.newCase();
    this.modal(`<div class="modal-card"><div class="modal-head"><h2>Edit Case</h2><button id="closeModal">×</button></div>
      <label>Case name<input id="mName" value="${esc(c.name)}"></label>
      <label>Category<input id="mCategory" value="${esc(c.category)}"></label>
      <label>Status<select id="mStatus"><option ${c.status==="Active"?"selected":""}>Active</option><option ${c.status==="Review"?"selected":""}>Review</option><option ${c.status==="Closed"?"selected":""}>Closed</option></select></label>
      <label>Priority<select id="mPriority"><option ${c.priority==="Low"?"selected":""}>Low</option><option ${c.priority==="Normal"?"selected":""}>Normal</option><option ${c.priority==="High"?"selected":""}>High</option></select></label>
      <label>Summary<textarea id="mSummary">${esc(c.summary)}</textarea></label>
      <label>Notes<textarea id="mNotes">${esc(c.notes)}</textarea></label>
      <div class="modal-actions"><button id="cancelModal" class="ghost">Cancel</button><button id="saveCase" class="primary">Save Case</button></div>
    </div>`);
    $("#closeModal").onclick=$("#cancelModal").onclick=()=>this.closeModal();
    $("#saveCase").onclick=async()=>{
      c.name=$("#mName").value.trim()||c.name; c.category=$("#mCategory").value.trim()||"General";
      c.status=$("#mStatus").value; c.priority=$("#mPriority").value;
      c.summary=$("#mSummary").value; c.notes=$("#mNotes").value; c.updatedAt=new Date().toISOString();
      await this.save(); this.closeModal(); this.render(); this.toast("✓ Case updated.");
    };
  },

  render() {
    const cases=this.state.cases, c=this.activeCase();
    const evidence=cases.flatMap(x=>x.evidence||[]);
    $("#caseBadge").textContent=cases.length; $("#evidenceBadge").textContent=evidence.length;
    $("#statCases").textContent=cases.length; $("#statEvidence").textContent=evidence.length;
    $("#statActive").textContent=c ? c.number : "—";
    $("#activeCase").innerHTML=c ? `<div class="case-hero"><div class="case-icon">▣</div><div><h3>${esc(c.name)}</h3><p>${esc(c.category)} · ${esc(c.status)} · ${esc(c.priority)} priority</p><small>${esc(c.number)} · Updated ${fmt(c.updatedAt)}</small></div></div>
      <div class="summary">${esc(c.summary || "No case summary yet. Use Edit to add context.")}</div>
      <div class="case-meta"><span><b>${c.evidence.length}</b> evidence</span><span><b>${c.timeline.length}</b> timeline events</span><span><b>${c.tags.length}</b> tags</span></div>`
      : `<div class="empty"><h3>No cases yet</h3><p>Create a case or capture your first page.</p><button class="primary" onclick="App.newCase()">Create Case</button></div>`;

    $("#recentEvidence").innerHTML=evidence.slice(0,5).map(e=>this.evidenceRow(e)).join("") || `<div class="empty">No evidence captured yet.</div>`;
    this.renderCases(); this.renderEvidence(); this.renderTimeline(); this.renderReport();
  },

  evidenceRow(e) {
    return `<button class="e-row" data-eid="${e.id}"><span class="thumb">${e.image?`<img src="${e.image}" alt="">`:"◈"}</span><span><b>${esc(e.title)}</b><small>${esc(e.domain)} · ${fmt(e.capturedAt)}</small></span><em>›</em></button>`;
  },

  renderCases() {
    $("#caseList").innerHTML=this.state.cases.map(c=>`<article class="case-card ${c.id===this.state.activeCaseId?"selected":""}">
      <div class="case-icon">▣</div><div class="case-info"><div class="case-line"><h3>${esc(c.name)}</h3><span>${esc(c.status)}</span></div><p>${esc(c.summary||"No summary")}</p><small>${esc(c.number)} · ${c.evidence.length} evidence · ${fmt(c.updatedAt)}</small></div>
      <button class="ghost selectCase" data-id="${c.id}">${c.id===this.state.activeCaseId?"Active":"Open"}</button>
    </article>`).join("") || `<div class="empty">No cases.</div>`;
    $$(".selectCase").forEach(b=>b.onclick=async()=>{this.state.activeCaseId=b.dataset.id;await this.save();this.render();});
  },

  renderEvidence() {
    const q=($("#searchEvidence")?.value||"").toLowerCase();
    const c=this.activeCase(); let list=(c?.evidence||[]).filter(e=>[e.title,e.domain,e.url,e.note].join(" ").toLowerCase().includes(q));
    $("#evidenceGrid").innerHTML=list.map(e=>`<article class="e-card">
      <div class="e-image">${e.image?`<img src="${e.image}" alt="">`:"No preview"}</div>
      <div class="e-body"><span class="type">SCREENSHOT</span><h3>${esc(e.title)}</h3><p>${esc(e.domain)}</p><small>${fmt(e.capturedAt)}</small>
      <div class="e-actions"><button class="ghost viewEvidence" data-id="${e.id}">View</button><button class="ghost editEvidence" data-id="${e.id}">Edit</button><button class="danger-link deleteEvidence" data-id="${e.id}">Delete</button></div></div>
    </article>`).join("") || `<div class="empty">No matching evidence in the active case.</div>`;
    $$(".viewEvidence").forEach(b=>b.onclick=()=>this.viewEvidence(b.dataset.id));
    $$(".editEvidence").forEach(b=>b.onclick=()=>this.editEvidence(b.dataset.id));
    $$(".deleteEvidence").forEach(b=>b.onclick=()=>this.deleteEvidence(b.dataset.id));
  },

  viewEvidence(id) {
    const e=this.activeCase()?.evidence.find(x=>x.id===id); if(!e)return;
    this.modal(`<div class="modal-card wide"><div class="modal-head"><h2>${esc(e.title)}</h2><button id="closeModal">×</button></div>
      ${e.image?`<img class="modal-image" src="${e.image}" alt="">`:""}<div class="detail-grid">
      <div><small>Captured</small><b>${fmt(e.capturedAt)}</b></div><div><small>Domain</small><b>${esc(e.domain)}</b></div>
      <div class="full"><small>URL</small><b class="break">${esc(e.url)}</b></div><div class="full"><small>Note</small><b>${esc(e.note||"No note")}</b></div></div></div>`);
    $("#closeModal").onclick=()=>this.closeModal();
  },

  editEvidence(id) {
    const c=this.activeCase(),e=c?.evidence.find(x=>x.id===id);if(!e)return;
    this.modal(`<div class="modal-card"><div class="modal-head"><h2>Edit Evidence</h2><button id="closeModal">×</button></div>
      <label>Title<input id="eTitle" value="${esc(e.title)}"></label><label>Note<textarea id="eNote">${esc(e.note)}</textarea></label>
      <label>Tags<input id="eTags" value="${esc((e.tags||[]).join(", "))}" placeholder="refund, payment, order"></label>
      <div class="modal-actions"><button id="cancelModal" class="ghost">Cancel</button><button id="saveEvidence" class="primary">Save</button></div></div>`);
    $("#closeModal").onclick=$("#cancelModal").onclick=()=>this.closeModal();
    $("#saveEvidence").onclick=async()=>{e.title=$("#eTitle").value.trim()||e.title;e.note=$("#eNote").value;e.tags=$("#eTags").value.split(",").map(x=>x.trim()).filter(Boolean);c.updatedAt=new Date().toISOString();await this.save();this.closeModal();this.render();};
  },

  async deleteEvidence(id) {
    const c=this.activeCase();if(!c)return;
    if(!confirm("Delete this evidence from the local case?"))return;
    c.evidence=c.evidence.filter(e=>e.id!==id);c.timeline=c.timeline.filter(t=>t.evidenceId!==id);c.updatedAt=new Date().toISOString();
    await this.save();this.render();this.toast("Evidence deleted.");
  },

  renderTimeline() {
    const c=this.activeCase();
    const items=[...(c?.timeline||[])].sort((a,b)=>new Date(b.at)-new Date(a.at));
    $("#timelineList").innerHTML=items.map(t=>`<div class="timeline-item"><i></i><div><span>${fmt(t.at)}</span><h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p></div></div>`).join("") || `<div class="empty">Timeline will appear after evidence is captured.</div>`;
  },

  renderReport() {
    const c=this.activeCase(); if(!c){$("#reportPreview").innerHTML=`<div class="empty">Create a case first.</div>`;return;}
    $("#reportPreview").innerHTML=`<div class="paper-head"><span>PROOFPACK CASE REPORT</span><h1>${esc(c.name)}</h1><p>${esc(c.number)} · Created ${fmt(c.createdAt)}</p></div>
      <section><h2>Case Summary</h2><p>${esc(c.summary||"No summary added.")}</p></section>
      <section><h2>Timeline</h2>${c.timeline.map(t=>`<div class="report-event"><b>${esc(t.title)}</b><span>${fmt(t.at)}</span><p>${esc(t.detail)}</p></div>`).join("")||"<p>No events.</p>"}</section>
      <section><h2>Evidence (${c.evidence.length})</h2>${c.evidence.map((e,i)=>`<div class="report-evidence"><h3>Evidence ${i+1} — ${esc(e.title)}</h3>${e.image?`<img src="${e.image}" alt="">`:""}<p><b>Captured:</b> ${fmt(e.capturedAt)}<br><b>URL:</b> ${esc(e.url)}</p>${e.note?`<p><b>Note:</b> ${esc(e.note)}</p>`:""}</div>`).join("")}</section>
      <footer>Generated locally by ProofPack. Review all evidence for accuracy before submission.</footer>`;
  },

  backup() {
    const blob=new Blob([JSON.stringify(this.state,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    chrome.downloads.download({url,filename:`proofpack-backup-${Date.now()}.json`,saveAs:true});
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  },

  async restore(file) {
    if(!file)return;
    try {
      const data=JSON.parse(await file.text());
      if(!Array.isArray(data.cases))throw new Error("Invalid backup");
      this.state=data;await this.save();this.render();this.toast("✓ Backup restored.");
    } catch {this.toast("Invalid ProofPack backup.",true);}
  },

  modal(html){$("#modal").innerHTML=html;$("#modal").classList.remove("hidden");},
  closeModal(){$("#modal").classList.add("hidden");$("#modal").innerHTML="";},
  toast(msg,error=false){const t=$("#toast");t.textContent=msg;t.className="toast "+(error?"error":"");clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>t.className="toast hidden",2800);}
};
window.App=App;
App.init();
