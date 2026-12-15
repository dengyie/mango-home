import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HomePage } from "../pages/HomePage";
import {
  buildInkLandParticles,
  computeTargetRotation,
  latLngToVector3,
} from "../components/globe/globeGeo";
import { EXTENDED_PROJECTS, FEATURED_PROJECTS, PROJECTS } from "../data/projects";

describe("Digital Atlas globe math & homepage interactive flows", () => {
  it("projects spherical coordinates accurately onto +Z and samples ink particles", () => {
    const cities = [
      { lat: 31.2304, lng: 121.4737 }, // Shanghai
      { lat: 50.1109, lng: 8.6821 }, // Frankfurt
      { lat: 45.5152, lng: -122.6784 }, // Oregon
      { lat: 1.3521, lng: 103.8198 }, // Singapore
    ];

    for (const city of cities) {
      const vec = latLngToVector3(city.lat, city.lng, 1);
      const { rotX, rotY } = computeTargetRotation(city.lat, city.lng);
      const rotated = vec.clone().applyEuler(new THREE.Euler(rotX, rotY, 0, "XYZ"));
      expect(rotated.x).toBeCloseTo(0, 4);
      expect(rotated.y).toBeCloseTo(0, 4);
      expect(rotated.z).toBeCloseTo(1, 4);
    }

    const sample = buildInkLandParticles(1200, 1);
    expect(sample.count).toBe(1200);
    expect(sample.positions.length).toBe(3600);
    expect(sample.colors.length).toBe(3600);
    expect(sample.sizes.length).toBe(1200);
  });

  it("renders editorial header, 4 featured cards, extended bottom index, and Explore All CTA", async () => {
    render(<HomePage />);

    expect(screen.getByText("MANGO")).toBeInTheDocument();
    expect(screen.getByText("DIGITAL")).toBeInTheDocument();
    expect(screen.getByText("ATLAS")).toBeInTheDocument();

    for (const feat of FEATURED_PROJECTS) {
      const card = document.querySelector(`[data-featured-card="${feat.id}"]`);
      expect(card).toBeTruthy();
      expect(within(card as HTMLElement).getByText(feat.name)).toBeInTheDocument();
    }

    for (const ext of EXTENDED_PROJECTS) {
      const idxBtn = document.querySelector(`[data-index-item="${ext.id}"]`);
      expect(idxBtn).toBeTruthy();
    }

    const exploreBtn = document.querySelector("[data-explore-all]") as HTMLElement;
    expect(exploreBtn).toBeTruthy();
    expect(exploreBtn.textContent).toContain(`EXPLORE ALL (${PROJECTS.length})`);

    await waitFor(() => {
      expect(document.querySelector("[data-atlas-globe]")).toBeTruthy();
    });
  });

  it("opens Command Palette with Ctrl+K, searches by region, opens detail placard, and closes on Escape", async () => {
    render(<HomePage />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const palette = document.querySelector("[data-command-palette]") as HTMLElement;
    expect(palette).toBeTruthy();

    const searchInput = within(palette).getByLabelText("Command Palette Search Input");
    fireEvent.change(searchInput, { target: { value: "Frankfurt" } });

    const oneMailBtn = document.querySelector('[data-palette-item="one-mail"]') as HTMLElement;
    expect(oneMailBtn).toBeTruthy();
    expect(document.querySelector('[data-palette-item="mango-api"]')).toBeNull();

    fireEvent.click(oneMailBtn);

    await waitFor(() => {
      expect(document.querySelector("[data-command-palette]")).toBeNull();
    });

    const detailModal = document.querySelector("[data-project-detail-modal]") as HTMLElement;
    expect(detailModal).toBeTruthy();
    expect(within(detailModal).getByText("统一邮箱")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector("[data-project-detail-modal]")).toBeNull();
    });
  });

  it("opens All Projects Drawer with category/region filtering and supports About modal", async () => {
    render(<HomePage />);

    const exploreBtn = document.querySelector("[data-explore-all]") as HTMLElement;
    fireEvent.click(exploreBtn);

    const drawer = document.querySelector("[data-all-projects-drawer]") as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(PROJECTS.length);

    const infraBtn = drawer.querySelector('[data-drawer-category="Infra"]') as HTMLElement;
    fireEvent.click(infraBtn);
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(2);
    expect(drawer.querySelector('[data-drawer-project="mango-hub"]')).toBeTruthy();
    expect(drawer.querySelector('[data-drawer-project="cf-doh"]')).toBeTruthy();

    fireEvent.click(drawer.querySelector('[data-drawer-category="All"]') as HTMLElement);
    const regionSelect = drawer.querySelector("[data-drawer-region]") as HTMLSelectElement;
    fireEvent.change(regionSelect, { target: { value: "Europe" } });
    expect(drawer.querySelectorAll("[data-drawer-project]").length).toBe(3);

    fireEvent.click(within(drawer).getByLabelText("Close archive drawer"));
    await waitFor(() => {
      expect(document.querySelector("[data-all-projects-drawer]")).toBeNull();
    });

    fireEvent.click(document.querySelector("[data-open-about]") as HTMLElement);
    const aboutModal = document.querySelector("[data-about-modal]") as HTMLElement;
    expect(aboutModal).toBeTruthy();
    expect(within(aboutModal).getByText(/Mango Studio/)).toBeInTheDocument();
  });
});
