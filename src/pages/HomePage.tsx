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
import { TopNav } from "../components/atlas/TopNav";
import { SumiInkBranch } from "../components/atlas/SumiInkBranch";
import { LeftAtlasPanel } from "../components/atlas/LeftAtlasPanel";
import { RegionWeatherCard } from "../components/atlas/RegionWeatherCard";
import { AtlasControlDock } from "../components/atlas/AtlasControlDock";
import { AllProjectsDrawer } from "../components/atlas/AllProjectsDrawer";
import { CommandPaletteModal } from "../components/atlas/CommandPaletteModal";
import { ProjectDetailModal } from "../components/atlas/ProjectDetailModal";
import { AboutModal } from "../components/atlas/AboutModal";
import type { LivingFocusTarget } from "../components/globe/LivingAtlasScene";

const LivingAtlasScene = lazy(() => import("../components/globe/LivingAtlasScene"));

export const HomePage: React.FC = () => {
  const telemetryRef = useRef<HTMLSpanElement | null>(null);

  const [paperTone, setPaperTone] = useState<"rice" | "ivory">("rice");
  const [activeHubId, setActiveHubId] = useState<RegionHubId>("tokyo");
  const [hoveredHubId, setHoveredHubId] = useState<RegionHubId | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const [focusTarget, setFocusTarget] = useState<LivingFocusTarget | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);

  const [autoRotate, setAutoRotate] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [showInkMist, setShowInkMist] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerCategory, setDrawerCategory] = useState<"All" | ProjectCategory>("All");
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const displayHub = useMemo(
    () => getRegionHub(hoveredHubId ?? activeHubId),
    [hoveredHubId, activeHubId]
  );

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
      setActiveProjectId(project.id);
      setActiveHubId(project.regionHub);
      flyToCoordinates(project.coordinates.lat, project.coordinates.lng, true);
      setSelectedProject(project);
    },
    [flyToCoordinates]
  );

  const handleHoverProject = useCallback(
    (project: ProjectItem | null) => {
      if (!project) {
        setActiveProjectId(null);
        return;
      }
      setActiveProjectId(project.id);
      setActiveHubId(project.regionHub);
      flyToCoordinates(project.coordinates.lat, project.coordinates.lng, false);
    },
    [flyToCoordinates]
  );

  const handleSelectHub = useCallback(
    (hub: RegionHub) => {
      setActiveHubId(hub.id);
      flyToCoordinates(hub.coordinates.lat, hub.coordinates.lng, true);
    },
    [flyToCoordinates]
  );

  const handleResetAtlas = useCallback(() => {
    setSelectedProject(null);
    setActiveProjectId(null);
    setHoveredHubId(null);
    setActiveHubId("tokyo");
    flyToCoordinates(24, 118, true);
  }, [flyToCoordinates]);

  const handleOpenCategory = useCallback((category: "All" | ProjectCategory) => {
    setDrawerCategory(category);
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
      className="atlas-rice-paper relative min-h-screen w-full overflow-x-hidden bg-[var(--atlas-bg)] text-[var(--atlas-ink)] xl:h-screen xl:overflow-hidden"
    >
      {/* Living Calligraphic Top-Right Sumi-e Branch & Drifting Ginkgo Leaves */}
      <SumiInkBranch />

      {/* ── PHASE 1 FIRST FOLD: 100vh Living Particle Atlas Exhibition Stage ── */}
      <section
        data-living-stage
        aria-label="Living Particle Atlas Showcase"
        className="relative flex min-h-screen flex-col justify-between xl:h-screen xl:overflow-hidden"
      >
        <TopNav
          paperTone={paperTone}
          onTogglePaperTone={() =>
            setPaperTone((prev) => (prev === "rice" ? "ivory" : "rice"))
          }
          onResetAtlas={handleResetAtlas}
          onOpenCategory={handleOpenCategory}
          onOpenAbout={() => setAboutOpen(true)}
          onOpenCommandPalette={() => setCmdkOpen(true)}
        />

        {/* Primary Stage: Full-Bleed Lazy Sculptural Sumi-e WebGL Earth Canvas */}
        <div className="relative mx-auto flex w-full max-w-[1520px] flex-1 flex-col justify-between gap-5 px-4 py-2 sm:px-8 lg:px-10 xl:block">
          <div className="order-2 flex h-[430px] w-full items-center justify-center sm:h-[520px] xl:absolute xl:inset-0 xl:order-none xl:h-full">
            <Suspense
              fallback={
                <div
                  aria-label="Loading Living Particle Atlas"
                  className="h-72 w-72 rounded-full border border-[var(--atlas-line)]"
                />
              }
            >
              <LivingAtlasScene
                projects={PROJECTS}
                regionHubs={REGION_HUBS}
                activeHubId={hoveredHubId ?? activeHubId}
                activeProjectId={activeProjectId}
                focusTarget={focusTarget}
                autoRotate={autoRotate}
                showWeather={showWeather}
                showConnections={showConnections}
                showInkMist={showInkMist}
                pulseNonce={pulseNonce}
                onSelectHub={handleSelectHub}
                onHoverHub={setHoveredHubId}
                onTelemetryUpdate={handleTelemetryUpdate}
                className="h-full w-full"
              />
            </Suspense>
          </div>

          <div className="order-1 xl:pointer-events-auto xl:absolute xl:top-3 xl:left-10 xl:z-20">
            <LeftAtlasPanel
              activeProjectId={activeProjectId ?? selectedProject?.id ?? null}
              onHoverProject={handleHoverProject}
              onSelectProject={handleSelectProject}
            />
          </div>

          {/* Positioned cleanly below the animated top-right Sumi-e ink branch */}
          <div className="order-3 xl:pointer-events-auto xl:absolute xl:top-[36%] xl:right-10 xl:z-20">
            <RegionWeatherCard
              hub={displayHub}
              onSelectProject={handleSelectProject}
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

      <AllProjectsDrawer
        open={drawerOpen}
        initialCategory={drawerCategory}
        onClose={() => setDrawerOpen(false)}
        onLocateProject={(proj) => {
          setActiveHubId(proj.regionHub);
          flyToCoordinates(proj.coordinates.lat, proj.coordinates.lng, true);
        }}
        onSelectProject={handleSelectProject}
      />

      <CommandPaletteModal
        open={cmdkOpen}
        onClose={() => setCmdkOpen(false)}
        onPickProject={handleSelectProject}
      />

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onSelectLinkedProject={handleSelectProject}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
};

export default HomePage;
