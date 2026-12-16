/**
 * Procedural Chinese Sumi-e Maple Tree Branch (水墨枫枝) & Strassmann Bristle Engine.
 *
 * Combines:
 * - Acer palmatum (鸡爪槭 / 红枫) opposite-branching growth topology, Leonardo width
 *   continuity, collar joints, and non-crossing twigs.
 * - Parametric 5-lobed & 7-lobed serrated palmate maple leaf silhouettes painted with
 *   generative watercolor bleeding (Tyler Hobbs / p5.brush), tip pigment pooling (点墨),
 *   curved petioles, and fine radiating palmate veins.
 * - Strassmann (SIGGRAPH 1986) multi-bristle dry-brush bark & flying white (飞白).
 */

import {
  catmullRomSmooth,
  computeArcLengths,
  inkNoise,
  mulberry32,
  paintWatercolorWash,
  smoothstep,
  type Point2D,
} from "./sumiWatercolorCore";

export {
  catmullRomSmooth,
  computeArcLengths,
  inkNoise,
  mulberry32,
  type Point2D,
};

export type MapleLeafKind =
  | "ink-deep"
  | "ink-mid"
  | "ink-mist"
  | "maple-cinnabar"
  | "maple-amber"
  | "maple-russet";

export interface BarkMark {
  pts: Point2D[];
  width: number;
  alpha: number;
}

export interface MossDot {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  alpha: number;
}

export interface LeafDab {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  alpha: number;
  kind: MapleLeafKind;
  lobes: 5 | 7;
  petioleLen: number;
  squashX: number;
  seed: number;
}

export interface BranchChain {
  pts: Point2D[];
  widths: number[];
  arcLens: number[];
  totalLen: number;
  w0: number;
  depth: number;
  tone: number; // 0 = crisp foreground Sumi ink, 1 = diluted atmospheric background wash
}

export interface BranchGroupData {
  pivot: { x: number; y: number };
  chains: BranchChain[];
  leaves: LeafDab[];
  mossDots: MossDot[];
  barkMarks: BarkMark[];
}

export interface SumiBranchGraph {
  width: number;
  height: number;
  backGroup: BranchGroupData;
  trunkGroup: BranchGroupData;
  midLimbGroup: BranchGroupData;
  dropShootGroup: BranchGroupData;
}

/**
 * Generates a botanically authentic 5-lobed or 7-lobed serrated palmate maple leaf
 * polygon anchored at the petiole junction (cx, cy) and pointing along `angle`.
 */
export function buildPalmateMaplePoly(
  cx: number,
  cy: number,
  length: number,
  angle: number,
  lobes: 5 | 7,
  squashX = 0.88,
  seed = 101
): Point2D[] {
  const rng = mulberry32(seed);
  const specAnglesDeg =
    lobes === 7 ? [-118, -76, -38, 0, 38, 76, 118] : [-102, -52, 0, 52, 102];
  const specLens =
    lobes === 7
      ? [0.36, 0.64, 0.86, 1.0, 0.86, 0.64, 0.36]
      : [0.46, 0.82, 1.0, 0.82, 0.46];

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const pts: Point2D[] = [];

  const pushLocal = (lx: number, ly: number) => {
    const sy = ly * squashX;
    pts.push([cx + lx * cosA - sy * sinA, cy + lx * sinA + sy * cosA]);
  };

  // Start at base stem junction
  pushLocal(0, 0);

  for (let i = 0; i < specAnglesDeg.length; i += 1) {
    const lobeAng =
      ((specAnglesDeg[i] + (rng() - 0.5) * 6.5) * Math.PI) / 180;
    const lobeLen = length * specLens[i] * (0.9 + rng() * 0.22);
    const cosL = Math.cos(lobeAng);
    const sinL = Math.sin(lobeAng);
    const perpX = -sinL;
    const perpY = cosL;
    const maxW = lobeLen * (i === 0 || i === specAnglesDeg.length - 1 ? 0.2 : 0.23);

    if (i > 0) {
      // Deep narrow V-sinus separating adjacent maple lobes
      const prevAng = (specAnglesDeg[i - 1] * Math.PI) / 180;
      const midAng = 0.5 * (prevAng + lobeAng);
      const sinusR = length * (0.21 + rng() * 0.07);
      pushLocal(Math.cos(midAng) * sinusR, Math.sin(midAng) * sinusR);
    }

    // Left flank + subtle marginal serration tooth + acuminate apex
    const flank1Dist = lobeLen * 0.46;
    const flank2Dist = lobeLen * 0.72;
    pushLocal(cosL * flank1Dist - perpX * maxW * 0.92, sinL * flank1Dist - perpY * maxW * 0.92);
    pushLocal(cosL * (flank2Dist - lobeLen * 0.04) - perpX * maxW * 0.74, sinL * (flank2Dist - lobeLen * 0.04) - perpY * maxW * 0.74);
    pushLocal(cosL * flank2Dist - perpX * maxW * 0.44, sinL * flank2Dist - perpY * maxW * 0.44);

    // Sharp pointed maple lobe tip
    pushLocal(cosL * lobeLen, sinL * lobeLen);

    // Right flank + subtle marginal tooth down into next sinus
    pushLocal(cosL * flank2Dist + perpX * maxW * 0.44, sinL * flank2Dist + perpY * maxW * 0.44);
    pushLocal(cosL * (flank2Dist - lobeLen * 0.04) + perpX * maxW * 0.74, sinL * (flank2Dist - lobeLen * 0.04) + perpY * maxW * 0.74);
    pushLocal(cosL * flank1Dist + perpX * maxW * 0.92, sinL * flank1Dist + perpY * maxW * 0.92);
  }

  return pts;
}

function segmentsCross(
  pts: readonly Point2D[],
  existing: readonly BranchChain[],
  skip?: BranchChain
): boolean {
  const orient = (a: Point2D, b: Point2D, c: Point2D) =>
    Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const hit = (a: Point2D, b: Point2D, c: Point2D, d: Point2D) =>
    orient(a, b, c) !== orient(a, b, d) && orient(c, d, a) !== orient(c, d, b);

  for (const ch of existing) {
    if (ch === skip || ch.depth > 1) continue;
    for (let i = 3; i < pts.length - 1; i += 2) {
      for (let j = 0; j < ch.pts.length - 2; j += 3) {
        const jNext = Math.min(ch.pts.length - 1, j + 3);
        if (hit(pts[i], pts[i + 1], ch.pts[j], ch.pts[jNext])) {
          return true;
        }
      }
    }
  }
  return false;
}

interface LimbGrowOptions {
  steps: number;
  gravity: number;
  stiffness: number;
  jitter: number;
  kink: number;
  hold: number;
  minY?: number;
  minX?: number;
  maxY?: number;
}

function growLimb(
  r: () => number,
  x: number,
  y: number,
  angle: number,
  length: number,
  w0: number,
  opts: LimbGrowOptions
): Point2D[] {
  const pts: Point2D[] = [[x, y]];
  let a = angle;
  const stepLen = length / opts.steps;
  for (let k = 1; k <= opts.steps; k += 1) {
    const t = k / opts.steps;
    const w = Math.max(0.5, w0 * Math.pow(Math.max(0.01, 1 - t), opts.hold));
    const sag = (opts.gravity * t) / (1 + w / opts.stiffness);
    const downDelta = Math.atan2(
      Math.sin(Math.PI / 2 - a),
      Math.cos(Math.PI / 2 - a)
    );
    a +=
      Math.sign(downDelta) * Math.min(Math.abs(downDelta), sag) +
      (r() - 0.5) * opts.jitter +
      (r() < 0.3 ? (r() - 0.5) * opts.kink : 0);
    let nx = pts[k - 1][0] + Math.cos(a) * stepLen;
    let ny = pts[k - 1][1] + Math.sin(a) * stepLen;
    if (opts.minY !== undefined && ny < opts.minY) {
      ny = opts.minY + (opts.minY - ny) * 0.22;
      a += 0.14;
    }
    if (opts.maxY !== undefined && ny > opts.maxY) {
      ny = opts.maxY - (ny - opts.maxY) * 0.2;
      a -= 0.12;
    }
    if (opts.minX !== undefined && nx < opts.minX) {
      nx = opts.minX + (opts.minX - nx) * 0.2;
    }
    pts.push([nx, ny]);
  }
  return pts;
}

function createChain(
  rawPts: readonly Point2D[],
  w0: number,
  depth: number,
  tone: number,
  options: { flare?: number; hold?: number; endRatio?: number } = {}
): BranchChain {
  const { flare = 0, hold = 0.58, endRatio = 0.08 } = options;
  const pts = catmullRomSmooth(rawPts, 5);
  const arcLens = computeArcLengths(pts);
  const totalLen = arcLens[arcLens.length - 1] || 1;
  const widths = arcLens.map((s) => {
    const u = Math.min(1, s / totalLen);
    const body = Math.max(
      0.5,
      w0 * Math.pow(Math.max(0.02, 1 - u * (1 - endRatio)), hold)
    );
    const collar = 1 + flare * Math.max(0, 1 - u * 11);
    return Math.max(0.5, body * collar);
  });
  return { pts, widths, arcLens, totalLen, w0, depth, tone };
}

function sampleChainAt(
  ch: BranchChain,
  u: number
): { x: number; y: number; w: number; angle: number } {
  const idx = Math.max(
    0,
    Math.min(ch.pts.length - 2, Math.round(u * (ch.pts.length - 1)))
  );
  const [x, y] = ch.pts[idx];
  const [nx, ny] = ch.pts[idx + 1];
  return {
    x,
    y,
    w: ch.widths[idx],
    angle: Math.atan2(ny - y, nx - x),
  };
}

function chooseMapleLeafKind(
  rng: () => number,
  tone: number,
  rightness: number
): MapleLeafKind {
  if (tone > 0.5) {
    return rng() < 0.8 ? "ink-mist" : "maple-russet";
  }
  const roll = rng();
  // Balanced breathable Sumi-e ratio: ~70% luminous ink washes, ~30% Song autumn maple accents
  if (roll < 0.24) return rightness > 0.55 ? "ink-deep" : "ink-mid";
  if (roll < 0.52) return "ink-mid";
  if (roll < 0.7) return "ink-mist";
  if (roll < 0.84) return "maple-cinnabar";
  if (roll < 0.93) return "maple-amber";
  return "maple-russet";
}

function populateMapleCanopyForChain(
  ch: BranchChain,
  rng: () => number,
  width: number,
  height: number,
  scale: number,
  outLeaves: LeafDab[],
  outMoss: MossDot[]
): void {
  const safeTopMinY = Math.max(66, height * 0.205);

  // Moss dots (点苔) restrained along gnarled bends & collars
  if (ch.depth <= 1 && ch.tone < 0.5) {
    const dotCount = ch.depth === 0 ? 6 : 2;
    for (let m = 0; m < dotCount; m += 1) {
      const u =
        ch.depth === 0 ? 0.12 + m * 0.125 + rng() * 0.03 : 0.26 + m * 0.34;
      const sample = sampleChainAt(ch, Math.min(0.92, u));
      if (sample.x < width - 26 && sample.y < safeTopMinY) continue;
      const side = rng() < 0.5 ? -1 : 1;
      const normAngle = sample.angle + (side * Math.PI) / 2;
      const off = sample.w * (0.28 + rng() * 0.24);
      outMoss.push({
        x: sample.x + Math.cos(normAngle) * off,
        y: sample.y + Math.sin(normAngle) * off,
        rx: (1.4 + rng() * 1.3) * scale,
        ry: (0.95 + rng() * 0.9) * scale,
        angle: sample.angle + (rng() - 0.5) * 0.7,
        alpha: 0.72 + rng() * 0.2,
      });
    }
  }

  // Opposite / spaced palmate maple sprays along twigs with crisp negative space (疏朗留白)
  if (ch.depth < 1) return;

  const anchorUs =
    ch.depth === 1 ? [0.95] : ch.depth === 2 ? [0.54, 0.96] : [0.58, 0.95];

  for (let aIdx = 0; aIdx < anchorUs.length; aIdx += 1) {
    const u = Math.min(0.98, anchorUs[aIdx] + (rng() - 0.5) * 0.04);
    const sample = sampleChainAt(ch, u);
    if (sample.x < width - 28 && sample.y < safeTopMinY + 6) continue;
    if (sample.y > height * 0.82) continue;

    const rightness = Math.max(0, Math.min(1, sample.x / width));
    const isTerminal = aIdx === anchorUs.length - 1;
    // 2 opposite leaves or 3 splayed terminal fan — restrained to avoid heavy dark clumping
    const count = isTerminal ? (rng() < 0.52 ? 3 : 2) : 2;
    const baseSpread = isTerminal ? 0.95 : 1.15;

    for (let k = 0; k < count; k += 1) {
      const pairIdx =
        count === 2 ? (k === 0 ? -0.62 : 0.62) : (k - 1) * 0.95;
      let fanAngle = sample.angle + pairIdx * baseSpread + (rng() - 0.5) * 0.24;

      const kind = chooseMapleLeafKind(rng, ch.tone, rightness);
      const len =
        (isTerminal ? 17 + rng() * 8.5 : 13 + rng() * 6.0) *
        scale *
        (ch.depth === 3 ? 0.88 : 1);
      const wid = len * (0.9 + rng() * 0.12);
      const petioleLen = (5.0 + rng() * 4.5) * scale;

      // Hard clearance guard so NO maple leaf tip ever reaches TopNav text ("ALL 16 PROJECTS" / ⌘K)
      const reach = len + petioleLen;
      const tipY = sample.y + Math.sin(fanAngle) * reach;
      if (sample.x < width - 28 && tipY < 58) {
        if (sample.y < 68) continue;
        // Reflect upward-pointing leaves near the top border gently downward/outward
        fanAngle = Math.sin(fanAngle) < 0 ? -fanAngle : fanAngle;
        if (sample.y + Math.sin(fanAngle) * reach < 58) continue;
      }

      // Skip overcrowded leaves too close to existing leaves
      const cxApprox = sample.x + Math.cos(fanAngle) * (petioleLen + len * 0.45);
      const cyApprox = sample.y + Math.sin(fanAngle) * (petioleLen + len * 0.45);
      const tooCrowded = outLeaves.some((prev) => {
        const prevReach = prev.petioleLen + prev.length * 0.45;
        const px = prev.x + Math.cos(prev.angle) * prevReach;
        const py = prev.y + Math.sin(prev.angle) * prevReach;
        return Math.hypot(cxApprox - px, cyApprox - py) < len * 0.56;
      });
      if (tooCrowded) continue;

      const baseAlpha =
        ch.tone > 0.5
          ? 0.28 + rng() * 0.12
          : 0.52 + rightness * 0.22 - k * 0.04;

      outLeaves.push({
        x: sample.x,
        y: sample.y,
        angle: fanAngle,
        length: len,
        width: wid,
        alpha: Math.max(0.28, Math.min(0.8, baseAlpha)),
        kind,
        lobes: len > 20 * scale && rng() < 0.4 ? 7 : 5,
        petioleLen,
        squashX: 0.75 + rng() * 0.22,
        seed: Math.floor(rng() * 1e6),
      });
    }
  }
}

function buildBarkMarksForChain(
  ch: BranchChain,
  rng: () => number,
  scale: number
): BarkMark[] {
  if (ch.w0 < 5.0 * scale || ch.tone > 0.5) return [];
  const marks: BarkMark[] = [];
  for (let u = 0.08; u < 0.72; u += 0.08 + rng() * 0.06) {
    const sample = sampleChainAt(ch, u);
    const normA = sample.angle + Math.PI / 2;
    const span = sample.w * (0.4 + rng() * 0.28);
    const offset = (rng() - 0.5) * sample.w * 0.32;
    const cx = sample.x + Math.cos(normA) * offset;
    const cy = sample.y + Math.sin(normA) * offset;
    const tangLen = (4 + rng() * 5.5) * scale;
    marks.push({
      pts: [
        [
          cx - Math.cos(sample.angle) * tangLen * 0.5,
          cy - Math.sin(sample.angle) * tangLen * 0.5,
        ],
        [
          cx + Math.cos(normA) * span * 0.22,
          cy + Math.sin(normA) * span * 0.22,
        ],
        [
          cx + Math.cos(sample.angle) * tangLen * 0.5,
          cy + Math.sin(sample.angle) * tangLen * 0.5,
        ],
      ],
      width: (0.72 + rng() * 0.65) * scale,
      alpha: 0.34 + rng() * 0.22,
    });
  }
  return marks;
}

/**
 * Generates an articulated Chinese Sumi-e Japanese Maple (Acer palmatum / 水墨丹枫折枝)
 * graph in the upper-right sky zone, keeping clear of (⌘K) pill, Earth, and right card.
 */
export function generateSumiBranchGraph(
  width = 420,
  height = 340,
  seed = 202629
): SumiBranchGraph {
  const rng = mulberry32(seed);
  const scale = Math.max(
    0.58,
    Math.min(1.15, Math.min(width / 420, height / 340))
  );
  const safeTopMinY = Math.max(66, Math.round(height * 0.205));
  const safeLeftMinX = Math.max(46, width * 0.155);
  const safeMaxY = height * 0.82;

  // Root enters cleanly below TopNav utility pills on upper-right edge
  const rootX = width + 8 * scale;
  const rootY = Math.max(safeTopMinY + 2 * scale, height * 0.22);

  // Expressive gnarled maple main bough: angular bend -> slight arch -> graceful tapering reach
  const trunkControlPts: Point2D[] = [
    [rootX, rootY],
    [width * 0.85, rootY + height * 0.08],
    [width * 0.71, rootY + height * 0.055],
    [width * 0.56, rootY + height * 0.14],
    [width * 0.42, rootY + height * 0.175],
    [width * 0.31, rootY + height * 0.145],
    [width * 0.22, rootY + height * 0.2],
  ];
  const trunkW0 = 10.6 * scale;
  const mainBough = createChain(trunkControlPts, trunkW0, 0, 0, {
    flare: 0.12,
    hold: 0.58,
    endRatio: 0.05,
  });

  const allChainsForCrossCheck: BranchChain[] = [mainBough];

  const expandOppositeMapleGroup = (
    pivotU: number,
    baseAngles: number[],
    baseLenScales: number[],
    parentWidthCap: number,
    collarScale: number,
    gravityBase: number,
    tone: number
  ): BranchGroupData => {
    const fork = sampleChainAt(mainBough, pivotU);
    const chains: BranchChain[] = [];
    const leaves: LeafDab[] = [];
    const mossDots: MossDot[] = [];
    const barkMarks: BarkMark[] = [];

    for (let i = 0; i < baseAngles.length; i += 1) {
      const ang = baseAngles[i];
      const len = mainBough.totalLen * (baseLenScales[i] ?? 0.28);
      const w0 = Math.min(fork.w * parentWidthCap, len * 0.06);
      const pts1 = growLimb(rng, fork.x, fork.y, ang, len, w0, {
        steps: 8,
        gravity: gravityBase,
        stiffness: 6.2 * scale,
        jitter: 0.14,
        kink: 0.26,
        hold: 0.58,
        minY: safeTopMinY,
        maxY: safeMaxY,
        minX: safeLeftMinX,
      });

      const limb1 = createChain(pts1, w0, 1, tone, {
        flare: collarScale,
        hold: 0.6,
        endRatio: 0.08,
      });
      allChainsForCrossCheck.push(limb1);
      chains.push(limb1);
      barkMarks.push(...buildBarkMarksForChain(limb1, rng, scale));

      // Acer palmatum opposite / sub-opposite secondary twig pairs (对生分枝)
      const pairUs = [0.38, 0.42, 0.7, 0.74];
      const pairSides = [-1, 1, -1, 1];
      for (let j = 0; j < pairUs.length; j += 1) {
        const u2 = pairUs[j];
        const sd = pairSides[j];
        const p2 = sampleChainAt(limb1, u2);
        const len2 =
          limb1.totalLen *
          (j < 2 ? 0.42 : 0.34) *
          (0.86 + rng() * 0.22);
        const w2 = Math.min(p2.w * 0.7, len2 * 0.052);
        const candidateAngle =
          p2.angle + sd * (0.46 + (rng() - 0.5) * 0.14);

        const pts2 = growLimb(rng, p2.x, p2.y, candidateAngle, len2, w2, {
          steps: 5,
          gravity: gravityBase * 0.78,
          stiffness: 5.0 * scale,
          jitter: 0.11,
          kink: 0.18,
          hold: 0.62,
          minY: safeTopMinY,
          maxY: safeMaxY,
          minX: safeLeftMinX * 0.94,
        });
        if (segmentsCross(pts2, allChainsForCrossCheck, limb1)) continue;

        const limb2 = createChain(pts2, w2, 2, tone, {
          flare: 0.16,
          hold: 0.66,
          endRatio: 0.12,
        });
        chains.push(limb2);

        if (j === 2) {
          const p3 = sampleChainAt(limb2, 0.56);
          const len3 = limb2.totalLen * (0.5 + rng() * 0.14);
          const w3 = Math.min(p3.w * 0.72, 1.3 * scale);
          const pts3 = growLimb(
            rng,
            p3.x,
            p3.y,
            p3.angle - sd * 0.36,
            len3,
            w3,
            {
              steps: 4,
              gravity: gravityBase * 0.6,
              stiffness: 4.0 * scale,
              jitter: 0.1,
              kink: 0.14,
              hold: 0.7,
              minY: safeTopMinY,
              maxY: safeMaxY,
              minX: safeLeftMinX * 0.92,
            }
          );
          const limb3 = createChain(pts3, w3, 3, tone, {
            flare: 0.1,
            hold: 0.72,
            endRatio: 0.18,
          });
          chains.push(limb3);
          populateMapleCanopyForChain(
            limb3,
            rng,
            width,
            height,
            scale,
            leaves,
            mossDots
          );
        }

        populateMapleCanopyForChain(
          limb2,
          rng,
          width,
          height,
          scale,
          leaves,
          mossDots
        );
      }

      populateMapleCanopyForChain(
        limb1,
        rng,
        width,
        height,
        scale,
        leaves,
        mossDots
      );
    }

    return {
      pivot: { x: fork.x, y: fork.y },
      chains,
      leaves,
      mossDots,
      barkMarks,
    };
  };

  // Group 1: Main maple bough + crisp apical crown spray
  const trunkGroup: BranchGroupData = {
    pivot: { x: rootX, y: rootY },
    chains: [mainBough],
    leaves: [],
    mossDots: [],
    barkMarks: buildBarkMarksForChain(mainBough, rng, scale),
  };
  populateMapleCanopyForChain(
    mainBough,
    rng,
    width,
    height,
    scale,
    trunkGroup.leaves,
    trunkGroup.mossDots
  );

  const crownEnd = expandOppositeMapleGroup(
    0.72,
    [Math.PI * 1.09, Math.PI * 0.94],
    [0.24, 0.18],
    0.66,
    0.15,
    0.08,
    0
  );
  trunkGroup.chains.push(...crownEnd.chains);
  trunkGroup.leaves.push(...crownEnd.leaves);
  trunkGroup.mossDots.push(...crownEnd.mossDots);

  // Group 2: Mid spreading opposite maple sprays (sweeping horizontally left-up & left-down)
  const midLimbGroup = expandOppositeMapleGroup(
    0.45,
    [Math.PI * 1.12, Math.PI * 0.9],
    [0.32, 0.25],
    0.66,
    0.18,
    0.09,
    0
  );

  // Group 3: Slender cascading lower-right balancing maple twig (gently arching down-left)
  const dropShootGroup = expandOppositeMapleGroup(
    0.26,
    [Math.PI * 0.81, Math.PI * 0.68],
    [0.3, 0.21],
    0.54,
    0.14,
    0.14,
    0
  );

  // Group 4: Diluted misty distant maple spur (淡墨远枝 — organic arched fork deeper behind main canopy)
  const backAnchor = sampleChainAt(mainBough, 0.36);
  const backForkPts: Point2D[] = [
    [backAnchor.x, backAnchor.y],
    [backAnchor.x - width * 0.1, backAnchor.y + height * 0.075],
    [backAnchor.x - width * 0.19, backAnchor.y + height * 0.06],
    [backAnchor.x - width * 0.27, backAnchor.y + height * 0.12],
  ];
  const backMain = createChain(backForkPts, 3.6 * scale, 1, 1, {
    flare: 0.12,
    hold: 0.66,
    endRatio: 0.16,
  });
  const backSubSample = sampleChainAt(backMain, 0.6);
  const backSubPts = growLimb(
    rng,
    backSubSample.x,
    backSubSample.y,
    Math.PI * 0.88,
    68 * scale,
    1.5 * scale,
    {
      steps: 5,
      gravity: 0.12,
      stiffness: 5.5 * scale,
      jitter: 0.13,
      kink: 0.16,
      hold: 0.66,
      minY: safeTopMinY,
      maxY: safeMaxY,
      minX: safeLeftMinX * 1.25,
    }
  );
  const backSub = createChain(backSubPts, 1.5 * scale, 2, 1, {
    flare: 0.14,
    hold: 0.7,
    endRatio: 0.16,
  });
  const backGroup: BranchGroupData = {
    pivot: { x: backAnchor.x, y: backAnchor.y },
    chains: [backMain, backSub],
    leaves: [],
    mossDots: [],
    barkMarks: [],
  };
  populateMapleCanopyForChain(
    backMain,
    rng,
    width,
    height,
    scale,
    backGroup.leaves,
    backGroup.mossDots
  );
  populateMapleCanopyForChain(
    backSub,
    rng,
    width,
    height,
    scale,
    backGroup.leaves,
    backGroup.mossDots
  );

  return {
    width,
    height,
    backGroup,
    trunkGroup,
    midLimbGroup,
    dropShootGroup,
  };
}

function buildContourPath(
  chain: BranchChain,
  widthMul: number,
  noiseSeed: number
): Path2D {
  const { pts, widths, arcLens } = chain;
  const n = pts.length;
  const left: Point2D[] = [];
  const right: Point2D[] = [];

  for (let i = 0; i < n; i += 1) {
    const q = pts[Math.min(n - 1, i + 1)];
    const p = pts[Math.max(0, i - 1)];
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const nL = 0.86 + 0.28 * inkNoise(arcLens[i] * 0.045, noiseSeed);
    const nR = 0.86 + 0.28 * inkNoise(arcLens[i] * 0.045, noiseSeed + 7.3);
    const hw = (widths[i] * widthMul) / 2;
    left.push([pts[i][0] + nx * hw * nL, pts[i][1] + ny * hw * nL]);
    right.push([pts[i][0] - nx * hw * nR, pts[i][1] - ny * hw * nR]);
  }

  const path = new Path2D();
  path.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i += 1) path.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i -= 1) path.lineTo(right[i][0], right[i][1]);
  path.closePath();
  return path;
}

/**
 * Strassmann SIGGRAPH 1986 Multi-Bristle Ink Brush ("hairyStroke") + Wet-Ink Bleed Under-Wash.
 */
function paintHairyBranch(
  ctx: CanvasRenderingContext2D,
  chain: BranchChain,
  seed: number
): void {
  const { pts, widths, arcLens, totalLen, w0, tone } = chain;
  const n = pts.length;
  if (n < 2) return;

  const r = mulberry32(seed);
  const rgb = tone > 0.5 ? "72, 69, 64" : "22, 22, 20";
  const baseAlpha = tone > 0.5 ? 0.26 : 0.84;

  // Soft two-stage capillary wet-ink under-wash
  const haloPath = buildContourPath(chain, 1.22, seed * 0.13);
  ctx.fillStyle = `rgba(${rgb}, ${tone > 0.5 ? 0.04 : 0.095})`;
  ctx.fill(haloPath);

  const midWashPath = buildContourPath(chain, 0.96, seed * 0.19 + 3.1);
  ctx.fillStyle = `rgba(${rgb}, ${tone > 0.5 ? 0.09 : 0.24})`;
  ctx.fill(midWashPath);

  const normals: Point2D[] = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  });

  const bristles = Math.max(7, Math.min(26, Math.round(w0 * 2.1)));
  const dryFrom = tone > 0.5 ? 0.22 : 0.3;
  const dryness = tone > 0.5 ? 0.42 : 0.58;
  const tipSide = tone > 0.5 ? 0.12 : 0.42;
  const streakScale = Math.max(22, totalLen * 0.2);

  interface RunSample {
    x: number;
    y: number;
    nx: number;
    ny: number;
    hw: number;
    a: number;
  }

  const flushRun = (run: RunSample[], openStart: boolean, openEnd: boolean) => {
    if (run.length < 2) return;
    const d: number[] = [0];
    for (let i = 1; i < run.length; i += 1) {
      d.push(
        d[i - 1] +
          Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y)
      );
    }
    const len = d[d.length - 1];
    if (len < 1.1) return;

    const taperPx = 4.0;
    const p = new Path2D();
    for (let i = 0; i < run.length; i += 1) {
      const k = Math.min(
        1,
        openStart ? d[i] / taperPx : 1,
        openEnd ? (len - d[i]) / taperPx : 1
      );
      const q = run[i];
      const lx = q.x + q.nx * q.hw * k;
      const ly = q.y + q.ny * q.hw * k;
      if (i === 0) p.moveTo(lx, ly);
      else p.lineTo(lx, ly);
    }
    for (let i = run.length - 1; i >= 0; i -= 1) {
      const k = Math.min(
        1,
        openStart ? d[i] / taperPx : 1,
        openEnd ? (len - d[i]) / taperPx : 1
      );
      const q = run[i];
      p.lineTo(q.x - q.nx * q.hw * k, q.y - q.ny * q.hw * k);
    }
    p.closePath();

    const grad = ctx.createLinearGradient(
      run[0].x,
      run[0].y,
      run[run.length - 1].x,
      run[run.length - 1].y
    );
    const stops = Math.min(7, run.length);
    for (let j = 0; j < stops; j += 1) {
      const idx = Math.round((j / (stops - 1)) * (run.length - 1));
      grad.addColorStop(
        Math.min(1, Math.max(0, d[idx] / len)),
        `rgba(${rgb}, ${Math.min(0.94, Math.max(0.04, run[idx].a)).toFixed(3)})`
      );
    }
    ctx.fillStyle = grad;
    ctx.fill(p);
  };

  for (let b = 0; b < bristles; b += 1) {
    const v = ((b + 0.5) / bristles) * 2 - 1 + ((r() - 0.5) * 0.5) / bristles;
    const load = 0.55 + 0.45 * r();
    const dryAt = dryFrom + (1 - dryFrom) * (0.18 + 0.82 * r()) * (0.5 + 0.5 * load);
    const edgeRim = Math.pow(Math.abs(v), 4);
    const side = tipSide * v;
    const sideInk = 1 + 0.58 * side;
    const sideDry = 1 - 0.52 * side;
    const bristleSeed = r() * 973;

    let run: RunSample[] = [];
    let startOpen = false;

    for (let i = 0; i < n; i += 1) {
      const t = arcLens[i] / totalLen;
      let dryT = Math.min(
        1,
        Math.max(0, (t - dryAt) / Math.max(1e-3, (1 - dryAt) * 0.58))
      );
      dryT *= 1 - 0.35 * smoothstep(0.76, 0.96, t);

      const nv =
        inkNoise(arcLens[i] / streakScale, bristleSeed) * 0.82 +
        inkNoise(arcLens[i] / 11, bristleSeed + 11.7) * 0.18;
      const thr = Math.min(0.88, dryT * dryness * 0.78 * sideDry);

      if (nv < thr) {
        flushRun(run, startOpen, true);
        run = [];
        startOpen = true;
        continue;
      }

      const halfDry = nv < thr + 0.055 ? 0.48 : 1;
      const entryPress = 1 + 0.28 * (1 - smoothstep(0, 0.12, t));
      const edgePool =
        1 + 0.42 * edgeRim * inkNoise(arcLens[i] / 20, bristleSeed + 4.3);
      const alpha =
        halfDry *
        entryPress *
        baseAlpha *
        Math.max(0.14, sideInk) *
        load *
        edgePool *
        (1 - 0.26 * t) *
        (0.5 / Math.max(1, bristles / 7));

      const widAtI = widths[i];
      const off = v * widAtI * 0.48;
      const hw = ((widAtI / bristles) * 1.92) / 2;
      run.push({
        x: pts[i][0] + normals[i][0] * off,
        y: pts[i][1] + normals[i][1] * off,
        nx: normals[i][0],
        ny: normals[i][1],
        hw,
        a: Math.min(0.74, alpha * (bristles * 0.16)),
      });
    }
    flushRun(run, startOpen, false);
  }
}

function resolveMaplePalette(kind: MapleLeafKind): {
  baseRgb: string;
  tipRgb: string;
  veinRgb: string;
  stemRgb: string;
} {
  switch (kind) {
    case "maple-cinnabar":
      return {
        baseRgb: "194, 88, 58",
        tipRgb: "162, 42, 32",
        veinRgb: "108, 28, 22",
        stemRgb: "58, 34, 28",
      };
    case "maple-amber":
      return {
        baseRgb: "208, 138, 56",
        tipRgb: "178, 86, 36",
        veinRgb: "118, 62, 24",
        stemRgb: "64, 42, 28",
      };
    case "maple-russet":
      return {
        baseRgb: "152, 72, 48",
        tipRgb: "112, 42, 30",
        veinRgb: "74, 32, 24",
        stemRgb: "48, 30, 26",
      };
    case "ink-mist":
      return {
        baseRgb: "92, 88, 82",
        tipRgb: "64, 62, 58",
        veinRgb: "48, 46, 42",
        stemRgb: "54, 52, 48",
      };
    case "ink-mid":
      return {
        baseRgb: "52, 50, 46",
        tipRgb: "28, 27, 25",
        veinRgb: "20, 20, 18",
        stemRgb: "30, 28, 26",
      };
    case "ink-deep":
    default:
      return {
        baseRgb: "36, 35, 33",
        tipRgb: "18, 18, 16",
        veinRgb: "16, 16, 14",
        stemRgb: "24, 23, 21",
      };
  }
}

/**
 * Paints an authentic Sumi-e 5- or 7-lobed serrated maple leaf with curved petiole,
 * generative watercolor bleed (preserving deep clefts), tip pigment pooling, and palmate veins.
 */
export function paintWatercolorMapleLeaf(
  ctx: CanvasRenderingContext2D,
  leaf: LeafDab,
  scaleFactor = 1
): void {
  const palette = resolveMaplePalette(leaf.kind);
  const cosA = Math.cos(leaf.angle);
  const sinA = Math.sin(leaf.angle);
  const baseCx = leaf.x + cosA * leaf.petioleLen;
  const baseCy = leaf.y + sinA * leaf.petioleLen;

  // 1. Slender curved maple petiole (叶柄) connecting twig fork to palmate leaf base
  if (leaf.petioleLen > 0.8) {
    const midX = 0.5 * (leaf.x + baseCx) - sinA * (leaf.petioleLen * 0.22);
    const midY = 0.5 * (leaf.y + baseCy) + cosA * (leaf.petioleLen * 0.22);
    ctx.save();
    ctx.strokeStyle = `rgba(${palette.stemRgb}, ${Math.min(0.82, leaf.alpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.55, 0.78 * scaleFactor);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leaf.x, leaf.y);
    ctx.quadraticCurveTo(midX, midY, baseCx, baseCy);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Botanical serrated 5/7-lobed silhouette
  const poly = buildPalmateMaplePoly(
    baseCx,
    baseCy,
    leaf.length,
    leaf.angle,
    leaf.lobes,
    leaf.squashX,
    leaf.seed
  );

  // 3. Luminous watercolor wash (preserves deep V-clefts & airy Sumi layering without murkiness)
  const bleedPx = Math.max(0.45, Math.min(1.05, leaf.length * 0.042));
  paintWatercolorWash(ctx, poly, {
    rgb: palette.baseRgb,
    alpha: leaf.alpha * 0.74,
    bleedPx,
    layers: 4,
    iterations: 1,
    seed: leaf.seed,
    wetRim: 0.52,
  });

  // 4. Fine radiating palmate leaf veins (掌状叶脉) from base toward every lobe apex
  ctx.save();
  const veinAnglesDeg =
    leaf.lobes === 7 ? [-118, -76, -38, 0, 38, 76, 118] : [-102, -52, 0, 52, 102];
  const veinLens =
    leaf.lobes === 7
      ? [0.28, 0.52, 0.72, 0.84, 0.72, 0.52, 0.28]
      : [0.36, 0.68, 0.84, 0.68, 0.36];

  ctx.strokeStyle = `rgba(${palette.veinRgb}, ${(leaf.alpha * 0.42).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.4, 0.55 * scaleFactor);
  ctx.lineCap = "round";
  for (let v = 0; v < veinAnglesDeg.length; v += 1) {
    const va = (veinAnglesDeg[v] * Math.PI) / 180;
    const rLen = leaf.length * veinLens[v];
    const lx = Math.cos(va) * rLen;
    const ly = Math.sin(va) * rLen * leaf.squashX;
    const wx = baseCx + lx * cosA - ly * sinA;
    const wy = baseCy + lx * sinA + ly * cosA;
    ctx.beginPath();
    ctx.moveTo(baseCx, baseCy);
    ctx.lineTo(wx, wy);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Irregular noise-modulated moss blot (点苔).
 */
function paintMossDot(ctx: CanvasRenderingContext2D, dot: MossDot, seed: number): void {
  const steps = 10;
  const p = new Path2D();
  const cosA = Math.cos(dot.angle);
  const sinA = Math.sin(dot.angle);
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const mod = 0.78 + 0.44 * inkNoise(Math.cos(a) + seed, Math.sin(a) + seed);
    const px = Math.cos(a) * dot.rx * mod;
    const py = Math.sin(a) * dot.ry * mod;
    const wx = dot.x + px * cosA - py * sinA;
    const wy = dot.y + px * sinA + py * cosA;
    if (i === 0) p.moveTo(wx, wy);
    else p.lineTo(wx, wy);
  }
  p.closePath();
  ctx.fillStyle = `rgba(18, 17, 16, ${dot.alpha.toFixed(3)})`;
  ctx.fill(p);
}

/**
 * Bakes a reusable high-craft 5-lobed Sumi-e maple leaf sprite for smooth drifting animation.
 */
export function bakeMapleLeafSprite(
  sizePx = 64,
  variant: "cinnabar" | "amber" | "ink" = "cinnabar",
  seed = 731
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const kind: MapleLeafKind =
    variant === "cinnabar"
      ? "maple-cinnabar"
      : variant === "amber"
        ? "maple-amber"
        : "ink-mid";

  paintWatercolorMapleLeaf(
    ctx,
    {
      x: sizePx * 0.5,
      y: sizePx * 0.84,
      angle: -Math.PI / 2,
      length: sizePx * 0.56,
      width: sizePx * 0.54,
      alpha: 0.9,
      kind,
      lobes: 5,
      petioleLen: sizePx * 0.14,
      squashX: 0.94,
      seed,
    },
    sizePx / 64
  );

  return canvas;
}

export interface BakedBranchLayer {
  canvas: HTMLCanvasElement;
  pivot: { x: number; y: number };
}

export interface BakedSumiBranchLayers {
  backLayer: BakedBranchLayer;
  trunkLayer: BakedBranchLayer;
  midLimbLayer: BakedBranchLayer;
  dropShootLayer: BakedBranchLayer;
  cinnabarMapleSprite: HTMLCanvasElement;
  amberMapleSprite: HTMLCanvasElement;
  inkMapleSprite: HTMLCanvasElement;
}

function paintBranchGroupToCanvas(
  group: BranchGroupData,
  width: number,
  height: number,
  dpr: number,
  groupSeed: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);

  group.chains.forEach((ch, idx) => {
    paintHairyBranch(ctx, ch, groupSeed + idx * 137);
  });

  for (const mark of group.barkMarks) {
    ctx.strokeStyle = `rgba(18, 17, 16, ${mark.alpha.toFixed(3)})`;
    ctx.lineWidth = mark.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    mark.pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.stroke();
  }

  group.mossDots.forEach((dot, idx) => {
    paintMossDot(ctx, dot, groupSeed + idx * 1.9);
  });

  const scaleFactor = Math.max(0.75, Math.min(1.15, Math.min(width / 420, height / 340)));
  for (const leaf of group.leaves) {
    paintWatercolorMapleLeaf(ctx, leaf, scaleFactor);
  }

  return canvas;
}

/**
 * Bakes all 4 articulated maple tree layers & drifting maple sprites once per layout size / DPR.
 */
export function bakeArticulatedBranchLayers(
  graph: SumiBranchGraph,
  dpr = 1
): BakedSumiBranchLayers {
  const spritePx = Math.round(64 * Math.min(2, dpr));
  return {
    backLayer: {
      canvas: paintBranchGroupToCanvas(
        graph.backGroup,
        graph.width,
        graph.height,
        dpr,
        101
      ),
      pivot: graph.backGroup.pivot,
    },
    trunkLayer: {
      canvas: paintBranchGroupToCanvas(
        graph.trunkGroup,
        graph.width,
        graph.height,
        dpr,
        202
      ),
      pivot: graph.trunkGroup.pivot,
    },
    midLimbLayer: {
      canvas: paintBranchGroupToCanvas(
        graph.midLimbGroup,
        graph.width,
        graph.height,
        dpr,
        303
      ),
      pivot: graph.midLimbGroup.pivot,
    },
    dropShootLayer: {
      canvas: paintBranchGroupToCanvas(
        graph.dropShootGroup,
        graph.width,
        graph.height,
        dpr,
        404
      ),
      pivot: graph.dropShootGroup.pivot,
    },
    cinnabarMapleSprite: bakeMapleLeafSprite(spritePx, "cinnabar", 511),
    amberMapleSprite: bakeMapleLeafSprite(spritePx, "amber", 613),
    inkMapleSprite: bakeMapleLeafSprite(spritePx, "ink", 719),
  };
}
