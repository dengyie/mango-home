import * as THREE from "three";
import { ATLAS_HEIGHT, ATLAS_WIDTH, decodeWorldAtlas } from "./worldAtlasData";
import type { ProjectItem } from "../../data/projects";

const DEG2RAD = Math.PI / 180;

export interface ParticleBudget {
  landCount: number;
  moteCount: number;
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

export interface AmbientMoteData {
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

export interface ProjectedNode {
  id: string;
  /** Local pixel coordinates relative to globe container top-left */
  x: number;
  y: number;
  /** Viewport client coordinates for cross-stage SVG leader line routing */
  clientX: number;
  clientY: number;
  /** Depth scalar in camera view (+1 = front-facing pole, -1 = back side) */
  facing: number;
  visible: boolean;
}

/**
 * Maps geographic latitude/longitude (degrees) to right-handed 3D sphere coordinates.
 * Convention: +Y North Pole, +Z Prime Meridian facing camera, +X East (+90E).
 */
export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1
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

/**
 * Computes Euler XYZ rotation angles (rotX, rotY) that bring (lat, lng) directly to +Z.
 * Matches Three.js Object3D rotation order "XYZ": R_x(rotX) * R_y(rotY) * v.
 */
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
  let delta = ((to - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function getParticleBudget(reducedMotion = false): ParticleBudget {
  if (typeof window === "undefined") {
    return { landCount: 11200, moteCount: 720, arcSparksPerArc: 2, tier: "balanced" };
  }
  const width = window.innerWidth;
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  if (reducedMotion || width < 768 || cores <= 2) {
    return { landCount: 5600, moteCount: 420, arcSparksPerArc: 1, tier: "compact" };
  }
  if (cores <= 4 || width < 1280) {
    return { landCount: 11400, moteCount: 820, arcSparksPerArc: 2, tier: "balanced" };
  }
  return { landCount: 16800, moteCount: 1280, arcSparksPerArc: 3, tier: "gallery" };
}

/** Deterministic PRNG for repeatable gallery particle distribution. */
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
  const nx = (lng + 180) * 0.045;
  const ny = (lat + 90) * 0.045;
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

/**
 * Generates procedural Sumi-e ink + champagne gold continental point cloud
 * by sampling Natural Earth 240x120 landmass mask proportional to cos(lat).
 */
export function buildInkLandParticles(
  targetCount: number,
  radius = 1
): InkLandParticleData {
  const atlas = decodeWorldAtlas();
  const rng = mulberry32(20261216);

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
      const isCoast = left === 0 || right === 0 || up === 0 || down === 0;

      if (isCoast) {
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

  const coastCdf = buildCdf(coastCells);
  const interiorCdf = buildCdf(interiorCells);

  const pickCell = (
    cells: { row: number; col: number; lat: number }[],
    cdfData: { cdf: Float64Array; total: number }
  ) => {
    const r = rng() * cdfData.total;
    let lo = 0;
    let hi = cells.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdfData.cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return cells[lo];
  };

  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);

  // Palette anchors in linear/sRGB-calibrated floats for ShaderMaterial
  const sumiBlack = [0.078, 0.078, 0.078]; // #141414
  const charcoalInk = [0.22, 0.205, 0.185]; // Charcoal wash
  const diluteAsh = [0.49, 0.46, 0.42]; // Soft water-diluted ink
  const warmPaper = [0.76, 0.72, 0.66]; // Pale mineral mist
  const champagneGold = [0.722, 0.573, 0.353]; // #B8925A

  const cellLngStep = 360 / ATLAS_WIDTH;
  const cellLatStep = 180 / ATLAS_HEIGHT;

  for (let i = 0; i < targetCount; i += 1) {
    const sampleCoast = i < targetCount * 0.32 && coastCells.length > 0;
    const cell = sampleCoast
      ? pickCell(coastCells, coastCdf)
      : pickCell(interiorCells, interiorCdf);

    const baseLng = (cell.col / ATLAS_WIDTH) * 360 - 180;
    const baseLat = 90 - (cell.row / ATLAS_HEIGHT) * 180;
    const lng = baseLng + rng() * cellLngStep;
    const lat = baseLat - rng() * cellLatStep;

    const rJitter = radius * (sampleCoast ? 1.001 + rng() * 0.004 : 0.996 + rng() * 0.006);
    const vec = latLngToVector3(lat, lng, rJitter);
    positions[i * 3] = vec.x;
    positions[i * 3 + 1] = vec.y;
    positions[i * 3 + 2] = vec.z;

    const wash = fbmInkNoise(lng, lat);
    const goldRoll = rng();

    let rgb: number[];
    let sz: number;

    if (sampleCoast) {
      // Crisp coastline: 42% champagne gold powder, 58% dark sumi contour
      if (goldRoll < 0.44) {
        rgb = champagneGold;
        sz = 1.6 + rng() * 1.9;
      } else {
        rgb = sumiBlack;
        sz = 1.8 + rng() * 2.1;
      }
    } else if (goldRoll < 0.075) {
      rgb = champagneGold;
      sz = 1.4 + rng() * 1.5;
    } else if (wash < 0.36) {
      rgb = warmPaper;
      sz = 2.0 + rng() * 2.1;
    } else if (wash < 0.56) {
      rgb = diluteAsh;
      sz = 1.9 + rng() * 2.2;
    } else if (wash < 0.74) {
      rgb = charcoalInk;
      sz = 1.7 + rng() * 2.0;
    } else {
      rgb = sumiBlack;
      sz = 1.5 + rng() * 1.9;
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
 * Generates swirling exterior ink & champagne-gold powder dust halo around the globe.
 */
export function buildAmbientInkMotes(
  count: number,
  radius = 1
): AmbientMoteData {
  const rng = mulberry32(991042);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  const gold = [0.722, 0.573, 0.353];
  const ink = [0.18, 0.17, 0.15];
  const ash = [0.46, 0.43, 0.39];

  for (let i = 0; i < count; i += 1) {
    // Bias motes slightly toward orbital bands (-45..+45 deg) while still enveloping sphere
    const band = (rng() - 0.5) * 116;
    const lng = (rng() - 0.5) * 360;
    const shell = radius * (1.02 + Math.pow(rng(), 1.35) * 0.24);
    const v = latLngToVector3(band, lng, shell);

    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;

    const p = rng();
    const rgb = p < 0.52 ? gold : p < 0.8 ? ink : ash;
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];

    sizes[i] = 1.1 + rng() * 2.2;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.25 + rng() * 0.65;
  }

  return { positions, colors, sizes, phases, speeds, count };
}

/**
 * Fine 15-degree graticule latitude & longitude line segments.
 */
export function buildGraticulePositions(radius = 1): Float32Array {
  const segments: number[] = [];
  const latSteps = 72;
  const lonSteps = 48;

  // Parallels every 15 deg
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let i = 0; i < latSteps; i += 1) {
      const aLng = (i / latSteps) * 360 - 180;
      const bLng = ((i + 1) / latSteps) * 360 - 180;
      const va = latLngToVector3(lat, aLng, radius);
      const vb = latLngToVector3(lat, bLng, radius);
      segments.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
    }
  }

  // Meridians every 20 deg
  for (let lng = -180; lng < 180; lng += 20) {
    for (let i = 0; i < lonSteps; i += 1) {
      const aLat = (i / lonSteps) * 180 - 90;
      const bLat = ((i + 1) / lonSteps) * 180 - 90;
      const va = latLngToVector3(aLat, lng, radius);
      const vb = latLngToVector3(bLat, lng, radius);
      segments.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
    }
  }

  return new Float32Array(segments);
}

/**
 * Deduplicates bidirectional project connections and computes elevated quadratic Bezier arcs.
 */
export function buildArcData(
  projects: ProjectItem[],
  radius = 1
): ArcLink[] {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const seenPairs = new Set<string>();
  const arcs: ArcLink[] = [];

  for (const from of projects) {
    if (!from.connections) continue;
    for (const targetId of from.connections) {
      const to = byId.get(targetId);
      if (!to || from.id === to.id) continue;
      const key = from.id < to.id ? `${from.id}::${to.id}` : `${to.id}::${from.id}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);

      const start = latLngToVector3(from.coordinates.lat, from.coordinates.lng, radius * 1.006);
      const end = latLngToVector3(to.coordinates.lat, to.coordinates.lng, radius * 1.006);
      const dist = start.distanceTo(end);
      const lift = radius * (0.1 + Math.min(0.42, dist * 0.24));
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
