import React from "react";
import { PROJECTS, type ProjectCategory } from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface TopNavProps {
  paperTone: "rice" | "ivory";
  onTogglePaperTone: () => void;
  onResetAtlas: () => void;
  onOpenCategory: (category: "All" | ProjectCategory) => void;
  onOpenAbout: () => void;
  onOpenCommandPalette: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  paperTone,
  onTogglePaperTone,
  onResetAtlas,
  onOpenCategory,
  onOpenAbout,
  onOpenCommandPalette,
}) => {
  return (
    <header className="relative z-30 flex w-full shrink-0 items-center justify-between gap-3 border-b border-[var(--atlas-line-faint)] px-4 pt-3.5 pb-2 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-[clamp(1.1rem,2.4vw,2.75rem)]">
      {/* Left Brand Identifier with Archival Bracket Emblem */}
      <button
        type="button"
        onClick={onResetAtlas}
        className="group shrink-0 justify-self-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <svg
            viewBox="0 0 18 18"
            aria-hidden="true"
            className="h-4 w-4 text-[var(--atlas-ink)]"
          >
            <path
              d="M7 2.5 H3.2 V15.5 H7 M11 2.5 H14.8 V15.5 H11"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="square"
            />
          </svg>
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
        className="font-atlas-mono hidden justify-self-center items-center gap-1 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface)] px-2 py-1 text-[10.5px] uppercase tracking-[0.12em] backdrop-blur-md lg:flex"
      >
        <button
          type="button"
          data-nav-item="atlas"
          onClick={onResetAtlas}
          className="rounded-full bg-[var(--atlas-surface-solid)] px-3 py-1 font-semibold text-[var(--atlas-ink)] shadow-2xs transition-colors"
        >
          ATLAS
        </button>
        <button
          type="button"
          data-nav-item="projects"
          onClick={() => onOpenCategory("All")}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          PROJECTS
        </button>
        <button
          type="button"
          data-nav-item="services"
          onClick={() => onOpenCategory("AI & API")}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          SERVICES
        </button>
        <button
          type="button"
          data-nav-item="lab"
          onClick={() => onOpenCategory("Tools")}
          className="rounded-full px-3 py-1 text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
        >
          LAB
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
      <div className="flex shrink-0 justify-self-end items-center gap-2 sm:gap-2.5">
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
          onClick={() => onOpenCategory("All")}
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

        <button
          type="button"
          data-toggle-ambiance
          aria-pressed={paperTone === "ivory"}
          aria-label="Toggle gallery light ambiance"
          onClick={onTogglePaperTone}
          className="hidden h-7 w-7 items-center justify-center rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface)] text-[var(--atlas-ink-2)] transition-colors hover:border-[var(--atlas-line-strong)] hover:text-[var(--atlas-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] sm:inline-flex"
        >
          <UiIcon name={paperTone === "rice" ? "sun" : "moon"} size={13} />
        </button>
      </div>
    </header>
  );
};
