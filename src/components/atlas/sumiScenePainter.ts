/**
 * Museum-Grade Canvas 2D Sumi-e Architectural Landmark & Project Feature Painter.
 *
 * Synthesizes traditional Chinese Shanshui layered ink-wash silhouettes, gradient-shaded
 * architectural linework, water reflections, botanical corner sprays, and rice-paper
 * diffusion (zero CSS blur) for both live visitor IP weather and project feature cards.
 */

import type { WeatherKind } from "../../data/projects";
import type { SumiLandmarkKind } from "../../lib/visitorWeather";
import { catmullRomSmooth, inkNoise, mulberry32, type Point2D } from "./sumiBranchEngine";

export type ProjectArtKind =
  | "gateway"
  | "mail"
  | "lighthouse"
  | "mesh"
  | "agents"
  | "companion"
  | "studio"
  | "vault";

export type SumiCardSceneSpec =
  | {
      mode: "visitor" | "hub";
      landmark: SumiLandmarkKind;
      weatherKind: WeatherKind;
    }
  | {
      mode: "project";
      artKind: ProjectArtKind;
      pinColor: "vermilion" | "cobalt" | "gold";
    };

export function getProjectArtKind(projectId: string): ProjectArtKind {
  switch (projectId) {
    case "mango-api":
    case "pan-router":
      return "gateway";
    case "one-mail":
      return "mail";
    case "little-lighthouse":
      return "lighthouse";
    case "mango-hub":
    case "cf-doh":
      return "mesh";
    case "agent-fleet":
    case "decidex":
    case "phone-playwright":
      return "agents";
    case "open-pet":
      return "companion";
    case "awesome-ui":
    case "one-image":
    case "one-video":
    case "mango-share":
      return "studio";
    case "2fa-hub":
    case "trader-hub":
    default:
      return "vault";
  }
}

/**
 * Fine architectural calligraphy hairline with gentle noise variation & tapered ends.
 */
function paintEtchedInkLine(
  ctx: CanvasRenderingContext2D,
  rawPts: readonly Point2D[],
  width: number,
  alpha: number,
  rgb = "28, 28, 26",
  taper = true
): void {
  const pts = catmullRomSmooth(rawPts, 4);
  if (pts.length < 2) return;
  const n = pts.length;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 1; i < n; i += 1) {
    const u = i / (n - 1);
    const env = taper ? 0.42 + 0.58 * Math.sin(u * Math.PI) : 1.0 - 0.18 * u;
    const g = 0.88 + 0.24 * inkNoise(u * 5.2, width + rgb.length);
    ctx.strokeStyle = `rgba(${rgb}, ${(alpha * Math.min(1, 0.78 + 0.22 * g)).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.55, width * env * g);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
    ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fills a closed polygon with directional watercolor ink wash + faint outer hairline.
 */
function paintInkWashPoly(
  ctx: CanvasRenderingContext2D,
  poly: readonly Point2D[],
  topAlpha: number,
  botAlpha: number,
  outlineAlpha = 0.25,
  rgb = "34, 34, 32"
): void {
  if (poly.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of poly) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  ctx.save();
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, minY, 0, Math.max(minY + 4, maxY));
  grad.addColorStop(0, `rgba(${rgb}, ${topAlpha.toFixed(3)})`);
  grad.addColorStop(0.75, `rgba(${rgb}, ${botAlpha.toFixed(3)})`);
  grad.addColorStop(1, `rgba(250, 248, 244, ${(botAlpha * 0.25).toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fill();

  if (outlineAlpha > 0.01) {
    ctx.strokeStyle = `rgba(${rgb}, ${outlineAlpha.toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Layered Chinese Shanshui distant mountains fading gently into warm paper.
 */
function paintMountainLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  horizonY = h * 0.86,
  darkness = 1.0
): void {
  const layers = [
    { baseY: horizonY - h * 0.14, amp: h * 0.14, alpha: 0.11 * darkness, startX: w * 0.28 },
    { baseY: horizonY - h * 0.07, amp: h * 0.11, alpha: 0.17 * darkness, startX: w * 0.36 },
    { baseY: horizonY, amp: h * 0.08, alpha: 0.24 * darkness, startX: w * 0.22 },
  ];

  layers.forEach((layer, idx) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(layer.startX, horizonY + 8);
    const steps = 28;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const x = layer.startX + t * (w + 6 - layer.startX);
      const ridge =
        inkNoise(t * (3.1 + idx * 1.1), seed + idx * 9.7) * 0.72 +
        Math.sin(t * Math.PI * 1.5 + idx) * 0.28;
      const y = layer.baseY - ridge * layer.amp * Math.min(1, t * 1.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 6, horizonY + 8);
    ctx.closePath();

    const grad = ctx.createLinearGradient(layer.startX, layer.baseY - layer.amp, w, horizonY + 6);
    grad.addColorStop(0, `rgba(74, 72, 68, ${(layer.alpha * 0.22).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(42, 41, 38, ${layer.alpha.toFixed(3)})`);
    grad.addColorStop(1, "rgba(250, 248, 244, 0.02)");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  });
}

function paintMistySkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  baseY: number
): void {
  const rng = mulberry32(seed);
  let x = w * 0.48;
  while (x < w - 10) {
    const bw = 6 + rng() * 9;
    const bh = 14 + rng() * 34;
    const grad = ctx.createLinearGradient(x, baseY - bh, x, baseY);
    grad.addColorStop(0, "rgba(68, 66, 62, 0.13)");
    grad.addColorStop(1, "rgba(250, 248, 244, 0.01)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, baseY - bh, bw - 1.5, bh);
    x += bw + 1.5;
  }
}

function paintWaterRipples(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number
): void {
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const ry = y + 3.5 + i * 3.8;
    const span = (x1 - x0) * (0.9 - i * 0.16);
    const sx = x0 + ((x1 - x0) - span) * 0.55;
    paintEtchedInkLine(ctx, [[sx, ry], [sx + span, ry]], 0.7, 0.24 - i * 0.04, "52, 52, 48", true);
  }
  ctx.restore();
}

function paintVermilionSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size = 10
): void {
  ctx.save();
  ctx.strokeStyle = "rgba(201, 59, 43, 0.72)";
  ctx.fillStyle = "rgba(201, 59, 43, 0.09)";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + size * 0.26, y + size * 0.34);
  ctx.lineTo(x + size * 0.74, y + size * 0.34);
  ctx.moveTo(x + size * 0.5, y + size * 0.2);
  ctx.lineTo(x + size * 0.5, y + size * 0.8);
  ctx.moveTo(x + size * 0.28, y + size * 0.66);
  ctx.lineTo(x + size * 0.72, y + size * 0.66);
  ctx.stroke();
  ctx.restore();
}

function paintSoftBottomFade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  startY: number
): void {
  const fade = ctx.createLinearGradient(0, startY, 0, h);
  fade.addColorStop(0, "rgba(253, 251, 247, 0)");
  fade.addColorStop(1, "rgba(253, 251, 247, 0.85)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, startY, w, h - startY);
}

/**
 * 1. TOKYO — Delicate Sumi-e Tokyo Tower + faint misty skyline + foreground pink sakura twig.
 */
function paintTokyoScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const botY = h * 0.88;
  paintMistySkyline(ctx, w, h, 3567, botY);

  const tx = w * 0.8;
  const topY = h * 0.21;
  const ht = botY - topY;

  // Delicate translucent watercolor core wash inside tower legs
  paintInkWashPoly(
    ctx,
    [
      [tx - 16, botY],
      [tx - 5, topY + ht * 0.36],
      [tx, topY + ht * 0.18],
      [tx + 5, topY + ht * 0.36],
      [tx + 16, botY],
    ],
    0.18,
    0.05,
    0,
    "46, 42, 40"
  );

  paintEtchedInkLine(ctx, [[tx, topY], [tx, topY + ht * 0.21]], 1.0, 0.75, "26, 25, 24", false);
  paintEtchedInkLine(
    ctx,
    [
      [tx - 16.5, botY],
      [tx - 9.5, topY + ht * 0.68],
      [tx - 5, topY + ht * 0.44],
      [tx - 2.6, topY + ht * 0.25],
      [tx, topY + ht * 0.18],
      [tx + 2.6, topY + ht * 0.25],
      [tx + 5, topY + ht * 0.44],
      [tx + 9.5, topY + ht * 0.68],
      [tx + 16.5, botY],
    ],
    1.1,
    0.72,
    "28, 27, 26",
    false
  );

  const deck1Y = topY + ht * 0.58;
  const deck2Y = topY + ht * 0.36;
  ctx.fillStyle = "rgba(32, 30, 29, 0.68)";
  ctx.fillRect(tx - 9, deck1Y - 1.5, 18, 3.4);
  ctx.fillRect(tx - 5, deck2Y - 1.2, 10, 2.6);

  ctx.strokeStyle = "rgba(182, 72, 56, 0.36)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(tx - 12.5, botY - 8);
  ctx.lineTo(tx + 8.5, deck1Y + 2);
  ctx.moveTo(tx + 12.5, botY - 8);
  ctx.lineTo(tx - 8.5, deck1Y + 2);
  ctx.moveTo(tx - 7.5, deck1Y - 2);
  ctx.lineTo(tx + 4.5, deck2Y + 1.5);
  ctx.moveTo(tx + 7.5, deck1Y - 2);
  ctx.lineTo(tx - 4.5, deck2Y + 1.5);
  ctx.stroke();

  // Foreground Sakura twig & soft watercolor blossoms
  paintEtchedInkLine(
    ctx,
    [
      [w + 4, h * 0.71],
      [w * 0.85, h * 0.77],
      [w * 0.7, h * 0.82],
      [w * 0.56, h * 0.84],
    ],
    1.6,
    0.58,
    "56, 48, 48",
    true
  );

  const blossoms: [number, number, number, number][] = [
    [w * 0.61, h * 0.81, 4.4, 0.74],
    [w * 0.66, h * 0.76, 5.0, 0.64],
    [w * 0.72, h * 0.81, 4.8, 0.78],
    [w * 0.77, h * 0.74, 5.2, 0.6],
    [w * 0.83, h * 0.79, 4.8, 0.75],
    [w * 0.89, h * 0.73, 4.2, 0.64],
    [w * 0.94, h * 0.76, 3.8, 0.52],
  ];
  for (const [bx, by, br, ba] of blossoms) {
    const rg = ctx.createRadialGradient(bx, by, 0.4, bx, by, br);
    rg.addColorStop(0, `rgba(214, 128, 146, ${ba.toFixed(2)})`);
    rg.addColorStop(0.65, `rgba(232, 168, 182, ${(ba * 0.72).toFixed(2)})`);
    rg.addColorStop(1, "rgba(244, 212, 220, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 2. SHANGHAI — Pudong misty ink skyline + shaded Oriental Pearl + Huangpu river reflection.
 */
function paintShanghaiScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMistySkyline(ctx, w, h, 3123, botY);
  const px = w * 0.78;
  const topY = h * 0.16;
  const ht = botY - topY;

  paintEtchedInkLine(ctx, [[px, topY], [px, topY + ht * 0.22]], 0.95, 0.8, "26, 26, 24", false);
  paintEtchedInkLine(ctx, [[px - 4.5, botY], [px - 2.6, topY + ht * 0.23]], 1.0, 0.68, "28, 28, 26", false);
  paintEtchedInkLine(ctx, [[px + 4.5, botY], [px + 2.6, topY + ht * 0.23]], 1.0, 0.68, "28, 28, 26", false);
  paintEtchedInkLine(ctx, [[px - 14, botY], [px - 6, topY + ht * 0.68]], 1.05, 0.62, "28, 28, 26", false);
  paintEtchedInkLine(ctx, [[px + 14, botY], [px + 6, topY + ht * 0.68]], 1.05, 0.62, "28, 28, 26", false);

  for (const [ry, rr] of [
    [topY + ht * 0.27, 3.6],
    [topY + ht * 0.43, 5.4],
    [topY + ht * 0.67, 8.2],
  ]) {
    const g = ctx.createRadialGradient(px - rr * 0.28, ry - rr * 0.28, 0.5, px, ry, rr);
    g.addColorStop(0, "rgba(252, 250, 246, 0.95)");
    g.addColorStop(0.68, "rgba(96, 94, 90, 0.62)");
    g.addColorStop(1, "rgba(22, 22, 20, 0.85)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, ry, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  paintWaterRipples(ctx, w * 0.52, w * 0.96, botY);
}

/**
 * 3. SINGAPORE — Layered watercolor Marina Bay Sands towers, curved SkyPark hull, ArtScience lotus & bay Supertrees.
 */
function paintSingaporeScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMountainLayers(ctx, w, h, 1038, botY, 0.55);

  const bx = w * 0.77;
  const deckY = h * 0.43;

  // Triple slanted architectural towers with tapered inner shading (fine ink calligraphy, NOT thick markers)
  for (const dx of [-15, 0, 15]) {
    const tx = bx + dx;
    paintInkWashPoly(
      ctx,
      [
        [tx - 3.6, botY],
        [tx - 2.6, deckY + 2],
        [tx + 3.2, deckY + 2],
        [tx + 4.4, botY],
      ],
      0.56,
      0.18,
      0.42,
      "30, 30, 28"
    );
    // Subtle vertical glass window Etch
    paintEtchedInkLine(ctx, [[tx + 0.4, deckY + 4], [tx + 0.6, botY - 4]], 0.6, 0.35, "250, 248, 244", false);
  }

  // Graceful sweeping SkyPark cantilever hull crowning the 3 towers
  paintInkWashPoly(
    ctx,
    [
      [bx - 27, deckY + 3],
      [bx - 4, deckY - 1],
      [bx + 26, deckY - 6],
      [bx + 29, deckY - 1.5],
      [bx + 2, deckY + 3.5],
      [bx - 24, deckY + 5.5],
    ],
    0.78,
    0.58,
    0.55,
    "22, 22, 20"
  );

  // Iconic ArtScience lotus flower silhouette on harbor foreground left
  const lx = w * 0.57;
  for (const [ang, len] of [
    [-0.48, 12],
    [-0.18, 14],
    [0.14, 14],
    [0.45, 11],
  ]) {
    paintInkWashPoly(
      ctx,
      [
        [lx, botY],
        [lx + Math.sin(ang) * len - 2.4, botY - Math.cos(ang) * len],
        [lx + Math.sin(ang) * len + 2.4, botY - Math.cos(ang) * len],
      ],
      0.54,
      0.24,
      0.38,
      "34, 34, 32"
    );
  }

  // Delicate Supertree dome filigree nestled to the right
  const sx = w * 0.93;
  const sy = h * 0.61;
  paintInkWashPoly(
    ctx,
    [
      [sx - 8, sy],
      [sx - 1.8, sy + 5],
      [sx - 2.4, botY],
      [sx + 2.4, botY],
      [sx + 1.8, sy + 5],
      [sx + 8, sy],
    ],
    0.48,
    0.16,
    0.34,
    "44, 44, 42"
  );

  paintWaterRipples(ctx, w * 0.48, w * 0.98, botY);
}

/**
 * 4. HONG KONG — Dramatic layered Victoria Peak hills & faceted Bank of China ink geometry.
 */
function paintHongKongScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMountainLayers(ctx, w, h, 2231, botY, 1.0);
  const hx = w * 0.78;
  const topY = h * 0.2;

  paintInkWashPoly(
    ctx,
    [
      [hx - 11, botY],
      [hx - 11, h * 0.42],
      [hx, h * 0.31],
      [hx + 11, h * 0.42],
      [hx + 11, botY],
    ],
    0.58,
    0.16,
    0.45,
    "28, 28, 26"
  );
  paintEtchedInkLine(ctx, [[hx - 2, topY], [hx - 2, h * 0.32]], 0.85, 0.72, "20, 20, 18", false);
  paintEtchedInkLine(ctx, [[hx + 2, topY + 4], [hx + 2, h * 0.33]], 0.85, 0.72, "20, 20, 18", false);
  paintEtchedInkLine(ctx, [[hx - 11, h * 0.64], [hx + 11, h * 0.42]], 0.85, 0.56, "250, 248, 244", false);
  paintEtchedInkLine(ctx, [[hx + 11, h * 0.64], [hx - 11, h * 0.42]], 0.85, 0.56, "250, 248, 244", false);
  paintWaterRipples(ctx, w * 0.52, w * 0.96, botY);
}

/**
 * 5. BEIJING — Traditional Chinese double-eave upturned pagoda/pavilion in fine brush wash.
 */
function paintBeijingScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMountainLayers(ctx, w, h, 3991, botY, 0.7);
  const cx = w * 0.78;

  // Curved upturned roof polygons
  paintInkWashPoly(
    ctx,
    [
      [cx, h * 0.34],
      [cx + 15, h * 0.48],
      [cx - 15, h * 0.48],
    ],
    0.72,
    0.52,
    0.55,
    "24, 24, 22"
  );
  paintInkWashPoly(
    ctx,
    [
      [cx, h * 0.48],
      [cx + 22, h * 0.61],
      [cx - 22, h * 0.61],
    ],
    0.68,
    0.48,
    0.5,
    "24, 24, 22"
  );
  // Subtle vermilion timber colonnade
  for (const dx of [-11, -3.5, 3.5, 11]) {
    paintEtchedInkLine(ctx, [[cx + dx, h * 0.61], [cx + dx, botY]], 1.4, 0.64, "132, 46, 36", false);
  }
  paintVermilionSeal(ctx, w - 22, h * 0.4, 8.5);
}

/**
 * 6. FRANKFURT — Refined Main skyline silhouettes & slender Gothic Dom spire.
 */
function paintFrankfurtScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMistySkyline(ctx, w, h, 5011, botY);
  const fx = w * 0.77;
  paintInkWashPoly(
    ctx,
    [
      [fx - 9, botY],
      [fx - 9, h * 0.34],
      [fx + 9, h * 0.28],
      [fx + 9, botY],
    ],
    0.56,
    0.16,
    0.42,
    "30, 30, 28"
  );
  paintEtchedInkLine(ctx, [[fx + 1, h * 0.19], [fx + 1, h * 0.29]], 0.9, 0.76, "22, 22, 20", false);
  paintInkWashPoly(
    ctx,
    [
      [fx - 22, botY],
      [fx - 22, h * 0.48],
      [fx - 12, h * 0.48],
      [fx - 12, botY],
    ],
    0.38,
    0.12,
    0.3,
    "42, 42, 40"
  );
  paintInkWashPoly(
    ctx,
    [
      [fx + 13, botY],
      [fx + 13, h * 0.44],
      [fx + 23, h * 0.49],
      [fx + 23, botY],
    ],
    0.42,
    0.14,
    0.32,
    "42, 42, 40"
  );
}

/**
 * 7. US-WEST — Golden Gate suspension towers & sweeping cables dissolving into Pacific ink fog.
 */
function paintUsWestScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMountainLayers(ctx, w, h, 4551, botY, 0.8);
  const t1 = w * 0.64;
  const t2 = w * 0.88;
  const roadY = botY - h * 0.14;
  const topY = h * 0.28;

  for (const tx of [t1, t2]) {
    paintEtchedInkLine(ctx, [[tx - 2, topY], [tx - 2, botY]], 1.4, 0.76, "112, 46, 36", false);
    paintEtchedInkLine(ctx, [[tx + 2, topY + 2], [tx + 2, botY]], 1.4, 0.68, "112, 46, 36", false);
    paintEtchedInkLine(ctx, [[tx - 3, topY + 8], [tx + 3, topY + 8]], 1.1, 0.65, "112, 46, 36", false);
  }
  paintEtchedInkLine(ctx, [[w * 0.46, roadY], [w * 0.96, roadY - 2]], 1.5, 0.72, "42, 40, 38", true);
  paintEtchedInkLine(
    ctx,
    [
      [w * 0.48, roadY - 10],
      [t1, topY],
      [(t1 + t2) * 0.5, roadY - 7],
      [t2, topY + 2],
      [w * 0.97, roadY - 8],
    ],
    0.95,
    0.66,
    "58, 42, 38",
    true
  );
  paintWaterRipples(ctx, w * 0.5, w * 0.96, botY);
}

/**
 * 8. SHANSHUI — Song-style hillside pavilion + stone arch bridge + scholar seal.
 */
function paintShanshuiScene(ctx: CanvasRenderingContext2D, w: number, h: number, botY: number): void {
  paintMountainLayers(ctx, w, h, 7788, botY, 1.0);
  const px = w * 0.78;
  paintInkWashPoly(
    ctx,
    [
      [px, h * 0.4],
      [px + 16, h * 0.53],
      [px - 16, h * 0.53],
    ],
    0.72,
    0.5,
    0.54,
    "24, 24, 22"
  );
  paintEtchedInkLine(ctx, [[px - 9, h * 0.53], [px - 9, botY - 8]], 1.1, 0.68, "28, 28, 26", false);
  paintEtchedInkLine(ctx, [[px + 9, h * 0.53], [px + 9, botY - 8]], 1.1, 0.68, "28, 28, 26", false);
  paintEtchedInkLine(ctx, [[w * 0.48, botY - 2], [w * 0.58, botY - 11], [w * 0.67, botY - 3]], 1.4, 0.62, "32, 32, 30", true);
  paintWaterRipples(ctx, w * 0.5, w * 0.96, botY);
  paintVermilionSeal(ctx, w - 22, h * 0.36, 9);
}

/**
 * Custom Project Feature Architectural & Symbolic Sumi-e Paintings (kept above footer strip).
 */
function paintProjectArtStatic(
  ctx: CanvasRenderingContext2D,
  artKind: ProjectArtKind,
  w: number,
  h: number
): void {
  const safeBotY = h * 0.76;

  if (artKind === "gateway") {
    paintMountainLayers(ctx, w, h, 101, safeBotY, 0.8);
    // Painterly Rainbow Arch Bridge (虹桥飞渡) spanning twin cliffs
    paintInkWashPoly(
      ctx,
      [
        [w * 0.48, safeBotY],
        [w * 0.6, h * 0.56],
        [w * 0.76, h * 0.52],
        [w * 0.94, safeBotY],
        [w * 0.89, safeBotY],
        [w * 0.75, h * 0.57],
        [w * 0.62, h * 0.6],
        [w * 0.53, safeBotY],
      ],
      0.72,
      0.34,
      0.42,
      "24, 24, 22"
    );
    paintVermilionSeal(ctx, w - 22, h * 0.34, 8.5);
  } else if (artKind === "mail") {
    paintMountainLayers(ctx, w, h, 202, safeBotY, 0.68);
    // Unfurling calligraphy scroll & messenger pavilion roof
    paintInkWashPoly(
      ctx,
      [
        [w * 0.62, h * 0.52],
        [w * 0.9, h * 0.44],
        [w * 0.92, h * 0.64],
        [w * 0.6, h * 0.72],
      ],
      0.24,
      0.12,
      0.38,
      "38, 38, 36"
    );
    paintVermilionSeal(ctx, w * 0.82, h * 0.58, 9);
  } else if (artKind === "lighthouse") {
    paintMountainLayers(ctx, w, h, 303, safeBotY, 0.86);
    const lx = w * 0.81;
    const topY = h * 0.25;
    // Craggy shaded coastal headland & filled striped stone lighthouse (kept clear of bottom text)
    paintInkWashPoly(
      ctx,
      [
        [lx - 8, safeBotY],
        [lx - 4.5, topY + 12],
        [lx + 4.5, topY + 12],
        [lx + 8, safeBotY],
      ],
      0.68,
      0.22,
      0.48,
      "24, 24, 22"
    );
    // Cupola lantern crown
    paintInkWashPoly(
      ctx,
      [
        [lx - 5.5, topY + 12],
        [lx, topY],
        [lx + 5.5, topY + 12],
      ],
      0.8,
      0.62,
      0.55,
      "22, 22, 20"
    );
    paintEtchedInkLine(ctx, [[lx - 6.5, topY + 12], [lx + 6.5, topY + 12]], 1.2, 0.72, "20, 20, 18", false);
    const lantern = ctx.createRadialGradient(lx, topY + 8, 1, lx, topY + 8, 15);
    lantern.addColorStop(0, "rgba(232, 174, 68, 0.78)");
    lantern.addColorStop(1, "rgba(232, 174, 68, 0)");
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(lx, topY + 8, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (artKind === "mesh") {
    paintMountainLayers(ctx, w, h, 404, safeBotY, 0.88);
    const nodes: Point2D[] = [
      [w * 0.56, h * 0.56],
      [w * 0.71, h * 0.39],
      [w * 0.87, h * 0.48],
      [w * 0.78, h * 0.65],
    ];
    for (let i = 0; i < nodes.length - 1; i += 1) {
      paintEtchedInkLine(ctx, [nodes[i], nodes[i + 1]], 1.0, 0.58, "152, 114, 58", true);
    }
    for (const [nx, ny] of nodes) {
      paintEtchedInkLine(ctx, [[nx, ny], [nx, safeBotY]], 0.95, 0.44, "28, 28, 26", false);
      ctx.fillStyle = "rgba(201, 59, 43, 0.82)";
      ctx.beginPath();
      ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (artKind === "agents") {
    paintMountainLayers(ctx, w, h, 505, safeBotY, 0.75);
    const cx = w * 0.79;
    const cy = h * 0.52;
    paintInkWashPoly(
      ctx,
      [
        [cx - 8, safeBotY],
        [cx, h * 0.34],
        [cx + 8, safeBotY],
      ],
      0.58,
      0.18,
      0.42,
      "28, 28, 26"
    );
    ctx.save();
    ctx.strokeStyle = "rgba(38, 36, 34, 0.38)";
    ctx.lineWidth = 0.95;
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(0.72);
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (artKind === "companion") {
    paintMountainLayers(ctx, w, h, 606, safeBotY, 0.62);
    const gx = w * 0.78;
    const gy = h * 0.55;
    ctx.save();
    ctx.strokeStyle = "rgba(28, 28, 26, 0.68)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(gx, gy, 21, Math.PI * 0.82, Math.PI * 2.18);
    ctx.stroke();
    ctx.restore();
    paintEtchedInkLine(ctx, [[w * 0.56, safeBotY], [w * 0.95, safeBotY]], 1.2, 0.45, "28, 28, 26", true);
  } else if (artKind === "studio") {
    paintMountainLayers(ctx, w, h, 707, safeBotY, 0.62);
    paintInkWashPoly(
      ctx,
      [
        [w * 0.63, h * 0.34],
        [w * 0.82, h * 0.34],
        [w * 0.82, h * 0.66],
        [w * 0.63, h * 0.66],
      ],
      0.16,
      0.08,
      0.38,
      "34, 34, 32"
    );
    paintInkWashPoly(
      ctx,
      [
        [w * 0.72, h * 0.42],
        [w * 0.9, h * 0.42],
        [w * 0.9, h * 0.72],
        [w * 0.72, h * 0.72],
      ],
      0.24,
      0.1,
      0.44,
      "28, 28, 26"
    );
    paintVermilionSeal(ctx, w * 0.86, h * 0.32, 8.5);
  } else {
    // "vault"
    paintMountainLayers(ctx, w, h, 808, safeBotY, 0.86);
    paintEtchedInkLine(
      ctx,
      [
        [w * 0.48, safeBotY - 4],
        [w * 0.6, h * 0.62],
        [w * 0.72, h * 0.65],
        [w * 0.86, h * 0.36],
      ],
      2.0,
      0.72,
      "24, 24, 22",
      true
    );
    paintInkWashPoly(
      ctx,
      [
        [w * 0.82, safeBotY],
        [w * 0.86, h * 0.36],
        [w * 0.9, safeBotY],
      ],
      0.48,
      0.14,
      0.32,
      "28, 28, 26"
    );
    paintVermilionSeal(ctx, w - 22, h * 0.3, 9);
  }

  paintSoftBottomFade(ctx, w, h, h * 0.72);
}

/**
 * Bakes the static Sumi-e landmark or project miniature scene onto an offscreen canvas.
 */
export function bakeStaticSceneCanvas(
  spec: SumiCardSceneSpec,
  width: number,
  height: number,
  dpr = 1
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);

  if (spec.mode === "project") {
    paintProjectArtStatic(ctx, spec.artKind, width, height);
    return canvas;
  }

  const botY = spec.mode === "hub" ? height * 0.72 : height * 0.87;

  switch (spec.landmark) {
    case "tokyo":
      paintTokyoScene(ctx, width, height);
      break;
    case "shanghai":
      paintShanghaiScene(ctx, width, height, botY);
      break;
    case "singapore":
      paintSingaporeScene(ctx, width, height, botY);
      break;
    case "hong-kong":
      paintHongKongScene(ctx, width, height, botY);
      break;
    case "beijing":
      paintBeijingScene(ctx, width, height, botY);
      break;
    case "frankfurt":
      paintFrankfurtScene(ctx, width, height, botY);
      break;
    case "us-west":
      paintUsWestScene(ctx, width, height, botY);
      break;
    case "shanshui":
    default:
      paintShanshuiScene(ctx, width, height, botY);
      break;
  }

  if (spec.mode === "hub") {
    paintSoftBottomFade(ctx, width, height, height * 0.68);
  }

  return canvas;
}

/**
 * Composites lightweight 30 FPS atmospheric mist, rain, petals, or golden sparks.
 */
export function paintAnimatedSceneOverlay(
  ctx: CanvasRenderingContext2D,
  spec: SumiCardSceneSpec,
  width: number,
  height: number,
  timeSec: number
): void {
  if (spec.mode !== "project") {
    if (spec.landmark === "tokyo") {
      for (let i = 0; i < 4; i += 1) {
        const cycle = (timeSec * 0.14 + i * 0.25) % 1;
        const px = width * 0.94 - cycle * width * 0.44 + Math.sin(timeSec * 1.4 + i) * 6;
        const py = height * (0.45 + i * 0.08) + cycle * 28;
        const alpha = Math.sin(cycle * Math.PI) * 0.72;
        if (alpha <= 0.03) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(timeSec * 0.9 + i);
        ctx.fillStyle = `rgba(226, 152, 168, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.0, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (spec.weatherKind === "rain") {
      ctx.strokeStyle = "rgba(74, 78, 84, 0.24)";
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 12; i += 1) {
        const fall = (timeSec * 1.2 + i * 0.17) % 1;
        const rx = width * (0.48 + ((i * 37) % 48) / 100) - fall * 10;
        const ry = height * 0.18 + fall * height * 0.64;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3.5, ry + 11);
        ctx.stroke();
      }
    } else if (spec.weatherKind === "mist" || spec.weatherKind === "cloudy") {
      for (let m = 0; m < 2; m += 1) {
        const drift = Math.sin(timeSec * 0.35 + m * 2.1) * 12;
        const mx = width * (0.64 + m * 0.15) + drift;
        const my = height * (0.58 + m * 0.14);
        const g = ctx.createRadialGradient(mx, my, 2, mx, my, 34);
        g.addColorStop(0, "rgba(250, 248, 244, 0.32)");
        g.addColorStop(1, "rgba(250, 248, 244, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(mx, my, 34, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let d = 0; d < 4; d += 1) {
        const t = (timeSec * 0.18 + d * 0.25) % 1;
        const dx = width * (0.58 + d * 0.08) + Math.cos(timeSec + d) * 7;
        const dy = height * (0.72 - t * 0.38);
        const a = Math.sin(t * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(208, 148, 56, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (spec.artKind === "lighthouse") {
    const lx = width * 0.81;
    const ly = height * 0.25 + 8;
    const sweep = -0.35 + Math.sin(timeSec * 0.85) * 0.42;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(sweep);
    const beam = ctx.createLinearGradient(0, 0, -82, 0);
    beam.addColorStop(0, "rgba(225, 166, 62, 0.24)");
    beam.addColorStop(1, "rgba(225, 166, 62, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-84, -14);
    ctx.lineTo(-84, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (spec.artKind === "mail") {
    for (let g = 0; g < 3; g += 1) {
      const cycle = (timeSec * 0.12 + g * 0.18) % 1;
      const gx = width * 0.92 - cycle * width * 0.44;
      const gy = height * (0.32 + g * 0.08) - Math.sin(cycle * Math.PI) * 9;
      const flap = Math.sin(timeSec * 4.5 + g) * 2.0;
      const a = Math.sin(cycle * Math.PI) * 0.72;
      ctx.strokeStyle = `rgba(28, 28, 26, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(gx - 5, gy + flap);
      ctx.quadraticCurveTo(gx - 2, gy - 2, gx, gy);
      ctx.quadraticCurveTo(gx + 2, gy - 2, gx + 5, gy + flap);
      ctx.stroke();
    }
    return;
  }

  for (let s = 0; s < 5; s += 1) {
    const t = (timeSec * 0.32 + s * 0.2) % 1;
    const sx = width * (0.52 + t * 0.38);
    const sy = height * (0.68 - Math.sin(t * Math.PI) * 0.24);
    const a = Math.sin(t * Math.PI) * 0.78;
    ctx.fillStyle = `rgba(210, 152, 58, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.75, 0, Math.PI * 2);
    ctx.fill();
  }
}
