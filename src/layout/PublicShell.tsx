import React, { useCallback, useEffect, useMemo, useState } from "react";
import { SiteAmbientBackdrop } from "../components/SiteAmbientBackdrop";
import { ScrollChapterRail } from "../components/creative/ScrollChapterRail";
import { LiquidGlass } from "../components/awesome-ui/LiquidGlass";
import { FooterSection, type FooterColumn } from "../components/awesome-ui/FooterSection";
import { ThemeToggle } from "../components/awesome-ui/ThemeToggle";
import { SideDrawer } from "../components/awesome-ui/SideDrawer";
import { CommandPalette, type CommandItem } from "../components/awesome-ui/CommandPalette";
import { UiIcon } from "../components/awesome-ui/UiIcon";
import { ToastProvider, useToast } from "../lib/toast";
import { applyThemeMode } from "../lib/theme";
import { copyText } from "../lib/clipboard";
import { VISIBLE_PROJECTS, getDomainLabel, type ProjectItem } from "../data/projects";
import { PROFILE_SNAPSHOT } from "../data/snapshot";

export interface PublicShellProps {
  onSelectProject?: (project: ProjectItem) => void;
  children: React.ReactNode;
}

interface NavLinkItem {
  id: string;
  label: string;
  href: string;
  icon: CommandItem["icon"];
  hint: string;
}

const NAV_CHAPTERS: NavLinkItem[] = [
  { id: "flagship", label: "旗舰展厅", href: "#flagship", icon: "sparkles", hint: "AgentFleet / AwesomeUI / OneVideo / DecideX" },
  { id: "projects", label: "生态星河", href: "#projects", icon: "layout-grid", hint: `共 ${VISIBLE_PROJECTS.length} 项开源工程与在线服务` },
  { id: "sites", label: "站群跃迁", href: "#sites", icon: "globe", hint: "*.mangoqwq.com 公开体验与自建服务入口" },
  { id: "journey", label: "历程与脉搏", href: "#journey", icon: "book-open", hint: "Roadmap / Little Lighthouse / GitHub Streak" },
];

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "展厅章节",
    links: [
      { label: "旗舰作品展厅", href: "#flagship" },
      { label: "生态宇宙图谱", href: "#projects" },
      { label: "站群跃迁入口", href: "#sites" },
      { label: "历程与技术写作", href: "#journey" },
    ],
  },
  {
    title: "公开矩阵",
    links: [
      { label: "MangoShare 资源枢纽", href: "https://share.mangoqwq.com" },
      { label: "Little Lighthouse 博客", href: "https://share.mangoqwq.com/blog/" },
      { label: "AwesomeUI 组件库", href: "https://awesome-ui.mangoqwq.com" },
      { label: "OneImage 图像工作台", href: "https://image.mangoqwq.com" },
    ],
  },
  {
    title: "外部链接",
    links: [
      { label: "GitHub (@dengyie)", href: "https://github.com/dengyie" },
      { label: "藤烨科技 (dengyie.tech)", href: "https://dengyie.tech" },
      { label: "Mango Arcade 游戏大厅", href: "https://game.mangoqwq.com" },
      { label: "dengyietech@gmail.com", href: "mailto:dengyietech@gmail.com" },
    ],
  },
];

function scrollToHash(href: string) {
  if (!href.startsWith("#")) return;
  const el = document.querySelector(href);
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: "smooth" });
  }
}

const PublicShellInner: React.FC<PublicShellProps> = ({ onSelectProject, children }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { pushToast } = useToast();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const commandItems = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = NAV_CHAPTERS.map((r) => ({
      id: `sec:${r.id}`,
      label: r.label,
      hint: r.hint,
      icon: r.icon,
      group: "展厅导航",
    }));

    const projectItems: CommandItem[] = VISIBLE_PROJECTS.map((p) => ({
      id: `proj:${p.id}`,
      label: `${p.brand} (${p.slug})`,
      hint: `${getDomainLabel(p.domain)} · ${p.tagline}`,
      icon: p.icon,
      group: "项目与服务",
    }));

    const postItems: CommandItem[] = PROFILE_SNAPSHOT.blogPosts.map((post, idx) => ({
      id: `post:${idx}`,
      label: post.title,
      hint: `${post.pubDate} · ${post.category}`,
      icon: "file-text",
      group: "博客文章",
    }));

    const actionItems: CommandItem[] = [
      {
        id: "act:copy-email",
        label: "复制联系邮箱 dengyietech@gmail.com",
        hint: "复制到剪贴板",
        icon: "mail",
        group: "快捷操作",
      },
      {
        id: "act:theme-dark",
        label: "切换至深色黑曜琥珀主题",
        hint: "Obsidian Velvet Dark",
        icon: "moon",
        group: "快捷操作",
      },
      {
        id: "act:theme-light",
        label: "切换至浅色纸墨画廊主题",
        hint: "Porcelain Gallery Light",
        icon: "sun",
        group: "快捷操作",
      },
      {
        id: "act:theme-auto",
        label: "主题跟随系统设置",
        hint: "Auto Theme",
        icon: "monitor",
        group: "快捷操作",
      },
    ];

    return [...navItems, ...projectItems, ...postItems, ...actionItems];
  }, []);

  const handleCommandSelect = useCallback(
    async (item: CommandItem) => {
      if (item.id.startsWith("sec:")) {
        const id = item.id.slice(4);
        const chapter = NAV_CHAPTERS.find((c) => c.id === id);
        if (chapter) scrollToHash(chapter.href);
        return;
      }

      if (item.id.startsWith("proj:")) {
        const projId = item.id.slice(5);
        const matched = VISIBLE_PROJECTS.find((p) => p.id === projId);
        if (matched && onSelectProject) {
          onSelectProject(matched);
        }
        return;
      }

      if (item.id.startsWith("post:")) {
        const idx = Number(item.id.slice(5));
        const post = PROFILE_SNAPSHOT.blogPosts[idx];
        if (post?.link) {
          window.open(post.link, "_blank", "noopener,noreferrer");
        }
        return;
      }

      if (item.id === "act:copy-email") {
        const ok = await copyText("dengyietech@gmail.com");
        pushToast(
          ok ? "已复制联系邮箱 dengyietech@gmail.com" : "复制失败，请手动复制 dengyietech@gmail.com",
          ok ? "success" : "warning"
        );
        return;
      }

      if (item.id === "act:theme-dark") {
        applyThemeMode("dark");
        pushToast("已切换为黑曜琥珀深色主题", "info");
      } else if (item.id === "act:theme-light") {
        applyThemeMode("light");
        pushToast("已切换为纸墨画廊浅色主题", "info");
      } else if (item.id === "act:theme-auto") {
        applyThemeMode("auto");
        pushToast("已切换为跟随系统主题", "info");
      }
    },
    [onSelectProject, pushToast]
  );

  return (
    <div id="top" className="relative flex min-h-screen flex-col bg-transparent text-[var(--ink)]">
      <SiteAmbientBackdrop variant="hero" />
      <ScrollChapterRail />

      {/* Floating Apple Liquid Glass Capsule Dock */}
      <header className="sticky top-3 z-40 mx-auto w-full max-w-[1400px] px-4 sm:px-8 lg:px-10">
        <LiquidGlass
          variant="capsule"
          intensity="thick"
          interactive
          glareOpacity={0.28}
          className="!flex w-full !rounded-full !border-[var(--line-2)] !bg-[var(--surface)]/72 !px-3.5 !py-2 sm:!px-5"
        >
          <nav aria-label="主导航" className="flex w-full items-center justify-between gap-3 sm:gap-5">
            <a
              href="#top"
              className="inline-flex shrink-0 items-center gap-2.5 text-sm font-bold tracking-tight text-[var(--ink)] hover:no-underline"
            >
              <img
                src="/logo.png"
                alt="Mango"
                width={28}
                height={28}
                decoding="async"
                className="h-7 w-7 shrink-0 object-contain"
              />
              <span className="font-mono-code tracking-wider">MANGO</span>
              <span className="font-mono-code hidden rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-2)] lg:inline-block">
                @dengyie
              </span>
            </a>

            <div className="hidden items-center gap-1 md:flex">
              {NAV_CHAPTERS.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-[var(--ink-2)] transition-colors hover:bg-[var(--accent-wash)] hover:text-[var(--ink)] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {link.label}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="打开全局搜索面板"
                className="hidden items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)]/70 px-3 py-1 text-xs text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:inline-flex"
              >
                <UiIcon name="search" size={12} />
                <span>检索</span>
                <kbd className="font-mono-code rounded border border-[var(--line)] bg-[var(--surface)] px-1.5 py-px text-[10px] text-[var(--ink-3)]">
                  Ctrl K
                </kbd>
              </button>

              <ThemeToggle compact />

              <a
                href="https://github.com/dengyie"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:inline-flex"
              >
                <UiIcon name="code" size={13} />
                <span>GitHub</span>
              </a>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="打开导航菜单"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] md:hidden"
              >
                <UiIcon name="menu" size={15} />
              </button>
            </div>
          </nav>
        </LiquidGlass>
      </header>

      {/* Full-bleed main stage */}
      <main className="relative z-10 w-full flex-1">{children}</main>

      <div className="relative z-10 mt-10">
        <FooterSection
          brand="Mango (@dengyie)"
          brandLogo="/logo.png"
          tagline="Independent Builder · AI Agent 控制面、协议网关、开源 UI 组件库与自托管创意数字生态。"
          columns={FOOTER_COLUMNS}
          socials={[
            { label: "GitHub", href: "https://github.com/dengyie", icon: "code" },
            { label: "Blog", href: "https://share.mangoqwq.com/blog/", icon: "book-open" },
            { label: "Email", href: "mailto:dengyietech@gmail.com", icon: "mail" },
          ]}
          copyright={`© ${new Date().getFullYear()} Mango (@dengyie) · www.mangoqwq.com`}
        />
      </div>

      <SideDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        side="right"
        size="sm"
        title="Mango (@dengyie)"
        description="www.mangoqwq.com"
      >
        <div className="flex flex-col gap-3">
          <nav className="flex flex-col gap-1" aria-label="移动端导航">
            {NAV_CHAPTERS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)] hover:no-underline"
              >
                {link.icon && <UiIcon name={link.icon} size={14} className="text-[var(--accent)]" />}
                <span>{link.label}</span>
              </a>
            ))}
          </nav>

          <div className="mt-1 space-y-2 border-t border-[var(--line)] pt-3">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setPaletteOpen(true);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              <UiIcon name="search" size={13} />
              <span>全局检索作品与文章</span>
            </button>
            <a
              href="https://github.com/dengyie"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] hover:no-underline"
            >
              <UiIcon name="external-link" size={13} />
              <span>访问 GitHub</span>
            </a>
          </div>
        </div>
      </SideDrawer>

      <CommandPalette
        isOpen={paletteOpen}
        items={commandItems}
        placeholder="搜索项目名称、slug、博客文章或快捷动作..."
        onClose={() => setPaletteOpen(false)}
        onSelect={(item) => void handleCommandSelect(item)}
      />
    </div>
  );
};

export const PublicShell: React.FC<PublicShellProps> = (props) => (
  <ToastProvider>
    <PublicShellInner {...props} />
  </ToastProvider>
);

export default PublicShell;
