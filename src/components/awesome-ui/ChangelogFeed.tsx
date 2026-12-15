// Source: awesome-ui v3.19.0 llms.txt #76
import React from "react";
import { UiIcon } from "./UiIcon";

export interface ChangelogEntry {
  id: string | number;
  /** Pill text, e.g. "new". */
  badge?: string;
  /** Pill tone. */
  badgeTone?: "rose" | "emerald" | "indigo" | "amber";
  title: string;
  /** Body copy under the title. */
  detail?: string;
  /** Optional metadata text such as publish date. */
  meta?: string;
  href?: string;
}

export interface ChangelogFeedProps {
  title?: string;
  entries: ChangelogEntry[];
  onSelect?: (entry: ChangelogEntry) => void;
  /** Link label pinned at the bottom, e.g. "See all updates". */
  footerLink?: string;
  onFooterClick?: () => void;
  footerHref?: string;
  emptyText?: string;
  className?: string;
}

const TONE: Record<string, string> = {
  rose: "bg-[var(--bad-wash)] text-[var(--bad)]",
  emerald: "bg-[var(--ok-wash)] text-[var(--ok)]",
  indigo: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  amber: "bg-[var(--accent-wash)] text-[var(--accent-ink)]",
};

export const ChangelogFeed: React.FC<ChangelogFeedProps> = ({
  title = "Latest updates",
  entries = [],
  onSelect,
  footerLink,
  onFooterClick,
  footerHref,
  emptyText = "暂无更新记录",
  className = "",
}) => (
  <aside
    data-changelog-feed
    className={`flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] mh-glass shadow-[var(--shadow)] ${className}`}
  >
    <header className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink)]">{title}</h3>
      <UiIcon name="book-open" size={14} className="text-[var(--accent)]" />
    </header>

    {entries.length === 0 ? (
      <p className="px-5 py-8 text-center text-xs text-[var(--ink-3)]">{emptyText}</p>
    ) : (
      <ol className="flex-1 divide-y divide-[var(--line)]/60 px-5 py-1">
        {entries.map((entry) => {
          const inner = (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold leading-snug text-[var(--ink)] transition-colors group-hover:text-[var(--accent)] sm:text-[13px]">
                  {entry.badge && (
                    <span
                      className={`mr-1.5 inline-block rounded-full px-1.5 py-px align-middle font-medium text-[10px] ${
                        TONE[entry.badgeTone || "amber"]
                      }`}
                    >
                      {entry.badge}
                    </span>
                  )}
                  {entry.title}
                </h4>
                {entry.meta && (
                  <span className="font-mono-code shrink-0 text-[10px] text-[var(--ink-3)]">
                    {entry.meta}
                  </span>
                )}
              </div>
              {entry.detail && (
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-2)]">
                  {entry.detail}
                </p>
              )}
            </>
          );

          return (
            <li key={entry.id} className="py-3">
              {entry.href ? (
                <a
                  href={entry.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onSelect?.(entry)}
                  className="group block rounded-lg text-left transition-colors hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {inner}
                </a>
              ) : onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className="group block w-full cursor-pointer rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {inner}
                </button>
              ) : (
                <div className="text-left">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    )}

    {footerLink && (
      <footer className="border-t border-[var(--line)] text-center">
        {footerHref ? (
          <a
            href={footerHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onFooterClick}
            className="inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-wash)]/60 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
          >
            <span>{footerLink}</span>
            <UiIcon name="external-link" size={12} />
          </a>
        ) : (
          <button
            type="button"
            onClick={onFooterClick}
            className="w-full px-4 py-2.5 text-xs font-medium text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-wash)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
          >
            {footerLink}
          </button>
        )}
      </footer>
    )}
  </aside>
);

export default ChangelogFeed;
