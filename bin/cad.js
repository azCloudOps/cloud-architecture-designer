#!/usr/bin/env node
// azCloudOps Cloud Architecture Designer: command line.
// Usage:
//   cloud-architecture-designer list
//   cloud-architecture-designer analyze "We run an online store with card payments..."
//   cloud-architecture-designer example ecommerce [--platform aws] > answers.json
//   cloud-architecture-designer design answers.json [--format md|json|adr|mermaid|svg] [--platform gcp]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../src/designer.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const kb = JSON.parse(readFileSync(join(root, "data/catalog.json"), "utf8"));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const [cmd, arg] = positional;

function help() {
  console.log(`azCloudOps Cloud Architecture Designer ${M.TOOL_VERSION} (data ${kb.dataVersion})

Commands:
  list                         Show the workloads you can design
  analyze "<description>"      Read a plain-language use case and print suggested answers (JSON)
  example <workload>           Print starter answers for a workload (JSON)
  design <answers.json>        Print the design

Options:
  --platform azure|aws|gcp|portable
  --format md|json|adr|mermaid|svg   (design only, default md)

Web version: ${M.SITE}`);
}

function out(d, format) {
  if (format === "json") return JSON.stringify(M.toSpec(d), null, 2);
  if (format === "adr") return M.toADR(d);
  if (format === "mermaid") return M.toMermaid(d);
  if (format === "svg") return M.toSVG(d);
  return M.toMarkdown(d);
}

try {
  if (!cmd || cmd === "help" || args.includes("--help")) help();
  else if (cmd === "list") for (const w of kb.workloads) console.log(`${w.id.padEnd(16)} ${w.label}`);
  else if (cmd === "analyze") {
    const a = M.analyzeText(arg || "", kb);
    const answers = M.applyAnalysis({ ...M.defaultInput(), description: arg || "", platform: flag("platform", "azure") }, a, kb);
    console.log(JSON.stringify({ suggestedWorkloads: a.workloads, evidence: a.evidence, answers }, null, 2));
  } else if (cmd === "example") {
    if (!kb.workloads.some((w) => w.id === arg)) throw new Error(`Unknown workload "${arg}". Run "list" to see them.`);
    console.log(JSON.stringify(M.withWorkload({ ...M.defaultInput(), platform: flag("platform", "azure") }, arg, kb), null, 2));
  } else if (cmd === "design") {
    if (!arg) throw new Error("Give the path to an answers file, for example: design answers.json");
    const answers = JSON.parse(readFileSync(arg, "utf8"));
    if (flag("platform")) answers.platform = flag("platform");
    console.log(out(M.design(answers, kb), flag("format", "md")));
  } else throw new Error(`Unknown command "${cmd}".`);
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
