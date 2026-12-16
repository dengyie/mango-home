// 已查 awesome-ui v3.19.0 registry 无对应组件（水墨地球底膜与研墨加载专属组件）。
import React, { useEffect, useState } from "react";

export type AtlasLoadPhase = "engine" | "webgl" | "textures" | "ready" | "fallback";

export interface SumiEarthBackdropProps {
  phase: AtlasLoadPhase;
  progress: number;
}

const PHASE_COPY: Record<Exclude<AtlasLoadPhase, "ready" | "fallback">, { zh: string; en: string }> =
  {
    engine: { zh: "研墨铺纸 · 载入星图", en: "PREPARING INK ENGINE" },
    webgl: { zh: "落笔山河 · 凝结地貌", en: "SCULPTING TERRAIN" },
    textures: { zh: "点染星火 · 唤醒山川", en: "WEAVING CONSTELLATIONS" },
  };

export const SumiEarthBackdrop: React.FC<SumiEarthBackdropProps> = ({
  phase,
  progress,
}) => {
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    if (phase === "ready") {
      const timer = window.setTimeout(() => {
        setUnmounted(true);
      }, 760);
      return () => window.clearTimeout(timer);
    }
    setUnmounted(false);
    return undefined;
  }, [phase]);

  if (unmounted) return null;

  const isLoading = phase !== "ready" && phase !== "fallback";
  const isFadingOut = phase === "ready";
  const safeProgress = Math.max(12, Math.min(100, Math.round(progress)));
  const caption =
    phase === "ready" || phase === "fallback" ? null : PHASE_COPY[phase];

  return (
    <div
      data-sumi-earth-backdrop
      data-load-phase={phase}
      aria-hidden={!isLoading}
      className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-all duration-700 ease-out ${
        isFadingOut ? "scale-[1.022] opacity-0" : "scale-100 opacity-100"
      }`}
    >
      <div className="relative flex aspect-square w-[min(86vw,340px)] items-center justify-center sm:w-[min(76vw,410px)] lg:h-[min(100vh,82vw)] lg:w-[min(100vh,82vw)]">
        {/* Soft Xuan-paper ink aura wash so zero blank void shows before the WebP decodes */}
        <div
          aria-hidden="true"
          className="atlas-earth-aura-wash pointer-events-none absolute inset-[10%] rounded-full"
        />

        {/* Delicate ink diffusion rings pulsing gently during load */}
        {isLoading && (
          <>
            <div
              aria-hidden="true"
              className="atlas-ink-ripple pointer-events-none absolute inset-[16%] rounded-full border border-[var(--atlas-ink)]/12"
            />
            <div
              aria-hidden="true"
              className="atlas-ink-ripple atlas-ink-ripple-delayed pointer-events-none absolute inset-[16%] rounded-full border border-[var(--atlas-ink)]/10"
            />
          </>
        )}

        {/* Song-dynasty Sumi-e underpainting with true alpha transparency melting seamlessly into paper */}
        <img
          src="/sumi-art/earth-backdrop.webp"
          alt={phase === "fallback" ? "水墨地球画卷" : ""}
          data-sumi-earth-underpaint
          decoding="async"
          fetchPriority="high"
          className={`atlas-earth-underpaint h-full w-full select-none object-contain mix-blend-multiply ${
            phase === "fallback" ? "opacity-95" : ""
          }`}
        />

        {/* Restrained Xuan-paper Calligraphic Enso Loader */}
        {isLoading && caption && (
          <div
            role="status"
            aria-live="polite"
            data-sumi-earth-loader
            className="atlas-card pointer-events-none absolute bottom-[14%] left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 sm:bottom-[15%]"
          >
            <svg
              viewBox="0 0 36 36"
              aria-hidden="true"
              className="h-6 w-6 shrink-0"
            >
              <circle
                cx="18"
                cy="18"
                r="13"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeWidth="1.5"
                className="text-[var(--atlas-ink)]"
              />
              <circle
                cx="18"
                cy="18"
                r="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeDasharray="68 20"
                className="atlas-enso-spin text-[var(--atlas-ink)]"
              />
              <circle
                cx="18"
                cy="18"
                r="2.4"
                fill="var(--atlas-cobalt)"
              />
            </svg>

            <div className="min-w-[144px] leading-tight">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium tracking-wide text-[var(--atlas-ink)]">
                  {caption.zh}
                </span>
                <span className="font-atlas-mono text-[9.5px] text-[var(--atlas-ink-3)]">
                  {safeProgress}%
                </span>
              </div>
              <div className="mt-1 h-[2px] w-full overflow-hidden rounded-full bg-[var(--atlas-line)]">
                <div
                  className="h-full rounded-full bg-[var(--atlas-cobalt)] transition-[width] duration-300 ease-out"
                  style={{ width: `${safeProgress}%` }}
                />
              </div>
              <p className="font-atlas-mono mt-0.5 text-[8.5px] uppercase tracking-[0.14em] text-[var(--atlas-ink-3)]">
                {caption.en}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SumiEarthBackdrop;
