// Builds the Cloud Architecture Designer into dist/ for GitHub Pages: one
// self-contained HTML page (styles, fonts, data and code inlined), plus icons,
// the social preview card and a standalone copy for offline use.
// No dependencies.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const safe = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const SITE = "https://azcloudops.github.io/cloud-architecture-designer/";

export function moduleAsScript(src, globalName) {
  const names = [...src.matchAll(/^export\s+(?:const|function)\s+([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
  return `const ${globalName} = (function () {\n${src.replace(/^export\s+/gm, "")}\nreturn { ${names.join(", ")} };\n})();`;
}

function fonts() {
  return [400, 600, 700].map((w) => {
    const b64 = readFileSync(join(root, "site/shared", `ibm-plex-sans-latin-${w}-normal.woff2`)).toString("base64");
    return `@font-face{font-family:"IBM Plex Sans";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
  }).join("\n");
}

export function buildPage() {
  const kb = json("data/catalog.json");
  const version = json("package.json").version;
  const src = read("src/designer.js");
  if (!src.includes(`TOOL_VERSION = "${version}"`)) throw new Error(`package.json version ${version} does not match TOOL_VERSION in src/designer.js`);
  return read("site/shared/shell.html")
    .replaceAll("{{TITLE}}", "Cloud Architecture Designer: turn a business use case into a cloud architecture | azCloudOps")
    .replaceAll("{{DESC}}", "Free, private tool that turns a business use case into a cloud architecture on Azure, AWS, Google Cloud or open source: components, decisions, availability targets, security controls, Well-Architected review, cost drivers and risks.")
    .replaceAll("{{ROOT}}", "./")
    .replaceAll("{{URL}}", SITE)
    .replaceAll("{{OG_IMAGE}}", `${SITE}social/card.png`)
    .replaceAll("{{VERSION}}", `version ${version}`)
    .replaceAll("{{DATA}}", kb.dataVersion)
    .replace("{{FONTS}}", () => fonts())
    .replace("{{CSS}}", () => read("site/shared/brand.css"))
    .replace("{{BODY}}", () => read("site/body.html"))
    .replace("{{SCRIPTS}}", () => [`const CATALOG = ${safe(kb)};`, moduleAsScript(src, "Designer"), read("site/app.js")].map((s) => `<script>\n${s}\n</script>`).join("\n"));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(root, "dist");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, "icons"), { recursive: true });
  mkdirSync(join(out, "social"), { recursive: true });
  const html = buildPage();
  writeFileSync(join(out, "index.html"), html);
  writeFileSync(join(out, "cloud-architecture-designer.html"), html.replaceAll('href="./icons/', `href="${SITE}icons/`));
  writeFileSync(join(out, "404.html"), `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${SITE}"><title>Moved</title><a href="${SITE}">Cloud Architecture Designer</a>`);
  writeFileSync(join(out, "catalog.json"), read("data/catalog.json"));
  for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]) copyFileSync(join(root, "site/shared", f), join(out, "icons", f));
  if (existsSync(join(root, "site/social/card.png"))) copyFileSync(join(root, "site/social/card.png"), join(out, "social/card.png"));
  console.log(`Built dist/index.html (${Math.round(html.length / 1024)} KB)`);
}
