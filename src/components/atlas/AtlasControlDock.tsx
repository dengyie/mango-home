import React from "react";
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
  return (
    <div className="relative z-30 mx-auto flex w-full max-w-[1520px] shrink-0 flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-1 sm:px-8 lg:px-10">
      {/* Live Imperial Coordinates & FPS Readout */}
      <div className="font-atlas-mono hidden items-center gap-2 text-[10px] tracking-wider text-[var(--atlas-ink-3)] xl:flex">
        <span ref={telemetryRef}>
          LAT: 23.0000° N  LNG: 108.0000° E  //  60 FPS  WEBGL
        </span>
      </div>

      {/* Center Frosted Particle Layer Controls + Primary CTA */}
      <div className="atlas-card mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 sm:gap-2">
        {/* Rotation Mode Segmented Toggle */}
        <div
          role="group"
          aria-label="地球旋转控制"
          className="flex items-center rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-bg)] p-0.5 text-[11px]"
        >
          <button
            type="button"
            data-toggle-autorotate="auto"
            aria-pressed={autoRotate}
            onClick={() => onSetAutoRotate(true)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              autoRotate
                ? "bg-[var(--atlas-surface-solid)] text-[var(--atlas-ink)] shadow-2xs"
                : "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]"
            }`}
          >
            自动旋转
          </button>
          <button
            type="button"
            data-toggle-autorotate="manual"
            aria-pressed={!autoRotate}
            onClick={() => onSetAutoRotate(false)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              !autoRotate
                ? "bg-[var(--atlas-surface-solid)] text-[var(--atlas-ink)] shadow-2xs"
                : "text-[var(--atlas-ink-3)] hover:text-[var(--atlas-ink)]"
            }`}
          >
            手动拖拽
          </button>
        </div>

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
          <span>探索全部 16 个项目 ↗</span>
        </button>
      </div>

      {/* Right Quick Links + Archival Copyright */}
      <div className="hidden items-center gap-3 xl:flex">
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
            href="https://share.mangoqwq.com/blog/"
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
        </div>
        <span className="font-atlas-mono text-[10px] tracking-wider text-[var(--atlas-ink-3)]">
          © 2026 MANGO · LIVING ATLAS
        </span>
      </div>
    </div>
  );
};
