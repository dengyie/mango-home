import * as THREE from "three";
import { ATLAS_HEIGHT, ATLAS_WIDTH, decodeWorldAtlas } from "./worldAtlasData";
import {
  SUMI_INK_PARTICLE_B64,
  SUMI_INK_PARTICLE_COUNT,
  SUMI_OCEAN_ARC_B64,
  SUMI_OCEAN_ARC_COUNT,
  SUMI_RIDGE_STROKE_B64,
  SUMI_RIDGE_STROKE_COUNT,
  SUMI_RIDGE_STROKE_STRIDE,
} from "./sumiRidgeData";
import type { ProjectItem } from "../../data/projects";

const DEG2RAD = Math.PI / 180;

export interface ParticleBudget {
  washCount: number;
  grainCount: number;
  mistCount: number;
  weatherCount: number;
  splashCount: number;
  spiritCount: number;
  arcSparksPerArc: number;
  tier: "compact" | "balanced" | "gallery";
}

export interface InkLandParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  count: number;
}

export interface InkCloudMistData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  count: number;
}

export interface WeatherParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  count: number;
}

export interface InkSplashParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  tangents: Float32Array;
  count: number;
}

export interface ArcLink {
  id: string;
  fromId: string;
  toId: string;
  points: THREE.Vector3[];
  curve: THREE.QuadraticBezierCurve3;
}

export interface ArcPulseParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  progress: Float32Array;
  arcIndices: Uint16Array;
  speeds: Float32Array;
  count: number;
}

interface OrbitalRibbonSpec {
  rotX: number;
  rotY: number;
  rotZ: number;
  rxScale: number;
  ryScale: number;
  offsetY: number;
  arcStart: number;
  arcSpan: number;
  spread: number;
  hasLine: boolean;
}

const ORBITAL_RIBBONS: readonly OrbitalRibbonSpec[] = [
  // Primary lower-left to upper-right sweeping ink trajectory
  {
    rotX: 0.42,
    rotY: -0.35,
    rotZ: 0.48,
    rxScale: 1.24,
    ryScale: 1.15,
    offsetY: 0.02,
    arcStart: -2.4,
    arcSpan: 5.5,
    spread: 0.028,
    hasLine: true,
  },
  // Counter-tilted equatorial wisp wrapping right limb
  {
    rotX: -0.38,
    rotY: 0.28,
    rotZ: -0.44,
    rxScale: 1.28,
    ryScale: 1.14,
    offsetY: -0.04,
    arcStart: -1.6,
    arcSpan: 5.1,
    spread: 0.024,
    hasLine: true,
  },
  // High polar-tilt calligraphic loop echoing gallery sketch lines
  {
    rotX: 0.78,
    rotY: 0.46,
    rotZ: 0.24,
    rxScale: 1.32,
    ryScale: 1.16,
    offsetY: 0.05,
    arcStart: -0.8,
    arcSpan: 4.8,
    spread: 0.028,
    hasLine: true,
  },
  // Diagonal lower arc hugging the southern ink cloud
  {
    rotX: -0.66,
    rotY: -0.42,
    rotZ: 0.62,
    rxScale: 1.36,
    ryScale: 1.18,
    offsetY: -0.06,
    arcStart: 0.4,
    arcSpan: 4.9,
    spread: 0.032,
    hasLine: true,
  },
  // Outer wispy halo orbit (sparse expressive ink droplets)
  {
    rotX: 0.18,
    rotY: 0.65,
    rotZ: -0.72,
    rxScale: 1.44,
    ryScale: 1.24,
    offsetY: 0.01,
    arcStart: -2.1,
    arcSpan: 5.4,
    spread: 0.036,
    hasLine: true,
  },
  // Inner hugging silhouette current
  {
    rotX: -0.22,
    rotY: -0.58,
    rotZ: 0.18,
    rxScale: 1.14,
    ryScale: 1.12,
    offsetY: 0.03,
    arcStart: 0,
    arcSpan: Math.PI * 2,
    spread: 0.020,
    hasLine: false,
  },
  // High crest ribbon gliding behind northern hemisphere
  {
    rotX: 0.56,
    rotY: -0.72,
    rotZ: -0.32,
    rxScale: 1.4,
    ryScale: 1.22,
    offsetY: 0.04,
    arcStart: -1.2,
    arcSpan: 4.4,
    spread: 0.034,
    hasLine: false,
  },
];

function evalOrbitalRibbonPoint(
  spec: OrbitalRibbonSpec,
  t: number,
  radius: number,
  euler: THREE.Euler,
  out: THREE.Vector3
): THREE.Vector3 {
  const angle = spec.arcStart + t * spec.arcSpan;
  const rx = radius * spec.rxScale;
  const ry = radius * spec.ryScale;
  out.set(Math.cos(angle) * rx, Math.sin(angle) * ry + spec.offsetY, 0);
  out.applyEuler(euler);
  return out;
}

export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1.18
): THREE.Vector3 {
  const rLat = lat * DEG2RAD;
  const rLng = lng * DEG2RAD;
  const cosLat = Math.cos(rLat);
  return new THREE.Vector3(
    radius * cosLat * Math.sin(rLng),
    radius * Math.sin(rLat),
    radius * cosLat * Math.cos(rLng)
  );
}

export function computeTargetRotation(
  lat: number,
  lng: number
): { rotX: number; rotY: number } {
  const clampedLat = Math.max(-65, Math.min(65, lat));
  return {
    rotX: clampedLat * DEG2RAD,
    rotY: -lng * DEG2RAD,
  };
}

export function shortestAngleDelta(from: number, to: number): number {
  let delta =
    (((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) -
    Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function getParticleBudget(reducedMotion = false): ParticleBudget {
  if (typeof window === "undefined") {
    return {
      washCount: 2400,
      grainCount: 4200,
      mistCount: 800,
      weatherCount: 680,
      splashCount: 380,
      spiritCount: 0,
      arcSparksPerArc: 2,
      tier: "balanced",
    };
  }
  const width = window.innerWidth;
  const cores =
    typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  if (reducedMotion || width < 768 || cores <= 2) {
    return {
      washCount: 1400,
      grainCount: 2400,
      mistCount: 450,
      weatherCount: 400,
      splashCount: 210,
      spiritCount: 0,
      arcSparksPerArc: 1,
      tier: "compact",
    };
  }
  if (cores <= 4 || width < 1280) {
    return {
      washCount: 2400,
      grainCount: 4200,
      mistCount: 800,
      weatherCount: 680,
      splashCount: 380,
      spiritCount: 0,
      arcSparksPerArc: 2,
      tier: "balanced",
    };
  }
  return {
    washCount: 3600,
    grainCount: 5400,
    mistCount: 1100,
    weatherCount: 950,
    splashCount: 520,
    spiritCount: 0,
    arcSparksPerArc: 2,
    tier: "gallery",
  };
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbmInkNoise(lng: number, lat: number): number {
  const nx = (lng + 180) * 0.048;
  const ny = (lat + 90) * 0.048;
  let value = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 3; i += 1) {
    value += valueNoise2D(nx * freq, ny * freq) * amp;
    freq *= 2.15;
    amp *= 0.48;
  }
  return value;
}

interface LandSampler {
  coastCells: { row: number; col: number; lat: number; weight: number }[];
  interiorCells: { row: number; col: number; lat: number; weight: number }[];
  coastCdf: { cdf: Float64Array; total: number };
  interiorCdf: { cdf: Float64Array; total: number };
}

let cachedLandSampler: LandSampler | null = null;

function getLandSampler(): LandSampler {
  if (cachedLandSampler) return cachedLandSampler;
  const atlas = decodeWorldAtlas();
  const coastCells: { row: number; col: number; lat: number; weight: number }[] = [];
  const interiorCells: { row: number; col: number; lat: number; weight: number }[] = [];

  for (let row = 0; row < ATLAS_HEIGHT; row += 1) {
    const lat = 90 - ((row + 0.5) / ATLAS_HEIGHT) * 180;
    const areaWeight = Math.max(0.08, Math.cos(lat * DEG2RAD));
    for (let col = 0; col < ATLAS_WIDTH; col += 1) {
      if (atlas[row * ATLAS_WIDTH + col] === 0) continue;

      const left = atlas[row * ATLAS_WIDTH + ((col - 1 + ATLAS_WIDTH) % ATLAS_WIDTH)];
      const right = atlas[row * ATLAS_WIDTH + ((col + 1) % ATLAS_WIDTH)];
      const up = row > 0 ? atlas[(row - 1) * ATLAS_WIDTH + col] : 0;
      const down = row < ATLAS_HEIGHT - 1 ? atlas[(row + 1) * ATLAS_WIDTH + col] : 0;
      if (left === 0 || right === 0 || up === 0 || down === 0) {
        coastCells.push({ row, col, lat, weight: areaWeight });
      } else {
        interiorCells.push({ row, col, lat, weight: areaWeight });
      }
    }
  }

  const buildCdf = (cells: { weight: number }[]) => {
    const cdf = new Float64Array(cells.length);
    let total = 0;
    for (let i = 0; i < cells.length; i += 1) {
      total += cells[i].weight;
      cdf[i] = total;
    }
    return { cdf, total };
  };

  cachedLandSampler = {
    coastCells,
    interiorCells,
    coastCdf: buildCdf(coastCells),
    interiorCdf: buildCdf(interiorCells),
  };
  return cachedLandSampler;
}

function pickCell(
  cells: { row: number; col: number; lat: number }[],
  cdfData: { cdf: Float64Array; total: number },
  rng: () => number
) {
  const r = rng() * cdfData.total;
  let lo = 0;
  let hi = cells.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cdfData.cdf[mid] < r) lo = mid + 1;
    else hi = mid;
  }
  return cells[lo];
}

/**
 * Pass 1: Overlapping painterly Sumi-e ink-wash blots pooling inside continents.
 */
export function buildSumiWashParticles(
  targetCount: number,
  radius = 1.18
): InkLandParticleData {
  const sampler = getLandSampler();
  const rng = mulberry32(9102026);
  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);

  const cellLngStep = 360 / ATLAS_WIDTH;
  const cellLatStep = 180 / ATLAS_HEIGHT;

  for (let i = 0; i < targetCount; i += 1) {
    const useCoast = i < targetCount * 0.25 && sampler.coastCells.length > 0;
    const cell = useCoast
      ? pickCell(sampler.coastCells, sampler.coastCdf, rng)
      : pickCell(sampler.interiorCells, sampler.interiorCdf, rng);

    const baseLng = (cell.col / ATLAS_WIDTH) * 360 - 180;
    const baseLat = 90 - (cell.row / ATLAS_HEIGHT) * 180;
    const lng = baseLng + rng() * cellLngStep;
    const lat = baseLat - rng() * cellLatStep;

    const r = radius * (0.996 + rng() * 0.005);
    const v = latLngToVector3(lat, lng, r);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;

    const wash = fbmInkNoise(lng, lat);
    const gray = Math.max(0.05, Math.min(0.42, 0.06 + (1 - wash) * 0.34));
    colors[i * 3] = gray;
    colors[i * 3 + 1] = gray;
    colors[i * 3 + 2] = gray;

    sizes[i] = 6.0 + rng() * 9.0;
    phases[i] = rng() * Math.PI * 2;
  }

  return { positions, colors, sizes, phases, count: targetCount };
}

/**
 * Continental pine-soot & ivory micro-granulation shell strictly inside landmasses.
 * Preserves |R - B| < 0.08 invariant across every particle.
 */
export function buildInkLandParticles(
  targetCount: number,
  radius = 1.18
): InkLandParticleData {
  const sampler = getLandSampler();
  const rng = mulberry32(20261216);

  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);

  const deepPine = [0.215, 0.204, 0.184];
  const warmUmber = [0.335, 0.318, 0.292];
  const midTea = [0.485, 0.464, 0.432];
  const paleTea = [0.655, 0.634, 0.600];
  const ivoryPinpoint = [0.98, 0.956, 0.908];

  const cellLngStep = 360 / ATLAS_WIDTH;
  const cellLatStep = 180 / ATLAS_HEIGHT;
  const coastSplit = Math.floor(targetCount * 0.24);

  for (let i = 0; i < targetCount; i += 1) {
    const isCoast = i < coastSplit && sampler.coastCells.length > 0;
    const cell = isCoast
      ? pickCell(sampler.coastCells, sampler.coastCdf, rng)
      : pickCell(sampler.interiorCells, sampler.interiorCdf, rng);

    const baseLng = (cell.col / ATLAS_WIDTH) * 360 - 180;
    const baseLat = 90 - (cell.row / ATLAS_HEIGHT) * 180;
    const lng = baseLng + rng() * cellLngStep;
    const lat = Math.max(-85, Math.min(85, baseLat - rng() * cellLatStep));

    const rShell = radius * (1.012 + rng() * 0.006);
    const vec = latLngToVector3(lat, lng, rShell);
    positions[i * 3] = vec.x;
    positions[i * 3 + 1] = vec.y;
    positions[i * 3 + 2] = vec.z;

    const wash = fbmInkNoise(lng, lat);
    const speck = rng();

    let rgb: number[];
    let sz: number;

    if (isCoast && Math.abs(lat) < 48 && speck < 0.04) {
      rgb = ivoryPinpoint;
      sz = 1.05 + rng() * 0.85;
    } else if (wash < 0.32) {
      rgb = paleTea;
      sz = 0.82 + rng() * 0.78;
    } else if (wash < 0.58) {
      rgb = midTea;
      sz = 0.90 + rng() * 0.88;
    } else if (wash < 0.82) {
      rgb = warmUmber;
      sz = 0.98 + rng() * 0.95;
    } else {
      rgb = deepPine;
      sz = 1.02 + rng() * 1.0;
    }

    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
    sizes[i] = sz;
    phases[i] = rng() * Math.PI * 2;
  }

  return { positions, colors, sizes, phases, count: targetCount };
}

/**
 * Choreographed tangential orbital Fei-Mo (飞墨) ribbon droplets (80%) + soft asymmetric mist plumes (20%).
 * Tightly bounded to < 1.32R so test invariant (< 1.65R) holds with clean rice-paper margins (zero random pepper!).
 */
export function buildInkCalligraphySplashes(
  targetCount: number,
  radius = 1.18
): InkSplashParticleData {
  const rng = mulberry32(558812);
  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);
  const speeds = new Float32Array(targetCount);
  const tangents = new Float32Array(targetCount * 3);

  const eulers = ORBITAL_RIBBONS.map(
    (s) => new THREE.Euler(s.rotX, s.rotY, s.rotZ, "XYZ")
  );
  const pt = new THREE.Vector3();
  const ptNext = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const streamSplit = Math.floor(targetCount * 0.82);
  const maxAllowedRadius = radius * 1.26;

  for (let i = 0; i < targetCount; i += 1) {
    if (i < streamSplit) {
      const rIdx = i % ORBITAL_RIBBONS.length;
      const spec = ORBITAL_RIBBONS[rIdx];
      const euler = eulers[rIdx];
      // Cluster droplets along calligraphic brush-flick nodes along each orbital ribbon!
      const clusterNode = (i % 5) * 0.19 + 0.08;
      const t = Math.max(0.02, Math.min(0.98, clusterNode + (rng() - 0.5) * 0.14));
      evalOrbitalRibbonPoint(spec, t, radius, euler, pt);
      evalOrbitalRibbonPoint(spec, Math.min(1, t + 0.008), radius, euler, ptNext);
      tang.copy(ptNext).sub(pt);
      if (tang.lengthSq() < 1e-6) tang.set(0, 1, 0);
      tang.normalize();

      const belly = Math.sin(Math.max(0.05, Math.min(0.95, t)) * Math.PI);
      const radialScatter = (rng() - 0.5) * spec.spread * radius * (0.42 + belly * 0.65);
      const lateralScatter = (rng() - 0.5) * spec.spread * radius * (0.42 + belly * 0.58);
      const normPt = pt.clone().normalize();
      pt.addScaledVector(normPt, radialScatter);
      pt.z += lateralScatter * 0.45;
      if (pt.length() > maxAllowedRadius) {
        pt.setLength(maxAllowedRadius);
      }

      const isMother = rng() < 0.14;
      const shade = isMother ? 0.12 + rng() * 0.12 : 0.24 + rng() * 0.24;
      positions[i * 3] = pt.x;
      positions[i * 3 + 1] = pt.y;
      positions[i * 3 + 2] = pt.z;
      colors[i * 3] = shade + 0.008;
      colors[i * 3 + 1] = shade + 0.004;
      colors[i * 3 + 2] = shade - 0.004;
      sizes[i] = isMother ? 3.2 + rng() * 1.6 : 1.25 + rng() * 1.35;
      phases[i] = t * Math.PI * 2 + rng() * 0.8;
      speeds[i] = 0.28 + rng() * 0.48;
      tangents[i * 3] = tang.x;
      tangents[i * 3 + 1] = tang.y;
      tangents[i * 3 + 2] = tang.z;
    } else {
      // Soft painterly Sumi-e ink-vapor wash blots (large soft smoke puffs, NOT dark pepper specks!)
      const anchorAngle = i % 2 === 0 ? -2.42 : 0.46;
      const angle = anchorAngle + (rng() - 0.5) * 0.62;
      const curlRadius = radius * (1.03 + Math.pow(rng(), 1.2) * 0.12);
      pt.set(
        Math.cos(angle) * curlRadius,
        Math.sin(angle) * curlRadius * 0.94,
        (rng() - 0.5) * radius * 0.36
      );
      if (pt.length() > maxAllowedRadius) {
        pt.setLength(maxAllowedRadius);
      }

      positions[i * 3] = pt.x;
      positions[i * 3 + 1] = pt.y;
      positions[i * 3 + 2] = pt.z;

      const shade = 0.38 + rng() * 0.22;
      colors[i * 3] = shade + 0.008;
      colors[i * 3 + 1] = shade + 0.004;
      colors[i * 3 + 2] = shade - 0.004;
      sizes[i] = 7.4 + rng() * 4.8; // Renders via multi-lobe wash blot path (vSize > 6.8)
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.16 + rng() * 0.28;
      tangents[i * 3] = Math.cos(angle + Math.PI * 0.5) * 0.75;
      tangents[i * 3 + 1] = Math.sin(angle + Math.PI * 0.5) * 0.75;
      tangents[i * 3 + 2] = 0.22;
    }
  }

  return { positions, colors, sizes, phases, speeds, tangents, count: targetCount };
}

/**
 * Generates 5 ultra-thin curved 3D hairline arcs aligned with the primary calligraphic orbits.
 */
export function buildCalligraphyCurveLines(radius = 1.18): THREE.Vector3[][] {
  const lines: THREE.Vector3[][] = [];
  const tmp = new THREE.Vector3();
  const segments = 96;

  for (const spec of ORBITAL_RIBBONS) {
    if (!spec.hasLine) continue;
    const euler = new THREE.Euler(spec.rotX, spec.rotY, spec.rotZ, "XYZ");
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= segments; s += 1) {
      const t = s / segments;
      evalOrbitalRibbonPoint(spec, t, radius, euler, tmp);
      pts.push(tmp.clone());
    }
    lines.push(pts);
  }

  return lines;
}

/**
 * Swirling painterly Sumi-e cyclone & cloud wisps enveloping the globe surface.
 */
export function buildInkCloudMistParticles(
  count: number,
  radius = 1.18
): InkCloudMistData {
  const rng = mulberry32(4172026);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    let lat: number;
    let lng: number;

    if (i < count * 0.44) {
      const arm = i % 3;
      const u = rng();
      const angle = u * Math.PI * 4.5 + arm * ((Math.PI * 2) / 3);
      const spread = 5 + u * 32 + (rng() - 0.5) * 6;
      lat = 22 + Math.sin(angle) * spread * 0.72;
      lng = 126 + Math.cos(angle) * spread * 0.95;
    } else if (i < count * 0.74) {
      const u = rng();
      const angle = u * Math.PI * 3.5;
      const spread = 6 + u * 30 + (rng() - 0.5) * 7;
      lat = -10 + Math.sin(angle + 1.1) * spread * 0.65;
      lng = 72 + Math.cos(angle) * spread;
    } else {
      lat = (rng() - 0.5) * 140;
      lng = (rng() - 0.5) * 360;
    }

    const shell = radius * (1.018 + Math.pow(rng(), 1.35) * 0.088);
    const v = latLngToVector3(lat, lng, shell);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;

    const shade = 0.42 + rng() * 0.28;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;

    sizes[i] = 8.0 + rng() * 10.5;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.16 + rng() * 0.32;
  }

  return { positions, colors, sizes, phases, speeds, count };
}

/**
 * Atmospheric climate weather streaks tightly hugging the 1.04R–1.20R shell.
 */
export function buildWeatherParticles(
  count: number,
  radius = 1.18
): WeatherParticleData {
  const rng = mulberry32(883192);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const shell = radius * (1.005 + rng() * 0.045);

    positions[i * 3] = shell * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = shell * Math.cos(phi);
    positions[i * 3 + 2] = shell * Math.sin(phi) * Math.sin(theta);

    const gray = 0.56 + rng() * 0.22;
    colors[i * 3] = gray;
    colors[i * 3 + 1] = gray;
    colors[i * 3 + 2] = gray;

    sizes[i] = 1.05 + rng() * 1.85;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.35 + rng() * 0.85;
  }

  return { positions, colors, sizes, phases, speeds, count };
}

/**
 * Deduplicates bidirectional project connections and computes elevated quadratic Bezier arcs.
 */
export function buildArcData(
  projects: ProjectItem[],
  radius = 1.18
): ArcLink[] {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const seenPairs = new Set<string>();
  const arcs: ArcLink[] = [];

  for (const from of projects) {
    if (!from.connections) continue;
    for (const targetId of from.connections) {
      const to = byId.get(targetId);
      if (!to || from.id === to.id) continue;
      const key =
        from.id < to.id ? `${from.id}::${to.id}` : `${to.id}::${from.id}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);

      const start = latLngToVector3(
        from.coordinates.lat,
        from.coordinates.lng,
        radius * 1.032
      );
      const end = latLngToVector3(
        to.coordinates.lat,
        to.coordinates.lng,
        radius * 1.032
      );
      const dist = start.distanceTo(end);
      const lift = radius * (0.08 + Math.min(0.36, dist * 0.2));
      const mid = start.clone().add(end).multiplyScalar(0.5);
      if (mid.lengthSq() < 1e-4) {
        mid.set(0, 1, 0);
      }
      mid.normalize().multiplyScalar(radius + lift);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      arcs.push({
        id: key,
        fromId: from.id,
        toId: to.id,
        curve,
        points: curve.getPoints(48),
      });
    }
  }

  return arcs;
}

/**
 * Generates golden-ivory light pulses gliding continuously along geodesic hub arcs.
 */
export function buildArcPulseData(
  arcs: ArcLink[],
  sparksPerArc = 2
): ArcPulseParticleData {
  const safeSparks = Math.max(1, sparksPerArc);
  const count = arcs.length * safeSparks;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const progress = new Float32Array(count);
  const arcIndices = new Uint16Array(count);
  const speeds = new Float32Array(count);

  const rng = mulberry32(314159);
  for (let a = 0; a < arcs.length; a += 1) {
    const arc = arcs[a];
    for (let s = 0; s < safeSparks; s += 1) {
      const idx = a * safeSparks + s;
      const t = ((s / safeSparks) + rng() * 0.3) % 1;
      const pt = arc.curve.getPoint(t);

      positions[idx * 3] = pt.x;
      positions[idx * 3 + 1] = pt.y;
      positions[idx * 3 + 2] = pt.z;

      const warmCore = rng() < 0.45;
      colors[idx * 3] = warmCore ? 0.99 : 0.93;
      colors[idx * 3 + 1] = warmCore ? 0.94 : 0.74;
      colors[idx * 3 + 2] = warmCore ? 0.8 : 0.42;

      sizes[idx] = warmCore ? 4.4 : 3.4;
      progress[idx] = t;
      arcIndices[idx] = a;
      speeds[idx] = 0.16 + rng() * 0.12;
    }
  }

  return { positions, colors, sizes, progress, arcIndices, speeds, count };
}

/**
 * Generates a smoothed 240x120 continental height/mask grid from bundled Natural Earth RLE data
 * so the WebGL globe renders organic watercolor landmasses on Frame 0 before high-res textures arrive.
 */
export function buildProceduralBaseLandGrid(): Uint8Array {
  const atlas = decodeWorldAtlas();
  const total = ATLAS_WIDTH * ATLAS_HEIGHT;
  const bufA = new Float32Array(total);
  const bufB = new Float32Array(total);

  for (let i = 0; i < total; i += 1) {
    bufA[i] = atlas[i] > 0 ? 255 : 0;
  }

  for (let pass = 0; pass < 2; pass += 1) {
    for (let r = 0; r < ATLAS_HEIGHT; r += 1) {
      const rowOff = r * ATLAS_WIDTH;
      for (let c = 0; c < ATLAS_WIDTH; c += 1) {
        const cPrev = (c - 1 + ATLAS_WIDTH) % ATLAS_WIDTH;
        const cNext = (c + 1) % ATLAS_WIDTH;
        bufB[rowOff + c] =
          (bufA[rowOff + cPrev] + 2 * bufA[rowOff + c] + bufA[rowOff + cNext]) * 0.25;
      }
    }
    for (let r = 0; r < ATLAS_HEIGHT; r += 1) {
      const rPrev = Math.max(0, r - 1) * ATLAS_WIDTH;
      const rCurr = r * ATLAS_WIDTH;
      const rNext = Math.min(ATLAS_HEIGHT - 1, r + 1) * ATLAS_WIDTH;
      for (let c = 0; c < ATLAS_WIDTH; c += 1) {
        bufA[rCurr + c] = (bufB[rPrev + c] + 2 * bufB[rCurr + c] + bufB[rNext + c]) * 0.25;
      }
    }
  }

  const grid = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    grid[i] = Math.max(0, Math.min(255, Math.round(bufA[i])));
  }
  return grid;
}

export function buildBaseLandTextureData(): Uint8Array {
  const grid = buildProceduralBaseLandGrid();
  const rgba = new Uint8Array(grid.length * 4);
  for (let i = 0; i < grid.length; i += 1) {
    const v = grid[i];
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v;
    rgba[i * 4 + 2] = v;
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

export interface RouteARidgeStrokeData {
  positions: Float32Array;
  vertexNormals: Float32Array;
  curveDirs: Float32Array;
  uvs: Float32Array;
  metas: Float32Array;
  indices: Uint32Array;
  anchors: Float32Array;
  normals: Float32Array;
  tangents: Float32Array;
  count: number;
  stationsPerStroke: number;
}

export interface RouteASumiParticleData {
  positions: Float32Array;
  normals: Float32Array;
  tangents: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  kinds: Float32Array;
  count: number;
}

export interface OceanCurrentParticleData {
  positions: Float32Array;
  p0s: Float32Array;
  p1s: Float32Array;
  p2s: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  count: number;
}

function decodeInt16Base64(b64: string): Int16Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

function catmullRomVec3OnSphere(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const t2 = t * t;
  const t3 = t2 * t;
  out.x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
  out.y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
  out.z =
    0.5 *
    (2 * p1.z +
      (-p0.z + p2.z) * t +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);
  return out.normalize();
}

export function buildRouteARidgeStrokes(
  maxInstances = SUMI_RIDGE_STROKE_COUNT,
  radius = 1.18
): RouteARidgeStrokeData {
  const raw = decodeInt16Base64(SUMI_RIDGE_STROKE_B64);
  const strideInts = SUMI_RIDGE_STROKE_STRIDE;
  const totalAvailable = Math.min(
    SUMI_RIDGE_STROKE_COUNT,
    Math.floor(raw.length / strideInts)
  );
  const count = Math.max(1, Math.min(totalAvailable, maxInstances));

  const waypointsCount = 7;
  const subdiv = 2;
  const stations = (waypointsCount - 1) * subdiv + 1;
  const vertsPerStroke = stations * 2;
  const trisPerStroke = (stations - 1) * 2;

  const positions = new Float32Array(count * vertsPerStroke * 3);
  const vertexNormals = new Float32Array(count * vertsPerStroke * 3);
  const curveDirs = new Float32Array(count * vertsPerStroke * 3);
  const uvs = new Float32Array(count * vertsPerStroke * 2);
  const metas = new Float32Array(count * vertsPerStroke * 4);
  const indices = new Uint32Array(count * trisPerStroke * 3);

  const anchors = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const tangents = new Float32Array(count * 3);

  const rng = mulberry32(20261228);
  const stepStride = Math.max(1, Math.floor(totalAvailable / count));

  const wpVecs = Array.from({ length: waypointsCount }, () => new THREE.Vector3());
  const stNormals = Array.from({ length: stations }, () => new THREE.Vector3());
  const stPoints = Array.from({ length: stations }, () => new THREE.Vector3());
  const dirTmp = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    const srcIdx = Math.min(totalAvailable - 1, i * stepStride);
    const off = srcIdx * strideInts;

    for (let k = 0; k < waypointsCount; k += 1) {
      const lat = raw[off + k * 2] / 320.0;
      const lng = raw[off + k * 2 + 1] / 90.0;
      wpVecs[k].copy(latLngToVector3(lat, lng, 1.0)).normalize();
    }

    const elev = Math.max(0.05, Math.min(1.0, raw[off + 14] / 30000.0));
    const wScale = Math.max(0.5, Math.min(1.6, raw[off + 15] / 10000.0));
    const tone = Math.max(0.06, Math.min(0.45, raw[off + 16] / 30000.0));
    const seed = rng() * Math.PI * 2;

    for (let seg = 0; seg < waypointsCount - 1; seg += 1) {
      const p0 = wpVecs[Math.max(0, seg - 1)];
      const p1 = wpVecs[seg];
      const p2 = wpVecs[seg + 1];
      const p3 = wpVecs[Math.min(waypointsCount - 1, seg + 2)];
      const sMax = seg === waypointsCount - 2 ? subdiv : subdiv - 1;
      for (let sub = 0; sub <= sMax; sub += 1) {
        const stIdx = seg * subdiv + sub;
        catmullRomVec3OnSphere(p0, p1, p2, p3, sub / subdiv, stNormals[stIdx]);
        const rStation = radius * (1.013 + Math.pow(elev, 1.1) * 0.054);
        stPoints[stIdx].copy(stNormals[stIdx]).multiplyScalar(rStation);
      }
    }

    const midIdx = Math.floor(stations / 2);
    anchors[i * 3] = stPoints[midIdx].x;
    anchors[i * 3 + 1] = stPoints[midIdx].y;
    anchors[i * 3 + 2] = stPoints[midIdx].z;
    normals[i * 3] = stNormals[midIdx].x;
    normals[i * 3 + 1] = stNormals[midIdx].y;
    normals[i * 3 + 2] = stNormals[midIdx].z;

    const vBase = i * vertsPerStroke;
    for (let s = 0; s < stations; s += 1) {
      const prevPt = stPoints[Math.max(0, s - 1)];
      const nextPt = stPoints[Math.min(stations - 1, s + 1)];
      dirTmp.subVectors(nextPt, prevPt);
      const nDot = dirTmp.dot(stNormals[s]);
      dirTmp.addScaledVector(stNormals[s], -nDot);
      if (dirTmp.lengthSq() < 1e-10) {
        dirTmp.set(-stNormals[s].z, 0, stNormals[s].x);
      }
      dirTmp.normalize();

      if (s === midIdx) {
        tangents[i * 3] = dirTmp.x;
        tangents[i * 3 + 1] = dirTmp.y;
        tangents[i * 3 + 2] = dirTmp.z;
      }

      const t = s / (stations - 1);
      for (let side = 0; side < 2; side += 1) {
        const vIdx = vBase + s * 2 + side;
        positions[vIdx * 3] = stPoints[s].x;
        positions[vIdx * 3 + 1] = stPoints[s].y;
        positions[vIdx * 3 + 2] = stPoints[s].z;
        vertexNormals[vIdx * 3] = stNormals[s].x;
        vertexNormals[vIdx * 3 + 1] = stNormals[s].y;
        vertexNormals[vIdx * 3 + 2] = stNormals[s].z;
        curveDirs[vIdx * 3] = dirTmp.x;
        curveDirs[vIdx * 3 + 1] = dirTmp.y;
        curveDirs[vIdx * 3 + 2] = dirTmp.z;
        uvs[vIdx * 2] = t;
        uvs[vIdx * 2 + 1] = side;
        metas[vIdx * 4] = wScale;
        metas[vIdx * 4 + 1] = elev;
        metas[vIdx * 4 + 2] = tone;
        metas[vIdx * 4 + 3] = seed;
      }

      if (s < stations - 1) {
        const iOff = (i * trisPerStroke + s * 2) * 3;
        const a = vBase + s * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[iOff] = a;
        indices[iOff + 1] = c;
        indices[iOff + 2] = b;
        indices[iOff + 3] = b;
        indices[iOff + 4] = c;
        indices[iOff + 5] = d;
      }
    }
  }

  return {
    positions,
    vertexNormals,
    curveDirs,
    uvs,
    metas,
    indices,
    anchors,
    normals,
    tangents,
    count,
    stationsPerStroke: stations,
  };
}

/**
 * Builds 3-Stratum 3D-Elevation-Matched Clustered Sumi-e Particles:
 * - kind 0: Clustered wind-swept coastal headland & archipelago mother-child droplets
 * - kind 1: Elevated 3D mountain-crest Dian-Tai accents + floating mountain-mist vapor puffs
 * - kind 2: Volumetric ascending golden-ivory metropolitan & 6-hub starlight embers
 */
export function buildRouteASumiParticles(
  maxParticles = SUMI_INK_PARTICLE_COUNT,
  radius = 1.18
): RouteASumiParticleData {
  const raw = decodeInt16Base64(SUMI_INK_PARTICLE_B64);
  const totalAvailable = Math.min(SUMI_INK_PARTICLE_COUNT, Math.floor(raw.length / 5));
  const count = Math.max(1, Math.min(totalAvailable, maxParticles));

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const tangents = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const kinds = new Float32Array(count);
  const rng = mulberry32(20261229);

  for (let i = 0; i < count; i += 1) {
    const srcIdx = Math.min(totalAvailable - 1, Math.floor((i * totalAvailable) / count));
    const off = srcIdx * 5;
    const lat = raw[off] / 320.0;
    const lng = raw[off + 1] / 180.0;
    const ang = raw[off + 2] / 10000.0;
    const totLift = Math.max(0.002, Math.min(0.135, raw[off + 3] / 250000.0));
    const packed = raw[off + 4];
    const kind = (packed >> 13) & 0x3;
    const szNorm = Math.max(0.05, Math.min(1.0, ((packed >> 7) & 0x3f) / 63.0));
    const tnNorm = Math.max(0.03, Math.min(1.0, (packed & 0x7f) / 127.0));

    const rLat = lat * DEG2RAD;
    const rLng = lng * DEG2RAD;
    const cosLat = Math.cos(rLat);
    const sinLat = Math.sin(rLat);
    const cosLng = Math.cos(rLng);
    const sinLng = Math.sin(rLng);

    const nx = cosLat * sinLng;
    const ny = sinLat;
    const nz = cosLat * cosLng;

    const ex = cosLng;
    const ez = -sinLng;
    const nox = -sinLat * sinLng;
    const noy = cosLat;
    const noz = -sinLat * cosLng;

    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    let tx = ex * sa + nox * ca;
    let ty = noy * ca;
    let tz = ez * sa + noz * ca;
    const tLen = Math.hypot(tx, ty, tz) || 1.0;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    const rElev = radius * (1.0 + totLift);
    positions[i * 3] = nx * rElev;
    positions[i * 3 + 1] = ny * rElev;
    positions[i * 3 + 2] = nz * rElev;

    normals[i * 3] = nx;
    normals[i * 3 + 1] = ny;
    normals[i * 3 + 2] = nz;

    tangents[i * 3] = tx;
    tangents[i * 3 + 1] = ty;
    tangents[i * 3 + 2] = tz;

    kinds[i] = kind;
    if (kind === 2) {
      // Warm luminous golden-ivory rising metropolitan starlight ember (#FCEAA6 -> #F2BA56)
      colors[i * 3] = 0.96 + 0.035 * tnNorm;
      colors[i * 3 + 1] = 0.78 + 0.16 * tnNorm;
      colors[i * 3 + 2] = 0.40 + 0.36 * tnNorm;
      sizes[i] = 1.85 + szNorm * 2.75;
    } else if (kind === 1 && tnNorm > 0.30) {
      // Soft charcoal-mist mountain vapor mote hovering above 3D mountain peaks (monochrome <= 0.30)
      const mistTone = 0.255 + (tnNorm - 0.30) * 0.14;
      colors[i * 3] = Math.min(0.295, mistTone + 0.005);
      colors[i * 3 + 1] = Math.min(0.292, mistTone + 0.002);
      colors[i * 3 + 2] = Math.max(0.03, mistTone - 0.004);
      sizes[i] = 4.6 + szNorm * 2.6;
    } else {
      const inkTone = Math.min(0.26, tnNorm);
      colors[i * 3] = inkTone + 0.005;
      colors[i * 3 + 1] = inkTone + 0.002;
      colors[i * 3 + 2] = Math.max(0.03, inkTone - 0.003);
      sizes[i] = kind === 1 ? 1.35 + szNorm * 2.25 : 1.25 + szNorm * 3.15;
    }
    phases[i] = rng() * Math.PI * 2;
  }

  return { positions, normals, tangents, colors, sizes, phases, kinds, count };
}

/**
 * Builds coast-hugging Bezier ocean-current comet droplets (Kuroshio, South China Sea, Indian & Atlantic Gyres).
 * Placed safely at 1.0068R above exact sea level (1.0000R) so zero droplets are occluded by earthMesh!
 */
export function buildOceanCurrentParticles(
  maxArcs = SUMI_OCEAN_ARC_COUNT,
  particlesPerArc = 3,
  radius = 1.18
): OceanCurrentParticleData {
  const raw = decodeInt16Base64(SUMI_OCEAN_ARC_B64);
  const totalArcs = Math.min(SUMI_OCEAN_ARC_COUNT, Math.floor(raw.length / 7));
  const arcCount = Math.max(1, Math.min(totalArcs, maxArcs));
  const perArc = Math.max(1, particlesPerArc);
  const count = arcCount * perArc;

  const positions = new Float32Array(count * 3);
  const p0s = new Float32Array(count * 3);
  const p1s = new Float32Array(count * 3);
  const p2s = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  const rng = mulberry32(20261231);
  const rOcean = radius * 1.0068;

  for (let a = 0; a < arcCount; a += 1) {
    const srcIdx = Math.min(totalArcs - 1, Math.floor((a * totalArcs) / arcCount));
    const off = srcIdx * 7;
    const v0 = latLngToVector3(raw[off] / 320.0, raw[off + 1] / 90.0, rOcean);
    const v1 = latLngToVector3(raw[off + 2] / 320.0, raw[off + 3] / 90.0, rOcean);
    const v2 = latLngToVector3(raw[off + 4] / 320.0, raw[off + 5] / 90.0, rOcean);
    const spNorm = Math.max(0.2, Math.min(1.0, raw[off + 6] / 30000.0));

    for (let s = 0; s < perArc; s += 1) {
      const idx = a * perArc + s;
      positions[idx * 3] = v0.x;
      positions[idx * 3 + 1] = v0.y;
      positions[idx * 3 + 2] = v0.z;

      p0s[idx * 3] = v0.x;
      p0s[idx * 3 + 1] = v0.y;
      p0s[idx * 3 + 2] = v0.z;

      p1s[idx * 3] = v1.x;
      p1s[idx * 3 + 1] = v1.y;
      p1s[idx * 3 + 2] = v1.z;

      p2s[idx * 3] = v2.x;
      p2s[idx * 3 + 1] = v2.y;
      p2s[idx * 3 + 2] = v2.z;

      // Dual Song Shui-Tu palette: gilded Kuroshio amber-foam glints (38%) + crisp celadon-pine water-ink droplets (62%)!
      const isGoldGlint = rng() < 0.38;
      if (isGoldGlint) {
        colors[idx * 3] = 0.88;
        colors[idx * 3 + 1] = 0.68;
        colors[idx * 3 + 2] = 0.30;
      } else {
        const shade = rng() * 0.10;
        colors[idx * 3] = 0.25 + shade;
        colors[idx * 3 + 1] = 0.34 + shade;
        colors[idx * 3 + 2] = 0.36 + shade;
      }

      sizes[idx] = 2.8 + rng() * 2.4;
      phases[idx] = (s / perArc + rng() * 0.28) % 1.0;
      speeds[idx] = (0.075 + spNorm * 0.135) * (0.85 + rng() * 0.30);
    }
  }

  return { positions, p0s, p1s, p2s, colors, sizes, phases, speeds, count };
}

export interface OceanCurrentRibbonData {
  positions: Float32Array;
  normals: Float32Array;
  curveDirs: Float32Array;
  uvs: Float32Array;
  metas: Float32Array; // (speed, phase, tone, width)
  indices: Uint32Array;
  count: number;
}

/**
 * Builds 820 sweeping coast-hugging 11-station curved 3D ocean-current silk ribbons at 1.0058R.
 * Renders unmistakable Song Shui-Tu Kuroshio, South China Sea, Gulf Stream & Gyre water-silk streamlines!
 */
export function buildOceanCurrentRibbons(
  maxArcs = SUMI_OCEAN_ARC_COUNT,
  radius = 1.18
): OceanCurrentRibbonData {
  const raw = decodeInt16Base64(SUMI_OCEAN_ARC_B64);
  const totalArcs = Math.min(SUMI_OCEAN_ARC_COUNT, Math.floor(raw.length / 7));
  const count = Math.max(1, Math.min(totalArcs, maxArcs));

  const stations = 11;
  const vertsPerArc = stations * 2;
  const trisPerArc = (stations - 1) * 2;

  const positions = new Float32Array(count * vertsPerArc * 3);
  const normals = new Float32Array(count * vertsPerArc * 3);
  const curveDirs = new Float32Array(count * vertsPerArc * 3);
  const uvs = new Float32Array(count * vertsPerArc * 2);
  const metas = new Float32Array(count * vertsPerArc * 4);
  const indices = new Uint32Array(count * trisPerArc * 3);

  const rng = mulberry32(20261220);
  const rOcean = radius * 1.0058;
  const stPts = Array.from({ length: stations }, () => new THREE.Vector3());
  const stNms = Array.from({ length: stations }, () => new THREE.Vector3());
  const dirTmp = new THREE.Vector3();

  for (let a = 0; a < count; a += 1) {
    const srcIdx = Math.min(totalArcs - 1, Math.floor((a * totalArcs) / count));
    const off = srcIdx * 7;
    const v0 = latLngToVector3(raw[off] / 320.0, raw[off + 1] / 90.0, 1.0);
    const v1 = latLngToVector3(raw[off + 2] / 320.0, raw[off + 3] / 90.0, 1.0);
    const v2 = latLngToVector3(raw[off + 4] / 320.0, raw[off + 5] / 90.0, 1.0);
    const spNorm = Math.max(0.2, Math.min(1.0, raw[off + 6] / 30000.0));

    const speed = (0.10 + spNorm * 0.16) * (0.85 + rng() * 0.30);
    const phase = rng();
    const isWarmCurrent = rng() < 0.28;
    const tone = isWarmCurrent ? 1.0 : 0.0;
    const wScale = 0.80 + rng() * 0.65;

    for (let s = 0; s < stations; s += 1) {
      const t = s / (stations - 1);
      const omt = 1.0 - t;
      stNms[s].set(
        omt * omt * v0.x + 2 * omt * t * v1.x + t * t * v2.x,
        omt * omt * v0.y + 2 * omt * t * v1.y + t * t * v2.y,
        omt * omt * v0.z + 2 * omt * t * v1.z + t * t * v2.z
      ).normalize();
      stPts[s].copy(stNms[s]).multiplyScalar(rOcean);
    }

    const vBase = a * vertsPerArc;
    for (let s = 0; s < stations; s += 1) {
      dirTmp.subVectors(stPts[Math.min(stations - 1, s + 1)], stPts[Math.max(0, s - 1)]);
      dirTmp.addScaledVector(stNms[s], -dirTmp.dot(stNms[s]));
      if (dirTmp.lengthSq() < 1e-10) dirTmp.set(-stNms[s].z, 0, stNms[s].x);
      dirTmp.normalize();

      const t = s / (stations - 1);
      for (let side = 0; side < 2; side += 1) {
        const vIdx = vBase + s * 2 + side;
        positions[vIdx * 3] = stPts[s].x;
        positions[vIdx * 3 + 1] = stPts[s].y;
        positions[vIdx * 3 + 2] = stPts[s].z;
        normals[vIdx * 3] = stNms[s].x;
        normals[vIdx * 3 + 1] = stNms[s].y;
        normals[vIdx * 3 + 2] = stNms[s].z;
        curveDirs[vIdx * 3] = dirTmp.x;
        curveDirs[vIdx * 3 + 1] = dirTmp.y;
        curveDirs[vIdx * 3 + 2] = dirTmp.z;
        uvs[vIdx * 2] = t;
        uvs[vIdx * 2 + 1] = side;
        metas[vIdx * 4] = speed;
        metas[vIdx * 4 + 1] = phase;
        metas[vIdx * 4 + 2] = tone;
        metas[vIdx * 4 + 3] = wScale;
      }

      if (s < stations - 1) {
        const iOff = (a * trisPerArc + s * 2) * 3;
        const pA = vBase + s * 2;
        const pB = pA + 1;
        const pC = pA + 2;
        const pD = pA + 3;
        indices[iOff] = pA;
        indices[iOff + 1] = pC;
        indices[iOff + 2] = pB;
        indices[iOff + 3] = pB;
        indices[iOff + 4] = pC;
        indices[iOff + 5] = pD;
      }
    }
  }

  return { positions, normals, curveDirs, uvs, metas, indices, count };
}
