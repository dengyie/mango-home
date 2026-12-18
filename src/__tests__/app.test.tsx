import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "../pages/HomePage";
import {
  buildArcData,
  buildArcPulseData,
  buildBaseLandTextureData,
  buildCalligraphyCurveLines,
  buildInkCalligraphySplashes,
  buildInkCloudMistParticles,
  buildInkLandParticles,
  buildProceduralBaseLandGrid,
  buildOceanCurrentParticles,
  buildOceanCurrentRibbons,
  buildRouteARidgeStrokes,
  buildRouteASumiParticles,
  buildSumiWashParticles,
  buildWeatherParticles,
  computeTargetRotation,
  latLngToVector3,
} from "../components/globe/globeGeo";
import {
  buildPalmateMaplePoly,
  generateSumiBranchGraph,
} from "../components/atlas/sumiBranchEngine";
import { deformPolygon } from "../components/atlas/sumiWatercolorCore";
import { getSumiArtUrl } from "../components/atlas/RegionWeatherCard";
import { getProjectArtKind } from "../components/atlas/sumiScenePainter";
import { mapWmoWeatherCode, resolveCityLandmark } from "../lib/visitorWeather";
import { CORE_SERVICES, PROJECTS, REGION_HUBS, resolveSemanticPinColor } from "../data/projects";
import { ATLAS_ACTS, computeScrollChoreography } from "../lib/scrollChoreography";

describe("Living Particle Atlas Phase 1 First-Fold & Sumi-e Theme", () => {
  beforeEach(() => {
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    document.documentElement.style.overflow = "";
  });
  it("generates compact gnarly Sumi-e Maple branch graph with opposite twigs, palmate 5/7-lobed leaves, and safe clearance", () => {
    const graph = generateSumiBranchGraph(400, 320, 202629);
    const allGroups = [
      graph.backGroup,
      graph.trunkGroup,
      graph.midLimbGroup,
      graph.dropShootGroup,
    ];
    for (const grp of allGroups) {
      expect(grp.chains.length).toBeGreaterThan(0);
    }

    const allChains = allGroups.flatMap((g) => g.chains);
    const maxDepth = Math.max(...allChains.map((c) => c.depth));
    expect(maxDepth).toBeGreaterThanOrEqual(2);

    for (const ch of allChains) {
      expect(ch.pts.length).toBe(ch.widths.length);
      for (const [x, y] of ch.pts) {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
      }
      const postCollarStart = Math.max(1, Math.floor(ch.widths.length * 0.14));
      for (let i = postCollarStart + 1; i < ch.widths.length; i += 1) {
        expect(ch.widths[i]).toBeLessThanOrEqual(ch.widths[i - 1] + 0.001);
      }
    }

    // Main foreground bough respects top-right (⌘K) clearance & stays clear of Earth on the left
    const primaryBough = graph.trunkGroup.chains[0];
    for (const [x, y] of primaryBough.pts) {
      if (x < 370) {
        expect(y).toBeGreaterThanOrEqual(54);
      }
      expect(x).toBeGreaterThanOrEqual(40);
    }

    const allLeaves = allGroups.flatMap((g) => g.leaves);
    const totalMoss = allGroups.reduce((acc, g) => acc + g.mossDots.length, 0);
    expect(allLeaves.length).toBeGreaterThanOrEqual(30);
    expect(totalMoss).toBeGreaterThanOrEqual(10);

    // Every leaf must be a botanical 5- or 7-lobed maple leaf with ink + autumn wash mix
    for (const leaf of allLeaves) {
      expect(leaf.lobes === 5 || leaf.lobes === 7).toBe(true);
      expect(leaf.petioleLen).toBeGreaterThan(0);
    }
    expect(allLeaves.some((l) => l.kind.startsWith("maple-"))).toBe(true);
    expect(allLeaves.some((l) => l.kind.startsWith("ink-"))).toBe(true);

    // Botanical polygon & Tyler Hobbs watercolor deformation invariants
    const leafPoly5 = buildPalmateMaplePoly(100, 100, 26, -Math.PI / 2, 5, 0.9, 101);
    const leafPoly7 = buildPalmateMaplePoly(100, 100, 28, -Math.PI / 2, 7, 0.9, 202);
    expect(leafPoly5.length).toBeGreaterThan(25);
    expect(leafPoly7.length).toBeGreaterThan(35);

    let rState = 777;
    const deformed = deformPolygon(leafPoly5, 1.5, 2, () => {
      rState = (rState * 16807) % 2147483647;
      return rState / 2147483647;
    });
    expect(deformed.length).toBeGreaterThanOrEqual(leafPoly5.length);
    expect(deformed.length).toBeLessThanOrEqual(220);
  });

  it("maps WMO codes, global cities including Paris/Tokyo, and all 16 projects to Sumi-e themes", () => {
    expect(mapWmoWeatherCode(0)).toEqual({
      weatherKind: "breeze",
      labelEn: "Clear",
      labelZh: "晴朗",
    });
    expect(mapWmoWeatherCode(63).weatherKind).toBe("rain");
    expect(mapWmoWeatherCode(45).weatherKind).toBe("mist");

    expect(resolveCityLandmark("Tokyo", "JP")).toBe("tokyo");
    expect(resolveCityLandmark("Paris", "FR")).toBe("paris");
    expect(resolveCityLandmark("Shanghai", "CN")).toBe("shanghai");
    expect(resolveCityLandmark("Singapore", "SG")).toBe("singapore");
    expect(resolveCityLandmark("Zurich", "CH")).toBe("shanshui");

    const validKinds = new Set([
      "gateway",
      "mail",
      "lighthouse",
      "mesh",
      "agents",
      "companion",
      "studio",
      "vault",
    ]);
    for (const proj of PROJECTS) {
      const artKind = getProjectArtKind(proj.id);
      expect(validKinds.has(artKind)).toBe(true);
      expect(
        getSumiArtUrl({
          mode: "project",
          artKind,
          pinColor: proj.pinColor,
        })
      ).toBe(`/sumi-art/project-${artKind}.webp`);
    }
    expect(
      getSumiArtUrl({ mode: "hub", landmark: "tokyo", weatherKind: "cloudy" })
    ).toBe("/sumi-art/landmark-tokyo.webp");
    expect(
      getSumiArtUrl({ mode: "visitor", landmark: "paris", weatherKind: "breeze" })
    ).toBe("/sumi-art/landmark-paris.webp");
    expect(
      getSumiArtUrl({ mode: "visitor", landmark: "singapore", weatherKind: "rain" })
    ).toBe("/sumi-art/landmark-singapore.webp");
  });

  it("keeps Earth sumi-e particles strictly monochrome/ivory while generating bounded calligraphy curves and arc pulses", () => {
    const shanghai = { lat: 31.2304, lng: 121.4737 };
    const vec = latLngToVector3(shanghai.lat, shanghai.lng, 1);
    const { rotX, rotY } = computeTargetRotation(shanghai.lat, shanghai.lng);
    const aligned = vec.clone().applyEuler(new THREE.Euler(rotX, rotY, 0, "XYZ"));
    expect(aligned.x).toBeCloseTo(0, 4);
    expect(aligned.y).toBeCloseTo(0, 4);
    expect(aligned.z).toBeCloseTo(1, 4);

    const wash = buildSumiWashParticles(500, 1.18);
    expect(wash.count).toBe(500);
    for (let i = 0; i < wash.count; i += 1) {
      expect(Math.abs(wash.colors[i * 3] - wash.colors[i * 3 + 2])).toBeLessThan(0.02);
    }

    const land = buildInkLandParticles(1500, 1.18);
    expect(land.count).toBe(1500);
    for (let i = 0; i < land.count; i += 1) {
      const rCol = land.colors[i * 3];
      const bCol = land.colors[i * 3 + 2];
      expect(rCol).toBeGreaterThanOrEqual(bCol);
      expect(Math.abs(rCol - bCol)).toBeLessThan(0.08);
      const rad = Math.hypot(
        land.positions[i * 3],
        land.positions[i * 3 + 1],
        land.positions[i * 3 + 2]
      );
      expect(rad).toBeLessThanOrEqual(1.18 * 1.065);
    }

    const radius = 1.18;
    const splash = buildInkCalligraphySplashes(400, radius);
    expect(splash.count).toBe(400);
    expect(splash.tangents.length).toBe(400 * 3);
    for (let i = 0; i < splash.count; i += 1) {
      const d = Math.hypot(
        splash.positions[i * 3],
        splash.positions[i * 3 + 1],
        splash.positions[i * 3 + 2]
      );
      expect(d).toBeLessThan(radius * 1.65);
    }

    const curveLines = buildCalligraphyCurveLines(radius);
    expect(curveLines.length).toBe(5);
    expect(curveLines[0].length).toBeGreaterThan(20);

    const mist = buildInkCloudMistParticles(400, radius);
    expect(mist.count).toBe(400);

    const weather = buildWeatherParticles(300, radius);
    expect(weather.count).toBe(300);

    const arcs = buildArcData(PROJECTS, radius);
    expect(arcs.length).toBeGreaterThan(0);
    const pulses = buildArcPulseData(arcs, 2);
    expect(pulses.count).toBe(arcs.length * 2);

    // Semantic pin health invariant: all healthy hubs/projects are cobalt blue; degraded/offline turn vermilion
    for (const hub of REGION_HUBS) {
      expect(hub.pinColor).toBe("cobalt");
      expect(resolveSemanticPinColor(hub.pinColor, hub.health ?? "healthy")).toBe("cobalt");
    }
    for (const proj of PROJECTS) {
      expect(proj.pinColor).toBe("cobalt");
      expect(resolveSemanticPinColor(proj.pinColor, proj.health ?? "healthy")).toBe("cobalt");
    }
    expect(resolveSemanticPinColor("cobalt", "degraded")).toBe("vermilion");
    expect(resolveSemanticPinColor("cobalt", "offline")).toBe("vermilion");

    // Procedural 240x120 base landmass grid invariant: recognizable smoothed continents on Frame 0
    const baseGrid = buildProceduralBaseLandGrid();
    expect(baseGrid.length).toBe(240 * 120);
    const australiaCell = baseGrid[76 * 240 + 210]; // Australia interior ~ (-25S, 135E)
    const pacificCell = baseGrid[60 * 240 + 26]; // Central Pacific ~ (0, -140W)
    expect(australiaCell).toBeGreaterThan(120);
    expect(pacificCell).toBeLessThan(20);
    expect(buildBaseLandTextureData().length).toBe(240 * 120 * 4);

    // Route A v5 live Sumi-e invariants: zero-crossing 13-station curved 3D mountain streamlines & pure dark Dian-Tai dots
    const ridgeStrokes = buildRouteARidgeStrokes(240, radius);
    expect(ridgeStrokes.count).toBeGreaterThanOrEqual(120);
    expect(ridgeStrokes.stationsPerStroke).toBe(13);
    for (let i = 0; i < ridgeStrokes.count; i += 19) {
      const rAnchor = Math.hypot(
        ridgeStrokes.anchors[i * 3],
        ridgeStrokes.anchors[i * 3 + 1],
        ridgeStrokes.anchors[i * 3 + 2]
      );
      expect(rAnchor).toBeGreaterThan(radius * 1.001);
      expect(rAnchor).toBeLessThanOrEqual(radius * 1.08);
      const nDotT =
        ridgeStrokes.normals[i * 3] * ridgeStrokes.tangents[i * 3] +
        ridgeStrokes.normals[i * 3 + 1] * ridgeStrokes.tangents[i * 3 + 1] +
        ridgeStrokes.normals[i * 3 + 2] * ridgeStrokes.tangents[i * 3 + 2];
      expect(Math.abs(nDotT)).toBeLessThan(1e-3);
    }

    const ridgeStrokesCheck = buildRouteARidgeStrokes(240, radius);
    expect(ridgeStrokesCheck.count).toBeGreaterThanOrEqual(120);

    const sumiParts = buildRouteASumiParticles(4600, radius);
    expect(sumiParts.count).toBe(4600);
    const oceanRibbons = buildOceanCurrentRibbons(200, radius);
    expect(oceanRibbons.count).toBe(200);
    for (let i = 0; i < sumiParts.count; i += 31) {
      const rP = Math.hypot(
        sumiParts.positions[i * 3],
        sumiParts.positions[i * 3 + 1],
        sumiParts.positions[i * 3 + 2]
      );
      expect(rP).toBeGreaterThan(radius * 1.001);
      expect(rP).toBeLessThanOrEqual(radius * 1.14);
      const pr = sumiParts.colors[i * 3];
      const pg = sumiParts.colors[i * 3 + 1];
      const pb = sumiParts.colors[i * 3 + 2];
      // Strict Song-Dynasty warm pine-soot / tea-umber / golden-ivory law: R >= G >= B (zero green or cyan!)
      expect(pr).toBeGreaterThanOrEqual(pg - 1e-4);
      expect(pg).toBeGreaterThanOrEqual(pb - 1e-4);
      if (sumiParts.kinds[i] > 2.5) {
        // Interior foothill warm tea-sumi stipple
        expect(pr).toBeLessThanOrEqual(0.46);
      } else if (sumiParts.kinds[i] > 1.5) {
        // Ascending golden-ivory city embers
        expect(pr).toBeGreaterThan(pb + 0.15);
      } else {
        expect(pr).toBeLessThanOrEqual(0.31);
        expect(Math.abs(pr - pb)).toBeLessThan(0.03);
      }
    }

    const oceanParts = buildOceanCurrentParticles(400, 3, radius);
    expect(oceanParts.count).toBe(1200);
    for (let i = 0; i < oceanParts.count; i += 47) {
      const rO = Math.hypot(
        oceanParts.p0s[i * 3],
        oceanParts.p0s[i * 3 + 1],
        oceanParts.p0s[i * 3 + 2]
      );
      expect(rO).toBeCloseTo(radius * 1.0068, 3);
    }
  });

  it("renders pure first-fold stage, dual-mode Sumi-e Weather/Project card, and privacy-safe live visitor weather", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) => {
        const s = String(url);
        if (s.includes("geojs.io")) {
          return {
            ok: true,
            json: async () => ({
              ip: "203.0.113.42",
              city: "Hangzhou",
              country_code: "CN",
              latitude: "30.2741",
              longitude: "120.1551",
            }),
          } as Response;
        }
        return {
          ok: true,
          json: async () => ({
            current: {
              temperature_2m: 22.4,
              relative_humidity_2m: 68,
              weather_code: 45,
              wind_speed_10m: 9.2,
            },
            daily: {
              temperature_2m_max: [25.2],
              temperature_2m_min: [16.1],
            },
          }),
        } as Response;
      })
    );

    render(<HomePage />);

    expect(screen.getByText("MANGO")).toBeInTheDocument();
    expect(screen.getByText("LIVING")).toBeInTheDocument();
    expect(screen.getByText("PARTICLE ATLAS.")).toBeInTheDocument();

    expect(document.querySelector("[data-sumi-earth-backdrop]")).toBeTruthy();
    expect(document.querySelector("[data-sumi-earth-underpaint]")).toHaveAttribute(
      "src",
      "/sumi-art/earth-backdrop.webp"
    );

    expect(document.querySelector("[data-sumi-ink-branch]")).toBeTruthy();
    expect(document.querySelector("[data-sumi-branch-art]")).toHaveAttribute(
      "src",
      "/sumi-art/maple-branch.webp"
    );
    expect(document.querySelector("[data-sumi-branch-canvas]")).toBeTruthy();
    expect(document.querySelectorAll("[data-matrix-card]").length).toBe(0);

    const overview = document.querySelector("[data-overview-card]") as HTMLElement;
    expect(overview).toBeTruthy();
    expect(within(overview).getByText(String(PROJECTS.length))).toBeInTheDocument();
    expect(within(overview).getByText(String(REGION_HUBS.length))).toBeInTheDocument();

    const coreCard = document.querySelector("[data-core-services-card]") as HTMLElement;
    expect(coreCard).toBeTruthy();
    for (const svc of CORE_SERVICES) {
      expect(within(coreCard).getByText(svc.name)).toBeInTheDocument();
    }

    const weatherCard = document.querySelector("[data-region-weather-card]") as HTMLElement;
    expect(weatherCard).toBeTruthy();
    expect(weatherCard).toHaveAttribute("data-card-mode", "visitor");
    expect(weatherCard.querySelector("[data-sumi-card-art]")).toHaveAttribute(
      "src",
      "/sumi-art/landmark-tokyo.webp"
    );
    expect(weatherCard.querySelector("[data-sumi-card-canvas]")).toBeTruthy();

    // Wait for mocked live GeoJS + Open-Meteo weather update (never exposes raw IP)
    await waitFor(() => {
      expect(within(weatherCard).getByText("HANGZHOU")).toBeInTheDocument();
    });
    expect(within(weatherCard).getByText("22°C")).toBeInTheDocument();
    expect(weatherCard.textContent).not.toContain("203.0.113.42");

    // Hover a core service -> card switches dynamically to Sumi-e Project artwork mode
    const lighthouseRow = document.querySelector('[data-core-service-row="little-lighthouse"]') as HTMLElement;
    fireEvent.mouseEnter(lighthouseRow);
    expect(weatherCard).toHaveAttribute("data-card-mode", "project");
    expect(within(weatherCard).getByText("个人技术博客")).toBeInTheDocument();

    // Unhover -> returns cleanly to visitor live weather
    fireEvent.mouseLeave(lighthouseRow);
    expect(weatherCard).toHaveAttribute("data-card-mode", "visitor");

    // Click -> pins project card + opens detail modal; clicking ↺ resets card to visitor mode
    fireEvent.click(lighthouseRow);
    expect(weatherCard).toHaveAttribute("data-card-mode", "project");
    fireEvent.keyDown(window, { key: "Escape" });

    fireEvent.click(within(weatherCard).getByLabelText("Return to local weather"));
    expect(weatherCard).toHaveAttribute("data-card-mode", "visitor");

    await waitFor(
      () => {
        expect(document.querySelector("[data-living-scene]")).toBeTruthy();
      },
      { timeout: 4000 }
    );
  });

  it("toggles SegmentedControl rotation mode, default-on connections, ambiance, and Ctrl+K palette", async () => {
    render(<HomePage />);

    const weatherBtn = document.querySelector("[data-toggle-weather]") as HTMLElement;
    const connBtn = document.querySelector("[data-toggle-connections]") as HTMLElement;
    const mistBtn = document.querySelector("[data-toggle-inkmist]") as HTMLElement;
    const autoBtn = document.querySelector('[data-toggle-autorotate="auto"]') as HTMLElement;
    const manualBtn = document.querySelector('[data-toggle-autorotate="manual"]') as HTMLElement;
    const ambianceBtn = document.querySelector("[data-toggle-ambiance]") as HTMLElement;

    expect(weatherBtn).toHaveAttribute("aria-pressed", "true");
    expect(connBtn).toHaveAttribute("aria-pressed", "true");
    expect(mistBtn).toHaveAttribute("aria-pressed", "true");
    expect(autoBtn).toHaveAttribute("aria-checked", "true");
    expect(manualBtn).toHaveAttribute("aria-checked", "false");
    expect(ambianceBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(weatherBtn);
    fireEvent.click(connBtn);
    fireEvent.click(mistBtn);
    fireEvent.click(manualBtn);
    fireEvent.click(ambianceBtn);

    expect(weatherBtn).toHaveAttribute("aria-pressed", "false");
    expect(connBtn).toHaveAttribute("aria-pressed", "false");
    expect(mistBtn).toHaveAttribute("aria-pressed", "false");
    expect(manualBtn).toHaveAttribute("aria-checked", "true");
    expect(manualBtn).toHaveAttribute("aria-pressed", "true");
    expect(ambianceBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const palette = await waitFor(() => {
      const el = document.querySelector("[data-command-palette]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });

    fireEvent.change(within(palette).getByLabelText("Command Palette Search Input"), {
      target: { value: "Frankfurt" },
    });
    const oneMailBtn = document.querySelector('[data-palette-item="one-mail"]') as HTMLElement;
    expect(oneMailBtn).toBeTruthy();
    fireEvent.click(oneMailBtn);

    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeNull();
    });

    const detailModal = await waitFor(() => {
      const el = document.querySelector("[data-project-detail-modal]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(within(detailModal).getByText("统一邮箱网站")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-project-detail-modal]")).toBeNull();
    });
  });

  it("opens All Projects Drawer with TopNav category sync and About modal", async () => {
    render(<HomePage />);

    fireEvent.click(document.querySelector('[data-nav-item="services"]') as HTMLElement);
    const drawer = await waitFor(() => {
      const el = document.querySelector("[data-all-projects-drawer]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(
      PROJECTS.filter((p) => p.category === "AI & API").length
    );

    fireEvent.click(drawer.querySelector('[data-drawer-category="Infra"]') as HTMLElement);
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(
      PROJECTS.filter((p) => p.category === "Infra").length
    );

    fireEvent.click(within(drawer).getByLabelText("Close archive drawer"));
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });

    fireEvent.click(document.querySelector('[data-nav-item="projects"]') as HTMLElement);
    const allDrawer = await waitFor(() => {
      const el = document.querySelector("[data-all-projects-drawer]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(allDrawer.querySelectorAll("[data-drawer-project]").length).toBe(PROJECTS.length);

    fireEvent.click(within(allDrawer).getByLabelText("Close archive drawer"));
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });

    fireEvent.click(document.querySelector("[data-open-about]") as HTMLElement);
    const aboutModal = await waitFor(() => {
      const el = document.querySelector("[data-about-modal]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(within(aboutModal).getByText(/Mango Studio/)).toBeInTheDocument();
  });

  it("computes continuous 5-act scroll choreography poses and staggered first-fold HUD edge exit", () => {
    const act1 = computeScrollChoreography(0);
    expect(act1.activeActId).toBe("act-01");
    expect(act1.stagePose).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleMultiplier: 1,
      arcBoost: 0,
      pillsAlpha: 1,
    });
    expect(act1.hud.leftAlpha).toBe(1);
    expect(act1.hud.rightAlpha).toBe(1);
    expect(act1.hud.dockAlpha).toBe(1);
    expect(act1.hud.cueAlpha).toBe(1);
    expect(act1.hud.interactive).toBe(true);

    const act2 = computeScrollChoreography(0.3);
    expect(act2.activeActId).toBe("act-02");
    expect(act2.stagePose.offsetX).toBeGreaterThan(1.0);
    expect(act2.stagePose.scaleMultiplier).toBeGreaterThan(1.2);
    expect(act2.hud.leftAlpha).toBe(0);
    expect(act2.hud.leftOffsetX).toBeLessThan(-25);
    expect(act2.hud.rightOffsetX).toBeGreaterThan(25);
    expect(act2.hud.dockOffsetY).toBeGreaterThan(20);
    expect(act2.hud.interactive).toBe(false);

    expect(ATLAS_ACTS.map((a) => a.anchorProgress)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(act1.hud.rulerVisible).toBe(false);
    expect(act2.hud.rulerVisible).toBe(true);

    const act3 = computeScrollChoreography(0.5);
    expect(act3.activeActId).toBe("act-03");
    expect(act3.stagePose.offsetY).toBeLessThan(-1.4);
    expect(act3.stagePose.scaleMultiplier).toBeGreaterThan(1.5);
    expect(act3.stagePose.arcBoost).toBeGreaterThan(0.65);
    expect(act3.stagePose.pillsAlpha).toBeLessThanOrEqual(0.35);

    const act4 = computeScrollChoreography(0.79);
    expect(act4.activeActId).toBe("act-04");
    expect(act4.stagePose.pillsAlpha).toBe(0);

    const act5 = computeScrollChoreography(0.96);
    expect(act5.activeActId).toBe("act-05");
    expect(act5.stagePose.scaleMultiplier).toBeLessThan(0.7);
    expect(act5.stagePose.offsetY).toBeGreaterThan(0.35);
  });

  it("drives sticky 5-act scroll ruler, HUD interactivity transitions, and vermilion seal return-to-top", async () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });

    render(<HomePage />);

    // P0 regression check: chapters track wrapper must stay pointer-events-none so globe drag & pills work in Acts 02-05
    const chaptersTrack = document.querySelector("[data-atlas-stage-chapters]") as HTMLElement;
    expect(chaptersTrack).toBeTruthy();
    expect(chaptersTrack.className).toContain("pointer-events-none");

    const ruler = document.querySelector("[data-atlas-scroll-ruler]") as HTMLElement;
    expect(ruler).toBeTruthy();
    expect(ruler.querySelectorAll("[data-ruler-act]").length).toBe(ATLAS_ACTS.length);
    expect(ruler).toHaveAttribute("data-ruler-visible", "false");
    expect(ruler.hasAttribute("inert")).toBe(true);
    expect(document.querySelector("[data-atlas-scroll-cue]")).toBeTruthy();

    const stage = document.querySelector("[data-living-stage]") as HTMLElement;
    const leftHud = document.querySelector('[data-first-fold-hud="left"]') as HTMLElement;
    const rightHud = document.querySelector('[data-first-fold-hud="right"]') as HTMLElement;
    const dockHud = document.querySelector('[data-first-fold-hud="dock"]') as HTMLElement;
    expect(stage).toHaveAttribute("data-hud-interactive", "true");
    expect(leftHud.hasAttribute("inert")).toBe(false);
    expect(rightHud.hasAttribute("inert")).toBe(false);
    expect(dockHud.hasAttribute("inert")).toBe(false);

    // Simulate scrolling into Act 03 (progress = 1800 / (900 * 4) = 0.50)
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 1800, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });

    expect(stage).toHaveAttribute("data-hud-interactive", "false");
    expect(leftHud.hasAttribute("inert")).toBe(true);
    expect(rightHud.hasAttribute("inert")).toBe(true);
    expect(dockHud.hasAttribute("inert")).toBe(true);
    expect(ruler).toHaveAttribute("data-ruler-visible", "true");
    expect(ruler.hasAttribute("inert")).toBe(false);
    expect(document.querySelector('[data-ruler-act="act-03"]')).toHaveAttribute(
      "aria-current",
      "step"
    );

    // Clicking the Act 05 Vermilion Seal rolls scroll back to top
    const sealBtn = document.querySelector("[data-vermilion-seal-top]") as HTMLElement;
    expect(sealBtn).toBeTruthy();
    fireEvent.click(sealBtn);
    expect(scrollToSpy).toHaveBeenCalled();

    // Returning to top restores first-fold HUD interactivity
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(stage).toHaveAttribute("data-hud-interactive", "true");
    expect(leftHud.hasAttribute("inert")).toBe(false);
    expect(rightHud.hasAttribute("inert")).toBe(false);
    expect(dockHud.hasAttribute("inert")).toBe(false);
    expect(ruler).toHaveAttribute("data-ruler-visible", "false");
    expect(document.querySelector('[data-ruler-act="act-01"]')).toHaveAttribute(
      "aria-current",
      "step"
    );

    await waitFor(() => {
      expect(document.querySelector("[data-living-scene]")).toBeTruthy();
    });
    scrollToSpy.mockRestore();
  });

  it("synchronizes TopNav active chapter highlight, Act 02 flagship handscroll, Act 03 hub routing strip, and Act 04/05 actions", async () => {
    Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });

    render(<HomePage />);

    // Golden meridian tether overlay stays pointer-events-none so globe drag is never obstructed
    const tetherSvg = document.querySelector("[data-act2-tether]") as SVGSVGElement;
    expect(tetherSvg).toBeTruthy();
    expect(tetherSvg.getAttribute("class") || "").toContain("pointer-events-none");

    // Act 02 flagship tabs switch spotlight system and artwork cleanly
    expect(document.querySelector('[data-act2-spotlight="mango-api"]')).toBeTruthy();
    const agentFleetTab = document.querySelector('[data-act2-anchor="agent-fleet"]') as HTMLElement;
    expect(agentFleetTab).toBeTruthy();
    fireEvent.click(agentFleetTab);
    expect(document.querySelector('[data-act2-spotlight="agent-fleet"]')).toBeTruthy();

    // Act 03 selecting Shanghai hub updates routed services strip to Shanghai projects
    const shanghaiHubBtn = document.querySelector('[data-act3-hub="shanghai"]') as HTMLElement;
    expect(shanghaiHubBtn).toBeTruthy();
    fireEvent.click(shanghaiHubBtn);
    expect(document.querySelector('[data-act3-hub-services="shanghai"]')).toBeTruthy();
    expect(document.querySelector('[data-act3-service-pill="mango-api"]')).toBeTruthy();

    // Scroll to Act 02 (progress = 900 / 3600 = 0.25) -> TopNav highlights PROJECTS & shows 02 · WORKS badge
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(document.querySelector('[data-nav-item="projects"]')).toHaveAttribute("aria-current", "true");
    expect(document.querySelector('[data-nav-act-badge="act-02"]')).toBeTruthy();

    // Act 05 colophon Quick Index button opens Command Palette
    fireEvent.click(document.querySelector("[data-colophon-cmdk]") as HTMLElement);
    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeTruthy();
    });
  });

  it("isolates Escape key across stacked AllProjectsDrawer, ProjectDetailModal, and CommandPaletteModal while locking scroll", async () => {
    render(<HomePage />);

    // Layer 1 (z-50): Open All Projects Drawer
    fireEvent.click(document.querySelector('[data-nav-item="projects"]') as HTMLElement);
    const drawer = await waitFor(() => {
      const el = document.querySelector("[data-all-projects-drawer]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(document.documentElement.style.overflow).toBe("hidden");

    // Layer 2 (z-60): Click DETAIL inside AllProjectsDrawer -> stacks ProjectDetailModal without losing drawer state
    const detailBtn = within(drawer).getAllByText("DETAIL")[0];
    fireEvent.click(detailBtn);
    await waitFor(() => {
      expect(document.querySelector("[data-project-detail-modal]")).toBeTruthy();
    });
    expect(document.querySelector("[data-all-projects-drawer]")).toBeTruthy();

    // Layer 3 (z-70): Press Ctrl+K -> stacks CommandPaletteModal on top
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeTruthy();
    });

    // Escape #1 closes ONLY CommandPaletteModal
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeNull();
    });
    expect(document.querySelector("[data-project-detail-modal]")).toBeTruthy();
    expect(document.querySelector("[data-all-projects-drawer]")).toBeTruthy();

    // Escape #2 closes ONLY ProjectDetailModal; AllProjectsDrawer remains open
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-project-detail-modal]")).toBeNull();
    });
    expect(document.querySelector("[data-all-projects-drawer]")).toBeTruthy();
    expect(document.documentElement.style.overflow).toBe("hidden");

    // Escape #3 closes AllProjectsDrawer and restores page scroll
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("caches loaded WebP artwork URLs across project re-hovers with zero opacity-0 flash and renders verified GitHub architecture highlights", async () => {
    render(<HomePage />);

    const svcA = CORE_SERVICES[0];
    const svcB = CORE_SERVICES[1];
    const rowA = document.querySelector(`[data-core-service-row="${svcA.id}"]`) as HTMLElement;
    const rowB = document.querySelector(`[data-core-service-row="${svcB.id}"]`) as HTMLElement;
    expect(rowA).toBeTruthy();
    expect(rowB).toBeTruthy();

    const artUrlA = getSumiArtUrl({
      mode: "project",
      artKind: getProjectArtKind(svcA.id),
      pinColor: "cobalt",
    });
    const artUrlB = getSumiArtUrl({
      mode: "project",
      artKind: getProjectArtKind(svcB.id),
      pinColor: "cobalt",
    });

    // First hover on svcA: inline style opacity starts at 0 until load event fires -> 0.96
    act(() => {
      fireEvent.mouseEnter(rowA);
    });
    const firstImg = document.querySelector(`img[src="${artUrlA}"]`) as HTMLImageElement;
    expect(firstImg).toBeTruthy();
    expect(firstImg.style.opacity).toBe("0");
    act(() => {
      fireEvent.load(firstImg);
    });
    expect(firstImg.style.opacity).toBe("0.96");

    // Hover away to svcB, then re-hover svcA -> cached URL renders at opacity 0.96 immediately on Frame 0
    act(() => {
      fireEvent.mouseEnter(rowB);
    });
    expect(document.querySelector(`img[src="${artUrlB}"]`)).toBeTruthy();

    act(() => {
      fireEvent.mouseEnter(rowA);
    });
    const rehoveredImg = document.querySelector(`img[src="${artUrlA}"]`) as HTMLImageElement;
    expect(rehoveredImg).toBeTruthy();
    expect(rehoveredImg.style.opacity).toBe("0.96");

    // Open Act 04 top-starred Open Lab pick (ZCodeHub ★169) -> verifies GitHub repo & architecture highlights
    const zcodePick = document.querySelector('[data-act4-lab-pick="zcode-hub"]') as HTMLElement;
    expect(zcodePick).toBeTruthy();
    fireEvent.click(zcodePick);
    const detailModal = await waitFor(() => {
      const el = document.querySelector("[data-project-detail-modal]") as HTMLElement | null;
      expect(el).toBeTruthy();
      return el!;
    });
    expect(detailModal.querySelector("[data-project-architecture]")).toBeTruthy();
    expect(within(detailModal).getAllByText(/169/).length).toBeGreaterThan(0);
  });
});
