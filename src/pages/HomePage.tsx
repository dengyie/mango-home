import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatLatLng,
  getRegionHub,
  PROJECTS,
  REGION_HUBS,
  type ProjectCategory,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../data/projects";
import {
  DEFAULT_VISITOR_WEATHER,
  fetchVisitorWeather,
  type VisitorWeatherData,
} from "../lib/visitorWeather";
import { TopNav } from "../components/atlas/TopNav";
import { SumiInkBranch } from "../components/atlas/SumiInkBranch";
import { SumiEarthBackdrop, type AtlasLoadPhase } from "../components/atlas/SumiEarthBackdrop";
import { LeftAtlasPanel } from "../components/atlas/LeftAtlasPanel";
import { RegionWeatherCard } from "../components/atlas/RegionWeatherCard";
import { AtlasControlDock } from "../components/atlas/AtlasControlDock";
import type { LivingFocusTarget } from "../components/globe/LivingAtlasScene";

const isJsdomEnv = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);

const loadLivingAtlasScene = () => import("../components/globe/LivingAtlasScene");
const LivingAtlasScene = lazy(loadLivingAtlasScene);
if (typeof window !== "undefined" && !isJsdomEnv) {
  void loadLivingAtlasScene();
}

const loadAllProjectsDrawer = () => import("../components/atlas/AllProjectsDrawer");
const loadCommandPaletteModal = () => import("../components/atlas/CommandPaletteModal");
const loadProjectDetailModal = () => import("../components/atlas/ProjectDetailModal");
const loadAboutModal = () => import("../components/atlas/AboutModal");

const AllProjectsDrawer = lazy(loadAllProjectsDrawer);
const CommandPaletteModal = lazy(loadCommandPaletteModal);
const ProjectDetailModal = lazy(loadProjectDetailModal);
const AboutModal = lazy(loadAboutModal);

export const HomePage: React.FC = () => {
  const telemetryRef = useRef<HTMLSpanElement | null>(null);

  const [paperTone, setPaperTone] = useState<"rice" | "ivory">("rice");
  const [visitorWeather, setVisitorWeather] = useState<VisitorWeatherData>(
    DEFAULT_VISITOR_WEATHER
  );
  const [userHubId, setUserHubId] = useState<RegionHubId | null>(null);
  const [hoveredHubId, setHoveredHubId] = useState<RegionHubId | null>(null);
  const [hoveredProject, setHoveredProject] = useState<ProjectItem | null>(null);
  const [pinnedProject, setPinnedProject] = useState<ProjectItem | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const [focusTarget, setFocusTarget] = useState<LivingFocusTarget | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);

  const [autoRotate, setAutoRotate] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [showInkMist, setShowInkMist] = useState(true);

  const [atlasPhase, setAtlasPhase] = useState<AtlasLoadPhase>("engine");
  const [atlasProgress, setAtlasProgress] = useState(20);

  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerCategory, setDrawerCategory] = useState<"All" | ProjectCategory>("All");
  const [cmdkMounted, setCmdkMounted] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [detailMounted, setDetailMounted] = useState(false);
  const [aboutMounted, setAboutMounted] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const activeProject = hoveredProject ?? pinnedProject;
  const activeHub = useMemo(() => {
    const id = hoveredHubId ?? userHubId;
    return id ? getRegionHub(id) : null;
  }, [hoveredHubId, userHubId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchVisitorWeather(controller.signal).then((res) => {
      if (res && !controller.signal.aborted) {
        setVisitorWeather(res);
      }
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkMounted(true);
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (isJsdomEnv) return;
    if (atlasPhase !== "ready" && atlasPhase !== "fallback") return;
    let cancelled = false;
    const prefetchModals = () => {
      if (cancelled) return;
      void loadAllProjectsDrawer();
      void loadCommandPaletteModal();
      void loadProjectDetailModal();
      void loadAboutModal();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const idleId = w.requestIdleCallback(prefetchModals, { timeout: 1500 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(prefetchModals, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [atlasPhase]);

  const handleAtlasLoadState = useCallback(
    (phase: "webgl" | "textures" | "ready" | "fallback", progress: number) => {
      setAtlasPhase(phase);
      setAtlasProgress(progress);
    },
    []
  );

  const flyToCoordinates = useCallback((lat: number, lng: number, pulse = true) => {
    setFocusTarget({
      lat,
      lng,
      nonce: Date.now() + Math.random(),
    });
    if (pulse) {
      setPulseNonce((n) => n + 1);
    }
  }, []);

  const handleSelectProject = useCallback(
    (project: ProjectItem) => {
      setPinnedProject(project);
      setHoveredProject(null);
      setUserHubId(project.regionHub);
      flyToCoordinates(project.coordinates.lat, project.coordinates.lng, true);
      setDetailMounted(true);
      setSelectedProject(project);
    },
    [flyToCoordinates]
  );

  const handleHoverProject = useCallback(
    (project: ProjectItem | null) => {
      if (!project) {
        setHoveredProject(null);
        return;
      }
      setHoveredProject(project);
      flyToCoordinates(project.coordinates.lat, project.coordinates.lng, false);
    },
    [flyToCoordinates]
  );

  const handleSelectHub = useCallback(
    (hub: RegionHub) => {
      setPinnedProject(null);
      setHoveredProject(null);
      setUserHubId(hub.id);
      flyToCoordinates(hub.coordinates.lat, hub.coordinates.lng, true);
    },
    [flyToCoordinates]
  );

  const handleResetToVisitorWeather = useCallback(() => {
    setPinnedProject(null);
    setHoveredProject(null);
    setUserHubId(null);
    setHoveredHubId(null);
  }, []);

  const handleResetAtlas = useCallback(() => {
    setSelectedProject(null);
    setPinnedProject(null);
    setHoveredProject(null);
    setHoveredHubId(null);
    setUserHubId(null);
    flyToCoordinates(24, 118, true);
  }, [flyToCoordinates]);

  const handleOpenCategory = useCallback((category: "All" | ProjectCategory) => {
    setDrawerCategory(category);
    setDrawerMounted(true);
    setDrawerOpen(true);
  }, []);

  const handleTelemetryUpdate = useCallback(
    (lat: number, lng: number, fps: number, glLabel: string) => {
      if (!telemetryRef.current) return;
      const formatted = formatLatLng({ lat, lng });
      const parts = formatted.split("  ");
      const latStr = parts[0] ?? "0.0000° N";
      const lngStr = parts[1] ?? "0.0000° E";
      telemetryRef.current.textContent = `LAT: ${latStr}  LNG: ${lngStr}  //  ${fps} FPS  ${glLabel}`;
    },
    []
  );

  return (
    <div
      data-paper-tone={paperTone}
      className="atlas-rice-paper relative min-h-screen w-full overflow-x-hidden bg-[var(--atlas-bg)] text-[var(--atlas-ink)] lg:h-screen lg:overflow-hidden"
    >
      {/* Top-Right Edge-Pinned Museum Sumi-e Maple Canopy & Drifting Maple Leaves */}
      <SumiInkBranch />

      {/* ── PHASE 1 FIRST FOLD: 100vh Edge-Pinned Monumental Particle Atlas Exhibition Stage ── */}
      <section
        data-living-stage
        aria-label="Living Particle Atlas Showcase"
        className="relative flex min-h-screen w-full flex-col justify-between lg:h-screen lg:overflow-hidden"
      >
        <TopNav
          paperTone={paperTone}
          onTogglePaperTone={() =>
            setPaperTone((prev) => (prev === "rice" ? "ivory" : "rice"))
          }
          onResetAtlas={handleResetAtlas}
          onOpenCategory={handleOpenCategory}
          onOpenAbout={() => {
            setAboutMounted(true);
            setAboutOpen(true);
          }}
          onOpenCommandPalette={() => {
            setCmdkMounted(true);
            setCmdkOpen(true);
          }}
        />

        {/* Primary Stage: Full-Viewport 100vw×100vh Sculptural Sumi-e WebGL Earth Canvas + Edge-Pinned Panels */}
        <div className="relative flex w-full flex-1 flex-col justify-between gap-5 px-4 py-2 sm:px-6 lg:static lg:block lg:p-0">
          <div className="relative order-2 flex h-[430px] w-full items-center justify-center sm:h-[520px] lg:pointer-events-auto lg:absolute lg:inset-0 lg:order-none lg:h-full lg:w-full">
            <SumiEarthBackdrop phase={atlasPhase} progress={atlasProgress} />
            <Suspense fallback={null}>
              <LivingAtlasScene
                projects={PROJECTS}
                regionHubs={REGION_HUBS}
                activeHubId={hoveredHubId ?? userHubId ?? "tokyo"}
                activeProjectId={activeProject?.id ?? selectedProject?.id ?? null}
                focusTarget={focusTarget}
                autoRotate={autoRotate}
                showWeather={showWeather}
                showConnections={showConnections}
                showInkMist={showInkMist}
                pulseNonce={pulseNonce}
                onSelectHub={handleSelectHub}
                onHoverHub={setHoveredHubId}
                onTelemetryUpdate={handleTelemetryUpdate}
                onLoadStateChange={handleAtlasLoadState}
                className="relative z-10 h-full w-full"
              />
            </Suspense>
          </div>

          {/* Left Editorial Identity + Edge-Pinned Overview & Core Services */}
          <div className="order-1 lg:pointer-events-auto lg:absolute lg:top-[clamp(4.1rem,7.2vh,6.0rem)] lg:left-[clamp(1.1rem,2.4vw,2.75rem)] lg:z-20">
            <LeftAtlasPanel
              activeProjectId={activeProject?.id ?? selectedProject?.id ?? null}
              onHoverProject={handleHoverProject}
              onSelectProject={handleSelectProject}
            />
          </div>

          {/* Right Edge-Pinned Card: Visitor IP Weather -> Hub Monument -> Project Feature Sumi-e Painting */}
          <div className="order-3 lg:pointer-events-auto lg:absolute lg:top-[44%] lg:right-[clamp(1.1rem,2.4vw,2.75rem)] lg:z-20">
            <RegionWeatherCard
              visitorWeather={visitorWeather}
              activeHub={activeHub}
              activeProject={activeProject}
              onSelectProject={handleSelectProject}
              onResetToVisitorWeather={handleResetToVisitorWeather}
              onOpenArchive={() => handleOpenCategory("All")}
            />
          </div>
        </div>

        <AtlasControlDock
          autoRotate={autoRotate}
          showWeather={showWeather}
          showConnections={showConnections}
          showInkMist={showInkMist}
          onSetAutoRotate={setAutoRotate}
          onToggleWeather={() => setShowWeather((v) => !v)}
          onToggleConnections={() => setShowConnections((v) => !v)}
          onToggleInkMist={() => setShowInkMist((v) => !v)}
          onExploreAll={() => handleOpenCategory("All")}
          onResetAtlas={handleResetAtlas}
          telemetryRef={telemetryRef}
        />
      </section>

      {drawerMounted && (
        <Suspense fallback={null}>
          <AllProjectsDrawer
            open={drawerOpen}
            initialCategory={drawerCategory}
            onClose={() => setDrawerOpen(false)}
            onLocateProject={(proj) => {
              setPinnedProject(proj);
              setUserHubId(proj.regionHub);
              flyToCoordinates(proj.coordinates.lat, proj.coordinates.lng, true);
            }}
            onSelectProject={handleSelectProject}
          />
        </Suspense>
      )}

      {cmdkMounted && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open={cmdkOpen}
            onClose={() => setCmdkOpen(false)}
            onPickProject={handleSelectProject}
          />
        </Suspense>
      )}

      {detailMounted && (
        <Suspense fallback={null}>
          <ProjectDetailModal
            project={selectedProject}
            onClose={() => setSelectedProject(null)}
            onSelectLinkedProject={handleSelectProject}
          />
        </Suspense>
      )}

      {aboutMounted && (
        <Suspense fallback={null}>
          <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export default HomePage;
