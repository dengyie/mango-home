// 已查 awesome-ui v3.19.0 registry 无对应组件（动态国画水墨树枝与毛笔飞白渲染专属组件）。
import React, { useEffect, useRef } from "react";
import {
  bakeArticulatedBranchLayers,
  generateSumiBranchGraph,
  mulberry32,
  type BakedBranchLayer,
  type BakedSumiBranchLayers,
} from "./sumiBranchEngine";

interface DriftingLeaf {
  kind: "ginkgo" | "ink";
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

function spawnDriftingLeaf(
  cssW: number,
  cssH: number,
  rng: () => number,
  kind: "ginkgo" | "ink",
  initialAgeFraction = 0
): DriftingLeaf {
  const x = cssW * (0.42 + rng() * 0.44);
  const y = cssH * (0.34 + rng() * 0.22);
  const life = 5.4 + rng() * 2.8;
  return {
    kind,
    x,
    y,
    vx: -(11 + rng() * 11),
    vy: 17 + rng() * 11,
    size: kind === "ginkgo" ? 16 + rng() * 6 : 11 + rng() * 4,
    rot: (rng() - 0.5) * 1.4,
    rotSpeed: (rng() - 0.5) * 0.65,
    roll: rng() * Math.PI * 2,
    rollSpeed: 0.9 + rng() * 0.9,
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cssW = Math.max(240, canvas.clientWidth || 400);
    let cssH = Math.max(200, canvas.clientHeight || 320);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    let baked: BakedSumiBranchLayers | null = null;
    const leafRng = mulberry32(90731);
    let drifting: DriftingLeaf[] = [];

    const rebuildAssets = () => {
      const nextW = Math.max(240, canvas.clientWidth || 400);
      const nextH = Math.max(200, canvas.clientHeight || 320);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (baked && Math.abs(nextW - cssW) < 2 && Math.abs(nextH - cssH) < 2 && nextDpr === dpr) {
        return;
      }
      cssW = nextW;
      cssH = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);

      const graph = generateSumiBranchGraph(cssW, cssH, 202618);
      baked = bakeArticulatedBranchLayers(graph, dpr);

      drifting = [
        spawnDriftingLeaf(cssW, cssH, leafRng, "ginkgo", 0.14),
        spawnDriftingLeaf(cssW, cssH, leafRng, "ginkgo", 0.58),
        spawnDriftingLeaf(cssW, cssH, leafRng, "ink", 0.34),
        spawnDriftingLeaf(cssW, cssH, leafRng, "ink", 0.78),
      ];
    };

    // Initial synchronous setup
    cssW = Math.max(240, canvas.clientWidth || 400);
    cssH = Math.max(200, canvas.clientHeight || 320);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    baked = bakeArticulatedBranchLayers(generateSumiBranchGraph(cssW, cssH, 202618), dpr);
    drifting = [
      spawnDriftingLeaf(cssW, cssH, leafRng, "ginkgo", 0.14),
      spawnDriftingLeaf(cssW, cssH, leafRng, "ginkgo", 0.58),
      spawnDriftingLeaf(cssW, cssH, leafRng, "ink", 0.34),
      spawnDriftingLeaf(cssW, cssH, leafRng, "ink", 0.78),
    ];

    let inView = true;
    let docVisible =
      typeof document === "undefined" ? true : document.visibilityState !== "hidden";

    // Pointer spring-damped breeze state
    let breezeTarget = 0;
    let breezePos = 0;
    let breezeVel = 0;

    let rafId = 0;
    let clockTime = 0;
    let entranceElapsed = reducedMotion ? 2.0 : 0;
    let prevMs: number | null = null;
    let disposed = false;

    const paintFrame = (dt: number) => {
      if (!baked) return;
      clockTime += dt;
      entranceElapsed = Math.min(2.0, entranceElapsed + dt);

      // Spring-damper physics for gentle pointer breeze impulse
      const accel = (breezeTarget - breezePos) * 14.0 - breezeVel * 6.5;
      breezeVel += accel * dt;
      breezePos += breezeVel * dt;

      // Calligraphic diagonal reveal (0 -> 1.35s)
      const revealRaw = Math.min(1, entranceElapsed / 1.35);
      const reveal = 1 - Math.pow(1 - revealRaw, 3);

      // Natural multi-harmonic wind + subtle gust swell
      const windWave =
        Math.sin(clockTime * 0.72) * 0.58 +
        Math.sin(clockTime * 1.32 + 0.9) * 0.42 +
        Math.max(0, Math.sin(clockTime * 0.25 - 0.6)) * 0.36;

      const degToRad = Math.PI / 180;
      const backAngle = reducedMotion
        ? 0
        : (Math.sin(clockTime * 0.48 + 1.4) * 0.35 + breezePos * 0.45) * degToRad;
      const trunkAngle = reducedMotion
        ? 0
        : (windWave * 0.42 + breezePos * 0.55) * degToRad;
      const midAngle = reducedMotion
        ? 0
        : (Math.sin(clockTime * 0.95 - 0.55) * 1.15 + breezePos * 1.35) * degToRad;
      const dropAngle = reducedMotion
        ? 0
        : (Math.sin(clockTime * 1.08 - 1.1) * 1.45 + breezePos * 1.55) * degToRad;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Progressive calligraphic brush-unfold mask radiating from upper-right root
      if (reveal < 0.995) {
        const reach = (cssW + cssH) * (0.18 + 0.92 * reveal);
        ctx.beginPath();
        ctx.moveTo(cssW + 30, -30);
        ctx.lineTo(cssW - reach, -30);
        ctx.lineTo(cssW + 30, reach);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = Math.min(1, 0.25 + 0.75 * reveal);
      }

      // Layer 1: Recessed pale distant branches
      drawPivotedLayer(ctx, baked.backLayer, cssW, cssH, backAngle);

      // Layer 2 + Articulated Child Forks bound seamlessly in trunk coordinate space
      ctx.save();
      ctx.translate(baked.trunkLayer.pivot.x, baked.trunkLayer.pivot.y);
      ctx.rotate(trunkAngle);
      ctx.translate(-baked.trunkLayer.pivot.x, -baked.trunkLayer.pivot.y);
      ctx.drawImage(baked.trunkLayer.canvas, 0, 0, cssW, cssH);

      drawPivotedLayer(ctx, baked.midLimbLayer, cssW, cssH, midAngle);
      drawPivotedLayer(ctx, baked.dropShootLayer, cssW, cssH, dropAngle);
      ctx.restore();

      // Layer 3: Wind-borne Ginkgo & Sumi-e petals gliding down-left above weather card
      if (!reducedMotion && reveal > 0.45) {
        for (let i = 0; i < drifting.length; i += 1) {
          const p = drifting[i];
          p.age += dt;
          if (p.age >= p.life) {
            drifting[i] = spawnDriftingLeaf(cssW, cssH, leafRng, p.kind, 0);
            continue;
          }

          const progress = p.age / p.life;
          const fadeIn = Math.min(1, progress / 0.16);
          const fadeOut = 1 - Math.max(0, (progress - 0.68) / 0.32);
          const edgeMarginFade =
            Math.min(1, p.x / 56) * Math.min(1, (cssH - p.y) / 48);
          const alpha = Math.max(0, Math.min(0.84, fadeIn * fadeOut * edgeMarginFade * 0.85));

          const swayX = Math.sin(clockTime * 1.45 + p.swayPhase) * 14;
          p.x += (p.vx + swayX * 0.35 + breezePos * -10) * dt;
          p.y += p.vy * dt;
          p.rot += p.rotSpeed * dt;
          p.roll += p.rollSpeed * dt;

          if (alpha < 0.02) continue;

          const sprite =
            p.kind === "ginkgo" ? baked.ginkgoSprite : baked.inkPetalSprite;
          const squashX = 0.42 + 0.58 * Math.abs(Math.cos(p.roll));

          ctx.save();
          ctx.globalAlpha = alpha * Math.min(1, (reveal - 0.45) / 0.4);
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
              rebuildAssets();
              if (reducedMotion) paintFrame(0.016);
            }, 90);
          })
        : null;
    resizeObserver?.observe(canvas);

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
    intersectionObserver?.observe(container);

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
      if (docVisible) {
        startLoop();
      } else if (rafId) {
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
  }, []);

  return (
    <div
      ref={containerRef}
      data-sumi-ink-branch
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {/* Compact Procedural Sumi-e Branch Canvas clear of Globe and (⌘K) pill */}
      <div className="pointer-events-none absolute top-0 right-0 opacity-25 sm:opacity-100">
        <canvas
          ref={canvasRef}
          data-sumi-branch-canvas
          className="block h-[210px] w-[250px] sm:h-[265px] sm:w-[340px] xl:h-[320px] xl:w-[400px]"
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
