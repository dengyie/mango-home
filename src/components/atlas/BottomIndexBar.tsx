import React from "react";
import { EXTENDED_PROJECTS, PROJECTS, type ProjectItem } from "../../data/projects";

export interface BottomIndexBarProps {
  activeProjectId: string | null;
  onHoverProject: (project: ProjectItem | null) => void;
  onSelectProject: (project: ProjectItem) => void;
  onOpenDrawer: () => void;
}

export const BottomIndexBar: React.FC<BottomIndexBarProps> = ({
  activeProjectId,
  onHoverProject,
  onSelectProject,
  onOpenDrawer,
}) => {
  return (
    <footer className="relative z-30 mx-auto w-full max-w-[1480px] shrink-0 px-5 pb-3 pt-1 sm:px-8 lg:px-10">
      {/* Main Horizontal Extended Index Strip */}
      <div className="flex items-center gap-4 border-t border-[var(--atlas-line)] pt-2.5">
        <span className="font-atlas-mono hidden shrink-0 text-[10px] uppercase tracking-[0.14em] text-[var(--atlas-ink-3)] lg:inline-block">
          DRAG GLOBE · 60 FPS · WEBGL
        </span>

        <div
          aria-label="Extended Projects Index"
          style={{
            maskImage: "linear-gradient(to right, #000 0%, #000 90%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, #000 0%, #000 90%, transparent 100%)",
          }}
          className="atlas-scrollbar-hide flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5 pr-6"
        >
          {EXTENDED_PROJECTS.map((item, idx) => {
            const active = activeProjectId === item.id;
            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  data-index-item={item.id}
                  onMouseEnter={() => onHoverProject(item)}
                  onMouseLeave={() => onHoverProject(null)}
                  onClick={() => onSelectProject(item)}
                  className={`inline-flex shrink-0 items-baseline gap-1.5 rounded px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--atlas-gold)] ${
                    active
                      ? "bg-[var(--atlas-gold-wash)] text-[var(--atlas-ink)]"
                      : "text-[var(--atlas-ink-2)] hover:text-[var(--atlas-ink)]"
                  }`}
                >
                  <span className="font-atlas-mono text-[10px] text-[var(--atlas-ink-3)]">
                    {item.index}
                  </span>
                  <span className="font-display-sans font-medium">{item.englishName}</span>
                </button>
                {idx < EXTENDED_PROJECTS.length - 1 && (
                  <span aria-hidden="true" className="text-[var(--atlas-ink-4)]">
                    ·
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <button
          type="button"
          data-explore-all
          onClick={onOpenDrawer}
          className="font-atlas-mono shrink-0 rounded border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface)] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--atlas-ink)] transition-colors hover:border-[var(--atlas-ink)] hover:bg-[var(--atlas-surface-solid)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:text-[11px]"
        >
          EXPLORE ALL ({PROJECTS.length}) →
        </button>
      </div>

      {/* Archival Footer Colophon */}
      <div className="font-atlas-mono mt-2 flex flex-wrap items-center justify-between gap-2 text-[9.5px] uppercase tracking-[0.12em] text-[var(--atlas-ink-3)]">
        <span>© 2026 MANGO (@DENGYIE) — ALL RIGHTS RESERVED</span>
        <span>EAST ASIA / GLOBAL EDGE · PORTFOLIO ARCHIVE</span>
      </div>
    </footer>
  );
};
