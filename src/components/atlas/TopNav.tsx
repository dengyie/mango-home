import React from "react";
import { PROJECTS } from "../../data/projects";

export interface TopNavProps {
  onResetAtlas: () => void;
  onJumpToProjects: () => void;
  onOpenDrawer: () => void;
  onOpenAbout: () => void;
  onOpenCommandPalette: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  onResetAtlas,
  onJumpToProjects,
  onOpenDrawer,
  onOpenAbout,
  onOpenCommandPalette,
}) => {
  return (
    <header className="relative z-30 mx-auto flex w-full max-w-[1520px] shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-1.5 sm:px-8 lg:px-10">
      {/* Left Brand Identifier */}
      <button
        type="button"
        onClick={onResetAtlas}
        className="group shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
      >
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="font-display-sans text-base font-bold tracking-tight text-[var(--atlas-ink)] sm:text-lg">
            MANGO
          </span>
          <span className="font-atlas-mono text-[10px] text-[var(--atlas-ink-3)]">®</span>
          <span className="font-atlas-mono hidden text-xs font-medium text-[var(--atlas-ink-2)] sm:inline">
            // LIVING ATLAS
          </span>
        </div>
        <p className="font-atlas-mono hidden whitespace-nowrap text-[9.5px] uppercase tracking-[0.16em] text-[var(--atlas-ink-3)] transition-colors group-hover:text-[var(--atlas-ink)] sm:block">
          INDEPENDENT DEVELOPER · AI &amp; INFRA
        </p>
      </button>

      {/* Center Minimal Gallery Navigation */}
      <nav
        aria-label="Primary Navigation"
        className="font-atlas-mono hidden items-center gap-1 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface)] px-2 py-1 text-[10.5px] uppercase tracking-[0.12em] backdrop-blur-md lg:flex"
      >
        <button
          type="button"
          onClick={onResetAtlas}
          className="rounded-full bg-[var(--atlas-bg)] px-3 py-1 font-semibold text-[var(--atlas-ink)] shadow-2xs transition-colors"
        >
          ATLAS
        </button>
        <button
          type="button"
          onClick={onJumpToProjects}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          PROJECTS
        </button>
        <button
          type="button"
          onClick={onOpenDrawer}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          SERVICES
        </button>
        <button
          type="button"
          data-open-about
          onClick={onOpenAbout}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          ABOUT
        </button>
      </nav>

      {/* Right Utility Actions */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenAbout}
          className="font-atlas-mono whitespace-nowrap text-[10px] uppercase tracking-[0.1em] text-[var(--atlas-ink-2)] hover:text-[var(--atlas-ink)] lg:hidden"
        >
          ABOUT
        </button>
        <button
          type="button"
          data-open-all-projects
          onClick={onOpenDrawer}
          className="font-atlas-mono whitespace-nowrap text-[10px] uppercase tracking-[0.12em] text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)] sm:text-[11px]"
        >
          ALL {PROJECTS.length} PROJECTS
        </button>

        <button
          type="button"
          data-open-cmdk
          onClick={onOpenCommandPalette}
          aria-label="Open global command palette"
          className="font-atlas-mono inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[var(--atlas-ink)] px-3 py-1 text-[10px] font-medium tracking-wider text-[var(--atlas-bg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:text-[11px]"
        >
          ( ⌘K )
        </button>
      </div>
    </header>
  );
};
