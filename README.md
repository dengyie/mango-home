# MANGO® // LIVING ATLAS

Warm rice-paper WebGL gallery (`#F5F3EF`) centered on an interactive monochrome Sumi-e ink particle Earth, calligraphic ink splashes, and dynamic weather particles for [www.mangoqwq.com](https://www.mangoqwq.com).

## Architecture

- **Sumi-e Ink & Particle Theme (`水墨风 + 粒子风`)**: Combines a custom GLSL rice-paper interior sphere with a two-pass continental ink sculpture (`buildSumiWashParticles` painterly ink-blot pooling + `buildInkLandParticles` sharp coastlines & ivory urban pinpoints), swirling atmospheric cyclone clouds, expressive 3D calligraphic ink sweeps (`buildInkCalligraphySplashes`), and dynamic regional climate particles.
- **Phase 2 Golden Cat Particle Morph Ready**: `src/components/globe/goldenSpirit.ts` drives an autonomous warm-gold particle ribbon alongside the monochrome globe, designed to morph smoothly into a 3D Golden Shaded Cat point cloud in a subsequent iteration without altering scene wiring.
- **Interactive Controls & Performance**: 360-degree inertia drag, hover auto-pause, `IntersectionObserver` / `visibilitychange` automatic sleep, `devicePixelRatio <= 1.5`, and adaptive hardware budgets (`compact` / `balanced` / `gallery`).
- **Obsidian-Driven Data Layer**: Desensitized metadata (`src/data/projects.ts`) powering `GLOBAL OVERVIEW`, `CORE SERVICES`, region pills, `RegionWeatherCard`, `⌘K` Command Palette, `AllProjectsDrawer`, and `ProjectsMatrixSection`.

## Directory Layout

```text
mango-home/
├── index.html                           # Rice-paper #F5F3EF meta & brand assets
├── vite.config.ts                       # Lazy chunking for three/globe modules
├── scripts/check-hygiene.mjs            # Zero [#hex] utility, zero emoji & desensitization check
└── src/
    ├── App.tsx & main.tsx
    ├── styles/app.css                   # #F5F3EF rice-paper grid/texture tokens & glass panels
    ├── data/projects.ts                 # Desensitized 16-project & 6-hub registry
    ├── components/
    │   ├── AppErrorBoundary.tsx
    │   ├── awesome-ui/UiIcon.tsx        # Zero-emoji crisp SVG icons
    │   ├── globe/
    │   │   ├── worldAtlasData.ts        # 240x120 Natural Earth RLE landmass mask
    │   │   ├── globeGeo.ts              # Wash, land grain, calligraphy splashes, clouds & weather
    │   │   ├── goldenSpirit.ts          # Autonomous golden particle stream (Phase 2 cat hook)
    │   │   └── LivingAtlasScene.tsx     # 5-layer Three.js WebGL stage + SVG fallback
    │   └── atlas/
    │       ├── TopNav.tsx
    │       ├── InkScrollDecor.tsx
    │       ├── LeftAtlasPanel.tsx
    │       ├── RegionWeatherCard.tsx
    │       ├── AtlasControlDock.tsx
    │       ├── ProjectsMatrixSection.tsx
    │       ├── AllProjectsDrawer.tsx
    │       ├── CommandPaletteModal.tsx
    │       ├── ProjectDetailModal.tsx
    │       └── AboutModal.tsx
    ├── pages/HomePage.tsx
    └── __tests__/app.test.tsx
```

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Edit `src/data/projects.ts` to update project metadata, URLs, or adjust any `// TODO: 核对地区` coordinates.
