import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../src/designer.js";

const kb = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url)));
const day = new Date("2026-12-29T12:00:00Z");

test("catalog is valid and complete for every platform", () => {
  assert.deepEqual(M.validateCatalog(kb), []);
});

test("every workload produces a design on every platform", () => {
  for (const w of kb.workloads) for (const platform of M.PLATFORMS) for (const hosting of ["managed", "kubernetes", "vms"]) {
    const d = M.design({ workload: w.id, platform, hosting }, kb, day);
    assert.ok(d.components.length >= 8, `${w.id} ${platform} ${hosting}`);
    assert.ok(d.decisions.some((x) => x.id === "hosting"));
    assert.ok(d.decisions.some((x) => x.id === "resilience"));
    assert.ok(d.waf.length === 6);
    for (const c of d.components) assert.notEqual(c.service, "No direct equivalent", `${w.id} ${platform} ${c.id}`);
  }
});

test("normalize rejects unknown values", () => {
  const i = M.normalize({ workload: "nope", platform: "mars", audiences: ["customers", "aliens"], compliance: ["pci", "x"], scale: "huge" }, kb);
  assert.equal(i.workload, "web-app");
  assert.equal(i.platform, "azure");
  assert.deepEqual(i.audiences, ["customers"]);
  assert.deepEqual(i.compliance, ["pci"]);
  assert.equal(i.scale, "medium");
});

test("reading a description suggests the workload and signals", () => {
  const a = M.analyzeText("Online store for customers in Europe with card checkout and Black Friday peaks; orders sync to SAP on-premises.", kb);
  assert.equal(a.workloads[0].id, "ecommerce");
  assert.ok(a.suggestions.compliance.includes("pci"));
  assert.ok(a.suggestions.compliance.includes("gdpr"));
  assert.equal(a.suggestions.traffic, "spiky");
  assert.equal(a.suggestions.onprem, true);
  const i = M.applyAnalysis(M.defaultInput(), a, kb);
  assert.equal(i.workload, "ecommerce");
  assert.equal(i.sensitivity, "regulated");
});

test("short keywords match whole words only", () => {
  const a = M.analyzeText("We maintain a paint shop and a rain gauge", kb);
  assert.ok(!a.suggestions.ai, "'ai' must not match inside 'maintain' or 'paint'");
});

test("retired or closed services never appear as recommendations", () => {
  const banned = ["App Runner", "Azure Cache for Redis", "Azure AD B2C", "IoT Central", "Front Door (classic)", "Timestream for LiveAnalytics", "IoT Analytics", "CodeCommit", "Spring Apps", "Cloud IoT Core"];
  for (const w of kb.workloads) for (const platform of M.PLATFORMS) {
    const d = M.design({ workload: w.id, platform, audiences: ["customers", "employees", "partners", "devices"], ai: true, onprem: true, saas: true }, kb, day);
    for (const c of d.components) for (const b of banned) assert.ok(!c.service.includes(b), `${c.service} contains ${b}`);
  }
});

test("avoid list warns about retired services for chosen capabilities", () => {
  const d = M.design({ workload: "ecommerce", platform: "aws" }, kb, day);
  assert.ok(d.avoid.some((a) => a.name === "AWS App Runner"));
  const az = M.design({ workload: "iot", platform: "azure", audiences: ["devices"] }, kb, day);
  assert.ok(az.avoid.some((a) => a.name === "Azure IoT Central"));
});

test("rules add the right components", () => {
  const has = (d, id) => d.components.some((c) => c.id === id);
  assert.ok(has(M.design({ workload: "internal-app", audiences: ["employees"] }, kb, day), "workforce-identity"));
  assert.ok(!has(M.design({ workload: "internal-app", audiences: ["employees"] }, kb, day), "customer-identity"));
  assert.ok(has(M.design({ workload: "web-app", onprem: true }, kb, day), "hybrid"));
  assert.ok(has(M.design({ workload: "web-app", ai: true }, kb, day), "ai-model"));
  assert.ok(has(M.design({ workload: "web-app", hosting: "kubernetes" }, kb, day), "kubernetes"));
  assert.ok(has(M.design({ workload: "web-app", hosting: "vms" }, kb, day), "load-balancer"));
  assert.ok(has(M.design({ workload: "web-app", compliance: ["gdpr"] }, kb, day), "data-governance"));
  assert.ok(M.design({ workload: "saas" }, kb, day).decisions.some((x) => x.id === "tenancy"));
  assert.ok(M.design({ workload: "web-app", ai: true }, kb, day).aiHandoff);
});

test("compliance and availability flow into controls and targets", () => {
  const d = M.design({ workload: "ecommerce", compliance: ["pci"], availability: "critical" }, kb, day);
  assert.ok(d.controls.some((c) => c.ref.includes("PCI DSS")));
  assert.equal(d.availability.target, "99.99%");
  assert.ok(d.risks.length >= 2);
});

test("quarterly releases land on the first Tuesday of Jan, Apr, Jul and Oct", () => {
  assert.equal(M.nextRelease(day), "2027-04-06");
  assert.equal(M.nextRelease(new Date("2027-04-06T00:00:00Z")), "2027-07-06");
  assert.equal(M.nextRelease(new Date("2027-03-10T00:00:00Z")), "2027-04-06");
  assert.equal(M.nextRelease(new Date("2027-06-30T00:00:00Z")), "2027-07-06");
  assert.equal(M.nextRelease(new Date("2027-07-10T00:00:00Z")), "2027-10-05");
  assert.equal(M.nextRelease(new Date("2027-10-05T00:00:00Z")), "2028-01-04");
  for (const t of ["2027-04-06", "2027-07-06", "2027-10-05", "2028-01-04"]) assert.equal(new Date(t + "T00:00:00Z").getUTCDay(), 2);
});

test("exports are complete and well formed", () => {
  const d = M.design({ name: "Shop <Test> & Co", workload: "ecommerce", platform: "gcp" }, kb, day);
  const md = M.toMarkdown(d);
  assert.match(md, /^# Shop <Test> & Co/);
  assert.match(md, /## Decisions/);
  const svg = M.toSVG(d);
  assert.match(svg, /^<svg /);
  assert.ok(svg.includes("Shop &lt;Test&gt; &amp; Co"));
  assert.ok(!svg.includes("<Test>"));
  const mm = M.toMermaid(d);
  assert.match(mm, /^flowchart TB/);
  assert.ok(mm.includes("subgraph data"));
  const spec = M.toSpec(d);
  assert.equal(spec.platform, "gcp");
  assert.ok(spec.components.length === d.components.length);
  assert.match(M.toADR(d), /# ADR 001: Application hosting/);
});

test("feedback links prefill the issue form and leave out free text unless asked", () => {
  const d = M.design({ name: "Secret project", description: "confidential plan", workload: "web-app" }, kb, day);
  const u = new URL(M.feedbackUrl({ d, comment: "Add Fly.io", includeAnswers: true }));
  assert.equal(u.origin + u.pathname, "https://github.com/azCloudOps/cloud-architecture-designer/issues/new");
  assert.equal(u.searchParams.get("template"), "feedback.yml");
  assert.equal(u.searchParams.get("details"), "Add Fly.io");
  assert.ok(!u.searchParams.get("answers").includes("Secret project"));
  assert.ok(!u.searchParams.get("answers").includes("confidential plan"));
  const u2 = new URL(M.feedbackUrl({ d, comment: "x" }));
  assert.equal(u2.searchParams.get("answers"), null);
});

test("no em dashes in generated text", () => {
  for (const w of kb.workloads) {
    const d = M.design({ workload: w.id, ai: true, compliance: ["pci", "hipaa", "gdpr", "soc2", "residency"] }, kb, day);
    assert.ok(!/\u2014/.test(M.toMarkdown(d) + M.toSVG(d)), w.id);
  }
});

test("picking a workload brings its typical answers", () => {
  const i = M.withWorkload(M.defaultInput(), "iot", kb);
  assert.deepEqual(i.audiences, ["devices"]);
  const m = M.withWorkload(M.defaultInput(), "migration", kb);
  assert.equal(m.hosting, "vms");
  assert.equal(m.onprem, true);
  const d = M.design(M.withWorkload({ ...M.defaultInput(), platform: "gcp" }, "iot", kb), kb, day);
  assert.match(d.decisions[0].decision, /event-driven functions on Cloud Run functions/);
});
