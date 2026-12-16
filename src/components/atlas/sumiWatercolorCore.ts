/**
 * Core Canvas 2D Generative Sumi-e Watercolor, Loaded Brush, Architectural Jiehwa,
 * and Xuan-Paper Grain Engine.
 *
 * Synthesizes open-source algorithms studied from:
 * - acamposuribe/p5.brush (MIT): Tyler Hobbs recursive midpoint polygon deformation
 *   & multi-layer translucent watercolor wash bleeding with capillary wet-rim pooling.
 * - 23ag1/ink-wash-painting-skill (MIT): arc-length noise brush profiles, two-tone
 *   loaded belly/tip ink distribution (点墨), ruled-line Jiehwa (界画), and Xuan
 *   mulberry fiber grain.
 * - LingDong-/shan-shui-inf (MIT): deterministic noise modulation & atmospheric voids.
 */

export type Point2D = [number, number];

export function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOISE_PERM = (() => {
  const r = mulberry32(12345);
  return Float32Array.from({ length: 1024 }, () => r());
})();

function permCell(i: number, j: number): number {
  return NOISE_PERM[(((i * 374761393) ^ (j * 668265263)) >>> 0) % 1024];
}

export function inkNoise(x: number, y = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = permCell(xi, yi);
  const b = permCell(xi + 1, yi);
  const c = permCell(xi, yi + 1);
  const d = permCell(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbmNoise(x: number, y = 0, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    value += inkNoise(x * freq + i * 13.7, y * freq - i * 7.3) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return norm > 0 ? value / norm : 0.5;
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / Math.max(1e-5, b - a)));
  return t * t * (3 - 2 * t);
}

export function catmullRomSmooth(
  pts: readonly Point2D[],
  subdivisions = 6
): Point2D[] {
  if (pts.length <= 2) return pts.map((p) => [p[0], p[1]]);
  const out: Point2D[] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    for (let s = 0; s < subdivisions; s += 1) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  const last = pts[pts.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

export function computeArcLengths(pts: readonly Point2D[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i += 1) {
    if (i > 0) {
      acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    out.push(acc);
  }
  return out;
}

const MAX_DEFORM_VERTS = 220;

/**
 * Recursive midpoint polygon deformation (Tyler Hobbs / p5.brush watercolor bleed).
 * Eliminates straight digital vector edges while honoring a strict vertex budget.
 */
export function deformPolygon(
  pts: readonly Point2D[],
  bleedPx: number,
  iterations: number,
  rng: () => number,
  edgeWeights?: readonly number[]
): Point2D[] {
  if (pts.length < 3 || iterations <= 0 || bleedPx <= 0.02) {
    return pts.map((p) => [p[0], p[1]]);
  }

  let current: Point2D[] = pts.map((p) => [p[0], p[1]]);
  let weights: number[] = edgeWeights
    ? current.map((_, idx) => edgeWeights[idx] ?? 1)
    : current.map(() => 1);

  for (let iter = 0; iter < iterations; iter += 1) {
    if (current.length * 2 > MAX_DEFORM_VERTS) break;

    const next: Point2D[] = [];
    const nextW: number[] = [];
    const decay = Math.pow(0.62, iter);

    for (let i = 0; i < current.length; i += 1) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      const wa = weights[i] ?? 1;
      const wb = weights[(i + 1) % current.length] ?? 1;
      const wMid = 0.5 * (wa + wb);

      next.push(a);
      nextW.push(wa);

      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const edgeLen = Math.hypot(dx, dy);

      if (edgeLen < 0.75) {
        next.push([0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1])]);
        nextW.push(wMid);
        continue;
      }

      const tx = dx / edgeLen;
      const ty = dy / edgeLen;
      const nx = -ty;
      const ny = tx;

      // Approximate zero-mean Gaussian perturbation
      const gaussN = (rng() + rng() + rng() - 1.5) * 0.92;
      const gaussT = (rng() - 0.5) * 0.28;
      const maxDisp = Math.min(edgeLen * 0.42, bleedPx * decay * (0.45 + 0.55 * (edgeLen / (edgeLen + 12))));
      const alongShift = (0.5 + gaussT) * edgeLen;
      const perpShift = gaussN * maxDisp * wMid;

      next.push([
        a[0] + dx * (alongShift / edgeLen) + nx * perpShift,
        a[1] + dy * (alongShift / edgeLen) + ny * perpShift,
      ]);
      nextW.push(wMid);
    }

    current = next;
    weights = nextW;
  }

  return current;
}

function buildPolyPath(pts: readonly Point2D[]): Path2D {
  const path = new Path2D();
  for (let i = 0; i < pts.length; i += 1) {
    if (i === 0) path.moveTo(pts[i][0], pts[i][1]);
    else path.lineTo(pts[i][0], pts[i][1]);
  }
  path.closePath();
  return path;
}

export interface WatercolorWashOptions {
  rgb: string;
  alpha: number;
  bleedPx?: number;
  layers?: number;
  iterations?: number;
  seed: number;
  wetRim?: number;
  fadeTopY?: number;
  fadeBottomY?: number;
  gradTopAlphaRatio?: number;
  gradBotAlphaRatio?: number;
  edgeWeights?: readonly number[];
}

/**
 * Stacked translucent deformed washes producing authentic Xuan-paper pigment pooling
 * and capillary drying rims (破墨晕染 / 边浓中淡).
 */
export function paintWatercolorWash(
  ctx: CanvasRenderingContext2D,
  basePoly: readonly Point2D[],
  opts: WatercolorWashOptions
): void {
  if (basePoly.length < 3 || opts.alpha <= 0.004) return;

  const {
    rgb,
    alpha,
    bleedPx = 3.2,
    layers = 8,
    iterations = 2,
    seed,
    wetRim = 0.25,
    edgeWeights,
  } = opts;

  const rng = mulberry32(seed);
  const clampedLayers = Math.max(2, Math.min(18, Math.round(layers)));
  const corePoly = deformPolygon(
    basePoly,
    bleedPx * 0.52,
    Math.min(2, iterations),
    rng,
    edgeWeights
  );

  const effectiveLayers = Math.max(2, Math.min(8, clampedLayers));

  ctx.save();
  for (let l = 0; l < effectiveLayers; l += 1) {
    const spread = bleedPx * (0.45 + 0.7 * ((l + 1) / effectiveLayers));
    const washPoly = deformPolygon(
      corePoly,
      spread,
      iterations > 1 ? 1 : 0,
      rng
    );
    const layerAlpha = Math.max(
      0.04,
      Math.min(
        0.55,
        (alpha / Math.max(1.2, effectiveLayers * 0.66)) * (0.86 + rng() * 0.28)
      )
    );
    const p = buildPolyPath(washPoly);
    ctx.fillStyle = `rgba(${rgb}, ${layerAlpha.toFixed(3)})`;
    ctx.fill(p);
  }

  // Soft capillary wet-edge backrun (边浓中淡) — broken ragged perimeter, never a crisp CAD stroke
  if (wetRim > 0.02) {
    for (let rIdx = 0; rIdx < 2; rIdx += 1) {
      const rimPoly = deformPolygon(corePoly, bleedPx * 0.26, 1, rng);
      const rimPath = buildPolyPath(rimPoly);
      const rimAlpha = Math.min(0.32, Math.max(0.04, alpha * wetRim * (rIdx === 0 ? 0.24 : 0.14)));
      ctx.strokeStyle = `rgba(${rgb}, ${rimAlpha.toFixed(3)})`;
      ctx.lineWidth = rIdx === 0 ? 0.8 : 1.4;
      ctx.lineJoin = "round";
      ctx.stroke(rimPath);
    }
  }
  ctx.restore();
}

/**
 * Ragged watercolor mist / cloud belt (藏露) that dissolves bases without elliptical shapes.
 */
export function paintWetCloudMist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  opts: {
    rgb?: string;
    alpha?: number;
    tilt?: number;
    bleedPx?: number;
  } = {}
): void {
  const {
    rgb = "251, 249, 245",
    alpha = 0.56,
    tilt = -0.06,
    bleedPx = Math.max(3.5, ry * 0.52),
  } = opts;
  const rng = mulberry32(seed);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const pts: Point2D[] = [];
  const segs = 10;
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const modR = 0.72 + rng() * 0.52;
    const flatBottom = Math.sin(a) > 0 ? 0.76 : 1.05;
    const lx = Math.cos(a) * rx * modR;
    const ly = Math.sin(a) * ry * modR * flatBottom;
    pts.push([cx + lx * cosT - ly * sinT, cy + lx * sinT + ly * cosT]);
  }

  paintWatercolorWash(ctx, pts, {
    rgb,
    alpha,
    bleedPx,
    layers: 4,
    iterations: 2,
    seed: seed + 17,
    wetRim: 0.02,
  });
}

export interface LoadedBrushStrokeOptions {
  wid?: number;
  fun?: (t: number) => number;
  noi?: number;
  rgb?: string;
  alpha?: number;
  seed?: number;
  tip?: number;
  dry?: number;
  breakChance?: number;
}

/**
 * Loaded-brush stroke after 23ag1/ink-wash-painting-skill (dot-ink belly + side tip core + entry/exit pressure).
 */
export function paintLoadedBrushStroke(
  ctx: CanvasRenderingContext2D,
  rawPts: readonly Point2D[],
  opts: LoadedBrushStrokeOptions = {}
): void {
  const {
    wid = 2.4,
    fun = (t) => Math.sin(t * Math.PI),
    noi = 0.45,
    rgb = "24, 24, 22",
    alpha = 0.85,
    seed = 42,
    tip = 0.35,
    dry = 0.35,
    breakChance = 0,
  } = opts;

  const pts = catmullRomSmooth(rawPts, 5);
  const n = pts.length;
  if (n < 2) return;

  const rng = mulberry32(seed);
  const arcLens = computeArcLengths(pts);
  const totalLen = Math.max(1e-3, arcLens[n - 1]);

  const breakStart =
    breakChance > 0 && rng() < breakChance ? 0.25 + rng() * 0.48 : -1;
  const breakEnd = breakStart >= 0 ? breakStart + 0.04 + rng() * 0.045 : -1;

  const drawSubStroke = (startIdx: number, endIdx: number) => {
    if (endIdx - startIdx < 2) return;
    const subLen = Math.max(
      1e-3,
      arcLens[endIdx] - arcLens[startIdx]
    );
    const left: Point2D[] = [];
    const right: Point2D[] = [];
    const coreL: Point2D[] = [];
    const coreR: Point2D[] = [];

    for (let i = startIdx; i <= endIdx; i += 1) {
      const t = (arcLens[i] - arcLens[startIdx]) / subLen;
      const press =
        (t < 0.12 ? 0.58 + t * 3.5 : 1) *
        (1 - Math.pow(Math.max(0, t - 0.12) / 0.88, 2.2) * 0.62);
      const wBase = Math.max(0.45, wid * Math.max(0.18, fun(t)) * press);
      const nMod = 1 - noi * 0.45 + noi * 0.9 * inkNoise(arcLens[i] * 0.055, seed);
      const w = Math.max(0.4, wBase * nMod);

      const prevP = pts[Math.max(0, i - 1)];
      const nextP = pts[Math.min(n - 1, i + 1)];
      const normA = Math.atan2(nextP[1] - prevP[1], nextP[0] - prevP[0]) + Math.PI / 2;
      const ca = Math.cos(normA);
      const sa = Math.sin(normA);
      const [x, y] = pts[i];

      left.push([x + ca * (w * 0.5), y + sa * (w * 0.5)]);
      right.push([x - ca * (w * 0.5), y - sa * (w * 0.5)]);

      const tipOff = tip * w * 0.22;
      const cw = w * 0.52;
      coreL.push([x + ca * (tipOff + cw * 0.5), y + sa * (tipOff + cw * 0.5)]);
      coreR.push([x + ca * (tipOff - cw * 0.5), y + sa * (tipOff - cw * 0.5)]);
    }

    const [sx, sy] = pts[startIdx];
    const [ex, ey] = pts[endIdx];
    const buildHull = (l: Point2D[], r: Point2D[]) => {
      const p = new Path2D();
      p.moveTo(l[0][0], l[0][1]);
      for (let k = 1; k < l.length; k += 1) p.lineTo(l[k][0], l[k][1]);
      for (let k = r.length - 1; k >= 0; k -= 1) p.lineTo(r[k][0], r[k][1]);
      p.closePath();
      return p;
    };

    const makeGrad = (k: number) => {
      const gr = ctx.createLinearGradient(sx, sy, ex, ey);
      gr.addColorStop(0, `rgba(${rgb}, ${Math.min(1, alpha * k * 1.06).toFixed(3)})`);
      gr.addColorStop(0.14, `rgba(${rgb}, ${(alpha * k).toFixed(3)})`);
      gr.addColorStop(
        1,
        `rgba(${rgb}, ${Math.max(0.05, alpha * k * (1 - dry * 0.62)).toFixed(3)})`
      );
      return gr;
    };

    ctx.save();
    ctx.fillStyle = makeGrad(0.56);
    ctx.fill(buildHull(left, right));
    if (wid >= 1.15) {
      ctx.fillStyle = makeGrad(0.76);
      ctx.fill(buildHull(coreL, coreR));
    }
    ctx.restore();
  };

  if (breakStart < 0) {
    drawSubStroke(0, n - 1);
    return;
  }

  let cutStartIdx = -1;
  let cutEndIdx = -1;
  for (let i = 0; i < n; i += 1) {
    const u = arcLens[i] / totalLen;
    if (cutStartIdx < 0 && u >= breakStart) cutStartIdx = i;
    if (cutEndIdx < 0 && u >= breakEnd) cutEndIdx = i;
  }
  if (cutStartIdx > 2 && cutEndIdx > cutStartIdx && cutEndIdx < n - 3) {
    drawSubStroke(0, cutStartIdx);
    drawSubStroke(cutEndIdx, n - 1);
  } else {
    drawSubStroke(0, n - 1);
  }
}

export interface RuledInkLineOptions {
  width?: number;
  alpha?: number;
  rgb?: string;
  seed?: number;
  breakChance?: number;
  fadeBelowY?: number;
  subdivisions?: number;
  jitter?: number;
  taperEnds?: boolean;
}

/**
 * Architectural ruled brushwork (界画): delicate hand-drawn structural linework with
 * pressure swell, organic whisper-thin wobble, optional natural break (断笔), and mist attenuation.
 */
export function paintRuledInkLine(
  ctx: CanvasRenderingContext2D,
  rawPts: readonly Point2D[],
  opts: RuledInkLineOptions = {}
): void {
  const {
    width = 0.8,
    alpha = 0.72,
    rgb = "28, 27, 26",
    seed = 91,
    breakChance = 0.25,
    fadeBelowY,
    subdivisions = 4,
    jitter = 0.28,
    taperEnds = true,
  } = opts;

  const pts = catmullRomSmooth(rawPts, subdivisions);
  const n = pts.length;
  if (n < 2) return;

  const rng = mulberry32(seed);
  const arcLens = computeArcLengths(pts);
  const totalLen = Math.max(1e-3, arcLens[n - 1]);
  const breakU = rng() < breakChance ? 0.34 + rng() * 0.36 : -1;
  const breakSpan = 0.045;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 1; i < n; i += 1) {
    const u = arcLens[i] / totalLen;
    if (breakU >= 0 && u > breakU && u < breakU + breakSpan) continue;

    const pA = pts[i - 1];
    const pB = pts[i];
    const dx = pB[0] - pA[0];
    const dy = pB[1] - pA[1];
    const segLen = Math.hypot(dx, dy) || 1;
    const nx = -dy / segLen;
    const ny = dx / segLen;

    const wobA = (inkNoise(arcLens[i - 1] * 0.08, seed) - 0.5) * jitter;
    const wobB = (inkNoise(arcLens[i] * 0.08, seed) - 0.5) * jitter;

    const midY = 0.5 * (pA[1] + pB[1]);
    let mistFade = 1;
    if (fadeBelowY !== undefined && midY > fadeBelowY - 18) {
      mistFade = 1 - 0.85 * smoothstep(fadeBelowY - 18, fadeBelowY + 4, midY);
    }

    const endEnv = taperEnds
      ? 0.58 + 0.42 * Math.sin(u * Math.PI)
      : 0.96 - 0.16 * u;
    const pressMod = 0.84 + 0.32 * inkNoise(arcLens[i] * 0.06, seed + 5.1);
    const segAlpha = alpha * endEnv * mistFade * (0.76 + 0.24 * pressMod);
    if (segAlpha < 0.025) continue;

    ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.95, segAlpha).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.42, width * endEnv * pressMod);
    ctx.beginPath();
    ctx.moveTo(pA[0] + nx * wobA, pA[1] + ny * wobA);
    ctx.lineTo(pB[0] + nx * wobB, pB[1] + ny * wobB);
    ctx.stroke();
  }

  ctx.restore();
}

let cachedPaperTile: HTMLCanvasElement | null = null;

function getXuanPaperTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedPaperTile) return cachedPaperTile;

  const size = 128;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;

  const rng = mulberry32(4191);
  // Subtle long mulberry/bark fibers (Materials §1)
  tctx.lineCap = "round";
  for (let i = 0; i < 64; i += 1) {
    const x0 = rng() * size;
    const y0 = rng() * size;
    const a = inkNoise(x0 * 0.03, y0 * 0.03) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const len = 8 + rng() * 18;
    const cpx = x0 + Math.cos(a) * len * 0.5 + (rng() - 0.5) * 4;
    const cpy = y0 + Math.sin(a) * len * 0.5 + (rng() - 0.5) * 4;
    const x1 = x0 + Math.cos(a) * len;
    const y1 = y0 + Math.sin(a) * len;

    const isLight = rng() < 0.52;
    tctx.strokeStyle = isLight
      ? `rgba(255, 253, 248, ${(0.035 + rng() * 0.035).toFixed(3)})`
      : `rgba(128, 118, 102, ${(0.018 + rng() * 0.022).toFixed(3)})`;
    tctx.lineWidth = 0.5 + rng() * 0.55;
    tctx.beginPath();
    tctx.moveTo(x0, y0);
    tctx.quadraticCurveTo(cpx, cpy, x1, y1);
    tctx.stroke();
  }

  // Faint mineral Xuan-paper tooth dots
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    tctx.fillStyle =
      rng() < 0.5
        ? "rgba(116, 106, 92, 0.022)"
        : "rgba(255, 252, 245, 0.035)";
    tctx.fillRect(x, y, 1, 1);
  }

  cachedPaperTile = tile;
  return tile;
}

/**
 * Composites subtle tileable Xuan mulberry fiber grain across a painting canvas.
 */
export function paintXuanPaperGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity = 0.55
): void {
  const tile = getXuanPaperTile();
  if (!tile) return;

  ctx.save();
  ctx.globalAlpha = opacity;
  const pattern =
    typeof ctx.createPattern === "function"
      ? ctx.createPattern(tile, "repeat")
      : null;
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  } else {
    for (let x = 0; x < width; x += tile.width) {
      for (let y = 0; y < height; y += tile.height) {
        ctx.drawImage(tile, x, y);
      }
    }
  }
  ctx.restore();
}

/**
 * Hand-carved vermilion/cinnabar stone seal chop (朱砂石印) with organic chipped border.
 */
export function paintArtisanSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size = 10,
  seed = 707
): void {
  const rng = mulberry32(seed);
  const corners: Point2D[] = [
    [x + (rng() - 0.5) * 0.7, y + (rng() - 0.5) * 0.7],
    [x + size + (rng() - 0.5) * 0.7, y + (rng() - 0.5) * 0.7],
    [x + size + (rng() - 0.5) * 0.7, y + size + (rng() - 0.5) * 0.7],
    [x + (rng() - 0.5) * 0.7, y + size + (rng() - 0.5) * 0.7],
  ];

  // Soft watercolor backing tint inside stone impression
  paintWatercolorWash(ctx, corners, {
    rgb: "184, 52, 38",
    alpha: 0.14,
    bleedPx: 0.9,
    layers: 3,
    iterations: 1,
    seed: seed + 1,
    wetRim: 0.45,
  });

  // Hand-chipped stone frame with slight break on one edge
  ctx.save();
  ctx.strokeStyle = "rgba(182, 50, 36, 0.76)";
  ctx.lineWidth = 1.05;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(corners[0][0], corners[0][1]);
  ctx.lineTo(x + size * 0.68, corners[0][1]);
  ctx.moveTo(x + size * 0.82, corners[1][1]);
  ctx.lineTo(corners[1][0], corners[1][1]);
  ctx.lineTo(corners[2][0], corners[2][1]);
  ctx.lineTo(x + size * 0.25, corners[2][1]);
  ctx.moveTo(x + size * 0.12, corners[3][1]);
  ctx.lineTo(corners[3][0], corners[3][1]);
  ctx.closePath();
  ctx.stroke();

  // Simplified seal-script glyph strokes (篆印文心)
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.24, y + size * 0.34);
  ctx.lineTo(x + size * 0.74, y + size * 0.34);
  ctx.moveTo(x + size * 0.5, y + size * 0.22);
  ctx.lineTo(x + size * 0.5, y + size * 0.8);
  ctx.moveTo(x + size * 0.28, y + size * 0.58);
  ctx.lineTo(x + size * 0.72, y + size * 0.58);
  ctx.moveTo(x + size * 0.32, y + size * 0.76);
  ctx.lineTo(x + size * 0.68, y + size * 0.76);
  ctx.stroke();
  ctx.restore();
}
