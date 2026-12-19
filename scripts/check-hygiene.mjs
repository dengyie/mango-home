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

// 4. Song-Dynasty Painted Watercolor Atlas + Lossless Real-DEM 3D Mountain Relief Guardrails
const bakeScript = path.join(ROOT_DIR, "scripts/bake-sumi-earth.py");
if (!fs.existsSync(bakeScript)) {
  console.error("[hygiene] Missing deterministic Sumi-e atlas compiler scripts/bake-sumi-earth.py");
  process.exit(1);
}
const watercolorAsset = path.join(ROOT_DIR, "public/textures/earth-sumi-watercolor.webp");
if (!fs.existsSync(watercolorAsset) || fs.statSync(watercolorAsset).size < 100_000) {
  console.error("[hygiene] Missing or corrupted public/textures/earth-sumi-watercolor.webp");
  process.exit(1);
}
const reliefAsset = path.join(ROOT_DIR, "public/textures/earth-sumi-relief.webp");
if (!fs.existsSync(reliefAsset) || fs.statSync(reliefAsset).size < 100_000) {
  console.error("[hygiene] Missing or corrupted lossless DEM relief public/textures/earth-sumi-relief.webp");
  process.exit(1);
}
const globeSceneSrc = fs.readFileSync(
  path.join(ROOT_DIR, "src/components/globe/LivingAtlasScene.tsx"),
  "utf8"
);
const earthFragMatch = globeSceneSrc.match(
  /const EARTH_SURFACE_FRAGMENT\s*=\s*\/\* glsl \*\/\s*`([\s\S]*?)`;/
);
if (
  !earthFragMatch ||
  !earthFragMatch[1].includes("uWatercolorTex") ||
  !earthFragMatch[1].includes("uReliefTex")
) {
  console.error("[hygiene] EARTH_SURFACE_FRAGMENT must sample both uWatercolorTex and uReliefTex.");
  process.exit(1);
}
if (/mix\s*\(\s*landCol\s*,\s*paperCol/.test(earthFragMatch[1])) {
  console.error("[hygiene] Regression blocked: never mix paperCol veil over continents.");
  process.exit(1);
}
if (
  !globeSceneSrc.includes("cloudMesh.visible = false") ||
  !globeSceneSrc.includes("auraMesh.visible = false") ||
  !globeSceneSrc.includes("mistPoints.visible = false") ||
  !globeSceneSrc.includes("landPoints.visible = sceneRevealed")
) {
  console.error(
    "[hygiene] Regression blocked: post-load full-sphere particle blankets (cloudMesh/auraMesh/mistPoints/landPoints) must stay disabled."
  );
  process.exit(1);
}

const ridgeDataAsset = path.join(ROOT_DIR, "src/components/globe/sumiRidgeData.ts");
if (!fs.existsSync(ridgeDataAsset) || fs.statSync(ridgeDataAsset).size < 20_000) {
  console.error("[hygiene] Missing or corrupted src/components/globe/sumiRidgeData.ts");
  process.exit(1);
}
if (
  !earthFragMatch[1].includes("gl_FragCoord.xy") ||
  !earthFragMatch[1].includes("fwidth(sdf)") ||
  !globeSceneSrc.includes("ridgeBrushMesh") ||
  !globeSceneSrc.includes("sumiParticlePoints") ||
  !globeSceneSrc.includes("zangLuMistMesh")
) {
  console.error("[hygiene] Route A invariants missing: requires screen-space paper (gl_FragCoord.xy), fwidth(sdf), ridgeBrushMesh, sumiParticlePoints, and zangLuMistMesh.");
  process.exit(1);
}

if (
  globeSceneSrc.includes("uTrailP0") ||
  globeSceneSrc.includes("uCursorStrength") ||
  globeSceneSrc.includes("cursorParallaxRef")
) {
  console.error("[hygiene] Regression blocked: mouse-move cursor trails/ghosting must stay disabled on the globe.");
  process.exit(1);
}

const indexHtmlSrc = fs.readFileSync(path.join(ROOT_DIR, "index.html"), "utf8");
const texUrlMatch = globeSceneSrc.match(/\/textures\/earth-sumi-watercolor\.webp(?:\?[^"']+)?/);
const reliefUrlMatch = globeSceneSrc.match(/\/textures\/earth-sumi-relief\.webp(?:\?[^"']+)?/);
if (
  !texUrlMatch ||
  !indexHtmlSrc.includes(texUrlMatch[0]) ||
  !reliefUrlMatch ||
  !indexHtmlSrc.includes(reliefUrlMatch[0])
) {
  console.error("[hygiene] index.html preload hrefs must match LivingAtlasScene.tsx watercolor & relief versioned URLs.");
  process.exit(1);
}

console.log(
  `[hygiene] OK (${tsxFiles.length} tsx files checked, 0 [#hex], 0 emojis, 0 forbidden items, Song watercolor + real-DEM relief invariants verified)`
);
