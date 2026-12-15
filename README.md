<!-- markdownlint-disable-file MD033 MD045 -->
<div align="center">

<img src="public/logo.png" alt="Mango Logo" width="84" height="84" />

# MangoHome — Independent Builder & Developer Ecosystem Portal

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A.svg?style=flat-square&logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-3178C6.svg?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/TailwindCSS-v4-06B6D4.svg?style=flat-square&logo=tailwind-css&logoColor=white">
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-646CFF.svg?style=flat-square&logo=vite&logoColor=white">
  <img alt="AwesomeUI" src="https://img.shields.io/badge/AwesomeUI-v3.19.0-C2410C.svg?style=flat-square">
</p>

<p align="center">
  <b>Official personal homepage and ecosystem directory for Mango (@dengyie) at www.mangoqwq.com.</b><br>
  Built atop AwesomeUI v3.19.0 Warm Atelier glass surfaces, real GitHub and RSS build-time snapshots, and zero third-party runtime beacons.<br>
  Consolidates AI Agent control planes, model protocol gateways, the One productivity suite, security vaults, automation drivers, and self-hosted sites in one declarative registry.
</p>

<p align="center">
  <a href="#architecture">Architecture</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#project-registry">Project Registry</a> •
  <a href="#deployment">Deployment</a>
</p>

</div>

---

## Architecture

- **UI Assembly (`awesome-ui-kit` v3.19.0)**: Composed from hardened single-file React components (`CommandPalette`, `SegmentedControl`, `SpotlightGlareCard`, `LiquidGlass`, `RoadmapTimeline`, `ChangelogFeed`, `HabitStreakGrid`, `LogoCloud`, `SideDrawer`, `FooterSection`, `UiIcon`) and a single-mount dual-mode ambient backdrop (`AmberEmbersBackdrop` + `PointerRipples`).
- **Creative Visual & 3D Kinetic Exhibition**: Custom Canvas 2D interactive 3D orbital domain sculpture (`MangoOrbitalSculpture` with sphere/torus/galaxy morphing & inertia drag), full-bleed dual-row `KineticMarquee`, interactive flagship `FlagshipDioramas`, magnetic CTAs (`MagneticButton`), and a live `ScrollChapterRail`.
- **Zero Fake Metrics**: `scripts/sync-profile-data.mjs` fetches real GitHub repository totals, yearly contributions, 16-week contribution calendar cells, and Little Lighthouse blog RSS entries at build time into `src/data/generated-snapshot.json`.
- **Strict Build & CSP Discipline**: External synchronous `/theme-init.js` prevents light/dark flash without requiring `unsafe-inline` in `script-src`; zero Tailwind `[#hex]` arbitrary color utilities ensure deterministic Windows/Linux builds.

---

## Quick Start

```bash
git clone https://github.com/dengyie/mango-home.git
cd mango-home

npm install
npm run sync-data
npm run typecheck
npm test
npm run build
```

Local development server:

```bash
npm run dev
```

---

## Project Registry

All portfolio cards and the live site directory derive from one declarative file:

- `src/data/projects.ts`: Add, edit, reorder, or set `hidden: true` on any entry in `PROJECTS`.
- `src/data/timeline.ts`: Update `JOURNEY_NODES`, `JOURNEY_DETAILS`, or `TECH_STACK_LOGOS`.
- `src/data/generated-snapshot.json`: Automatically updated by `npm run sync-data` (and daily CI cron).

---

## Deployment

Production assets are targeted at the shared Nginx + Cloudflare Tunnel host (`tencent-lh`, loopback `127.0.0.1:18924` alongside `mangoshare`):

1. Install `deploy/nginx-mango-home.conf` into `/etc/nginx/sites-available/mango-home` and symlink into `/etc/nginx/sites-enabled/`.
2. Create `/var/www/mango-home` owned by `deploy:www-data`.
3. Configure repository secrets (`LH_DEPLOY_SSH_KEY`, `LH_DEPLOY_HOST`, `LH_SSH_KNOWN_HOSTS`, and optional `CF_PURGE_API_TOKEN` / `CF_ZONE_ID`).
4. Route `www.mangoqwq.com` (and apex `mangoqwq.com` redirect) via Cloudflare Tunnel ingress to `http://127.0.0.1:18924`.
