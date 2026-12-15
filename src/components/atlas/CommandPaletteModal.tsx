import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PROJECTS, type ProjectItem } from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onPickProject: (project: ProjectItem) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onPickProject,
}) => {
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PROJECTS;
    return PROJECTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.englishName.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((prev) => (matches.length ? (prev + 1) % matches.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((prev) =>
          matches.length ? (prev - 1 + matches.length) % matches.length : 0
        );
      } else if (e.key === "Enter" && matches[activeIdx]) {
        e.preventDefault();
        onPickProject(matches[activeIdx]);
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, matches, activeIdx, onPickProject, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Search"
          data-command-palette
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--atlas-ink)]/25 backdrop-blur-[2px]"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-[var(--atlas-line-strong)] bg-[var(--atlas-bg-elevated)] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--atlas-line)] px-4 py-3.5">
              <UiIcon name="search" size={16} className="text-[var(--atlas-ink-3)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入项目名、地区（如 Frankfurt / Tokyo）或技术标签..."
                aria-label="Command Palette Search Input"
                className="w-full bg-transparent text-sm text-[var(--atlas-ink)] placeholder:text-[var(--atlas-ink-4)] focus:outline-none"
              />
              <kbd className="font-atlas-mono rounded border border-[var(--atlas-line)] px-1.5 py-0.5 text-[10px] text-[var(--atlas-ink-3)]">
                ESC
              </kbd>
            </div>

            <ul className="max-h-[340px] divide-y divide-[var(--atlas-line)] overflow-y-auto py-1">
              {matches.length === 0 ? (
                <li className="px-4 py-8 text-center text-xs text-[var(--atlas-ink-3)]">
                  未匹配到项目节点，请尝试搜索 AI、Infra、Frankfurt 或 Shanghai
                </li>
              ) : (
                matches.map((item, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        data-palette-item={item.id}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          onPickProject(item);
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-[var(--atlas-gold-wash)]"
                            : "hover:bg-[var(--atlas-bg)]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                item.pinColor === "vermilion"
                                  ? "var(--atlas-vermilion)"
                                  : item.pinColor === "cobalt"
                                    ? "var(--atlas-cobalt)"
                                    : "var(--atlas-gold)",
                            }}
                          />
                          <span className="font-atlas-mono text-[11px] text-[var(--atlas-ink-3)]">
                            {item.index}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[var(--atlas-ink)]">
                              {item.name}{" "}
                              <span className="font-normal text-[var(--atlas-ink-3)]">
                                · {item.englishName}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-[var(--atlas-ink-2)]">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="font-atlas-mono flex shrink-0 items-center gap-2 text-[10px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
                          <span>{item.region}</span>
                          <UiIcon name="arrow-right" size={12} />
                        </div>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
