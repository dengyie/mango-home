import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  formatLatLng,
  getPinCssVar,
  PROJECT_CATEGORIES,
  PROJECT_REGION_GROUPS,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
  type RegionGroup,
} from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface AllProjectsDrawerProps {
  open: boolean;
  initialCategory?: "All" | ProjectCategory;
  onClose: () => void;
  onLocateProject: (project: ProjectItem) => void;
  onSelectProject: (project: ProjectItem) => void;
}

export const AllProjectsDrawer: React.FC<AllProjectsDrawerProps> = ({
  open,
  initialCategory = "All",
  onClose,
  onLocateProject,
  onSelectProject,
}) => {
  const reducedMotion = useReducedMotion();
  const [category, setCategory] = useState<"All" | ProjectCategory>(initialCategory);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevInitialCategory, setPrevInitialCategory] = useState(initialCategory);
  const [regionGroup, setRegionGroup] = useState<"All Regions" | RegionGroup>(
    "All Regions"
  );
  const [query, setQuery] = useState("");

  if ((open && !prevOpen) || (open && initialCategory !== prevInitialCategory)) {
    setCategory(initialCategory);
    setPrevInitialCategory(initialCategory);
  }
  if (open !== prevOpen) {
    setPrevOpen(open);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-command-palette], [data-project-detail-modal], [data-about-modal]")) return;
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROJECTS.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (regionGroup !== "All Regions" && p.regionGroup !== regionGroup) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.englishName.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, regionGroup, query]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All Projects Archive"
          data-all-projects-drawer
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--atlas-ink)]/22 backdrop-blur-[2px]"
          />

          {/* Slide-over Panel */}
          <motion.aside
            initial={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[var(--atlas-line-strong)] bg-[var(--atlas-bg-elevated)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--atlas-line)] px-6 py-5">
              <div>
                <p className="font-atlas-mono text-[10px] uppercase tracking-[0.18em] text-[var(--atlas-gold-deep)]">
                  COMPLETE ARCHIVE · {PROJECTS.length} SYSTEMS
                </p>
                <h2 className="font-editorial-serif mt-1 text-2xl font-medium tracking-tight text-[var(--atlas-ink)]">
                  Project Index &amp; Atlas Directory
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close archive drawer"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--atlas-line)] text-[var(--atlas-ink-2)] transition-colors hover:border-[var(--atlas-ink)] hover:text-[var(--atlas-ink)]"
              >
                <UiIcon name="x" size={16} />
              </button>
            </div>

            {/* Filters */}
            <div className="space-y-3 border-b border-[var(--atlas-line)] bg-[var(--atlas-bg)]/60 px-6 py-4">
              <div className="relative">
                <UiIcon
                  name="search"
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--atlas-ink-3)]"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索项目名称、部署地区或技术栈..."
                  aria-label="Filter projects in archive"
                  className="w-full rounded border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] py-2 pr-3 pl-9 text-xs text-[var(--atlas-ink)] placeholder:text-[var(--atlas-ink-4)] focus:border-[var(--atlas-gold)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category Filter">
                  {PROJECT_CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        data-drawer-category={cat}
                        onClick={() => setCategory(cat)}
                        className={`font-atlas-mono rounded px-2.5 py-1 text-[10px] uppercase tracking-wider transition-colors ${
                          active
                            ? "bg-[var(--atlas-ink)] text-[var(--atlas-bg)]"
                            : "border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] text-[var(--atlas-ink-2)] hover:border-[var(--atlas-line-strong)]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <select
                  aria-label="Region Filter"
                  data-drawer-region
                  value={regionGroup}
                  onChange={(e) =>
                    setRegionGroup(e.target.value as "All Regions" | RegionGroup)
                  }
                  className="font-atlas-mono rounded border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)] px-2.5 py-1 text-[10px] uppercase tracking-wider text-[var(--atlas-ink-2)] focus:border-[var(--atlas-gold)] focus:outline-none"
                >
                  {PROJECT_REGION_GROUPS.map((rg) => (
                    <option key={rg} value={rg}>
                      {rg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Project Rows */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-6 py-4">
              {filtered.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--atlas-line-strong)] p-8 text-center">
                  <p className="text-sm font-medium text-[var(--atlas-ink)]">
                    没有找到匹配的项目
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("All");
                      setRegionGroup("All Regions");
                      setQuery("");
                    }}
                    className="font-atlas-mono mt-3 rounded border border-[var(--atlas-line-strong)] px-3 py-1.5 text-[11px] uppercase tracking-wider text-[var(--atlas-ink)] hover:border-[var(--atlas-ink)]"
                  >
                    RESET FILTERS
                  </button>
                </div>
              ) : (
                filtered.map((item) => (
                  <div
                    key={item.id}
                    data-drawer-project={item.id}
                    className="atlas-card flex flex-col justify-between gap-3 rounded-lg p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: getPinCssVar(item.pinColor, item.health),
                          }}
                        />
                        <span className="font-atlas-mono text-[11px] text-[var(--atlas-ink-3)]">
                          {item.index}
                        </span>
                        <h3 className="font-display-sans text-sm font-semibold text-[var(--atlas-ink)]">
                          {item.name}
                        </h3>
                        {item.featured && (
                          <span className="font-atlas-mono rounded bg-[var(--atlas-gold-wash)] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-[var(--atlas-gold-deep)]">
                            FEATURED
                          </span>
                        )}
                      </div>

                      <p className="font-atlas-mono text-[10px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
                        {item.region} · {item.category} · {formatLatLng(item.coordinates)}
                      </p>

                      <p className="text-xs leading-relaxed text-[var(--atlas-ink-2)]">
                        {item.subtitle}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="font-atlas-mono rounded border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2 py-0.5 text-[10px] text-[var(--atlas-ink-2)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
                      <button
                        type="button"
                        onClick={() => {
                          onLocateProject(item);
                          onClose();
                        }}
                        className="font-atlas-mono inline-flex items-center gap-1 rounded border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-2.5 py-1 text-[10px] uppercase tracking-wider text-[var(--atlas-ink)] transition-colors hover:border-[var(--atlas-gold)] hover:text-[var(--atlas-gold-deep)]"
                      >
                        <UiIcon name="globe" size={11} />
                        <span>LOCATE</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(item);
                          }}
                          className="font-atlas-mono rounded px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--atlas-ink-2)] underline underline-offset-4 hover:text-[var(--atlas-ink)]"
                        >
                          DETAIL
                        </button>
                        {item.repo && (
                          <a
                            href={item.repo}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${item.englishName} GitHub repository`}
                            className="font-atlas-mono inline-flex items-center gap-1 rounded border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--atlas-ink)] hover:border-[var(--atlas-ink)]"
                          >
                            <UiIcon name="code" size={10} />
                            <span>{item.stars && item.stars >= 10 ? `${item.stars} STARS` : "REPO"}</span>
                          </a>
                        )}
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-atlas-mono inline-flex items-center gap-1 rounded bg-[var(--atlas-ink)] px-2.5 py-1 text-[10px] uppercase tracking-wider text-[var(--atlas-bg)] hover:opacity-90"
                          >
                            <span>LIVE</span>
                            <UiIcon name="external-link" size={10} />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export default AllProjectsDrawer;
