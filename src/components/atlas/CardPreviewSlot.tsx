import React from "react";

// TODO: 替换为真实项目截图或定制交互微缩组件
export const CardPreviewSlot: React.FC<{ projectId: string }> = ({ projectId }) => {
  if (projectId === "mango-api") {
    return (
      <div className="flex h-[74px] w-[108px] shrink-0 items-center justify-center rounded-md border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/85 p-2">
        <svg viewBox="0 0 96 58" className="h-full w-full" aria-hidden="true">
          <rect x="4" y="24" width="22" height="10" rx="4" fill="var(--atlas-cobalt)" />
          <path
            d="M26 29 C40 29, 38 10, 52 10 M26 29 C40 29, 40 23, 52 23 M26 29 C40 29, 40 36, 52 36 M26 29 C40 29, 38 49, 52 49"
            fill="none"
            stroke="var(--atlas-ink-4)"
            strokeWidth="1"
          />
          <rect x="52" y="5" width="38" height="10" rx="5" fill="var(--atlas-surface-solid)" stroke="var(--atlas-line-strong)" strokeWidth="0.8" />
          <rect x="52" y="18" width="38" height="10" rx="5" fill="var(--atlas-surface-solid)" stroke="var(--atlas-line-strong)" strokeWidth="0.8" />
          <rect x="52" y="31" width="38" height="10" rx="5" fill="var(--atlas-surface-solid)" stroke="var(--atlas-line-strong)" strokeWidth="0.8" />
          <rect x="52" y="44" width="38" height="10" rx="5" fill="var(--atlas-surface-solid)" stroke="var(--atlas-line-strong)" strokeWidth="0.8" />
          <text x="71" y="12" textAnchor="middle" fontSize="5.2" fill="var(--atlas-ink-2)" fontFamily="monospace">DeepSeek</text>
          <text x="71" y="25" textAnchor="middle" fontSize="5.2" fill="var(--atlas-ink-2)" fontFamily="monospace">Claude</text>
          <text x="71" y="38" textAnchor="middle" fontSize="5.2" fill="var(--atlas-ink-2)" fontFamily="monospace">OpenAI</text>
          <text x="71" y="51" textAnchor="middle" fontSize="5.2" fill="var(--atlas-ink-2)" fontFamily="monospace">GLM</text>
        </svg>
      </div>
    );
  }

  if (projectId === "one-mail") {
    return (
      <div className="flex h-[74px] w-[108px] shrink-0 flex-col justify-between rounded-md border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/85 p-2">
        <div className="flex items-center justify-between border-b border-[var(--atlas-line)] pb-1">
          <div className="flex gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-ink-4)]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-ink-4)]" />
          </div>
          <span className="font-atlas-mono text-[8px] text-[var(--atlas-ink-3)]">Inbox</span>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1.5 rounded bg-[var(--atlas-surface-solid)] px-1.5 py-0.5">
            <span className="h-1 w-10 rounded bg-[var(--atlas-ink-2)]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-cobalt)]" />
          </div>
          <div className="flex items-center justify-between gap-1.5 rounded bg-[var(--atlas-surface-solid)] px-1.5 py-0.5">
            <span className="h-1 w-8 rounded bg-[var(--atlas-ink-3)]" />
            <span className="h-1 w-3 rounded bg-[var(--atlas-line-strong)]" />
          </div>
          <div className="flex items-center justify-between gap-1.5 rounded bg-[var(--atlas-surface-solid)] px-1.5 py-0.5">
            <span className="h-1 w-9 rounded bg-[var(--atlas-ink-3)]" />
            <span className="h-1 w-2 rounded bg-[var(--atlas-gold)]" />
          </div>
        </div>
      </div>
    );
  }

  if (projectId === "mango-hub") {
    const heights = [38, 62, 46, 82, 54, 70, 42, 88, 60, 50];
    return (
      <div className="flex h-[74px] w-[108px] shrink-0 flex-col justify-between rounded-md border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/85 p-2">
        <div className="flex h-8 items-end justify-between gap-1">
          {heights.map((h, idx) => (
            <span
              key={idx}
              style={{ height: `${h}%` }}
              className={`w-1.5 rounded-xs ${
                idx === 3 || idx === 7
                  ? "bg-[var(--atlas-ink)]"
                  : idx === 5
                    ? "bg-[var(--atlas-gold)]"
                    : "bg-[var(--atlas-ink-4)]"
              }`}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 border-t border-[var(--atlas-line)] pt-1.5">
          {[0, 1, 2, 3].map((row) => (
            <span
              key={row}
              className="h-1.5 rounded-full bg-[var(--atlas-line-strong)]"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[74px] w-[108px] shrink-0 flex-col justify-between rounded-md border border-[var(--atlas-line)] bg-[var(--atlas-bg)]/85 p-2">
      <div className="space-y-1">
        <div className="h-1.5 w-12 rounded bg-[var(--atlas-ink)]" />
        <div className="h-1 w-full rounded bg-[var(--atlas-line-strong)]" />
        <div className="h-1 w-5/6 rounded bg-[var(--atlas-line-strong)]" />
      </div>
      <div className="flex items-center justify-between border-t border-[var(--atlas-line)] pt-1.5">
        <span className="h-3 w-12 rounded-xs border border-[var(--atlas-gold)]/60 bg-[var(--atlas-gold-wash)]" />
        <span className="font-atlas-mono text-[8px] text-[var(--atlas-ink-3)]">RSS</span>
      </div>
    </div>
  );
};
