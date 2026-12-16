// 已查 awesome-ui v3.19.0 registry 无对应组件（水墨丹枫折枝与全视口耦合飘叶专属组件）。
import React, { useEffect, useRef, useState } from "react";
import {
  bakeArticulatedBranchLayers,
  bakeMapleLeafSprite,
  generateSumiBranchGraph,
  mulberry32,
  type BakedBranchLayer,
  type BakedSumiBranchLayers,
} from "./sumiBranchEngine";

type LeafVariant = "cinnabar" | "amber" | "ink" | "russet";
type DepthPlane = "near" | "mid" | "far";
type LeafLane = "earth" | "card";

interface TwigAnchor {
  u: number;
  v: number;
  prefer: LeafVariant;
}

interface StageBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DriftingMapleLeaf {
  variant: LeafVariant;
  plane: DepthPlane;
  lane: LeafLane;
  x: number;
  y: number;
  size: number;
  baseAlpha: number;
  baseDriftX: number;
  baseFallY: number;
  swingPhase: number;
  swingFreq: number;
  swingAmp: number;
  baseRot: number;
  spinAccum: number;
  spinSpeed: number;
  rollPhase: number;
  rollSpeed: number;
  pitchPhase: number;
  pitchSpeed: number;
  wakeVx: number;
  wakeVy: number;
  wakeSpin: number;
  age: number;
  life: number;
  ephemeral?: boolean;
}

const LEAF_URLS: Record<LeafVariant, string> = {
  cinnabar: "/sumi-art/leaf-cinnabar.webp",
  amber: "/sumi-art/leaf-amber.webp",
  ink: "/sumi-art/leaf-ink.webp",
  russet: "/sumi-art/leaf-russet.webp",
};

// Curated normalized anchors mapped directly onto painted maple clusters in maple-branch.webp
const TWIG_ANCHORS: readonly TwigAnchor[] = [
  { u: 0.28, v: 0.87, prefer: "cinnabar" }, // 0: lower-left overhanging burnt cinnabar tip
  { u: 0.11, v: 0.56, prefer: "cinnabar" }, // 1: far-left airy branch tip
  { u: 0.48, v: 0.57, prefer: "russet" }, // 2: center crimson cluster
  { u: 0.58, v: 0.67, prefer: "russet" }, // 3: lower-center deep crimson cluster
  { u: 0.72, v: 0.55, prefer: "ink" }, // 4: mid-right sumi charcoal cluster
  { u: 0.93, v: 0.38, prefer: "amber" }, // 5: far-right warm amber leaf cluster
  { u: 0.71, v: 0.16, prefer: "cinnabar" }, // 6: upper crown vermilion cluster
  { u: 0.25, v: 0.39, prefer: "cinnabar" }, // 7: upper-left branchlet tip
  { u: 0.86, v: 0.48, prefer: "ink" }, // 8: right lower mist cluster
];

interface LeafSlotPreset {
  plane: DepthPlane;
  lane: LeafLane;
  variant: LeafVariant;
  anchorIdx: number;
  initialAgeFraction: number;
}

// 12 coordinated slots: "earth" lane glides southwest past the globe limb;
// "card" lane descends across the right sky corridor above, around & below the Weather Card.
const DESKTOP_SLOTS: readonly LeafSlotPreset[] = [
  { plane: "near", lane: "earth", variant: "cinnabar", anchorIdx: 0, initialAgeFraction: 0.14 },
  { plane: "near", lane: "card", variant: "amber", anchorIdx: 5, initialAgeFraction: 0.32 },
  { plane: "near", lane: "card", variant: "russet", anchorIdx: 3, initialAgeFraction: 0.76 },
  { plane: "near", lane: "earth", variant: "russet", anchorIdx: 2, initialAgeFraction: 0.52 },
  { plane: "mid", lane: "earth", variant: "cinnabar", anchorIdx: 1, initialAgeFraction: 0.28 },
  { plane: "mid", lane: "card", variant: "cinnabar", anchorIdx: 6, initialAgeFraction: 0.58 },
  { plane: "mid", lane: "card", variant: "ink", anchorIdx: 4, initialAgeFraction: 0.84 },
  { plane: "mid", lane: "earth", variant: "amber", anchorIdx: 7, initialAgeFraction: 0.66 },
  { plane: "mid", lane: "card", variant: "cinnabar", anchorIdx: 3, initialAgeFraction: 0.12 },
  { plane: "far", lane: "earth", variant: "ink", anchorIdx: 1, initialAgeFraction: 0.42 },
  { plane: "far", lane: "card", variant: "ink", anchorIdx: 8, initialAgeFraction: 0.46 },
  { plane: "far", lane: "card", variant: "amber", anchorIdx: 5, initialAgeFraction: 0.90 },
];

const MOBILE_SLOTS: readonly LeafSlotPreset[] = [
  { plane: "near", lane: "card", variant: "cinnabar", anchorIdx: 0, initialAgeFraction: 0.18 },
  { plane: "mid", lane: "card", variant: "amber", anchorIdx: 5, initialAgeFraction: 0.42 },
  { plane: "mid", lane: "earth", variant: "russet", anchorIdx: 3, initialAgeFraction: 0.56 },
  { plane: "far", lane: "card", variant: "ink", anchorIdx: 4, initialAgeFraction: 0.32 },
];

function computeBranchBox(
  wrap: HTMLDivElement,
  stage: HTMLDivElement,
  vw: number,
  vh: number
): StageBox {
  const sRect = stage.getBoundingClientRect();
  const wRect = wrap.getBoundingClientRect();
  if (wRect.width >= 20 && wRect.height >= 20) {
    return {
      left: wRect.left - sRect.left,
      top: wRect.top - sRect.top,
      width: wRect.width,
      height: wRect.height,
    };
  }
  const fallbackW = Math.min(480, Math.max(220, vw * 0.26));
  const fallbackH = fallbackW * (588 / 880);
  const fallbackTop = Math.min(58, Math.max(44, vh * 0.05));
  return {
    left: vw - fallbackW,
    top: fallbackTop,
    width: fallbackW,
    height: fallbackH,
  };
}

function measureWeatherCardBox(stage: HTMLDivElement): StageBox | null {
  if (typeof document === "undefined") return null;
  const livingStage = document.querySelector("[data-living-stage]");
  if (livingStage?.getAttribute("data-hud-interactive") === "false") return null;
  const el = document.querySelector("[data-region-weather-card]");
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return null;
  const sRect = stage.getBoundingClientRect();
  return {
    left: rect.left - sRect.left,
    top: rect.top - sRect.top,
    width: rect.width,
    height: rect.height,
  };
}

function stepLeafPhysics(
  p: DriftingMapleLeaf,
  dt: number,
  vw: number,
  vh: number,
  breezePos: number,
  cardBox: StageBox | null
): void {
  p.age += dt;
  p.swingPhase += p.swingFreq * dt;
  p.rollPhase += p.rollSpeed * dt;
  p.pitchPhase += p.pitchSpeed * dt;
  p.spinAccum += (p.spinSpeed + p.wakeSpin) * dt;

  // Coupled-pendulum horizontal glide + buoyant stall at each turning crest
  const pendCos = Math.cos(p.swingPhase);
  const heightScale = Math.max(0.76, Math.min(1.22, vh / 920));
  let vx = p.baseDriftX + pendCos * p.swingAmp + breezePos * -16 + p.wakeVx;
  let vy =
    p.baseFallY *
      (0.36 + 0.66 * Math.abs(Math.sin(p.swingPhase))) *
      heightScale +
    p.wakeVy;

  // Gentle aerodynamic slipstream deflecting leaves gracefully around the Weather Card text core
  if (vw >= 1024 && cardBox) {
    const padX = 18;
    const padY = 14;
    const cLeft = cardBox.left - padX;
    const cRight = cardBox.left + cardBox.width + padX;
    const cTop = cardBox.top - padY;
    const cBottom = cardBox.top + cardBox.height + padY;
    if (p.x > cLeft && p.x < cRight && p.y > cTop && p.y < cBottom) {
      const cardCenterX = cardBox.left + cardBox.width * 0.45;
      vx += p.x < cardCenterX ? -34 : 30;
      vy += 12;
      p.wakeSpin += (p.x < cardCenterX ? -0.35 : 0.35) * dt;
    }
  }

  // Corridor & screen margin guards keep leaves dancing in the open right sky cleanly
  const corridorMinX = p.lane === "card" ? vw * 0.62 : vw * 0.49;
  if (p.x < corridorMinX) {
    vx += (corridorMinX - p.x) * 0.42;
  }
  const marginMaxX = vw - 22;
  if (p.x > marginMaxX) {
    vx -= (p.x - marginMaxX) * 0.58;
  }

  p.x += vx * dt;
  p.y += vy * dt;

  const wakeDamp = Math.exp(-3.4 * dt);
  p.wakeVx *= wakeDamp;
  p.wakeVy *= wakeDamp;
  p.wakeSpin *= wakeDamp;
}

function spawnMapleLeaf(
  vw: number,
  vh: number,
  branch: StageBox,
  cardBox: StageBox | null,
  rng: () => number,
  plane: DepthPlane,
  lane: LeafLane,
  variant: LeafVariant,
  anchorIdx: number,
  initialAgeFraction = 0,
  ephemeral = false
): DriftingMapleLeaf {
  const anchor = TWIG_ANCHORS[anchorIdx % TWIG_ANCHORS.length];
  const vwScale = Math.max(0.66, Math.min(1.16, vw / 1600));
  const mobileFactor = vw < 768 ? 0.78 : 1.0;

  let size: number;
  let baseAlpha: number;
  let fallBase: number;
  let swingBase: number;
  let lifeBase: number;

  if (plane === "near") {
    size = (54 + rng() * 16) * vwScale * mobileFactor;
    baseAlpha = 0.90 + rng() * 0.06;
    fallBase = lane === "card" ? 45 + rng() * 12 : 34 + rng() * 13;
    swingBase = lane === "card" ? 36 + rng() * 20 : 48 + rng() * 22;
    lifeBase = lane === "card" ? 13.5 + rng() * 4.0 : 10.2 + rng() * 3.4;
  } else if (plane === "mid") {
    size = (40 + rng() * 14) * vwScale * mobileFactor;
    baseAlpha = 0.78 + rng() * 0.1;
    fallBase = lane === "card" ? 40 + rng() * 12 : 29 + rng() * 12;
    swingBase = lane === "card" ? 32 + rng() * 18 : 38 + rng() * 20;
    lifeBase = lane === "card" ? 14.5 + rng() * 4.2 : 11.2 + rng() * 3.6;
  } else {
    size = (28 + rng() * 10) * vwScale * mobileFactor;
    baseAlpha = 0.44 + rng() * 0.14;
    fallBase = lane === "card" ? 34 + rng() * 11 : 24 + rng() * 10;
    swingBase = lane === "card" ? 26 + rng() * 15 : 28 + rng() * 16;
    lifeBase = lane === "card" ? 15.5 + rng() * 4.5 : 12.2 + rng() * 4.0;
  }

  const jitterX = (rng() - 0.5) * 14 * vwScale;
  const jitterY = (rng() - 0.5) * 12 * vwScale;
  const x = Math.min(vw - 24, Math.max(vw * 0.54, branch.left + anchor.u * branch.width + jitterX));
  const y = Math.max(46, branch.top + anchor.v * branch.height + jitterY);
  const baseDriftX =
    lane === "card"
      ? (-4.5 + rng() * 9.5) * vwScale
      : -(10 + rng() * 13) * vwScale;

  const leaf: DriftingMapleLeaf = {
    variant,
    plane,
    lane,
    x,
    y,
    size,
    baseAlpha,
    baseDriftX,
    baseFallY: fallBase,
    swingPhase: rng() * Math.PI * 2,
    swingFreq: 0.72 + rng() * 0.5,
    swingAmp: swingBase * vwScale,
    baseRot: (rng() - 0.5) * 0.9,
    spinAccum: 0,
    spinSpeed: (rng() - 0.5) * 0.28,
    rollPhase: rng() * Math.PI * 2,
    rollSpeed: 0.85 + rng() * 0.9,
    pitchPhase: rng() * Math.PI * 2,
    pitchSpeed: 0.55 + rng() * 0.65,
    wakeVx: 0,
    wakeVy: 0,
    wakeSpin: 0,
    age: 0,
    life: lifeBase,
    ephemeral,
  };

  if (initialAgeFraction > 0) {
    const targetAge = leaf.life * initialAgeFraction;
    const step = 0.08;
    for (let t = 0; t < targetAge; t += step) {
      stepLeafPhysics(leaf, Math.min(step, targetAge - t), vw, vh, 0, cardBox);
    }
  }

  return leaf;
}

function drawPivotedLayer(
  ctx: CanvasRenderingContext2D,
  layer: BakedBranchLayer,
  w: number,
  h: number,
  angleRad: number
): void {
  ctx.save();
  ctx.translate(layer.pivot.x, layer.pivot.y);
  ctx.rotate(angleRad);
  ctx.translate(-layer.pivot.x, -layer.pivot.y);
  ctx.drawImage(layer.canvas, 0, 0, w, h);
  ctx.restore();
}

export const SumiInkBranch: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const breezeLayerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const imgFailedRef = useRef(imgFailed);
  useEffect(() => {
    imgFailedRef.current = imgFailed;
  }, [imgFailed]);

  useEffect(() => {
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!stage || !wrap || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let vw = Math.max(320, stage.clientWidth || window.innerWidth || 1280);
    let vh = Math.max(360, stage.clientHeight || window.innerHeight || 720);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let branchBox = computeBranchBox(wrap, stage, vw, vh);
    let cardBox = measureWeatherCardBox(stage);

    const procSize = Math.round(96 * Math.min(2, dpr));
    let procSprites: Record<LeafVariant, HTMLCanvasElement> = {
      cinnabar: bakeMapleLeafSprite(procSize, "cinnabar", 511),
      amber: bakeMapleLeafSprite(procSize, "amber", 613),
      ink: bakeMapleLeafSprite(procSize, "ink", 719),
      russet: bakeMapleLeafSprite(procSize, "cinnabar", 823),
    };

    const artSprites: Partial<Record<LeafVariant, HTMLImageElement>> = {};
    let disposed = false;

    if (typeof Image !== "undefined") {
      (Object.keys(LEAF_URLS) as LeafVariant[]).forEach((variant) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          if (!disposed) artSprites[variant] = img;
        };
        img.src = LEAF_URLS[variant];
      });
    }

    let fallbackBaked: BakedSumiBranchLayers | null = null;
    const ensureFallbackLayers = () => {
      if (fallbackBaked || !imgFailedRef.current) return;
      const bw = Math.max(220, Math.round(branchBox.width));
      const bh = Math.max(150, Math.round(branchBox.height));
      fallbackBaked = bakeArticulatedBranchLayers(
        generateSumiBranchGraph(bw, bh, 202629),
        dpr
      );
    };

    const leafRng = mulberry32(90731);
    const buildInitialCascade = (
      w: number,
      h: number,
      bBox: StageBox,
      cBox: StageBox | null
    ): DriftingMapleLeaf[] => {
      const slots = w >= 1024 ? DESKTOP_SLOTS : MOBILE_SLOTS;
      return slots.map((slot) =>
        spawnMapleLeaf(
          w,
          h,
          bBox,
          cBox,
          leafRng,
          slot.plane,
          slot.lane,
          slot.variant,
          slot.anchorIdx,
          slot.initialAgeFraction,
          false
        )
      );
    };

    let leaves = buildInitialCascade(vw, vh, branchBox, cardBox);

    const resizeStage = () => {
      const nextW = Math.max(320, stage.clientWidth || window.innerWidth || 1280);
      const nextH = Math.max(360, stage.clientHeight || window.innerHeight || 720);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      branchBox = computeBranchBox(wrap, stage, nextW, nextH);
      cardBox = measureWeatherCardBox(stage);

      if (Math.abs(nextW - vw) < 2 && Math.abs(nextH - vh) < 2 && nextDpr === dpr) {
        return;
      }
      vw = nextW;
      vh = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);

      const nextProc = Math.round(96 * Math.min(2, dpr));
      procSprites = {
        cinnabar: bakeMapleLeafSprite(nextProc, "cinnabar", 511),
        amber: bakeMapleLeafSprite(nextProc, "amber", 613),
        ink: bakeMapleLeafSprite(nextProc, "ink", 719),
        russet: bakeMapleLeafSprite(nextProc, "cinnabar", 823),
      };
      if (imgFailedRef.current) {
        fallbackBaked = bakeArticulatedBranchLayers(
          generateSumiBranchGraph(
            Math.max(220, Math.round(branchBox.width)),
            Math.max(150, Math.round(branchBox.height)),
            202629
          ),
          dpr
        );
      } else {
        fallbackBaked = null;
      }
      leaves = buildInitialCascade(vw, vh, branchBox, cardBox);
    };

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);

    let inView = true;
    let docVisible =
      typeof document === "undefined" ? true : document.visibilityState !== "hidden";

    let breezeTarget = 0;
    let scrollWindImpulse = 0;
    let canopyScrollScale = 1.0;
    let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
    let lastScrollMs = 0;
    let breezePos = 0;
    let breezeVel = 0;
    let rafId = 0;
    let clockTime = 0;
    let prevMs: number | null = null;
    let lastPtrX = -9999;
    let lastPtrY = -9999;
    let lastPtrMs = 0;
    let lastGustReleaseMs = 0;

    // Gentle autumn breeze swirl whenever Weather / Project Card changes state
    let cardObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
      const cardEl = document.querySelector("[data-region-weather-card]");
      if (cardEl) {
        cardObserver = new MutationObserver(() => {
          if (disposed || reducedMotion) return;
          const activeCard = measureWeatherCardBox(stage);
          if (!activeCard) return;
          const cx = activeCard.left + activeCard.width * 0.5;
          const cy = activeCard.top + activeCard.height * 0.5;
          for (const p of leaves) {
            const dist = Math.hypot(p.x - cx, p.y - cy);
            if (dist < 320) {
              const strength = 1 - dist / 320;
              p.wakeVx += (p.x < cx ? -16 : 14) * strength;
              p.wakeVy += -8 * strength;
              p.wakeSpin += (p.x < cx ? -0.4 : 0.4) * strength;
            }
          }
        });
        cardObserver.observe(cardEl, {
          attributes: true,
          attributeFilter: ["data-card-mode"],
        });
      }
    }

    const getDrawableSprite = (variant: LeafVariant): HTMLImageElement | HTMLCanvasElement => {
      const img = artSprites[variant];
      if (img && img.complete && img.naturalWidth > 0) return img;
      return procSprites[variant];
    };

    const drawSingleLeaf = (p: DriftingMapleLeaf, alpha: number, peelScale: number) => {
      if (alpha < 0.015) return;
      const sprite = getDrawableSprite(p.variant);
      const scaleX = 0.42 + 0.58 * Math.abs(Math.cos(p.rollPhase));
      const scaleY = 0.84 + 0.16 * Math.abs(Math.sin(p.pitchPhase));
      const tiltAngle = Math.cos(p.swingPhase) * 0.56 + p.baseRot + p.spinAccum;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.plane === "near") {
        ctx.shadowColor = "rgba(32, 24, 20, 0.11)";
        ctx.shadowBlur = 7;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 5;
      }
      ctx.translate(p.x, p.y);
      ctx.rotate(tiltAngle);
      ctx.scale(scaleX * peelScale, scaleY * peelScale);
      ctx.drawImage(sprite, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
      ctx.restore();
    };

    const paintFrame = (dt: number) => {
      clockTime += dt;
      branchBox = computeBranchBox(wrap, stage, vw, vh);
      cardBox = measureWeatherCardBox(stage);

      scrollWindImpulse *= Math.exp(-4.2 * dt);
      const combinedTarget = Math.max(-1.15, Math.min(1.15, breezeTarget + scrollWindImpulse));
      const accel = (combinedTarget - breezePos) * 14.0 - breezeVel * 6.5;
      breezeVel += accel * dt;
      breezePos += breezeVel * dt;
      if (vw >= 1024) {
        wrap.style.opacity = String((0.95 * canopyScrollScale).toFixed(3));
      } else {
        wrap.style.opacity = "";
      }

      if (breezeLayerRef.current && !reducedMotion) {
        breezeLayerRef.current.style.transform = `rotate(${(breezePos * 1.15).toFixed(2)}deg)`;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      if (imgFailedRef.current) {
        ensureFallbackLayers();
        if (fallbackBaked) {
          const degToRad = Math.PI / 180;
          const wave = Math.sin(clockTime * 0.72) * 0.45 + breezePos * 0.55;
          const bw = Math.max(220, Math.round(branchBox.width));
          const bh = Math.max(150, Math.round(branchBox.height));
          ctx.save();
          ctx.translate(branchBox.left, branchBox.top);
          drawPivotedLayer(ctx, fallbackBaked.backLayer, bw, bh, wave * 0.4 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.trunkLayer, bw, bh, wave * 0.6 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.midLimbLayer, bw, bh, wave * 1.1 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.dropShootLayer, bw, bh, wave * 1.3 * degToRad);
          ctx.restore();
        }
      }

      if (reducedMotion) {
        for (let i = 0; i < Math.min(4, leaves.length); i += 1) {
          drawSingleLeaf(leaves[i], leaves[i].baseAlpha * 0.85, 1);
        }
        ctx.restore();
        return;
      }

      const order: DepthPlane[] = ["far", "mid", "near"];
      for (const p of leaves) {
        stepLeafPhysics(p, dt, vw, vh, breezePos, cardBox);
      }

      const isMobileStack = vw < 1024;
      const nextLeaves: DriftingMapleLeaf[] = [];
      for (let i = 0; i < leaves.length; i += 1) {
        const p = leaves[i];
        const mobileExpired = isMobileStack && p.y > 245;
        if (p.age >= p.life || p.y > vh * 0.94 || p.x < vw * 0.36 || mobileExpired) {
          if (p.ephemeral) continue;
          const nextAnchor =
            p.lane === "card"
              ? [2, 3, 4, 5, 6, 8][Math.floor(leafRng() * 6)]
              : [0, 1, 2, 7][Math.floor(leafRng() * 4)];
          const preferVariant =
            leafRng() < 0.72 ? p.variant : TWIG_ANCHORS[nextAnchor].prefer;
          nextLeaves.push(
            spawnMapleLeaf(
              vw,
              vh,
              branchBox,
              cardBox,
              leafRng,
              p.plane,
              p.lane,
              preferVariant,
              nextAnchor,
              0,
              false
            )
          );
        } else {
          nextLeaves.push(p);
        }
      }
      leaves = nextLeaves;

      for (const layerPlane of order) {
        for (const p of leaves) {
          if (p.plane !== layerPlane) continue;
          const progress = p.age / p.life;
          const fadeIn = Math.min(1, progress / 0.09);
          const fadeOut = 1 - Math.max(0, (progress - 0.78) / 0.22);
          const corridorFade =
            p.x < vw * 0.45 ? Math.max(0, (p.x - vw * 0.36) / (vw * 0.09)) : 1;
          const horizonFade =
            p.y > vh * 0.86 ? Math.max(0, (vh * 0.94 - p.y) / (vh * 0.08)) : 1;
          const mobileHeightFade = isMobileStack
            ? Math.max(0, Math.min(1, (245 - p.y) / 60))
            : 1;
          const alpha = Math.max(
            0,
            Math.min(
              1,
              fadeIn * fadeOut * corridorFade * horizonFade * mobileHeightFade * p.baseAlpha
            )
          );
          const peelScale = progress < 0.1 ? 0.76 + (progress / 0.1) * 0.24 : 1;
          drawSingleLeaf(p, alpha, peelScale);
        }
      }

      ctx.restore();
    };

    const tick = (nowMs: number) => {
      rafId = 0;
      if (disposed || !inView || !docVisible) return;
      const dt =
        prevMs === null
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      paintFrame(dt);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (disposed || rafId || !inView || !docVisible) return;
      if (reducedMotion) {
        paintFrame(0.016);
        return;
      }
      prevMs = null;
      rafId = requestAnimationFrame(tick);
    };

    startLoop();

    let resizeTimer = 0;
    const scheduleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (disposed) return;
        resizeStage();
        if (reducedMotion) paintFrame(0.016);
      }, 80);
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleResize) : null;
    resizeObserver?.observe(stage);
    resizeObserver?.observe(wrap);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
              if (inView) startLoop();
            },
            { threshold: 0.02 }
          )
        : null;
    intersectionObserver?.observe(stage);

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const nx = e.clientX / Math.max(1, vw) - 0.5;
      const ny = e.clientY / Math.max(1, vh) - 0.5;
      breezeTarget = Math.max(-1.0, Math.min(1.0, nx * 1.35 - ny * 0.45));

      const now = performance.now();
      if (lastPtrX > -9000) {
        const dtPtr = Math.max(0.012, (now - lastPtrMs) / 1000);
        const dvx = Math.max(-520, Math.min(520, (e.clientX - lastPtrX) / dtPtr));
        const dvy = Math.max(-520, Math.min(520, (e.clientY - lastPtrY) / dtPtr));
        const speed = Math.hypot(dvx, dvy);

        if (speed > 24) {
          for (const p of leaves) {
            const dx = p.x - e.clientX;
            const dy = p.y - e.clientY;
            const dist = Math.hypot(dx, dy);
            if (dist < 185) {
              const falloff = 1 - dist / 185;
              p.wakeVx += dvx * 0.16 * falloff;
              p.wakeVy += dvy * 0.14 * falloff;
              p.wakeSpin += ((dx * dvy - dy * dvx) / Math.max(40, dist)) * 0.008 * falloff;
            }
          }

          if (
            speed > 380 &&
            e.clientX > vw * 0.62 &&
            e.clientY < vh * 0.42 &&
            now - lastGustReleaseMs > 1500 &&
            leaves.length < 15
          ) {
            lastGustReleaseMs = now;
            const anchorIdx = Math.floor(leafRng() * TWIG_ANCHORS.length);
            const lane: LeafLane = anchorIdx >= 2 && anchorIdx !== 7 ? "card" : "earth";
            leaves.push(
              spawnMapleLeaf(
                vw,
                vh,
                branchBox,
                cardBox,
                leafRng,
                leafRng() < 0.45 ? "near" : "mid",
                lane,
                TWIG_ANCHORS[anchorIdx].prefer,
                anchorIdx,
                0,
                true
              )
            );
          }
        }
      }
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      lastPtrMs = now;
    };

    const onVisChange = () => {
      docVisible = document.visibilityState !== "hidden";
      if (docVisible) startLoop();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onWindowScroll = () => {
      const nextY = window.scrollY || 0;
      const docH = Math.max(document.documentElement?.scrollHeight || 0, vh * 2);
      const progress = Math.min(1, Math.max(0, nextY / Math.max(1, docH - vh)));
      canopyScrollScale =
        1 - 0.38 * Math.min(1, Math.max(0, (progress - 0.06) / 0.18));
      if (reducedMotion) {
        if (vw >= 1024) {
          wrap.style.opacity = String((0.95 * canopyScrollScale).toFixed(3));
        }
        return;
      }
      const now = performance.now();
      if (lastScrollMs > 0) {
        const dtScroll = Math.max(0.014, (now - lastScrollMs) / 1000);
        const vy = Math.max(-1800, Math.min(1800, (nextY - lastScrollY) / dtScroll));
        if (Math.abs(vy) > 35) {
          scrollWindImpulse = Math.max(-0.85, Math.min(0.85, -vy / 1350));
          const gustX = Math.max(-28, Math.min(28, -Math.abs(vy) * 0.015));
          const gustY = Math.max(-34, Math.min(34, -vy * 0.018));
          for (const p of leaves) {
            const weight = p.plane === "near" ? 1.0 : p.plane === "mid" ? 0.72 : 0.45;
            p.wakeVx = Math.max(-95, Math.min(95, p.wakeVx + gustX * weight * 0.32));
            p.wakeVy = Math.max(-95, Math.min(95, p.wakeVy + gustY * weight * 0.34));
            p.wakeSpin = Math.max(
              -1.8,
              Math.min(1.8, p.wakeSpin + (vy > 0 ? -0.16 : 0.16) * weight)
            );
          }
          if (
            Math.abs(vy) > 720 &&
            now - lastGustReleaseMs > 1400 &&
            leaves.length < 15
          ) {
            lastGustReleaseMs = now;
            const anchorIdx = Math.floor(leafRng() * TWIG_ANCHORS.length);
            const lane: LeafLane = anchorIdx >= 2 && anchorIdx !== 7 ? "card" : "earth";
            leaves.push(
              spawnMapleLeaf(
                vw,
                vh,
                branchBox,
                cardBox,
                leafRng,
                leafRng() < 0.45 ? "near" : "mid",
                lane,
                TWIG_ANCHORS[anchorIdx].prefer,
                anchorIdx,
                0,
                true
              )
            );
          }
          startLoop();
        }
      }
      lastScrollY = nextY;
      lastScrollMs = now;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    window.addEventListener("resize", scheduleResize);
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      disposed = true;
      window.clearTimeout(resizeTimer);
      if (rafId) cancelAnimationFrame(rafId);
      cardObserver?.disconnect();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onWindowScroll);
      window.removeEventListener("resize", scheduleResize);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [imgFailed]);

  return (
    <div
      ref={stageRef}
      data-sumi-ink-branch
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {/* Top-Right Edge-Pinned Museum Sumi-e Maple Canopy */}
      <div
        ref={wrapRef}
        className="pointer-events-none absolute top-[clamp(44px,5.0vh,58px)] right-0 aspect-[880/588] w-[clamp(220px,26vw,480px)] opacity-30 sm:opacity-95"
      >
        <div
          ref={breezeLayerRef}
          className="h-full w-full will-change-transform"
          style={{ transformOrigin: "98% 20%" }}
        >
          {!imgFailed && (
            <img
              src="/sumi-art/maple-branch.webp"
              alt=""
              data-sumi-branch-art
              decoding="async"
              fetchPriority="high"
              onError={() => setImgFailed(true)}
              className="atlas-maple-sway block h-full w-full select-none object-contain object-right-top drop-shadow-[0_4px_10px_rgba(20,20,20,0.06)]"
            />
          )}
        </div>
      </div>

      {/* Full-Viewport Right-Corridor 60 FPS Falling Autumn Maple Leaves */}
      <canvas
        ref={canvasRef}
        data-sumi-branch-canvas
        className="pointer-events-none fixed inset-0 block h-full w-full"
      />

      {/* Subtle Scroll Watercolor Mist Horizon along desktop bottom edges */}
      <svg
        viewBox="0 0 720 120"
        preserveAspectRatio="none"
        className="absolute right-0 bottom-0 hidden h-24 w-3/4 text-[var(--atlas-ink)] opacity-[0.055] lg:block"
      >
        <path
          d="M80 120 Q 250 74 410 92 T 720 34 L 720 120 Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 540 100"
        preserveAspectRatio="none"
        className="hidden lg:block absolute bottom-0 left-0 h-20 w-1/2 text-[var(--atlas-ink)] opacity-[0.04]"
      >
        <path
          d="M0 44 Q 140 84 290 72 T 540 120 L 0 120 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
};
