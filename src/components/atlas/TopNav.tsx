import React from "react";
import { PROJECTS } from "../../data/projects";

export interface TopNavProps {
  onResetAtlas: () => void;
  onOpenDrawer: () => void;
  onOpenAbout: () => void;
  onOpenCommandPalette: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  onResetAtlas,
  onOpenDrawer,
  onOpenAbout,
  onOpenCommandPalette,
}) => {
  return (
    <header className="relative z-30 mx-auto flex w-full max-w-[1480px] shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-1.5 sm:px-8 lg:px-10">
      {/* Left Brand Mark */}
      <button
        type="button"
        onClick={onResetAtlas}
        className="group shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
      >
        <div className="flex items-baseline gap-1 whitespace-nowrap">
          <span className="font-display-sans text-base font-bold tracking-tight text-[var(--atlas-ink)] sm:text-xl">
            MANGO
          </span>
          <span className="font-atlas-mono text-[10px] font-medium text-[var(--atlas-ink-3)]">
            ®
          </span>
        </div>
        <p className="font-atlas-mono hidden whitespace-nowrap text-[9.5px] uppercase tracking-[0.2em] text-[var(--atlas-ink-3)] transition-colors group-hover:text-[var(--atlas-gold-deep)] sm:block sm:text-[10px]">
          SELECTED WORKS &amp; SYSTEMS
        </p>
      </button>

      {/* Right Navigation Controls */}
      <nav aria-label="Primary Navigation" className="flex shrink-0 items-center gap-2.5 sm:gap-5">
        <button
          type="button"
          onClick={onResetAtlas}
          className="font-atlas-mono hidden whitespace-nowrap text-[11px] uppercase tracking-[0.14em] text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] md:inline-block"
        >
          GLOBAL ATLAS
        </button>

        <span aria-hidden="true" className="hidden text-[var(--atlas-line-strong)] md:inline">
          ·
        </span>

        <button
          type="button"
          data-open-all-projects
          onClick={onOpenDrawer}
          className="font-atlas-mono whitespace-nowrap text-[10px] uppercase tracking-[0.1em] text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:text-[11px] sm:tracking-[0.14em]"
        >
          <span className="hidden sm:inline">ALL PROJECTS ({PROJECTS.length})</span>
          <span className="sm:hidden">ALL ({PROJECTS.length})</span>
        </button>

        <span aria-hidden="true" className="text-[var(--atlas-line-strong)]">
          ·
        </span>

        <button
          type="button"
          data-open-about
          onClick={onOpenAbout}
          className="font-atlas-mono whitespace-nowrap text-[10px] uppercase tracking-[0.1em] text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:text-[11px] sm:tracking-[0.14em]"
        >
          ABOUT
        </button>

        <button
          type="button"
          data-open-cmdk
          onClick={onOpenCommandPalette}
          aria-label="Open global command search"
          className="font-atlas-mono inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface)] px-2 py-1 text-[10px] font-medium tracking-wider text-[var(--atlas-ink)] transition-colors hover:border-[var(--atlas-ink)] hover:bg-[var(--atlas-surface-solid)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:px-2.5 sm:text-[11px]"
        >
          <span>[ ⌘K ]</span>
        </button>
      </nav>
    </header>
  );
};
