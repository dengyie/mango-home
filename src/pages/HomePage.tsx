import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatLatLng,
  getProjectById,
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
import {
  ATLAS_ACTS,
  clamp01,
  computeScrollChoreography,
  DEFAULT_STAGE_POSE,
  type AtlasActId,
  type AtlasActMeta,
  type AtlasStagePose,
} from "../lib/scrollChoreography";
import { TopNav } from "../components/atlas/TopNav";
import { SumiInkBranch } from "../components/atlas/SumiInkBranch";
import { SumiEarthBackdrop, type AtlasLoadPhase } from "../components/atlas/SumiEarthBackdrop";
import { LeftAtlasPanel } from "../components/atlas/LeftAtlasPanel";
import { RegionWeatherCard } from "../components/atlas/RegionWeatherCard";
import { AtlasControlDock } from "../components/atlas/AtlasControlDock";
import { AtlasScrollRuler, FirstFoldScrollCue } from "../components/atlas/AtlasScrollRuler";
import { AtlasStageChapters } from "../components/atlas/AtlasStageChapters";
import type { LivingFocusTarget, LivingTetherProjection } from "../components/globe/LivingAtlasScene";

const isJsdomEnv = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);

function getPreferredScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return "auto";
  }
  return "smooth";
}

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
  const stagePoseRef = useRef<AtlasStagePose>({ ...DEFAULT_STAGE_POSE });
  const leftHudRef = useRef<HTMLDivElement | null>(null);
  const rightHudRef = useRef<HTMLDivElement | null>(null);
  const dockHudRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLButtonElement | null>(null);
  const rulerBarRef = useRef<HTMLDivElement | null>(null);
  const rulerBeadRef = useRef<HTMLSpanElement | null>(null);

  // Act 02 60-FPS Golden Meridian Tether Overlay Refs (zero React state churn per frame)
  const act2CardAnchorRef = useRef<HTMLDivElement | null>(null);
  const tetherSvgRef = useRef<SVGSVGElement | null>(null);
  const tetherGlowPathRef = useRef<SVGPathElement | null>(null);
  const tetherMainPathRef = useRef<SVGPathElement | null>(null);
  const tetherOriginDotRef = useRef<SVGCircleElement | null>(null);
  const tetherTargetDotRef = useRef<SVGCircleElement | null>(null);
  const tetherTargetRingRef = useRef<SVGCircleElement | null>(null);
  const lastTetherPtRef = useRef<LivingTetherProjection | null>(null);

  const [paperTone, setPaperTone] = useState<"rice" | "ivory">("rice");
  const [visitorWeather, setVisitorWeather] = useState<VisitorWeatherData>(
    DEFAULT_VISITOR_WEATHER
  );
  const [userHubId, setUserHubId] = useState<RegionHubId | null>(null);
  const [hoveredHubId, setHoveredHubId] = useState<RegionHubId | null>(null);
  const [hoveredProject, setHoveredProject] = useState<ProjectItem | null>(null);
  const [pinnedProject, setPinnedProject] = useState<ProjectItem | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [act2SpotlightId, setAct2SpotlightId] = useState<string>("mango-api");

  const [focusTarget, setFocusTarget] = useState<LivingFocusTarget | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);

  const [autoRotate, setAutoRotate] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [showInkMist, setShowInkMist] = useState(true);

  const [atlasPhase, setAtlasPhase] = useState<AtlasLoadPhase>("engine");
  const [atlasProgress, setAtlasProgress] = useState(20);

  const [activeActId, setActiveActId] = useState<AtlasActId>("act-01");
  const activeActIdRef = useRef<AtlasActId>("act-01");
  activeActIdRef.current = activeActId;

  const [hudInteractive, setHudInteractive] = useState(true);
  const [rulerVisible, setRulerVisible] = useState(false);
  const [headerElevated, setHeaderElevated] = useState(false);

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

  const act2SpotlightProject = useMemo(
    () => getProjectById(act2SpotlightId) ?? PROJECTS[0],
    [act2SpotlightId]
  );

  const activeTetherCoords = useMemo(() => {
    if (activeActId !== "act-02") return null;
    const targetProj = hoveredProject ?? act2SpotlightProject;
    return targetProj.coordinates;
  }, [activeActId, hoveredProject, act2SpotlightProject]);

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

  const anyModalOpen = drawerOpen || cmdkOpen || Boolean(selectedProject) || aboutOpen;
  useEffect(() => {
    if (typeof document === "undefined" || !anyModalOpen) return undefined;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prevOverflow;
    };
  }, [anyModalOpen]);

  // Zero-re-render 60 FPS Scroll Choreography Controller
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const isReducedMotion = () =>
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const readRawProgress = (): number => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const viewH = Math.max(1, window.innerHeight || 900);
      const rawDocH = document.documentElement?.scrollHeight || 0;
      const docH = rawDocH > viewH + 20 ? rawDocH : viewH * 5;
      return clamp01(scrollY / Math.max(1, docH - viewH));
    };

    let targetProgress = readRawProgress();
    let currentProgress = targetProgress;
    let rafId = 0;
    let prevMs: number | null = null;
    let lastActId: AtlasActId = "act-01";
    let lastInteractive = true;
    let lastRulerVisible = false;
    let lastElevated = false;

    const applySnapshot = (p: number) => {
      const snap = computeScrollChoreography(p);
      stagePoseRef.current = snap.stagePose;

      const isDesktop = (window.innerWidth || 1280) >= 1024;
      if (leftHudRef.current) {
        leftHudRef.current.style.opacity = isDesktop ? snap.hud.leftAlpha.toFixed(3) : "";
        leftHudRef.current.style.transform = isDesktop
          ? `translate3d(${snap.hud.leftOffsetX.toFixed(1)}px, 0, 0)`
          : "";
      }
      if (rightHudRef.current) {
        rightHudRef.current.style.opacity = isDesktop ? snap.hud.rightAlpha.toFixed(3) : "";
        rightHudRef.current.style.transform = isDesktop
          ? `translate3d(${snap.hud.rightOffsetX.toFixed(1)}px, 0, 0)`
          : "";
      }
      if (dockHudRef.current) {
        dockHudRef.current.style.opacity = isDesktop ? snap.hud.dockAlpha.toFixed(3) : "";
        dockHudRef.current.style.transform = isDesktop
          ? `translate3d(0, ${snap.hud.dockOffsetY.toFixed(1)}px, 0)`
          : "";
      }
      if (scrollCueRef.current) {
        scrollCueRef.current.style.opacity = isDesktop ? snap.hud.cueAlpha.toFixed(3) : "";
        scrollCueRef.current.style.pointerEvents =
          isDesktop && snap.hud.cueAlpha > 0.15 ? "auto" : "none";
      }
      if (rulerBarRef.current) {
        rulerBarRef.current.style.transform = `scaleY(${snap.progress.toFixed(4)})`;
      }
      if (rulerBeadRef.current && rulerBarRef.current?.parentElement) {
        const trackH = rulerBarRef.current.parentElement.clientHeight || 136;
        const beadY = snap.progress * Math.max(0, trackH - 8);
        rulerBeadRef.current.style.transform = `translate3d(-50%, ${beadY.toFixed(1)}px, 0)`;
      }

      if (snap.activeActId !== lastActId) {
        lastActId = snap.activeActId;
        setActiveActId(snap.activeActId);
      }
      const nextInteractive = !isDesktop || snap.hud.interactive;
      if (nextInteractive !== lastInteractive) {
        lastInteractive = nextInteractive;
        setHudInteractive(nextInteractive);
      }
      const nextRulerVisible = isDesktop && snap.hud.rulerVisible;
      if (nextRulerVisible !== lastRulerVisible) {
        lastRulerVisible = nextRulerVisible;
        setRulerVisible(nextRulerVisible);
      }
      if (snap.hud.headerElevated !== lastElevated) {
        lastElevated = snap.hud.headerElevated;
        setHeaderElevated(snap.hud.headerElevated);
      }
      syncTetherSvgDomRef.current();
    };

    const tick = (nowMs: number) => {
      rafId = 0;
      const dt =
        prevMs === null
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;

      const ease = 1 - Math.exp(-11.5 * dt);
      currentProgress += (targetProgress - currentProgress) * ease;
      if (Math.abs(targetProgress - currentProgress) < 0.0004) {
        currentProgress = targetProgress;
      }
      applySnapshot(currentProgress);

      if (Math.abs(targetProgress - currentProgress) >= 0.0004) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevMs = null;
      }
    };

    const onScrollOrResize = () => {
      targetProgress = readRawProgress();
      if (isJsdomEnv || isReducedMotion()) {
        currentProgress = targetProgress;
        applySnapshot(currentProgress);
        return;
      }
      if (!rafId) {
        prevMs = null;
        rafId = requestAnimationFrame(tick);
      }
    };

    applySnapshot(currentProgress);
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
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

  const syncTetherSvgDom = useCallback(() => {
    const svg = tetherSvgRef.current;
    const cardEl = act2CardAnchorRef.current;
    const pt = lastTetherPtRef.current;
    if (!svg || !cardEl || !pt || activeActIdRef.current !== "act-02" || !pt.visible) {
      if (svg) svg.style.opacity = "0";
      return;
    }
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 900;
    if (vw < 1024) {
      svg.style.opacity = "0";
      return;
    }

    const rect = cardEl.getBoundingClientRect();
    if (rect.width < 40 || rect.bottom < 120 || rect.top > vh - 100) {
      svg.style.opacity = "0";
      return;
    }

    const cardCenterY = rect.top + rect.height * 0.5;
    const distFromMid = Math.abs(cardCenterY - vh * 0.52) / (vh * 0.42);
    const scrollAlpha = clamp01(1 - Math.max(0, distFromMid - 0.35) / 0.65);
    const facingAlpha = clamp01((pt.facing - 0.05) / 0.28);
    const alpha = scrollAlpha * facingAlpha;

    if (alpha < 0.03 || pt.x <= rect.right + 28) {
      svg.style.opacity = "0";
      return;
    }

    const ax = rect.right - 2;
    const ay = rect.top + Math.min(rect.height * 0.46, 210);
    const spanX = pt.x - ax;
    const arcLift = Math.min(62, Math.max(18, spanX * 0.12));
    const cx1 = ax + spanX * 0.36;
    const cy1 = ay - arcLift;
    const cx2 = pt.x - spanX * 0.26;
    const cy2 = pt.y - arcLift * 0.52;
    const pathD = `M ${ax.toFixed(1)} ${ay.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;

    tetherGlowPathRef.current?.setAttribute("d", pathD);
    tetherMainPathRef.current?.setAttribute("d", pathD);
    tetherOriginDotRef.current?.setAttribute("cx", ax.toFixed(1));
    tetherOriginDotRef.current?.setAttribute("cy", ay.toFixed(1));
    tetherTargetDotRef.current?.setAttribute("cx", pt.x.toFixed(1));
    tetherTargetDotRef.current?.setAttribute("cy", pt.y.toFixed(1));
    tetherTargetRingRef.current?.setAttribute("cx", pt.x.toFixed(1));
    tetherTargetRingRef.current?.setAttribute("cy", pt.y.toFixed(1));
    svg.style.opacity = alpha.toFixed(3);
  }, []);

  const syncTetherSvgDomRef = useRef(syncTetherSvgDom);
  syncTetherSvgDomRef.current = syncTetherSvgDom;

  // Orient globe smoothly to the spotlighted flagship city (+11 deg camera-facing yaw bias for +1.14 right-shifted globe)
  useEffect(() => {
    if (activeActId === "act-02") {
      flyToCoordinates(
        act2SpotlightProject.coordinates.lat,
        act2SpotlightProject.coordinates.lng + 11,
        false
      );
    } else if (tetherSvgRef.current) {
      tetherSvgRef.current.style.opacity = "0";
    }
  }, [activeActId, act2SpotlightProject, flyToCoordinates]);

  const handleTetherProject = useCallback(
    (pt: LivingTetherProjection) => {
      lastTetherPtRef.current = pt;
      syncTetherSvgDom();
    },
    [syncTetherSvgDom]
  );

  const handleFocusAct2Project = useCallback(
    (project: ProjectItem) => {
      setAct2SpotlightId(project.id);
      setUserHubId(project.regionHub);
      flyToCoordinates(project.coordinates.lat, project.coordinates.lng + 11, true);
    },
    [flyToCoordinates]
  );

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

  const scrollToTopAction = useCallback((force = false) => {
    if (typeof window === "undefined") return;
    const currentY = window.scrollY || window.pageYOffset || 0;
    if (!force && currentY <= 1) return;
    const behavior = getPreferredScrollBehavior();
    try {
      window.scrollTo({ top: 0, behavior });
    } catch {
      window.scrollTo(0, 0);
    }
  }, []);

  const handleResetAtlas = useCallback(() => {
    setSelectedProject(null);
    setPinnedProject(null);
    setHoveredProject(null);
    setHoveredHubId(null);
    setUserHubId(null);
    flyToCoordinates(14, 115, true);
    scrollToTopAction(false);
  }, [flyToCoordinates, scrollToTopAction]);

  const handleJumpToAct = useCallback(
    (act: AtlasActMeta) => {
      if (typeof window === "undefined") return;
      if (act.id === "act-01") {
        scrollToTopAction(true);
        return;
      }
      const behavior = getPreferredScrollBehavior();
      const isDesktop = (window.innerWidth || 1280) >= 1024;
      const sectionEl = document.querySelector(
        `[data-scroll-act="${act.id}"]`
      ) as HTMLElement | null;

      if (sectionEl && !isJsdomEnv) {
        const rect = sectionEl.getBoundingClientRect();
        if (rect.height > 20) {
          const currentY = window.scrollY || window.pageYOffset || 0;
          const mobileHeaderOffset = isDesktop ? 0 : 68;
          const exactTop = Math.max(0, Math.round(rect.top + currentY - mobileHeaderOffset));
          try {
            window.scrollTo({ top: exactTop, behavior });
          } catch {
            window.scrollTo(0, exactTop);
          }
          return;
        }
      }

      const viewH = Math.max(1, window.innerHeight || 900);
      const rawDocH = document.documentElement?.scrollHeight || 0;
      const docH = rawDocH > viewH + 20 ? rawDocH : viewH * 5;
      const targetTop = Math.round(act.anchorProgress * Math.max(1, docH - viewH));
      try {
        window.scrollTo({ top: targetTop, behavior });
      } catch {
        window.scrollTo(0, targetTop);
      }
    },
    [scrollToTopAction]
  );

  const handleOpenCategory = useCallback((category: "All" | ProjectCategory) => {
    setDrawerCategory(category);
    setDrawerMounted(true);
    setDrawerOpen(true);
  }, []);

  const handleOpenAbout = useCallback(() => {
    setAboutMounted(true);
    setAboutOpen(true);
  }, []);

  const handleOpenCommandPalette = useCallback(() => {
    setCmdkMounted(true);
    setCmdkOpen(true);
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
      className="atlas-rice-paper relative min-h-screen w-full overflow-x-clip bg-[var(--atlas-bg)] text-[var(--atlas-ink)]"
    >
      {/* Top-Right Edge-Pinned Museum Sumi-e Maple Canopy & Scroll-Coupled Drifting Maple Leaves */}
      <SumiInkBranch />

      {/* Act 02 Golden Calligraphic Meridian Tether linking Flagship Handscroll Card to 3D Globe Node */}
      <svg
        ref={tetherSvgRef}
        data-act2-tether
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 z-[25] hidden h-full w-full transition-opacity duration-200 lg:block"
      >
        <path
          ref={tetherGlowPathRef}
          fill="none"
          stroke="var(--atlas-gold-wash)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          ref={tetherMainPathRef}
          fill="none"
          stroke="var(--atlas-gold)"
          strokeWidth="1.25"
          strokeDasharray="5 4"
          strokeLinecap="round"
          className="atlas-tether-flow"
        />
        <circle
          ref={tetherOriginDotRef}
          r="3.2"
          fill="var(--atlas-surface-solid)"
          stroke="var(--atlas-gold)"
          strokeWidth="1.5"
        />
        <circle
          ref={tetherTargetRingRef}
          r="8.5"
          fill="var(--atlas-gold-wash)"
          stroke="var(--atlas-gold)"
          strokeWidth="1"
        />
        <circle
          ref={tetherTargetDotRef}
          r="3"
          fill="var(--atlas-cobalt)"
        />
      </svg>

      {/* Persistent Gallery Header */}
      <div
        className={`sticky top-0 z-40 w-full transition-colors duration-300 lg:fixed lg:inset-x-0 lg:top-0 ${
          headerElevated ? "bg-[var(--atlas-bg)]/80 backdrop-blur-md" : ""
        }`}
      >
        <TopNav
          paperTone={paperTone}
          activeActId={activeActId}
          onTogglePaperTone={() =>
            setPaperTone((prev) => (prev === "rice" ? "ivory" : "rice"))
          }
          onResetAtlas={handleResetAtlas}
          onOpenCategory={handleOpenCategory}
          onOpenAbout={handleOpenAbout}
          onOpenCommandPalette={handleOpenCommandPalette}
        />
      </div>

      {/* Right-Edge Archival Vermilion Scroll Ruler */}
      <AtlasScrollRuler
        activeActId={activeActId}
        visible={rulerVisible}
        onSelectAct={handleJumpToAct}
        progressBarRef={rulerBarRef}
        sealBeadRef={rulerBeadRef}
      />

      {/* ── STICKY MONUMENTAL WEBGL STAGE + ACT 01 FIRST-FOLD HUD ── */}
      <section
        id="atlas-act-01"
        data-living-stage
        data-scroll-act="act-01"
        data-hud-interactive={hudInteractive ? "true" : "false"}
        aria-label="Living Particle Atlas Showcase"
        className="relative flex min-h-[calc(100vh-66px)] w-full flex-col justify-between lg:sticky lg:top-0 lg:z-10 lg:h-screen lg:min-h-screen lg:overflow-hidden"
      >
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
                stagePoseRef={stagePoseRef}
                tetherTarget={activeTetherCoords}
                onTetherProject={handleTetherProject}
                onSelectHub={handleSelectHub}
                onHoverHub={setHoveredHubId}
                onTelemetryUpdate={handleTelemetryUpdate}
                onLoadStateChange={handleAtlasLoadState}
                className="relative z-10 h-full w-full"
              />
            </Suspense>
          </div>

          {/* Left Editorial Identity + Edge-Pinned Overview & Core Services */}
          <div
            ref={leftHudRef}
            data-first-fold-hud="left"
            aria-hidden={!hudInteractive}
            inert={!hudInteractive}
            className={`order-1 will-change-transform lg:absolute lg:top-[clamp(4.1rem,7.2vh,6.0rem)] lg:left-[clamp(1.1rem,2.4vw,2.75rem)] lg:z-20 ${
              hudInteractive ? "lg:pointer-events-auto" : "lg:pointer-events-none"
            }`}
          >
            <LeftAtlasPanel
              activeProjectId={activeProject?.id ?? selectedProject?.id ?? null}
              onHoverProject={handleHoverProject}
              onSelectProject={handleSelectProject}
            />
          </div>

          {/* Right Edge-Pinned Card: Visitor IP Weather -> Hub Monument -> Project Feature Sumi-e Painting */}
          <div
            ref={rightHudRef}
            data-first-fold-hud="right"
            aria-hidden={!hudInteractive}
            inert={!hudInteractive}
            className={`order-3 will-change-transform lg:absolute lg:top-[44%] lg:right-[clamp(1.1rem,2.4vw,2.75rem)] lg:z-20 ${
              hudInteractive ? "lg:pointer-events-auto" : "lg:pointer-events-none"
            }`}
          >
            <RegionWeatherCard
              visitorWeather={visitorWeather}
              activeHub={activeHub}
              activeProject={activeProject}
              onSelectProject={handleSelectProject}
              onResetToVisitorWeather={handleResetToVisitorWeather}
              onOpenArchive={() => handleOpenCategory("All")}
            />
          </div>

          {/* First-Fold Hairline Scroll Invitation */}
          <div aria-hidden={!hudInteractive} inert={!hudInteractive}>
            <FirstFoldScrollCue
              cueRef={scrollCueRef}
              onScrollNext={() => handleJumpToAct(ATLAS_ACTS[1])}
            />
          </div>
        </div>

        {/* Bottom Control Dock */}
        <div
          ref={dockHudRef}
          data-first-fold-hud="dock"
          aria-hidden={!hudInteractive}
          inert={!hudInteractive}
          className={`relative z-30 mt-auto w-full shrink-0 will-change-transform ${
            hudInteractive ? "pointer-events-auto" : "lg:pointer-events-none"
          }`}
        >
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
        </div>
      </section>

      {/* ── ACTS 02–05: SCROLL-DRIVEN RICE-PAPER CHAPTER TRACK OVER STICKY GLOBE ── */}
      <AtlasStageChapters
        activeHubId={hoveredHubId ?? userHubId ?? "tokyo"}
        act2SpotlightId={act2SpotlightId}
        act2CardAnchorRef={act2CardAnchorRef}
        onFocusAct2Project={handleFocusAct2Project}
        onSelectProject={handleSelectProject}
        onHoverProject={handleHoverProject}
        onSelectHub={handleSelectHub}
        onOpenCategory={handleOpenCategory}
        onOpenAbout={handleOpenAbout}
        onOpenCommandPalette={handleOpenCommandPalette}
        onReturnToTop={() => {
          handleResetAtlas();
          scrollToTopAction(true);
        }}
      />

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
