// 已查 awesome-ui v3.19.0 registry 无对应组件（水墨微景天气与项目特征画卷卡片专属组件），图标复用 UiIcon (#0)。
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  getHubProjects,
  getPinCssVar,
  resolveSemanticPinColor,
  type ProjectItem,
  type RegionHub,
  type WeatherKind,
} from "../../data/projects";
import type { VisitorWeatherData } from "../../lib/visitorWeather";
import { UiIcon } from "../awesome-ui/UiIcon";
import {
  bakeStaticSceneCanvas,
  getProjectArtKind,
  paintAnimatedSceneOverlay,
  type SumiCardSceneSpec,
} from "./sumiScenePainter";

export interface RegionWeatherCardProps {
  visitorWeather: VisitorWeatherData;
  activeHub: RegionHub | null;
  activeProject: ProjectItem | null;
  onSelectProject: (project: ProjectItem) => void;
  onResetToVisitorWeather: () => void;
  onOpenArchive: () => void;
}

export function getSumiArtUrl(spec: SumiCardSceneSpec): string {
  if (spec.mode === "project") {
    return `/sumi-art/project-${spec.artKind}.webp`;
  }
  return `/sumi-art/landmark-${spec.landmark}.webp`;
}

const InkWeatherGlyph: React.FC<{ kind: WeatherKind }> = ({ kind }) => {
  if (kind === "breeze") {
    return (
      <svg viewBox="0 0 22 22" className="h-5 w-5 text-[var(--atlas-ink-2)]" aria-hidden="true">
        <circle cx="11" cy="11" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M11 3 V5.2 M11 16.8 V19 M3 11 H5.2 M16.8 11 H19 M5.4 5.4 L7 7 M15 15 L16.6 16.6 M16.6 5.4 L15 7 M7 15 L5.4 16.6"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "rain") {
    return (
      <svg viewBox="0 0 22 22" className="h-5 w-5 text-[var(--atlas-ink-2)]" aria-hidden="true">
        <path
          d="M6.5 13.5 H16 a3 3 0 0 0 .3-6 A4.2 4.2 0 0 0 8.2 6.4 3.4 3.4 0 0 0 6.5 13.5 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 15.8 L7.4 18.6 M12 15.8 L10.9 18.6 M15.5 15.8 L14.4 18.6"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "mist") {
    return (
      <svg viewBox="0 0 22 22" className="h-5 w-5 text-[var(--atlas-ink-2)]" aria-hidden="true">
        <path
          d="M4 8.5 H16 M6 12 H19 M4.5 15.5 H15.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 22 22" className="h-5 w-5 text-[var(--atlas-ink-2)]" aria-hidden="true">
      <path
        d="M6.5 15 H16 a3.2 3.2 0 0 0 .4-6.3 A4.4 4.4 0 0 0 8.1 7.2 3.6 3.6 0 0 0 6.5 15 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const RegionWeatherCard: React.FC<RegionWeatherCardProps> = ({
  visitorWeather,
  activeHub,
  activeProject,
  onSelectProject,
  onResetToVisitorWeather,
  onOpenArchive,
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const mode: "project" | "hub" | "visitor" = activeProject
    ? "project"
    : activeHub
      ? "hub"
      : "visitor";

  const sceneSpec: SumiCardSceneSpec = useMemo(() => {
    if (activeProject) {
      return {
        mode: "project",
        artKind: getProjectArtKind(activeProject.id),
        pinColor: resolveSemanticPinColor(activeProject.pinColor, activeProject.health),
      };
    }
    if (activeHub) {
      return {
        mode: "hub",
        landmark: activeHub.landmark,
        weatherKind: activeHub.weatherKind,
      };
    }
    return {
      mode: "visitor",
      landmark: visitorWeather.landmark,
      weatherKind: visitorWeather.weatherKind,
    };
  }, [activeProject, activeHub, visitorWeather]);

  const artUrl = getSumiArtUrl(sceneSpec);
  const [loadedUrls, setLoadedUrls] = useState<Record<string, true>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
  const artReady = Boolean(loadedUrls[artUrl]) && !failedUrls[artUrl];

  const artReadyRef = useRef(artReady);
  useEffect(() => {
    artReadyRef.current = artReady;
  }, [artReady]);

  useEffect(() => {
    const card = cardRef.current;
    const canvas = canvasRef.current;
    if (!card || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cssW = Math.max(220, card.clientWidth || 268);
    let cssH = Math.max(140, card.clientHeight || 176);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let bakedBg: HTMLCanvasElement | null = null;

    const ensureBakedFallback = () => {
      if (!bakedBg && !artReadyRef.current) {
        bakedBg = bakeStaticSceneCanvas(sceneSpec, cssW, cssH, dpr);
      }
    };

    const resizeCanvas = () => {
      const nextW = Math.max(220, card.clientWidth || 268);
      const nextH = Math.max(140, card.clientHeight || 176);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (Math.abs(nextW - cssW) < 2 && Math.abs(nextH - cssH) < 2 && nextDpr === dpr) {
        return;
      }
      cssW = nextW;
      cssH = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      bakedBg = null;
    };

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    let inView = true;
    let docVisible =
      typeof document === "undefined" ? true : document.visibilityState !== "hidden";
    let rafId = 0;
    let disposed = false;
    let clockTime = 0;
    let lastDrawMs = 0;
    let prevMs: number | null = null;

    const drawFrame = (timeSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      if (!artReadyRef.current) {
        ensureBakedFallback();
        if (bakedBg) {
          ctx.drawImage(bakedBg, 0, 0, cssW, cssH);
        }
      }
      if (!reducedMotion) {
        paintAnimatedSceneOverlay(ctx, sceneSpec, cssW, cssH, timeSec);
      }
      ctx.restore();
    };

    const tick = (nowMs: number) => {
      rafId = 0;
      if (disposed || !inView || !docVisible) return;

      if (nowMs - lastDrawMs >= 32) {
        lastDrawMs = nowMs;
        const dt =
          prevMs === null
            ? 0.032
            : Math.min(0.08, Math.max(0.001, (nowMs - prevMs) / 1000));
        prevMs = nowMs;
        clockTime += dt;
        drawFrame(clockTime);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (disposed || rafId || !inView || !docVisible) return;
      drawFrame(clockTime);
      if (reducedMotion) return;
      prevMs = null;
      rafId = requestAnimationFrame(tick);
    };

    startLoop();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (disposed) return;
            resizeCanvas();
            drawFrame(clockTime);
          })
        : null;
    resizeObserver?.observe(card);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
              if (inView) startLoop();
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(card);

    const onVisChange = () => {
      docVisible = document.visibilityState !== "hidden";
      if (docVisible) startLoop();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [sceneSpec, artReady]);

  const hubProjects = activeHub ? getHubProjects(activeHub.id).slice(0, 2) : [];

  const displayCity = activeHub ? activeHub.name : visitorWeather.city;
  const displayTemp = activeHub ? activeHub.tempC : visitorWeather.tempC;
  const displayHigh = activeHub ? activeHub.highC : visitorWeather.highC;
  const displayLow = activeHub ? activeHub.lowC : visitorWeather.lowC;
  const displayWeatherKind = activeHub ? activeHub.weatherKind : visitorWeather.weatherKind;
  const displayWeatherLabel = activeHub
    ? activeHub.weatherLabel
    : `${visitorWeather.weatherLabel} · ${visitorWeather.weatherLabelZh}`;

  return (
    <aside
      ref={cardRef}
      data-region-weather-card
      data-card-mode={mode}
      aria-label="Sumi-e Climate & Project Feature Card"
      className="atlas-card atlas-sumi-card relative z-20 w-full overflow-hidden rounded-2xl p-4 lg:min-h-[clamp(156px,18.5vh,200px)] lg:w-[clamp(250px,18.2vw,302px)]"
    >
      {/* GPT Museum Sumi-e Artwork Layer (physical paper multiply blend, zero visible square borders) */}
      {!failedUrls[artUrl] && (
        <img
          src={artUrl}
          alt=""
          data-sumi-card-art
          aria-hidden="true"
          decoding="async"
          onLoad={() => {
            setFailedUrls((prev) => {
              if (!prev[artUrl]) return prev;
              const next = { ...prev };
              delete next[artUrl];
              return next;
            });
            setLoadedUrls((prev) => (prev[artUrl] ? prev : { ...prev, [artUrl]: true }));
          }}
          onError={() =>
            setFailedUrls((prev) => (prev[artUrl] ? prev : { ...prev, [artUrl]: true }))
          }
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-right-bottom mix-blend-multiply transition-opacity duration-300"
          style={{ opacity: artReady ? 0.96 : 0 }}
        />
      )}

      {/* 30 FPS Atmospheric Overlay + Automatic Canvas Fallback while image loads */}
      <canvas
        ref={canvasRef}
        data-sumi-card-canvas
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Subtle Left Readability Scrim preserving paper lightness without clipping right brushwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--atlas-surface-solid)]/80 via-[var(--atlas-surface-solid)]/20 to-transparent"
      />

      {/* Foreground Typographic Layer */}
      <div className="relative z-10">
        {mode === "project" && activeProject ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="font-atlas-mono flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--atlas-ink)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: getPinCssVar(activeProject.pinColor, activeProject.health),
                  }}
                />
                <span className="truncate">
                  NO.{activeProject.index} · {activeProject.category}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-reset-weather
                  onClick={onResetToVisitorWeather}
                  aria-label="Return to local weather"
                  title="返回实时天气"
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/85 text-[10px] text-[var(--atlas-ink-2)] backdrop-blur-xs transition-colors hover:border-[var(--atlas-ink)] hover:text-[var(--atlas-ink)]"
                >
                  ↺
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProject(activeProject)}
                  aria-label="Open project details"
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--atlas-surface-solid)]/75 text-xs text-[var(--atlas-ink-2)] backdrop-blur-xs transition-colors hover:text-[var(--atlas-ink)]"
                >
                  ↗
                </button>
              </div>
            </div>

            <div className="mt-2.5 min-h-[108px] max-w-[164px]">
              <h3 className="font-display-sans text-[15px] font-semibold leading-snug tracking-tight text-[var(--atlas-ink)]">
                {activeProject.name}
              </h3>
              <p className="font-atlas-mono mt-0.5 truncate text-[9.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
                {activeProject.region}
              </p>
              <p className="mt-2 text-[11px] font-medium leading-snug text-[var(--atlas-ink-2)]">
                {activeProject.metricLine}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1">
                {activeProject.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="font-atlas-mono rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/88 px-1.5 py-0.5 text-[9px] text-[var(--atlas-ink-2)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-[var(--atlas-line)] pt-2">
              <span className="font-atlas-mono text-[9.5px] text-[var(--atlas-ink-3)]">
                {activeProject.statusLabel}
              </span>
              <button
                type="button"
                onClick={() => onSelectProject(activeProject)}
                className="font-atlas-mono inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--atlas-ink)] hover:opacity-75"
              >
                <span>查看详情</span>
                <span>↗</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="font-atlas-mono flex min-w-0 items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--atlas-ink)]">
                {activeHub ? (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: getPinCssVar(activeHub.pinColor, activeHub.health),
                    }}
                  />
                ) : (
                  <svg
                    viewBox="0 0 16 16"
                    className="h-3.5 w-3.5 shrink-0 text-[var(--atlas-ink)]"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 14.2 C8 14.2, 12.5 9.8, 12.5 6.4 A4.5 4.5 0 1 0 3.5 6.4 C3.5 9.8, 8 14.2, 8 14.2 Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.35"
                    />
                    <circle cx="8" cy="6.4" r="1.4" fill="currentColor" />
                  </svg>
                )}
                <span className="truncate">{displayCity}</span>
                {mode === "visitor" && visitorWeather.isLive && (
                  <span className="font-atlas-mono rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/80 px-1 py-px text-[8px] font-medium tracking-wider text-[var(--atlas-ink-3)]">
                    LIVE
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {mode === "hub" && (
                  <button
                    type="button"
                    data-reset-weather
                    onClick={onResetToVisitorWeather}
                    aria-label="Return to local weather"
                    title="返回本地天气"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/85 text-[10px] text-[var(--atlas-ink-2)] backdrop-blur-xs transition-colors hover:border-[var(--atlas-ink)] hover:text-[var(--atlas-ink)]"
                  >
                    ↺
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenArchive}
                  aria-label="Inspect region archive"
                  className="font-atlas-mono inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--atlas-surface-solid)]/75 text-xs text-[var(--atlas-ink-2)] backdrop-blur-xs transition-colors hover:text-[var(--atlas-ink)]"
                >
                  ↗
                </button>
              </div>
            </div>

            <div className="mt-3 min-h-[104px] max-w-[148px]">
              <div className="flex items-center gap-1.5">
                <InkWeatherGlyph kind={displayWeatherKind} />
                <span className="font-display-sans text-[28px] font-medium leading-none tracking-tight text-[var(--atlas-ink)]">
                  {displayTemp}°C
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-[var(--atlas-ink-2)]">
                {displayWeatherLabel}
              </p>
              <p className="font-atlas-mono mt-0.5 text-[9.5px] text-[var(--atlas-ink-3)]">
                H: {displayHigh}°C  L: {displayLow}°C
              </p>
              {mode === "visitor" && visitorWeather.isLive && (
                <p className="font-atlas-mono mt-2 text-[8.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
                  HUM {visitorWeather.humidity}% · WIND {visitorWeather.windKmh} KM/H
                </p>
              )}
            </div>

            {mode === "hub" && hubProjects.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-[var(--atlas-line)] pt-2">
                {hubProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProject(p)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg bg-[var(--atlas-surface-solid)]/84 px-1.5 py-1 text-left text-[11px] text-[var(--atlas-ink-2)] backdrop-blur-xs transition-colors hover:bg-[var(--atlas-surface-solid)]/96 hover:text-[var(--atlas-ink)]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <UiIcon name="layers" size={11} className="shrink-0 text-[var(--atlas-ink-3)]" />
                      <span className="truncate font-medium">{p.name}</span>
                    </span>
                    <span className="font-atlas-mono shrink-0 text-[9px] text-[var(--atlas-ink-3)]">
                      {p.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
