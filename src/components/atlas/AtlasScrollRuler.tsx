// 已查 awesome-ui v3.19.0 registry 无对应组件（宣纸长卷右侧朱砂刻度卷轴与首屏展卷微导引专属组件）。
import React from "react";
import { ATLAS_ACTS, type AtlasActId, type AtlasActMeta } from "../../lib/scrollChoreography";

export interface AtlasScrollRulerProps {
  activeActId: AtlasActId;
  isScrolled: boolean;
  onSelectAct: (act: AtlasActMeta) => void;
  progressBarRef: React.RefObject<HTMLDivElement | null>;
  sealBeadRef: React.RefObject<HTMLSpanElement | null>;
}

export const AtlasScrollRuler: React.FC<AtlasScrollRulerProps> = ({
  activeActId,
  isScrolled,
  onSelectAct,
  progressBarRef,
  sealBeadRef,
}) => {
  const activeAct = ATLAS_ACTS.find((a) => a.id === activeActId) ?? ATLAS_ACTS[0];

  return (
    <nav
      data-atlas-scroll-ruler
      aria-label="Atlas Chapter Scroll Ruler"
      className={`fixed right-2.5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-2.5 transition-opacity duration-500 lg:flex xl:right-3.5 ${
        isScrolled ? "opacity-100" : "opacity-55 hover:opacity-100"
      }`}
    >
      {/* Active Chapter Calligraphic Tag (reveals cleanly once first-fold weather card glides out) */}
      <div
        className={`pointer-events-none mr-1 text-right transition-all duration-300 ${
          isScrolled ? "translate-x-0 opacity-100" : "translate-x-2 opacity-0"
        }`}
      >
        <p className="font-atlas-mono text-[9.5px] font-semibold tracking-[0.16em] text-[var(--atlas-vermilion)]">
          ACT {activeAct.indexLabel} // {activeAct.code}
        </p>
        <p className="text-[11px] font-medium tracking-wide text-[var(--atlas-ink-2)]">
          {activeAct.titleZh}
        </p>
      </div>

      {/* Hairline Xuan-Paper Ruler Track + Vermilion Sliding Bead + 5 Chapter Ticks */}
      <div className="atlas-card relative flex flex-col items-end gap-3 rounded-full px-1.5 py-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 bottom-3.5 left-1/2 w-[1.5px] -translate-x-1/2 rounded-full bg-[var(--atlas-line)]"
        >
          <div
            ref={progressBarRef}
            style={{ transform: "scaleY(0)", transformOrigin: "top" }}
            className="h-full w-full rounded-full bg-[var(--atlas-ink-3)] will-change-transform"
          />
          <span
            ref={sealBeadRef}
            style={{ transform: "translate3d(-50%, 0px, 0)" }}
            className="absolute top-0 left-1/2 h-2 w-2 rounded-full bg-[var(--atlas-vermilion)] ring-2 ring-[var(--atlas-surface-solid)] will-change-transform"
          />
        </div>

        {ATLAS_ACTS.map((act) => {
          const active = act.id === activeActId;
          return (
            <button
              key={act.id}
              type="button"
              data-ruler-act={act.id}
              aria-current={active ? "step" : undefined}
              aria-label={`Jump to chapter ${act.indexLabel} ${act.titleZh}`}
              title={`${act.indexLabel} · ${act.titleZh}`}
              onClick={() => onSelectAct(act)}
              className="group relative z-10 flex h-5 w-5 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <span
                className={`font-atlas-mono text-[9px] tracking-tight transition-colors ${
                  active
                    ? "font-bold text-[var(--atlas-ink)]"
                    : "text-[var(--atlas-ink-4)] group-hover:text-[var(--atlas-ink-2)]"
                }`}
              >
                {act.indexLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export interface FirstFoldScrollCueProps {
  cueRef: React.RefObject<HTMLButtonElement | null>;
  onScrollNext: () => void;
}

export const FirstFoldScrollCue: React.FC<FirstFoldScrollCueProps> = ({
  cueRef,
  onScrollNext,
}) => {
  return (
    <button
      ref={cueRef}
      type="button"
      data-atlas-scroll-cue
      onClick={onScrollNext}
      aria-label="Scroll down to unroll flagship works"
      className="group pointer-events-auto hidden items-center gap-2 rounded-full px-2.5 py-1 text-left transition-colors hover:text-[var(--atlas-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] lg:inline-flex"
    >
      <span
        aria-hidden="true"
        className="relative flex h-4 w-[1.5px] overflow-hidden rounded-full bg-[var(--atlas-line-strong)]"
      >
        <span className="atlas-scroll-drop block h-2 w-full rounded-full bg-[var(--atlas-vermilion)]" />
      </span>
      <span className="font-atlas-mono text-[9.5px] uppercase tracking-[0.16em] text-[var(--atlas-ink-3)] transition-colors group-hover:text-[var(--atlas-ink)]">
        SCROLL TO UNROLL · 向下展卷
      </span>
    </button>
  );
};
