// azCloudOps Cloud Architecture Designer: design engine.
// Pure functions, no dependencies. Runs in the browser and in Node.js.
// Turns a business use case into a cloud architecture: components mapped to
// Azure, AWS, Google Cloud or portable open source, decisions, availability
// targets, security controls, Well-Architected review, cost drivers and risks.

export const TOOL_VERSION = "1.0.0";
export const REPO = "https://github.com/azCloudOps/cloud-architecture-designer";
export const SITE = "https://azcloudops.github.io/cloud-architecture-designer/";
export const BLUEPRINT = "https://azcloudops.github.io/ai-solution-blueprint/";
export const PLATFORMS = ["azure", "aws", "gcp", "portable"];
export const SCALES = {
  small: "up to about 1,000 users a day",
  medium: "about 1,000 to 100,000 users a day",
  large: "more than 100,000 users a day"
};
const LAYER_COLORS = { edge: "#4A86E8", app: "#2F6FD6", integration: "#E0A11B", data: "#4CA45A", analytics: "#DB4A3B", security: "#1B2A41", operations: "#4A5B75" };
const DATA_STORES = ["relational-db", "nosql-db", "object-storage", "time-series", "warehouse", "search"];

export function defaultInput() {
  return {
    name: "",
    description: "",
    workload: "web-app",
    audiences: ["customers"],
    scale: "medium",
    traffic: "steady",
    availability: "high",
    geography: "single",
    sensitivity: "internal",
    compliance: [],
    hosting: "managed",
    onprem: false,
    saas: false,
    ai: false,
    platform: "azure",
    priority: "balanced"
  };
}

const ONE_OF = {
  scale: ["small", "medium", "large"],
  traffic: ["steady", "spiky", "scheduled"],
  availability: ["standard", "high", "critical"],
  geography: ["single", "regional", "global"],
  sensitivity: ["public", "internal", "confidential", "regulated"],
  hosting: ["managed", "kubernetes", "vms"],
  platform: PLATFORMS,
  priority: ["cost", "balanced", "performance"]
};

export function normalize(raw, kb) {
  const d = defaultInput();
  const r = raw && typeof raw === "object" ? raw : {};
  const out = { ...d };
  out.name = String(r.name ?? "").slice(0, 120);
  out.description = String(r.description ?? "").slice(0, 4000);
  const ids = kb ? kb.workloads.map((w) => w.id) : null;
  out.workload = ids ? (ids.includes(r.workload) ? r.workload : d.workload) : String(r.workload || d.workload);
  for (const k of Object.keys(ONE_OF)) out[k] = ONE_OF[k].includes(r[k]) ? r[k] : d[k];
  const aud = kb ? kb.audiences.map((a) => a.id) : ["customers", "employees", "partners", "devices"];
  out.audiences = Array.isArray(r.audiences) ? aud.filter((a) => r.audiences.includes(a)) : d.audiences.slice();
  const comp = kb ? Object.keys(kb.compliance) : ["pci", "hipaa", "gdpr", "soc2", "residency"];
  out.compliance = Array.isArray(r.compliance) ? comp.filter((c) => r.compliance.includes(c)) : [];
  for (const k of ["onprem", "saas", "ai"]) out[k] = Boolean(r[k]);
  return out;
}

// ---------- reading a plain-language description (no AI, keyword rules) ----------

const SIGNALS = {
  customers: ["customer", "customers", "clients", "public", "shoppers", "consumers", "visitors", "members", "patients", "citizens", "students"],
  employees: ["employee", "employees", "staff", "internal", "workforce", "colleagues", "back office"],
  partners: ["partner", "partners", "supplier", "suppliers", "vendor", "vendors", "dealers", "resellers", "b2b", "distributors"],
  devices: ["device", "devices", "sensor", "sensors", "machine", "machines", "iot", "meters", "vehicles", "equipment"],
  pci: ["card", "cards", "payment", "payments", "credit card", "checkout", "pci"],
  hipaa: ["patient", "patients", "health", "medical", "clinic", "hospital", "hipaa", "ehr", "phi"],
  gdpr: ["gdpr", "eu", "europe", "european", "personal data", "uk customers"],
  soc2: ["soc 2", "soc2", "audit report"],
  residency: ["residency", "sovereign", "sovereignty", "stay in", "in-country", "local laws", "must remain in"],
  global: ["global", "worldwide", "international", "countries", "around the world", "every continent", "multiple regions"],
  regional: ["across europe", "north america", "two regions", "nationwide", "several countries"],
  spiky: ["spike", "spikes", "peak", "peaks", "black friday", "seasonal", "campaign", "viral", "flash sale", "launch day", "ticket"],
  scheduled: ["nightly", "batch", "scheduled", "end of month", "month-end", "overnight", "daily job", "weekly job"],
  large: ["million", "millions", "100,000", "100k", "high traffic", "large scale", "at scale", "national"],
  small: ["small", "pilot", "prototype", "mvp", "proof of concept", "poc", "few hundred", "a team of"],
  critical: ["24/7", "mission critical", "mission-critical", "zero downtime", "always on", "always available", "99.99", "life safety", "cannot go down"],
  standardAvail: ["internal tool", "pilot", "prototype", "best effort", "proof of concept"],
  confidential: ["confidential", "sensitive", "financial", "salary", "salaries", "personal data", "pii", "contracts"],
  onprem: ["on-premises", "on premises", "on-prem", "data center", "datacenter", "mainframe", "legacy", "existing servers", "sap", "as400", "vmware"],
  saas: ["salesforce", "dynamics 365", "servicenow", "workday", "shopify", "hubspot", "netsuite", "zendesk", "sap successfactors", "microsoft 365", "google workspace"],
  ai: ["ai", "chatbot", "assistant", "llm", "genai", "generative", "summarize", "summarise", "gpt", "copilot", "gemini", "claude", "rag", "machine learning"],
  kubernetes: ["kubernetes", "k8s", "aks", "eks", "gke", "openshift", "helm"],
  vms: ["virtual machine", "virtual machines", "vm", "vms", "lift and shift", "vmware", "rehost", "windows server"],
  cost: ["cheap", "low cost", "low-cost", "tight budget", "small budget", "cost sensitive", "nonprofit", "non-profit", "startup budget"],
  performance: ["low latency", "fast", "milliseconds", "high performance", "real-time trading", "gaming"]
};

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function hit(text, phrase) {
  return new RegExp(`(^|[^a-z0-9])${escRe(phrase)}([^a-z0-9]|$)`, "i").test(text);
}
function hits(text, list) { return list.filter((p) => hit(text, p)); }

export function analyzeText(text, kb) {
  const t = String(text || "").toLowerCase();
  const ranked = kb.workloads
    .map((w) => {
      const matched = hits(t, w.keywords);
      const score = matched.reduce((s, m) => s + (m.includes(" ") || m.length > 7 ? 2 : 1), 0);
      return { id: w.id, label: w.label, score, matched };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  const s = (k) => hits(t, SIGNALS[k]);
  const found = {};
  const evidence = {};
  const note = (key, value, words) => { if (words.length) { found[key] = value; evidence[key] = words; } };
  const aud = ["customers", "employees", "partners", "devices"].filter((a) => s(a).length);
  if (aud.length) { found.audiences = aud; evidence.audiences = aud.flatMap((a) => s(a)); }
  const comp = ["pci", "hipaa", "gdpr", "soc2", "residency"].filter((c) => s(c).length);
  if (comp.length) { found.compliance = comp; evidence.compliance = comp.flatMap((c) => s(c)); }
  if (s("global").length) note("geography", "global", s("global"));
  else note("geography", "regional", s("regional"));
  if (s("scheduled").length) note("traffic", "scheduled", s("scheduled"));
  else note("traffic", "spiky", s("spiky"));
  if (s("large").length) note("scale", "large", s("large"));
  else note("scale", "small", s("small"));
  if (s("critical").length) note("availability", "critical", s("critical"));
  else note("availability", "standard", s("standardAvail"));
  if (comp.includes("pci") || comp.includes("hipaa")) { found.sensitivity = "regulated"; evidence.sensitivity = evidence.compliance; }
  else note("sensitivity", "confidential", s("confidential"));
  note("onprem", true, s("onprem"));
  note("saas", true, s("saas"));
  note("ai", true, s("ai"));
  if (s("kubernetes").length) note("hosting", "kubernetes", s("kubernetes"));
  else note("hosting", "vms", s("vms"));
  if (s("cost").length) note("priority", "cost", s("cost"));
  else note("priority", "performance", s("performance"));
  return { workloads: ranked.slice(0, 3), suggestions: found, evidence, empty: !t.trim() };
}

// Picking a workload brings in its typical answers (for example devices for IoT).
export function withWorkload(input, workloadId, kb) {
  const w = kb.workloads.find((x) => x.id === workloadId);
  if (!w) return normalize(input, kb);
  const next = { ...input, workload: w.id };
  for (const [k, v] of Object.entries(w.signals || {})) {
    if (k === "audiences") next.audiences = v.slice();
    else if (Array.isArray(v)) next[k] = [...new Set([...(next[k] || []), ...v])];
    else next[k] = v;
  }
  return normalize(next, kb);
}

export function applyAnalysis(input, analysis, kb) {
  const next = { ...input, ...analysis.suggestions };
  if (analysis.workloads.length) next.workload = analysis.workloads[0].id;
  const w = kb.workloads.find((x) => x.id === next.workload);
  if (w && w.signals) {
    for (const [k, v] of Object.entries(w.signals)) {
      if (k in analysis.suggestions) continue;
      if (Array.isArray(v)) next[k] = [...new Set([...(next[k] || []), ...v])];
      else next[k] = v;
    }
  }
  return normalize(next, kb);
}

// ---------- choosing the components ----------

function computeIds(input) {
  if (input.hosting === "kubernetes") return ["kubernetes", "container-registry"];
  if (input.hosting === "vms") return ["compute-vm", "load-balancer"];
  return ["serverless-containers", "container-registry"];
}
function functionIds(input) {
  if (input.hosting === "kubernetes") return ["kubernetes", "container-registry"];
  return ["functions"];
}

export function selectCapabilities(input, kb) {
  const w = kb.workloads.find((x) => x.id === input.workload) || kb.workloads[0];
  const picked = new Map();
  const add = (id, reason) => {
    if (!kb.capabilities[id]) throw new Error(`Unknown capability ${id}`);
    if (!picked.has(id)) picked.set(id, []);
    const r = picked.get(id);
    if (reason && !r.includes(reason)) r.push(reason);
  };
  for (const c of w.core) {
    if (c === "@compute") computeIds(input).forEach((id) => add(id, hostingReason(input)));
    else if (c === "@functions") functionIds(input).forEach((id) => add(id, input.hosting === "kubernetes" ? "Event-driven work runs as scaled jobs on the cluster" : "Event-driven steps run as functions"));
    else add(c, `Core part of the ${w.pattern.toLowerCase()} pattern`);
  }
  const has = (id) => picked.has(id);
  const aud = input.audiences;
  const backendOnly = ["data-analytics", "event-streaming", "batch", "integration", "iot"].includes(w.id);
  if (aud.includes("customers") && !backendOnly) add("customer-identity", "Customers sign up and sign in");
  if (aud.includes("partners")) {
    add("api-gateway", "Partners connect through managed, metered APIs");
    if (!backendOnly) add("customer-identity", "Partner organizations sign in with their own identities");
  }
  if (aud.includes("employees")) add("workforce-identity", "Employees use company single sign-on");
  if (aud.includes("devices") && !has("iot-ingest")) add("iot-ingest", "Devices connect and send telemetry");
  const publicFacing = (aud.includes("customers") || aud.includes("partners")) && !backendOnly;
  if (input.geography === "global" && publicFacing) { add("cdn-waf", "Users are spread worldwide"); add("dns", "Route users to the nearest healthy endpoint"); }
  if (input.availability === "critical" && publicFacing) { add("cdn-waf", "Global load balancing fails over between regions"); add("dns", "Health-based routing between regions"); }
  if (publicFacing && !has("cdn-waf") && !has("api-gateway")) add("cdn-waf", "Every public endpoint sits behind a web application firewall");
  const appWorkload = !["data-analytics", "event-streaming", "iot", "batch", "integration"].includes(w.id);
  if (appWorkload && (input.scale === "large" || input.priority === "performance") && (has("relational-db") || has("nosql-db"))) add("cache", "Large scale or a performance priority: keep hot reads off the database");
  if (appWorkload && input.traffic === "spiky") add("queue", "Absorb traffic spikes without dropping work");
  if (input.traffic === "scheduled" && !has("workflow")) add("workflow", "Scheduled jobs need orchestration and retries");
  if (input.onprem) add("hybrid", "Systems stay on-premises and need a private link");
  if (input.saas) { add("workflow", "Connect SaaS systems with managed connectors"); add("event-routing", "React to changes in SaaS systems as events"); }
  if (input.ai || w.id === "ai-feature") { add("ai-model", "The use case includes an AI feature"); add("search", "Ground AI answers in your own approved content"); }
  if (input.sensitivity === "regulated" || input.compliance.some((c) => ["gdpr", "hipaa", "pci"].includes(c))) add("data-governance", "Regulated or personal data must be classified and tracked");
  if (input.sensitivity !== "public" || ["kubernetes", "vms"].includes(input.hosting)) add("network", input.sensitivity === "public" ? "Clusters and VMs need private networking" : "Keep data services off the public internet");
  // Baseline every design gets.
  add("secrets", "No secrets in code or configuration");
  add("security-posture", "Continuous misconfiguration and threat detection");
  add("policy", "Guardrails for regions, encryption and tags");
  add("monitoring", "Measure availability and latency against the target");
  add("audit", "Record every change to the cloud account");
  if ([...picked.keys()].some((id) => DATA_STORES.includes(id))) add("backup", "Recover data after deletion, corruption or ransomware");
  add("cicd", "Every change ships through the same tested pipeline");
  add("iac", "Every environment is created from reviewed code");
  add("budgets", "Spend alerts before surprises");
  const order = kb.layers.map((l) => l.id);
  return [...picked.entries()]
    .map(([id, reasons], i) => ({ id, reasons, i }))
    .sort((a, b) => order.indexOf(kb.capabilities[a.id].layer) - order.indexOf(kb.capabilities[b.id].layer) || a.i - b.i)
    .map(({ id, reasons }) => ({ id, reasons }));
}

function hostingReason(input) {
  return { managed: "Fully managed hosting: least to operate", kubernetes: "Your team runs Kubernetes", vms: "Rehost close to how it runs today" }[input.hosting];
}

export function mapComponents(caps, platform, kb) {
  return caps.map(({ id, reasons }) => {
    const c = kb.capabilities[id];
    const p = c[platform] || {};
    return { id, label: c.label, layer: c.layer, purpose: c.purpose, service: p.name || "No direct equivalent", verify: Boolean(p.verify), note: p.note || "", reasons, cost: c.cost || "", lever: c.lever || "" };
  });
}

// ---------- decisions (architecture decision records) ----------

function svc(components, id) { const c = components.find((x) => x.id === id); return c ? c.service : null; }

export function makeDecisions(input, components, kb) {
  const P = kb.providers[input.platform];
  const w = kb.workloads.find((x) => x.id === input.workload);
  const out = [];
  const D = (id, title, context, decision, alternatives, consequences) => out.push({ id, title, context, decision, alternatives, consequences });
  const app = svc(components, "serverless-containers") || svc(components, "kubernetes") || svc(components, "compute-vm") || svc(components, "functions");
  const sc = svc(components, "serverless-containers"), fn = svc(components, "functions");
  if (input.hosting === "managed")
    D("hosting", "Application hosting", `The team wants the least infrastructure to operate on ${P.name}, and traffic is ${input.traffic}.`,
      sc ? `Run the application as containers on ${sc}${fn ? `, with event-driven steps on ${fn}` : ""}.` : `Run the processing as event-driven functions on ${fn}, triggered by events, queues and schedules.`,
      [`Kubernetes: more control, but a platform team must run upgrades, node pools and add-ons`, `Virtual machines: closest to today, but you patch operating systems and build scaling yourself`],
      [`Scaling, patching and availability of the hosts are the provider's job`, `Containers keep the app portable if you change hosting later`, `Check limits such as request timeouts and instance sizes against your heaviest request`]);
  else if (input.hosting === "kubernetes")
    D("hosting", "Application hosting", `The team already runs Kubernetes or needs one platform for many services on ${P.name}.`,
      `Run the services on ${app}, using the provider's most automated mode so node management is handled for you.`,
      [`Fully managed serverless containers: far less to operate for a small number of services`, `Virtual machines: only for software that cannot be containerized`],
      [`You own cluster upgrades, add-ons and capacity planning`, `GitOps and policy (admission control) become part of the platform`, input.scale === "small" ? "At small scale this is usually more platform than the app needs: revisit after the first release" : "Pays off when many teams and services share one platform"]);
  else
    D("hosting", "Application hosting", `The application runs on servers today and the first goal is to move it with little change.`,
      `Rehost on ${app} behind ${svc(components, "load-balancer") || "a load balancer"}, then modernize the parts that change most often.`,
      [`Replatform straight to managed containers: faster long-term, slower to start`, `Repurchase a SaaS product: only if one fits the business process`],
      [`Operating system patching, backup agents and capacity stay with your team`, `Plan the modernization path now, or the VMs become permanent`]);

  const rel = svc(components, "relational-db"), nos = svc(components, "nosql-db"), wh = svc(components, "warehouse"), ts = svc(components, "time-series");
  if (w.id === "data-analytics") D("data", "Analytics store", "Reports must combine data from several systems with one definition of each metric.",
    `Land data in ${svc(components, "object-storage")} and model it into curated tables on ${wh}, in raw, cleaned and business-ready layers.`,
    ["Reporting straight from production databases: quick, but slows the systems and duplicates metric logic", "A separate warehouse per department: fast locally, but metrics disagree"],
    ["One certified dataset per business domain", "Access rules and lineage live in the catalog"]);
  else if (ts) D("data", "Telemetry store", "Devices produce high-rate time-stamped data that is mostly queried by time range.",
    `Store recent telemetry in ${ts} and archive raw data to ${svc(components, "object-storage")} for long-term analysis.`,
    ["A relational database: simpler to start, but struggles at high ingest rates", "Only object storage: cheap, but slow for live views"],
    ["Set retention per data type", "Downsample old data to keep queries fast and storage cheap"]);
  else if (rel) D("data", "System of record", `${w.label} data has relationships and needs transactions.`,
    `Use ${rel} as the system of record${nos ? `, with ${nos} for high-scale lookups` : ""}${svc(components, "cache") ? ` and ${svc(components, "cache")} for hot reads` : ""}.`,
    ["A NoSQL database for everything: scales easily, but transactions and reporting get harder", "Self-managed database on VMs: more control, much more operations work"],
    ["Use the managed service's high availability and point-in-time restore", "Keep schema changes in the same pipeline as code"]);
  else if (nos) D("data", "Primary data store", "Access patterns are known and the API needs predictable low latency at scale.",
    `Use ${nos}, modelling tables or containers around the API's read and write patterns.`,
    ["A relational database: easier for ad hoc queries, harder to scale writes", "A cache only: fast, but not durable"],
    ["Design partition keys before launch; they are hard to change later", "Export to the analytics store for reporting"]);

  if (components.some((c) => ["queue", "event-routing", "event-streaming"].includes(c.id)))
    D("messaging", "Synchronous or asynchronous", "Some steps are slow, depend on other systems or arrive in bursts.",
      `Keep the user's request short and hand slow or failure-prone steps to ${svc(components, "queue") || svc(components, "event-streaming") || svc(components, "event-routing")}${svc(components, "event-routing") && svc(components, "queue") ? `, publishing business events through ${svc(components, "event-routing")}` : ""}.`,
      ["Call every system synchronously: simpler code, but one slow system slows everyone", "Shared database between services: quick, but tightly couples teams"],
      ["Every consumer must be idempotent: the same message may arrive twice", "Add dead-letter handling and alerts on queue age"]);

  const av = kb.availability[input.availability];
  D("resilience", "Availability and recovery", `The business target is ${av.target} availability (${av.downtime} of downtime), recovery time ${av.rto} and data loss of at most ${av.rpo}.`,
    av.topology,
    input.availability === "critical" ? ["One region with zones: cheaper, but a regional outage stops the service"] : ["Two active regions: higher availability, but it can roughly double always-on infrastructure and adds data replication complexity"],
    ["Composite availability is the product of every dependency's availability: check each service's SLA", "Test a full restore and, for High and Mission critical, a failover before launch"]);

  const ci = svc(components, "customer-identity"), wi = svc(components, "workforce-identity");
  if (ci || wi) D("identity", "Identity", "Users must sign in securely without the app storing passwords.",
    [ci ? `${input.audiences.includes("customers") && input.audiences.includes("partners") ? "Customers and partners" : input.audiences.includes("partners") ? "Partners" : "Customers"} sign in through ${ci}` : "", wi ? `${ci ? "employees" : "Employees"} sign in through ${wi}` : ""].filter(Boolean).join("; ") + ". The application trusts tokens, never passwords.",
    ["Build sign-in into the app: full control, but you own password storage, MFA and breach response"],
    ["Turn on MFA and passkeys where the service supports them", "Workloads use managed or federated identities, not keys"]);

  if (w.id === "saas") D("tenancy", "Tenant isolation", "Many customer organizations share the product, and some may demand stronger isolation.",
    "Start pooled: shared compute and database with a tenant ID on every row, enforced in code and with database row-level security. Offer dedicated (silo) resources for tenants that pay for them or are regulated.",
    ["Silo every tenant: strongest isolation, highest cost and slowest onboarding", "Pool everything with no silo option: cheapest, but blocks regulated customers"],
    ["Meter usage per tenant from day one for pricing and noisy-neighbor control", "Test that one tenant can never read another's data"]);
  if (w.id === "migration") D("migration", "Migration approach", "Many servers must move with minimal disruption.",
    `Discover and assess with ${svc(components, "migration")}, then move in waves of related applications, starting with low-risk ones.`,
    ["Move everything in one cutover: shorter project, much higher risk", "Rewrite before moving: best end state, longest delay"],
    ["Keep a rollback plan for every wave", "Turn off the old servers promptly to stop double running costs"]);
  if (w.id === "iot" || input.audiences.includes("devices")) D("devices", "Device identity and data paths", "Devices are in the field, may lose connectivity and can be tampered with.",
    `Give every device its own certificate-based identity in ${svc(components, "iot-ingest")}. Split a hot path for alerts from a cold path for analytics.`,
    ["Shared device keys: simple, but one stolen device exposes all", "Send everything to the warehouse only: cheap, but no live alerts"],
    ["Plan provisioning and over-the-air updates before the pilot", "Buffer data on the device for offline periods"]);
  if (input.ai || w.id === "ai-feature") D("ai", "AI feature", "The product needs an AI capability that must be accurate, safe and affordable.",
    `Call ${svc(components, "ai-model")} from the application tier, grounded in content indexed in ${svc(components, "search")}. Design the AI part in detail with the AI Solution Blueprint.`,
    ["Fine-tune a model first: rarely needed before retrieval and prompting are measured"],
    ["Evaluate answer quality on your own questions before launch", "Apply guardrails and treat retrieved content as untrusted input"]);
  return out;
}

// ---------- security, Well-Architected, cost, risks ----------

export function makeControls(input, components, kb) {
  const has = (id) => components.some((c) => c.id === id);
  const list = [];
  const add = (text, ref) => list.push({ text, ref });
  add("Single sign-on and MFA for everyone with access to the cloud account; no shared admin accounts", "Identity baseline");
  add("Least-privilege roles, and managed or federated workload identities instead of stored keys", "Identity baseline");
  add(`Secrets, certificates and keys in ${svc(components, "secrets")}, rotated on a schedule`, "Secrets");
  add("Encrypt data at rest and in transit (TLS 1.2 or later)", "Data protection");
  if (has("network")) add(`Private endpoints for databases and storage through ${svc(components, "network")}; no public data endpoints`, "Network");
  if (has("cdn-waf") || has("api-gateway")) add("A web application firewall and rate limits in front of every public endpoint", "Edge");
  add(`Turn on ${svc(components, "security-posture")} and route findings to the team that owns the workload`, "Detection");
  add(`Policy guardrails in ${svc(components, "policy")}: allowed regions, required tags, encryption on, public access off`, "Governance");
  add(`Keep ${svc(components, "audit")} for the period your policy requires, in an account or subscription the workload team cannot change`, "Audit");
  if (has("backup")) add("Immutable or isolated backups so ransomware cannot delete them; test a restore every quarter", "Recovery");
  if (["confidential", "regulated"].includes(input.sensitivity)) add(`Classify data and track sensitive fields${has("data-governance") ? ` in ${svc(components, "data-governance")}` : ""}; consider customer-managed keys where policy requires`, "Data protection");
  if (input.audiences.includes("devices")) add("Per-device X.509 certificates; never share one key across devices", "Devices");
  if (input.audiences.includes("partners")) add("Partners authenticate with OAuth 2.0 client credentials or mutual TLS, with per-partner quotas", "APIs");
  if (input.ai || input.workload === "ai-feature") add("Treat prompts and retrieved content as untrusted input; apply guardrails and log model calls", "OWASP Top 10 for LLM Applications 2026");
  for (const c of input.compliance) for (const t of kb.compliance[c].controls) add(t, `${kb.compliance[c].label}: ${kb.compliance[c].ref}`);
  return list;
}

export function makeWafReview(input, components, kb) {
  const has = (id) => components.some((c) => c.id === id);
  const av = kb.availability[input.availability];
  const P = kb.providers[input.platform];
  const R = {
    reliability: [
      `Design for ${av.target}: ${av.topology}`,
      "Health probes, autoscaling and at least two instances of every tier in production",
      has("queue") || has("event-routing") ? "Retries with backoff and idempotent consumers; alert on dead-letter messages" : "Retries with backoff on every call to another service",
      input.availability === "standard" ? "Test a full restore from backup before launch" : "Run a failover and restore drill before launch and twice a year"
    ],
    security: [
      "Identity is the main perimeter: SSO, MFA and least privilege before networking",
      has("network") ? "Private endpoints for data; public traffic only through the edge" : "Public content only; still keep admin access private",
      "No secrets in code: managed identities and a secret store",
      `Security findings from ${svc(components, "security-posture")} reviewed weekly`
    ],
    cost: [
      `Tag every resource with owner, environment and cost center from day one`,
      `Budgets in ${svc(components, "budgets")} with alerts at 50, 80 and 100 percent`,
      input.priority === "cost" ? "Prefer consumption pricing and scale to zero; reserve capacity only after a month of real usage" : "Reserve or commit to steady baseline capacity after a month of real usage",
      input.availability === "critical" ? "A second active region is the largest cost item: confirm the business value of 99.99 percent" : "Shut down or scale down non-production environments outside working hours"
    ],
    operations: [
      `Build the foundation with ${P.landingZone} before the first workload`,
      `Everything in code (${svc(components, "iac")}) and deployed through ${svc(components, "cicd").split(" (")[0]}`,
      `Dashboards and alerts on user-facing objectives in ${svc(components, "monitoring")}`,
      "Runbooks for the top five failure modes, and a named on-call owner"
    ],
    performance: [
      `Load test at ${input.scale === "large" ? "at least twice" : "1.5 times"} the expected peak before launch`,
      has("cache") ? `Cache hot reads in ${svc(components, "cache")} with an expiry on every key` : "Add a cache only when measurements show the database is the bottleneck",
      has("cdn-waf") ? "Serve static content and images from the CDN" : "Keep compute and data in the same region",
      "Move slow work off the request path"
    ],
    sustainability: [
      "Right-size and scale to zero where the platform allows",
      "Lifecycle rules for logs and storage so old data does not live forever",
      "Prefer regions with lower carbon intensity when latency and residency allow"
    ]
  };
  return kb.pillars.map((p) => ({ id: p.id, label: p.label, items: R[p.id] }));
}

export function makeCost(input, components) {
  const drivers = components.filter((c) => c.cost).map((c) => ({ id: c.id, label: c.label, service: c.service, driver: c.cost, lever: c.lever }));
  const order = ["serverless-containers", "kubernetes", "compute-vm", "relational-db", "nosql-db", "warehouse", "ai-model", "cdn-waf", "monitoring"];
  drivers.sort((a, b) => (order.indexOf(a.id) === -1 ? 99 : order.indexOf(a.id)) - (order.indexOf(b.id) === -1 ? 99 : order.indexOf(b.id)));
  const profile = [];
  if (input.hosting === "managed") profile.push("Consumption pricing: cost follows usage, and quiet periods cost little");
  if (input.hosting === "kubernetes") profile.push("Clusters run all month: the baseline cost is fixed even when traffic is low");
  if (input.hosting === "vms") profile.push("Virtual machines run all month: right-sizing and reservations are the main savings");
  if (input.availability === "critical") profile.push("A second active region can roughly double the infrastructure that runs all the time");
  if (input.availability === "high") profile.push("Zone redundancy adds replicas for databases and compute; budget for them");
  profile.push("Data transfer out of the cloud and log ingestion are the costs teams most often forget");
  return { profile, drivers };
}

export function makeRisks(input, components, kb) {
  const r = [];
  const w = kb.workloads.find((x) => x.id === input.workload);
  r.push("Confirm the availability target with the business owner: it drives cost more than any other answer.");
  if (input.compliance.length) r.push("This design lists controls, not certification: confirm scope and evidence with your compliance team.");
  if (input.compliance.includes("pci")) r.push("Decide early whether card data ever touches your systems; a hosted payment page keeps you out of most PCI DSS scope.");
  if (input.ai || w.id === "ai-feature") r.push("AI features need their own design for grounding, evaluation, guardrails and token cost: continue in the AI Solution Blueprint.");
  if (w.id === "migration") r.push("Unknown dependencies are the top migration risk: run discovery across a full business cycle, including month-end.");
  if (w.id === "iot" || input.audiences.includes("devices")) r.push("Device provisioning and firmware updates are hard to retrofit: design them before the pilot.");
  if (input.hosting === "kubernetes" && input.scale === "small") r.push("Kubernetes adds platform work that small applications rarely need.");
  if (input.hosting === "vms" && w.id !== "migration") r.push("Virtual machines mean patching operating systems: plan the modernization path.");
  if (input.geography === "global" && components.some((c) => c.id === "relational-db")) r.push("Global users with one write region see higher latency for writes: decide whether multi-region writes are worth the complexity.");
  if (input.availability === "critical" && input.priority === "cost") r.push("Mission-critical availability and lowest cost pull in opposite directions: agree which wins.");
  if (input.onprem) r.push("Hybrid links are a shared dependency: design for the link going down.");
  if (input.compliance.includes("residency") || input.compliance.includes("gdpr")) r.push("Check that every chosen service, including backups and logs, is available in your approved regions.");
  return r;
}

export function makePhases(input, components, kb) {
  const P = kb.providers[input.platform];
  return [
    { label: "Foundation", items: [`Landing zone with ${P.landingZone}`, "Identity, networking and policy guardrails", "CI/CD and infrastructure as code", "Budgets and tagging"] },
    { label: "Minimum viable product", items: ["The core user journey end to end in one environment", "Monitoring and alerts from day one", "Automated tests in the pipeline"] },
    { label: "Production readiness", items: ["Load test at peak", "Security review and threat model", input.availability === "standard" ? "Backup restore test" : "Restore test and failover drill", "Runbooks and on-call"] },
    { label: "Optimize", items: ["Review cost after 30 days of real usage", "Right-size and commit to steady capacity", "Feed lessons back into the design"] }
  ];
}

// ---------- the design ----------

export function design(rawInput, kb, now = new Date()) {
  const input = normalize(rawInput, kb);
  const w = kb.workloads.find((x) => x.id === input.workload);
  const caps = selectCapabilities(input, kb);
  const components = mapComponents(caps, input.platform, kb);
  const layers = kb.layers.map((l) => ({ ...l, color: LAYER_COLORS[l.id], components: components.filter((c) => c.layer === l.id) })).filter((l) => l.components.length);
  const ids = new Set(components.map((c) => c.id));
  const avoid = kb.retirements.filter((r) => r.provider === input.platform && ids.has(r.capability));
  return {
    meta: { tool: "azCloudOps Cloud Architecture Designer", version: TOOL_VERSION, dataVersion: kb.dataVersion, lastReviewed: kb.lastReviewed, created: now.toISOString().slice(0, 10), nextRelease: nextRelease(now) },
    title: input.name || w.label,
    input,
    workload: { id: w.id, label: w.label, pattern: w.pattern, flows: w.flows },
    provider: { id: input.platform, ...kb.providers[input.platform] },
    components,
    layers,
    decisions: makeDecisions(input, components, kb),
    availability: { id: input.availability, ...kb.availability[input.availability] },
    scale: SCALES[input.scale],
    controls: makeControls(input, components, kb),
    waf: makeWafReview(input, components, kb),
    cost: makeCost(input, components),
    risks: makeRisks(input, components, kb),
    phases: makePhases(input, components, kb),
    avoid,
    verifyCount: components.filter((c) => c.verify).length,
    aiHandoff: input.ai || w.id === "ai-feature",
    sources: kb.sources
  };
}

// ---------- releases ----------

// Quarterly releases ship on the first Tuesday of January, April, July and
// October. The first quarterly release after the 1.0.0 launch is April 6, 2027.
export const FIRST_QUARTERLY = "2027-04-06";
export function firstTuesday(year, month) {
  const d = new Date(Date.UTC(year, month, 1));
  const shift = (2 - d.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + shift));
}
export function nextRelease(from = new Date()) {
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const floor = new Date(FIRST_QUARTERLY + "T00:00:00Z");
  if (start < floor) return FIRST_QUARTERLY;
  for (let i = 0; i < 15; i++) {
    const y = start.getUTCFullYear() + Math.floor((start.getUTCMonth() + i) / 12);
    const m = (start.getUTCMonth() + i) % 12;
    if (m % 3 !== 0) continue;
    const t = firstTuesday(y, m);
    if (t > start) return t.toISOString().slice(0, 10);
  }
  return null;
}

// ---------- exports ----------

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function toSpec(d) {
  return {
    format: "azcloudops-architecture-spec/1",
    tool: d.meta.tool, version: d.meta.version, dataVersion: d.meta.dataVersion, created: d.meta.created,
    title: d.title, workload: d.workload.id, pattern: d.workload.pattern, platform: d.provider.id,
    answers: d.input,
    availability: { target: d.availability.target, rto: d.availability.rto, rpo: d.availability.rpo, topology: d.availability.topology },
    components: d.components.map((c) => ({ id: c.id, layer: c.layer, capability: c.label, service: c.service, verify: c.verify, why: c.reasons })),
    decisions: d.decisions.map((x) => ({ id: x.id, title: x.title, decision: x.decision })),
    controls: d.controls.map((c) => c.text),
    avoidForNewBuilds: d.avoid.map((a) => ({ name: a.name, status: a.status, replacement: a.replacement }))
  };
}

export function toADR(d) {
  return d.decisions.map((x, i) => [
    `# ADR ${String(i + 1).padStart(3, "0")}: ${x.title}`,
    "",
    `Status: Proposed  `,
    `Date: ${d.meta.created}  `,
    `Design: ${d.title} on ${d.provider.name}`,
    "",
    "## Context", "", x.context, "",
    "## Decision", "", x.decision, "",
    "## Alternatives considered", "", ...x.alternatives.map((a) => `- ${a}`), "",
    "## Consequences", "", ...x.consequences.map((a) => `- ${a}`), ""
  ].join("\n")).join("\n---\n\n");
}

export function toMarkdown(d) {
  const L = [];
  L.push(`# ${d.title}`, "");
  L.push(`${d.workload.pattern} on ${d.provider.name}. Generated by the ${d.meta.tool} ${d.meta.version} (data ${d.meta.dataVersion}, reviewed ${d.meta.lastReviewed}) on ${d.meta.created}.`, "");
  if (d.input.description) L.push("## Business use case", "", d.input.description, "");
  L.push("## Summary", "");
  L.push(`- Workload: ${d.workload.label}`, `- Users: ${d.input.audiences.join(", ") || "none selected"}; scale ${d.scale}`, `- Availability target: ${d.availability.target} (${d.availability.downtime}); recovery time ${d.availability.rto}; maximum data loss ${d.availability.rpo}`, `- Data sensitivity: ${d.input.sensitivity}${d.input.compliance.length ? `; compliance: ${d.input.compliance.join(", ")}` : ""}`, `- Hosting: ${d.input.hosting}; priority: ${d.input.priority}`, "");
  L.push("## How it works", "", ...d.workload.flows.map((f) => `- ${f}`), "");
  L.push("## Components", "", "| Layer | Capability | Service | Why |", "|---|---|---|---|");
  for (const l of d.layers) for (const c of l.components) L.push(`| ${l.label} | ${c.label} | ${c.service}${c.verify ? " (verify)" : ""} | ${c.reasons.join("; ")} |`);
  L.push("");
  const notes = d.components.filter((c) => c.note);
  if (notes.length) L.push("Notes:", "", ...notes.map((c) => `- ${c.service}: ${c.note}`), "");
  if (d.avoid.length) L.push("## Avoid for new builds", "", ...d.avoid.map((a) => `- ${a.name} (${a.status}): ${a.detail} Use ${a.replacement}. ${a.url}`), "");
  L.push("## Decisions", "");
  for (const x of d.decisions) L.push(`### ${x.title}`, "", `Decision: ${x.decision}`, "", `Context: ${x.context}`, "", "Alternatives:", ...x.alternatives.map((a) => `- ${a}`), "", "Consequences:", ...x.consequences.map((a) => `- ${a}`), "");
  L.push("## Security controls", "", ...d.controls.map((c) => `- ${c.text} (${c.ref})`), "");
  L.push(`## Well-Architected review`, "", `Checked against the ${d.provider.framework} (${d.provider.frameworkUrl}).`, "");
  for (const p of d.waf) L.push(`### ${p.label}`, "", ...p.items.map((i) => `- ${i}`), "");
  L.push("## Cost", "", ...d.cost.profile.map((p) => `- ${p}`), "", "| Component | Service | Cost driver | Lever |", "|---|---|---|---|", ...d.cost.drivers.map((c) => `| ${c.label} | ${c.service} | ${c.driver} | ${c.lever} |`), "");
  L.push("## Risks and open questions", "", ...d.risks.map((r) => `- ${r}`), "");
  L.push("## Delivery phases", "");
  d.phases.forEach((p, i) => L.push(`${i + 1}. ${p.label}: ${p.items.join("; ")}`));
  L.push("");
  if (d.aiHandoff) L.push("## AI feature", "", `Design the AI part in detail with the free AI Solution Blueprint: ${BLUEPRINT}`, "");
  L.push("## Before you build", "", `- ${d.verifyCount} service names are marked verify: confirm name, status and regional availability in the provider's documentation.`, "- This is a starting design, not a certified architecture. Review it with your architects, security and finance teams.", `- Suggest improvements: ${REPO}/issues/new/choose`, "");
  L.push("## Sources", "", ...d.sources.map((s) => `- ${s.title}: ${s.url}`), "");
  return L.join("\n");
}

export function toMermaid(d) {
  const q = (s) => String(s).replace(/"/g, "#quot;");
  const L = ["flowchart TB"];
  const aud = d.input.audiences.length ? d.input.audiences : ["users"];
  L.push(`  users(["${q(aud.map((a) => a[0].toUpperCase() + a.slice(1)).join(", "))}"])`);
  for (const l of d.layers) {
    L.push(`  subgraph ${l.id}["${q(l.label)}"]`);
    for (const c of l.components) L.push(`    ${c.id.replace(/-/g, "_")}["${q(c.label)}<br/>${q(c.service)}${c.verify ? " (verify)" : ""}"]`);
    L.push("  end");
  }
  const main = d.layers.filter((l) => !["security", "operations"].includes(l.id)).map((l) => l.id);
  if (main.length) L.push(`  users --> ${main[0]}`);
  for (let i = 1; i < main.length; i++) L.push(`  ${main[i - 1]} --> ${main[i]}`);
  const appLike = main.includes("app") ? "app" : main[0];
  if (appLike && d.layers.some((l) => l.id === "security")) L.push(`  ${appLike} -.- security`);
  if (appLike && d.layers.some((l) => l.id === "operations")) L.push(`  ${appLike} -.- operations`);
  return L.join("\n");
}

function wrap(text, max) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

export function toSVG(d) {
  const W = 1200, M = 32, sideW = 256, mainW = W - M * 2 - sideW - 24, sideX = M + mainW + 24;
  const cols = 4, gap = 12, bw = (mainW - gap * (cols - 1)) / cols;
  const out = [];
  const linesFor = (c, w) => wrap(c.service, Math.floor((w - 20) / 7.2));
  const heightFor = (c, w) => 34 + linesFor(c, w).length * 15 + 8;
  const box = (x, y0, w, h, c, color) => {
    let s = `<g><rect x="${x}" y="${y0}" width="${w}" height="${h}" rx="10" fill="#FFFFFF" stroke="#E1E8F3"/><rect x="${x}" y="${y0}" width="${w}" height="4" rx="2" fill="${color}"/>`;
    s += `<text x="${x + 12}" y="${y0 + 21}" font-size="11" fill="#4A5B75">${esc(c.label)}</text>`;
    linesFor(c, w).forEach((ln, i) => { s += `<text x="${x + 12}" y="${y0 + 39 + i * 15}" font-size="13" font-weight="600" fill="#1B2A41">${esc(ln)}</text>`; });
    if (c.verify) s += `<text x="${x + w - 10}" y="${y0 + 21}" font-size="10" font-weight="700" fill="#9A6A00" text-anchor="end">verify</text>`;
    return s + "</g>";
  };
  // Lay boxes out in rows; every row is as tall as its tallest box.
  const grid = (items, x0, y0, n, w, color) => {
    let y = y0;
    for (let r = 0; r < items.length; r += n) {
      const row = items.slice(r, r + n);
      const rh = Math.max(...row.map((c) => heightFor(c, w)));
      row.forEach((c, i) => out.push(box(x0 + i * (w + gap), y, w, rh, c, color)));
      y += rh + 10;
    }
    return y - 10;
  };
  let y = 104;
  const aud = d.input.audiences.length ? d.input.audiences : ["users"];
  let px = M;
  out.push(`<text x="${M}" y="${y - 10}" font-size="11" font-weight="700" fill="#2563C9" letter-spacing=".06em">WHO USES IT</text>`);
  for (const a of aud) {
    const label = a[0].toUpperCase() + a.slice(1);
    const pw = label.length * 8 + 32;
    out.push(`<rect x="${px}" y="${y}" width="${pw}" height="30" rx="15" fill="#2F6FD6"/><text x="${px + pw / 2}" y="${y + 20}" font-size="13" font-weight="700" fill="#FFFFFF" text-anchor="middle">${esc(label)}</text>`);
    px += pw + 8;
  }
  y += 30;
  const main = d.layers.filter((l) => !["security", "operations"].includes(l.id));
  const sideTop = y + 26;
  for (const l of main) {
    const ax = M + mainW / 2;
    out.push(`<path d="M${ax} ${y + 4} V${y + 20}" stroke="#4A86E8" stroke-width="2"/><path d="M${ax - 6} ${y + 14} L${ax} ${y + 22} L${ax + 6} ${y + 14}" fill="none" stroke="#4A86E8" stroke-width="2"/>`);
    y += 26;
    out.push(`<text x="${M}" y="${y + 12}" font-size="11" font-weight="700" fill="${l.color}" letter-spacing=".06em">${esc(l.label.toUpperCase())}</text>`);
    y = grid(l.components, M, y + 20, cols, bw, l.color);
  }
  const mainBottom = y;
  const sec = d.layers.find((l) => l.id === "security");
  if (sec) {
    const top = sideTop, sw = sideW - 24;
    const inner = sec.components.reduce((s, c) => s + heightFor(c, sw) + 8, 0);
    const h = Math.max(mainBottom - top, 34 + inner + 4);
    out.push(`<rect x="${sideX}" y="${top}" width="${sideW}" height="${h}" rx="12" fill="#F7F9FC" stroke="#E1E8F3"/>`);
    out.push(`<text x="${sideX + 14}" y="${top + 22}" font-size="11" font-weight="700" fill="#1B2A41" letter-spacing=".06em">IDENTITY AND SECURITY</text>`);
    let sy = top + 34;
    for (const c of sec.components) { const bh = heightFor(c, sw); out.push(box(sideX + 12, sy, sw, bh, c, "#1B2A41")); sy += bh + 8; }
    y = Math.max(mainBottom, top + h);
  }
  const ops = d.layers.find((l) => l.id === "operations");
  if (ops) {
    y += 28;
    const oc = 5, ow = (W - M * 2 - 24 - gap * (oc - 1)) / oc;
    const startIdx = out.length;
    const end = grid(ops.components, M + 12, y + 34, oc, ow, "#4A5B75");
    out.splice(startIdx, 0, `<rect x="${M}" y="${y}" width="${W - M * 2}" height="${end - y + 12}" rx="12" fill="#EEF4FD" stroke="#D5E2F7"/>`, `<text x="${M + 14}" y="${y + 22}" font-size="11" font-weight="700" fill="#2563C9" letter-spacing=".06em">OPERATIONS AND DELIVERY</text>`);
    y = end + 12;
  }
  y += 34;
  const H = Math.ceil(y);
  const head = [
    `<rect x="0" y="0" width="${W / 4}" height="6" fill="#4A86E8"/><rect x="${W / 4}" y="0" width="${W / 4}" height="6" fill="#DB4A3B"/><rect x="${W / 2}" y="0" width="${W / 4}" height="6" fill="#F4B63F"/><rect x="${(W * 3) / 4}" y="0" width="${W / 4}" height="6" fill="#4CA45A"/>`,
    `<text x="${M}" y="44" font-size="22" font-weight="700" fill="#1B2A41">${esc(d.title)}</text>`,
    `<text x="${M}" y="66" font-size="13" fill="#4A5B75">${esc(`${d.workload.pattern} on ${d.provider.name} · ${d.availability.target} target · ${d.components.length} components`)}</text>`
  ];
  const foot = `<text x="${M}" y="${H - 14}" font-size="11" fill="#4A5B75">${esc(`azCloudOps Cloud Architecture Designer ${d.meta.version} · data ${d.meta.dataVersion} · names marked verify change often: confirm before you build`)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" role="img" aria-label="${esc(`Architecture diagram: ${d.title}`)}"><rect width="${W}" height="${H}" fill="#FFFFFF"/>${head.join("")}${out.join("")}${foot}</svg>`;
}

// ---------- feedback ----------

export function feedbackUrl({ d, kind = "feedback", comment = "", includeAnswers = false }) {
  const templates = { feedback: "feedback.yml", correction: "correction.yml", usecase: "use-case.yml" };
  const titles = { feedback: "Feedback: ", correction: "Correction: ", usecase: "New use case: " };
  const p = new URLSearchParams();
  p.set("template", templates[kind] || templates.feedback);
  p.set("title", titles[kind] + (comment ? comment.slice(0, 60) : d ? d.workload.label : ""));
  p.set("version", d ? `${d.meta.version} (data ${d.meta.dataVersion})` : TOOL_VERSION);
  if (d) p.set("context", `Workload: ${d.workload.id}; platform: ${d.provider.id}; hosting: ${d.input.hosting}; availability: ${d.input.availability}`);
  if (comment) p.set("details", comment);
  if (d && includeAnswers) {
    const { description, name, ...rest } = d.input;
    p.set("answers", JSON.stringify(rest));
  }
  return `${REPO}/issues/new?${p.toString()}`;
}

// ---------- data checks ----------

export function validateCatalog(kb) {
  const errors = [];
  const layers = new Set(kb.layers.map((l) => l.id));
  for (const [id, c] of Object.entries(kb.capabilities)) {
    if (!layers.has(c.layer)) errors.push(`${id}: unknown layer ${c.layer}`);
    for (const p of PLATFORMS) if (!c[p] || !c[p].name) errors.push(`${id}: missing ${p} name`);
  }
  for (const w of kb.workloads) {
    for (const c of w.core) if (!c.startsWith("@") && !kb.capabilities[c]) errors.push(`${w.id}: unknown capability ${c}`);
    if (!w.keywords.length) errors.push(`${w.id}: no keywords`);
  }
  for (const r of kb.retirements) if (!kb.capabilities[r.capability]) errors.push(`retirement ${r.name}: unknown capability ${r.capability}`);
  const text = JSON.stringify(kb);
  if (/\u2014/.test(text)) errors.push("catalog contains an em dash");
  return errors;
}
