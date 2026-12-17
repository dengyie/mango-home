import React, { useCallback } from "react";
import { PROJECTS } from "../../data/projects";
import { SegmentedControl, type SegmentOption } from "../awesome-ui/SegmentedControl";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface AtlasControlDockProps {
  autoRotate: boolean;
  showWeather: boolean;
  showConnections: boolean;
  showInkMist: boolean;
  onSetAutoRotate: (value: boolean) => void;
  onToggleWeather: () => void;
  onToggleConnections: () => void;
  onToggleInkMist: () => void;
  onExploreAll: () => void;
  onResetAtlas: () => void;
  telemetryRef: React.RefObject<HTMLSpanElement | null>;
}

export const AtlasControlDock: React.FC<AtlasControlDockProps> = ({
  autoRotate,
  showWeather,
  showConnections,
  showInkMist,
  onSetAutoRotate,
  onToggleWeather,
  onToggleConnections,
  onToggleInkMist,
  onExploreAll,
  onResetAtlas,
  telemetryRef,
}) => {
  const rotationOptions: SegmentOption[] = [
    {
      value: "auto",
      label: "自动旋转",
      buttonProps: {
        "data-toggle-autorotate": "auto",
        "aria-pressed": autoRotate ? "true" : "false",
      },
    },
    {
      value: "manual",
      label: "手动拖拽",
      buttonProps: {
        "data-toggle-autorotate": "manual",
        "aria-pressed": !autoRotate ? "true" : "false",
      },
    },
  ];

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in headless or restricted iframes
    }
  }, []);

  return (
    <div className="relative z-30 flex w-full shrink-0 flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-1 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-3 lg:px-[clamp(1.1rem,2.4vw,2.75rem)]">
      {/* Live Imperial Coordinates & FPS Readout */}
      <div className="font-atlas-mono hidden items-center justify-self-start gap-2 text-[10px] tracking-wider text-[var(--atlas-ink-3)] xl:flex">
        <svg
          viewBox="0 0 18 18"
          aria-hidden="true"
          className="h-3.5 w-3.5 text-[var(--atlas-ink-3)]"
        >
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M9 1.5 V4.5 M9 13.5 V16.5 M1.5 9 H4.5 M13.5 9 H16.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="9" cy="9" r="1.4" fill="currentColor" />
        </svg>
        <span ref={telemetryRef}>
          LAT: 14.0000° N  LNG: 115.0000° E  //  60 FPS  WEBGL2
        </span>
      </div>

      {/* Center Frosted Particle Layer Controls + Primary CTA */}
      <div className="atlas-card mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 sm:gap-2 lg:col-start-2 lg:mx-0 lg:justify-self-center">
        {/* Miniature Orbiting Sumi Planet Emblem */}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="atlas-orbit-spin hidden h-5 w-5 shrink-0 text-[var(--atlas-ink-2)] sm:block"
        >
          <circle cx="12" cy="12" r="5.2" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.2" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.4" transform="rotate(-24 12 12)" fill="none" stroke="currentColor" strokeWidth="1.05" opacity="0.72" />
        </svg>

        {/* AwesomeUI SegmentedControl (#265) for Rotation Mode */}
        <SegmentedControl
          size="sm"
          ariaLabel="地球旋转控制"
          options={rotationOptions}
          value={autoRotate ? "auto" : "manual"}
          onChange={(val) => onSetAutoRotate(val === "auto")}
        />

        {/* Particle Layer Switches */}
        <button
          type="button"
          data-toggle-weather
          aria-pressed={showWeather}
          onClick={onToggleWeather}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
            showWeather
              ? "font-medium text-[var(--atlas-ink)]"
              : "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              showWeather ? "bg-[var(--atlas-ink)]" : "bg-[var(--atlas-ink-4)]"
            }`}
          />
          <span>天气粒子</span>
        </button>

        <button
          type="button"
          data-toggle-connections
          aria-pressed={showConnections}
          onClick={onToggleConnections}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
            showConnections
              ? "font-medium text-[var(--atlas-ink)]"
              : "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              showConnections ? "bg-[var(--atlas-ink)]" : "bg-[var(--atlas-ink-4)]"
            }`}
          />
          <span>节点连线</span>
        </button>

        <button
          type="button"
          data-toggle-inkmist
          aria-pressed={showInkMist}
          onClick={onToggleInkMist}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors ${
            showInkMist
              ? "font-medium text-[var(--atlas-ink)]"
              : "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              showInkMist ? "bg-[var(--atlas-ink)]" : "bg-[var(--atlas-ink-4)]"
            }`}
          />
          <span>墨雾渲染</span>
        </button>

        <button
          type="button"
          data-explore-all
          onClick={onExploreAll}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--atlas-ink)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--atlas-bg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
        >
          <span>探索全部 {PROJECTS.length} 个项目 ↗</span>
        </button>
      </div>

      {/* Right Quick Links + Archival Copyright */}
      <div className="hidden items-center justify-self-end gap-3 xl:flex">
        <div className="flex items-center gap-2 text-[var(--atlas-ink-2)]">
          <a
            href="https://github.com/dengyie"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile"
            className="transition-colors hover:text-[var(--atlas-ink)]"
          >
            <UiIcon name="code" size={14} />
          </a>
          <a
            href="mailto:dengyietech@gmail.com"
            aria-label="Send email"
            className="transition-colors hover:text-[var(--atlas-ink)]"
          >
            <UiIcon name="mail" size={14} />
          </a>
          <a
            href="https://blog.mangoqwq.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Read technical blog"
            className="transition-colors hover:text-[var(--atlas-ink)]"
          >
            <UiIcon name="book-open" size={14} />
          </a>
          <button
            type="button"
            onClick={onResetAtlas}
            aria-label="Reset globe view"
            className="transition-colors hover:text-[var(--atlas-ink)]"
          >
            <UiIcon name="refresh" size={13} />
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label="Toggle stage fullscreen"
            className="transition-colors hover:text-[var(--atlas-ink)]"
          >
            <UiIcon name="monitor" size={13} />
          </button>
        </div>
        <span className="font-atlas-mono text-[10px] tracking-wider text-[var(--atlas-ink-3)]">
          © 2026 MANGO · LIVING ATLAS
        </span>
      </div>
    </div>
  );
};
