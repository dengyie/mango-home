// 已查 awesome-ui v3.19.0 registry 无对应组件（五幕宣纸长卷分幕空间锚点与架构导览画框专属组件），图标复用 UiIcon (#0)。
import React from "react";
import {
  PROJECTS,
  REGION_HUBS,
  type ProjectCategory,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../../data/projects";
import { UiIcon } from "../awesome-ui/UiIcon";

export interface AtlasStageChaptersProps {
  activeHubId: RegionHubId;
  onSelectProject: (project: ProjectItem) => void;
  onHoverProject: (project: ProjectItem | null) => void;
  onSelectHub: (hub: RegionHub) => void;
  onOpenCategory: (category: "All" | ProjectCategory) => void;
  onOpenAbout: () => void;
  onReturnToTop: () => void;
}

export const AtlasStageChapters: React.FC<AtlasStageChaptersProps> = ({
  activeHubId,
  onSelectProject,
  onHoverProject,
  onSelectHub,
  onOpenCategory,
  onOpenAbout,
  onReturnToTop,
}) => {
  const featuredAnchors = PROJECTS.filter((p) => p.featured).slice(0, 4);

  return (
    <div
      data-atlas-stage-chapters
      className="pointer-events-none relative z-20 flex flex-col"
    >
      {/* ── ACT 02: Left Xuan-Paper Negative Space (100vh desktop slot, top-padded clear of 66px TopNav) ── */}
      <section
        id="atlas-act-02"
        data-scroll-act="act-02"
        aria-label="Act 02 Flagship Systems Scroll"
        className="pointer-events-none relative flex min-h-[82vh] w-full scroll-mt-[72px] items-center px-4 py-14 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:px-[clamp(1.5rem,4vw,4.5rem)] lg:pt-[84px] lg:pb-10"
      >
        <div className="atlas-card atlas-sumi-card pointer-events-auto w-full max-w-[440px] rounded-3xl p-5 sm:p-6">
          <div className="font-atlas-mono flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-vermilion)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--atlas-vermilion)]" />
            <span>ACT 02 // FLAGSHIP ARCHIVE</span>
          </div>

          <h2 className="mt-1.5 font-display-sans text-xl font-bold tracking-tight text-[var(--atlas-ink)] sm:text-2xl">
            计白当黑 · 旗舰系统长卷
          </h2>
          <p className="font-editorial-serif mt-0.5 text-sm italic text-[var(--atlas-ink-2)] sm:text-base">
            Selected Gateways, Edge Mail &amp; Multi-Agent Control Planes
          </p>

          <p className="mt-2.5 text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            水墨粒子地球在此幕向右移轴留白，将视觉重心交还左侧宣纸画幅。悬停或点选核心系统即可驱动右侧球面自动转向对应边缘节点。
          </p>

          <div className="mt-3.5 space-y-2">
            {featuredAnchors.map((proj) => (
              <button
                key={proj.id}
                type="button"
                data-act2-anchor={proj.id}
                onMouseEnter={() => onHoverProject(proj)}
                onMouseLeave={() => onHoverProject(null)}
                onClick={() => onSelectProject(proj)}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--atlas-line)] bg-[var(--atlas-surface-solid)]/80 px-3.5 py-2 text-left transition-all hover:border-[var(--atlas-line-strong)] hover:bg-[var(--atlas-surface-solid)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-atlas-mono text-[10px] text-[var(--atlas-ink-3)]">
                      NO.{proj.index}
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--atlas-ink)]">
                      {proj.name}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--atlas-ink-3)]">
                    {proj.region} · {proj.metricLine}
                  </p>
                </div>
                <span className="text-[var(--atlas-ink-3)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--atlas-ink)]">
                  <UiIcon name="arrow-right" size={14} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── ACT 03: Upper Sky Gallery above Monumental Planetary Horizon (100vh desktop slot) ── */}
      <section
        id="atlas-act-03"
        data-scroll-act="act-03"
        aria-label="Act 03 Global Edge Mesh Horizon"
        className="pointer-events-none relative flex min-h-[82vh] w-full scroll-mt-[72px] items-start justify-center px-4 py-14 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:pt-[88px] lg:pb-12"
      >
        <div className="atlas-card pointer-events-auto w-full max-w-[750px] rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-atlas-mono text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-cobalt)]">
                ACT 03 // PLANETARY HORIZON &amp; GEODESIC MESH
              </p>
              <h2 className="mt-1 font-display-sans text-xl font-bold tracking-tight text-[var(--atlas-ink)] sm:text-2xl">
                六大边缘枢纽 · 跨洲网格地平线
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenCategory("Infra")}
              className="font-atlas-mono inline-flex items-center gap-1.5 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-3.5 py-1.5 text-[10.5px] uppercase tracking-wider text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <span>INFRA ARCHIVE</span>
              <UiIcon name="arrow-right" size={12} />
            </button>
          </div>

          <p className="mt-2 max-w-[580px] text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            地球下沉延展为底部水墨弧形地平线，跨洲金墨测地线脉冲权重同步抬升。点击任一枢纽即可驱动地平线旋转聚焦对应大洲航线。
          </p>

          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {REGION_HUBS.map((hub) => {
              const active = hub.id === activeHubId;
              return (
                <button
                  key={hub.id}
                  type="button"
                  data-act3-hub={hub.id}
                  onClick={() => onSelectHub(hub)}
                  className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] ${
                    active
                      ? "border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)]"
                      : "border-[var(--atlas-line)] bg-[var(--atlas-surface)] hover:border-[var(--atlas-line-strong)]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-atlas-mono truncate text-[10.5px] font-semibold tracking-wider text-[var(--atlas-ink)]">
                      {hub.name}
                    </p>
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
        </div>
      </section>

      {/* ── ACT 04: Engineering Craft & Open-Source Lab Frame (100vh desktop slot) ── */}
      <section
        id="atlas-act-04"
        data-scroll-act="act-04"
        aria-label="Act 04 Engineering Craft and Open Lab"
        className="pointer-events-none relative flex min-h-[80vh] w-full scroll-mt-[72px] items-center px-4 py-14 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:px-[clamp(1.5rem,4vw,4.5rem)] lg:pt-[84px] lg:pb-10"
      >
        <div className="atlas-card pointer-events-auto w-full max-w-[490px] rounded-3xl p-5 sm:p-6">
          <p className="font-atlas-mono text-[10px] uppercase tracking-[0.16em] text-[var(--atlas-gold-deep)]">
            ACT 04 // ENGINEERING CRAFT &amp; OPEN LAB
          </p>
          <h2 className="mt-1.5 font-display-sans text-xl font-bold tracking-tight text-[var(--atlas-ink)] sm:text-2xl">
            造物脉络 · 开源实验工坊
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            从航天系统工程与亿级移动客户端架构出发，延伸至多智能体编排控制面、协议聚合网关、零依赖前端设计体系与轻量边缘基础设施。
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)] px-4 py-1.5 text-[11px] font-medium text-[var(--atlas-ink)] transition-colors hover:bg-[var(--atlas-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
            >
              <span>浏览工具与组件库</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── ACT 05: Distant Moon-Earth + Vermilion Seal & Archival Colophon (100vh desktop slot, 720p-safe bottom padding) ── */}
      <section
        id="atlas-act-05"
        data-scroll-act="act-05"
        aria-label="Act 05 Archival Seal and Colophon"
        className="pointer-events-none relative flex min-h-[80vh] w-full scroll-mt-[72px] flex-col items-center justify-end px-4 pb-10 pt-16 sm:px-6 lg:h-screen lg:min-h-screen lg:scroll-mt-0 lg:pt-[84px] lg:pb-9"
      >
        <div className="atlas-card pointer-events-auto flex w-full max-w-[450px] flex-col items-center rounded-3xl p-5 text-center sm:p-6">
          {/* Traditional Vermilion Square Seal Stamp Button */}
          <button
            type="button"
            data-vermilion-seal-top
            onClick={onReturnToTop}
            aria-label="Return to top of Living Atlas"
            title="收卷回顶"
            className="group flex h-10 w-10 items-center justify-center rounded-md border border-[var(--atlas-vermilion)] bg-[var(--atlas-vermilion)] text-[var(--atlas-surface-solid)] shadow-xs transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)]"
          >
            <span className="font-editorial-serif text-base font-semibold tracking-widest">
              芒
            </span>
          </button>

          <p className="font-atlas-mono mt-3 text-[10px] uppercase tracking-[0.18em] text-[var(--atlas-ink-3)]">
            ACT 05 // ARCHIVAL COLOPHON
          </p>
          <h2 className="mt-0.5 font-editorial-serif text-lg italic text-[var(--atlas-ink)] sm:text-xl">
            Mango Studio &amp; Distributed Systems
          </h2>
          <p className="mt-1.5 max-w-[340px] text-xs leading-relaxed text-[var(--atlas-ink-2)]">
            点击上方朱砂方印即可收卷归位首屏，或随时使用快捷键呼出全局检索直达全部 {PROJECTS.length} 套系统。
          </p>

          <div className="font-atlas-mono mt-3.5 flex flex-wrap items-center justify-center gap-4 text-[10.5px] uppercase tracking-wider text-[var(--atlas-ink-2)]">
            <a
              href="https://github.com/dengyie"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="code" size={13} />
              <span>GITHUB @DENGYIE</span>
            </a>
            <a
              href="https://share.mangoqwq.com/blog/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--atlas-ink)]"
            >
              <UiIcon name="book-open" size={13} />
              <span>TECH BLOG</span>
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
