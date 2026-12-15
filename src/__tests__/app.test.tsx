import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomePage } from "../pages/HomePage";
import { AnimatedCounter } from "../components/awesome-ui/AnimatedCounter";
import { VISIBLE_PROJECTS } from "../data/projects";
import { PROFILE_SNAPSHOT } from "../data/snapshot";

describe("MangoHome page & interactive flows", () => {
  it("renders hero, real KPI counters, flagship bento, site directory, blog feed and streak grid", async () => {
    render(<HomePage />);

    expect(screen.getByText(/以系统工程与创意视觉/)).toBeInTheDocument();

    const kpiBand = document.querySelector("[data-stats-band]") as HTMLElement;
    expect(kpiBand).toBeTruthy();

    await waitFor(
      () => {
        expect(within(kpiBand).getByText(String(VISIBLE_PROJECTS.length))).toBeInTheDocument();
        expect(within(kpiBand).getByText(String(PROFILE_SNAPSHOT.github.publicRepos))).toBeInTheDocument();
        expect(within(kpiBand).getByText(String(PROFILE_SNAPSHOT.github.yearlyContributions))).toBeInTheDocument();
        expect(within(kpiBand).getByText("284")).toBeInTheDocument();
      },
      { timeout: 4500 }
    );

    const torusBtn = document.querySelector('[data-sculpture-morph="torus"]') as HTMLElement;
    expect(torusBtn).toBeTruthy();
    fireEvent.click(torusBtn);
    expect(torusBtn).toHaveAttribute("aria-pressed", "true");

    const oneMailTab = document.querySelector('[data-spotlight-tab="one-mail"]') as HTMLElement;
    expect(oneMailTab).toBeTruthy();
    fireEvent.click(oneMailTab);
    expect(oneMailTab).toHaveAttribute("aria-pressed", "true");

    expect(document.querySelector("[data-changelog-feed]")).toBeTruthy();
    expect(document.querySelector("[data-habit-grid]")).toBeTruthy();
    expect(document.querySelector("[data-logocloud]")).toBeTruthy();

    if (PROFILE_SNAPSHOT.blogPosts.length > 0) {
      expect(screen.getByText(PROFILE_SNAPSHOT.blogPosts[0].title)).toBeInTheDocument();
    }
  });

  it("shows 12 curated projects by default, expands to all on toggle, and filters cleanly", () => {
    render(<HomePage />);

    expect(document.querySelectorAll("[data-project-card]").length).toBe(12);
    const toggleBtn = document.querySelector("[data-toggle-expand-projects]") as HTMLElement;
    expect(toggleBtn).toBeTruthy();

    fireEvent.click(toggleBtn);
    expect(document.querySelectorAll("[data-project-card]").length).toBe(VISIBLE_PROJECTS.length);

    fireEvent.click(toggleBtn);
    expect(document.querySelectorAll("[data-project-card]").length).toBe(12);

    const aiAgentSeg = document.querySelector('[data-segment="ai-agent"]') as HTMLElement;
    expect(aiAgentSeg).toBeTruthy();
    fireEvent.click(aiAgentSeg);

    expect(document.querySelector('[data-project-card="agent-fleet"]')).toBeTruthy();
    expect(document.querySelector('[data-project-card="one-image"]')).toBeNull();
    expect(window.location.search).toContain("cat=ai-agent");

    const searchInput = document.querySelector("[data-gallery-search]") as HTMLInputElement;
    expect(searchInput).toBeTruthy();
    fireEvent.change(searchInput, { target: { value: "AgentFleet" } });
    expect(document.querySelector('[data-project-card="agent-fleet"]')).toBeTruthy();
    expect(document.querySelector('[data-project-card="decidex"]')).toBeNull();

    fireEvent.change(searchInput, { target: { value: "__non_existent_query_999__" } });
    const emptyState = document.querySelector("[data-noresults-state]");
    expect(emptyState).toBeTruthy();

    const clearBtn = screen.getByRole("button", { name: "清除全部筛选" });
    fireEvent.click(clearBtn);
    expect(document.querySelector('[data-project-card="one-image"]')).toBeTruthy();
    expect(window.location.search).toBe("");
  });

  it("opens and closes the project detail SideDrawer and supports Ctrl+K CommandPalette", () => {
    render(<HomePage />);

    const card = document.querySelector('[data-project-card="agent-fleet"]') as HTMLElement;
    expect(card).toBeTruthy();
    fireEvent.click(card);

    const dialog = screen.getByRole("dialog", { name: "AgentFleet" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText("结构化元数据")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "AgentFleet" })).toBeNull();

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    const paletteInput = screen.getByPlaceholderText(/搜索项目名称/);
    expect(paletteInput).toBeInTheDocument();
    fireEvent.change(paletteInput, { target: { value: "OneMail" } });
    expect(screen.getByText(/OneMail \(one-mail\)/)).toBeInTheDocument();
  });

  it("snaps AnimatedCounter straight to target when scrolled past viewport bottom", () => {
    let capturedCb: IntersectionObserverCallback | null = null;
    class ScrolledPastObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "120px 0px";
      readonly thresholds = [0.05];
      constructor(cb: IntersectionObserverCallback) {
        capturedCb = cb;
      }
      observe = (target: Element) => {
        capturedCb?.(
          [
            {
              isIntersecting: false,
              target,
              boundingClientRect: { bottom: -40 } as DOMRectReadOnly,
            } as IntersectionObserverEntry,
          ],
          this
        );
      };
      unobserve = () => undefined;
      disconnect = () => undefined;
      takeRecords = () => [];
    }

    vi.stubGlobal("IntersectionObserver", ScrolledPastObserver);

    act(() => {
      render(<AnimatedCounter target={512} />);
    });
    expect(screen.getByText("512")).toBeInTheDocument();
  });
});
