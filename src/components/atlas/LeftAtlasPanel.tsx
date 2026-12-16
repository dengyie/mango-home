import React from "react";
import {
  CORE_SERVICES,
  PROJECT_CATEGORIES,
  PROJECTS,
  REGION_HUBS,
  type ProjectItem,
} from "../../data/projects";
import { UiIcon, type UiIconName } from "../awesome-ui/UiIcon";

export interface LeftAtlasPanelProps {
  activeProjectId: string | null;
  onHoverProject: (project: ProjectItem | null) => void;
  onSelectProject: (project: ProjectItem) => void;
}

const SERVICE_ICON_MAP: Record<string, UiIconName> = {
  "mango-api": "layers",
  "one-mail": "mail",
  "little-lighthouse": "book-open",
  "agent-fleet": "cpu",
  "open-pet": "sparkles",
};

export const LeftAtlasPanel: React.FC<LeftAtlasPanelProps> = ({
  activeProjectId,
  onHoverProject,
  onSelectProject,
}) => {
  const domainCount = PROJECT_CATEGORIES.length - 1;
  const barHeights = [34, 52, 42, 76, 58, 86, 46, 70, 62];

  return (
    <aside
      data-left-atlas-panel
      className="atlas-left-panel relative z-20 flex w-full flex-col gap-3 lg:w-[clamp(270px,20.5vw,336px)] lg:shrink-0"
    >
      {/* Editorial Header: Single-Line Italic Serif Parity */}
      <section className="atlas-hero-block space-y-1.5 pt-0.5">
        <div className="font-atlas-mono flex items-center gap-2 whitespace-nowrap text-[10px] uppercase tracking-[0.12em] text-[var(--atlas-ink-3)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-cobalt)]"
          />
          <span>LIVE PARTICLE ATLAS · {PROJECTS.length} DEPLOYMENTS</span>
        </div>

        <h1 className="leading-[1.02] tracking-tight text-[var(--atlas-ink)]">
          <span className="font-display-sans block text-[36px] font-bold leading-[0.94] tracking-[-0.035em] lg:text-[clamp(30px,2.7vw,44px)]">
            LIVING
          </span>
          <span className="font-editorial-serif block whitespace-nowrap text-[29px] italic font-normal leading-[1.08] lg:text-[clamp(25px,2.2vw,37px)]">
            PARTICLE ATLAS.
          </span>
        </h1>

        <p className="max-w-[276px] text-xs leading-relaxed text-[var(--atlas-ink-2)] lg:max-w-[clamp(230px,18.2vw,298px)]">
          A living map of personal projects, AI gateways, and distributed systems —
          rendered in monochrome sumi-e ink particles.
        </p>
      </section>

      {/* Card 1: Global Overview Telemetry */}
      <section
        data-overview-card
        aria-label="Global Overview"
        className="atlas-card w-full rounded-2xl p-4 lg:max-w-[clamp(266px,19.4vw,312px)]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-atlas-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--atlas-ink-2)]">
            GLOBAL OVERVIEW
          </h2>
          <div className="flex h-4 items-end gap-0.5" aria-hidden="true">
            {barHeights.map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className="w-[2px] rounded-full bg-[var(--atlas-ink-3)]/55"
              />
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div>
            <p className="font-display-sans text-xl font-semibold tracking-tight text-[var(--atlas-ink)]">
              {PROJECTS.length}
            </p>
            <p className="text-[10.5px] text-[var(--atlas-ink-3)]">Projects</p>
          </div>
          <div>
            <p className="font-display-sans text-xl font-semibold tracking-tight text-[var(--atlas-ink)]">
              {REGION_HUBS.length}
            </p>
            <p className="text-[10.5px] text-[var(--atlas-ink-3)]">Regions</p>
          </div>
          <div>
            <p className="font-display-sans text-xl font-semibold tracking-tight text-[var(--atlas-ink)]">
              {domainCount}
            </p>
            <p className="text-[10.5px] text-[var(--atlas-ink-3)]">Domains</p>
          </div>
        </div>
      </section>

      {/* Card 2: Core Services Entry Panel */}
      <section
        data-core-services-card
        aria-label="Core Services"
        className="atlas-card w-full rounded-2xl p-4 lg:max-w-[clamp(266px,19.4vw,312px)]"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-atlas-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--atlas-ink-2)]">
            CORE SERVICES
          </h2>
          <span className="font-atlas-mono inline-flex items-center gap-1 text-[10px] text-[var(--atlas-ink-2)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-cobalt)]" />
            <span>Obsidian Live</span>
          </span>
        </div>

        <div className="space-y-1">
          {CORE_SERVICES.map((svc, idx) => {
            const active = activeProjectId === svc.id;
            const iconName = SERVICE_ICON_MAP[svc.id] ?? "globe";
            return (
              <button
                key={svc.id}
                type="button"
                data-core-service-row={svc.id}
                onMouseEnter={() => onHoverProject(svc)}
                onMouseLeave={() => onHoverProject(null)}
                onClick={() => onSelectProject(svc)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--atlas-gold)] ${
                  active
                    ? "bg-[var(--atlas-bg)] text-[var(--atlas-ink)]"
                    : "hover:bg-[var(--atlas-bg)]/70"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] text-[var(--atlas-ink-2)]">
                    <UiIcon name={iconName} size={12} />
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--atlas-ink)]">
                    {svc.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-atlas-mono text-[10px] text-[var(--atlas-ink-3)]">
                    · {svc.statusLabel}
                  </span>
                  {/* Delicate minimalist wave polyline motif */}
                  <svg viewBox="0 0 36 12" className="h-3 w-5 shrink-0 text-[var(--atlas-cobalt)]/70 xl:w-8" aria-hidden="true">
                    <path
                      d={
                        idx % 2 === 0
                          ? "M1 8 Q 9 2, 18 7 T 35 4"
                          : "M1 5 Q 10 10, 19 4 T 35 7"
                      }
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
};
