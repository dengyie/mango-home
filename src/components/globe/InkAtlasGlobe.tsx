import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { EXTENDED_PROJECTS, type ProjectItem } from "../../data/projects";
import {
  buildAmbientInkMotes,
  buildArcData,
  buildGraticulePositions,
  buildInkLandParticles,
  computeTargetRotation,
  getParticleBudget,
  latLngToVector3,
  shortestAngleDelta,
  type ProjectedNode,
} from "./globeGeo";

export interface GlobeFocusTarget {
  lat: number;
  lng: number;
  nonce: number;
}

export interface GlobeFrameSnapshot {
  projections: Record<string, ProjectedNode>;
  centerX: number;
  centerY: number;
  radiusPx: number;
}

export interface InkAtlasGlobeProps {
  projects: ProjectItem[];
  activeProjectId: string | null;
  selectedProjectId: string | null;
  focusTarget: GlobeFocusTarget | null;
  onHoverProject: (id: string | null) => void;
  onSelectProject: (project: ProjectItem) => void;
  onFrameProjections?: (snapshot: GlobeFrameSnapshot) => void;
  onResetAtlas?: () => void;
  className?: string;
}

const PIN_COLOR_HEX: Record<ProjectItem["pinColor"], string> = {
  vermilion: "#C93B2B",
  cobalt: "#1E40AF",
  gold: "#B8925A",
};

const PIN_COLOR_RGB: Record<ProjectItem["pinColor"], [number, number, number]> = {
  vermilion: [0.788, 0.231, 0.169],
  cobalt: [0.118, 0.251, 0.686],
  gold: [0.722, 0.573, 0.353],
};

// Initial focal point centered across Eurasia / East Asia matching gallery reference
const DEFAULT_CENTER = { lat: 24, lng: 102 };

const LAND_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    vColor = color;
    vec3 displaced = position;
    if (uMotion > 0.5) {
      float ripple = sin(uTime * 0.85 + aPhase) * 0.0045;
      displaced += normalize(position) * ripple;
    }

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(position));
    // Soft hollow-sphere front-to-back transparency
    vDepthAlpha = mix(0.14, 0.96, smoothstep(-0.32, 0.45, viewNormal.z));

    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * mix(0.8, 1.12, clamp(viewNormal.z * 0.5 + 0.5, 0.0, 1.0));
  }
`;

const LAND_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float dist = length(centered);
    if (dist > 0.5) discard;
    float edge = smoothstep(0.5, 0.16, dist);
    gl_FragColor = vec4(vColor, edge * vDepthAlpha);
  }
`;

const MOTE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vec3 pos = position;
    if (uMotion > 0.5) {
      float angle = sin(uTime * aSpeed * 0.45 + aPhase) * 0.045;
      float s = sin(angle);
      float c = cos(angle);
      pos.xz = mat2(c, -s, s, c) * pos.xz;
      pos.y += cos(uTime * aSpeed * 0.35 + aPhase) * 0.015;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(pos));
    float flicker = 0.72 + 0.28 * sin(uTime * 1.1 + aPhase);
    vAlpha = mix(0.12, 0.68, smoothstep(-0.4, 0.65, viewNormal.z)) * flicker;

    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const MOTE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float alpha = smoothstep(0.5, 0.06, dist) * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export const InkAtlasGlobe: React.FC<InkAtlasGlobeProps> = ({
  projects,
  activeProjectId,
  selectedProjectId,
  focusTarget,
  onHoverProject,
  onSelectProject,
  onFrameProjections,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const [webglReady, setWebglReady] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  const activeIdRef = useRef<string | null>(activeProjectId);
  activeIdRef.current = activeProjectId;
  const selectedIdRef = useRef<string | null>(selectedProjectId);
  selectedIdRef.current = selectedProjectId;
  const projectsRef = useRef<ProjectItem[]>(projects);
  projectsRef.current = projects;

  const onHoverRef = useRef(onHoverProject);
  onHoverRef.current = onHoverProject;
  const onSelectRef = useRef(onSelectProject);
  onSelectRef.current = onSelectProject;
  const onFrameRef = useRef(onFrameProjections);
  onFrameRef.current = onFrameProjections;

  const defaultRot = useMemo(
    () => computeTargetRotation(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
    []
  );
  const rotRef = useRef({ x: defaultRot.rotX, y: defaultRot.rotY });
  const targetRotRef = useRef<{ x: number; y: number } | null>(null);
  const velRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const wakeLoopRef = useRef<() => void>(() => undefined);

  // Smooth camera glide when focusTarget updates
  useEffect(() => {
    if (!focusTarget) return;
    const next = computeTargetRotation(focusTarget.lat, focusTarget.lng);
    targetRotRef.current = { x: next.rotX, y: next.rotY };
    velRef.current = { x: 0, y: 0 };
    wakeLoopRef.current();
  }, [focusTarget]);

  // Wake animation frame briefly when hovered/selected changes
  useEffect(() => {
    wakeLoopRef.current();
  }, [activeProjectId, selectedProjectId]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const testGl =
        canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }) ||
        canvas.getContext("webgl", {
          alpha: true,
          antialias: true,
        });
      if (!testGl) {
        setFallbackMode(true);
        return;
      }
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: testGl as WebGLRenderingContext,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    setFallbackMode(false);
    const glRenderer = renderer;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    glRenderer.setPixelRatio(dpr);
    glRenderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0, 4.18);

    const globeGroup = new THREE.Group();
    globeGroup.rotation.order = "XYZ";
    globeGroup.rotation.x = rotRef.current.x;
    globeGroup.rotation.y = rotRef.current.y;
    scene.add(globeGroup);

    // 1. Soft hollow inner veil so rear continents softly recede on light paper
    const veilGeo = new THREE.SphereGeometry(0.985, 48, 36);
    const veilMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#F4F2EE"),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const veilMesh = new THREE.Mesh(veilGeo, veilMat);
    globeGroup.add(veilMesh);

    // 2. Subtle outer architectural sphere rim & equatorial halo ring
    const ringPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i += 1) {
      const a = (i / 96) * Math.PI * 2;
      ringPoints.push(new THREE.Vector3(Math.cos(a) * 1.004, Math.sin(a) * 1.004, 0));
    }
    const rimGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
    const rimMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#141414"),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const rimLoop = new THREE.Line(rimGeo, rimMat);
    scene.add(rimLoop);

    // 3. Fine architectural latitude/longitude wireframe
    const graticuleGeo = new THREE.BufferGeometry();
    graticuleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(buildGraticulePositions(0.999), 3)
    );
    const graticuleMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#141414"),
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    });
    const graticuleLines = new THREE.LineSegments(graticuleGeo, graticuleMat);
    globeGroup.add(graticuleLines);

    // 4. Sumi-e ink & champagne gold continental point cloud
    const budget = getParticleBudget(reducedMotion);
    const landData = buildInkLandParticles(budget.landCount, 1.0);
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute("position", new THREE.BufferAttribute(landData.positions, 3));
    landGeo.setAttribute("color", new THREE.BufferAttribute(landData.colors, 3));
    landGeo.setAttribute("aSize", new THREE.BufferAttribute(landData.sizes, 1));
    landGeo.setAttribute("aPhase", new THREE.BufferAttribute(landData.phases, 1));

    const landUniforms = {
      uPixelRatio: { value: dpr },
      uScalePx: { value: 1.0 },
      uTime: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
    };
    const landMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: LAND_FRAGMENT_SHADER,
      uniforms: landUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const landPoints = new THREE.Points(landGeo, landMat);
    globeGroup.add(landPoints);

    // 5. Flowing ambient sumi & gold powder motes around sphere
    const moteData = buildAmbientInkMotes(budget.moteCount, 1.0);
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(moteData.positions, 3));
    moteGeo.setAttribute("color", new THREE.BufferAttribute(moteData.colors, 3));
    moteGeo.setAttribute("aSize", new THREE.BufferAttribute(moteData.sizes, 1));
    moteGeo.setAttribute("aPhase", new THREE.BufferAttribute(moteData.phases, 1));
    moteGeo.setAttribute("aSpeed", new THREE.BufferAttribute(moteData.speeds, 1));

    const moteUniforms = {
      uPixelRatio: { value: dpr },
      uScalePx: { value: 1.0 },
      uTime: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
    };
    const moteMat = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERTEX_SHADER,
      fragmentShader: MOTE_FRAGMENT_SHADER,
      uniforms: moteUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    globeGroup.add(motePoints);

    // 6. Intercontinental golden trajectory arcs & animated traveling particles
    const arcs = buildArcData(projectsRef.current, 1.0);
    const arcLines: {
      line: THREE.Line;
      mat: THREE.LineBasicMaterial;
      fromId: string;
      toId: string;
    }[] = [];

    for (const arc of arcs) {
      const arcGeo = new THREE.BufferGeometry().setFromPoints(arc.points);
      const arcMat = new THREE.LineBasicMaterial({
        color: new THREE.Color("#B8925A"),
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const line = new THREE.Line(arcGeo, arcMat);
      globeGroup.add(line);
      arcLines.push({ line, mat: arcMat, fromId: arc.fromId, toId: arc.toId });
    }

    const totalSparks = arcs.length * budget.arcSparksPerArc;
    const sparkPositions = new Float32Array(Math.max(1, totalSparks) * 3);
    const sparkColors = new Float32Array(Math.max(1, totalSparks) * 3);
    const sparkSizes = new Float32Array(Math.max(1, totalSparks));
    const sparkPhases = new Float32Array(Math.max(1, totalSparks));

    for (let i = 0; i < totalSparks; i += 1) {
      sparkColors[i * 3] = 0.78;
      sparkColors[i * 3 + 1] = 0.61;
      sparkColors[i * 3 + 2] = 0.36;
      sparkSizes[i] = 2.8;
      sparkPhases[i] = (i * 0.37) % 1;
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
    sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkColors, 3));
    sparkGeo.setAttribute("aSize", new THREE.BufferAttribute(sparkSizes, 1));
    sparkGeo.setAttribute("aPhase", new THREE.BufferAttribute(sparkPhases, 1));

    const sparkMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: LAND_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: landUniforms.uPixelRatio,
        uScalePx: landUniforms.uScalePx,
        uTime: { value: 0 },
        uMotion: { value: 0 },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    if (totalSparks > 0) {
      globeGroup.add(sparkPoints);
    }

    // 7. Geographic coordinate pin beacons on globe surface
    const pinLocalVecs = new Map<string, THREE.Vector3>();
    const pinCount = projectsRef.current.length;
    const pinPosArr = new Float32Array(pinCount * 3);
    const pinColArr = new Float32Array(pinCount * 3);
    const pinSizeArr = new Float32Array(pinCount);
    const pinPhaseArr = new Float32Array(pinCount);

    projectsRef.current.forEach((p, idx) => {
      const v = latLngToVector3(p.coordinates.lat, p.coordinates.lng, 1.015);
      pinLocalVecs.set(p.id, v);
      pinPosArr[idx * 3] = v.x;
      pinPosArr[idx * 3 + 1] = v.y;
      pinPosArr[idx * 3 + 2] = v.z;
      const rgb = PIN_COLOR_RGB[p.pinColor];
      pinColArr[idx * 3] = rgb[0];
      pinColArr[idx * 3 + 1] = rgb[1];
      pinColArr[idx * 3 + 2] = rgb[2];
      pinSizeArr[idx] = p.featured ? 7.8 : 5.6;
      pinPhaseArr[idx] = idx * 0.5;
    });

    const pinGeo = new THREE.BufferGeometry();
    pinGeo.setAttribute("position", new THREE.BufferAttribute(pinPosArr, 3));
    pinGeo.setAttribute("color", new THREE.BufferAttribute(pinColArr, 3));
    pinGeo.setAttribute("aSize", new THREE.BufferAttribute(pinSizeArr, 1));
    pinGeo.setAttribute("aPhase", new THREE.BufferAttribute(pinPhaseArr, 1));

    const pinMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: LAND_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: landUniforms.uPixelRatio,
        uScalePx: landUniforms.uScalePx,
        uTime: { value: 0 },
        uMotion: { value: 0 },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const pinPoints = new THREE.Points(pinGeo, pinMat);
    globeGroup.add(pinPoints);

    // Subtle concentric halo ring for active/hovered pin on sphere surface
    const haloRingPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i += 1) {
      const a = (i / 32) * Math.PI * 2;
      haloRingPts.push(new THREE.Vector3(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0));
    }
    const haloGeo = new THREE.BufferGeometry().setFromPoints(haloRingPts);
    const haloMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#C93B2B"),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const activeHalo = new THREE.Line(haloGeo, haloMat);
    activeHalo.visible = false;
    globeGroup.add(activeHalo);

    let viewWidth = 520;
    let viewHeight = 520;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      viewWidth = Math.max(240, Math.round(rect.width));
      viewHeight = Math.max(240, Math.round(rect.height));
      glRenderer.setSize(viewWidth, viewHeight, false);
      camera.aspect = viewWidth / viewHeight;
      camera.updateProjectionMatrix();
      const minDim = Math.min(viewWidth, viewHeight);
      landUniforms.uScalePx.value = Math.max(0.62, minDim / 520);
      moteUniforms.uScalePx.value = Math.max(0.62, minDim / 520);
    };

    resize();
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(container);

    // Visibility & offscreen auto-sleep controllers
    let inView = true;
    let docVisible =
      typeof document === "undefined" ? true : document.visibilityState !== "hidden";

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
              if (inView) startRaf();
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    const onVisChange = () => {
      docVisible = document.visibilityState !== "hidden";
      if (docVisible) startRaf();
    };
    document.addEventListener("visibilitychange", onVisChange);

    // Scratch vectors for zero-GC 60fps projections
    const projScratch = new THREE.Vector3();
    const worldNormalScratch = new THREE.Vector3();
    const rimScratch = new THREE.Vector3(1, 0, 0);
    const centerScratch = new THREE.Vector3(0, 0, 0);
    let projectedScreenList: { id: string; x: number; y: number; visible: boolean }[] = [];

    let rafId = 0;
    let firstFrameFired = false;
    let clockTime = 0;
    let prevMs: number | null = null;

    const renderFrame = (nowMs: number) => {
      rafId = 0;
      if (!inView || !docVisible) return;

      const dt =
        prevMs === null ? 0.016 : Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      clockTime += dt;

      landUniforms.uTime.value = clockTime;
      moteUniforms.uTime.value = clockTime;

      const activeId = activeIdRef.current ?? selectedIdRef.current;

      // Smooth focus rotation interpolation OR gentle autonomous breathing spin
      if (!draggingRef.current) {
        if (targetRotRef.current) {
          const dx = targetRotRef.current.x - rotRef.current.x;
          const dy = shortestAngleDelta(rotRef.current.y, targetRotRef.current.y);
          const ease = 1 - Math.exp(-5.4 * dt);
          rotRef.current.x += dx * ease;
          rotRef.current.y += dy * ease;
          if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002) {
            rotRef.current.x = targetRotRef.current.x;
            rotRef.current.y = targetRotRef.current.y;
            targetRotRef.current = null;
          }
        } else {
          rotRef.current.y += velRef.current.y * dt;
          rotRef.current.x = Math.max(
            -1.15,
            Math.min(1.15, rotRef.current.x + velRef.current.x * dt)
          );
          const damping = Math.exp(-4.2 * dt);
          velRef.current.x *= damping;
          velRef.current.y *= damping;

          if (!reducedMotion && Math.abs(velRef.current.y) < 0.04) {
            rotRef.current.y += dt * 0.065;
          }
        }
      }

      globeGroup.rotation.x = rotRef.current.x;
      globeGroup.rotation.y = rotRef.current.y;
      globeGroup.updateMatrixWorld();

      // Update intercontinental arc highlight & animated gold travel sparks
      for (const arcObj of arcLines) {
        const connected =
          Boolean(activeId) &&
          (arcObj.fromId === activeId || arcObj.toId === activeId);
        arcObj.mat.opacity = activeId ? (connected ? 0.88 : 0.16) : 0.42;
      }

      if (totalSparks > 0 && !reducedMotion) {
        const sparkPosAttr = sparkGeo.getAttribute("position") as THREE.BufferAttribute;
        const posArr = sparkPosAttr.array as Float32Array;
        const ptTmp = new THREE.Vector3();
        let sparkIdx = 0;
        for (let a = 0; a < arcs.length; a += 1) {
          const arc = arcs[a];
          for (let s = 0; s < budget.arcSparksPerArc; s += 1) {
            const t = (clockTime * 0.22 + a * 0.17 + s / budget.arcSparksPerArc) % 1;
            arc.curve.getPoint(t, ptTmp);
            posArr[sparkIdx * 3] = ptTmp.x;
            posArr[sparkIdx * 3 + 1] = ptTmp.y;
            posArr[sparkIdx * 3 + 2] = ptTmp.z;
            sparkIdx += 1;
          }
        }
        sparkPosAttr.needsUpdate = true;
      }

      // Highlight active pin size & place surface beacon halo
      const pinSizeAttr = pinGeo.getAttribute("aSize") as THREE.BufferAttribute;
      const pinSizes = pinSizeAttr.array as Float32Array;
      let haloSet = false;
      projectsRef.current.forEach((p, idx) => {
        const isHot = p.id === activeId;
        pinSizes[idx] = isHot ? 11.4 : p.featured ? 7.6 : 5.4;
        if (isHot) {
          const v = pinLocalVecs.get(p.id);
          if (v) {
            activeHalo.position.copy(v);
            activeHalo.lookAt(v.clone().multiplyScalar(2));
            const pulse = 1 + (reducedMotion ? 0 : Math.sin(clockTime * 4) * 0.22);
            activeHalo.scale.set(pulse, pulse, 1);
            haloMat.color.set(PIN_COLOR_HEX[p.pinColor]);
            activeHalo.visible = true;
            haloSet = true;
          }
        }
      });
      pinSizeAttr.needsUpdate = true;
      if (!haloSet) activeHalo.visible = false;

      glRenderer.render(scene, camera);
      if (!firstFrameFired) {
        firstFrameFired = true;
        setWebglReady(true);
      }

      // Project 3D coordinates to container pixels & viewport client coordinates
      const containerRect = container.getBoundingClientRect();
      centerScratch.set(0, 0, 0).project(camera);
      rimScratch.set(1, 0, 0).project(camera);
      const centerX = ((centerScratch.x + 1) * 0.5) * viewWidth + containerRect.left;
      const centerY = ((-centerScratch.y + 1) * 0.5) * viewHeight + containerRect.top;
      const rimX = ((rimScratch.x + 1) * 0.5) * viewWidth + containerRect.left;
      const radiusPx = Math.abs(rimX - centerX);

      const projections: Record<string, ProjectedNode> = {};
      projectedScreenList = [];

      for (const p of projectsRef.current) {
        const localVec = pinLocalVecs.get(p.id);
        if (!localVec) continue;
        worldNormalScratch
          .copy(localVec)
          .normalize()
          .applyEuler(globeGroup.rotation);
        const facing = worldNormalScratch.z;

        projScratch.copy(localVec).applyMatrix4(globeGroup.matrixWorld).project(camera);
        const lx = ((projScratch.x + 1) * 0.5) * viewWidth;
        const ly = ((-projScratch.y + 1) * 0.5) * viewHeight;
        const visible = facing > -0.05;

        projections[p.id] = {
          id: p.id,
          x: lx,
          y: ly,
          clientX: containerRect.left + lx,
          clientY: containerRect.top + ly,
          facing,
          visible,
        };
        projectedScreenList.push({ id: p.id, x: lx, y: ly, visible: facing > 0.16 });
      }

      // Update imperative DOM floating labels with collision separation (zero overlap)
      const activeLabels: { id: string; x: number; y: number; fade: number }[] = [];
      for (const ext of visibleFloatingLabels) {
        const el = labelElsRef.current[ext.id];
        const pr = projections[ext.id];
        if (!el || !pr) continue;
        const isHighlighted = ext.id === activeId;
        if (pr.facing < (isHighlighted ? -0.15 : 0.16)) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        } else {
          const fade = isHighlighted
            ? 1
            : Math.min(1, Math.max(0.32, (pr.facing + 0.15) * 1.4));
          const leftSide = ext.id === "open-pet" || ext.id === "cf-doh";
          const lx = Math.max(
            6,
            Math.min(viewWidth - 118, leftSide ? pr.x - 104 : pr.x + 12)
          );
          const ly = Math.max(12, Math.min(viewHeight - 28, pr.y - 11));
          activeLabels.push({ id: ext.id, x: lx, y: ly, fade });
        }
      }

      // Simple deterministic pairwise Y-deconfliction for nearby pills
      activeLabels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < activeLabels.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          const dx = Math.abs(activeLabels[i].x - activeLabels[j].x);
          const dy = activeLabels[i].y - activeLabels[j].y;
          if (dx < 96 && dy < 24) {
            activeLabels[i].y = Math.min(viewHeight - 26, activeLabels[j].y + 24);
          }
        }
      }

      for (const item of activeLabels) {
        const el = labelElsRef.current[item.id];
        if (!el) continue;
        el.style.opacity = String(item.fade.toFixed(2));
        el.style.pointerEvents = "auto";
        el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0)`;
      }

      onFrameRef.current?.({ projections, centerX, centerY, radiusPx });

      if (!reducedMotion || targetRotRef.current || Math.abs(velRef.current.y) > 0.005) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startRaf = () => {
      if (rafId || !inView || !docVisible) return;
      prevMs = null;
      rafId = requestAnimationFrame(renderFrame);
    };

    wakeLoopRef.current = startRaf;
    startRaf();

    // Pointer drag with inertia + click hit testing on globe beacons
    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastMoveMs = 0;
    let movedDist = 0;

    const findNearestPin = (clientX: number, clientY: number): string | null => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let bestId: string | null = null;
      let bestDist = 20;
      for (const item of projectedScreenList) {
        if (!item.visible) continue;
        const d = Math.hypot(item.x - px, item.y - py);
        if (d < bestDist) {
          bestDist = d;
          bestId = item.id;
        }
      }
      return bestId;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDown = true;
      draggingRef.current = true;
      targetRotRef.current = null;
      velRef.current = { x: 0, y: 0 };
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      lastMoveMs = performance.now();
      movedDist = 0;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = "grabbing";
      startRaf();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) {
        const hitId = findNearestPin(e.clientX, e.clientY);
        canvas.style.cursor = hitId ? "pointer" : "grab";
        if (hitId !== activeIdRef.current) {
          onHoverRef.current(hitId);
        }
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(e.clientX - lastX, e.clientY - lastY);
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastMoveMs) / 1000);
      lastMoveMs = now;
      lastX = e.clientX;
      lastY = e.clientY;

      const rotSpeed = 0.0052;
      rotRef.current.y += dx * rotSpeed;
      rotRef.current.x = Math.max(
        -1.15,
        Math.min(1.15, rotRef.current.x + dy * rotSpeed)
      );
      velRef.current.y = (dx * rotSpeed) / dt;
      velRef.current.x = (dy * rotSpeed) / dt;
      startRaf();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      draggingRef.current = false;
      canvas.style.cursor = "grab";
      canvas.releasePointerCapture?.(e.pointerId);

      const totalDrag = Math.max(
        movedDist,
        Math.hypot(e.clientX - startX, e.clientY - startY)
      );
      if (totalDrag < 7) {
        const hitId = findNearestPin(e.clientX, e.clientY);
        if (hitId) {
          const proj = projectsRef.current.find((p) => p.id === hitId);
          if (proj) onSelectRef.current(proj);
        }
      }
      startRaf();
    };

    const onPointerLeave = () => {
      if (!pointerDown) {
        onHoverRef.current(null);
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);

      veilGeo.dispose();
      veilMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      graticuleGeo.dispose();
      graticuleMat.dispose();
      landGeo.dispose();
      landMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      for (const a of arcLines) {
        a.line.geometry.dispose();
        a.mat.dispose();
      }
      sparkGeo.dispose();
      sparkMat.dispose();
      pinGeo.dispose();
      pinMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      glRenderer.dispose();
    };
  }, []);

  const visibleFloatingLabels = useMemo(
    () =>
      EXTENDED_PROJECTS.filter((p) =>
        ["agent-fleet", "open-pet", "cf-doh", "2fa-hub", "awesome-ui", "trader-hub"].includes(p.id)
      ),
    []
  );

  return (
    <div
      ref={containerRef}
      data-atlas-globe
      className={`relative select-none ${className}`}
    >
      {/* WebGL Canvas strictly bounded to central globe container */}
      {!fallbackMode && (
        <canvas
          ref={canvasRef}
          aria-label="交互式 3D 水墨全球项目图谱"
          className={`block h-full w-full touch-none transition-opacity duration-700 ${
            webglReady ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      {/* Clean architectural SVG sphere fallback when WebGL is disabled (JSDOM/headless) */}
      {fallbackMode && (
        <svg
          viewBox="0 0 400 400"
          aria-label="3D 水墨全球项目图谱（静态矢量降级视图）"
          className="h-full w-full text-[var(--atlas-ink)]"
        >
          <circle
            cx="200"
            cy="200"
            r="158"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
          <ellipse
            cx="200"
            cy="200"
            rx="158"
            ry="66"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="3 4"
          />
          <ellipse
            cx="200"
            cy="200"
            rx="68"
            ry="158"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="3 4"
          />
          <path
            d="M118 158 Q 210 112 284 176 Q 235 230 142 214"
            fill="none"
            stroke="var(--atlas-gold)"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
          <circle cx="242" cy="166" r="4" fill="var(--atlas-vermilion)" />
          <circle cx="136" cy="146" r="4" fill="var(--atlas-cobalt)" />
          <circle cx="228" cy="212" r="4" fill="var(--atlas-gold)" />
        </svg>
      )}

      {/* Lightweight imperative floating node pills for extended projects */}
      {!fallbackMode &&
        visibleFloatingLabels.map((item) => {
          const isActive =
            activeProjectId === item.id || selectedProjectId === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                labelElsRef.current[item.id] = el;
              }}
              type="button"
              data-globe-floating-label={item.id}
              onMouseEnter={() => onHoverProject(item.id)}
              onMouseLeave={() => onHoverProject(null)}
              onClick={() => onSelectProject(item)}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`font-atlas-mono absolute z-20 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] tracking-tight shadow-xs backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--atlas-gold)] ${
                isActive
                  ? "border-[var(--atlas-gold)] bg-[var(--atlas-surface-solid)] text-[var(--atlas-ink)]"
                  : "border-[var(--atlas-line)] bg-[var(--atlas-surface)] text-[var(--atlas-ink-2)] hover:border-[var(--atlas-line-strong)] hover:text-[var(--atlas-ink)]"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor:
                    item.pinColor === "vermilion"
                      ? "var(--atlas-vermilion)"
                      : item.pinColor === "cobalt"
                        ? "var(--atlas-cobalt)"
                        : "var(--atlas-gold)",
                }}
              />
              <span>{item.shortTag}</span>
            </button>
          );
        })}
    </div>
  );
};

export default InkAtlasGlobe;
