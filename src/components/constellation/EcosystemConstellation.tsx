// 已查 awesome-ui v3.19.0 registry 无对应组件 — 自研交互式 Mango 生态星图 Canvas 2D，周边控制复用 UiIcon / Tag
import React, { useEffect, useMemo, useRef, useState } from "react";
import { UiIcon } from "../awesome-ui/UiIcon";
import { Tag } from "../awesome-ui/Tag";
import type { DomainId, DomainMeta } from "../../data/projects";
import { THEME_EVENT } from "../../lib/theme";

export interface EcosystemConstellationProps {
  domains: DomainMeta[];
  activeDomain: DomainId | "all";
  hoveredDomain: DomainId | null;
  projectCounts: Record<DomainId, number>;
  onSelectDomain: (domain: DomainId | "all") => void;
  onHoverDomain: (domain: DomainId | null) => void;
  onReset: () => void;
}

interface NodePosition {
  domain: DomainMeta;
  x: number;
  y: number;
  angle: number;
  radius: number;
}

function readIsDarkTheme(): boolean {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  if (root.dataset.resolvedTheme === "dark") return true;
  if (root.dataset.resolvedTheme === "light") return false;
  return root.classList.contains("dark");
}

function readReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function detectLowPower(): boolean {
  if (typeof window === "undefined") return false;
  const narrow = window.innerWidth > 0 && window.innerWidth < 768;
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const lowCores =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4;
  return narrow || coarse || lowCores;
}

function getDomainPalette(id: DomainId, isDark: boolean): string {
  switch (id) {
    case "ai-agent":
      return isDark ? "#f07637" : "#c2410c";
    case "ai-gateway":
      return isDark ? "#6ea8fe" : "#1d4ed8";
    case "one-suite":
      return isDark ? "#2dd4bf" : "#0f766e";
    case "apps-security":
      return isDark ? "#84cc16" : "#4d7c0f";
    case "automation":
      return isDark ? "#fbbf24" : "#b45309";
    case "infra-games":
      return isDark ? "#4ade80" : "#15803d";
  }
}

export const EcosystemConstellation: React.FC<EcosystemConstellationProps> = ({
  domains,
  activeDomain,
  hoveredDomain,
  projectCounts,
  onSelectDomain,
  onHoverDomain,
  onReset,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDark, setIsDark] = useState<boolean>(readIsDarkTheme);
  const [paused, setPaused] = useState<boolean>(readReducedMotion);
  const [isLowPower] = useState<boolean>(detectLowPower);

  const activeRef = useRef<DomainId | "all">(activeDomain);
  activeRef.current = activeDomain;
  const hoveredRef = useRef<DomainId | null>(hoveredDomain);
  hoveredRef.current = hoveredDomain;
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  const angleOffsetRef = useRef<number>(-Math.PI / 2);
  const targetOffsetRef = useRef<number | null>(null);
  const pulsePhaseRef = useRef<number>(0);
  const inViewRef = useRef<boolean>(true);
  const pointerHoveringRef = useRef<boolean>(false);
  const nodePositionsRef = useRef<NodePosition[]>([]);
  const centerPosRef = useRef<{ x: number; y: number; r: number }>({ x: 210, y: 210, r: 34 });
  const paintRef = useRef<() => void>(() => undefined);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // Sync theme via THEME_EVENT and MutationObserver
  useEffect(() => {
    setIsDark(readIsDarkTheme());
    const syncTheme = () => setIsDark(readIsDarkTheme());
    window.addEventListener(THEME_EVENT, syncTheme);
    let observer: MutationObserver | null = null;
    if (typeof MutationObserver === "function") {
      observer = new MutationObserver(syncTheme);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "data-resolved-theme"],
      });
    }
    return () => {
      window.removeEventListener(THEME_EVENT, syncTheme);
      observer?.disconnect();
    };
  }, []);

  // Load center Mango mark once
  useEffect(() => {
    if (typeof Image === "undefined") return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      logoImgRef.current = img;
      paintRef.current();
    };
    img.src = "/logo.png";
  }, []);

  // Smoothly align selected domain toward top-right focal spot when selected externally
  useEffect(() => {
    if (activeDomain === "all") {
      targetOffsetRef.current = null;
      paintRef.current();
      return;
    }
    const idx = domains.findIndex((d) => d.id === activeDomain);
    if (idx < 0 || domains.length === 0) return;
    const baseSlice = (idx / domains.length) * Math.PI * 2;
    const desiredScreenAngle = -Math.PI / 4;
    let target = desiredScreenAngle - baseSlice;
    const cur = angleOffsetRef.current;
    while (target - cur > Math.PI) target -= Math.PI * 2;
    while (target - cur < -Math.PI) target += Math.PI * 2;
    targetOffsetRef.current = target;
    paintRef.current();
  }, [activeDomain, domains]);

  // Core Canvas 2D lifecycle + RAF state machine
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const maxDpr = isLowPower ? 1.25 : 2.0;
    const minFrameMs = 1000 / (isLowPower ? 24 : 36);
    let logicalSize = 420;
    let raf = 0;
    let lastDraw = 0;
    let lastStep = 0;

    const measureCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width > 40 ? rect.width : 420;
      const cssH = rect.height > 40 ? rect.height : cssW;
      logicalSize = Math.min(cssW, cssH);
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawRoundedPill = (
      cx: number,
      cy: number,
      text: string,
      font: string,
      bg: string,
      border: string,
      fg: string,
      maxX: number
    ) => {
      ctx.save();
      ctx.font = font;
      const metrics = ctx.measureText(text);
      const padX = 9;
      const pillW = Math.ceil(metrics.width + padX * 2);
      const pillH = 22;
      const clampedCx = Math.max(pillW / 2 + 6, Math.min(maxX - pillW / 2 - 6, cx));
      const rx = clampedCx - pillW / 2;
      const ry = cy - pillH / 2;
      const r = pillH / 2;

      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.lineTo(rx + pillW - r, ry);
      ctx.arcTo(rx + pillW, ry, rx + pillW, ry + r, r);
      ctx.arcTo(rx + pillW, ry + pillH, rx + pillW - r, ry + pillH, r);
      ctx.lineTo(rx + r, ry + pillH);
      ctx.arcTo(rx, ry + pillH, rx, ry + r, r);
      ctx.arcTo(rx, ry, rx + r, ry, r);
      ctx.closePath();

      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, clampedCx, cy + 0.5);
      ctx.restore();
    };

    const draw = () => {
      measureCanvas();
      const rect = canvas.getBoundingClientRect();
      const width = rect.width > 40 ? rect.width : logicalSize;
      const height = rect.height > 40 ? rect.height : logicalSize;
      const size = Math.min(width, height);
      const cx = width / 2;
      const cy = height / 2;

      ctx.clearRect(0, 0, width, height);

      const orbitOuter = size * 0.315;
      const orbitInner = size * 0.175;
      const centerR = Math.max(26, Math.round(size * 0.082));
      centerPosRef.current = { x: cx, y: cy, r: centerR };

      const ringStroke = isDark ? "rgba(255, 214, 168, 0.14)" : "rgba(140, 102, 58, 0.17)";
      const ringDashStroke = isDark ? "rgba(255, 214, 168, 0.22)" : "rgba(164, 102, 38, 0.22)";
      const centerGlow = isDark ? "rgba(240, 118, 55, 0.22)" : "rgba(194, 65, 12, 0.16)";
      const centerBg = isDark ? "rgba(21, 19, 23, 0.92)" : "rgba(255, 252, 246, 0.94)";
      const pillBg = isDark ? "rgba(18, 17, 20, 0.88)" : "rgba(255, 252, 246, 0.92)";
      const pillActiveBg = isDark ? "rgba(240, 118, 55, 0.22)" : "rgba(194, 65, 12, 0.13)";
      const labelFg = isDark ? "#f3efe8" : "#1c1917";

      // Soft radial core halo
      const halo = ctx.createRadialGradient(cx, cy, centerR * 0.4, cx, cy, orbitOuter * 1.15);
      halo.addColorStop(0, centerGlow);
      halo.addColorStop(0.55, isDark ? "rgba(240, 118, 55, 0.05)" : "rgba(217, 119, 6, 0.06)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, orbitOuter * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Concentric dashed & solid rings
      ctx.save();
      ctx.strokeStyle = ringStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, orbitInner, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = ringDashStroke;
      ctx.beginPath();
      ctx.arc(cx, cy, orbitOuter, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Radial compass ticks
      ctx.save();
      ctx.strokeStyle = ringStroke;
      ctx.lineWidth = 1;
      for (let t = 0; t < 24; t += 1) {
        const a = (t / 24) * Math.PI * 2;
        const r1 = orbitOuter - (t % 4 === 0 ? 7 : 3);
        const r2 = orbitOuter + (t % 4 === 0 ? 5 : 2);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // Compute domain positions
      const positions: NodePosition[] = domains.map((domain, index) => {
        const angle = angleOffsetRef.current + (index / domains.length) * Math.PI * 2;
        const x = cx + Math.cos(angle) * orbitOuter;
        const y = cy + Math.sin(angle) * orbitOuter;
        return { domain, x, y, angle, radius: 26 };
      });
      nodePositionsRef.current = positions;

      const curActive = activeRef.current;
      const curHovered = hoveredRef.current;

      // Draw curved connections + traveling pulse dots + satellite project dots
      positions.forEach((pos, idx) => {
        const isSelected = curActive === pos.domain.id;
        const isHovered = curHovered === pos.domain.id;
        const emphasized = isSelected || isHovered || curActive === "all";
        const color = getDomainPalette(pos.domain.id, isDark);

        const midX = (cx + pos.x) / 2 + Math.cos(pos.angle + Math.PI / 2) * 18;
        const midY = (cy + pos.y) / 2 + Math.sin(pos.angle + Math.PI / 2) * 18;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(midX, midY, pos.x, pos.y);
        ctx.strokeStyle = color;
        ctx.globalAlpha = isSelected || isHovered ? 0.85 : emphasized ? 0.34 : 0.14;
        ctx.lineWidth = isSelected || isHovered ? 2.1 : 1.25;
        ctx.stroke();

        // Traveling signal dot along quadratic Bezier
        const u = (pulsePhaseRef.current + idx * 0.17) % 1;
        const omt = 1 - u;
        const px = omt * omt * cx + 2 * omt * u * midX + u * u * pos.x;
        const py = omt * omt * cy + 2 * omt * u * midY + u * u * pos.y;
        ctx.globalAlpha = isSelected || isHovered ? 0.95 : emphasized ? 0.65 : 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, isSelected || isHovered ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Satellite dots around each domain proportional to project count
        const count = Math.min(8, Math.max(2, projectCounts[pos.domain.id] || 3));
        const satOrbit = isSelected || isHovered ? 22 : 18;
        ctx.save();
        for (let s = 0; s < count; s += 1) {
          const sa = pos.angle + (s / count) * Math.PI * 2 + pulsePhaseRef.current * Math.PI * 2 * 0.35;
          const sx = pos.x + Math.cos(sa) * satOrbit;
          const sy = pos.y + Math.sin(sa) * satOrbit;
          ctx.fillStyle = color;
          ctx.globalAlpha = isSelected || isHovered ? 0.72 : emphasized ? 0.38 : 0.16;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Draw domain nodes & pill labels
      positions.forEach((pos) => {
        const isSelected = curActive === pos.domain.id;
        const isHovered = curHovered === pos.domain.id;
        const dimmed = curActive !== "all" && !isSelected && !isHovered;
        const color = getDomainPalette(pos.domain.id, isDark);
        const nodeR = isSelected || isHovered ? 12.5 : 9.5;

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.48 : 1;

        // Outer halo for active/hovered
        if (isSelected || isHovered) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, nodeR + 6, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.2;
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // Node disc
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeR, 0, Math.PI * 2);
        ctx.fillStyle = centerBg;
        ctx.fill();
        ctx.lineWidth = isSelected || isHovered ? 2.5 : 2;
        ctx.strokeStyle = color;
        ctx.stroke();

        // Inner dot
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, isSelected || isHovered ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        const count = projectCounts[pos.domain.id] ?? 0;
        const label = `${pos.domain.shortLabel} · ${count}`;
        const labelOffsetY = Math.sin(pos.angle) > 0.3 ? 25 : -25;
        const labelOffsetX = Math.cos(pos.angle) * 14;

        drawRoundedPill(
          pos.x + labelOffsetX,
          pos.y + labelOffsetY,
          label,
          `600 11px Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`,
          isSelected || isHovered ? pillActiveBg : pillBg,
          isSelected || isHovered ? color : ringDashStroke,
          isSelected ? (isDark ? "#ffb382" : "#9a3412") : labelFg,
          width
        );

        ctx.restore();
      });

      // Center Mango Cat Emblem
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, centerR + 5, 0, Math.PI * 2);
      ctx.strokeStyle = curActive === "all" ? (isDark ? "#f07637" : "#c2410c") : ringDashStroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
      ctx.fillStyle = centerBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isDark ? "#f07637" : "#c2410c";
      ctx.stroke();

      const img = logoImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, centerR - 4, 0, Math.PI * 2);
        ctx.clip();
        const drawSz = (centerR - 4) * 1.85;
        ctx.drawImage(img, cx - drawSz / 2, cy - drawSz / 2, drawSz, drawSz);
        ctx.restore();
      } else {
        ctx.fillStyle = isDark ? "#f07637" : "#c2410c";
        ctx.font = `700 13px Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("M", cx, cy);
      }
      ctx.restore();
    };

    function shouldAnimate(): boolean {
      if (typeof document !== "undefined" && document.hidden) return false;
      if (!inViewRef.current) return false;
      if (targetOffsetRef.current !== null) {
        const diff = Math.abs(targetOffsetRef.current - angleOffsetRef.current);
        if (diff > 0.002) return true;
      }
      return !pausedRef.current;
    }

    const step = (now: number) => {
      if (now - lastDraw >= minFrameMs) {
        const dt = lastStep > 0 ? Math.min(0.08, (now - lastStep) / 1000) : 0.016;
        lastStep = now;
        lastDraw = now;

        if (targetOffsetRef.current !== null) {
          const diff = targetOffsetRef.current - angleOffsetRef.current;
          if (Math.abs(diff) > 0.002) {
            angleOffsetRef.current += diff * Math.min(1, dt * 6.5);
          } else {
            angleOffsetRef.current = targetOffsetRef.current;
          }
        } else if (!pausedRef.current && !pointerHoveringRef.current) {
          angleOffsetRef.current += dt * 0.095;
        }

        if (!pausedRef.current) {
          pulsePhaseRef.current = (pulsePhaseRef.current + dt * 0.24) % 1;
        }
        draw();
      }

      if (shouldAnimate()) {
        raf = requestAnimationFrame(step);
      } else {
        raf = 0;
      }
    };

    const syncAnimation = () => {
      draw();
      if (shouldAnimate()) {
        if (raf === 0) {
          lastDraw = 0;
          lastStep = 0;
          raf = requestAnimationFrame(step);
        }
      } else if (raf !== 0) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    paintRef.current = syncAnimation;

    const hitTest = (clientX: number, clientY: number): DomainId | "center" | null => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const center = centerPosRef.current;
      if (Math.hypot(x - center.x, y - center.y) <= center.r + 6) {
        return "center";
      }
      for (const pos of nodePositionsRef.current) {
        if (Math.hypot(x - pos.x, y - pos.y) <= pos.radius + 8) {
          return pos.domain.id;
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerHoveringRef.current = true;
      const hit = hitTest(e.clientX, e.clientY);
      if (hit && hit !== "center") {
        canvas.style.cursor = "pointer";
        onHoverDomain(hit);
      } else if (hit === "center") {
        canvas.style.cursor = "pointer";
        onHoverDomain(null);
      } else {
        canvas.style.cursor = "default";
        onHoverDomain(null);
      }
    };

    const onPointerLeave = () => {
      pointerHoveringRef.current = false;
      canvas.style.cursor = "default";
      onHoverDomain(null);
      syncAnimation();
    };

    const onClick = (e: MouseEvent) => {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit === "center") {
        onReset();
        return;
      }
      if (hit) {
        onSelectDomain(activeRef.current === hit ? "all" : hit);
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "function") {
      io = new IntersectionObserver(([entry]) => {
        inViewRef.current = Boolean(entry?.isIntersecting);
        syncAnimation();
      });
      io.observe(canvas);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver === "function" && stage) {
      ro = new ResizeObserver(() => syncAnimation());
      ro.observe(stage);
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", syncAnimation);

    syncAnimation();

    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      paintRef.current = () => undefined;
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", syncAnimation);
    };
  }, [domains, isDark, isLowPower, onHoverDomain, onReset, onSelectDomain, projectCounts]);

  // Trigger clean redraw & RAF resume when selection / hover / paused changes
  useEffect(() => {
    paintRef.current();
  }, [activeDomain, hoveredDomain, paused]);

  const activeMeta = useMemo(
    () => (activeDomain === "all" ? null : domains.find((d) => d.id === activeDomain) ?? null),
    [activeDomain, domains]
  );

  const totalCount = useMemo(
    () => Object.values(projectCounts).reduce((acc, n) => acc + n, 0),
    [projectCounts]
  );

  return (
    <div
      ref={stageRef}
      data-constellation-stage
      className="flex w-full flex-col items-center justify-center select-none"
    >
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
        <Tag
          tone="amber"
          size="sm"
          icon="sparkles"
          label="Mango 生态星图"
        />
        <span className="tabular font-mono-code rounded-full border border-[var(--line)] bg-[var(--surface)]/80 mh-glass px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-2)]">
          {activeMeta
            ? `${activeMeta.shortLabel} · ${projectCounts[activeMeta.id] ?? 0} 项`
            : `全部 ${domains.length} 大领域 · ${totalCount} 项`}
        </span>
      </div>

      <div className="relative flex w-full max-w-[420px] items-center justify-center">
        <canvas
          ref={canvasRef}
          data-constellation-canvas
          aria-label="Mango 生态领域星图，点击节点可筛选下方项目矩阵"
          className="aspect-square w-full max-w-[420px] touch-manipulation"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPaused((prev) => !prev);
          }}
          aria-label={paused ? "恢复星图旋转" : "暂停星图旋转"}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/80 mh-glass px-3 py-1 text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <UiIcon name={paused ? "play" : "pause"} size={12} className="text-[var(--accent)]" />
          <span>{paused ? "继续运转" : "暂停运转"}</span>
        </button>

        {activeDomain !== "all" && (
          <button
            type="button"
            onClick={onReset}
            aria-label="重置领域筛选"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/80 mh-glass px-3 py-1 text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <UiIcon name="refresh" size={12} className="text-[var(--accent)]" />
            <span>查看全部</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default EcosystemConstellation;
