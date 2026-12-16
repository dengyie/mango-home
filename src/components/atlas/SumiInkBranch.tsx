// 已查 awesome-ui v3.19.0 registry 无对应组件（动态国画水墨树枝与飘叶专属组件）。
import React, { useEffect, useRef } from "react";

interface LeafSpec {
  cx: number;
  cy: number;
  angle: number;
  scale: number;
  opacity: number;
  kind: "ink" | "ginkgo";
  flutter?: "a" | "b";
}

// Positioned starting below SVG y=74 (clear of TopNav (⌘K) pill) and blooming cleanly above RegionWeatherCard
const UPPER_TWIG_LEAVES: readonly LeafSpec[] = [
  { cx: 446, cy: 132, angle: -42, scale: 1.02, opacity: 0.72, kind: "ink", flutter: "a" },
  { cx: 432, cy: 120, angle: -68, scale: 0.92, opacity: 0.84, kind: "ink" },
  { cx: 416, cy: 108, angle: -24, scale: 0.88, opacity: 0.56, kind: "ink", flutter: "b" },
  { cx: 400, cy: 104, angle: -82, scale: 0.98, opacity: 0.78, kind: "ink" },
  { cx: 382, cy: 96, angle: -38, scale: 0.82, opacity: 0.48, kind: "ink", flutter: "a" },
  { cx: 368, cy: 92, angle: -112, scale: 0.76, opacity: 0.65, kind: "ink" },
  { cx: 356, cy: 86, angle: -54, scale: 0.72, opacity: 0.36, kind: "ink" },
  { cx: 454, cy: 142, angle: 16, scale: 0.84, opacity: 0.52, kind: "ink" },
  { cx: 422, cy: 140, angle: -118, scale: 0.92, opacity: 0.7, kind: "ink", flutter: "b" },
  { cx: 392, cy: 118, angle: 12, scale: 0.78, opacity: 0.44, kind: "ink" },
  { cx: 468, cy: 102, angle: -64, scale: 0.88, opacity: 0.62, kind: "ink", flutter: "a" },
  { cx: 450, cy: 92, angle: -28, scale: 0.75, opacity: 0.4, kind: "ink" },
  { cx: 374, cy: 108, angle: -135, scale: 0.8, opacity: 0.82, kind: "ginkgo", flutter: "b" },
];

const MAIN_WEEPING_LEAVES: readonly LeafSpec[] = [
  { cx: 334, cy: 198, angle: -148, scale: 1.08, opacity: 0.82, kind: "ink" },
  { cx: 318, cy: 214, angle: 164, scale: 0.98, opacity: 0.68, kind: "ink", flutter: "a" },
  { cx: 304, cy: 202, angle: -116, scale: 0.94, opacity: 0.86, kind: "ink" },
  { cx: 290, cy: 224, angle: 142, scale: 1.04, opacity: 0.58, kind: "ink", flutter: "b" },
  { cx: 278, cy: 211, angle: -158, scale: 0.9, opacity: 0.76, kind: "ink" },
  { cx: 262, cy: 232, angle: 176, scale: 0.94, opacity: 0.64, kind: "ink", flutter: "a" },
  { cx: 248, cy: 220, angle: -124, scale: 0.86, opacity: 0.84, kind: "ink" },
  { cx: 298, cy: 238, angle: 112, scale: 0.82, opacity: 0.44, kind: "ink" },
  { cx: 344, cy: 230, angle: 128, scale: 0.86, opacity: 0.5, kind: "ink", flutter: "b" },
  { cx: 366, cy: 210, angle: 152, scale: 0.9, opacity: 0.66, kind: "ink" },
  { cx: 280, cy: 192, angle: -92, scale: 0.78, opacity: 0.38, kind: "ink" },
  { cx: 232, cy: 242, angle: 154, scale: 0.86, opacity: 0.88, kind: "ginkgo", flutter: "a" },
];

const LOWER_SHOOT_LEAVES: readonly LeafSpec[] = [
  { cx: 410, cy: 194, angle: 76, scale: 0.92, opacity: 0.74, kind: "ink", flutter: "b" },
  { cx: 426, cy: 212, angle: 46, scale: 1.0, opacity: 0.82, kind: "ink" },
  { cx: 404, cy: 224, angle: 108, scale: 0.84, opacity: 0.54, kind: "ink", flutter: "a" },
  { cx: 444, cy: 230, angle: 34, scale: 0.92, opacity: 0.68, kind: "ink" },
  { cx: 434, cy: 250, angle: 72, scale: 0.8, opacity: 0.48, kind: "ink", flutter: "b" },
  { cx: 458, cy: 246, angle: 28, scale: 0.84, opacity: 0.78, kind: "ink" },
  { cx: 472, cy: 262, angle: 54, scale: 0.74, opacity: 0.42, kind: "ink" },
  { cx: 388, cy: 208, angle: 128, scale: 0.78, opacity: 0.38, kind: "ink" },
  { cx: 486, cy: 218, angle: 44, scale: 0.86, opacity: 0.62, kind: "ink", flutter: "a" },
  { cx: 498, cy: 198, angle: 18, scale: 0.8, opacity: 0.5, kind: "ink" },
  { cx: 472, cy: 202, angle: 66, scale: 0.9, opacity: 0.76, kind: "ink" },
];

const TIP_TWIG_LEAVES: readonly LeafSpec[] = [
  { cx: 234, cy: 220, angle: -146, scale: 0.9, opacity: 0.82, kind: "ink", flutter: "a" },
  { cx: 218, cy: 232, angle: 172, scale: 0.82, opacity: 0.68, kind: "ink" },
  { cx: 204, cy: 214, angle: -118, scale: 0.74, opacity: 0.54, kind: "ink", flutter: "b" },
  { cx: 190, cy: 224, angle: 168, scale: 0.8, opacity: 0.76, kind: "ink" },
  { cx: 176, cy: 216, angle: -154, scale: 0.72, opacity: 0.46, kind: "ink" },
  { cx: 164, cy: 226, angle: 184, scale: 0.66, opacity: 0.34, kind: "ink", flutter: "a" },
  { cx: 222, cy: 204, angle: -94, scale: 0.74, opacity: 0.42, kind: "ink" },
  { cx: 208, cy: 246, angle: 136, scale: 0.76, opacity: 0.58, kind: "ink" },
  { cx: 186, cy: 238, angle: 144, scale: 0.78, opacity: 0.84, kind: "ginkgo", flutter: "b" },
];

function renderLeaf(leaf: LeafSpec, idx: number): React.ReactNode {
  const flutterClass =
    leaf.flutter === "a"
      ? "sumi-leaf-flutter-a"
      : leaf.flutter === "b"
        ? "sumi-leaf-flutter-b"
        : "";

  const d =
    leaf.kind === "ginkgo"
      ? "M 0 0 C -3 -6, -12 -8, -14 -17 C -7 -14, -3 -15, 0 -11 C 3 -15, 7 -14, 14 -17 C 12 -8, 3 -6, 0 0 Z"
      : "M 0 0 C 4 -7, 15 -10, 26 -3 C 16 4, 5 4, 0 0 Z";

  return (
    <g
      key={`${leaf.kind}-${idx}-${leaf.cx}`}
      transform={`translate(${leaf.cx} ${leaf.cy}) rotate(${leaf.angle}) scale(${leaf.scale})`}
      style={{ opacity: leaf.opacity }}
    >
      <path
        d={d}
        className={flutterClass}
        fill={leaf.kind === "ginkgo" ? "var(--atlas-amber)" : "var(--atlas-ink)"}
      />
    </g>
  );
}

export const SumiInkBranch: React.FC = () => {
  const breezeRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let targetRot = 0;
    let targetX = 0;
    let currentRot = 0;
    let currentX = 0;
    let rafId = 0;
    let active = true;

    const tick = () => {
      rafId = 0;
      if (!active || document.visibilityState === "hidden") return;
      currentRot += (targetRot - currentRot) * 0.08;
      currentX += (targetX - currentX) * 0.08;

      if (breezeRef.current) {
        breezeRef.current.style.setProperty("--breeze-rot", `${currentRot.toFixed(3)}deg`);
        breezeRef.current.style.setProperty("--breeze-tx", `${currentX.toFixed(2)}px`);
      }

      if (Math.abs(targetRot - currentRot) > 0.01 || Math.abs(targetX - currentX) > 0.02) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId && active && document.visibilityState !== "hidden") {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = e.clientX / vw - 0.5;
      const ny = e.clientY / vh - 0.5;
      targetRot = Math.max(-2.4, Math.min(2.4, nx * 3.1 - ny * 1.4));
      targetX = Math.max(-5, Math.min(5, nx * 7));
      scheduleTick();
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden" && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div
      data-sumi-ink-branch
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {/* Top-Right Calligraphic Sumi-e Ink Tree Branch — Wrapped for responsive mobile softness without overriding animation opacity */}
      <div className="absolute top-0 right-0 opacity-25 sm:opacity-100">
        <svg
          viewBox="0 0 540 420"
          className="sumi-branch-enter h-[230px] w-[300px] sm:h-[290px] sm:w-[375px] xl:h-[340px] xl:w-[440px]"
        >
        <defs>
          <filter id="sumi-brush-edge" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.045"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="1.8"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          <linearGradient id="sumi-trunk-grad" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--atlas-ink)" stopOpacity="0.86" />
            <stop offset="55%" stopColor="var(--atlas-ink-2)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--atlas-ink-3)" stopOpacity="0.46" />
          </linearGradient>
        </defs>

        <g filter="url(#sumi-brush-edge)" className="sumi-trunk-sway">
          {/* Soft dilated wet-ink shadow echo underneath main bough */}
          <path
            d="M542 74 C 492 108, 434 150, 378 190 C 330 222, 278 238, 224 240 L 226 246 C 282 245, 336 230, 386 200 C 444 164, 502 124, 542 92 Z"
            fill="var(--atlas-ink-3)"
            opacity="0.15"
          />

          {/* Main Gnarled Tapered Sumi Bough entering right margin below TopNav */}
          <path
            d="M542 78 C 512 98, 474 126, 432 154 C 392 182, 356 206, 314 222 C 286 233, 260 238, 232 238 C 254 242, 286 241, 320 230 C 368 214, 408 188, 448 162 C 488 136, 520 112, 542 96 Z"
            fill="url(#sumi-trunk-grad)"
          />

          <g ref={breezeRef} className="sumi-breeze-react">
            {/* Branch Fork 1: Upper Arching Crest Twig */}
            <g className="sumi-twig-upper">
              <path
                d="M442 152 C 414 126, 386 106, 344 90 C 368 104, 398 126, 430 158 Z"
                fill="var(--atlas-ink)"
                opacity="0.74"
              />
              <path
                d="M466 134 C 452 110, 436 94, 412 80 C 430 96, 446 114, 456 138 Z"
                fill="var(--atlas-ink-2)"
                opacity="0.56"
              />
              {UPPER_TWIG_LEAVES.map(renderLeaf)}
            </g>

            {/* Branch Fork 2: Main Left Weeping Twig */}
            <g className="sumi-twig-main">
              <path
                d="M342 214 C 314 204, 284 208, 246 228 C 276 216, 306 214, 332 224 Z"
                fill="var(--atlas-ink)"
                opacity="0.72"
              />
              <path
                d="M312 222 C 296 240, 276 252, 248 258 C 274 254, 298 244, 322 228 Z"
                fill="var(--atlas-ink-2)"
                opacity="0.52"
              />
              {MAIN_WEEPING_LEAVES.map(renderLeaf)}
            </g>

            {/* Branch Fork 3: Lower Right Hanging Shoot */}
            <g className="sumi-twig-lower">
              <path
                d="M402 184 C 424 210, 448 238, 476 268 C 456 238, 436 206, 414 178 Z"
                fill="var(--atlas-ink)"
                opacity="0.66"
              />
              <path
                d="M468 144 C 478 174, 486 202, 502 228 C 492 198, 484 170, 476 138 Z"
                fill="var(--atlas-ink-2)"
                opacity="0.48"
              />
              {LOWER_SHOOT_LEAVES.map(renderLeaf)}
            </g>

            {/* Branch Fork 4: Fine Calligraphic Left Tip */}
            <g className="sumi-twig-tip">
              <path
                d="M244 236 C 216 228, 186 220, 154 224 C 184 226, 214 234, 238 241 Z"
                fill="var(--atlas-ink-2)"
                opacity="0.64"
              />
              {TIP_TWIG_LEAVES.map(renderLeaf)}
            </g>
          </g>
        </g>
        </svg>
      </div>

      {/* Drifting Golden Ginkgo Leaves & Pale Ink Petals along top-right breeze */}
      <svg
        viewBox="0 0 28 28"
        className="sumi-petal-drift-a absolute top-40 right-44 hidden h-5 w-5 text-[var(--atlas-amber)] opacity-0 xl:block"
      >
        <path
          d="M14 24 C14 18, 5 15, 4 7 C9 9, 12 8, 14 11 C16 8, 19 9, 24 7 C23 15, 14 18, 14 24 Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 28 28"
        className="sumi-petal-drift-b absolute top-48 right-24 hidden h-4 w-4 text-[var(--atlas-amber)] opacity-0 xl:block"
      >
        <path
          d="M14 24 C14 18, 5 15, 4 7 C9 9, 12 8, 14 11 C16 8, 19 9, 24 7 C23 15, 14 18, 14 24 Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="sumi-petal-drift-c absolute top-44 right-72 hidden h-3.5 w-3.5 text-[var(--atlas-ink-3)] opacity-0 xl:block"
      >
        <path d="M2 12 C 7 5, 15 5, 22 12 C 15 17, 7 17, 2 12 Z" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="sumi-petal-drift-b absolute top-60 right-56 hidden h-3 w-3 text-[var(--atlas-ink-2)] opacity-0 xl:block"
      >
        <path d="M2 12 C 7 5, 15 5, 22 12 C 15 17, 7 17, 2 12 Z" fill="currentColor" />
      </svg>

      {/* Subtle Scroll Watercolor Mist Horizon along bottom edges */}
      <svg
        viewBox="0 0 720 120"
        preserveAspectRatio="none"
        className="absolute right-0 bottom-0 h-24 w-3/4 text-[var(--atlas-ink)] opacity-[0.06]"
      >
        <path
          d="M80 120 Q 250 74 410 92 T 720 34 L 720 120 Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 540 100"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-20 w-1/2 text-[var(--atlas-ink)] opacity-[0.045]"
      >
        <path
          d="M0 44 Q 140 84 290 72 T 540 120 L 0 120 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
};
