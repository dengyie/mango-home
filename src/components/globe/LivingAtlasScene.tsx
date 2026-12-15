import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  getHubProjects,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../../data/projects";
import {
  buildArcData,
  buildInkCalligraphySplashes,
  buildInkCloudMistParticles,
  buildInkLandParticles,
  buildSumiWashParticles,
  buildWeatherParticles,
  computeTargetRotation,
  getParticleBudget,
  latLngToVector3,
  shortestAngleDelta,
} from "./globeGeo";
import { buildGoldenSpiritParticles } from "./goldenSpirit";

export interface LivingFocusTarget {
  lat: number;
  lng: number;
  nonce: number;
}

export interface LivingAtlasSceneProps {
  projects: ProjectItem[];
  regionHubs: RegionHub[];
  activeHubId: RegionHubId;
  activeProjectId: string | null;
  focusTarget: LivingFocusTarget | null;
  autoRotate: boolean;
  showWeather: boolean;
  showConnections: boolean;
  showInkMist: boolean;
  pulseNonce: number;
  onSelectHub: (hub: RegionHub) => void;
  onHoverHub: (hubId: RegionHubId | null) => void;
  onTelemetryUpdate?: (lat: number, lng: number, fps: number) => void;
  className?: string;
}

const HUB_PIN_RGB: Record<RegionHub["pinColor"], [number, number, number]> = {
  vermilion: [0.788, 0.231, 0.169],
  cobalt: [0.145, 0.329, 0.78],
};

const WEATHER_MODE_ID: Record<RegionHub["weatherKind"], number> = {
  mist: 0,
  cloudy: 1,
  rain: 2,
  breeze: 3,
};

const INNER_SPHERE_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  void main() {
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const INNER_SPHERE_FRAGMENT = /* glsl */ `
  varying vec3 vViewNormal;
  void main() {
    float ndotv = clamp(vViewNormal.z, 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.6);
    // Warm rice-paper interior transitioning to delicate sumi rim limb shadow
    vec3 col = mix(vec3(0.96, 0.953, 0.937), vec3(0.18, 0.175, 0.165), rim * 0.65);
    float alpha = mix(0.24, 0.42, rim);
    gl_FragColor = vec4(col, alpha);
  }
`;

const WASH_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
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
      pos += normalize(position) * sin(uTime * 0.55 + aPhase) * 0.003;
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(pos));
    float front = smoothstep(-0.28, 0.48, viewNormal.z);
    vAlpha = mix(0.035, 0.22, front);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const WASH_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float blot = pow(1.0 - dist * 2.0, 2.2);
    gl_FragColor = vec4(vColor, blot * vAlpha);
  }
`;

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
      displaced += normalize(position) * sin(uTime * 0.75 + aPhase) * 0.004;
    }
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(position));
    vDepthAlpha = mix(0.11, 0.96, smoothstep(-0.30, 0.42, viewNormal.z));
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * mix(0.84, 1.12, clamp(viewNormal.z * 0.5 + 0.5, 0.0, 1.0));
  }
`;

const INK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float feather = smoothstep(0.5, 0.16, dist);
    gl_FragColor = vec4(vColor, feather * vDepthAlpha);
  }
`;

const MIST_VERTEX_SHADER = /* glsl */ `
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
      float swirl = uTime * aSpeed * 0.12 + aPhase * 0.15;
      float s = sin(swirl);
      float c = cos(swirl);
      pos.xz = mat2(c, -s, s, c) * pos.xz;
      pos.y += sin(uTime * aSpeed * 0.5 + aPhase) * 0.025;
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(pos));
    float front = smoothstep(-0.22, 0.58, viewNormal.z);
    vAlpha = mix(0.025, 0.16, front);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const SPLASH_VERTEX_SHADER = /* glsl */ `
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
      pos.x += sin(uTime * aSpeed + aPhase) * 0.018;
      pos.y += cos(uTime * aSpeed * 0.8 + aPhase) * 0.018;
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vAlpha = aSize > 6.5 ? 0.22 : 0.84;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const MIST_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float smoke = pow(1.0 - dist * 2.0, 1.9);
    gl_FragColor = vec4(vColor, smoke * vAlpha);
  }
`;

const WEATHER_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uWeatherMode;
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    vColor = color;
    vec3 pos = position;
    if (uMotion > 0.5) {
      float t = uTime * aSpeed;
      if (abs(uWeatherMode - 2.0) < 0.2) {
        pos.y = mod(pos.y + 1.4 - t * 0.28 + aPhase, 2.8) - 1.4;
        pos.x += sin(t * 0.8 + aPhase) * 0.04;
      } else if (abs(uWeatherMode - 3.0) < 0.2) {
        float a = t * 0.35;
        float s = sin(a);
        float c = cos(a);
        pos.xz = mat2(c, -s, s, c) * pos.xz;
      } else {
        float a = sin(t * 0.3 + aPhase) * 0.08;
        float s = sin(a);
        float c = cos(a);
        pos.xz = mat2(c, -s, s, c) * pos.xz;
        pos.y += cos(t * 0.4 + aPhase) * 0.035;
      }
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 viewNormal = normalize(normalMatrix * normalize(pos));
    float flicker = 0.65 + 0.35 * sin(uTime * 1.4 + aPhase);
    vDepthAlpha = mix(0.08, 0.52, smoothstep(-0.35, 0.65, viewNormal.z)) * flicker;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const SPIRIT_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uPulse;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vec3 pos = position;
    if (uMotion > 0.5) {
      // Autonomous golden particle ribbon drift (Phase 2 morph target ready)
      float flow = uTime * aSpeed + aPhase;
      pos.x += sin(flow * 0.85) * 0.08 + uPulse * -0.09 * sin(aPhase);
      pos.y += cos(flow * 1.1) * 0.09 + uPulse * 0.08 * cos(aPhase);
      pos.z += sin(flow * 0.65 + 1.2) * 0.07;
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vAlpha = (0.58 + 0.38 * sin(uTime * 1.7 + aPhase)) + uPulse * 0.16;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (1.0 + uPulse * 0.25);
  }
`;

const SPIRIT_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float glow = smoothstep(0.5, 0.06, dist);
    gl_FragColor = vec4(vColor, glow * clamp(vAlpha, 0.0, 1.0));
  }
`;

export const LivingAtlasScene: React.FC<LivingAtlasSceneProps> = ({
  projects,
  regionHubs,
  activeHubId,
  focusTarget,
  autoRotate,
  showWeather,
  showConnections,
  showInkMist,
  pulseNonce,
  onSelectHub,
  onHoverHub,
  onTelemetryUpdate,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [webglReady, setWebglReady] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  const activeHubRef = useRef<RegionHubId>(activeHubId);
  activeHubRef.current = activeHubId;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const showWeatherRef = useRef(showWeather);
  showWeatherRef.current = showWeather;
  const showConnectionsRef = useRef(showConnections);
  showConnectionsRef.current = showConnections;
  const showInkMistRef = useRef(showInkMist);
  showInkMistRef.current = showInkMist;

  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const hubsRef = useRef(regionHubs);
  hubsRef.current = regionHubs;
  const onSelectHubRef = useRef(onSelectHub);
  onSelectHubRef.current = onSelectHub;
  const onHoverHubRef = useRef(onHoverHub);
  onHoverHubRef.current = onHoverHub;
  const onTelemetryRef = useRef(onTelemetryUpdate);
  onTelemetryRef.current = onTelemetryUpdate;

  const initialRot = useMemo(() => computeTargetRotation(23, 108), []);
  const rotRef = useRef({ x: initialRot.rotX, y: initialRot.rotY });
  const targetRotRef = useRef<{ x: number; y: number } | null>(null);
  const velRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const hoverPauseRef = useRef(false);
  const spiritPulseRef = useRef(0);
  const wakeLoopRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!focusTarget) return;
    const next = computeTargetRotation(focusTarget.lat, focusTarget.lng);
    targetRotRef.current = { x: next.rotX, y: next.rotY };
    velRef.current = { x: 0, y: 0 };
    wakeLoopRef.current();
  }, [focusTarget]);

  useEffect(() => {
    if (pulseNonce > 0) {
      spiritPulseRef.current = 1.0;
      wakeLoopRef.current();
    }
  }, [pulseNonce]);

  useEffect(() => {
    wakeLoopRef.current();
  }, [autoRotate, showWeather, showConnections, showInkMist, activeHubId]);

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
    const camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 25);
    camera.position.set(0, 0, 5.0);

    const globeGroup = new THREE.Group();
    globeGroup.rotation.order = "XYZ";
    globeGroup.rotation.x = rotRef.current.x;
    globeGroup.rotation.y = rotRef.current.y;
    scene.add(globeGroup);

    const globeRadius = 1.12;
    const budget = getParticleBudget(reducedMotion);

    const sharedUniforms = {
      uPixelRatio: { value: dpr },
      uScalePx: { value: 1.0 },
      uTime: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
    };

    // 1. Volumetric Rice-Paper + Subtle Limb Shadow Inner Sphere
    const innerGeo = new THREE.SphereGeometry(globeRadius * 0.985, 48, 36);
    const innerMat = new THREE.ShaderMaterial({
      vertexShader: INNER_SPHERE_VERTEX,
      fragmentShader: INNER_SPHERE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    globeGroup.add(innerMesh);

    // 2. Pass 1: Velvety Painterly Sumi-e Ink Blot Continents
    const washData = buildSumiWashParticles(budget.washCount, globeRadius);
    const washGeo = new THREE.BufferGeometry();
    washGeo.setAttribute("position", new THREE.BufferAttribute(washData.positions, 3));
    washGeo.setAttribute("color", new THREE.BufferAttribute(washData.colors, 3));
    washGeo.setAttribute("aSize", new THREE.BufferAttribute(washData.sizes, 1));
    washGeo.setAttribute("aPhase", new THREE.BufferAttribute(washData.phases, 1));

    const washMat = new THREE.ShaderMaterial({
      vertexShader: WASH_VERTEX_SHADER,
      fragmentShader: WASH_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const washPoints = new THREE.Points(washGeo, washMat);
    globeGroup.add(washPoints);

    // 3. Pass 2: Crisp Sumi-e Coastlines & Ivory Urban Pinpoints
    const landData = buildInkLandParticles(budget.grainCount, globeRadius);
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute("position", new THREE.BufferAttribute(landData.positions, 3));
    landGeo.setAttribute("color", new THREE.BufferAttribute(landData.colors, 3));
    landGeo.setAttribute("aSize", new THREE.BufferAttribute(landData.sizes, 1));
    landGeo.setAttribute("aPhase", new THREE.BufferAttribute(landData.phases, 1));

    const landMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: INK_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const landPoints = new THREE.Points(landGeo, landMat);
    globeGroup.add(landPoints);

    // 4. Pass 3a: Swirling Cyclone Ink Clouds around Globe
    const mistData = buildInkCloudMistParticles(budget.mistCount, globeRadius);
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute("position", new THREE.BufferAttribute(mistData.positions, 3));
    mistGeo.setAttribute("color", new THREE.BufferAttribute(mistData.colors, 3));
    mistGeo.setAttribute("aSize", new THREE.BufferAttribute(mistData.sizes, 1));
    mistGeo.setAttribute("aPhase", new THREE.BufferAttribute(mistData.phases, 1));
    mistGeo.setAttribute("aSpeed", new THREE.BufferAttribute(mistData.speeds, 1));

    const mistMat = new THREE.ShaderMaterial({
      vertexShader: MIST_VERTEX_SHADER,
      fragmentShader: MIST_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    globeGroup.add(mistPoints);

    // 5. Pass 3b: Expressive Chinese Calligraphy Ink-Fling Sweeps & Droplets
    const splashGroup = new THREE.Group();
    const splashData = buildInkCalligraphySplashes(budget.splashCount, globeRadius);
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute("position", new THREE.BufferAttribute(splashData.positions, 3));
    splashGeo.setAttribute("color", new THREE.BufferAttribute(splashData.colors, 3));
    splashGeo.setAttribute("aSize", new THREE.BufferAttribute(splashData.sizes, 1));
    splashGeo.setAttribute("aPhase", new THREE.BufferAttribute(splashData.phases, 1));
    splashGeo.setAttribute("aSpeed", new THREE.BufferAttribute(splashData.speeds, 1));

    const splashMat = new THREE.ShaderMaterial({
      vertexShader: SPLASH_VERTEX_SHADER,
      fragmentShader: MIST_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const splashPoints = new THREE.Points(splashGeo, splashMat);
    splashGroup.add(splashPoints);
    scene.add(splashGroup);

    // 6. Pass 4: Dynamic Climate Weather Particles Layer
    const weatherData = buildWeatherParticles(budget.weatherCount, globeRadius);
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute("position", new THREE.BufferAttribute(weatherData.positions, 3));
    weatherGeo.setAttribute("color", new THREE.BufferAttribute(weatherData.colors, 3));
    weatherGeo.setAttribute("aSize", new THREE.BufferAttribute(weatherData.sizes, 1));
    weatherGeo.setAttribute("aPhase", new THREE.BufferAttribute(weatherData.phases, 1));
    weatherGeo.setAttribute("aSpeed", new THREE.BufferAttribute(weatherData.speeds, 1));

    const weatherUniforms = {
      ...sharedUniforms,
      uWeatherMode: { value: 1 },
    };
    const weatherMat = new THREE.ShaderMaterial({
      vertexShader: WEATHER_VERTEX_SHADER,
      fragmentShader: INK_FRAGMENT_SHADER,
      uniforms: weatherUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    globeGroup.add(weatherPoints);

    // 7. Pass 5: Autonomous Flowing Golden Spirit Particle Ribbon (Phase 2 Cat Morph Ready)
    const spiritGroup = new THREE.Group();
    const spiritData = buildGoldenSpiritParticles(budget.spiritCount);
    const spiritGeo = new THREE.BufferGeometry();
    spiritGeo.setAttribute("position", new THREE.BufferAttribute(spiritData.positions, 3));
    spiritGeo.setAttribute("color", new THREE.BufferAttribute(spiritData.colors, 3));
    spiritGeo.setAttribute("aSize", new THREE.BufferAttribute(spiritData.sizes, 1));
    spiritGeo.setAttribute("aPhase", new THREE.BufferAttribute(spiritData.phases, 1));
    spiritGeo.setAttribute("aSpeed", new THREE.BufferAttribute(spiritData.speeds, 1));

    const spiritUniforms = {
      ...sharedUniforms,
      uPulse: { value: 0 },
    };
    const spiritMat = new THREE.ShaderMaterial({
      vertexShader: SPIRIT_VERTEX_SHADER,
      fragmentShader: SPIRIT_FRAGMENT_SHADER,
      uniforms: spiritUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const spiritPoints = new THREE.Points(spiritGeo, spiritMat);
    spiritGroup.add(spiritPoints);
    scene.add(spiritGroup);

    // 8. Node Connection Arcs (subtle monochrome ink-silver hairlines)
    const arcs = buildArcData(projectsRef.current, globeRadius);
    const arcGroup = new THREE.Group();
    const arcObjects: {
      mat: THREE.LineBasicMaterial;
      fromHub: RegionHubId;
      toHub: RegionHubId;
    }[] = [];

    const byProjectId = new Map(projectsRef.current.map((p) => [p.id, p]));
    for (const arc of arcs) {
      const aGeo = new THREE.BufferGeometry().setFromPoints(arc.points);
      const aMat = new THREE.LineBasicMaterial({
        color: new THREE.Color("#4A4844"),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const line = new THREE.Line(aGeo, aMat);
      arcGroup.add(line);
      const f = byProjectId.get(arc.fromId);
      const t = byProjectId.get(arc.toId);
      arcObjects.push({
        mat: aMat,
        fromHub: f?.regionHub ?? "shanghai",
        toHub: t?.regionHub ?? "tokyo",
      });
    }
    globeGroup.add(arcGroup);

    // 9. Restrained Regional Hub Coordinate Pins
    const hubVecs = new Map<RegionHubId, THREE.Vector3>();
    const hubCount = hubsRef.current.length;
    const hubPosArr = new Float32Array(hubCount * 3);
    const hubColArr = new Float32Array(hubCount * 3);
    const hubSizeArr = new Float32Array(hubCount);
    const hubPhaseArr = new Float32Array(hubCount);

    hubsRef.current.forEach((hub, idx) => {
      const v = latLngToVector3(hub.coordinates.lat, hub.coordinates.lng, globeRadius * 1.015);
      hubVecs.set(hub.id, v);
      hubPosArr[idx * 3] = v.x;
      hubPosArr[idx * 3 + 1] = v.y;
      hubPosArr[idx * 3 + 2] = v.z;
      const rgb = HUB_PIN_RGB[hub.pinColor];
      hubColArr[idx * 3] = rgb[0];
      hubColArr[idx * 3 + 1] = rgb[1];
      hubColArr[idx * 3 + 2] = rgb[2];
      hubSizeArr[idx] = 8.8;
      hubPhaseArr[idx] = idx * 0.7;
    });

    const hubGeo = new THREE.BufferGeometry();
    hubGeo.setAttribute("position", new THREE.BufferAttribute(hubPosArr, 3));
    hubGeo.setAttribute("color", new THREE.BufferAttribute(hubColArr, 3));
    hubGeo.setAttribute("aSize", new THREE.BufferAttribute(hubSizeArr, 1));
    hubGeo.setAttribute("aPhase", new THREE.BufferAttribute(hubPhaseArr, 1));

    const hubMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: INK_FRAGMENT_SHADER,
      uniforms: {
        ...sharedUniforms,
        uMotion: { value: 0 },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const hubPoints = new THREE.Points(hubGeo, hubMat);
    globeGroup.add(hubPoints);

    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#2554C7"),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const activeRing = new THREE.Line(ringGeo, ringMat);
    globeGroup.add(activeRing);

    let viewWidth = 1000;
    let viewHeight = 720;

    const layoutStage = () => {
      const rect = container.getBoundingClientRect();
      viewWidth = Math.max(300, Math.round(rect.width));
      viewHeight = Math.max(320, Math.round(rect.height));
      glRenderer.setSize(viewWidth, viewHeight, false);
      camera.aspect = viewWidth / viewHeight;

      const isMobile = viewWidth < 760;
      camera.fov = isMobile ? 42 : 34;
      camera.position.set(0, 0, isMobile ? 5.25 : 4.95);
      camera.updateProjectionMatrix();

      if (isMobile) {
        globeGroup.position.set(0, 0.06, 0);
        globeGroup.scale.setScalar(0.95);
        splashGroup.position.set(0, 0.06, 0);
        splashGroup.scale.setScalar(0.9);
        spiritGroup.position.set(0, 0.06, 0);
        spiritGroup.scale.setScalar(0.86);
      } else {
        globeGroup.position.set(0.02, 0.02, 0);
        globeGroup.scale.setScalar(1.13);
        splashGroup.position.set(0.02, 0.02, 0);
        splashGroup.scale.setScalar(1.12);
        spiritGroup.position.set(0.02, 0.02, 0);
        spiritGroup.scale.setScalar(1.06);
      }

      const scaleUnit = Math.min(viewWidth, viewHeight) / 680;
      sharedUniforms.uScalePx.value = Math.max(0.6, Math.min(1.4, scaleUnit));
    };

    layoutStage();
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(layoutStage) : null;
    resizeObserver?.observe(container);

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

    const projTmp = new THREE.Vector3();
    const normTmp = new THREE.Vector3();
    let hubScreenList: { hub: RegionHub; x: number; y: number; visible: boolean }[] = [];

    let rafId = 0;
    let firstFrameFired = false;
    let clockTime = 0;
    let prevMs: number | null = null;
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let currentFps = 60;
    let lastTelemetryReport = 0;

    const renderFrame = (nowMs: number) => {
      rafId = 0;
      if (!inView || !docVisible) return;

      const dt =
        prevMs === null
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      clockTime += dt;

      fpsAccumulator += dt;
      fpsFrames += 1;
      if (fpsAccumulator >= 0.45) {
        currentFps = Math.round(fpsFrames / fpsAccumulator);
        fpsAccumulator = 0;
        fpsFrames = 0;
      }

      sharedUniforms.uTime.value = clockTime;

      mistPoints.visible = showInkMistRef.current;
      splashPoints.visible = showInkMistRef.current;
      weatherPoints.visible = showWeatherRef.current;
      arcGroup.visible = showConnectionsRef.current;

      const currentHub =
        hubsRef.current.find((h) => h.id === activeHubRef.current) ?? hubsRef.current[0];
      if (currentHub) {
        weatherUniforms.uWeatherMode.value = WEATHER_MODE_ID[currentHub.weatherKind];
      }

      if (spiritPulseRef.current > 0.002) {
        spiritPulseRef.current *= Math.exp(-3.4 * dt);
      } else {
        spiritPulseRef.current = 0;
      }
      spiritUniforms.uPulse.value = spiritPulseRef.current;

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
          const damp = Math.exp(-4.2 * dt);
          velRef.current.x *= damp;
          velRef.current.y *= damp;

          if (
            autoRotateRef.current &&
            !hoverPauseRef.current &&
            !reducedMotion &&
            Math.abs(velRef.current.y) < 0.04
          ) {
            rotRef.current.y += dt * 0.072;
          }
        }
      }

      globeGroup.rotation.x = rotRef.current.x;
      globeGroup.rotation.y = rotRef.current.y;
      globeGroup.updateMatrixWorld();

      if (!reducedMotion) {
        splashGroup.rotation.y = Math.sin(clockTime * 0.14) * 0.05;
        spiritGroup.rotation.z = Math.sin(clockTime * 0.25) * 0.04;
      }

      for (const aObj of arcObjects) {
        const hot =
          aObj.fromHub === activeHubRef.current || aObj.toHub === activeHubRef.current;
        aObj.mat.opacity = hot ? 0.64 : 0.18;
      }

      const hSizeAttr = hubGeo.getAttribute("aSize") as THREE.BufferAttribute;
      const hSizes = hSizeAttr.array as Float32Array;
      hubsRef.current.forEach((hub, idx) => {
        const isActive = hub.id === activeHubRef.current;
        hSizes[idx] = isActive ? 14.2 : 8.5;
        if (isActive) {
          const v = hubVecs.get(hub.id);
          if (v) {
            activeRing.position.copy(v);
            activeRing.lookAt(v.clone().multiplyScalar(2));
            const pulse = 1 + (reducedMotion ? 0 : Math.sin(clockTime * 3.8) * 0.26);
            activeRing.scale.set(pulse, pulse, 1);
            ringMat.color.set(hub.pinColor === "cobalt" ? "#2554C7" : "#C93B2B");
          }
        }
      });
      hSizeAttr.needsUpdate = true;

      glRenderer.render(scene, camera);
      if (!firstFrameFired) {
        firstFrameFired = true;
        setWebglReady(true);
      }

      if (nowMs - lastTelemetryReport > 120) {
        lastTelemetryReport = nowMs;
        const centerLat = rotRef.current.x / (Math.PI / 180);
        const rawLng = (-rotRef.current.y / (Math.PI / 180)) % 360;
        const centerLng =
          rawLng > 180 ? rawLng - 360 : rawLng < -180 ? rawLng + 360 : rawLng;
        onTelemetryRef.current?.(centerLat, centerLng, currentFps);
      }

      hubScreenList = [];
      const activePills: { id: string; x: number; y: number; fade: number }[] = [];

      for (const hub of hubsRef.current) {
        const localVec = hubVecs.get(hub.id);
        const pillEl = pillRefs.current[hub.id];
        if (!localVec || !pillEl) continue;

        normTmp.copy(localVec).normalize().applyEuler(globeGroup.rotation);
        const facing = normTmp.z;

        projTmp.copy(localVec).applyMatrix4(globeGroup.matrixWorld).project(camera);
        const sx = ((projTmp.x + 1) * 0.5) * viewWidth;
        const sy = ((-projTmp.y + 1) * 0.5) * viewHeight;

        const isActive = hub.id === activeHubRef.current;
        if (facing < (isActive ? -0.05 : 0.18)) {
          pillEl.style.opacity = "0";
          pillEl.style.pointerEvents = "none";
        } else {
          const fade = isActive ? 1 : Math.min(1, Math.max(0.76, facing * 2.1));
          const leftSide = hub.id === "shanghai";
          const px = Math.max(
            12,
            Math.min(viewWidth - 168, leftSide ? sx - 150 : sx + 14)
          );
          const py = Math.max(24, Math.min(viewHeight - 58, sy - 16));
          activePills.push({ id: hub.id, x: px, y: py, fade });
          hubScreenList.push({ hub, x: sx, y: sy, visible: true });
        }
      }

      activePills.sort((a, b) => a.y - b.y);
      for (let i = 1; i < activePills.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          const dx = Math.abs(activePills[i].x - activePills[j].x);
          const dy = activePills[i].y - activePills[j].y;
          if (dx < 145 && dy < 44) {
            activePills[i].y = Math.min(viewHeight - 54, activePills[j].y + 44);
          }
        }
      }
      for (const p of activePills) {
        const el = pillRefs.current[p.id];
        if (!el) continue;
        el.style.opacity = String(p.fade.toFixed(2));
        el.style.pointerEvents = "auto";
        el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
      }

      if (!reducedMotion || targetRotRef.current || spiritPulseRef.current > 0.01) {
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

    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastMs = 0;
    let totalMove = 0;

    const hitTestHub = (clientX: number, clientY: number): RegionHub | null => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let best: RegionHub | null = null;
      let bestD = 26;
      for (const h of hubScreenList) {
        const d = Math.hypot(h.x - px, h.y - py);
        if (d < bestD) {
          bestD = d;
          best = h.hub;
        }
      }
      return best;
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
      lastMs = performance.now();
      totalMove = 0;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = "grabbing";
      startRaf();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) {
        const hit = hitTestHub(e.clientX, e.clientY);
        canvas.style.cursor = hit ? "pointer" : "grab";
        hoverPauseRef.current = Boolean(hit);
        onHoverHubRef.current(hit?.id ?? null);
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      totalMove += Math.hypot(dx, dy);
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastMs) / 1000);
      lastMs = now;
      lastX = e.clientX;
      lastY = e.clientY;

      const speed = 0.0052;
      rotRef.current.y += dx * speed;
      rotRef.current.x = Math.max(-1.15, Math.min(1.15, rotRef.current.x + dy * speed));
      velRef.current.y = (dx * speed) / dt;
      velRef.current.x = (dy * speed) / dt;
      startRaf();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      draggingRef.current = false;
      canvas.style.cursor = "grab";
      canvas.releasePointerCapture?.(e.pointerId);

      const moved = Math.max(totalMove, Math.hypot(e.clientX - startX, e.clientY - startY));
      if (moved < 7) {
        const hit = hitTestHub(e.clientX, e.clientY);
        if (hit) {
          onSelectHubRef.current(hit);
        }
      } else if (moved > 18) {
        spiritPulseRef.current = 0.9;
      }
      startRaf();
    };

    const onPointerLeave = () => {
      hoverPauseRef.current = false;
      if (!pointerDown) onHoverHubRef.current(null);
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

      innerGeo.dispose();
      innerMat.dispose();
      washGeo.dispose();
      washMat.dispose();
      landGeo.dispose();
      landMat.dispose();
      mistGeo.dispose();
      mistMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      spiritGeo.dispose();
      spiritMat.dispose();
      for (const obj of arcObjects) {
        obj.mat.dispose();
      }
      arcGroup.children.forEach((child) => {
        if ((child as THREE.Line).geometry) (child as THREE.Line).geometry.dispose();
      });
      hubGeo.dispose();
      hubMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      glRenderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-living-scene
      className={`relative select-none ${className}`}
    >
      {!fallbackMode && (
        <canvas
          ref={canvasRef}
          aria-label="黑白水墨粒子地球与飞墨粒子流"
          className={`block h-full w-full touch-none transition-opacity duration-700 ${
            webglReady ? "opacity-100" : "opacity-0"
          }`}
        />
      )}

      {fallbackMode && (
        <svg
          viewBox="0 0 600 420"
          aria-label="水墨粒子地球矢量兜底视图"
          className="h-full w-full text-[var(--atlas-ink)]"
        >
          <circle
            cx="300"
            cy="210"
            r="146"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
          <path
            d="M150 280 Q 290 190 465 155"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1.2"
          />
          <circle cx="342" cy="186" r="4" fill="var(--atlas-cobalt)" />
          <circle cx="266" cy="214" r="4" fill="var(--atlas-vermilion)" />
        </svg>
      )}

      {!fallbackMode &&
        regionHubs.map((hub) => {
          const hubProjects = getHubProjects(hub.id);
          const isActive = hub.id === activeHubId;
          const summaryName =
            hubProjects.length > 0
              ? `${hubProjects[0].name}${hubProjects.length > 1 ? ` (${hubProjects.length})` : ""}`
              : hub.label;
          return (
            <button
              key={hub.id}
              ref={(el) => {
                pillRefs.current[hub.id] = el;
              }}
              type="button"
              data-region-pill={hub.id}
              onMouseEnter={() => {
                hoverPauseRef.current = true;
                onHoverHub(hub.id);
              }}
              onMouseLeave={() => {
                hoverPauseRef.current = false;
                onHoverHub(null);
              }}
              onClick={() => onSelectHub(hub)}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`atlas-card absolute z-20 flex items-center gap-2 rounded-xl px-3 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] ${
                isActive ? "border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)]" : ""
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/80"
                style={{
                  backgroundColor:
                    hub.pinColor === "cobalt"
                      ? "var(--atlas-cobalt)"
                      : "var(--atlas-vermilion)",
                }}
              />
              <div className="min-w-0 leading-tight">
                <p className="font-atlas-mono text-[10px] font-semibold tracking-wider text-[var(--atlas-ink)]">
                  {hub.name}
                  {isActive ? " (ACTIVE)" : ""}
                </p>
                <p className="max-w-[138px] truncate text-[10px] text-[var(--atlas-ink-3)]">
                  {summaryName}
                </p>
              </div>
            </button>
          );
        })}
    </div>
  );
};

export default LivingAtlasScene;
