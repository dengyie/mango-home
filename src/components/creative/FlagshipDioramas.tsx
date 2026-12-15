// 已查 awesome-ui v3.19.0 registry 无对应组件 — 自研旗舰代表作交互视觉展台（AgentFleet / AwesomeUI / OneVideo / DecideX / 生态切换展台）
import React, { useState } from "react";
import { UiIcon } from "../awesome-ui/UiIcon";
import { Tag } from "../awesome-ui/Tag";
import { LiquidGlass } from "../awesome-ui/LiquidGlass";
import { StatusIndicator } from "../awesome-ui/StatusIndicator";
import type { ProjectItem } from "../../data/projects";

/* ── 1. AgentFleet Live Topology Diorama ── */
const FLEET_NODES = [
  {
    id: "mac",
    name: "mac-studio",
    engine: "claude_code",
    transport: "Push-Only TLS",
    log: [
      "$ agf stream --session ses_09a4",
      "[hub] lease_fenced=ok · cwd=/Users/mango/project",
      "[sse] chunk_tx 18ms · secret_redacted=true",
    ],
  },
  {
    id: "win",
    name: "win-workstation",
    engine: "zcode 0.18.4",
    transport: "NDJSON Stream",
    log: [
      "$ agf run --engine zcode --worktree",
      "[hub] capability_verified · tools=14",
      "[sse] diff_snapshot committed cleanly",
    ],
  },
  {
    id: "cloud",
    name: "tencent-lh",
    engine: "codex / hermes",
    transport: "Zero-Inbound",
    log: [
      "$ agf hub status --cluster core12",
      "[hub] 5/5 engines healthy · active_runs=3",
      "[sse] transcript archived to storage",
    ],
  },
] as const;

export const AgentFleetDiorama: React.FC = () => {
  const [activeNodeId, setActiveNodeId] = useState<string>("mac");
  const current = FLEET_NODES.find((n) => n.id === activeNodeId) ?? FLEET_NODES[0];

  return (
    <div className="mh-grid-pattern relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--sunken)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div className="flex items-center gap-2">
          <StatusIndicator status="online" label="Live Topology Visual" />
          <span className="font-mono-code text-[11px] text-[var(--ink-3)]">Push-Only Control Plane</span>
        </div>
        <span className="font-mono-code rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[10px] text-[var(--accent-ink)]">
          5 Engines · Zero Inbound
        </span>
      </div>

      {/* Node switcher */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {FLEET_NODES.map((node) => {
          const active = node.id === current.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setActiveNodeId(node.id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-wash)] shadow-xs"
                  : "border-[var(--line)] bg-[var(--surface)]/75 hover:border-[var(--line-2)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-code truncate text-[11px] font-semibold text-[var(--ink)]">
                  {node.name}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    active ? "bg-[var(--ok)]" : "bg-[var(--ink-3)]/50"
                  }`}
                />
              </div>
              <p className="mt-1 truncate text-[10px] text-[var(--ink-3)]">{node.engine}</p>
            </button>
          );
        })}
      </div>

      {/* Simulated SSE Stream Terminal */}
      <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--paper-solid)]/85 p-3.5 font-mono-code text-[11px]">
        <div className="mb-2 flex items-center justify-between text-[10px] text-[var(--ink-3)]">
          <span>STREAM · {current.name}</span>
          <span className="text-[var(--ok)]">{current.transport}</span>
        </div>
        <div className="space-y-1.5">
          {current.log.map((line) => (
            <p key={line} className="truncate text-[var(--ink-2)]">
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ── 2. AwesomeUI Interactive Liquid Glass Diorama ── */
const MATERIAL_PRESETS = [
  { id: "amber", label: "Volcanic Amber", tone: "amber" as const, glow: "from-orange-500/25 via-amber-500/10 to-transparent" },
  { id: "emerald", label: "Emerald Leaf", tone: "emerald" as const, glow: "from-emerald-500/25 via-teal-500/10 to-transparent" },
  { id: "sky", label: "Glacier Sky", tone: "sky" as const, glow: "from-sky-500/25 via-indigo-500/10 to-transparent" },
];

export const AwesomeUiDiorama: React.FC = () => {
  const [presetId, setPresetId] = useState<string>("amber");
  const preset = MATERIAL_PRESETS.find((p) => p.id === presetId) ?? MATERIAL_PRESETS[0];

  return (
    <div className="mh-grid-pattern relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--sunken)] p-5 sm:p-6">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${preset.glow} transition-all duration-300`}
      />
      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="切换材质光谱预览">
            {MATERIAL_PRESETS.map((p) => (
              <Tag
                key={p.id}
                tone={p.id === preset.id ? p.tone : "neutral"}
                size="sm"
                label={p.label}
                onClick={() => setPresetId(p.id)}
              />
            ))}
          </div>
          <span className="font-mono-code text-[11px] text-[var(--ink-3)]">
            React · Vue 3 · Vanilla
          </span>
        </div>

        <LiquidGlass
          variant="card"
          intensity="thick"
          interactive
          enableTilt
          maxTilt={6}
          glareOpacity={0.35}
          className="!rounded-2xl !border-[var(--line-2)] !bg-[var(--surface)]/75 !p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--accent-ink)]">
                Single-File Zero-Blackbox Kit
              </p>
              <p className="font-serif-display text-2xl font-bold text-[var(--ink)]">
                284 Components · 852 Files
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                悬停倾斜体验 Apple Liquid Glass 镜面折射高光与 15 主分类体系
              </p>
            </div>
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-wash)] text-[var(--accent)] sm:flex">
              <UiIcon name="layers" size={24} />
            </div>
          </div>
        </LiquidGlass>
      </div>
    </div>
  );
};

/* ── 3. OneVideo 11-Stage FSM Diorama ── */
const FSM_STAGES = [
  { step: "01", name: "Research", desc: "多源事实采样与 Fact ID 强制绑定" },
  { step: "04", name: "Script", desc: "3.5–6.2 音节/秒韵律门控审查" },
  { step: "07", name: "TTS Sync", desc: "字级时间戳对齐与音乐重拍吸附" },
  { step: "09", name: "Remotion", desc: "2.5D 深度定焦与声明式多轨合成" },
  { step: "11", name: "-16 LUFS", desc: "广播级响度规整与视觉 Look 质检" },
];

export const OneVideoDiorama: React.FC = () => {
  const [stageIdx, setStageIdx] = useState(3);
  const current = FSM_STAGES[stageIdx] ?? FSM_STAGES[0];

  return (
    <div className="mh-grid-pattern rounded-2xl border border-[var(--line)] bg-[var(--sunken)] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-code text-[11px] font-semibold text-[var(--accent-ink)]">
          FSM STAGE {current.step} · {current.name}
        </span>
        {/* Animated audio equalizer bars */}
        <div aria-hidden="true" className="flex h-4 items-end gap-0.5">
          {[0, 0.2, 0.4, 0.1, 0.35, 0.15].map((delay, i) => (
            <span
              key={i}
              className="mh-wave-bar w-1 rounded-full bg-[var(--accent)]"
              style={{ height: `${10 + (i % 3) * 3}px`, animationDelay: `${delay}s` }}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {FSM_STAGES.map((st, idx) => {
          const active = idx === stageIdx;
          return (
            <button
              key={st.step}
              type="button"
              onClick={() => setStageIdx(idx)}
              className={`rounded-lg border px-2 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-wash)] text-[var(--ink)]"
                  : "border-[var(--line)] bg-[var(--surface)]/70 text-[var(--ink-3)] hover:text-[var(--ink)]"
              }`}
            >
              <span className="font-mono-code block text-[10px] font-bold">{st.step}</span>
              <span className="mt-0.5 block truncate text-[10px]">{st.name}</span>
            </button>
          );
        })}
      </div>

      <p className="rounded-xl border border-[var(--line)] bg-[var(--paper-solid)]/80 px-3 py-2 text-xs text-[var(--ink-2)]">
        {current.desc}
      </p>
    </div>
  );
};

/* ── 4. DecideX Interactive Card Fan Diorama ── */
const DECISION_CARDS = [
  { rank: "A", label: "Intent", score: "0.94" },
  { rank: "K", label: "Guard", score: "SAFE" },
  { rank: "Q", label: "Synergy", score: "x4.2" },
  { rank: "J", label: "Action", score: "42ms" },
];

export const DecideXDiorama: React.FC = () => {
  const [fanned, setFanned] = useState(false);

  return (
    <div
      onMouseEnter={() => setFanned(true)}
      onMouseLeave={() => setFanned(false)}
      onClick={() => setFanned((prev) => !prev)}
      className="mh-grid-pattern relative flex min-h-[168px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--sunken)] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <Tag tone="emerald" size="sm" icon="zap" label="<100ms 确定性推理" />
        <span className="font-mono-code text-[10px] text-[var(--ink-3)]">
          悬停 / 点击扇形展开
        </span>
      </div>

      <div className="relative mx-auto mt-3 flex h-24 w-full max-w-[360px] items-center justify-center">
        {DECISION_CARDS.map((card, i) => {
          const center = (DECISION_CARDS.length - 1) / 2;
          const offset = i - center;
          const rot = offset * (fanned ? 11 : 4.5);
          const tx = offset * (fanned ? 72 : 58);
          const ty = Math.abs(offset) * (fanned ? 5 : 2);
          return (
            <div
              key={card.rank}
              style={{
                zIndex: i + 1,
                transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`,
                transition: "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="mh-glass absolute flex h-24 w-[66px] flex-col justify-between rounded-xl border border-[var(--line-2)] bg-[var(--paper-solid)]/95 p-2 shadow-[var(--shadow-lift)]"
            >
              <span className="font-mono-code text-xs font-bold text-[var(--accent)]">
                {card.rank}
              </span>
              <div className="text-center">
                <p className="text-[9px] text-[var(--ink-3)]">{card.label}</p>
                <p className="font-mono-code text-[11px] font-bold text-[var(--ink)]">
                  {card.score}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ── 5. Ecosystem Spotlight Interactive Stage ── */
export const EcosystemSpotlightStage: React.FC<{
  projects: ProjectItem[];
  onInspect: (project: ProjectItem) => void;
}> = ({ projects, onInspect }) => {
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id ?? "");
  const active = projects.find((p) => p.id === selectedId) ?? projects[0];
  if (!active) return null;

  return (
    <LiquidGlass
      variant="card"
      intensity="thick"
      interactive
      className="!rounded-3xl !border-[var(--line-2)] !bg-[var(--surface)]/65 !p-5 sm:!p-8"
    >
      <div className="select-text grid grid-cols-1 gap-6 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.4fr)] lg:gap-8">
        {/* Left Selector Rail */}
        <div className="space-y-2">
          <p className="font-mono-code px-1 text-[11px] uppercase tracking-widest text-[var(--ink-3)]">
            Ecosystem Spotlight · 8 Signature Creations
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
            {projects.map((item) => {
              const isSelected = item.id === active.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-spotlight-tab={item.id}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    isSelected
                      ? "border-[var(--accent)] bg-[var(--accent-wash)] shadow-xs"
                      : "border-[var(--line)] bg-[var(--paper)]/65 hover:border-[var(--line-2)]"
                  }`}
                >
                  {item.logoUrl ? (
                    <img
                      src={item.logoUrl}
                      alt=""
                      width={26}
                      height={26}
                      className="h-6.5 w-6.5 shrink-0 rounded-lg border border-[var(--line)] bg-[var(--paper-solid)] object-contain p-0.5"
                    />
                  ) : (
                    <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--accent)]">
                      <UiIcon name={item.icon} size={14} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--ink)]">{item.brand}</p>
                    <p className="font-mono-code truncate text-[10px] text-[var(--ink-3)]">{item.slug}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Grand Spotlight Stage */}
        <div className="mh-grid-pattern relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--sunken)] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              {active.logoUrl ? (
                <img
                  src={active.logoUrl}
                  alt={active.brand}
                  width={68}
                  height={68}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-[var(--line-2)] bg-[var(--paper-solid)] object-contain p-2 shadow-[var(--shadow-lift)]"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--line-2)] bg-[var(--accent-wash)] text-[var(--accent)] shadow-[var(--shadow-lift)]">
                  <UiIcon name={active.icon} size={30} />
                </span>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)] sm:text-3xl">
                    {active.brand}
                  </h3>
                  {active.statusLabel && (
                    <Tag tone="amber" size="sm" label={active.statusLabel} />
                  )}
                </div>
                <p className="font-mono-code mt-0.5 text-xs text-[var(--ink-3)]">{active.slug}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {active.stack.map((tech) => (
                <span
                  key={tech}
                  className="font-mono-code rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--ink-2)]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--ink)] sm:text-base">
              {active.summary}
            </p>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {active.highlights.map((h) => (
                <li
                  key={h}
                  className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]/70 p-3 text-xs leading-relaxed text-[var(--ink-2)]"
                >
                  <UiIcon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--line)] pt-4">
            {active.liveUrl && (
              <a
                href={active.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:no-underline"
              >
                <UiIcon name="external-link" size={13} />
                <span>访问在线站点</span>
              </a>
            )}
            {active.repoUrl && (
              <a
                href={active.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-2)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:no-underline"
              >
                <UiIcon name="code" size={13} />
                <span>GitHub 仓库</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onInspect(active)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)]/75 px-3.5 py-2 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              <span>完整架构抽屉</span>
              <UiIcon name="arrow-right" size={13} />
            </button>
          </div>
        </div>
      </div>
    </LiquidGlass>
  );
};
