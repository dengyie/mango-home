// Source: awesome-ui v3.19.0 llms.txt #14
import React from "react";
import { Check, ChevronRight, Lock } from "./UiIcon";

export interface RoadmapNode {
  id: string | number;
  index: string;
  title: string;
  subtitle?: string;
  stageColor?: string;
  status: "completed" | "active" | "locked";
  tags?: string[];
}

export interface RoadmapTimelineProps {
  nodes: RoadmapNode[];
  activeId?: string | number;
  onNodeClick?: (node: RoadmapNode) => void;
  className?: string;
}

export const RoadmapTimeline: React.FC<RoadmapTimelineProps> = ({
  nodes,
  activeId,
  onNodeClick,
  className = "",
}) => {
  return (
    <div className={`w-full py-2 font-sans ${className}`}>
      <div className="relative flex flex-col items-stretch justify-between gap-4 md:flex-row md:gap-2.5">
        {/* Desktop horizontal track */}
        <div
          aria-hidden="true"
          className="absolute left-[4%] right-[4%] top-8 z-0 hidden h-[2px] bg-[var(--line-2)] md:block"
        />

        {/* Mobile vertical track */}
        <div
          aria-hidden="true"
          className="absolute bottom-5 left-8 top-5 z-0 w-[2px] bg-[var(--line-2)] md:hidden"
        />

        {nodes.map((node) => {
          const isCurrentActive = activeId === node.id || (activeId === undefined && node.status === "active");
          const isDone = node.status === "completed";
          const nodeColor = node.stageColor || "var(--accent)";

          return (
            <button
              key={node.id}
              type="button"
              data-roadmap-node={node.id}
              aria-pressed={isCurrentActive}
              onClick={() => onNodeClick?.(node)}
              className={`group relative z-10 flex flex-1 cursor-pointer items-center gap-4 rounded-2xl border p-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] md:flex-col md:items-start md:gap-3 ${
                isCurrentActive
                  ? "border-[var(--accent)]/60 bg-[var(--surface-opaque)] mh-glass shadow-[var(--shadow-lift)]"
                  : "border-[var(--line)]/70 bg-[var(--surface)]/75 mh-glass hover:border-[var(--line-2)] hover:bg-[var(--surface)]"
              }`}
            >
              {/* Diamond milestone pin */}
              <div
                style={{
                  borderColor: isCurrentActive || isDone ? nodeColor : undefined,
                  backgroundColor: isDone
                    ? nodeColor
                    : isCurrentActive
                      ? "var(--surface-opaque)"
                      : undefined,
                }}
                className={`flex h-10 w-10 shrink-0 rotate-45 items-center justify-center rounded-sm border-2 transition-transform duration-200 group-hover:scale-105 ${
                  isDone
                    ? "text-white"
                    : isCurrentActive
                      ? "shadow-xs"
                      : "border-[var(--line-2)] bg-[var(--paper-solid)] text-[var(--ink-3)]"
                }`}
              >
                <div className="flex -rotate-45 items-center justify-center font-mono text-xs font-bold">
                  {isDone ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : node.status === "locked" ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <span style={{ color: isCurrentActive ? nodeColor : undefined }}>
                      {node.index}
                    </span>
                  )}
                </div>
              </div>

              {/* Milestone copy */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="font-mono-code text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: nodeColor }}
                  >
                    PHASE {node.index}
                  </span>
                  {node.tags && node.tags.length > 0 && (
                    <span className="font-mono-code rounded border border-[var(--line)] bg-[var(--paper)] px-1.5 py-0.5 text-[10px] text-[var(--ink-2)]">
                      {node.tags[0]}
                    </span>
                  )}
                </div>

                <h4
                  className={`font-serif-display mt-1.5 text-sm font-semibold leading-snug md:text-base ${
                    isCurrentActive
                      ? "text-[var(--ink)]"
                      : "text-[var(--ink)]/85 group-hover:text-[var(--ink)]"
                  }`}
                >
                  {node.title}
                </h4>

                {node.subtitle && (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-2)]">
                    {node.subtitle}
                  </p>
                )}
              </div>

              {/* Mobile chevron cue */}
              <div className="ml-auto shrink-0 text-[var(--ink-3)] md:hidden">
                <ChevronRight className="h-4 w-4" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default RoadmapTimeline;
