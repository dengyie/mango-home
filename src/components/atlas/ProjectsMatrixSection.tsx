import React, { useMemo, useState } from "react";
import {
  formatLatLng,
  PROJECT_CATEGORIES,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface ProjectsMatrixSectionProps {
  onLocateAndInspect: (project: ProjectItem) => void;
}

export const ProjectsMatrixSection: React.FC<ProjectsMatrixSectionProps> = ({
  onLocateAndInspect,
}) => {
  const [category, setCategory] = useState<"All" | ProjectCategory>("All");

  const visible = useMemo(() => {
    if (category === "All") return PROJECTS;
    return PROJECTS.filter((p) => p.category === category);
  }, [category]);

  return (
    <section
      id="projects"
      aria-label="Full Projects Matrix"
      className="relative z-10 mx-auto w-full max-w-[1440px] border-t border-[var(--atlas-line)] px-4 py-14 sm:px-8 lg:px-10"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-atlas-mono text-[10.5px] uppercase tracking-[0.16em] text-[var(--atlas-ink-3)]">
            OBSIDIAN INVENTORY · {PROJECTS.length} DESENSITIZED SYSTEMS
          </p>
          <h2 className="font-editorial-serif mt-1.5 text-3xl font-normal tracking-tight text-[var(--atlas-ink)]">
            Archive &amp; Deployment Matrix
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Matrix Category Filter">
          {PROJECT_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`font-atlas-mono rounded-full px-3 py-1 text-[10.5px] uppercase tracking-wider transition-colors ${
                  active
                    ? "bg-[var(--atlas-ink)] text-[var(--atlas-bg)]"
                    : "border border-[var(--atlas-line)] bg-[var(--atlas-surface)] text-[var(--atlas-ink-2)] hover:border-[var(--atlas-line-strong)]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((item) => (
          <article
            key={item.id}
            data-matrix-card={item.id}
            className="atlas-card flex flex-col justify-between rounded-2xl p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="font-atlas-mono flex items-center gap-2 text-[10.5px] text-[var(--atlas-ink-3)]">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        item.pinColor === "cobalt"
                          ? "var(--atlas-cobalt)"
                          : "var(--atlas-vermilion)",
                    }}
                  />
                  <span>{item.index}</span>
                  <span>·</span>
                  <span>{item.category}</span>
                </div>
                <span className="font-atlas-mono text-[9.5px] text-[var(--atlas-ink-3)]">
                  {item.statusLabel}
                </span>
              </div>

              <h3 className="font-display-sans mt-2 text-base font-semibold text-[var(--atlas-ink)]">
                {item.name}
              </h3>
              <p className="font-atlas-mono mt-0.5 text-[10px] text-[var(--atlas-ink-3)]">
                {item.region} · {formatLatLng(item.coordinates)}
              </p>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--atlas-ink-2)]">
                {item.subtitle}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--atlas-line)] pt-2.5">
              <div className="flex flex-wrap gap-1">
                {item.tags.slice(0, 2).map((t) => (
                  <span
                    key={t}
                    className="font-atlas-mono rounded bg-[var(--atlas-bg)] px-1.5 py-0.5 text-[9.5px] text-[var(--atlas-ink-2)]"
                  >
                    {t}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLocateAndInspect(item)}
                  className="font-atlas-mono text-[10px] font-medium uppercase tracking-wider text-[var(--atlas-ink)] hover:underline"
                >
                  LOCATE
                </button>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${item.name}`}
                    className="text-[var(--atlas-ink-2)] hover:text-[var(--atlas-ink)]"
                  >
                    <UiIcon name="external-link" size={12} />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
