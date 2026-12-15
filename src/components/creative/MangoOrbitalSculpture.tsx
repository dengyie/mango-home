// 已查 awesome-ui v3.19.0 registry 无对应组件 — 自研交互式 3D 粒子轨道雕塑 Canvas 2D，周边控制复用 UiIcon / Tag
import React, { useEffect, useMemo, useRef, useState } from "react";
import { UiIcon } from "../awesome-ui/UiIcon";
import { Tag } from "../awesome-ui/Tag";
import type { DomainId, DomainMeta } from "../../data/projects";
import { THEME_EVENT } from "../../lib/theme";

export type SculptureShape = "sphere" | "torus" | "galaxy";

export interface MangoOrbitalSculptureProps {
  domains: DomainMeta[];
  activeDomain: DomainId | "all";
  hoveredDomain: DomainId | null;
  projectCounts: Record<DomainId, number>;
  onSelectDomain: (domain: DomainId | "all") => void;
  onHoverDomain: (domain: DomainId | null) => void;
  onReset: () => void;
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  targets: Record<SculptureShape, [number, number, number]>;
  size: number;
  tone: "amber" | "gold" | "emerald" | "ink";
  phase: number;
}

interface ProjectedBeacon {
  domain: DomainMeta;
  sx: number;
  sy: number;
  sz: number;
  scale: number;
  hitR: number;
}

function readIsDarkTheme(): boolean {
  if (typeof document === "undefined") return true;
  const root = document.documentElement;
  if (root.dataset.resolvedTheme === "light") return false;
  if (root.dataset.resolvedTheme === "dark") return true;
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
      return isDark ? "#fc7800" : "#c2410c";
    case "ai-gateway":
      return isDark ? "#6ea8fe" : "#1d4ed8";
    case "one-suite":
      return isDark ? "#2dd4bf" : "#0f766e";
    case "apps-security":
      return isDark ? "#a3e635" : "#4d7c0f";
    case "automation":
      return isDark ? "#fbbf24" : "#b45309";
    case "infra-games":
      return isDark ? "#50b010" : "#15803d";
  }
}

function createParticles(count: number): Particle3D[] {
  const list: Particle3D[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    // 1. Fibonacci Sphere
    const sy = 1 - 2 * t;
    const sr = Math.sqrt(Math.max(0, 1 - sy * sy));
    const sTheta = goldenAngle * i;
    const sx = Math.cos(sTheta) * sr;
    const sz = Math.sin(sTheta) * sr;

    // 2. Volumetric Torus
    const majorR = 0.82;
    const minorR = 0.34;
    const u = (i / count) * Math.PI * 2 * 13;
    const v = ((i * 7) % count) / count * Math.PI * 2;
    const tx = (majorR + minorR * Math.cos(v)) * Math.cos(u);
    const ty = minorR * Math.sin(v) * 1.15;
    const tz = (majorR + minorR * Math.cos(v)) * Math.sin(u);

    // 3. 4-Arm Logarithmic Spiral Galaxy
    const arm = i % 4;
    const armRatio = Math.pow((i / count), 0.72);
    const radius = 0.16 + armRatio * 0.96;
    const spiralAngle = (arm * Math.PI) / 2 + armRatio * 4.4 + ((i % 9) - 4) * 0.08;
    const gx = Math.cos(spiralAngle) * radius;
    const gy = ((i % 11) - 5) * 0.022 * (1 - armRatio * 0.55);
    const gz = Math.sin(spiralAngle) * radius;

    const toneRoll = i % 10;
    const tone: Particle3D["tone"] =
      toneRoll < 4 ? "amber" : toneRoll < 7 ? "gold" : toneRoll === 8 ? "emerald" : "ink";

    list.push({
      x: sx,
      y: sy,
      z: sz,
      targets: {
        sphere: [sx, sy, sz],
        torus: [tx, ty, tz],
        galaxy: [gx, gy, gz],
      },
      size: 1.0 + (i % 5) * 0.38,
      tone,
      phase: (i * 0.37) % (Math.PI * 2),
    });
  }
  return list;
}

function rotatePoint(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number
): [number, number, number] {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x * cy - z * sy;
  const z1 = x * sy + z * cy;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;
  return [x1, y2, z2];
}

export const MangoOrbitalSculpture: React.FC<MangoOrbitalSculptureProps> = ({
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

  const [shape, setShape] = useState<SculptureShape>("sphere");
  const [isDark, setIsDark] = useState<boolean>(readIsDarkTheme);
  const [paused, setPaused] = useState<boolean>(readReducedMotion);
  const [isLowPower] = useState<boolean>(detectLowPower);

  const shapeRef = useRef<SculptureShape>(shape);
  shapeRef.current = shape;
  const activeRef = useRef<DomainId | "all">(activeDomain);
  activeRef.current = activeDomain;
  const hoveredRef = useRef<DomainId | null>(hoveredDomain);
  hoveredRef.current = hoveredDomain;
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  const particlesRef = useRef<Particle3D[]>(createParticles(isLowPower ? 210 : 390));
  const yawRef = useRef<number>(-0.45);
  const pitchRef = useRef<number>(0.24);
  const targetYawRef = useRef<number | null>(null);
  const velYawRef = useRef<number>(0);
  const velPitchRef = useRef<number>(0);
  const draggingRef = useRef<boolean>(false);
  const lastPtrRef = useRef<{ x: number; y: number; downX: number; downY: number }>({
    x: 0,
    y: 0,
    downX: 0,
    downY: 0,
  });
  const cursorCanvasRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const shockwaveRef = useRef<number>(-1);
  const timeRef = useRef<number>(0);
  const inViewRef = useRef<boolean>(true);
  const beaconsRef = useRef<ProjectedBeacon[]>([]);
  const centerPosRef = useRef<{ x: number; y: number; r: number }>({ x: 260, y: 260, r: 34 });
  const paintRef = useRef<() => void>(() => undefined);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // Sync theme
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

  // Load center Mango Cat mark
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

  // Bring selected domain beacon to front and trigger pulse ripple
  useEffect(() => {
    if (activeDomain === "all") {
      targetYawRef.current = null;
      paintRef.current();
      return;
    }
    const idx = domains.findIndex((d) => d.id === activeDomain);
    if (idx < 0 || domains.length === 0) return;
    const baseAngle = (idx / domains.length) * Math.PI * 2;
    let target = -baseAngle - Math.PI / 2;
    const cur = yawRef.current;
    while (target - cur > Math.PI) target -= Math.PI * 2;
    while (target - cur < -Math.PI) target += Math.PI * 2;
    targetYawRef.current = target;
    shockwaveRef.current = 0;
    paintRef.current();
  }, [activeDomain, domains]);

  useEffect(() => {
    shockwaveRef.current = 0;
    paintRef.current();
  }, [shape]);

  // Core 3D Canvas 2D projection & RAF state machine
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const maxDpr = isLowPower ? 1.25 : 2.0;
    const minFrameMs = 1000 / (isLowPower ? 24 : 45);
    let logicalSize = 520;
    let raf = 0;
    let lastDraw = 0;
    let lastStep = 0;

    const measureCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width > 40 ? rect.width : 520;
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

    const drawLabelPill = (
      cx: number,
      cy: number,
      text: string,
      bg: string,
      border: string,
      fg: string,
      scale: number,
      maxX: number
    ) => {
      ctx.save();
      const fontSize = Math.max(9.5, Math.min(11.5, 10.5 * scale));
      ctx.font = `600 ${fontSize.toFixed(1)}px Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
      const tw = ctx.measureText(text).width;
      const padX = 8;
      const pillW = Math.ceil(tw + padX * 2);
      const pillH = 21;
      const clampedX = Math.max(pillW / 2 + 6, Math.min(maxX - pillW / 2 - 6, cx));
      const rx = clampedX - pillW / 2;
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
      ctx.fillText(text, clampedX, cy + 0.5);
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
      const sphereR = size * 0.285;
      const beaconR = size * 0.365;
      const fov = size * 1.45;
      const centerR = Math.max(24, Math.round(size * 0.068));
      centerPosRef.current = { x: cx, y: cy, r: centerR };

      ctx.clearRect(0, 0, width, height);

      const centerBg = isDark ? "rgba(12, 11, 16, 0.94)" : "rgba(255, 252, 247, 0.95)";
      const pillBg = isDark ? "rgba(14, 13, 18, 0.88)" : "rgba(255, 252, 247, 0.92)";
      const pillActiveBg = isDark ? "rgba(252, 120, 0, 0.24)" : "rgba(194, 65, 12, 0.14)";
      const labelFg = isDark ? "#f6f2eb" : "#1c1917";
      const subtleRing = isDark ? "rgba(255, 214, 168, 0.14)" : "rgba(140, 102, 58, 0.18)";

      // Volumetric core aura
      const coreGlow = ctx.createRadialGradient(cx, cy, centerR * 0.3, cx, cy, size * 0.44);
      coreGlow.addColorStop(0, isDark ? "rgba(252, 120, 0, 0.28)" : "rgba(194, 65, 12, 0.18)");
      coreGlow.addColorStop(0.5, isDark ? "rgba(252, 120, 0, 0.07)" : "rgba(217, 119, 6, 0.06)");
      coreGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dashed orbital ellipses
      ctx.save();
      ctx.strokeStyle = subtleRing;
      ctx.setLineDash([4, 7]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, beaconR, beaconR * 0.46, 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, beaconR * 0.86, beaconR * 0.38, -0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      const shock = shockwaveRef.current;
      const curTime = timeRef.current;
      const cursor = cursorCanvasRef.current;

      // Project particles
      const projectedParticles: Array<{
        sx: number;
        sy: number;
        z: number;
        r: number;
        alpha: number;
        color: string;
        nearCursor: boolean;
      }> = [];

      for (const p of particlesRef.current) {
        let px = p.x;
        let py = p.y;
        let pz = p.z;

        // Shockwave outward pulse
        if (shock >= 0 && shock <= 1.2) {
          const dist = Math.hypot(px, py, pz) || 1;
          const waveBand = Math.exp(-Math.pow((dist - shock * 1.15) * 4.5, 2));
          const push = waveBand * 0.16;
          px += (px / dist) * push;
          py += (py / dist) * push;
          pz += (pz / dist) * push;
        }

        const [rx, ry, rz] = rotatePoint(px * sphereR, py * sphereR, pz * sphereR, yaw, pitch);
        const scale = fov / (fov + rz);
        const sx = cx + rx * scale;
        const sy = cy + ry * scale;
        const depthNorm = Math.max(0, Math.min(1, (sphereR - rz) / (2 * sphereR)));
        const twinkle = 0.78 + 0.22 * Math.sin(curTime * 2.2 + p.phase);
        const alpha = (0.16 + depthNorm * 0.78) * twinkle;

        let color: string;
        if (p.tone === "amber") color = isDark ? "#fc7800" : "#c2410c";
        else if (p.tone === "gold") color = isDark ? "#fbbf24" : "#d97706";
        else if (p.tone === "emerald") color = isDark ? "#50b010" : "#15803d";
        else color = isDark ? "#f6f2eb" : "#44403c";

        const nearCursor =
          cursor.active &&
          depthNorm > 0.45 &&
          Math.hypot(sx - cursor.x, sy - cursor.y) < 78;

        projectedParticles.push({
          sx,
          sy,
          z: rz,
          r: Math.max(0.85, p.size * scale * (0.7 + depthNorm * 0.6) + (nearCursor ? 0.9 : 0)),
          alpha: nearCursor ? Math.min(1, alpha + 0.28) : alpha,
          color,
          nearCursor,
        });
      }

      // Compute 3D orbiting beacons
      const projectedBeacons: ProjectedBeacon[] = domains.map((domain, idx) => {
        const theta = (idx / domains.length) * Math.PI * 2;
        const tiltY = Math.sin(theta * 2 + 0.65) * 0.42;
        const bx = Math.cos(theta) * beaconR;
        const by = tiltY * beaconR;
        const bz = Math.sin(theta) * beaconR;
        const [rx, ry, rz] = rotatePoint(bx, by, bz, yaw, pitch * 0.8);
        const scale = fov / (fov + rz);
        return {
          domain,
          sx: cx + rx * scale,
          sy: cy + ry * scale,
          sz: rz,
          scale,
          hitR: 22,
        };
      });
      beaconsRef.current = projectedBeacons;

      // Sort back-to-front draw items: particles behind center, center emblem, particles in front
      projectedParticles.sort((a, b) => b.z - a.z);

      const drawParticle = (pt: (typeof projectedParticles)[number]) => {
        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const drawBeacon = (b: ProjectedBeacon) => {
        const isSelected = activeRef.current === b.domain.id;
        const isHovered = hoveredRef.current === b.domain.id;
        const dimmed = activeRef.current !== "all" && !isSelected && !isHovered;
        const color = getDomainPalette(b.domain.id, isDark);
        const depthFade = b.sz > 0 ? 0.65 : 1;

        ctx.save();
        ctx.globalAlpha = (dimmed ? 0.45 : 1) * depthFade;

        // Subtle connecting line to core
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = color;
        ctx.lineWidth = isSelected || isHovered ? 1.8 : 0.9;
        ctx.globalAlpha *= isSelected || isHovered ? 0.8 : 0.35;
        ctx.stroke();

        ctx.globalAlpha = (dimmed ? 0.45 : 1) * depthFade;
        const nodeR = (isSelected || isHovered ? 11.5 : 8.2) * b.scale;

        if (isSelected || isHovered) {
          ctx.beginPath();
          ctx.arc(b.sx, b.sy, nodeR + 6, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.24;
          ctx.fill();
          ctx.globalAlpha = (dimmed ? 0.45 : 1) * depthFade;
        }

        ctx.beginPath();
        ctx.arc(b.sx, b.sy, nodeR, 0, Math.PI * 2);
        ctx.fillStyle = centerBg;
        ctx.fill();
        ctx.lineWidth = isSelected || isHovered ? 2.4 : 1.8;
        ctx.strokeStyle = color;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(b.sx, b.sy, Math.max(2.4, nodeR * 0.38), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      };

      const drawBeaconLabel = (b: ProjectedBeacon) => {
        const isSelected = activeRef.current === b.domain.id;
        const isHovered = hoveredRef.current === b.domain.id;
        const dimmed = activeRef.current !== "all" && !isSelected && !isHovered;
        const color = getDomainPalette(b.domain.id, isDark);
        const depthFade = b.sz > 0 ? 0.78 : 1;

        ctx.save();
        ctx.globalAlpha = (dimmed ? 0.55 : 1) * depthFade;
        const count = projectCounts[b.domain.id] ?? 0;
        const label = `${b.domain.shortLabel} · ${count}`;
        let lx = b.sx;
        let ly = b.sy + (b.sy >= cy ? 22 : -22);
        const distCenter = Math.hypot(lx - cx, ly - cy);
        const minClear = centerR + 34;
        if (distCenter < minClear) {
          const angle = distCenter > 1 ? Math.atan2(ly - cy, lx - cx) : -Math.PI / 2;
          lx = cx + Math.cos(angle) * minClear;
          ly = cy + Math.sin(angle) * minClear;
        }
        drawLabelPill(
          lx,
          ly,
          label,
          isSelected || isHovered ? pillActiveBg : pillBg,
          isSelected || isHovered ? color : subtleRing,
          isSelected ? (isDark ? "#ffb870" : "#9a3412") : labelFg,
          Math.max(0.88, b.scale),
          width
        );
        ctx.restore();
      };

      // Back half of sphere & beacons
      for (const pt of projectedParticles) {
        if (pt.z > 0) drawParticle(pt);
      }
      const sortedBeacons = [...projectedBeacons].sort((a, b) => b.sz - a.sz);
      for (const b of sortedBeacons) {
        if (b.sz > 0) drawBeacon(b);
      }

      // Central Mango Cat Emblem
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, centerR + 6, 0, Math.PI * 2);
      ctx.strokeStyle =
        activeRef.current === "all"
          ? isDark
            ? "rgba(252, 120, 0, 0.72)"
            : "rgba(194, 65, 12, 0.65)"
          : subtleRing;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
      ctx.fillStyle = centerBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isDark ? "#fc7800" : "#c2410c";
      ctx.stroke();

      const img = logoImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, centerR - 4, 0, Math.PI * 2);
        ctx.clip();
        const drawSz = (centerR - 4) * 1.88;
        ctx.drawImage(img, cx - drawSz / 2, cy - drawSz / 2, drawSz, drawSz);
        ctx.restore();
      } else {
        ctx.fillStyle = isDark ? "#fc7800" : "#c2410c";
        ctx.font = `700 14px Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("M", cx, cy);
      }
      ctx.restore();

      // Front half of sphere particles & magnetic filaments
      const cursorPts: (typeof projectedParticles) = [];
      for (const pt of projectedParticles) {
        if (pt.z <= 0) {
          drawParticle(pt);
          if (pt.nearCursor && cursorPts.length < 18) {
            cursorPts.push(pt);
          }
        }
      }

      if (cursor.active && cursorPts.length > 0) {
        ctx.save();
        ctx.strokeStyle = isDark ? "rgba(252, 120, 0, 0.38)" : "rgba(194, 65, 12, 0.28)";
        ctx.lineWidth = 0.9;
        for (const pt of cursorPts) {
          ctx.beginPath();
          ctx.moveTo(cursor.x, cursor.y);
          ctx.lineTo(pt.sx, pt.sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Front beacons drawn before top label pass so labels never get occluded by center emblem
      for (const b of sortedBeacons) {
        if (b.sz <= 0) drawBeacon(b);
      }
      for (const b of sortedBeacons) {
        drawBeaconLabel(b);
      }
    };

    function shouldAnimate(): boolean {
      if (typeof document !== "undefined" && document.hidden) return false;
      if (!inViewRef.current) return false;
      if (draggingRef.current) return true;
      if (shockwaveRef.current >= 0 && shockwaveRef.current <= 1.25) return true;
      if (targetYawRef.current !== null && Math.abs(targetYawRef.current - yawRef.current) > 0.002) {
        return true;
      }
      // Also animate while morphing toward target geometry
      const curShape = shapeRef.current;
      for (let i = 0; i < Math.min(8, particlesRef.current.length); i += 1) {
        const p = particlesRef.current[i];
        const t = p.targets[curShape];
        if (Math.abs(p.x - t[0]) > 0.005 || Math.abs(p.y - t[1]) > 0.005) {
          return true;
        }
      }
      return !pausedRef.current;
    }

    const step = (now: number) => {
      if (now - lastDraw >= minFrameMs) {
        const dt = lastStep > 0 ? Math.min(0.06, (now - lastStep) / 1000) : 0.016;
        lastStep = now;
        lastDraw = now;
        timeRef.current += dt;

        // Smooth morph interpolation across all particles
        const curShape = shapeRef.current;
        const lerpRate = Math.min(1, dt * 5.2);
        for (const p of particlesRef.current) {
          const t = p.targets[curShape];
          p.x += (t[0] - p.x) * lerpRate;
          p.y += (t[1] - p.y) * lerpRate;
          p.z += (t[2] - p.z) * lerpRate;
        }

        if (shockwaveRef.current >= 0) {
          shockwaveRef.current += dt * 1.45;
          if (shockwaveRef.current > 1.25) shockwaveRef.current = -1;
        }

        if (!draggingRef.current) {
          if (targetYawRef.current !== null) {
            const diff = targetYawRef.current - yawRef.current;
            if (Math.abs(diff) > 0.002) {
              yawRef.current += diff * Math.min(1, dt * 6.0);
            } else {
              yawRef.current = targetYawRef.current;
            }
          } else {
            yawRef.current += velYawRef.current;
            pitchRef.current = Math.max(
              -0.65,
              Math.min(0.65, pitchRef.current + velPitchRef.current)
            );
            velYawRef.current *= 0.92;
            velPitchRef.current *= 0.92;
            if (!pausedRef.current && Math.abs(velYawRef.current) < 0.002) {
              yawRef.current += dt * 0.16;
            }
          }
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
      // Prefer front-most hit
      const ordered = [...beaconsRef.current].sort((a, b) => a.sz - b.sz);
      for (const b of ordered) {
        if (Math.hypot(x - b.sx, y - b.sy) <= b.hitR + 8) {
          return b.domain.id;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true;
      targetYawRef.current = null;
      lastPtrRef.current = {
        x: e.clientX,
        y: e.clientY,
        downX: e.clientX,
        downY: e.clientY,
      };
      if (typeof canvas.setPointerCapture === "function") {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures on synthetic events
        }
      }
      syncAnimation();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      cursorCanvasRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: e.pointerType !== "touch",
      };

      if (draggingRef.current) {
        const dx = e.clientX - lastPtrRef.current.x;
        const dy = e.clientY - lastPtrRef.current.y;
        lastPtrRef.current.x = e.clientX;
        lastPtrRef.current.y = e.clientY;
        const dYaw = dx * 0.008;
        const dPitch = dy * 0.006;
        yawRef.current += dYaw;
        pitchRef.current = Math.max(-0.65, Math.min(0.65, pitchRef.current + dPitch));
        velYawRef.current = dYaw;
        velPitchRef.current = dPitch;
        canvas.style.cursor = "grabbing";
        return;
      }

      const hit = hitTest(e.clientX, e.clientY);
      if (hit && hit !== "center") {
        canvas.style.cursor = "pointer";
        onHoverDomain(hit);
      } else if (hit === "center") {
        canvas.style.cursor = "pointer";
        onHoverDomain(null);
      } else {
        canvas.style.cursor = "grab";
        onHoverDomain(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      const moved = Math.hypot(
        e.clientX - lastPtrRef.current.downX,
        e.clientY - lastPtrRef.current.downY
      );
      if (moved < 6) {
        shockwaveRef.current = 0;
        const hit = hitTest(e.clientX, e.clientY);
        if (hit === "center") {
          onReset();
        } else if (hit) {
          onSelectDomain(activeRef.current === hit ? "all" : hit);
        }
      }
      canvas.style.cursor = "grab";
      syncAnimation();
    };

    const onPointerLeave = () => {
      cursorCanvasRef.current.active = false;
      if (!draggingRef.current) {
        onHoverDomain(null);
      }
      syncAnimation();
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

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", syncAnimation);

    syncAnimation();

    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      paintRef.current = () => undefined;
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", syncAnimation);
    };
  }, [domains, isDark, isLowPower, onHoverDomain, onReset, onSelectDomain, projectCounts]);

  useEffect(() => {
    paintRef.current();
  }, [activeDomain, hoveredDomain, paused, shape]);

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
        <Tag tone="amber" size="sm" icon="sparkles" label="3D 粒子轨道 · 拖拽旋转" />
        <span className="tabular font-mono-code rounded-full border border-[var(--line)] bg-[var(--surface)]/80 mh-glass px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-2)]">
          {activeMeta
            ? `${activeMeta.shortLabel} · ${projectCounts[activeMeta.id] ?? 0} 项`
            : `全部 ${domains.length} 大领域 · ${totalCount} 项`}
        </span>
      </div>

      <div className="relative flex w-full max-w-[520px] items-center justify-center">
        <canvas
          ref={canvasRef}
          data-constellation-canvas
          aria-label="Mango 3D 交互生态星核雕塑，可拖拽旋转或点击领域节点筛选"
          className="aspect-square w-full max-w-[520px] touch-none"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {/* Geometry Morph Switcher */}
        <div
          role="group"
          aria-label="切换 3D 粒子形态"
          className="mh-glass inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--surface)]/80 p-0.5"
        >
          {(
            [
              { id: "sphere", label: "星核" },
              { id: "torus", label: "环面" },
              { id: "galaxy", label: "星系" },
            ] as const
          ).map((item) => {
            const active = shape === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-sculpture-morph={item.id}
                aria-pressed={active}
                onClick={() => setShape(item.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  active
                    ? "bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-label={paused ? "恢复 3D 雕塑运转" : "暂停 3D 雕塑运转"}
          className="mh-glass inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/80 px-3 py-1 text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <UiIcon name={paused ? "play" : "pause"} size={12} className="text-[var(--accent)]" />
          <span>{paused ? "继续" : "暂停"}</span>
        </button>

        {activeDomain !== "all" && (
          <button
            type="button"
            onClick={onReset}
            aria-label="重置领域筛选"
            className="mh-glass inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/80 px-3 py-1 text-[11px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <UiIcon name="refresh" size={12} className="text-[var(--accent)]" />
            <span>重置</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default MangoOrbitalSculpture;
