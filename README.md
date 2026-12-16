<!-- markdownlint-disable-file MD033 MD045 -->
<div align="center">

# MangoHome

**MANGO // LIVING ATLAS — Eastern Sumi-e Ink-Wash WebGL Homepage for [www.mangoqwq.com](https://www.mangoqwq.com)**

![React](https://img.shields.io/badge/React-19-141414?style=flat-square&logo=react&logoColor=F5F3EF)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-1E40AF?style=flat-square&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL2_GLSL-2F3236?style=flat-square&logo=threedotjs&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4.0-141414?style=flat-square&logo=tailwindcss&logoColor=F5F3EF)
![Vite](https://img.shields.io/badge/Vite-6.2-6E6A63?style=flat-square&logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6%2F6_Passing-047857?style=flat-square&logo=vitest&logoColor=white)

[Design Principles](#design-principles) · [Architecture](#architecture) · [Shader Stack](#webgl-sumi-e-shader-stack) · [Directory Layout](#directory-layout) · [Quick Start](#quick-start)

A museum-gallery first-fold personal atlas built on warm Xuan-paper (`#F5F3EF`), replacing dark neon dashboards with Eastern ink-wash (`墨分五色`) shaders and restrained typography. Features a six-layer Three.js particle Earth, full-viewport coupled-pendulum autumn maple leaves synchronized with an overhanging bough and edge cards, and a dual-mode regional weather / project showcase. All registry metadata is strictly desensitized and data-driven for AI/human study and rapid remixing.

<br />

<img src="docs/assets/preview-v1.png" alt="MangoHome Living Particle Atlas First-Fold Preview" width="100%" />

</div>

---

## Design Principles

Traditional "dark-grey WebGL globes" often look metallic or plastic under naive specular lighting. This codebase enforces five **Anti-CG Sumi-e** rules across GLSL, Canvas 2D, AI artwork fusion, and DOM styling:

1. **Xuan Paper Before Ink (`留白 > 涂满`)**: The stage anchors on warm rice-paper (`#F5F3EF`). Outer UI panels pin asymmetrically to viewport edges via `clamp()` instead of centered max-width wrappers, preserving over 80% unobstructed visual breathing room for the globe.
2. **Five-Tone Ink Gradation (`墨分五色`)**: Continents blend across charred ink (`#0A0B0C`), deep charcoal (`#1A1C1E`), slate wash, dilute ash, and dry-brush paper tooth (`飞白`) rather than flat grayscale fills.
3. **Capillary Wet-Edge Pooling (`边浓中淡`)**: Ink pigments migrate outward while drying — coastline fragments and larger droplets accentuate outer rim density before feathering into rice paper.
4. **FBM Silhouette Dissolution (`藏露`)**: Zero hard circular CGI sphere boundaries. Ocean alpha dissolves gracefully toward the viewing limb while continental edges flake organically along 3D FBM noise into perimeter stipple particles.
5. **Restrained Accent Jewels**: Pure monochrome ink composition punctuated strictly by autumn maple foliage, vermilion/cobalt hub beacons (`vermilion` / `cobalt`), and champagne-ivory urban constellations (`#FAF5E8`).

---

## Architecture

| Module | Role | Key Engineering Techniques |
|---|---|---|
| **Ink Globe Engine** (`src/components/globe/LivingAtlasScene.tsx`) | Real-time 3D WebGL2/WebGL stage | Six-layer GLSL pipeline (`earth`, `cloud`, `aura`, `land`, `mist`, `splash` + `weather`), `THREE.NoColorSpace` linear city-light extraction (`R/G` weighted against moonlight noise), `uDragEnergy` kinetic inertia, `dpr <= 1.5`, `IntersectionObserver` + `visibilitychange` auto-sleep |
| **Particle Geometry & Arcs** (`src/components/globe/globeGeo.ts`) | Procedural landmass & splash ribbons | Three-band `buildInkLandParticles` (42% tight coast stipple, 42% inland five-tone + ivory pinpoints, 16% rim-dissolution flakes), dual-size `buildInkCalligraphySplashes` droplets/wash blots, quadratic Bezier cross-continent arcs |
| **Maple Leaf-Fall Choreography** (`src/components/atlas/SumiInkBranch.tsx`) | Full-viewport botanical motion | Top-right `maple-branch.webp` paired with four reference-edited `leaf-*.webp` sprites (`192x192` transparent RGBA WebP), 9 normalized twig-cluster spawn anchors, 3 depth planes (`near`/`mid`/`far`), coupled-pendulum buoyancy stall aerodynamics, `[data-region-weather-card]` slipstream deflection, `MutationObserver` gust feedback, pointer vortex wake |
| **Dual-Mode Showcase Card** (`src/components/atlas/RegionWeatherCard.tsx`) | Live visitor climate / project art | Fetches anonymized city climate (`geojs.io` + `open-meteo.com`, never exposes raw IP in UI) by default; switches smoothly on hover/click to curated project/landmark Sumi-e paintings (`#FFFFFF` negative space blended seamlessly via `mix-blend-multiply`) |
| **Edge-Pinned Shell & Controls** (`src/pages/HomePage.tsx`, `src/components/atlas/*`) | Navigation, search & responsive staging | `TopNav`, `LeftAtlasPanel`, `AtlasControlDock` (auto/manual rotation, weather/connections/ink-mist layers), `CommandPaletteModal` (`Ctrl/Cmd+K`), `AllProjectsDrawer`, `ProjectDetailModal`, zero Tailwind arbitrary `[#hex]` utilities |

---

## WebGL Sumi-e Shader Stack

1. **Layer 1 — Sculptural Surface (`EARTH_SURFACE_FRAGMENT`)**: Blends luminous Xuan-paper ocean grain with wet-edge charred ink coastlines, topo ridges, dry-brush inland planes, warm city light pinpoints, and FBM-dissolving rim alpha.
2. **Layer 2 & 3 — Swirling Clouds & Rim Aura (`CLOUD_FRAGMENT_SHADER`, `AURA_FRAGMENT_SHADER`)**: Counter-drifting equatorial cloud maps paired with an atmospheric back-side FBM haze (`0.17` max opacity) instead of a uniform ring line.
3. **Layer 4 — Multi-Scale Ink Stipple (`LAND_VERTEX_SHADER`, `INK_FRAGMENT_SHADER`)**: Smoothly attenuates polar-harmonic angular distortion (`smoothstep(2.6, 5.2, vSize)`) so sub-3px stipple grains stay silky while larger coastal ink splatters retain irregular brushstroke edges.
4. **Layer 5 & Weather — Kinetic Splashes & Slanted Rain Needles (`SPLASH_FRAGMENT_SHADER`, `WEATHER_FRAGMENT_SHADER`)**: Dual-mode splash shader switches between sharp capillary ink drops (`<= 6.8px`) and translucent multi-lobe wash clouds (`> 6.8px`); rain weather mode rotates point UVs by `-16 deg` into fine slanted ink needles.

---

## Directory Layout

```text
mango-home/
├── .github/workflows/deploy.yml         # CI build/test gate & optional deploy
├── deploy/nginx-mango-home.conf         # Sanitized Nginx CSP/caching reference
├── docs/assets/preview-v1.png           # Versioned 1920x1080 first-fold capture
├── index.html                           # Rice-paper #F5F3EF entry & meta
├── package.json
├── public/
│   ├── icons/projects/                  # Project icons
│   ├── sumi-art/                        # Maple bough, 4 leaf sprites, 9 landmarks, 8 projects
│   └── textures/                        # Self-hosted land, topo, night, cloud maps + ATTRIBUTION.md
├── scripts/
│   ├── check-hygiene.mjs                # Zero [#hex], zero emoji & desensitization gate
│   └── sync-profile-data.mjs            # Optional profile/RSS snapshot updater
└── src/
    ├── App.tsx & main.tsx
    ├── __tests__/                       # Vitest + Testing Library unit/integration suite
    ├── components/
    │   ├── AppErrorBoundary.tsx
    │   ├── awesome-ui/                  # SegmentedControl, UiIcon (zero emoji SVG primitives)
    │   ├── atlas/
    │   │   ├── AboutModal.tsx
    │   │   ├── AllProjectsDrawer.tsx
    │   │   ├── AtlasControlDock.tsx
    │   │   ├── CommandPaletteModal.tsx
    │   │   ├── LeftAtlasPanel.tsx
    │   │   ├── ProjectDetailModal.tsx
    │   │   ├── RegionWeatherCard.tsx
    │   │   ├── SumiInkBranch.tsx        # Full-viewport coupled maple leaf-fall engine
    │   │   ├── TopNav.tsx
    │   │   ├── sumiBranchEngine.ts      # Procedural Canvas 2D fallback branch/leaf painter
    │   │   ├── sumiScenePainter.ts      # Project-to-artwork resolver & fallback painter
    │   │   └── sumiWatercolorCore.ts    # Hobbs/Bousseau recursive polygon bleed primitives
    │   └── globe/
    │       ├── LivingAtlasScene.tsx     # 6-layer Three.js WebGL2/WebGL stage + SVG fallback
    │       ├── globeGeo.ts              # Land stipples, splashes, weather, arcs & rotation math
    │       ├── goldenSpirit.ts          # Golden spirit stream foundation (future phase)
    │       └── worldAtlasData.ts        # Compact 240x120 Natural Earth RLE landmass mask
    ├── data/projects.ts                 # Desensitized 16-project & 6-hub registry
    ├── lib/
    │   ├── clipboard.ts
    │   └── visitorWeather.ts            # WMO weather mapping, city landmarks & IP-free fetch
    ├── pages/HomePage.tsx
    └── styles/app.css                   # #F5F3EF tokens, frosted glass & subtle drift motion
```

---

## Quick Start

### 1. Local Development

```bash
npm install
npm run dev
```

### 2. Quality & Build Verification

```bash
npm run typecheck
npm test
npm run build
```

### 3. Customizing Content

- Edit [src/data/projects.ts](src/data/projects.ts) to update projects, coordinates (`// TODO: 核对地区`), regional hubs, or public links.
- Replace `.webp` artwork inside `public/sumi-art/` while preserving clean white backgrounds on card images (left 45% open negative space) and transparent RGBA on `maple-branch.webp` / `leaf-*.webp`.
