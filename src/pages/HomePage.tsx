import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FEATURED_PROJECTS,
  getProjectById,
  PROJECTS,
  type ProjectItem,
} from "../data/projects";
import { TopNav } from "../components/atlas/TopNav";
import { FeaturedProjectCard } from "../components/atlas/FeaturedProjectCard";
import { BottomIndexBar } from "../components/atlas/BottomIndexBar";
import {
  LeaderLinesOverlay,
  type LeaderLinesHandle,
} from "../components/atlas/LeaderLinesOverlay";
import { AllProjectsDrawer } from "../components/atlas/AllProjectsDrawer";
import { CommandPaletteModal } from "../components/atlas/CommandPaletteModal";
import { ProjectDetailModal } from "../components/atlas/ProjectDetailModal";
import { AboutModal } from "../components/atlas/AboutModal";
import type {
  GlobeFocusTarget,
  GlobeFrameSnapshot,
} from "../components/globe/InkAtlasGlobe";

const InkAtlasGlobe = lazy(() => import("../components/globe/InkAtlasGlobe"));

const DEFAULT_FOCUS = { lat: 24, lng: 102 };

export const HomePage: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Record<string, HTMLElement | null>>({});
  const leaderRef = useRef<LeaderLinesHandle | null>(null);
  const lastSnapshotRef = useRef<GlobeFrameSnapshot | null>(null);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<GlobeFocusTarget | null>(null);

  const activeId = hoveredId ?? selectedProject?.id ?? null;
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;

  const leftCards = useMemo(
    () =>
      FEATURED_PROJECTS.filter((p) => p.featuredSlot?.startsWith("left")).sort((a, b) =>
        a.index.localeCompare(b.index)
      ),
    []
  );
  const rightCards = useMemo(
    () =>
      FEATURED_PROJECTS.filter((p) => p.featuredSlot?.startsWith("right")).sort((a, b) =>
        a.index.localeCompare(b.index)
      ),
    []
  );

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Re-sync SVG leader lines immediately if hover/active node updates even while resting
  useEffect(() => {
    if (!lastSnapshotRef.current) return;
    leaderRef.current?.update(
      lastSnapshotRef.current,
      stageRef.current,
      cardElsRef.current,
      FEATURED_PROJECTS,
      activeId
    );
  }, [activeId]);

  const flyToProject = useCallback((project: ProjectItem) => {
    setFocusTarget({
      lat: project.coordinates.lat,
      lng: project.coordinates.lng,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleResetAtlas = useCallback(() => {
    setHoveredId(null);
    setSelectedProject(null);
    setFocusTarget({
      lat: DEFAULT_FOCUS.lat,
      lng: DEFAULT_FOCUS.lng,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  const handleHoverStart = useCallback(
    (id: string) => {
      setHoveredId(id);
      const proj = getProjectById(id);
      if (proj) flyToProject(proj);
    },
    [flyToProject]
  );

  const handleHoverEnd = useCallback(() => {
    setHoveredId(null);
  }, []);

  const handleFrameProjections = useCallback((snapshot: GlobeFrameSnapshot) => {
    lastSnapshotRef.current = snapshot;
    leaderRef.current?.update(
      snapshot,
      stageRef.current,
      cardElsRef.current,
      FEATURED_PROJECTS,
      activeIdRef.current
    );
  }, []);

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[var(--atlas-bg)] text-[var(--atlas-ink)] xl:h-screen xl:overflow-hidden">
      {/* Subtle Rice-Paper Grain Layer */}
      <div
        aria-hidden="true"
        className="atlas-paper-grain pointer-events-none fixed inset-0 z-0"
      />

      {/* Top Minimalist Header */}
      <TopNav
        onResetAtlas={handleResetAtlas}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onOpenCommandPalette={() => setCmdkOpen(true)}
      />

      {/* Primary Gallery Exhibition Stage */}
      <main
        ref={stageRef}
        data-atlas-stage
        className="relative z-10 mx-auto flex w-full max-w-[1480px] flex-1 flex-col justify-center px-5 py-2 sm:px-8 lg:px-10"
      >
        {/* Architectural SVG Leader Lines connecting featured cards to 3D globe coordinates */}
        <LeaderLinesOverlay ref={leaderRef} />

        {/* Desktop 3-Column Stage (Left Editorial + 01/02, Center WebGL Globe, Right 03/04) */}
        <div className="relative z-20 grid grid-cols-1 items-center gap-6 xl:h-full xl:grid-cols-[336px_minmax(0,1fr)_336px] xl:gap-4">
          {/* Left Column: Compact Editorial Headline + Featured Cards 01 & 02 */}
          <div className="flex flex-col justify-between gap-4 xl:h-full xl:py-3">
            <section className="space-y-2 pt-1">
              <p className="font-atlas-mono text-[10px] tracking-[0.06em] text-[var(--atlas-ink-3)]">
                /* INDEPENDENT DEVELOPMENT, AI ARCHITECTURE &amp; INFRASTRUCTURE */
              </p>
              <h1 className="text-4xl leading-[1.02] tracking-tight text-[var(--atlas-ink)] sm:text-[42px]">
                <span className="font-editorial-serif italic font-normal">DIGITAL</span>{" "}
                <span className="font-display-sans font-bold tracking-[-0.03em]">
                  ATLAS
                </span>
              </h1>
              <p className="max-w-xs text-xs leading-relaxed text-[var(--atlas-ink-2)]">
                Global mapping of {PROJECTS.length} active systems spanning autonomous
                agent orchestrators, unified LLM gateways, edge mail routers, and
                distributed mesh tools.
              </p>
            </section>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-1 xl:gap-4">
              {leftCards.map((proj) => (
                <FeaturedProjectCard
                  key={proj.id}
                  project={proj}
                  isActive={activeId === proj.id}
                  onHoverStart={handleHoverStart}
                  onHoverEnd={handleHoverEnd}
                  onSelect={(p) => {
                    flyToProject(p);
                    setSelectedProject(p);
                  }}
                  cardRef={(el) => {
                    cardElsRef.current[proj.id] = el;
                  }}
                />
              ))}
            </div>
          </div>

          {/* Center Focal Canvas: Three.js WebGL Sumi-e Ink & Gold Globe (58%-65% viewport height) */}
          <div className="flex items-center justify-center xl:h-full">
            <div className="relative flex h-[340px] w-[340px] items-center justify-center sm:h-[460px] sm:w-[460px] xl:h-[62vh] xl:max-h-[660px] xl:min-h-[500px] xl:w-[62vh] xl:max-w-[660px] xl:min-w-[500px]">
              <Suspense
                fallback={
                  <div
                    aria-label="Loading Digital Atlas globe"
                    className="h-[88%] w-[88%] rounded-full border border-[var(--atlas-line)]"
                  />
                }
              >
                <InkAtlasGlobe
                  projects={PROJECTS}
                  activeProjectId={hoveredId}
                  selectedProjectId={selectedProject?.id ?? null}
                  focusTarget={focusTarget}
                  onHoverProject={setHoveredId}
                  onSelectProject={(proj) => {
                    flyToProject(proj);
                    setSelectedProject(proj);
                  }}
                  onFrameProjections={handleFrameProjections}
                  className="h-full w-full"
                />
              </Suspense>
            </div>
          </div>

          {/* Right Column: Featured Cards 03 & 04 staggered asymmetrically */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:flex xl:h-full xl:flex-col xl:justify-around xl:gap-6 xl:py-6">
            {rightCards.map((proj) => (
              <FeaturedProjectCard
                key={proj.id}
                project={proj}
                isActive={activeId === proj.id}
                onHoverStart={handleHoverStart}
                onHoverEnd={handleHoverEnd}
                onSelect={(p) => {
                  flyToProject(p);
                  setSelectedProject(p);
                }}
                cardRef={(el) => {
                  cardElsRef.current[proj.id] = el;
                }}
              />
            ))}
          </div>
        </div>
      </main>

      {/* Bottom Extended Index Bar & Archival Colophon */}
      <BottomIndexBar
        activeProjectId={activeId}
        onHoverProject={(proj) => {
          if (!proj) {
            setHoveredId(null);
            return;
          }
          setHoveredId(proj.id);
          flyToProject(proj);
        }}
        onSelectProject={(proj) => {
          flyToProject(proj);
          setSelectedProject(proj);
        }}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      {/* Overlays */}
      <AllProjectsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onLocateProject={flyToProject}
        onSelectProject={setSelectedProject}
      />

      <CommandPaletteModal
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        onPickProject={(proj) => {
          flyToProject(proj);
          setSelectedProject(proj);
        }}
      />

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onSelectLinkedProject={(node) => {
          flyToProject(node);
          setSelectedProject(node);
        }}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};

export default HomePage;
