// 已查 awesome-ui v3.19.0 registry 无对应组件 — 自研顶部阅读进度条与右缘章节锚点导航轨
import React, { useEffect, useState } from "react";

export interface ChapterItem {
  id: string;
  code: string;
  label: string;
}

const CHAPTERS: ChapterItem[] = [
  { id: "top", code: "01", label: "序幕" },
  { id: "flagship", code: "02", label: "旗舰展厅" },
  { id: "projects", code: "03", label: "生态星河" },
  { id: "sites", code: "04", label: "站群跃迁" },
  { id: "journey", code: "05", label: "历程脉搏" },
];

export const ScrollChapterRail: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState("top");

  useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));

      if (scrollTop < 12) {
        setActiveId("top");
        return;
      }

      let current = "top";
      const anchor = scrollTop + window.innerHeight * 0.35;
      for (const ch of CHAPTERS) {
        const el = document.getElementById(ch.id);
        if (el) {
          const top = el.getBoundingClientRect().top + scrollTop;
          if (anchor >= top) {
            current = ch.id;
          }
        }
      }
      setActiveId(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <>
      {/* Top 2px gradient scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
      >
        <div
          className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500 transition-[width] duration-100"
          style={{ width: `${progress.toFixed(1)}%` }}
        />
      </div>

      {/* Right-edge floating chapter rail (ultra-wide desktop) */}
      <nav
        aria-label="章节进度导航"
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 2xl:flex"
      >
        {CHAPTERS.map((ch) => {
          const active = activeId === ch.id;
          return (
            <a
              key={ch.id}
              href={`#${ch.id}`}
              className="group flex items-center gap-2.5 text-right hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span
                className={`font-mono-code text-[10px] tracking-wider transition-all ${
                  active
                    ? "translate-x-0 font-semibold text-[var(--accent-ink)] opacity-100"
                    : "translate-x-1 text-[var(--ink-3)] opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                }`}
              >
                {ch.code} {ch.label}
              </span>
              <span
                className={`block rounded-full transition-all ${
                  active
                    ? "h-2.5 w-2.5 bg-[var(--accent)] shadow-[0_0_12px_var(--accent)]"
                    : "h-1.5 w-1.5 bg-[var(--line-2)] group-hover:bg-[var(--ink-2)]"
                }`}
              />
            </a>
          );
        })}
      </nav>
    </>
  );
};

export default ScrollChapterRail;
