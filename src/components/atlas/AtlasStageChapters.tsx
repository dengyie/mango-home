// 已查 awesome-ui v3.19.0 registry 无对应组件（五幕宣纸长卷分幕空间锚点与架构导览画框专属组件），图标复用 UiIcon (#0)。
import React, { useMemo } from "react";
import {
  formatLatLng,
  getHubProjects,
  getPinCssVar,
  getProjectById,
  getRegionHub,
  PROJECTS,
  REGION_HUBS,
  type ProjectCategory,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../../data/projects";
import { getProjectArtKind } from "./sumiScenePainter";
import { UiIcon, type UiIconName } from "../awesome-ui/UiIcon";

export interface AtlasStageChaptersProps {
  activeHubId: RegionHubId;
  act2SpotlightId: string;
  act2CardAnchorRef?: React.RefObject<HTMLDivElement | null>;
  onFocusAct2Project: (project: ProjectItem) => void;
  onSelectProject: (project: ProjectItem) => void;
  onHoverProject: (project: ProjectItem | null) => void;
  onSelectHub: (hub: RegionHub) => void;
  onOpenCategory: (category: "All" | ProjectCategory) => void;
  onOpenAbout: () => void;
  onOpenCommandPalette: () => void;
  onReturnToTop: () => void;
}

const FLAGSHIP_SCROLL_IDS = [
  "mango-api",
  "one-mail",
  "mango-hub",
  "little-lighthouse",
  "agent-fleet",
] as const;

const OPEN_LAB_SPOTLIGHT_IDS = [
  "zcode-hub",
  "cnb2api",
  "awesome-skills",
  "tetherly",
  "slidex",
  "awesome-ui",
] as const;

const CRAFT_PILLARS: readonly {
  code: string;
  title: string;
  detail: string;
  icon: UiIconName;
}[] = [
  {
    code: "01 // LLM GATEWAYS & *2API",
    title: "多协议模型网关与指纹池编排",
    detail: "MangoApi 单模型熔断、ZCodeHub (169 STARS) 与 CNB2API (108 STARS) 双协议无损桥接。",
    icon: "cpu",
  },
  {
    code: "02 // ZERO-TRUST FLEET & MESH",
    title: "跨节点 Agent 控制面与端到端网格",
    detail: "AgentFleet v6 (Noise_XX)、Tetherly (Rust/SPAKE2)、OneMail (49 STARS) 与 CfDoH。",
    icon: "globe",
  },
  {
    code: "03 // DETERMINISTIC AUTOMATION",
    title: "确定性跨端自动化与智能体技能",
    detail: "Awesome Skills (81 STARS)、PyPI AutomationKit (932 单测)、SlideX 视觉求解与 ADB+CDP。",
    icon: "shield",
  },
  {
    code: "04 // SPATIAL UI & LOCAL AI",
    title: "零依赖跨框架设计与端侧工作台",
    detail: "AwesomeUI 284+ 单文件组件、OneImage WebGPU/C2PA 溯源与 OneVideo 11 级管线。",
    icon: "layers",
  },
];

export const AtlasStageChapters: React.FC<AtlasStageChaptersProps> = ({
  activeHubId,
  act2SpotlightId,
  act2CardAnchorRef,
  onFocusAct2Project,
  onSelectProject,
  onHoverProject,
  onSelectHub,
  onOpenCategory,
  onOpenAbout,
  onOpenCommandPalette,
  onReturnToTop,
}) => {
  const flagshipProjects = useMemo(
    () =>
      FLAGSHIP_SCROLL_IDS.map((id) => getProjectById(id)).filter(
        (p): p is ProjectItem => Boolean(p)
      ),
    []
  );

  const openLabProjects = useMemo(
    () =>
      OPEN_LAB_SPOTLIGHT_IDS.map((id) => getProjectById(id)).filter(
        (p): p is ProjectItem => Boolean(p)
      ),
    []
  );

  const activeFlagship = useMemo(
    () =>
      flagshipProjects.find((p) => p.id === act2SpotlightId) ??
      flagshipProjects[0] ??
      PROJECTS[0],
    [act2SpotlightId, flagshipProjects]
  );

  const flagshipArtUrl = `/sumi-art/project-${getProjectArtKind(activeFlagship.id)}.webp`;
  const activeFlagshipExternalUrl = activeFlagship.url || activeFlagship.repo;

  const selectedHub = useMemo(() => getRegionHub(activeHubId), [activeHubId]);
  const selectedHubProjects = useMemo(
    () => getHubProjects(selectedHub.id),
    [selectedHub.id]
  );

  return (
    <div
      data-atlas-stage-chapters
      className="pointer-events-none relative z-20 flex flex-col"
    >
      {/* ── ACT 02: Left Xuan-Paper Negative Space Handscroll + Live Golden Meridian Tether ── */}
      <section
        id="atlas-act-02"
        data-scroll-act="act-02"
        aria-label="Act 02 Flagship Systems Scroll"
        className="pointer-events-none relative flex min-h-[84vh] w-full scroll-mt-[72px] items-center px-4 py-12 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:px-[clamp(1.5rem,3.6vw,4.25rem)] lg:pt-[82px] lg:pb-8"
      >
        <div
          ref={act2CardAnchorRef}
          data-act2-card
          className="atlas-card atlas-sumi-card pointer-events-auto relative w-full max-w-[468px] rounded-3xl p-4 sm:p-5"
        >
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="font-atlas-mono flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-vermilion)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-vermilion)]" />
              <span>ACT 02 // FLAGSHIP ARCHIVE</span>
            </div>
            <span className="font-atlas-mono text-[9.5px] tracking-wider text-[var(--atlas-ink-3)]">
              {formatLatLng(activeFlagship.coordinates)}
            </span>
          </div>

          <h2 className="mt-1 font-display-sans text-lg font-bold tracking-tight text-[var(--atlas-ink)] sm:text-xl">
            计白当黑 · 旗舰系统手卷
          </h2>

          {/* Compact 5-System Selector Strip */}
          <div
            role="tablist"
            aria-label="Flagship Systems Selector"
            className="mt-2.5 grid grid-cols-5 gap-1.5"
          >
            {flagshipProjects.map((proj) => {
              const isSelected = proj.id === activeFlagship.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-act2-anchor={proj.id}
                  onMouseEnter={() => onFocusAct2Project(proj)}
                  onFocus={() => onFocusAct2Project(proj)}
                  onClick={() => onFocusAct2Project(proj)}
                  className={`group flex flex-col rounded-xl border px-2 py-1.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] ${
                    isSelected
                      ? "border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] shadow-2xs"
                      : "border-[var(--atlas-line)] bg-[var(--atlas-surface)]/70 hover:border-[var(--atlas-line-strong)] hover:bg-[var(--atlas-surface-solid)]/80"
                  }`}
                >
                  <span
                    className={`font-atlas-mono text-[9.5px] font-semibold ${
                      isSelected
                        ? "text-[var(--atlas-vermilion)]"
                        : "text-[var(--atlas-ink-3)]"
                    }`}
                  >
                    {proj.index}
                  </span>
                  <span className="mt-0.5 truncate text-[10.5px] font-medium text-[var(--atlas-ink)]">
                    {proj.englishName.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Framed Sumi-e Miniature Spotlight Artwork + Architectural Metadata */}
          <div
            data-act2-spotlight={activeFlagship.id}
            className="mt-3 overflow-hidden rounded-2xl border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]"
          >
            <div className="relative h-[96px] w-full overflow-hidden bg-[var(--atlas-bg)] sm:h-[112px]">
              <img
                src={flagshipArtUrl}
                alt={activeFlagship.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center opacity-90 transition-transform duration-500"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--atlas-surface-solid)] via-transparent to-transparent"
              />
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/90 px-2.5 py-0.5 backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: getPinCssVar(
                      activeFlagship.pinColor,
                      activeFlagship.health
                    ),
                  }}
                />
                <span className="font-atlas-mono text-[9.5px] font-semibold uppercase tracking-wider text-[var(--atlas-ink)]">
                  NO.{activeFlagship.index} · {activeFlagship.statusLabel}
                </span>
              </div>
              <span className="font-atlas-mono absolute top-2.5 right-2.5 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/90 px-2 py-0.5 text-[9.5px] text-[var(--atlas-ink-2)] backdrop-blur-xs">
                {activeFlagship.region}
              </span>
            </div>

            <div className="p-3.5 pt-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="truncate text-sm font-bold text-[var(--atlas-ink)] sm:text-base">
                  {activeFlagship.name}
                </h3>
                <span className="font-atlas-mono shrink-0 text-[10px] font-medium text-[var(--atlas-gold-deep)]">
                  {activeFlagship.metricLine}
                </span>
              </div>

              <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--atlas-ink-2)]">
                {activeFlagship.subtitle}
              </p>

              <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--atlas-ink-3)]">
                {activeFlagship.description}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {activeFlagship.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-atlas-mono rounded-md border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2 py-0.5 text-[9.5px] text-[var(--atlas-ink-2)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--atlas-line-faint)] pt-2.5">
                <button
                  type="button"
                  data-act2-inspect={activeFlagship.id}
                  onClick={() => onSelectProject(activeFlagship)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--atlas-ink)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--atlas-bg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
                >
                  <span>拓扑与架构详情</span>
                  <UiIcon name="arrow-right" size={12} />
                </button>

                {activeFlagshipExternalUrl && (
                  <a
                    href={activeFlagshipExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-atlas-mono inline-flex items-center gap-1 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
                  >
                    <span>{activeFlagship.ctaLabel}</span>
                    <UiIcon name="external-link" size={11} />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── ACT 03: Upper Sky Gallery above Monumental Planetary Horizon ── */}
      <section
        id="atlas-act-03"
        data-scroll-act="act-03"
        aria-label="Act 03 Global Edge Mesh Horizon"
        className="pointer-events-none relative flex min-h-[84vh] w-full scroll-mt-[72px] items-start justify-center px-4 py-12 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:pt-[84px] lg:pb-10"
      >
        <div className="atlas-card pointer-events-auto w-full max-w-[780px] rounded-3xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-atlas-mono text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-cobalt)]">
                ACT 03 // PLANETARY HORIZON &amp; GEODESIC MESH
              </p>
              <h2 className="mt-0.5 font-display-sans text-lg font-bold tracking-tight text-[var(--atlas-ink)] sm:text-xl">
                六大边缘枢纽 · 跨洲网格地平线
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-atlas-mono hidden rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2.5 py-1 text-[9.5px] tracking-wider text-[var(--atlas-ink-2)] sm:inline-block">
                {REGION_HUBS.length} HUBS · {PROJECTS.length} NODES
              </span>
              <button
                type="button"
                onClick={() => onOpenCategory("Infra")}
                className="font-atlas-mono inline-flex items-center gap-1.5 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-3.5 py-1.5 text-[10.5px] uppercase tracking-wider text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
              >
                <span>INFRA ARCHIVE</span>
                <UiIcon name="arrow-right" size={12} />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {REGION_HUBS.map((hub) => {
              const active = hub.id === activeHubId;
              const hubCount = getHubProjects(hub.id).length;
              return (
                <button
                  key={hub.id}
                  type="button"
                  data-act3-hub={hub.id}
                  aria-pressed={active}
                  onClick={() => onSelectHub(hub)}
                  className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] ${
                    active
                      ? "border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] shadow-2xs"
                      : "border-[var(--atlas-line)] bg-[var(--atlas-surface)] hover:border-[var(--atlas-line-strong)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-atlas-mono truncate text-[10.5px] font-semibold tracking-wider text-[var(--atlas-ink)]">
                        {hub.name}
                      </p>
                      <span className="font-atlas-mono rounded bg-[var(--atlas-bg)] px-1.5 py-0.2 text-[9px] text-[var(--atlas-ink-3)]">
                        {hubCount}
                      </span>
                    </div>
                    <p className="truncate text-[10.5px] text-[var(--atlas-ink-3)]">
                      {hub.tempC}°C · {hub.weatherLabel}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      active ? "bg-[var(--atlas-cobalt)]" : "bg-[var(--atlas-ink-4)]"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Live Selected Hub Routed Services Strip */}
          <div
            data-act3-hub-services={selectedHub.id}
            className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/80 px-3 py-2"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--atlas-cobalt)]" />
              <span className="font-atlas-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--atlas-ink)]">
                {selectedHub.label}
              </span>
              <span className="font-atlas-mono hidden text-[9.5px] text-[var(--atlas-ink-3)] md:inline">
                ({formatLatLng(selectedHub.coordinates)})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {selectedHubProjects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  data-act3-service-pill={proj.id}
                  onMouseEnter={() => onHoverProject(proj)}
                  onMouseLeave={() => onHoverProject(null)}
                  onClick={() => onSelectProject(proj)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--atlas-ink)] transition-colors hover:border-[var(--atlas-line-strong)] hover:bg-[var(--atlas-surface-solid)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
                >
                  <span className="font-atlas-mono text-[9px] text-[var(--atlas-ink-3)]">
                    {proj.index}
                  </span>
                  <span>{proj.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── ACT 04: Engineering Craft & Open-Source Lab Folio ── */}
      <section
        id="atlas-act-04"
        data-scroll-act="act-04"
        aria-label="Act 04 Engineering Craft and Open Lab"
        className="pointer-events-none relative flex min-h-[82vh] w-full scroll-mt-[72px] items-center px-4 py-12 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:px-[clamp(1.5rem,3.6vw,4.25rem)] lg:pt-[82px] lg:pb-8"
      >
        <div className="atlas-card atlas-sumi-card pointer-events-auto w-full max-w-[524px] rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-atlas-mono text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-gold-deep)]">
              ACT 04 // ENGINEERING CRAFT &amp; OPEN LAB
            </p>
            <span className="font-atlas-mono text-[9.5px] tracking-wider text-[var(--atlas-ink-3)]">
              @DENGYIE · 50+ REPOS · 640+ STARS
            </span>
          </div>

          <h2 className="mt-1 font-display-sans text-lg font-bold tracking-tight text-[var(--atlas-ink)] sm:text-xl">
            造物脉络 · 开源实验工坊
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            只写平时真正需要用的东西——以零冗余依赖与高覆盖自动化单测，打磨可自托管的网关、网格、自动化引擎与前端基座。
          </p>

          {/* 4-Domain Craft Matrix */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CRAFT_PILLARS.map((pillar) => (
              <div
                key={pillar.code}
                data-act4-pillar={pillar.code}
                className="rounded-2xl border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/80 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-atlas-mono text-[9.5px] font-semibold tracking-wider text-[var(--atlas-gold-deep)]">
                    {pillar.code}
                  </span>
                  <span className="text-[var(--atlas-ink-3)]">
                    <UiIcon name={pillar.icon} size={13} />
                  </span>
                </div>
                <h3 className="mt-1 text-xs font-semibold text-[var(--atlas-ink)]">
                  {pillar.title}
                </h3>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--atlas-ink-3)]">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Open-Lab Quick Launch Chips */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="font-atlas-mono mr-1 text-[9.5px] uppercase tracking-wider text-[var(--atlas-ink-3)]">
              LAB PICKS:
            </span>
            {openLabProjects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                data-act4-lab-pick={proj.id}
                onMouseEnter={() => onHoverProject(proj)}
                onMouseLeave={() => onHoverProject(null)}
                onClick={() => onSelectProject(proj)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--atlas-line)] bg-[var(--atlas-bg)] px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--atlas-ink)] transition-colors hover:border-[var(--atlas-line-strong)] hover:bg-[var(--atlas-surface-solid)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
              >
                <span>{proj.englishName}</span>
                <UiIcon name="arrow-right" size={10} />
              </button>
            ))}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--atlas-line-faint)] pt-3">
            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--atlas-ink)] px-4 py-1.5 text-[11px] font-medium text-[var(--atlas-bg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <span>阅读完整履历</span>
              <UiIcon name="arrow-right" size={12} />
            </button>
            <button
              type="button"
              onClick={() => onOpenCategory("Tools")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <span>浏览工具与组件库</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCategory("All")}
              className="font-atlas-mono ml-auto inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--atlas-ink-2)] transition-colors hover:text-[var(--atlas-ink)]"
            >
              <span>ALL {PROJECTS.length}</span>
              <UiIcon name="external-link" size={11} />
            </button>
          </div>
        </div>
      </section>

      {/* ── ACT 05: Distant Moon-Earth + Carved Vermilion Seal & Archival Colophon ── */}
      <section
        id="atlas-act-05"
        data-scroll-act="act-05"
        aria-label="Act 05 Archival Seal and Colophon"
        className="pointer-events-none relative flex min-h-[80vh] w-full scroll-mt-[72px] flex-col items-center justify-end px-4 pb-10 pt-16 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:pt-[84px] lg:pb-8"
      >
        <div className="atlas-card atlas-sumi-card pointer-events-auto flex w-full max-w-[488px] flex-col items-center rounded-3xl p-5 text-center sm:px-6 sm:py-5">
          {/* Traditional Carved Double-Border Vermilion Square Seal Button */}
          <button
            type="button"
            data-vermilion-seal-top
            onClick={onReturnToTop}
            aria-label="Return to top of Living Atlas"
            title="收卷归位首屏"
            className="group relative flex h-11 w-11 items-center justify-center rounded-md border border-[var(--atlas-vermilion)] bg-[var(--atlas-vermilion)] p-0.5 text-[var(--atlas-surface-solid)] shadow-xs transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
          >
            <span className="flex h-full w-full items-center justify-center rounded-[3px] border border-white/40 font-editorial-serif text-base font-semibold tracking-widest">
              芒
            </span>
          </button>

          <p className="font-atlas-mono mt-2.5 text-[9.5px] uppercase tracking-[0.2em] text-[var(--atlas-ink-3)]">
            ACT 05 // ARCHIVAL COLOPHON · {PROJECTS.length} SYSTEMS · {REGION_HUBS.length} HUBS
          </p>
          <h2 className="mt-0.5 font-editorial-serif text-lg italic text-[var(--atlas-ink)] sm:text-xl">
            Mango Studio &amp; Distributed Systems
          </h2>
          <p className="mt-1 max-w-[380px] text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            轻触朱砂方印即可收卷归位首屏，或调起命令面板检索直达全部在线网关、边缘应用与开源仓库。
          </p>

          <div className="font-atlas-mono mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10.5px] uppercase tracking-wider text-[var(--atlas-ink-2)]">
            <button
              type="button"
              data-colophon-cmdk
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-2.5 py-0.5 font-semibold text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <UiIcon name="search" size={11} />
              <span>QUICK INDEX (⌘K)</span>
            </button>
            <a
              href="https://github.com/dengyie"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="code" size={13} />
              <span>GITHUB</span>
            </a>
            <a
              href="https://awesome-ui.mangoqwq.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="layers" size={13} />
              <span>AWESOME-UI</span>
            </a>
            <a
              href="https://share.mangoqwq.com/blog/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="book-open" size={13} />
              <span>BLOG</span>
            </a>
            <a
              href="mailto:dengyietech@gmail.com"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="mail" size={13} />
              <span>EMAIL</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
