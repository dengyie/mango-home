/**
 * Procedural Chinese Ink-Wash Tree Branch & Strassmann Bristle Brush Engine.
 *
 * Algorithms synthesized from open-source GitHub generative Sumi-e engines:
 * - LingDong-/shan-shui-inf (MIT): smooth noise-modulated organic ink silhouettes & clustered foliage.
 * - 23ag1/ink-wash-painting-skill: botanical cantilever gravity chains, Leonardo width continuity,
 *   collar joints, non-crossing forks, Strassmann (SIGGRAPH 1986) multi-bristle dry-brush (飞白),
 *   and loaded-brush two-tone pigment pooling (点墨 / 边浓中淡).
 * - tengubyte/sumi (MIT): calligraphic entrance reveal & wind-borne leaf drift dynamics.
 */

export type Point2D = [number, number];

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
  kind: "ink" | "bud" | "ginkgo";
  tipBias: number;
  seed: number;
}

export interface BranchChain {
  pts: Point2D[];
  widths: number[];
  arcLens: number[];
  totalLen: number;
  w0: number;
  depth: number;
  tone: number; // 0 = foreground crisp ink, 1 = misty background wash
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

function smoothstep(a: number, b: number, x: number): number {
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
      (r() < 0.28 ? (r() - 0.5) * opts.kink : 0);
    let nx = pts[k - 1][0] + Math.cos(a) * stepLen;
    let ny = pts[k - 1][1] + Math.sin(a) * stepLen;
    if (opts.minY !== undefined && ny < opts.minY) {
      ny = opts.minY + (opts.minY - ny) * 0.22;
      a += 0.14;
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

function populateClustersForChain(
  ch: BranchChain,
  rng: () => number,
  width: number,
  height: number,
  scale: number,
  allowGinkgo: boolean,
  outLeaves: LeafDab[],
  outMoss: MossDot[],
  ginkgoBudget: { remaining: number }
): void {
  const safeTopMinY = Math.max(54, height * 0.165);

  // 点苔 (Moss dots) tucked along knots & bends
  if (ch.depth <= 1 && ch.tone < 0.5) {
    const dotCount = ch.depth === 0 ? 7 : 3;
    for (let m = 0; m < dotCount; m += 1) {
      const u =
        ch.depth === 0 ? 0.12 + m * 0.115 + rng() * 0.03 : 0.2 + m * 0.25;
      const sample = sampleChainAt(ch, Math.min(0.92, u));
      if (sample.x < width - 24 && sample.y < safeTopMinY) continue;
      const side = rng() < 0.5 ? -1 : 1;
      const normAngle = sample.angle + (side * Math.PI) / 2;
      const off = sample.w * (0.28 + rng() * 0.22);
      outMoss.push({
        x: sample.x + Math.cos(normAngle) * off,
        y: sample.y + Math.sin(normAngle) * off,
        rx: (1.7 + rng() * 1.6) * scale,
        ry: (1.1 + rng() * 1.1) * scale,
        angle: sample.angle + (rng() - 0.5) * 0.7,
        alpha: 0.72 + rng() * 0.22,
      });
    }
  }

  // 攒三聚五: organic teardrop / rounded ink-wash foliage dabs (点叶) with breathable spacing
  if (ch.depth < 1) return;

  const anchorUs =
    ch.depth === 1 ? [0.64, 0.96] : ch.depth === 2 ? [0.48, 0.94] : [0.46, 0.92];

  for (let aIdx = 0; aIdx < anchorUs.length; aIdx += 1) {
    const u = Math.min(0.98, anchorUs[aIdx] + (rng() - 0.5) * 0.06);
    const sample = sampleChainAt(ch, u);
    if (sample.x < width - 26 && sample.y < safeTopMinY + 2) continue;

    // Proximity gradient: darker velvety ink near upper-right edge, airier dilute ink outward
    const rightness = Math.max(0, Math.min(1, sample.x / width));
    const depthFade = ch.tone > 0.5 ? 0.34 : 0.42 + rightness * 0.44 - ch.depth * 0.05;

    if (
      allowGinkgo &&
      aIdx === anchorUs.length - 1 &&
      ginkgoBudget.remaining > 0 &&
      u > 0.85 &&
      sample.x > width * 0.32 &&
      sample.y > safeTopMinY + 24 * scale
    ) {
      ginkgoBudget.remaining -= 1;
      outLeaves.push({
        x: sample.x + (rng() - 0.5) * 3 * scale,
        y: sample.y + (rng() - 0.5) * 3 * scale,
        angle: sample.angle + (rng() - 0.5) * 0.65,
        length: (14 + rng() * 4) * scale,
        width: (13 + rng() * 3) * scale,
        alpha: 0.88,
        kind: "ginkgo",
        tipBias: 0,
        seed: Math.floor(rng() * 1e6),
      });
    }

    const count = aIdx === anchorUs.length - 1 ? 3 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2);
    for (let k = 0; k < count; k += 1) {
      const fanSpread = (k - (count - 1) / 2) * (0.52 + rng() * 0.22);
      const leafAngle = sample.angle + fanSpread + (rng() - 0.5) * 0.32;
      const isBud = aIdx === 0 && k === 0 && rng() < 0.35;

      // Painterly teardrop ink dabs (9–16.5px × 4.6–8.2px) rather than narrow bamboo spikes
      const len = (isBud ? 4.5 + rng() * 2.5 : 9.2 + rng() * 7.2) * scale;
      const wid = (isBud ? 2.6 + rng() * 1.1 : 4.6 + rng() * 3.6) * scale;

      outLeaves.push({
        x: sample.x + Math.cos(leafAngle) * (1.8 + rng() * 3.2) * scale,
        y: sample.y + Math.sin(leafAngle) * (1.8 + rng() * 3.2) * scale,
        angle: leafAngle,
        length: len,
        width: wid,
        alpha: Math.max(
          0.26,
          Math.min(0.92, depthFade - k * 0.07 + (rng() - 0.5) * 0.16)
        ),
        kind: isBud ? "bud" : "ink",
        tipBias: rng() < 0.5 ? -0.32 : 0.32,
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
  if (ch.w0 < 5.5 * scale || ch.tone > 0.5) return [];
  const marks: BarkMark[] = [];
  for (let u = 0.08; u < 0.72; u += 0.08 + rng() * 0.06) {
    const sample = sampleChainAt(ch, u);
    const normA = sample.angle + Math.PI / 2;
    const span = sample.w * (0.42 + rng() * 0.28);
    const offset = (rng() - 0.5) * sample.w * 0.34;
    const cx = sample.x + Math.cos(normA) * offset;
    const cy = sample.y + Math.sin(normA) * offset;
    const tangLen = (4 + rng() * 6) * scale;
    marks.push({
      pts: [
        [
          cx - Math.cos(sample.angle) * tangLen * 0.5,
          cy - Math.sin(sample.angle) * tangLen * 0.5,
        ],
        [
          cx + Math.cos(normA) * span * 0.24,
          cy + Math.sin(normA) * span * 0.24,
        ],
        [
          cx + Math.cos(sample.angle) * tangLen * 0.5,
          cy + Math.sin(sample.angle) * tangLen * 0.5,
        ],
      ],
      width: (0.75 + rng() * 0.7) * scale,
      alpha: 0.34 + rng() * 0.24,
    });
  }
  return marks;
}

/**
 * Generates a compact, gnarly Chinese Sumi-e plum/mountain-shrub bough anchored cleanly
 * in the upper-right sky zone — clear of the Earth globe on the left and (⌘K) pill above.
 */
export function generateSumiBranchGraph(
  width = 400,
  height = 320,
  seed = 202618
): SumiBranchGraph {
  const rng = mulberry32(seed);
  const scale = Math.max(0.58, Math.min(1.15, Math.min(width / 400, height / 320)));
  const safeTopMinY = Math.max(54, Math.round(height * 0.175));
  const safeLeftMinX = width * 0.16;

  // Root entry carefully below TopNav right utility pills
  const rootX = width + 8 * scale;
  const rootY = Math.max(safeTopMinY + 6 * scale, height * 0.205);

  // Gnarled calligraphic bends (折笔顿挫: organic dip, knot lift, upward-left crest, iron-wire tip)
  const trunkControlPts: Point2D[] = [
    [rootX, rootY],
    [width * 0.84, rootY + height * 0.08],
    [width * 0.69, rootY + height * 0.055],
    [width * 0.55, rootY + height * 0.16],
    [width * 0.41, rootY + height * 0.205],
    [width * 0.31, rootY + height * 0.155],
    [width * 0.22, rootY + height * 0.215],
  ];
  const trunkW0 = 11.4 * scale;
  const mainBough = createChain(trunkControlPts, trunkW0, 0, 0, {
    flare: 0.12,
    hold: 0.6,
    endRatio: 0.05,
  });

  const allChainsForCrossCheck: BranchChain[] = [mainBough];
  const ginkgoBudget = { remaining: 2 };

  const expandSubGroup = (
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
      const len = mainBough.totalLen * (baseLenScales[i] ?? 0.3);
      const w0 = Math.min(fork.w * parentWidthCap, len * 0.064);
      const pts1 = growLimb(rng, fork.x, fork.y, ang, len, w0, {
        steps: 8,
        gravity: gravityBase,
        stiffness: 6.5 * scale,
        jitter: 0.14,
        kink: 0.25,
        hold: 0.58,
        minY: safeTopMinY,
        minX: safeLeftMinX,
      });

      const limb1 = createChain(pts1, w0, 1, tone, {
        flare: collarScale,
        hold: 0.62,
        endRatio: 0.08,
      });
      allChainsForCrossCheck.push(limb1);
      chains.push(limb1);
      barkMarks.push(...buildBarkMarksForChain(limb1, rng, scale));

      const d2Us = [0.36, 0.64];
      let side = i % 2 === 0 ? -1 : 1;
      for (let j = 0; j < d2Us.length; j += 1) {
        const u2 = d2Us[j];
        const p2 = sampleChainAt(limb1, u2);
        const len2 = limb1.totalLen * (0.48 - j * 0.08) * (0.85 + rng() * 0.24);
        const w2 = Math.min(p2.w * 0.74, len2 * 0.056);

        let pts2: Point2D[] | null = null;
        for (const sd of [side, -side]) {
          const a2 = p2.angle + sd * (0.42 - 0.1 * u2 + (rng() - 0.5) * 0.16);
          const candidate = growLimb(rng, p2.x, p2.y, a2, len2, w2, {
            steps: 6,
            gravity: gravityBase * 0.85,
            stiffness: 5.2 * scale,
            jitter: 0.13,
            kink: 0.2,
            hold: 0.6,
            minY: safeTopMinY,
            minX: safeLeftMinX * 0.92,
          });
          if (!segmentsCross(candidate, allChainsForCrossCheck, limb1)) {
            pts2 = candidate;
            break;
          }
        }
        side = -side;
        if (!pts2) continue;

        const limb2 = createChain(pts2, w2, 2, tone, {
          flare: 0.18,
          hold: 0.66,
          endRatio: 0.12,
        });
        chains.push(limb2);

        if (j === 1) {
          const p3 = sampleChainAt(limb2, 0.52 + rng() * 0.14);
          const len3 = limb2.totalLen * (0.48 + rng() * 0.16);
          const w3 = Math.min(p3.w * 0.72, 1.35 * scale);
          const a3 = p3.angle + side * (0.34 + (rng() - 0.5) * 0.18);
          const pts3 = growLimb(rng, p3.x, p3.y, a3, len3, w3, {
            steps: 5,
            gravity: gravityBase * 0.7,
            stiffness: 4.0 * scale,
            jitter: 0.12,
            kink: 0.16,
            hold: 0.7,
            minY: safeTopMinY,
            minX: safeLeftMinX * 0.9,
          });
          const limb3 = createChain(pts3, w3, 3, tone, {
            flare: 0.12,
            hold: 0.72,
            endRatio: 0.18,
          });
          chains.push(limb3);
          populateClustersForChain(
            limb3,
            rng,
            width,
            height,
            scale,
            tone < 0.5,
            leaves,
            mossDots,
            ginkgoBudget
          );
        }

        populateClustersForChain(
          limb2,
          rng,
          width,
          height,
          scale,
          tone < 0.5,
          leaves,
          mossDots,
          ginkgoBudget
        );
      }

      populateClustersForChain(
        limb1,
        rng,
        width,
        height,
        scale,
        tone < 0.5,
        leaves,
        mossDots,
        ginkgoBudget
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

  // Group 1: Main bough + crisp upper tip twig
  const trunkGroup: BranchGroupData = {
    pivot: { x: rootX, y: rootY },
    chains: [mainBough],
    leaves: [],
    mossDots: [],
    barkMarks: buildBarkMarksForChain(mainBough, rng, scale),
  };
  populateClustersForChain(
    mainBough,
    rng,
    width,
    height,
    scale,
    false,
    trunkGroup.leaves,
    trunkGroup.mossDots,
    ginkgoBudget
  );

  const crownEnd = expandSubGroup(
    0.72,
    [Math.PI * 1.1],
    [0.24],
    0.66,
    0.16,
    0.1,
    0
  );
  trunkGroup.chains.push(...crownEnd.chains);
  trunkGroup.leaves.push(...crownEnd.leaves);
  trunkGroup.mossDots.push(...crownEnd.mossDots);

  // Group 2: Sweeping upper-left & outward ascending forks (acute 25°–48° angle, no thick elbow)
  const midLimbGroup = expandSubGroup(
    0.43,
    [Math.PI * 1.08, Math.PI * 0.92],
    [0.34, 0.26],
    0.68,
    0.2,
    0.11,
    0
  );

  // Group 3: Slender gently arching lower-left & lower-right balance twigs (zero 90° straight drops!)
  const dropShootGroup = expandSubGroup(
    0.25,
    [Math.PI * 0.8, Math.PI * 0.68],
    [0.31, 0.2],
    0.55,
    0.16,
    0.16,
    0
  );

  // Group 4: Distant pale-ink recessed branches (淡墨护枝 — organic undulating contour)
  const backPts: Point2D[] = [
    [width + 8 * scale, safeTopMinY - 2 * scale],
    [width * 0.86, safeTopMinY + height * 0.052],
    [width * 0.73, safeTopMinY + height * 0.032],
    [width * 0.58, safeTopMinY + height * 0.088],
    [width * 0.48, safeTopMinY + height * 0.072],
  ];
  const backMain = createChain(backPts, 6.0 * scale, 0, 1, {
    flare: 0.1,
    hold: 0.64,
    endRatio: 0.12,
  });
  const backFork = sampleChainAt(backMain, 0.52);
  const backSubPts = growLimb(
    rng,
    backFork.x,
    backFork.y,
    Math.PI * 0.92,
    105 * scale,
    2.1 * scale,
    {
      steps: 6,
      gravity: 0.14,
      stiffness: 6.0 * scale,
      jitter: 0.12,
      kink: 0.14,
      hold: 0.64,
      minY: safeTopMinY - 2 * scale,
      minX: safeLeftMinX * 1.1,
    }
  );
  const backSub = createChain(backSubPts, 2.1 * scale, 1, 1, {
    flare: 0.18,
    hold: 0.68,
    endRatio: 0.15,
  });
  const backGroup: BranchGroupData = {
    pivot: { x: width + 8 * scale, y: safeTopMinY - 4 * scale },
    chains: [backMain, backSub],
    leaves: [],
    mossDots: [],
    barkMarks: [],
  };
  populateClustersForChain(
    backSub,
    rng,
    width,
    height,
    scale,
    false,
    backGroup.leaves,
    backGroup.mossDots,
    ginkgoBudget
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
  const rgb = tone > 0.5 ? "64, 62, 58" : "22, 22, 20";
  const baseAlpha = tone > 0.5 ? 0.3 : 0.84;

  // Pass 1: Two-stage soft capillary wet-ink under-wash
  const haloPath = buildContourPath(chain, 1.24, seed * 0.13);
  ctx.fillStyle = `rgba(${rgb}, ${tone > 0.5 ? 0.045 : 0.1})`;
  ctx.fill(haloPath);

  const midWashPath = buildContourPath(chain, 0.96, seed * 0.19 + 3.1);
  ctx.fillStyle = `rgba(${rgb}, ${tone > 0.5 ? 0.1 : 0.25})`;
  ctx.fill(midWashPath);

  const normals: Point2D[] = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  });

  // Pass 2: Strassmann Bristle Strands — pigment pooling on rims + dry-brush flying white (飞白)
  const bristles = Math.max(7, Math.min(28, Math.round(w0 * 2.1)));
  const dryFrom = tone > 0.5 ? 0.2 : 0.3;
  const dryness = tone > 0.5 ? 0.44 : 0.58;
  const tipSide = tone > 0.5 ? 0.12 : 0.44;
  const streakScale = Math.max(24, totalLen * 0.2);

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
        `rgba(${rgb}, ${Math.min(0.95, Math.max(0.05, run[idx].a)).toFixed(3)})`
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
    const sideInk = 1 + 0.6 * side;
    const sideDry = 1 - 0.55 * side;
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
        (1 - 0.28 * t) *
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
        a: Math.min(0.76, alpha * (bristles * 0.16)),
      });
    }
    flushRun(run, startOpen, false);
  }
}

/**
 * Loaded-brush two-tone rounded teardrop leaf dab (点叶 + 点墨).
 */
function paintLoadedInkLeaf(
  ctx: CanvasRenderingContext2D,
  leaf: LeafDab,
  rgb: string
): void {
  const reso = 14;
  const seedOff = (leaf.seed % 997) * 0.07;
  const cosA = Math.cos(leaf.angle);
  const sinA = Math.sin(leaf.angle);

  const buildProfile = (scaleW: number, skewY: number) => {
    const left: Point2D[] = [];
    const right: Point2D[] = [];
    for (let i = 0; i <= reso; i += 1) {
      const t = i / reso;
      // Rounder painterly teardrop belly peaking near t=0.32 and tapering smoothly to tip
      const env =
        Math.pow(Math.sin(t * Math.PI), 0.62) * Math.pow(1 - t * 0.28, 0.45);
      const nMod = 0.8 + 0.4 * inkNoise(t * 2.4, seedOff);
      const lx = t * leaf.length;
      const hw = (leaf.width * scaleW * env * nMod) / 2;
      const cOffset = leaf.width * skewY * Math.sin(t * Math.PI);
      left.push([
        leaf.x + lx * cosA - (cOffset + hw) * sinA,
        leaf.y + lx * sinA + (cOffset + hw) * cosA,
      ]);
      right.push([
        leaf.x + lx * cosA - (cOffset - hw) * sinA,
        leaf.y + lx * sinA + (cOffset - hw) * cosA,
      ]);
    }
    const p = new Path2D();
    p.moveTo(leaf.x, leaf.y);
    for (let i = 1; i < left.length; i += 1) p.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i -= 1) p.lineTo(right[i][0], right[i][1]);
    p.closePath();
    return p;
  };

  // Pale wet-ink watercolor belly
  const outerPath = buildProfile(1.0, leaf.tipBias * 0.14);
  ctx.fillStyle = `rgba(${rgb}, ${(leaf.alpha * 0.54).toFixed(3)})`;
  ctx.fill(outerPath);

  // Darker ink-loaded spine/tip core (点墨)
  const corePath = buildProfile(0.56, leaf.tipBias * 0.28);
  ctx.fillStyle = `rgba(${rgb}, ${(leaf.alpha * 0.78).toFixed(3)})`;
  ctx.fill(corePath);
}

/**
 * Irregular noise-modulated moss blot (点苔).
 */
function paintMossDot(ctx: CanvasRenderingContext2D, dot: MossDot, seed: number): void {
  const steps = 12;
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
 * Creates a reusable hand-painted watercolor golden Ginkgo leaf sprite canvas.
 */
export function bakeGinkgoSprite(sizePx = 56): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = sizePx * 0.5;
  const cy = sizePx * 0.78;
  const r = sizePx * 0.54;

  ctx.strokeStyle = "rgba(138, 92, 34, 0.85)";
  ctx.lineWidth = Math.max(1.1, sizePx * 0.032);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy + sizePx * 0.14);
  ctx.quadraticCurveTo(cx - sizePx * 0.03, cy + sizePx * 0.06, cx, cy);
  ctx.stroke();

  const fan = new Path2D();
  fan.moveTo(cx, cy);
  fan.bezierCurveTo(
    cx - r * 0.75,
    cy - r * 0.18,
    cx - r * 0.92,
    cy - r * 0.88,
    cx - r * 0.36,
    cy - r * 0.98
  );
  fan.quadraticCurveTo(cx - r * 0.08, cy - r * 1.0, cx, cy - r * 0.68);
  fan.quadraticCurveTo(cx + r * 0.08, cy - r * 1.0, cx + r * 0.36, cy - r * 0.98);
  fan.bezierCurveTo(
    cx + r * 0.92,
    cy - r * 0.88,
    cx + r * 0.75,
    cy - r * 0.18,
    cx,
    cy
  );
  fan.closePath();

  const grad = ctx.createRadialGradient(
    cx,
    cy - r * 0.15,
    r * 0.08,
    cx,
    cy - r * 0.55,
    r * 1.05
  );
  grad.addColorStop(0, "rgba(166, 102, 26, 0.94)");
  grad.addColorStop(0.55, "rgba(218, 152, 54, 0.9)");
  grad.addColorStop(1, "rgba(242, 208, 128, 0.84)");
  ctx.fillStyle = grad;
  ctx.fill(fan);

  ctx.strokeStyle = "rgba(128, 78, 20, 0.28)";
  ctx.lineWidth = Math.max(0.7, sizePx * 0.016);
  const veinAngles = [-0.46, -0.28, -0.11, 0.11, 0.28, 0.46];
  for (const va of veinAngles) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.06);
    ctx.lineTo(
      cx + Math.sin(va) * r * 0.82,
      cy - Math.cos(va) * r * 0.84
    );
    ctx.stroke();
  }

  return canvas;
}

/**
 * Creates a delicate translucent ink-wash petal sprite canvas.
 */
export function bakeInkPetalSprite(sizePx = 32): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = sizePx * 0.5;
  const cy = sizePx * 0.5;
  const p = new Path2D();
  p.moveTo(cx - sizePx * 0.34, cy);
  p.quadraticCurveTo(
    cx - sizePx * 0.04,
    cy - sizePx * 0.28,
    cx + sizePx * 0.34,
    cy - sizePx * 0.04
  );
  p.quadraticCurveTo(
    cx + sizePx * 0.02,
    cy + sizePx * 0.24,
    cx - sizePx * 0.34,
    cy
  );
  p.closePath();

  const grad = ctx.createLinearGradient(0, cy, sizePx, cy);
  grad.addColorStop(0, "rgba(68, 65, 60, 0.42)");
  grad.addColorStop(1, "rgba(32, 31, 29, 0.72)");
  ctx.fillStyle = grad;
  ctx.fill(p);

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
  ginkgoSprite: HTMLCanvasElement;
  inkPetalSprite: HTMLCanvasElement;
}

function paintBranchGroupToCanvas(
  group: BranchGroupData,
  width: number,
  height: number,
  dpr: number,
  ginkgoSprite: HTMLCanvasElement,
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

  for (const leaf of group.leaves) {
    if (leaf.kind === "ginkgo") {
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.angle + Math.PI / 2);
      ctx.globalAlpha = leaf.alpha;
      const sz = Math.max(leaf.length, leaf.width) * 1.4;
      ctx.drawImage(ginkgoSprite, -sz * 0.5, -sz * 0.78, sz, sz);
      ctx.restore();
    } else {
      const leafRgb = group.chains[0]?.tone > 0.5 ? "64, 62, 58" : "24, 24, 22";
      paintLoadedInkLeaf(ctx, leaf, leafRgb);
    }
  }

  return canvas;
}

/**
 * Bakes the 4 articulated tree layers + reusable leaf sprites once per layout size / DPR.
 */
export function bakeArticulatedBranchLayers(
  graph: SumiBranchGraph,
  dpr = 1
): BakedSumiBranchLayers {
  const ginkgoSprite = bakeGinkgoSprite(Math.round(56 * Math.min(2, dpr)));
  const inkPetalSprite = bakeInkPetalSprite(Math.round(32 * Math.min(2, dpr)));

  return {
    backLayer: {
      canvas: paintBranchGroupToCanvas(
        graph.backGroup,
        graph.width,
        graph.height,
        dpr,
        ginkgoSprite,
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
        ginkgoSprite,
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
        ginkgoSprite,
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
        ginkgoSprite,
        404
      ),
      pivot: graph.dropShootGroup.pivot,
    },
    ginkgoSprite,
    inkPetalSprite,
  };
}
