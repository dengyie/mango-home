# AGENTS.md - Mango Home (`www.mangoqwq.com`)

Guidelines for autonomous AI engineering agents (Gemini, Claude Code, Codex) working on `dengyie/mango-home` and across `dengyie/*` repositories.

## 1. Autonomous GitHub Gateway (`https://pr.mangoqwq.com`)

Cloud-sandboxed AI agents (including Gemini via the global `github-pr-connector` skill) have direct autonomous GitHub execution power across `dengyie/*` repositories through the Cloudflare Worker Ed25519 Gateway (`https://pr.mangoqwq.com`):

- **Zero-Secret Device Binding**: Ephemeral Ed25519 keypairs live only in the sandbox workspace (`.gh_connector_session.json` / `/tmp/gh_connector_session.json`, `0600`). Never store, commit, or request `GITHUB_TOKEN` or `ADMIN_APPROVAL_SECRET` in chat, memory, or source files.
- **One-Time 30-Day Wildcard Session**: If `gh_connector.py status` shows no active session in a brand-new sandbox container, run `gh_connector.py pair --gateway https://pr.mangoqwq.com --repo "dengyie/*" --capability full` once and ask the user to approve the `/pair?code=...` URL. Within an active bound session, execute branch pushes, PR merges, and CI checks autonomously without repeated prompts.
- **Direct Delivery Workflow**:
  1. Run local verification (`npm run typecheck && npm run test && npm run build`) inside the repository clone.
  2. Push changes, open a Ready PR, squash-merge into `main`, and auto-delete the feature branch via `gh_connector.py push-pr --ready --merge --merge-method squash`.
  3. Inspect `.github/workflows/deploy.yml` (`Build & Deploy Mango Home`) via `gh_connector.py runs --repo dengyie/mango-home --branch main` to confirm live deployment succeeds.

## 2. Aesthetic & Code Hygiene Invariants (`scripts/check-hygiene.mjs`)

- **Warm Xuan Rice-Paper & Song-Dynasty Wet-Wash Sumi-e Earth**:
  - Background palette uses CSS custom properties in `src/styles/app.css` (`--atlas-bg: #f5f3ef`, `--atlas-ink: #141414`, `--atlas-vermilion: #c93b2b`, `--atlas-cobalt: #2554c7`, `--atlas-gold: #c98a3a`).
  - Earth shader (`src/components/globe/LivingAtlasScene.tsx`) preserves warm pine-soot/tea-umber (`R > G > B`) wet-wash tonal gradations, crisp unwarped coastlines, flying-white interior breathing room, and seamless limb dissolution (`alpha -> 0`) with zero outer circular ring or dark particle noise.
- **Strict Hygiene Checks (Enforced on Every `npm run test`)**:
  - Zero Tailwind arbitrary `[#hex]` color utilities across `src/**/*.tsx` (always use `var(--atlas-*)`).
  - Zero Unicode emoji or dingbat characters (`[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]`) across `src/data/*.ts`, `src/pages/*.tsx`, `src/layout/*.tsx`, and `README.md` (use `UiIcon` or clean vector geometry).
  - Zero private mesh IPs, retired project identifiers, or credentials in `src/data/projects.ts`.

## 3. 5-Act Sticky Stage Layout & Accessibility Guardrails

- **Pointer-Event Transparency**: Outer scroll chapter tracks (`[data-atlas-stage-chapters]`, `<section data-scroll-act="...">`, and `<svg data-act2-tether>`) must remain `pointer-events-none` so WebGL Earth drag rotation and `[data-region-pill]` beacons stay interactive across all five acts; only interactive `.atlas-card` surfaces and controls opt into `pointer-events-auto`.
- **Multi-Viewport Clearance**: Every desktop act (`100vh`, `anchorProgress` `[0, 0.25, 0.5, 0.75, 1]`) must clear the `66px` fixed `TopNav` (`lg:pt-[82px]`) and fit without clipping across `1280x720`, `1440x900`, and `1920x1080`.
- **Keyboard Focus Integrity**: Hidden first-fold HUD containers (`!hudInteractive`) and the hidden first-fold scroll ruler (`!rulerVisible`) must set React 19 native `inert` alongside `aria-hidden` so invisible controls are excluded from Tab focus traversal.
- **Modal Stack & Scroll Lock**: Overlays follow deterministic z-order (`AllProjectsDrawer` `z-50` < `ProjectDetailModal` / `AboutModal` `z-[60]` < `CommandPaletteModal` `z-[70]`), peel off one layer per `Escape` press, and lock `document.documentElement.style.overflow` while open.
