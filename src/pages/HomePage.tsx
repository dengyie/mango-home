import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PublicShell } from "../layout/PublicShell";
import { EcosystemConstellation } from "../components/constellation/EcosystemConstellation";
import { StatusIndicator } from "../components/awesome-ui/StatusIndicator";
import { Tag } from "../components/awesome-ui/Tag";
import { StatsBand } from "../components/awesome-ui/StatsBand";
import { AnimatedCounter } from "../components/awesome-ui/AnimatedCounter";
import { BentoFeatureGrid, type BentoTile } from "../components/awesome-ui/BentoFeatureGrid";
import { SegmentedControl, type SegmentOption } from "../components/awesome-ui/SegmentedControl";
import { FilterToolbar, type FilterChip } from "../components/awesome-ui/FilterToolbar";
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

function readInitialDomain(): DomainId | "all" {
  if (typeof window === "undefined") return "all";
  try {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("cat");
    if (cat && DOMAIN_LIST.some((d) => d.id === cat)) {
      return cat as DomainId;
    }
  } catch {
    // Ignore malformed search query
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

  // Sync selectedDomain into URL ?cat= without reloading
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
      // Ignore history errors in restricted environments
    }
  }, [selectedDomain]);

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

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = [];
    if (selectedDomain !== "all") {
      chips.push({
        label: "领域",
        value: getDomainLabel(selectedDomain),
        valueTone: "accent",
        removable: true,
      });
    }
    if (accessFilter !== "all") {
      chips.push({
        label: "形态",
        value: ACCESS_META[accessFilter].label,
        valueTone: accessFilter === "public" ? "emerald" : accessFilter === "service" ? "amber" : "indigo",
        removable: true,
      });
    }
    if (searchQuery.trim()) {
      chips.push({
        label: "关键词",
        value: searchQuery.trim(),
        valueTone: "accent",
        removable: true,
      });
    }
    return chips;
  }, [accessFilter, searchQuery, selectedDomain]);

  const handleChipRemove = useCallback((_index: number, chip: FilterChip) => {
    if (chip.label === "领域") setSelectedDomain("all");
    if (chip.label === "形态") setAccessFilter("all");
    if (chip.label === "关键词") setSearchQuery("");
  }, []);

  const bentoTiles = useMemo<BentoTile[]>(() => {
    const pick = (id: string, span: 1 | 2): BentoTile => {
      const p = VISIBLE_PROJECTS.find((item) => item.id === id) ?? VISIBLE_PROJECTS[0];
      return {
        id: p.id,
        title: `${p.brand} — ${p.statusLabel || getDomainLabel(p.domain)}`,
        description: p.tagline,
        icon: p.icon,
        span,
      };
    };
    return [
      pick("agent-fleet", 2),
      pick("awesome-ui", 1),
      pick("one-video", 1),
      pick("decidex", 2),
    ];
  }, []);

  const handleBentoClick = useCallback(
    (tile: BentoTile) => {
      const matched = VISIBLE_PROJECTS.find((p) => p.id === tile.id);
      if (matched) onSelectProject(matched);
    },
    [onSelectProject]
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

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* 1. Hero Double-Column Refractive Glass Monolith Stage */}
      <section
        data-hero-stage
        aria-label="Mango 个人主页概览"
        className="mh-glass-stage relative overflow-hidden rounded-3xl border border-[var(--line-2)] bg-[var(--surface)]/55 text-[var(--ink)]"
      >
        <div
          aria-hidden="true"
          className="mh-hero-glow pointer-events-none absolute inset-0 z-[1] opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-px bg-gradient-to-r from-transparent via-amber-500/60 to-transparent"
        />

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1.06fr)_minmax(340px,0.94fr)] lg:gap-10 lg:px-12 lg:py-14">
          {/* Left Editorial Column */}
          <div className="select-text">
            <div className="flex flex-wrap items-center gap-2">
              <StatusIndicator status="online" label="Independent Builder · Shanghai" />
              <Tag tone="amber" size="md" label="Mango · @dengyie" icon="sparkles" />
            </div>

            <h1 className="font-serif-display mt-5 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-[42px] sm:leading-[1.15]">
              以系统工程思维，
              <br />
              <span className="bg-gradient-to-r from-orange-700 via-amber-600 to-orange-500 bg-clip-text text-transparent dark:from-amber-200 dark:via-orange-300 dark:to-amber-400">
                构建 AI Agent 与开源生态
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--ink-2)] sm:text-base">
              从航天系统研究与亿级移动客户端核心架构出发，现专注于 AI Agent 编排控制面、高可用模型协议网关、开源组件体系与自托管数字基础设施，持续把实战经验沉淀为可复用的软件与公开工具。
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:from-amber-400 hover:to-orange-500 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:from-amber-400 dark:to-orange-500 dark:text-stone-950 dark:hover:from-amber-300 dark:hover:to-orange-400 sm:text-sm"
              >
                <UiIcon name="layout-grid" size={15} />
                <span>浏览全部项目</span>
              </a>

              <a
                href="https://github.com/dengyie"
                target="_blank"
                rel="noopener noreferrer"
                className="mh-glass inline-flex items-center gap-2 rounded-xl border border-[var(--line-2)] bg-[var(--surface)]/75 px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface)] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
              >
                <UiIcon name="code" size={15} className="text-[var(--accent)]" />
                <span>GitHub @dengyie</span>
              </a>

              <a
                href="https://share.mangoqwq.com/blog/"
                target="_blank"
                rel="noopener noreferrer"
                className="mh-glass inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)]/65 px-4 py-2.5 text-xs font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
              >
                <UiIcon name="book-open" size={15} className="text-[var(--accent)]" />
                <span>技术博客</span>
              </a>
            </div>

            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--line)] pt-5">
              {[
                "工程标识与品牌分层解耦",
                "Local-First 与零信任隔离设计",
                "自动化门禁与跨端一致性验证",
              ].map((tenet) => (
                <li key={tenet} className="flex items-center gap-1.5 text-xs text-[var(--ink-2)]">
                  <UiIcon name="check" size={13} className="shrink-0 text-[var(--accent)]" />
                  <span>{tenet}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Floating Interactive Constellation (Zero Nested Thick Glass) */}
          <div className="flex w-full flex-col items-center justify-center">
            <EcosystemConstellation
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
      </section>

      {/* 2. Real Engineering KPI Band */}
      <section aria-label="核心工程指标">
        <StatsBand
          stats={[
            {
              value: <AnimatedCounter target={VISIBLE_PROJECTS.length} duration={850} />,
              label: "活跃自研项目与服务",
              note: `覆盖 ${DOMAIN_LIST.length} 大工程与创意领域`,
            },
            {
              value: <AnimatedCounter target={PROFILE_SNAPSHOT.github.publicRepos} duration={850} />,
              label: "GitHub 公开仓库",
              note: `累计 ${PROFILE_SNAPSHOT.github.totalStars} Stars · ${PROFILE_SNAPSHOT.github.followers} Followers`,
            },
            {
              value: (
                <AnimatedCounter
                  target={PROFILE_SNAPSHOT.github.yearlyContributions}
                  duration={950}
                />
              ),
              label: "近一年开源提交贡献",
              note: `连续活跃 ${PROFILE_SNAPSHOT.github.currentStreak} 天`,
            },
            {
              value: <AnimatedCounter target={284} duration={850} />,
              label: "AwesomeUI 组件条目",
              note: "React / Vue 3 / Vanilla 共 852 源文件",
            },
          ]}
        />
      </section>

      {/* 3. Flagship Bento Showcase */}
      <section id="flagship" className="scroll-mt-20 space-y-4">
        <BentoFeatureGrid
          title="旗舰代表作"
          description="从零信任多智能体控制面、跨端组件库到状态机视频流水线与确定性决策运行时，点击卡片查看架构细节。"
          tiles={bentoTiles}
          onTileClick={handleBentoClick}
        />
      </section>

      {/* 4. Full Project Ecosystem Matrix */}
      <section id="projects" className="scroll-mt-20 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
              全量作品与服务矩阵
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
              按领域或访问形态即时检索，点击任意卡片展开架构亮点、技术栈与仓库入口；支持联动 Hero 星图与 URL 深链。
            </p>
          </div>
          <Tag
            tone="amber"
            size="md"
            icon="layers"
            label={`显示 ${displayedProjects.length} / ${VISIBLE_PROJECTS.length} 项`}
          />
        </div>

        <div className="space-y-3">
          {/* Domain SegmentedControl (overflow-x-auto wrapper prevents narrow mobile overflow) */}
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

          <FilterToolbar
            chips={filterChips}
            searchValue={searchQuery}
            searchPlaceholder="按品牌名、slug、技术栈或域名筛选..."
            onSearch={setSearchQuery}
            onChipRemove={handleChipRemove}
            actionLabel={
              selectedDomain !== "all" || accessFilter !== "all" || searchQuery
                ? "重置筛选"
                : undefined
            }
            actionIcon="refresh"
            onAction={
              selectedDomain !== "all" || accessFilter !== "all" || searchQuery
                ? handleResetFilters
                : undefined
            }
          />

          {/* Access Tier Quick Filter */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label="按访问形态筛选">
            <span className="hidden text-[11px] font-medium text-[var(--ink-3)] sm:inline">访问形态：</span>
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
                      : "border-[var(--line)] bg-[var(--surface)]/75 text-[var(--ink-2)] hover:border-[var(--line-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {displayedProjects.length > 0 ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayedProjects.map((project) => {
              const accessMeta = ACCESS_META[project.access];
              return (
                <SpotlightGlareCard
                  key={project.id}
                  enableTilt
                  maxTilt={4}
                  glareOpacity={0.22}
                  onClick={() => onSelectProject(project)}
                  className="cursor-pointer !rounded-2xl"
                >
                  <article
                    data-project-card={project.id}
                    className="select-text flex h-full flex-col justify-between gap-4 p-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          {project.logoUrl ? (
                            <img
                              src={project.logoUrl}
                              alt={`${project.brand} 图标`}
                              width={36}
                              height={36}
                              loading="lazy"
                              className="h-9 w-9 shrink-0 rounded-xl border border-[var(--line)] bg-[var(--paper-solid)] object-contain p-1"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-wash)] text-[var(--accent)]">
                              <UiIcon name={project.icon} size={18} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-[var(--ink)]">
                              {project.brand}
                            </h3>
                            <p className="font-mono-code truncate text-[11px] text-[var(--ink-3)]">
                              {project.slug}
                            </p>
                          </div>
                        </div>

                        <Tag
                          tone={accessMeta.tone}
                          size="sm"
                          label={accessMeta.label}
                        />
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
                            className="font-mono-code rounded-md border border-[var(--line)] bg-[var(--paper)]/70 px-1.5 py-0.5 text-[10px] text-[var(--ink-2)]"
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
                          <span>架构详情</span>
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
                  className="mh-glass inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-[var(--surface)]/80 px-5 py-2 text-xs font-semibold text-[var(--ink)] shadow-[var(--shadow)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:text-sm"
                >
                  <UiIcon name={showAllProjects ? "chevron-up" : "chevron-down"} size={14} className="text-[var(--accent)]" />
                  <span>
                    {showAllProjects
                      ? `收起至精选 ${DEFAULT_VISIBLE_COUNT} 项`
                      : `展开全部 ${filteredProjects.length} 项作品`}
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
      </section>

      {/* 5. Live Site Directory */}
      <section id="sites" className="scroll-mt-20 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
              站群与服务快捷入口
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
              按公开体验站与自建生产服务分组排列，均直接关联至对应工程条目，便于快速访问或审阅架构。
            </p>
          </div>
          <Tag
            tone="emerald"
            size="md"
            icon="globe"
            label={`共 ${publicSites.length + serviceSites.length} 个在线入口`}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Public Showcase Sites */}
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive
            className="!rounded-2xl !border-[var(--line)] !bg-[var(--surface)]/75 !p-5 sm:!p-6"
          >
            <div className="select-text space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                <div className="flex items-center gap-2">
                  <UiIcon name="sparkles" size={16} className="text-[var(--ok)]" />
                  <h3 className="text-sm font-semibold text-[var(--ink)]">公开体验与展示站</h3>
                </div>
                <Tag tone="emerald" size="sm" label={`${publicSites.length} 站`} />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

          {/* Self-hosted Services Matrix */}
          <LiquidGlass
            variant="card"
            intensity="regular"
            interactive
            className="!rounded-2xl !border-[var(--line)] !bg-[var(--surface)]/75 !p-5 sm:!p-6"
          >
            <div className="select-text space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                <div className="flex items-center gap-2">
                  <UiIcon name="shield" size={16} className="text-[var(--accent)]" />
                  <h3 className="text-sm font-semibold text-[var(--ink)]">自建生产服务矩阵</h3>
                </div>
                <Tag tone="amber" size="sm" label={`${serviceSites.length} 服务`} />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
      </section>

      {/* 6. Engineering Journey, Blog & GitHub Activity */}
      <section id="journey" className="scroll-mt-20 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
              工程演进、技术写作与提交活跃度
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
              点击阶段里程碑查看各阶段技术沉淀；博客文章与 GitHub 活跃格子在构建期同步自真实数据源。
            </p>
          </div>
          <span className="font-mono-code text-[11px] text-[var(--ink-3)]">
            数据快照同步于 {PROFILE_SNAPSHOT.syncedAt}
          </span>
        </div>

        <RoadmapTimeline
          nodes={JOURNEY_NODES}
          activeId={activeJourneyId}
          onNodeClick={(node) => setActiveJourneyId(String(node.id))}
        />

        {activeJourneyDetail && (
          <div className="mh-glass rounded-2xl border border-[var(--line)] bg-[var(--surface)]/80 p-5 shadow-[var(--shadow)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div>
                <span className="font-mono-code text-xs font-semibold text-[var(--accent-ink)]">
                  {activeJourneyDetail.period}
                </span>
                <h3 className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                  {activeJourneyDetail.role}
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeJourneyDetail.outcomes.map((o) => (
                  <Tag key={o} tone="amber" size="sm" label={o} />
                ))}
              </div>
            </div>
            <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3">
              {activeJourneyDetail.focus.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-2)]">
                  <UiIcon name="check" size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <ChangelogFeed
            title="Little Lighthouse 最新技术笔记"
            entries={blogEntries}
            footerLink="前往阅读全部博客文章"
            footerHref="https://share.mangoqwq.com/blog/"
          />

          <div className="space-y-3">
            <HabitStreakGrid
              label="GitHub 公开提交活跃度 (@dengyie)"
              cells={PROFILE_SNAPSHOT.github.cells}
              streak={PROFILE_SNAPSHOT.github.currentStreak}
              best={PROFILE_SNAPSHOT.github.bestStreak}
              windowDays={PROFILE_SNAPSHOT.github.windowDays}
              activeDays={PROFILE_SNAPSHOT.github.activeDays}
            />
            <div className="mh-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/75 px-5 py-3 text-xs text-[var(--ink-2)]">
              <span>过去一年累计贡献</span>
              <span className="tabular font-mono-code font-semibold text-[var(--accent-ink)]">
                {PROFILE_SNAPSHOT.github.yearlyContributions.toLocaleString("en-US")} contributions
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Tech Stack Cloud & Contact Closing */}
      <section className="space-y-6">
        <LogoCloud kicker="核心工程技术栈" logos={TECH_STACK_LOGOS} />

        <LiquidGlass
          variant="card"
          intensity="regular"
          interactive
          className="!rounded-2xl !border-[var(--line-2)] !bg-[var(--surface)]/75 !p-6 sm:!p-8"
        >
          <div className="select-text flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Tag tone="amber" size="sm" icon="mail" label="联系与技术交流" />
                <Tag tone="neutral" size="sm" label="LINUX DO 社区致谢" />
              </div>
              <h2 className="font-serif-display text-xl font-semibold text-[var(--ink)] sm:text-2xl">
                欢迎探讨 AI Agent 架构、协议网关与开源项目协作
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
                诸多工程方案与排障实战均受益于开源社区与 LINUX DO 佬友的交流分享；如需技术沟通、开源协作或定制工程咨询，欢迎通过邮件或工作室入口联系。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopy(CONTACT_EMAIL, "联系邮箱")}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <UiIcon name="copy" size={14} />
                <span>复制 {CONTACT_EMAIL}</span>
              </button>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--line-2)] bg-[var(--paper)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:no-underline"
              >
                <UiIcon name="mail" size={14} className="text-[var(--accent)]" />
                <span>发送邮件</span>
              </a>

              <a
                href="https://dengyie.tech"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--paper)]/75 px-3.5 py-2.5 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] hover:no-underline"
              >
                <span>dengyie.tech</span>
                <UiIcon name="external-link" size={12} />
              </a>
            </div>
          </div>
        </LiquidGlass>
      </section>

      {/* Project Architecture Detail SideDrawer */}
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
              <p className="text-sm leading-relaxed text-[var(--ink)]">
                {selectedProject.summary}
              </p>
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
