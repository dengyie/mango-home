// 已查 awesome-ui v3.19.0 registry 无对应组件（水墨丹枫折枝与动态飘叶叠加专属组件）。
import React, { useEffect, useRef, useState } from "react";
import {
  bakeArticulatedBranchLayers,
  bakeMapleLeafSprite,
  generateSumiBranchGraph,
  mulberry32,
  type BakedBranchLayer,
  type BakedSumiBranchLayers,
} from "./sumiBranchEngine";

type DriftingMapleVariant = "cinnabar" | "amber" | "ink";

interface DriftingMapleLeaf {
  variant: DriftingMapleVariant;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  roll: number;
  rollSpeed: number;
  swayPhase: number;
  age: number;
  life: number;
}

function spawnDriftingMapleLeaf(
  cssW: number,
  cssH: number,
  rng: () => number,
  variant: DriftingMapleVariant,
  initialAgeFraction = 0
): DriftingMapleLeaf {
  const x = cssW * (0.34 + rng() * 0.48);
  const y = cssH * (0.32 + rng() * 0.28);
  const life = 5.6 + rng() * 2.8;
  return {
    variant,
    x,
    y,
    vx: -(12 + rng() * 14),
    vy: 14 + rng() * 11,
    size: variant === "ink" ? 17 + rng() * 5 : 20 + rng() * 7,
    rot: (rng() - 0.5) * 1.6,
    rotSpeed: (rng() - 0.5) * 0.95,
    roll: rng() * Math.PI * 2,
    rollSpeed: 1.05 + rng() * 0.95,
    swayPhase: rng() * Math.PI * 2,
    age: life * initialAgeFraction,
    life,
  };
}

function drawPivotedLayer(
  ctx: CanvasRenderingContext2D,
  layer: BakedBranchLayer,
  cssW: number,
  cssH: number,
  angleRad: number
): void {
  ctx.save();
  ctx.translate(layer.pivot.x, layer.pivot.y);
  ctx.rotate(angleRad);
  ctx.translate(-layer.pivot.x, -layer.pivot.y);
  ctx.drawImage(layer.canvas, 0, 0, cssW, cssH);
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

    let cssW = Math.max(220, wrap.clientWidth || 440);
    let cssH = Math.max(150, wrap.clientHeight || 290);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const spritePx = Math.round(64 * Math.min(2, dpr));
    let sprites = {
      cinnabar: bakeMapleLeafSprite(spritePx, "cinnabar", 511),
      amber: bakeMapleLeafSprite(spritePx, "amber", 613),
      ink: bakeMapleLeafSprite(spritePx, "ink", 719),
    };
    let fallbackBaked: BakedSumiBranchLayers | null = null;

    const ensureFallbackLayers = () => {
      if (fallbackBaked || !imgFailedRef.current) return;
      const graph = generateSumiBranchGraph(cssW, cssH, 202629);
      fallbackBaked = bakeArticulatedBranchLayers(graph, dpr);
    };

    const leafRng = mulberry32(90731);
    const createInitialDrift = (w: number, h: number): DriftingMapleLeaf[] => [
      spawnDriftingMapleLeaf(w, h, leafRng, "cinnabar", 0.14),
      spawnDriftingMapleLeaf(w, h, leafRng, "cinnabar", 0.62),
      spawnDriftingMapleLeaf(w, h, leafRng, "amber", 0.36),
      spawnDriftingMapleLeaf(w, h, leafRng, "ink", 0.25),
      spawnDriftingMapleLeaf(w, h, leafRng, "ink", 0.78),
    ];

    let drifting = createInitialDrift(cssW, cssH);

    const resizeCanvas = () => {
      const nextW = Math.max(220, wrap.clientWidth || 440);
      const nextH = Math.max(150, wrap.clientHeight || 290);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (
        Math.abs(nextW - cssW) < 2 &&
        Math.abs(nextH - cssH) < 2 &&
        nextDpr === dpr
      ) {
        return;
      }
      cssW = nextW;
      cssH = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      const spPx = Math.round(64 * Math.min(2, dpr));
      sprites = {
        cinnabar: bakeMapleLeafSprite(spPx, "cinnabar", 511),
        amber: bakeMapleLeafSprite(spPx, "amber", 613),
        ink: bakeMapleLeafSprite(spPx, "ink", 719),
      };
      if (imgFailedRef.current) {
        fallbackBaked = bakeArticulatedBranchLayers(
          generateSumiBranchGraph(cssW, cssH, 202629),
          dpr
        );
      } else {
        fallbackBaked = null;
      }
      drifting = createInitialDrift(cssW, cssH);
    };

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    let inView = true;
    let docVisible =
      typeof document === "undefined"
        ? true
        : document.visibilityState !== "hidden";

    let breezeTarget = 0;
    let breezePos = 0;
    let breezeVel = 0;
    let rafId = 0;
    let clockTime = 0;
    let prevMs: number | null = null;
    let disposed = false;

    const paintFrame = (dt: number) => {
      clockTime += dt;

      const accel = (breezeTarget - breezePos) * 14.0 - breezeVel * 6.5;
      breezeVel += accel * dt;
      breezePos += breezeVel * dt;

      if (breezeLayerRef.current && !reducedMotion) {
        breezeLayerRef.current.style.transform = `rotate(${(breezePos * 1.15).toFixed(2)}deg)`;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (imgFailedRef.current) {
        ensureFallbackLayers();
        if (fallbackBaked) {
          const degToRad = Math.PI / 180;
          const wave = Math.sin(clockTime * 0.72) * 0.45 + breezePos * 0.55;
          drawPivotedLayer(ctx, fallbackBaked.backLayer, cssW, cssH, wave * 0.4 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.trunkLayer, cssW, cssH, wave * 0.6 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.midLimbLayer, cssW, cssH, wave * 1.1 * degToRad);
          drawPivotedLayer(ctx, fallbackBaked.dropShootLayer, cssW, cssH, wave * 1.3 * degToRad);
        }
      }

      // Drifting 5-lobed palmate Sumi-e maple leaves detaching from canopy
      if (!reducedMotion) {
        for (let i = 0; i < drifting.length; i += 1) {
          const p = drifting[i];
          p.age += dt;
          if (p.age >= p.life) {
            drifting[i] = spawnDriftingMapleLeaf(
              cssW,
              cssH,
              leafRng,
              p.variant,
              0
            );
            continue;
          }

          const progress = p.age / p.life;
          const fadeIn = Math.min(1, progress / 0.16);
          const fadeOut = 1 - Math.max(0, (progress - 0.68) / 0.32);
          const edgeMarginFade =
            Math.min(1, p.x / 46) * Math.min(1, (cssH - p.y) / 38);
          const alpha = Math.max(
            0,
            Math.min(0.86, fadeIn * fadeOut * edgeMarginFade * 0.88)
          );

          const swayX = Math.sin(clockTime * 1.45 + p.swayPhase) * 14;
          p.x += (p.vx + swayX * 0.35 + breezePos * -11) * dt;
          p.y += p.vy * dt;
          p.rot += p.rotSpeed * dt;
          p.roll += p.rollSpeed * dt;

          if (alpha < 0.02) continue;

          const sprite =
            p.variant === "cinnabar"
              ? sprites.cinnabar
              : p.variant === "amber"
                ? sprites.amber
                : sprites.ink;
          const squashX = 0.45 + 0.55 * Math.abs(Math.cos(p.roll));

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(squashX, 1);
          ctx.drawImage(sprite, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
          ctx.restore();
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
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
              if (disposed) return;
              resizeCanvas();
              if (reducedMotion) paintFrame(0.016);
            }, 80);
          })
        : null;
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
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = e.clientX / vw - 0.5;
      const ny = e.clientY / vh - 0.5;
      breezeTarget = Math.max(-1.0, Math.min(1.0, nx * 1.4 - ny * 0.5));
    };

    const onVisChange = () => {
      docVisible = document.visibilityState !== "hidden";
      if (docVisible) startLoop();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      disposed = true;
      window.clearTimeout(resizeTimer);
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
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
      {/* Top-Right Edge-Pinned Museum Sumi-e Maple Canopy + Drifting Leaves */}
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
              onError={() => setImgFailed(true)}
              className="atlas-maple-sway block h-full w-full select-none object-contain object-right-top drop-shadow-[0_4px_10px_rgba(20,20,20,0.06)]"
            />
          )}
        </div>

        {/* 60 FPS Live Drifting Autumn Maple Leaves (also hosts procedural fallback if offline) */}
        <canvas
          ref={canvasRef}
          data-sumi-branch-canvas
          className="pointer-events-none absolute inset-0 block h-full w-full"
        />
      </div>

      {/* Subtle Scroll Watercolor Mist Horizon along bottom edges */}
      <svg
        viewBox="0 0 720 120"
        preserveAspectRatio="none"
        className="absolute right-0 bottom-0 h-24 w-3/4 text-[var(--atlas-ink)] opacity-[0.055]"
      >
        <path
          d="M80 120 Q 250 74 410 92 T 720 34 L 720 120 Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 540 100"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-20 w-1/2 text-[var(--atlas-ink)] opacity-[0.04]"
      >
        <path
          d="M0 44 Q 140 84 290 72 T 540 120 L 0 120 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
};
