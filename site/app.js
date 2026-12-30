(function () {
  "use strict";
  const M = Designer, KB = CATALOG;
  const KEY = "azcloudops:cloud-architecture-designer:v1";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let state = load();
  let tab = "overview";
  let current = null;

  function load() {
    const fromHash = readHash();
    if (fromHash) return fromHash;
    try { const r = localStorage.getItem(KEY); if (r) return M.normalize(JSON.parse(r), KB); } catch (e) { /* storage unavailable */ }
    return M.withWorkload(M.defaultInput(), "web-app", KB);
  }
  function readHash() {
    const m = location.hash.match(/^#a=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    try {
      const json = decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))));
      return M.normalize(JSON.parse(json), KB);
    } catch (e) { return null; }
  }
  function shareLink() {
    const { name, description, ...rest } = state;
    const b = btoa(unescape(encodeURIComponent(JSON.stringify({ name, ...rest })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return `${location.origin}${location.pathname}#a=${b}`;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 2200); }

  // ----- form controls built from the catalog -----
  const opt = (type, name, value, title, sub, attr) => `<label class="opt"><input type="${type}" name="${name}" value="${h(value)}" ${attr}><span><b>${h(title)}</b>${sub ? `<small>${h(sub)}</small>` : ""}</span></label>`;
  $("#workloads").innerHTML = KB.workloads.map((w) => opt("radio", "workload", w.id, w.label, w.example, 'data-k="workload"')).join("");
  $("#audiences").innerHTML = KB.audiences.map((a) => opt("checkbox", "aud", a.id, a.label, "", 'data-list="audiences"')).join("");
  $("#compliance").innerHTML = Object.entries(KB.compliance).map(([id, c]) => opt("checkbox", "comp", id, c.label, "", 'data-list="compliance"')).join("");
  $("#hosting").innerHTML = KB.hosting.map((x) => opt("radio", "hosting", x.id, x.label, x.detail, 'data-k="hosting"')).join("");
  $("#extras").innerHTML = [["onprem", "On-premises systems", "Private link to a data center"], ["saas", "SaaS systems", "Salesforce, Dynamics 365, ServiceNow..."], ["ai", "An AI feature", "Chat, summaries, smart search"]].map(([id, t, s]) => opt("checkbox", "extra", id, t, s, `data-bool="${id}"`)).join("");
  const seg = (el, name, k, items) => { $(el).innerHTML = items.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${k ? ` data-k="${k}"` : ""}>${h(t)}</label>`).join(""); };
  seg("#scale", "scale", "scale", [["small", "Small"], ["medium", "Medium"], ["large", "Large"]]);
  seg("#traffic", "traffic", "traffic", [["steady", "Steady"], ["spiky", "Spiky peaks"], ["scheduled", "Scheduled jobs"]]);
  seg("#geography", "geo", "geography", [["single", "One country"], ["regional", "One continent"], ["global", "Worldwide"]]);
  seg("#availability", "avail", "availability", [["standard", "Standard 99.9%"], ["high", "High 99.95%"], ["critical", "Mission critical 99.99%"]]);
  seg("#sensitivity", "sens", "sensitivity", [["public", "Public"], ["internal", "Internal"], ["confidential", "Confidential"], ["regulated", "Regulated"]]);
  seg("#platform", "plat", "platform", [["azure", "Microsoft Azure"], ["aws", "AWS"], ["gcp", "Google Cloud"], ["portable", "Portable"]]);
  seg("#priority", "prio", "priority", [["cost", "Lowest cost"], ["balanced", "Balanced"], ["performance", "Performance"]]);
  seg("#fbKind", "fbk", "", [["feedback", "Feedback or idea"], ["correction", "Correct a service"], ["usecase", "New use case"]]);
  $$('#fbKind input')[0].checked = true;

  function fillForm() {
    for (const el of $$("[data-k]")) {
      const v = state[el.dataset.k];
      if (el.type === "radio") el.checked = el.value === v;
      else el.value = v ?? "";
    }
    for (const el of $$("[data-list]")) el.checked = state[el.dataset.list].includes(el.value);
    for (const el of $$("[data-bool]")) el.checked = Boolean(state[el.dataset.bool]);
  }

  // ----- results -----
  const kpi = (k, v, s) => `<div class="kpi"><div class="k">${h(k)}</div><div class="v">${h(v)}</div>${s ? `<div class="s">${h(s)}</div>` : ""}</div>`;
  const ul = (items, cls) => `<ul${cls ? ` class="${cls}"` : ""}>${items.map((i) => `<li>${h(i)}</li>`).join("")}</ul>`;
  const TABS = [["overview", "Overview"], ["architecture", "Architecture"], ["decisions", "Decisions"], ["security", "Security"], ["waf", "Well-Architected"], ["cost", "Cost and risks"], ["export", "Export"]];

  function render() {
    const d = M.design(state, KB);
    current = d;
    const av = d.availability;
    $("#availHint").textContent = `${av.target} allows ${av.downtime} of downtime. Recovery within ${av.rto}, losing at most ${av.rpo} of data.`;
    $("#kpis").innerHTML = kpi("Pattern", d.workload.pattern, d.provider.name) + kpi("Components", String(d.components.length), `${d.verifyCount} to verify`) + kpi("Availability", av.target, av.downtime) + kpi("Recovery", av.rto, `data loss ${av.rpo}`);
    $("#tabs").innerHTML = TABS.map(([id, t]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${tab === id}">${t}</button>`).join("");
    let p = "";
    if (tab === "overview") {
      p = `<div class="card"><h3 style="margin:0 0 6px">${h(d.title)}</h3><p class="muted" style="margin:0 0 10px">${h(d.workload.label)} · ${h(d.scale)} · ${h(d.provider.name)}</p><h4 style="margin:0 0 6px">How it works</h4>${ul(d.workload.flows, "flows")}</div>`;
      if (d.aiHandoff) p += `<div class="callout green"><h3>AI feature</h3><p style="margin:0">The AI part needs its own design: grounding, evaluation, guardrails and token cost. Continue in the free <a href="${M.BLUEPRINT}" target="_blank" rel="noopener">AI Solution Blueprint</a>.</p></div>`;
      if (d.avoid.length) p += `<div class="callout red"><h3>Avoid for new builds on ${h(d.provider.short)}</h3><ul>${d.avoid.map((a) => `<li><b>${h(a.name)}</b> (${h(a.status)}): ${h(a.detail)} Use ${h(a.replacement)}. <a href="${h(a.url)}" target="_blank" rel="noopener">Source</a></li>`).join("")}</ul></div>`;
      p += `<div class="card"><h4 style="margin:0 0 8px">Delivery phases</h4><div class="phases">${d.phases.map((x, i) => `<div class="phase"><b>${i + 1}. ${h(x.label)}</b>${h(x.items.join("; "))}</div>`).join("")}</div></div>`;
      p += `<p class="small muted">This is a starting design, not a certified architecture. ${d.verifyCount} service names are marked verify: confirm the name, status and regional availability before you build.</p>`;
    } else if (tab === "architecture") {
      p = `<div class="svgwrap">${M.toSVG(d)}</div><table class="t"><thead><tr><th>Capability</th><th>${h(d.provider.short)} service</th><th>Why it is here</th></tr></thead><tbody>${d.components.map((c) => `<tr><td>${h(c.label)}</td><td>${h(c.service)} ${c.verify ? '<span class="tag verify">verify</span>' : ""}${c.note ? `<div class="small muted">${h(c.note)}</div>` : ""}</td><td class="small">${h(c.reasons.join("; "))}</td></tr>`).join("")}</tbody></table>`;
    } else if (tab === "decisions") {
      p = d.decisions.map((x) => `<div class="adr"><h4>${h(x.title)}</h4><p><b>Decision:</b> ${h(x.decision)}</p><p class="small muted">${h(x.context)}</p><ul>${x.alternatives.map((a) => `<li>Alternative: ${h(a)}</li>`).join("")}${x.consequences.map((a) => `<li>Consequence: ${h(a)}</li>`).join("")}</ul></div>`).join("");
    } else if (tab === "security") {
      p = `<table class="t"><thead><tr><th>Control (${d.controls.length})</th><th>Area or reference</th></tr></thead><tbody>${d.controls.map((c) => `<tr><td>${h(c.text)}</td><td class="small">${h(c.ref)}</td></tr>`).join("")}</tbody></table>`;
    } else if (tab === "waf") {
      p = `<p class="small muted">Checked against the <a href="${h(d.provider.frameworkUrl)}" target="_blank" rel="noopener">${h(d.provider.framework)}</a>. Azure's framework has five pillars; AWS and Google Cloud also include sustainability.</p><div class="pillars">${d.waf.map((x) => `<div class="pillar"><h4>${h(x.label)}</h4>${ul(x.items)}</div>`).join("")}</div>`;
    } else if (tab === "cost") {
      p = `<div class="card"><h4 style="margin:0 0 6px">Cost profile</h4>${ul(d.cost.profile)}</div><table class="t"><thead><tr><th>Component</th><th>What you pay for</th><th>Biggest saving lever</th></tr></thead><tbody>${d.cost.drivers.map((c) => `<tr><td>${h(c.label)}<div class="small muted">${h(c.service)}</div></td><td class="small">${h(c.driver)}</td><td class="small">${h(c.lever)}</td></tr>`).join("")}</tbody></table><p class="small muted">Prices change by region, tier and agreement, so this tool shows cost drivers rather than amounts. Price the design in your provider's calculator.</p><div class="callout"><h3>Risks and open questions</h3>${ul(d.risks)}</div>`;
    } else {
      p = `<div class="card"><h3 style="margin:0 0 8px">Take the design with you</h3><div class="chips"><button type="button" class="primary" data-x="md">Design document (.md)</button><button type="button" data-x="adr">Decision records (.md)</button><button type="button" data-x="svg">Diagram (.svg)</button><button type="button" data-x="json">Architecture spec (.json)</button><button type="button" data-x="mmd">Copy Mermaid</button><button type="button" data-x="print">Print or save as PDF</button><button type="button" data-x="share">Copy share link</button></div><p class="small muted" style="margin-bottom:0">The share link carries your answers inside the link, without your description. Anyone with the link sees the same design.</p></div><div class="code-head"><b>Mermaid preview</b></div><pre class="code">${h(M.toMermaid(d))}</pre>`;
    }
    $("#panel").innerHTML = p;
  }

  // ----- reading the description -----
  const LABELS = { audiences: "Users", compliance: "Compliance", geography: "Where users are", traffic: "Traffic", scale: "Scale", availability: "Availability", sensitivity: "Data", onprem: "On-premises systems", saas: "SaaS systems", ai: "AI feature", hosting: "Hosting", priority: "Priority" };
  function showSuggestions() {
    const a = M.analyzeText(state.description, KB);
    const box = $("#suggest");
    if (a.empty) { box.hidden = false; box.innerHTML = "<p style='margin:0'>Write a few sentences about the business need first.</p>"; return; }
    const items = [];
    if (a.workloads.length) items.push(`<li><b>Use case:</b> ${h(a.workloads[0].label)} <span class="small muted">(from: ${h(a.workloads[0].matched.join(", "))})</span></li>`);
    for (const [k, v] of Object.entries(a.suggestions)) items.push(`<li><b>${h(LABELS[k] || k)}:</b> ${h(Array.isArray(v) ? v.join(", ") : v === true ? "yes" : v)} <span class="small muted">(from: ${h((a.evidence[k] || []).join(", "))})</span></li>`);
    box.hidden = false;
    box.innerHTML = items.length
      ? `<h3>Here is what I read</h3><ul>${items.join("")}</ul><div class="chips"><button type="button" class="primary" id="applySug">Apply these answers</button><button type="button" id="closeSug">Dismiss</button></div>`
      : `<p style='margin:0'>I could not match this to a use case. Pick one in step 2, and consider suggesting it as a new use case below.</p>`;
    const ap = $("#applySug");
    if (ap) ap.onclick = () => { state = M.applyAnalysis(state, a, KB); save(); fillForm(); render(); box.hidden = true; toast("Answers updated from your description"); };
    const cl = $("#closeSug");
    if (cl) cl.onclick = () => { box.hidden = true; };
  }

  // ----- events -----
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.k && (el.tagName === "TEXTAREA" || el.type === "text")) { state[el.dataset.k] = el.value; save(); render(); }
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (!el.dataset) return;
    if (el.dataset.k === "workload") { state = M.withWorkload(state, el.value, KB); fillForm(); }
    else if (el.dataset.k && el.type === "radio") state[el.dataset.k] = el.value;
    else if (el.dataset.list) { const set = new Set(state[el.dataset.list]); el.checked ? set.add(el.value) : set.delete(el.value); state[el.dataset.list] = [...set]; }
    else if (el.dataset.bool) state[el.dataset.bool] = el.checked;
    else return;
    state = M.normalize(state, KB); save(); render();
  });
  function download(name, type, text) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const slug = () => (state.name || current.workload.id).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "architecture";
  async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done); } catch (err) { window.prompt("Copy this:", text); } }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; render(); return; }
    const x = e.target.closest("[data-x]"); if (!x) return;
    const d = current, k = x.dataset.x, n = `${slug()}-${d.provider.id}`;
    if (k === "md") download(`${n}-architecture.md`, "text/markdown", M.toMarkdown(d));
    if (k === "adr") download(`${n}-decisions.md`, "text/markdown", M.toADR(d));
    if (k === "svg") download(`${n}-diagram.svg`, "image/svg+xml", M.toSVG(d));
    if (k === "json") download(`${n}-architecture.json`, "application/json", JSON.stringify(M.toSpec(d), null, 2));
    if (k === "mmd") copy(M.toMermaid(d), "Mermaid copied");
    if (k === "share") copy(shareLink(), "Share link copied");
    if (k === "print") { tab = "architecture"; render(); setTimeout(() => window.print(), 50); }
  });
  $("#read").addEventListener("click", showSuggestions);
  $("#example").addEventListener("click", () => {
    state = M.normalize({ ...M.defaultInput(), name: "Online furniture store", description: "We sell handmade furniture online to customers across Europe. Checkout takes card payments, traffic peaks on Black Friday, and orders must sync to our SAP system on-premises.", workload: "ecommerce" }, KB);
    state = M.applyAnalysis(state, M.analyzeText(state.description, KB), KB);
    save(); fillForm(); render(); tab = "overview"; render();
    document.querySelector("main.cad").scrollIntoView({ behavior: "smooth" });
    toast("Example loaded");
  });
  $("#reset").addEventListener("click", () => { state = M.withWorkload(M.defaultInput(), "web-app", KB); history.replaceState(null, "", location.pathname); save(); fillForm(); render(); $("#suggest").hidden = true; });
  $("#fbSend").addEventListener("click", () => {
    const kind = ($$('#fbKind input').find((i) => i.checked) || { value: "feedback" }).value;
    const url = M.feedbackUrl({ d: current, kind, comment: $("#fbText").value.trim(), includeAnswers: $("#fbAnswers").checked });
    window.open(url, "_blank", "noopener");
  });

  $("#meta").textContent = `Version ${M.TOOL_VERSION} · data ${KB.dataVersion}, reviewed ${KB.lastReviewed} · ${KB.workloads.length} use cases · 4 platforms · next quarterly update ${M.nextRelease(new Date())}`;
  if (location.hash.startsWith("#a=")) toast("Loaded a shared design");
  fillForm(); render();
})();
