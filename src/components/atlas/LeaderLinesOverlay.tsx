import React, { useImperativeHandle, useRef } from "react";
import type { FeaturedSlot, ProjectItem } from "../../data/projects";
import type { GlobeFrameSnapshot } from "../globe/InkAtlasGlobe";

export interface LeaderLinesHandle {
  update: (
    snapshot: GlobeFrameSnapshot,
    stageEl: HTMLElement | null,
    cardEls: Record<string, HTMLElement | null>,
    featuredProjects: ProjectItem[],
    activeId: string | null
  ) => void;
}

export const LeaderLinesOverlay = React.forwardRef<LeaderLinesHandle>(
  function LeaderLinesOverlay(_props, ref) {
    const pathRefs = useRef<Record<string, SVGPathElement | null>>({});
    const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});
    const cardDotRefs = useRef<Record<string, SVGCircleElement | null>>({});

    useImperativeHandle(ref, () => ({
      update(snapshot, stageEl, cardEls, featuredProjects, activeId) {
        if (!stageEl) return;
        const stageRect = stageEl.getBoundingClientRect();
        if (stageRect.width < 100 || stageRect.height < 100) return;

        for (const proj of featuredProjects) {
          const slot: FeaturedSlot = proj.featuredSlot ?? "left-top";
          const cardEl = cardEls[proj.id];
          const pathEl = pathRefs.current[proj.id];
          const dotEl = dotRefs.current[proj.id];
          const cardDotEl = cardDotRefs.current[proj.id];
          const pr = snapshot.projections[proj.id];
          if (!cardEl || !pathEl || !dotEl || !cardDotEl || !pr) continue;

          const cardRect = cardEl.getBoundingClientRect();
          const isLeft = slot.startsWith("left");
          const startX = (isLeft ? cardRect.right : cardRect.left) - stageRect.left;
          const startY = cardRect.top + cardRect.height * 0.52 - stageRect.top;

          // Target anchor on projected node; clamp gracefully to globe rim if rotated behind
          let endX = pr.clientX - stageRect.left;
          let endY = pr.clientY - stageRect.top;
          const cx = snapshot.centerX - stageRect.left;
          const cy = snapshot.centerY - stageRect.top;
          const rimR = Math.max(80, snapshot.radiusPx);

          const isFront = pr.facing > 0.05;
          if (!isFront) {
            const ang = Math.atan2(endY - cy, endX - cx);
            endX = cx + Math.cos(ang) * rimR * 0.96;
            endY = cy + Math.sin(ang) * rimR * 0.96;
          }

          // Two-segment architectural bent polyline
          const elbowOffset = isLeft ? 28 : -28;
          const elbowX = startX + elbowOffset;
          const elbowY = startY;
          const d = `M ${startX.toFixed(1)} ${startY.toFixed(1)} L ${elbowX.toFixed(1)} ${elbowY.toFixed(1)} L ${endX.toFixed(1)} ${endY.toFixed(1)}`;

          const isHot = activeId === proj.id;
          pathEl.setAttribute("d", d);
          pathEl.setAttribute(
            "stroke",
            isHot
              ? proj.pinColor === "vermilion"
                ? "var(--atlas-vermilion)"
                : proj.pinColor === "cobalt"
                  ? "var(--atlas-cobalt)"
                  : "var(--atlas-gold-deep)"
              : "var(--atlas-ink-3)"
          );
          pathEl.setAttribute("stroke-opacity", isHot ? "0.78" : isFront ? "0.32" : "0.18");
          pathEl.setAttribute("stroke-width", isHot ? "1.35" : "0.9");
          if (isFront || isHot) {
            pathEl.removeAttribute("stroke-dasharray");
          } else {
            pathEl.setAttribute("stroke-dasharray", "3 3");
          }

          dotEl.setAttribute("cx", endX.toFixed(1));
          dotEl.setAttribute("cy", endY.toFixed(1));
          dotEl.setAttribute("r", isHot ? "3.2" : "2.1");
          dotEl.setAttribute(
            "fill",
            proj.pinColor === "vermilion"
              ? "var(--atlas-vermilion)"
              : proj.pinColor === "cobalt"
                ? "var(--atlas-cobalt)"
                : "var(--atlas-gold)"
          );
          dotEl.setAttribute("opacity", isHot ? "0.95" : isFront ? "0.65" : "0.35");

          cardDotEl.setAttribute("cx", startX.toFixed(1));
          cardDotEl.setAttribute("cy", startY.toFixed(1));
          cardDotEl.setAttribute("opacity", isHot ? "0.85" : "0.4");
        }
      },
    }));

    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full xl:block"
      >
        {["mango-api", "one-mail", "mango-hub", "little-lighthouse"].map((id) => (
          <g key={id}>
            <path
              ref={(el) => {
                pathRefs.current[id] = el;
              }}
              fill="none"
              stroke="var(--atlas-ink-3)"
              strokeOpacity="0"
              strokeWidth="0.9"
            />
            <circle
              ref={(el) => {
                cardDotRefs.current[id] = el;
              }}
              r="1.8"
              fill="var(--atlas-ink-3)"
              opacity="0"
            />
            <circle
              ref={(el) => {
                dotRefs.current[id] = el;
              }}
              r="2.1"
              fill="var(--atlas-gold)"
              opacity="0"
            />
          </g>
        ))}
      </svg>
    );
  }
);
