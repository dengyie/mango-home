import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PublicShell } from "../layout/PublicShell";
import { MangoOrbitalSculpture } from "../components/creative/MangoOrbitalSculpture";
import { KineticMarquee } from "../components/creative/KineticMarquee";
import { MagneticButton } from "../components/creative/MagneticButton";
import {
  AgentFleetDiorama,
  AwesomeUiDiorama,
  DecideXDiorama,
  EcosystemSpotlightStage,
  OneVideoDiorama,
} from "../components/creative/FlagshipDioramas";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { StatusIndicator } from "../components/awesome-ui/StatusIndicator";
import { Tag } from "../components/awesome-ui/Tag";
import { AnimatedCounter } from "../components/awesome-ui/AnimatedCounter";
import { SegmentedControl, type SegmentOption } from "../components/awesome-ui/SegmentedControl";
import { SpotlightGlareCard } from "../components/awesome-ui/SpotlightGlareCard";
import { NoResultsState } from "../components/awesome-ui/NoResultsState";
import { LiquidGlass } from "../components/awesome-ui/LiquidGlass";
import { RoadmapTimeline } from "../components/awesome-ui/RoadmapTimeline";
import { ChangelogFeed, type ChangelogEntry } from "../components/awesome-ui/ChangelogFeed";
import { HabitStreakGrid } from "../components/awesome-ui/HabitStreakGrid";
import { LogoCloud } from "../components/awesome-ui/LogoCloud";
import { SideDrawer } from "../components/awesome-ui/SideDrawer";
import { EventTagGrid } from "../components/awesome-ui/EventTagGrid";
import { UiIcon } from "../components/awesome-ui/UiIcon";
import { useToast } from "../lib/toast";
import { copyText } from "../lib/clipboard";
import {
  ACCESS_META,
  DOMAIN_LIST,
  VISIBLE_PROJECTS,
  getDomainLabel,
  type DomainId,
  type ProjectAccess,
  type ProjectItem,
} from "../data/projects";
import { JOURNEY_DETAILS, JOURNEY_NODES, TECH_STACK_LOGOS } from "../data/timeline";
import { PROFILE_SNAPSHOT } from "../data/snapshot";

const CONTACT_EMAIL = "dengyietech@gmail.com";
const DEFAULT_VISIBLE_COUNT = 12;
const CURATED_TOP_IDS = [
  "agent-fleet",
  "awesome-ui",
  "one-video",
  "decidex",
  "mango-api",
  "one-image",
  "one-mail",
  "2fa-hub",
  "mango-hub",
  "automation-kit",
  "phone-playwright",
  "mango-share",
];

const SPOTLIGHT_IDS = [
  "one-image",
  "one-mail",
  "mango-api",
  "2fa-hub",
  "mango-hub",
  "open-pet",
  "mango-share",
  "tetherly",
];

function readInitialDomain(): DomainId | "all" {
  if (typeof window === "undefined") return "all";
  try {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("cat");
    if (cat && DOMAIN_LIST.some((d) => d.id === cat)) {
      return cat as DomainId;
    }
  } catch {
    // Ignore malformed query
  }
  return "all";
}

function formatHost(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname && u.pathname !== "/" ? `${u.host}${u.pathname}` : u.host;
  } catch {
    return url;
  }
}

const RevealSection: React.FC<{
  id?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ id, className = "", children }) => {
  const [ref, visible] = useScrollReveal<HTMLElement>();
  return (
    <section
      id={id}
      ref={ref}
      className={`mh-reveal ${visible ? "mh-reveal-visible" : ""} ${className}`}
    >
      {children}
    </section>
  );
};

const HomePageContent: React.FC<{
  selectedProject: ProjectItem | null;
  onSelectProject: (project: ProjectItem | null) => void;
}> = ({ selectedProject, onSelectProject }) => {
  const { pushToast } = useToast();

  const [selectedDomain, setSelectedDomain] = useState<DomainId | "all">(readInitialDomain);
  const [hoveredDomain, setHoveredDomain] = useState<DomainId | null>(null);
  const [accessFilter, setAccessFilter] = useState<"all" | ProjectAccess>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [activeJourneyId, setActiveJourneyId] = useState<string>("studio");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (selectedDomain === "all") {
        url.searchParams.delete("cat");
      } else {
        url.searchParams.set("cat", selectedDomain);
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Ignore history API restrictions
    }
  }, [selectedDomain]);

  const projectById = useMemo(() => {
    const map = new Map<string, ProjectItem>();
    for (const p of VISIBLE_PROJECTS) {
      map.set(p.id, p);
    }
    return map;
  }, []);

  const projectCounts = useMemo(() => {
    const counts: Record<DomainId, number> = {
      "ai-agent": 0,
      "ai-gateway": 0,
      "one-suite": 0,
      "apps-security": 0,
      automation: 0,
      "infra-games": 0,
    };
    for (const p of VISIBLE_PROJECTS) {
      counts[p.domain] += 1;
    }
    return counts;
  }, []);

  const handleDomainSelect = useCallback((domain: DomainId | "all") => {
    setSelectedDomain(domain);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedDomain("all");
    setAccessFilter("all");
    setSearchQuery("");
    setShowAllProjects(false);
  }, []);

  const isDefaultUnfilteredView =
    selectedDomain === "all" && accessFilter === "all" && !searchQuery.trim();

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = VISIBLE_PROJECTS.filter((item) => {
      if (selectedDomain !== "all" && item.domain !== selectedDomain) return false;
      if (accessFilter !== "all" && item.access !== accessFilter) return false;
      if (!q) return true;
      return (
        item.brand.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.stack.some((s) => s.toLowerCase().includes(q)) ||
        (item.liveUrl && item.liveUrl.toLowerCase().includes(q))
      );
    });

    if (!isDefaultUnfilteredView) return matched;

    const topRank = new Map(CURATED_TOP_IDS.map((id, idx) => [id, idx]));
    return [...matched].sort((a, b) => {
      const ra = topRank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = topRank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [accessFilter, isDefaultUnfilteredView, searchQuery, selectedDomain]);

  const displayedProjects = useMemo(() => {
    if (!isDefaultUnfilteredView || showAllProjects) {
      return filteredProjects;
    }
    return filteredProjects.slice(0, DEFAULT_VISIBLE_COUNT);
  }, [filteredProjects, isDefaultUnfilteredView, showAllProjects]);

  const domainSegmentOptions = useMemo<SegmentOption[]>(() => {
    return [
      { value: "all", label: "全部", badge: VISIBLE_PROJECTS.length },
      ...DOMAIN_LIST.map((d) => ({
        value: d.id,
        label: d.shortLabel,
        icon: d.icon,
        badge: projectCounts[d.id],
      })),
    ];
  }, [projectCounts]);

  const spotlightProjects = useMemo(
    () =>
      SPOTLIGHT_IDS.map((id) => projectById.get(id)).filter((p): p is ProjectItem => Boolean(p)),
    [projectById]
  );

  const publicSites = useMemo(
    () => VISIBLE_PROJECTS.filter((p) => p.access === "public" && Boolean(p.liveUrl)),
    []
  );

  const serviceSites = useMemo(
    () => VISIBLE_PROJECTS.filter((p) => p.access === "service" && Boolean(p.liveUrl)),
    []
  );

  const blogEntries = useMemo<ChangelogEntry[]>(() => {
    return PROFILE_SNAPSHOT.blogPosts.map((post, idx) => ({
      id: post.id,
      badge: idx === 0 ? "最新" : post.category,
      badgeTone: idx === 0 ? "amber" : "indigo",
      title: post.title,
      detail: post.summary,
      meta: post.pubDate,
      href: post.link,
    }));
  }, []);

  const activeJourneyDetail = JOURNEY_DETAILS[activeJourneyId] ?? JOURNEY_DETAILS.studio;

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      const ok = await copyText(text);
      pushToast(ok ? `已复制${label}` : `复制失败，请手动复制 ${text}`, ok ? "success" : "warning");
    },
    [pushToast]
  );

  const agentFleet = projectById.get("agent-fleet");
  const awesomeUi = projectById.get("awesome-ui");
  const oneVideo = projectById.get("one-video");
  const decideX = projectById.get("decidex");

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* ── ACT I: Full-Viewport Monumental Hero Stage ── */}
      <section
        data-hero-stage
        aria-label="Mango 创意工程序幕"
        className="relative mx-auto flex min-h-[calc(100svh-5.5rem)] w-full max-w-[1400px] flex-col justify-between gap-8 px-4 pt-6 pb-4 sm:px-8 lg:px-10"
      >
        <div className="grid flex-1 grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Monumental Editorial Column */}
          <div className="select-text space-y-6 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusIndicator status="online" label="Independent Builder · Shanghai" />
              <Tag tone="amber" size="md" icon="sparkles" label="Creative Engineering · @dengyie" />
            </div>

            <div className="space-y-2">
              <p className="font-mono-code text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-ink)] sm:text-sm">
                MANGO STUDIO / FULL-STACK &amp; AI AGENT
              </p>
              <h1 className="font-serif-display text-[1.8rem] leading-[1.18] font-semibold tracking-tight text-[var(--ink)] sm:text-4xl lg:text-[2.65rem] xl:text-[3.1rem] xl:leading-[1.14]">
                以系统工程与创意视觉，
                <br />
                <span className="bg-gradient-to-r from-orange-600 via-amber-500 to-orange-400 bg-clip-text text-transparent dark:from-amber-200 dark:via-orange-400 dark:to-amber-500">
                  构建 AI Agent 与开源宇宙
                </span>
              </h1>
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-[var(--ink-2)] sm:text-base">
              从航天系统研究与亿级移动客户端架构出发，现专注于多智能体控制面、高可用模型协议网关、全栈创意工具与 WebGL 交互视觉，持续把复杂基础设施打磨为触手可及的公开作品。
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton
                href="#flagship"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-3 text-xs font-semibold text-white shadow-[0_12px_32px_-8px_rgba(252,120,0,0.55)] transition-all hover:from-amber-400 hover:to-orange-500 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:from-amber-400 dark:to-orange-500 dark:text-stone-950 sm:text-sm"
              >
                <UiIcon name="sparkles" size={15} />
                <span>进入旗舰展厅</span>
                <UiIcon name="arrow-down" size={14} />
              </MagneticButton>

              <MagneticButton
                href="#projects"
                className="mh-glass inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-[var(--surface)]/75 px-5 py-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
              >
                <UiIcon name="layout-grid" size={14} className="text-[var(--accent)]" />
                <span>探索 45 项作品</span>
              </MagneticButton>

              <a
                href="https://share.mangoqwq.com/blog/"
                target="_blank"
                rel="noopener noreferrer"
                className="mh-glass inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)]/60 px-4 py-3 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] hover:no-underline sm:text-sm"
              >
                <UiIcon name="book-open" size={14} className="text-[var(--accent)]" />
                <span>技术博客</span>
              </a>
            </div>
          </div>

          {/* Right Direct-Floating 3D Orbital Sculpture (Zero Heavy Border Box) */}
          <div className="flex w-full items-center justify-center lg:col-span-6">
            <MangoOrbitalSculpture
              domains={DOMAIN_LIST}
              activeDomain={selectedDomain}
              hoveredDomain={hoveredDomain}
              projectCounts={projectCounts}
              onSelectDomain={handleDomainSelect}
              onHoverDomain={setHoveredDomain}
              onReset={handleResetFilters}
            />
          </div>
        </div>

        {/* Bottom Floating Refractive Telemetry Strip */}
        <LiquidGlass
          variant="card"
          intensity="regular"
          interactive
          glareOpacity={0.22}
          className="!rounded-2xl !border-[var(--line)] !bg-[var(--surface)]/62 !p-0"
        >
          <div
            data-stats-band
            className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] sm:grid-cols-4 sm:divide-y-0"
          >
            {[
              {
                val: VISIBLE_PROJECTS.length,
                label: "活跃自研项目与服务",
                note: `横跨 ${DOMAIN_LIST.length} 大领域`,
                dur: 850,
              },
              {
                val: PROFILE_SNAPSHOT.github.publicRepos,
                label: "GitHub 公开仓库",
                note: `${PROFILE_SNAPSHOT.github.totalStars} Stars · ${PROFILE_SNAPSHOT.github.followers} Followers`,
                dur: 850,
              },
              {
                val: PROFILE_SNAPSHOT.github.yearlyContributions,
                label: "近一年开源贡献",
                note: `连续活跃 ${PROFILE_SNAPSHOT.github.currentStreak} 天`,
                dur: 950,
              },
              {
                val: 284,
                label: "AwesomeUI 组件条目",
                note: "React / Vue 3 / Vanilla (852 文件)",
                dur: 850,
              },
            ].map((kpi, idx) => (
              <div
                key={kpi.label}
                data-stats-cell={idx}
                className="flex flex-col items-center justify-center gap-0.5 px-4 py-4 text-center"
              >
                <span className="tabular text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
                  <AnimatedCounter target={kpi.val} duration={kpi.dur} />
                </span>
                <span className="text-xs font-semibold text-[var(--ink-2)]">{kpi.label}</span>
                <span className="text-[10px] text-[var(--ink-3)]">{kpi.note}</span>
              </div>
            ))}
          </div>
        </LiquidGlass>
      </section>

      {/* ── ACT II: Full-Bleed Dual-Track Kinetic Marquee ── */}
      <KineticMarquee />

      {/* ── ACT III: Big-Screen Flagship Exhibition ── */}
      <RevealSection
        id="flagship"
        className="mx-auto w-full max-w-[1400px] scroll-mt-24 space-y-8 px-4 sm:px-8 lg:px-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div>
            <p className="font-mono-code text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-ink)]">
              02 / FLAGSHIP EXHIBITION
            </p>
            <h2 className="font-serif-display mt-1 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              旗舰作品与实时交互展厅
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
            不止于静态卡片列表——点击切换拓扑节点、材质光谱、状态机与决策手牌，直接感知核心系统的工程表达。
          </p>
        </div>

        {/* Row 1: AgentFleet Full-Width Split */}
        {agentFleet && (
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive
            className="!rounded-3xl !border-[var(--line-2)] !bg-[var(--surface)]/65 !p-6 sm:!p-8"
          >
            <div className="select-text grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="flex items-center gap-3">
                  {agentFleet.logoUrl && (
                    <img
                      src={agentFleet.logoUrl}
                      alt={agentFleet.brand}
                      width={52}
                      height={52}
                      className="h-13 w-13 rounded-2xl border border-[var(--line-2)] bg-[var(--paper-solid)] object-contain p-1.5"
                    />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)]">
                        {agentFleet.brand}
                      </h3>
                      <Tag tone="amber" size="sm" label={agentFleet.statusLabel || "Flagship"} />
                    </div>
                    <p className="font-mono-code text-xs text-[var(--ink-3)]">{agentFleet.slug}</p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[var(--ink)]">{agentFleet.summary}</p>

                <ul className="space-y-2">
                  {agentFleet.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-xs text-[var(--ink-2)]">
                      <UiIcon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectProject(agentFleet)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    <span>查看架构细节</span>
                    <UiIcon name="arrow-right" size={13} />
                  </button>
                  {agentFleet.repoUrl && (
                    <a
                      href={agentFleet.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-2)] bg-[var(--paper)]/75 px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] hover:no-underline"
                    >
                      <UiIcon name="code" size={13} />
                      <span>GitHub</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7">
                <AgentFleetDiorama />
              </div>
            </div>
          </LiquidGlass>
        )}

        {/* Row 2: AwesomeUI Inverted Full-Width Split */}
        {awesomeUi && (
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive
            className="!rounded-3xl !border-[var(--line)] !bg-[var(--surface)]/65 !p-6 sm:!p-8"
          >
            <div className="select-text grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-7">
                <AwesomeUiDiorama />
              </div>

              <div className="order-1 space-y-4 lg:order-2 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <Tag tone="emerald" size="sm" icon="layers" label={awesomeUi.statusLabel || "v3.19.0"} />
                  <span className="font-mono-code text-xs text-[var(--ink-3)]">{awesomeUi.slug}</span>
                </div>

                <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)] sm:text-3xl">
                  {awesomeUi.brand} — AI 原生与跨端设计体系
                </h3>

                <p className="text-sm leading-relaxed text-[var(--ink-2)]">{awesomeUi.summary}</p>

                <ul className="space-y-2">
                  {awesomeUi.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-xs text-[var(--ink-2)]">
                      <UiIcon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--ok)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  {awesomeUi.liveUrl && (
                    <a
                      href={awesomeUi.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:no-underline"
                    >
                      <UiIcon name="external-link" size={13} />
                      <span>访问线上 Gallery</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectProject(awesomeUi)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-2)] bg-[var(--paper)]/75 px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
                  >
                    <span>架构清单</span>
                  </button>
                </div>
              </div>
            </div>
          </LiquidGlass>
        )}

        {/* Row 3: OneVideo & DecideX Dual Pairing */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {oneVideo && (
            <SpotlightGlareCard enableTilt maxTilt={3} glareOpacity={0.22} className="!rounded-3xl">
              <div className="select-text flex h-full flex-col justify-between gap-5 p-6 sm:p-7">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)]">
                      {oneVideo.brand}
                    </h3>
                    <Tag tone="amber" size="sm" icon="play" label="11-Stage FSM" />
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
                    {oneVideo.tagline}
                  </p>
                </div>

                <OneVideoDiorama />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {oneVideo.stack.map((s) => (
                      <span
                        key={s}
                        className="font-mono-code rounded border border-[var(--line)] bg-[var(--paper)]/70 px-2 py-0.5 text-[10px] text-[var(--ink-2)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProject(oneVideo)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                  >
                    <span>查看流水线架构</span>
                    <UiIcon name="arrow-right" size={12} />
                  </button>
                </div>
              </div>
            </SpotlightGlareCard>
          )}

          {decideX && (
            <SpotlightGlareCard enableTilt maxTilt={3} glareOpacity={0.22} className="!rounded-3xl">
              <div className="select-text flex h-full flex-col justify-between gap-5 p-6 sm:p-7">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)]">
                      {decideX.brand}
                    </h3>
                    <Tag tone="emerald" size="sm" icon="zap" label="MIT · WebAssembly Demo" />
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
                    {decideX.tagline}
                  </p>
                </div>

                <DecideXDiorama />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                  <div className="flex items-center gap-3">
                    {decideX.liveUrl && (
                      <a
                        href={decideX.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ok)] hover:underline"
                      >
                        <UiIcon name="external-link" size={12} />
                        <span>balatro.mangoqwq.com</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProject(decideX)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-ink)] hover:underline"
                  >
                    <span>查看决策内核</span>
                    <UiIcon name="arrow-right" size={12} />
                  </button>
                </div>
              </div>
            </SpotlightGlareCard>
          )}
        </div>

        {/* Row 4: Interactive 8-Project Ecosystem Spotlight Switcher */}
        <EcosystemSpotlightStage projects={spotlightProjects} onInspect={onSelectProject} />
      </RevealSection>

      {/* ── ACT IV: Mango Universe Gallery & Widescreen Live Portal ── */}
      <div className="mx-auto w-full max-w-[1400px] space-y-16 px-4 sm:px-8 lg:px-10">
        <RevealSection id="projects" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
            <div>
              <p className="font-mono-code text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-ink)]">
                03 / UNIVERSE GALLERY
              </p>
              <h2 className="font-serif-display mt-1 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
                Mango 宇宙全量作品图谱
              </h2>
            </div>
            <Tag
              tone="amber"
              size="md"
              icon="layers"
              label={`显示 ${displayedProjects.length} / ${VISIBLE_PROJECTS.length} 项`}
            />
          </div>

          {/* Sleek Floating Gallery Filter Dock */}
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive={false}
            className="!rounded-2xl !border-[var(--line)] !bg-[var(--surface)]/65 !p-4"
          >
            <div className="flex flex-col gap-3.5">
              <div className="w-full overflow-x-auto pb-1">
                <SegmentedControl
                  ariaLabel="按工程领域筛选"
                  variant="pill"
                  size="md"
                  options={domainSegmentOptions}
                  value={selectedDomain}
                  onChange={(val) => handleDomainSelect(val as DomainId | "all")}
                />
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label="按访问形态筛选">
                  <span className="hidden text-[11px] font-medium text-[var(--ink-3)] sm:inline">
                    形态：
                  </span>
                  {(
                    [
                      { id: "all", label: "全部" },
                      { id: "public", label: "公开直达" },
                      { id: "service", label: "自建服务" },
                      { id: "oss", label: "开源项目" },
                    ] as const
                  ).map((opt) => {
                    const active = accessFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAccessFilter(opt.id)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-3 sm:text-xs ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-wash)] font-semibold text-[var(--accent-ink)]"
                            : "border-[var(--line)] bg-[var(--paper)]/70 text-[var(--ink-2)] hover:border-[var(--line-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <UiIcon
                      name="search"
                      size={13}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-3)]"
                    />
                    <input
                      type="search"
                      data-gallery-search
                      aria-label="搜索项目"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="筛选品牌、slug 或技术栈..."
                      className="w-full rounded-full border border-[var(--line)] bg-[var(--paper)]/80 py-1.5 pl-8 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                    />
                  </div>
                  {(selectedDomain !== "all" || accessFilter !== "all" || searchQuery) && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="shrink-0 rounded-full border border-[var(--line-2)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
                    >
                      重置
                    </button>
                  )}
                </div>
              </div>
            </div>
          </LiquidGlass>

          {displayedProjects.length > 0 ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {displayedProjects.map((project, index) => {
                  const accessMeta = ACCESS_META[project.access];
                  const numLabel = String(index + 1).padStart(2, "0");
                  return (
                    <SpotlightGlareCard
                      key={project.id}
                      enableTilt
                      maxTilt={4}
                      glareOpacity={0.25}
                      onClick={() => onSelectProject(project)}
                      className="cursor-pointer !rounded-2xl"
                    >
                      <article
                        data-project-card={project.id}
                        className="select-text relative flex h-full flex-col justify-between gap-4 p-5"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              {project.logoUrl ? (
                                <img
                                  src={project.logoUrl}
                                  alt={`${project.brand} 图标`}
                                  width={38}
                                  height={38}
                                  loading="lazy"
                                  className="h-9.5 w-9.5 shrink-0 rounded-xl border border-[var(--line)] bg-[var(--paper-solid)] object-contain p-1"
                                />
                              ) : (
                                <span className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-wash)] text-[var(--accent)]">
                                  <UiIcon name={project.icon} size={18} />
                                </span>
                              )}
                              <div className="min-w-0">
                                <h3 className="truncate text-sm font-semibold text-[var(--ink)]">
                                  {project.brand}
                                </h3>
                                <p className="font-mono-code truncate text-[10px] text-[var(--ink-3)]">
                                  {numLabel} · {project.slug}
                                </p>
                              </div>
                            </div>

                            <Tag tone={accessMeta.tone} size="sm" label={accessMeta.label} />
                          </div>

                          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-2)]">
                            {project.tagline}
                          </p>
                        </div>

                        <div className="space-y-3 border-t border-[var(--line)]/70 pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            {project.stack.slice(0, 3).map((tech) => (
                              <span
                                key={tech}
                                className="font-mono-code rounded border border-[var(--line)] bg-[var(--paper)]/70 px-1.5 py-0.5 text-[10px] text-[var(--ink-2)]"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate font-medium text-[var(--ink-3)]">
                              {project.statusLabel || getDomainLabel(project.domain)}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--accent-ink)]">
                              <span>探索详情</span>
                              <UiIcon name="arrow-right" size={12} />
                            </span>
                          </div>
                        </div>
                      </article>
                    </SpotlightGlareCard>
                  );
                })}
              </div>

              {isDefaultUnfilteredView && filteredProjects.length > DEFAULT_VISIBLE_COUNT && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    data-toggle-expand-projects
                    aria-expanded={showAllProjects}
                    onClick={() => setShowAllProjects((prev) => !prev)}
                    className="mh-glass inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-[var(--surface)]/80 px-6 py-2.5 text-xs font-semibold text-[var(--ink)] shadow-[var(--shadow-lift)] transition-all hover:border-[var(--accent)] hover:text-[var(--accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
                  >
                    <UiIcon
                      name={showAllProjects ? "chevron-up" : "chevron-down"}
                      size={15}
                      className="text-[var(--accent)]"
                    />
                    <span>
                      {showAllProjects
                        ? `收起至精选 ${DEFAULT_VISIBLE_COUNT} 项`
                        : `展开全部 ${filteredProjects.length} 项宇宙图谱`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <NoResultsState
              query={searchQuery}
              suggestions={["AgentFleet", "AwesomeUI", "OneImage", "2FAHub", "DecideX"]}
              onSuggestion={setSearchQuery}
              onClearFilters={handleResetFilters}
            />
          )}
        </RevealSection>

        {/* Widescreen Live Site Launchpad */}
        <RevealSection id="sites" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
            <div>
              <p className="font-mono-code text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-ink)]">
                04 / LIVE PORTAL
              </p>
              <h2 className="font-serif-display mt-1 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
                站群与服务跃迁矩阵
              </h2>
            </div>
            <Tag
              tone="emerald"
              size="md"
              icon="globe"
              label={`共 ${publicSites.length + serviceSites.length} 个在线域名入口`}
            />
          </div>

          <div className="space-y-5">
            <LiquidGlass
              variant="card"
              intensity="regular"
              interactive
              className="!rounded-3xl !border-[var(--line-2)] !bg-[var(--surface)]/65 !p-5 sm:!p-6"
            >
              <div className="select-text space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                  <div className="flex items-center gap-2">
                    <UiIcon name="sparkles" size={16} className="text-[var(--ok)]" />
                    <h3 className="text-sm font-semibold text-[var(--ink)]">公开体验与展示站</h3>
                  </div>
                  <Tag tone="emerald" size="sm" label={`${publicSites.length} 站直达`} />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
                  {publicSites.map((site) => (
                    <div
                      key={site.id}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]/70 px-3 py-2.5 transition-colors hover:border-[var(--accent)]"
                    >
                      <a
                        href={site.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-2.5 hover:no-underline"
                      >
                        {site.logoUrl ? (
                          <img
                            src={site.logoUrl}
                            alt=""
                            width={24}
                            height={24}
                            loading="lazy"
                            className="h-6 w-6 shrink-0 rounded-md object-contain"
                          />
                        ) : (
                          <UiIcon name={site.icon} size={15} className="shrink-0 text-[var(--accent)]" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                            {site.brand}
                          </p>
                          <p className="font-mono-code truncate text-[10px] text-[var(--ink-3)]">
                            {formatHost(site.liveUrl || "")}
                          </p>
                        </div>
                      </a>
                      <button
                        type="button"
                        onClick={() => onSelectProject(site)}
                        aria-label={`查看 ${site.brand} 详情`}
                        className="shrink-0 rounded-lg p-1 text-[var(--ink-3)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                      >
                        <UiIcon name="info" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </LiquidGlass>

            <LiquidGlass
              variant="card"
              intensity="regular"
              interactive
              className="!rounded-3xl !border-[var(--line)] !bg-[var(--surface)]/65 !p-5 sm:!p-6"
            >
              <div className="select-text space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                  <div className="flex items-center gap-2">
                    <UiIcon name="shield" size={16} className="text-[var(--accent)]" />
                    <h3 className="text-sm font-semibold text-[var(--ink)]">自建生产服务矩阵</h3>
                  </div>
                  <Tag tone="amber" size="sm" label={`${serviceSites.length} 在线服务`} />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                  {serviceSites.map((site) => (
                    <div
                      key={site.id}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]/70 px-3 py-2.5 transition-colors hover:border-[var(--accent)]"
                    >
                      <a
                        href={site.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-2.5 hover:no-underline"
                      >
                        {site.logoUrl ? (
                          <img
                            src={site.logoUrl}
                            alt=""
                            width={24}
                            height={24}
                            loading="lazy"
                            className="h-6 w-6 shrink-0 rounded-md object-contain"
                          />
                        ) : (
                          <UiIcon name={site.icon} size={15} className="shrink-0 text-[var(--accent)]" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                            {site.brand}
                          </p>
                          <p className="font-mono-code truncate text-[10px] text-[var(--ink-3)]">
                            {formatHost(site.liveUrl || "")}
                          </p>
                        </div>
                      </a>
                      <button
                        type="button"
                        onClick={() => onSelectProject(site)}
                        aria-label={`查看 ${site.brand} 详情`}
                        className="shrink-0 rounded-lg p-1 text-[var(--ink-3)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                      >
                        <UiIcon name="info" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </LiquidGlass>
          </div>
        </RevealSection>
      </div>

      {/* ── ACT V: Engineering Trajectory, Live Craft Pulse & Finale ── */}
      <RevealSection
        id="journey"
        className="mx-auto w-full max-w-[1400px] scroll-mt-24 space-y-10 px-4 sm:px-8 lg:px-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div>
            <p className="font-mono-code text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-ink)]">
              05 / CRAFT &amp; PULSE
            </p>
            <h2 className="font-serif-display mt-1 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              工程演进、技术写作与提交脉搏
            </h2>
          </div>
          <span className="font-mono-code text-xs text-[var(--ink-3)]">
            数据快照同步于 {PROFILE_SNAPSHOT.syncedAt}
          </span>
        </div>

        <RoadmapTimeline
          nodes={JOURNEY_NODES}
          activeId={activeJourneyId}
          onNodeClick={(node) => setActiveJourneyId(String(node.id))}
        />

        {activeJourneyDetail && (
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive={false}
            className="!rounded-2xl !border-[var(--line)] !bg-[var(--surface)]/75 !p-5 sm:!p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div>
                <span className="font-mono-code text-xs font-semibold text-[var(--accent-ink)]">
                  {activeJourneyDetail.period}
                </span>
                <h3 className="mt-0.5 text-base font-semibold text-[var(--ink)]">
                  {activeJourneyDetail.role}
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeJourneyDetail.outcomes.map((o) => (
                  <Tag key={o} tone="amber" size="sm" label={o} />
                ))}
              </div>
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {activeJourneyDetail.focus.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]/65 p-3 text-xs leading-relaxed text-[var(--ink-2)]"
                >
                  <UiIcon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </LiquidGlass>
        )}

        {/* Asymmetric 12-Col Live Craft Pulse */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <LiquidGlass
              variant="card"
              intensity="regular"
              interactive
              className="!rounded-3xl !border-[var(--line-2)] !bg-[var(--surface)]/65 !p-6"
            >
              <div className="select-text space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono-code text-[11px] uppercase tracking-widest text-[var(--ink-3)]">
                      GITHUB OBSERVATORY · @dengyie
                    </p>
                    <p className="font-serif-display mt-1 text-4xl font-bold tracking-tight text-[var(--ink)] sm:text-5xl">
                      {PROFILE_SNAPSHOT.github.yearlyContributions.toLocaleString("en-US")}
                      <span className="ml-2 text-base font-normal text-[var(--ink-2)]">
                        contributions / yr
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Tag
                      tone="amber"
                      size="md"
                      icon="zap"
                      label={`连续 ${PROFILE_SNAPSHOT.github.currentStreak} 天`}
                    />
                    <Tag
                      tone="emerald"
                      size="md"
                      icon="star"
                      label={`${PROFILE_SNAPSHOT.github.totalStars} Stars`}
                    />
                  </div>
                </div>

                <HabitStreakGrid
                  label="近 16 周开源贡献热力矩阵"
                  cells={PROFILE_SNAPSHOT.github.cells}
                  streak={PROFILE_SNAPSHOT.github.currentStreak}
                  best={PROFILE_SNAPSHOT.github.bestStreak}
                  windowDays={PROFILE_SNAPSHOT.github.windowDays}
                  activeDays={PROFILE_SNAPSHOT.github.activeDays}
                />
              </div>
            </LiquidGlass>
          </div>

          <div className="lg:col-span-5">
            <ChangelogFeed
              title="Little Lighthouse 最新技术笔记"
              entries={blogEntries}
              footerLink="前往阅读全部博客文章"
              footerHref="https://share.mangoqwq.com/blog/"
              className="h-full"
            />
          </div>
        </div>

        <LogoCloud kicker="核心工程技术栈" logos={TECH_STACK_LOGOS} />

        {/* Monumental Closing Stage */}
        <LiquidGlass
          variant="card"
          intensity="thick"
          interactive
          enableTilt
          maxTilt={2}
          glareOpacity={0.28}
          className="!rounded-3xl !border-[var(--line-2)] !bg-[var(--surface)]/72 !p-8 sm:!p-10"
        >
          <div className="select-text flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div className="mh-orb-pulse flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-[var(--line-2)] bg-[var(--paper-solid)] p-3 shadow-[var(--shadow-lift)]">
                <img src="/logo.png" alt="Mango Logo" width={56} height={56} className="h-14 w-14 object-contain" />
              </div>
              <div className="max-w-2xl space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag tone="amber" size="sm" icon="mail" label="联系与开源协作" />
                  <Tag tone="neutral" size="sm" label="致谢 LINUX DO 开源社区" />
                </div>
                <h2 className="font-serif-display text-2xl font-semibold text-[var(--ink)] sm:text-3xl">
                  探索 AI Agent、协议网关与高质感 Web 工程的更多可能
                </h2>
                <p className="text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
                  众多实践方案均得益于开源社区与 LINUX DO 佬友们的交流探讨；如需技术交流、开源合作或定制架构咨询，欢迎随时联系。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <MagneticButton
                onClick={() => void handleCopy(CONTACT_EMAIL, "联系邮箱")}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-fg)] shadow-lg transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
              >
                <UiIcon name="copy" size={14} />
                <span>复制 {CONTACT_EMAIL}</span>
              </MagneticButton>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-[var(--paper)] px-5 py-2.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:no-underline sm:text-sm"
              >
                <UiIcon name="mail" size={14} className="text-[var(--accent)]" />
                <span>发送邮件</span>
              </a>

              <a
                href="https://dengyie.tech"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)]/75 px-4 py-2.5 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] hover:no-underline sm:text-sm"
              >
                <span>dengyie.tech</span>
                <UiIcon name="external-link" size={13} />
              </a>
            </div>
          </div>
        </LiquidGlass>
      </RevealSection>

      {/* Project Detail SideDrawer */}
      <SideDrawer
        isOpen={Boolean(selectedProject)}
        onClose={() => onSelectProject(null)}
        side="right"
        size="lg"
        title={selectedProject ? selectedProject.brand : ""}
        description={selectedProject ? `${selectedProject.slug} · ${getDomainLabel(selectedProject.domain)}` : undefined}
        footer={
          selectedProject ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:no-underline"
                  >
                    <UiIcon name="external-link" size={13} />
                    <span>访问在线入口</span>
                  </a>
                )}
                {selectedProject.repoUrl && (
                  <a
                    href={selectedProject.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-2)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:no-underline"
                  >
                    <UiIcon name="code" size={13} />
                    <span>GitHub 仓库</span>
                  </a>
                )}
              </div>

              {(selectedProject.liveUrl || selectedProject.repoUrl) && (
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      selectedProject.liveUrl || selectedProject.repoUrl || "",
                      `${selectedProject.brand} 链接`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                >
                  <UiIcon name="copy" size={13} />
                  <span>复制链接</span>
                </button>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedProject && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {selectedProject.logoUrl && (
                <img
                  src={selectedProject.logoUrl}
                  alt={selectedProject.brand}
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-xl border border-[var(--line)] bg-[var(--paper-solid)] object-contain p-1.5"
                />
              )}
              <Tag
                tone={ACCESS_META[selectedProject.access].tone}
                size="md"
                label={ACCESS_META[selectedProject.access].label}
              />
              {selectedProject.statusLabel && (
                <Tag tone="neutral" size="md" label={selectedProject.statusLabel} />
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                项目概述
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink)]">{selectedProject.summary}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                核心工程亮点
              </h3>
              <ul className="space-y-2">
                {selectedProject.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]/65 p-3 text-xs leading-relaxed text-[var(--ink-2)]"
                  >
                    <UiIcon name="check" size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <EventTagGrid
              title="结构化元数据"
              groups={[
                {
                  id: "identity",
                  title: "标识与定位",
                  tags: [
                    { key: "Brand", value: selectedProject.brand },
                    { key: "Repo Slug", value: selectedProject.slug },
                    { key: "所属领域", value: getDomainLabel(selectedProject.domain) },
                    { key: "访问形态", value: ACCESS_META[selectedProject.access].label },
                  ],
                },
                {
                  id: "links",
                  title: "地址与技术栈",
                  tags: [
                    {
                      key: "在线入口",
                      value: selectedProject.liveUrl ? formatHost(selectedProject.liveUrl) : "未公开 Web 入口",
                      link: Boolean(selectedProject.liveUrl),
                    },
                    {
                      key: "源码仓库",
                      value: selectedProject.repoUrl
                        ? selectedProject.repoUrl.replace("https://github.com/", "")
                        : "自研内部仓库",
                      link: Boolean(selectedProject.repoUrl),
                    },
                    {
                      key: "核心技术栈",
                      value: selectedProject.stack.join(" / "),
                    },
                  ],
                },
              ]}
              onTagClick={(tag) => {
                if (tag.key === "在线入口" && selectedProject.liveUrl) {
                  window.open(selectedProject.liveUrl, "_blank", "noopener,noreferrer");
                } else if (tag.key === "源码仓库" && selectedProject.repoUrl) {
                  window.open(selectedProject.repoUrl, "_blank", "noopener,noreferrer");
                }
              }}
            />
          </div>
        )}
      </SideDrawer>
    </div>
  );
};

export const HomePage: React.FC = () => {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  return (
    <PublicShell onSelectProject={setSelectedProject}>
      <HomePageContent
        selectedProject={selectedProject}
        onSelectProject={setSelectedProject}
      />
    </PublicShell>
  );
};

export default HomePage;
