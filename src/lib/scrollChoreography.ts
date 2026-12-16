export type AtlasActId = "act-01" | "act-02" | "act-03" | "act-04" | "act-05";

export interface AtlasActMeta {
  id: AtlasActId;
  indexLabel: string;
  code: string;
  titleZh: string;
  subtitleEn: string;
  anchorProgress: number;
  range: readonly [number, number];
}

export interface AtlasStagePose {
  offsetX: number;
  offsetY: number;
  scaleMultiplier: number;
  arcBoost: number;
  pillsAlpha: number;
}

export interface FirstFoldHudMotion {
  leftAlpha: number;
  leftOffsetX: number;
  rightAlpha: number;
  rightOffsetX: number;
  dockAlpha: number;
  dockOffsetY: number;
  cueAlpha: number;
  interactive: boolean;
  headerElevated: boolean;
  canopyAlphaScale: number;
}

export interface ScrollChoreographySnapshot {
  progress: number;
  activeActId: AtlasActId;
  activeActIndex: number;
  stagePose: AtlasStagePose;
  hud: FirstFoldHudMotion;
}

export const DEFAULT_STAGE_POSE: AtlasStagePose = {
  offsetX: 0,
  offsetY: 0,
  scaleMultiplier: 1,
  arcBoost: 0,
  pillsAlpha: 1,
};

export const ATLAS_ACTS: readonly AtlasActMeta[] = [
  {
    id: "act-01",
    indexLabel: "01",
    code: "ATLAS",
    titleZh: "首屏星图",
    subtitleEn: "Living Particle Stage",
    anchorProgress: 0,
    range: [0, 0.2],
  },
  {
    id: "act-02",
    indexLabel: "02",
    code: "WORKS",
    titleZh: "旗舰长卷",
    subtitleEn: "Flagship Systems & Gateways",
    anchorProgress: 0.3,
    range: [0.2, 0.46],
  },
  {
    id: "act-03",
    indexLabel: "03",
    code: "INFRA",
    titleZh: "基建地平线",
    subtitleEn: "Global Edge Mesh Horizon",
    anchorProgress: 0.57,
    range: [0.46, 0.7],
  },
  {
    id: "act-04",
    indexLabel: "04",
    code: "CRAFT",
    titleZh: "墨尘工坊",
    subtitleEn: "Engineering Craft & Open Lab",
    anchorProgress: 0.79,
    range: [0.7, 0.88],
  },
  {
    id: "act-05",
    indexLabel: "05",
    code: "SEAL",
    titleZh: "终章落款",
    subtitleEn: "Archival Seal & Colophon",
    anchorProgress: 0.96,
    range: [0.88, 1],
  },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPose(a: AtlasStagePose, b: AtlasStagePose, t: number): AtlasStagePose {
  return {
    offsetX: lerp(a.offsetX, b.offsetX, t),
    offsetY: lerp(a.offsetY, b.offsetY, t),
    scaleMultiplier: lerp(a.scaleMultiplier, b.scaleMultiplier, t),
    arcBoost: lerp(a.arcBoost, b.arcBoost, t),
    pillsAlpha: lerp(a.pillsAlpha, b.pillsAlpha, t),
  };
}

const POSE_ACT_01: AtlasStagePose = {
  offsetX: 0,
  offsetY: 0,
  scaleMultiplier: 1.0,
  arcBoost: 0.0,
  pillsAlpha: 1.0,
};

const POSE_ACT_02: AtlasStagePose = {
  offsetX: 1.14,
  offsetY: 0.02,
  scaleMultiplier: 1.24,
  arcBoost: 0.28,
  pillsAlpha: 0.78,
};

const POSE_ACT_03: AtlasStagePose = {
  offsetX: 0.0,
  offsetY: -1.58,
  scaleMultiplier: 1.56,
  arcBoost: 0.72,
  pillsAlpha: 0.56,
};

const POSE_ACT_04: AtlasStagePose = {
  offsetX: 0.84,
  offsetY: 0.16,
  scaleMultiplier: 0.94,
  arcBoost: 0.14,
  pillsAlpha: 0.0,
};

const POSE_ACT_05: AtlasStagePose = {
  offsetX: 0.0,
  offsetY: 0.44,
  scaleMultiplier: 0.62,
  arcBoost: 0.18,
  pillsAlpha: 0.0,
};

export function resolveActiveActIndex(progress: number): number {
  const p = clamp01(progress);
  for (let i = ATLAS_ACTS.length - 1; i >= 0; i -= 1) {
    if (p >= ATLAS_ACTS[i].range[0]) {
      return i;
    }
  }
  return 0;
}

export function computeScrollChoreography(rawProgress: number): ScrollChoreographySnapshot {
  const progress = clamp01(rawProgress);
  const activeActIndex = resolveActiveActIndex(progress);
  const activeActId = ATLAS_ACTS[activeActIndex].id;

  let stagePose: AtlasStagePose;
  if (progress < 0.22) {
    stagePose = lerpPose(POSE_ACT_01, POSE_ACT_02, smoothstep(0.05, 0.21, progress));
  } else if (progress < 0.5) {
    stagePose = lerpPose(POSE_ACT_02, POSE_ACT_03, smoothstep(0.38, 0.49, progress));
  } else if (progress < 0.74) {
    stagePose = lerpPose(POSE_ACT_03, POSE_ACT_04, smoothstep(0.62, 0.73, progress));
  } else {
    stagePose = lerpPose(POSE_ACT_04, POSE_ACT_05, smoothstep(0.82, 0.92, progress));
  }

  const leftExit = smoothstep(0.02, 0.145, progress);
  const rightExit = smoothstep(0.035, 0.16, progress);
  const dockExit = smoothstep(0.045, 0.175, progress);
  const cueExit = smoothstep(0.0, 0.045, progress);

  const hud: FirstFoldHudMotion = {
    leftAlpha: 1 - leftExit,
    leftOffsetX: -28 * leftExit,
    rightAlpha: 1 - rightExit,
    rightOffsetX: 28 * rightExit,
    dockAlpha: 1 - dockExit,
    dockOffsetY: 22 * dockExit,
    cueAlpha: 1 - cueExit,
    interactive: progress < 0.14,
    headerElevated: progress > 0.025,
    canopyAlphaScale: lerp(1.0, 0.62, smoothstep(0.06, 0.24, progress)),
  };

  return {
    progress,
    activeActId,
    activeActIndex,
    stagePose,
    hud,
  };
}
