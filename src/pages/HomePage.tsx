import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatLatLng,
  getProjectHub,
  getRegionHub,
  PROJECTS,
  REGION_HUBS,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../data/projects";
import { TopNav } from "../components/atlas/TopNav";
import { InkScrollDecor } from "../components/atlas/InkScrollDecor";
import { LeftAtlasPanel } from "../components/atlas/LeftAtlasPanel";
import { RegionWeatherCard } from "../components/atlas/RegionWeatherCard";
import { AtlasControlDock } from "../components/atlas/AtlasControlDock";
import { ProjectsMatrixSection } from "../components/atlas/ProjectsMatrixSection";
import { AllProjectsDrawer } from "../components/atlas/AllProjectsDrawer";
import { CommandPaletteModal } from "../components/atlas/CommandPaletteModal";
import { ProjectDetailModal } from "../components/atlas/ProjectDetailModal";
import { AboutModal } from "../components/atlas/AboutModal";
import type { LivingFocusTarget } from "../components/globe/LivingAtlasScene";

const LivingAtlasScene = lazy(() => import("../components/globe/LivingAtlasScene"));

export const HomePage: React.FC = () => {
  const telemetryRef = useRef<HTMLSpanElement | null>(null);

  const [activeHubId, setActiveHubId] = useState<RegionHubId>("tokyo");
  const [hoveredHubId, setHoveredHubId] = useState<RegionHubId | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const [focusTarget, setFocusTarget] = useState<LivingFocusTarget | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);

  const [autoRotate, setAutoRotate] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [showConnections, setShowConnections] = useState(false);
  const [showInkMist, setShowInkMist] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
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
    flyToCoordinates(23, 108, true);
  }, [flyToCoordinates]);

  const handleJumpToProjects = useCallback(() => {
    const el = document.getElementById("projects");
    el?.scrollIntoView?.({ behavior: "smooth" });
  }, []);

  const handleTelemetryUpdate = useCallback(
    (lat: number, lng: number, fps: number) => {
      if (!telemetryRef.current) return;
      const formatted = formatLatLng({ lat, lng });
      const parts = formatted.split("  ");
      const latStr = parts[0] ?? "0.0000° N";
      const lngStr = parts[1] ?? "0.0000° E";
      telemetryRef.current.textContent = `LAT: ${latStr}  LNG: ${lngStr}  //  ${fps} FPS  WEBGL`;
    },
    []
  );

  return (
    <div className="atlas-rice-paper relative min-h-screen w-full overflow-x-hidden bg-[var(--atlas-bg)] text-[var(--atlas-ink)]">
      {/* Subtle Watercolor Twig & Ginkgo Archival Ornament */}
      <InkScrollDecor />

      {/* ── FIRST FOLD: 100vh Living Particle Atlas Exhibition Stage ── */}
      <section
        data-living-stage
        aria-label="Living Particle Atlas Showcase"
        className="relative flex min-h-screen flex-col justify-between xl:h-screen xl:overflow-hidden"
      >
        <TopNav
          onResetAtlas={handleResetAtlas}
          onJumpToProjects={handleJumpToProjects}
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onOpenCommandPalette={() => setCmdkOpen(true)}
        />

        {/* Primary Stage: Full-Bleed Lazy Sumi-e WebGL Earth Canvas */}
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

          <div className="order-3 xl:pointer-events-auto xl:absolute xl:top-[18%] xl:right-10 xl:z-20">
            <RegionWeatherCard
              hub={displayHub}
              onSelectProject={handleSelectProject}
              onOpenArchive={() => setDrawerOpen(true)}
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
          onExploreAll={() => setDrawerOpen(true)}
          onResetAtlas={handleResetAtlas}
          telemetryRef={telemetryRef}
        />
      </section>

      {/* ── BELOW-THE-FOLD: Clean Scrollable Project Matrix ── */}
      <ProjectsMatrixSection
        onLocateAndInspect={(proj) => {
          const hub = getProjectHub(proj);
          setActiveHubId(hub.id);
          handleSelectProject(proj);
          window.scrollTo?.({ top: 0, behavior: "smooth" });
        }}
      />

      <AllProjectsDrawer
        open={drawerOpen}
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
