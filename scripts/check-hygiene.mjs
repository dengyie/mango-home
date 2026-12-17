import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function collectFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

// 1. Zero Tailwind arbitrary [#hex] color utilities across src/**/*.tsx
const tsxFiles = collectFiles(path.join(ROOT_DIR, "src"), [".tsx"]);
const hexUtilityRe = /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g;
const hexViolations = [];
for (const file of tsxFiles) {
  const content = fs.readFileSync(file, "utf8");
  const matches = content.match(hexUtilityRe);
  if (matches) {
    hexViolations.push(`${path.relative(ROOT_DIR, file)}: ${matches.join(", ")}`);
  }
}
if (hexViolations.length > 0) {
  console.error("[hygiene] Tailwind arbitrary [#hex] utilities found:\n" + hexViolations.join("\n"));
  process.exit(1);
}

// 2. Zero emojis in source data, components, pages, layout, README, and AGENTS.md
const emojiTargets = [
  ...collectFiles(path.join(ROOT_DIR, "src/data"), [".ts"]),
  ...collectFiles(path.join(ROOT_DIR, "src/components"), [".ts", ".tsx"]),
  ...collectFiles(path.join(ROOT_DIR, "src/pages"), [".tsx"]),
  ...collectFiles(path.join(ROOT_DIR, "src/layout"), [".tsx"]),
  path.join(ROOT_DIR, "README.md"),
  path.join(ROOT_DIR, "AGENTS.md"),
].filter((p) => fs.existsSync(p));
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const emojiHits = [];
for (const file of emojiTargets) {
  const content = fs.readFileSync(file, "utf8");
  if (emojiRe.test(content)) {
    emojiHits.push(path.relative(ROOT_DIR, file));
  }
}
if (emojiHits.length > 0) {
  console.error("[hygiene] Emoji characters found in:\n" + emojiHits.join("\n"));
  process.exit(1);
}

// 3. Zero retired projects or internal private mesh IPs in public project registry
const projectsSrc = fs.readFileSync(path.join(ROOT_DIR, "src/data/projects.ts"), "utf8");
const forbidden = [
  "10.144.144.",
  "Emby",
  "AgentPhone",
  "antigravity-manager",
  "game-auto-framework",
  "linuxdo-credit-monitor",
  "Cloady",
];
for (const token of forbidden) {
  if (projectsSrc.includes(token)) {
    console.error(`[hygiene] Forbidden token "${token}" found in src/data/projects.ts`);
    process.exit(1);
  }
}

// 4. Song-Dynasty Earth Shader & Deferred Layer Anti-Washout Guardrails
const globeSceneSrc = fs.readFileSync(
  path.join(ROOT_DIR, "src/components/globe/LivingAtlasScene.tsx"),
  "utf8"
);
const earthFragMatch = globeSceneSrc.match(
  /const EARTH_SURFACE_FRAGMENT\s*=\s*\/\* glsl \*\/\s*`([\s\S]*?)`;/
);
if (!earthFragMatch) {
  console.error("[hygiene] Missing EARTH_SURFACE_FRAGMENT in LivingAtlasScene.tsx");
  process.exit(1);
}
const earthFrag = earthFragMatch[1];
if (/mix\s*\(\s*landCol\s*,\s*paperCol/.test(earthFrag) || /flyingWhite|xuanClear/.test(earthFrag)) {
  console.error(
    "[hygiene] Regression blocked: EARTH_SURFACE_FRAGMENT must never mix paperCol/cloud veil over landCol (causes post-load gray continent washout)."
  );
  process.exit(1);
}
if (!earthFrag.includes("oceanAlpha * (1.0 - landMask)") && !earthFrag.includes("oceanAlpha * (1.0 - effectiveLandMask)")) {
  console.error(
    "[hygiene] Regression blocked: oceanAlpha cloud wisps must stay strictly masked by (1.0 - landMask)."
  );
  process.exit(1);
}
const mistVertMatch = globeSceneSrc.match(
  /const MIST_VERTEX_SHADER\s*=\s*\/\* glsl \*\/\s*`([\s\S]*?)`;/
);
if (!mistVertMatch || !mistVertMatch[1].includes("limbRim")) {
  console.error(
    "[hygiene] Regression blocked: MIST_VERTEX_SHADER must remain confined to grazing limbRim (zero front-hemisphere smoke blanket)."
  );
  process.exit(1);
}
if (
  !globeSceneSrc.includes("cloudMesh.visible = false") ||
  !globeSceneSrc.includes("auraMesh.visible = false") ||
  !globeSceneSrc.includes("mistPoints.visible = false") ||
  !globeSceneSrc.includes("landPoints.visible = false") ||
  !earthFrag.includes("absorbK")
) {
  console.error(
    "[hygiene] Regression blocked: post-load particle blankets (cloudMesh/auraMesh/mistPoints/landPoints) must stay disabled and Beer-Lambert warm tea-ink transmittance (absorbK) must be preserved."
  );
  process.exit(1);
}

console.log(
  `[hygiene] OK (${tsxFiles.length} tsx files checked, 0 [#hex], 0 emojis, 0 forbidden items, shader anti-washout invariants verified)`
);
