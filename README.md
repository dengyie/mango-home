# MANGO® — DIGITAL ATLAS

Warm rice-paper gallery & Three.js WebGL Sumi-e ink particle homepage for [www.mangoqwq.com](https://www.mangoqwq.com).

## Architecture

- **Editorial Rice-Paper Palette (`#F4F2EE`)**: Warm matte ink (`#141414`), champagne gold (`#B8925A`), vermilion seal (`#C93B2B`), and cobalt coordinate accents (`#1E40AF`), layered with a lightweight organic paper grain.
- **Interactive 3D Sumi-e Particle Globe**: Lazy-loaded Three.js `Points` + custom GLSL shaders sampling Natural Earth landmasses into ink-wash & gold coastline droplets, complete with intercontinental Bezier arcs, inertial pointer drag, offscreen/hidden `IntersectionObserver` sleep, and SVG fallback.
- **Architectural SVG Leader Lines**: 60 FPS imperative `<path>` overlay connecting the 4 staggered featured showcase cards directly to their projected globe coordinates.
- **Data-Driven Obsidian Registry**: Single desensitized project catalogue (`src/data/projects.ts`) powering the 4 featured gallery cards, 12 extended atlas nodes, `⌘K` Command Palette, and slide-over Archive Drawer.

## Directory Layout

```text
mango-home/
├── index.html
├── public/                        # Brand favicon, PNG icons, site.webmanifest
├── scripts/
│   └── check-hygiene.mjs          # Zero [#hex] utility, zero emoji & desensitization check
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── styles/app.css             # Warm gallery CSS tokens & utility classes
│   ├── data/projects.ts           # Desensitized 16-project Obsidian registry
│   ├── components/
│   │   ├── AppErrorBoundary.tsx
│   │   ├── awesome-ui/UiIcon.tsx  # Zero-emoji crisp SVG vector icon set
│   │   ├── globe/
│   │   │   ├── worldAtlasData.ts  # 240x120 Natural Earth landmass RLE mask
│   │   │   ├── globeGeo.ts        # Spherical coordinates, FBM ink sampling & arc geometry
│   │   │   └── InkAtlasGlobe.tsx  # Three.js WebGL particle globe & SVG fallback
│   │   └── atlas/
│   │       ├── TopNav.tsx
│   │       ├── CardPreviewSlot.tsx
│   │       ├── FeaturedProjectCard.tsx
│   │       ├── LeaderLinesOverlay.tsx
│   │       ├── BottomIndexBar.tsx
│   │       ├── AllProjectsDrawer.tsx
│   │       ├── CommandPaletteModal.tsx
│   │       ├── ProjectDetailModal.tsx
│   │       └── AboutModal.tsx
│   ├── pages/HomePage.tsx
│   └── __tests__/
│       ├── setup.ts
│       └── app.test.tsx
├── vite.config.ts
└── tsconfig.json
```

## Quick Start

```bash
npm install
npm run dev
```

Verification:

```bash
npm run typecheck
npm test
npm run build
```

## Customizing Content

- **Projects & Coordinates**: Edit `src/data/projects.ts`. Entries marked `featured: true` (`01`–`04`) occupy the 4 gallery slots around the globe; `05`–`16` populate the bottom horizontal index strip and floating globe labels. Look for `// TODO: 核对地区` comments to adjust edge-hosted node regions.
- **Card Visual Previews**: Replace the schematic SVG wireframes in `src/components/atlas/CardPreviewSlot.tsx` (`// TODO: 替换为真实项目截图或定制交互微缩组件`) with real screenshots or custom preview widgets.
