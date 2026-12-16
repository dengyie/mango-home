import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HomePage } from "../pages/HomePage";
import {
  buildArcData,
  buildArcPulseData,
  buildCalligraphyCurveLines,
  buildInkCalligraphySplashes,
  buildInkCloudMistParticles,
  buildInkLandParticles,
  buildSumiWashParticles,
  buildWeatherParticles,
  computeTargetRotation,
  latLngToVector3,
} from "../components/globe/globeGeo";
import { CORE_SERVICES, PROJECTS, REGION_HUBS } from "../data/projects";

describe("Living Particle Atlas Phase 1 First-Fold & Sumi-e Theme", () => {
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
      expect(Math.abs(land.colors[i * 3] - land.colors[i * 3 + 2])).toBeLessThan(0.08);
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
  });

  it("renders pure first-fold stage with animated top-right branch, Overview, Core Services, Weather, and Dock (no below-fold matrix)", async () => {
    render(<HomePage />);

    expect(screen.getByText("MANGO")).toBeInTheDocument();
    expect(screen.getByText("LIVING")).toBeInTheDocument();
    expect(screen.getByText("PARTICLE ATLAS.")).toBeInTheDocument();

    expect(document.querySelector("[data-sumi-ink-branch]")).toBeTruthy();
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

    expect(document.querySelector("[data-region-weather-card]")).toBeTruthy();

    await waitFor(() => {
      expect(document.querySelector("[data-living-scene]")).toBeTruthy();
    });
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
    const palette = document.querySelector("[data-command-palette]") as HTMLElement;
    expect(palette).toBeTruthy();

    fireEvent.change(within(palette).getByLabelText("Command Palette Search Input"), {
      target: { value: "Frankfurt" },
    });
    const oneMailBtn = document.querySelector('[data-palette-item="one-mail"]') as HTMLElement;
    expect(oneMailBtn).toBeTruthy();
    fireEvent.click(oneMailBtn);

    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeNull();
    });

    const detailModal = document.querySelector("[data-project-detail-modal]") as HTMLElement;
    expect(detailModal).toBeTruthy();
    expect(within(detailModal).getByText("统一邮箱网站")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-project-detail-modal]")).toBeNull();
    });
  });

  it("opens All Projects Drawer with TopNav category sync and About modal", async () => {
    render(<HomePage />);

    // TopNav SERVICES button should open drawer pre-filtered to AI & API
    fireEvent.click(document.querySelector('[data-nav-item="services"]') as HTMLElement);
    const drawer = document.querySelector("[data-all-projects-drawer]") as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(5);

    fireEvent.click(drawer.querySelector('[data-drawer-category="Infra"]') as HTMLElement);
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(2);

    fireEvent.click(within(drawer).getByLabelText("Close archive drawer"));
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });

    // TopNav PROJECTS button resets drawer category to All
    fireEvent.click(document.querySelector('[data-nav-item="projects"]') as HTMLElement);
    const allDrawer = document.querySelector("[data-all-projects-drawer]") as HTMLElement;
    expect(allDrawer.querySelectorAll("[data-drawer-project]").length).toBe(PROJECTS.length);

    fireEvent.click(within(allDrawer).getByLabelText("Close archive drawer"));
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });

    fireEvent.click(document.querySelector("[data-open-about]") as HTMLElement);
    const aboutModal = document.querySelector("[data-about-modal]") as HTMLElement;
    expect(aboutModal).toBeTruthy();
    expect(within(aboutModal).getByText(/Mango Studio/)).toBeInTheDocument();
  });
});
