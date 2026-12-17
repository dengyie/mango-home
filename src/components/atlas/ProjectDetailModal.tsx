import React, { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { formatLatLng, getPinCssVar, getProjectById, type ProjectItem } from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface ProjectDetailModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onSelectLinkedProject: (project: ProjectItem) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onClose,
  onSelectLinkedProject,
}) => {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-command-palette]")) return;
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [project, onClose]);

  const linked = (project?.connections ?? [])
    .map((id) => getProjectById(id))
    .filter((p): p is ProjectItem => Boolean(p));

  return (
    <AnimatePresence>
      {project && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={project.name}
          data-project-detail-modal
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--atlas-ink)]/25 backdrop-blur-[2px]"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-xl border border-[var(--atlas-line-strong)] bg-[var(--atlas-bg-elevated)] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--atlas-line)] pb-4">
              <div>
                <div className="font-atlas-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--atlas-ink-3)]">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: getPinCssVar(project.pinColor, project.health),
                    }}
                  />
                  <span>NODE {project.index}</span>
                  <span>·</span>
                  <span>{project.category}</span>
                  {typeof project.stars === "number" && project.stars > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-[var(--atlas-gold-deep)]">{project.stars} STARS</span>
                    </>
                  )}
                </div>
                <h2 className="font-editorial-serif mt-1.5 text-2xl font-medium text-[var(--atlas-ink)]">
                  {project.name}
                </h2>
                <p className="font-atlas-mono mt-0.5 text-[11px] text-[var(--atlas-ink-3)]">
                  {project.englishName} · {project.region} · {formatLatLng(project.coordinates)}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close project details"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--atlas-line)] text-[var(--atlas-ink-2)] hover:border-[var(--atlas-ink)] hover:text-[var(--atlas-ink)]"
              >
                <UiIcon name="x" size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-sm leading-relaxed text-[var(--atlas-ink)]">
                {project.description}
              </p>

              {project.architectureHighlights && project.architectureHighlights.length > 0 && (
                <div
                  data-project-architecture
                  className="rounded-xl border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/75 px-3.5 py-2.5"
                >
                  <p className="font-atlas-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] text-[var(--atlas-gold-deep)]">
                    ARCHITECTURE &amp; VERIFIED HIGHLIGHTS
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--atlas-ink-2)]">
                    {project.architectureHighlights.map((hl) => (
                      <li key={hl} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--atlas-cobalt)]"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-atlas-mono rounded border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2.5 py-1 text-[10.5px] text-[var(--atlas-ink-2)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {linked.length > 0 && (
                <div className="border-t border-[var(--atlas-line)] pt-3">
                  <p className="font-atlas-mono mb-2 text-[10px] uppercase tracking-[0.14em] text-[var(--atlas-ink-3)]">
                    CONNECTED ATLAS NODES
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {linked.map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => onSelectLinkedProject(node)}
                        className="font-atlas-mono inline-flex items-center gap-1.5 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-2.5 py-1 text-[10px] text-[var(--atlas-ink-2)] transition-colors hover:border-[var(--atlas-gold)] hover:text-[var(--atlas-ink)]"
                      >
                        <span>{node.index}</span>
                        <span>{node.englishName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--atlas-line)] pt-4">
                <span className="font-atlas-mono text-[10.5px] text-[var(--atlas-ink-3)]">
                  {project.metricLine}
                </span>

                <div className="flex items-center gap-2">
                  {project.repo && (
                    <a
                      href={project.repo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-atlas-mono inline-flex items-center gap-1.5 rounded border border-[var(--atlas-line-strong)] px-3 py-1.5 text-[11px] uppercase tracking-wider text-[var(--atlas-ink)] hover:border-[var(--atlas-ink)]"
                    >
                      <UiIcon name="code" size={12} />
                      <span>GITHUB</span>
                    </a>
                  )}
                  {project.url ? (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-atlas-mono inline-flex items-center gap-1.5 rounded bg-[var(--atlas-ink)] px-3.5 py-1.5 text-[11px] uppercase tracking-wider text-[var(--atlas-bg)] hover:opacity-90"
                    >
                      <span>{project.ctaLabel}</span>
                      <UiIcon name="external-link" size={12} />
                    </a>
                  ) : (
                    <span className="font-atlas-mono rounded border border-dashed border-[var(--atlas-line-strong)] px-3 py-1.5 text-[10px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
                      {project.repo ? "SELF-HOSTED / OSS" : "PRIVATE NODE"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ProjectDetailModal;
