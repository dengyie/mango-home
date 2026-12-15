import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { ProjectItem } from "../../data/projects";
import { CardPreviewSlot } from "./CardPreviewSlot";

export interface FeaturedProjectCardProps {
  project: ProjectItem;
  isActive: boolean;
  onHoverStart: (id: string) => void;
  onHoverEnd: () => void;
  onSelect: (project: ProjectItem) => void;
  cardRef?: (el: HTMLElement | null) => void;
}

export const FeaturedProjectCard: React.FC<FeaturedProjectCardProps> = ({
  project,
  isActive,
  onHoverStart,
  onHoverEnd,
  onSelect,
  cardRef,
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <motion.article
      ref={cardRef}
      data-featured-card={project.id}
      initial={reducedMotion ? undefined : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Number(project.index) * 0.06, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reducedMotion ? undefined : { y: -2 }}
      onMouseEnter={() => onHoverStart(project.id)}
      onMouseLeave={onHoverEnd}
      className={`atlas-card relative flex flex-col justify-between rounded-lg p-3.5 sm:p-4 ${
        isActive ? "atlas-card-active" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-atlas-mono text-xs font-medium text-[var(--atlas-ink-3)]">
              {project.index}
            </span>
            <h2 className="truncate font-display-sans text-sm font-semibold tracking-tight text-[var(--atlas-ink)] sm:text-[15px]">
              {project.name}
            </h2>
          </div>

          <p className="font-atlas-mono mt-0.5 truncate text-[10px] uppercase tracking-[0.11em] text-[var(--atlas-ink-3)]">
            {project.region} · {project.category}
          </p>

          <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--atlas-ink-2)]">
            {project.subtitle}
          </p>
        </div>

        <CardPreviewSlot projectId={project.id} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--atlas-line)] pt-2">
        <span className="font-atlas-mono truncate text-[10px] text-[var(--atlas-ink-3)]">
          {project.metricLine}
        </span>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(project)}
            className="font-atlas-mono text-[10px] font-medium uppercase tracking-wider text-[var(--atlas-ink)] transition-colors hover:text-[var(--atlas-gold-deep)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--atlas-gold)]"
          >
            [ {project.ctaLabel} ↗ ]
          </button>
        </div>
      </div>
    </motion.article>
  );
};
