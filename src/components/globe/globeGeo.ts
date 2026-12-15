import * as THREE from "three";
import { ATLAS_HEIGHT, ATLAS_WIDTH, decodeWorldAtlas } from "./worldAtlasData";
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
  count: number;
}

export interface ArcLink {
  id: string;
  fromId: string;
  toId: string;
  points: THREE.Vector3[];
  curve: THREE.QuadraticBezierCurve3;
}

export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1.12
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
      washCount: 5200,
      grainCount: 12000,
      mistCount: 2800,
      weatherCount: 1300,
      splashCount: 1600,
      spiritCount: 950,
      arcSparksPerArc: 2,
      tier: "balanced",
    };
  }
  const width = window.innerWidth;
  const cores =
    typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  if (reducedMotion || width < 768 || cores <= 2) {
    return {
      washCount: 2800,
      grainCount: 6200,
      mistCount: 1400,
      weatherCount: 650,
      splashCount: 900,
      spiritCount: 520,
      arcSparksPerArc: 1,
      tier: "compact",
    };
  }
  if (cores <= 4 || width < 1280) {
    return {
      washCount: 5200,
      grainCount: 12000,
      mistCount: 2800,
      weatherCount: 1300,
      splashCount: 1600,
      spiritCount: 950,
      arcSparksPerArc: 2,
      tier: "balanced",
    };
  }
  return {
    washCount: 8400,
    grainCount: 19000,
    mistCount: 4400,
    weatherCount: 2200,
    splashCount: 2600,
    spiritCount: 1500,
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
  radius = 1.12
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

    const r = radius * (0.994 + rng() * 0.005);
    const v = latLngToVector3(lat, lng, r);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;

    const wash = fbmInkNoise(lng, lat);
    const gray = Math.max(0.05, Math.min(0.42, 0.06 + (1 - wash) * 0.34));
    colors[i * 3] = gray;
    colors[i * 3 + 1] = gray;
    colors[i * 3 + 2] = gray;

    sizes[i] = 6.5 + rng() * 10.5;
    phases[i] = rng() * Math.PI * 2;
  }

  return { positions, colors, sizes, phases, count: targetCount };
}

/**
 * Pass 2: Crisp Sumi-e ink coastlines + FBM grain + subtle luminous ivory urban pinpoints.
 */
export function buildInkLandParticles(
  targetCount: number,
  radius = 1.12
): InkLandParticleData {
  const sampler = getLandSampler();
  const rng = mulberry32(20261216);

  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);

  const deepSumi = [0.05, 0.05, 0.05];
  const charcoal = [0.13, 0.13, 0.13];
  const slateInk = [0.24, 0.24, 0.24];
  const dilutedAsh = [0.42, 0.42, 0.41];
  const paleSilver = [0.62, 0.62, 0.61];
  const ivoryPinpoint = [0.98, 0.96, 0.92];

  const cellLngStep = 360 / ATLAS_WIDTH;
  const cellLatStep = 180 / ATLAS_HEIGHT;

  const oceanCount = Math.floor(targetCount * 0.05);
  const coastLimit = oceanCount + Math.floor(targetCount * 0.36);

  for (let i = 0; i < targetCount; i += 1) {
    if (i < oceanCount) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = radius * 0.992;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      colors[i * 3] = 0.56;
      colors[i * 3 + 1] = 0.56;
      colors[i * 3 + 2] = 0.55;
      sizes[i] = 0.95 + rng() * 0.65;
      phases[i] = rng() * Math.PI * 2;
      continue;
    }

    const isCoast = i < coastLimit && sampler.coastCells.length > 0;
    const cell = isCoast
      ? pickCell(sampler.coastCells, sampler.coastCdf, rng)
      : pickCell(sampler.interiorCells, sampler.interiorCdf, rng);

    const baseLng = (cell.col / ATLAS_WIDTH) * 360 - 180;
    const baseLat = 90 - (cell.row / ATLAS_HEIGHT) * 180;
    const lng = baseLng + rng() * cellLngStep;
    const lat = baseLat - rng() * cellLatStep;

    const rJitter = radius * (isCoast ? 1.001 + rng() * 0.004 : 0.996 + rng() * 0.006);
    const vec = latLngToVector3(lat, lng, rJitter);
    positions[i * 3] = vec.x;
    positions[i * 3 + 1] = vec.y;
    positions[i * 3 + 2] = vec.z;

    const wash = fbmInkNoise(lng, lat);
    const speck = rng();

    let rgb: number[];
    let sz: number;

    if (speck < 0.05) {
      rgb = ivoryPinpoint;
      sz = 1.6 + rng() * 1.5;
    } else if (isCoast) {
      rgb = speck < 0.76 ? deepSumi : charcoal;
      sz = 1.65 + rng() * 1.95;
    } else if (wash < 0.34) {
      rgb = paleSilver;
      sz = 1.8 + rng() * 1.9;
    } else if (wash < 0.54) {
      rgb = dilutedAsh;
      sz = 1.7 + rng() * 1.9;
    } else if (wash < 0.72) {
      rgb = slateInk;
      sz = 1.6 + rng() * 1.8;
    } else if (wash < 0.86) {
      rgb = charcoal;
      sz = 1.5 + rng() * 1.8;
    } else {
      rgb = deepSumi;
      sz = 1.45 + rng() * 1.75;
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
 * Pass 3: Sweeping asymmetric Chinese calligraphy ink-fling ribbons & splatter droplets in 3D space.
 * Organic painterly sweeps around the Earth (never rigid geometric rings).
 */
export function buildInkCalligraphySplashes(
  targetCount: number,
  radius = 1.12
): InkSplashParticleData {
  const rng = mulberry32(558812);
  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);
  const speeds = new Float32Array(targetCount);

  for (let i = 0; i < targetCount; i += 1) {
    const group = i % 10;
    let x = 0;
    let y = 0;
    let z = 0;
    let sz = 2.0;
    let shade = 0.12;

    if (group < 4) {
      // Main diagonal brush sweep: lower-left -> behind/around right limb -> upper-right spray
      const t = rng();
      const angle = -2.2 + t * 3.1;
      const spread = (rng() - 0.5) * (0.08 + 0.14 * Math.sin(t * Math.PI));
      const r = radius * (1.06 + t * 0.42) + spread;
      x = Math.cos(angle) * r * 1.18 + (rng() - 0.5) * 0.08;
      y = Math.sin(angle) * r * 0.86 - 0.1 + t * 0.35 + (rng() - 0.5) * 0.06;
      z = Math.sin(t * Math.PI * 1.4) * 0.55 - 0.18 + (rng() - 0.5) * 0.18;
      const isSoftWisp = rng() < 0.25;
      sz = isSoftWisp ? 8.5 + rng() * 8.0 : 1.4 + rng() * 3.6;
      shade = isSoftWisp ? 0.32 + rng() * 0.32 : 0.06 + rng() * 0.18;
    } else if (group < 7) {
      // Counter-sweep arc across bottom-right into mid-left
      const t = rng();
      const angle = 2.6 - t * 2.5;
      const r = radius * (1.08 + t * 0.34);
      x = Math.cos(angle) * r * 1.12 + 0.12;
      y = -0.35 + Math.sin(t * Math.PI) * 0.48 - t * 0.45 + (rng() - 0.5) * 0.08;
      z = -0.15 + Math.cos(t * Math.PI) * 0.45 + (rng() - 0.5) * 0.14;
      const isSoftWisp = rng() < 0.3;
      sz = isSoftWisp ? 7.5 + rng() * 7.5 : 1.3 + rng() * 3.2;
      shade = isSoftWisp ? 0.38 + rng() * 0.30 : 0.07 + rng() * 0.2;
    } else {
      // Wide calligraphic flung ink droplets in depth of field
      const a = rng() * Math.PI * 2;
      const r = radius * (1.16 + Math.pow(rng(), 0.7) * 0.65);
      x = Math.cos(a) * r * (1.1 + rng() * 0.35);
      y = Math.sin(a) * r * (0.78 + rng() * 0.3);
      z = (rng() - 0.5) * 0.9;
      sz = 1.2 + Math.pow(rng(), 1.8) * 5.2;
      shade = 0.06 + rng() * 0.28;
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
    sizes[i] = sz;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.2 + rng() * 0.5;
  }

  return { positions, colors, sizes, phases, speeds, count: targetCount };
}

/**
 * Swirling painterly Sumi-e cyclone & cloud wisps enveloping the globe surface.
 */
export function buildInkCloudMistParticles(
  count: number,
  radius = 1.12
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

    if (i < count * 0.42) {
      const arm = i % 3;
      const u = rng();
      const angle = u * Math.PI * 4.5 + arm * ((Math.PI * 2) / 3);
      const spread = 5 + u * 34 + (rng() - 0.5) * 7;
      lat = 22 + Math.sin(angle) * spread * 0.72;
      lng = 128 + Math.cos(angle) * spread * 0.95;
    } else if (i < count * 0.72) {
      const u = rng();
      const angle = u * Math.PI * 3.5;
      const spread = 6 + u * 32 + (rng() - 0.5) * 8;
      lat = -12 + Math.sin(angle + 1.1) * spread * 0.65;
      lng = 68 + Math.cos(angle) * spread;
    } else {
      lat = (rng() - 0.5) * 145;
      lng = (rng() - 0.5) * 360;
    }

    const shell = radius * (1.015 + Math.pow(rng(), 1.4) * 0.14);
    const v = latLngToVector3(lat, lng, shell);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;

    const shade = 0.18 + rng() * 0.42;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;

    sizes[i] = 8.0 + rng() * 14.5;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.15 + rng() * 0.35;
  }

  return { positions, colors, sizes, phases, speeds, count };
}

/**
 * Dynamic ambient monochrome weather streaks & atmospheric dust.
 */
export function buildWeatherParticles(
  count: number,
  radius = 1.12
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
    const shell = radius * (1.03 + rng() * 0.28);

    positions[i * 3] = shell * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = shell * Math.cos(phi);
    positions[i * 3 + 2] = shell * Math.sin(phi) * Math.sin(theta);

    const gray = 0.14 + rng() * 0.36;
    colors[i * 3] = gray;
    colors[i * 3 + 1] = gray;
    colors[i * 3 + 2] = gray;

    sizes[i] = 1.15 + rng() * 2.1;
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
  radius = 1.12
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
        radius * 1.006
      );
      const end = latLngToVector3(
        to.coordinates.lat,
        to.coordinates.lng,
        radius * 1.006
      );
      const dist = start.distanceTo(end);
      const lift = radius * (0.09 + Math.min(0.38, dist * 0.22));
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
        points: curve.getPoints(44),
      });
    }
  }

  return arcs;
}
