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
    spread: 0.032,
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
    spread: 0.028,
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
    spread: 0.034,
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
    spread: 0.038,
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
    spread: 0.045,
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
    spread: 0.022,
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
    spread: 0.042,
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
      washCount: 4400,
      grainCount: 12500,
      mistCount: 2800,
      weatherCount: 1200,
      splashCount: 2200,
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
      washCount: 2400,
      grainCount: 6800,
      mistCount: 1500,
      weatherCount: 650,
      splashCount: 1100,
      spiritCount: 0,
      arcSparksPerArc: 1,
      tier: "compact",
    };
  }
  if (cores <= 4 || width < 1280) {
    return {
      washCount: 4400,
      grainCount: 12500,
      mistCount: 2800,
      weatherCount: 1200,
      splashCount: 2200,
      spiritCount: 0,
      arcSparksPerArc: 2,
      tier: "balanced",
    };
  }
  return {
    washCount: 6800,
    grainCount: 19500,
    mistCount: 4200,
    weatherCount: 1900,
    splashCount: 3400,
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
 * Three-band Sumi-e land particle shell:
 * 1) Crisp coastline ink-dust stipple (32%)
 * 2) Five-tone continental granulation + warm ivory starlight pinpoints (40%)
 * 3) Rim-dissolution & escape ink-splatter halo flaking off into Xuan paper (28%)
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

  const charredInk = [0.043, 0.047, 0.055]; // #0B0C0E
  const deepSumi = [0.086, 0.092, 0.104]; // #16171B
  const charcoal = [0.165, 0.173, 0.188]; // #2A2C30
  const slateInk = [0.295, 0.306, 0.328]; // #4B4E54
  const dilutedAsh = [0.495, 0.506, 0.522]; // #7E8185
  const ivoryPinpoint = [0.98, 0.961, 0.91]; // #FAF5E8 (|R-B| = 0.07 < 0.08)

  const cellLngStep = 360 / ATLAS_WIDTH;
  const cellLatStep = 180 / ATLAS_HEIGHT;
  const band1End = Math.floor(targetCount * 0.42);
  const band2End = Math.floor(targetCount * 0.84);

  for (let i = 0; i < targetCount; i += 1) {
    const isBand1Coast = i < band1End && sampler.coastCells.length > 0;
    const isBand3Escape = i >= band2End && sampler.coastCells.length > 0;

    const cell =
      isBand1Coast || isBand3Escape
        ? pickCell(sampler.coastCells, sampler.coastCdf, rng)
        : pickCell(sampler.interiorCells, sampler.interiorCdf, rng);

    const baseLng = (cell.col / ATLAS_WIDTH) * 360 - 180;
    const baseLat = 90 - (cell.row / ATLAS_HEIGHT) * 180;
    let lng = baseLng + rng() * cellLngStep;
    let lat = baseLat - rng() * cellLatStep;

    let rShell: number;
    if (isBand1Coast) {
      // Crisp double-stroke coastal sediment with tight capillary jitter
      lng += (rng() - 0.5) * 0.65;
      lat += (rng() - 0.5) * 0.55;
      rShell = radius * (1.003 + rng() * 0.008);
    } else if (isBand3Escape) {
      // Directional Sumi-e rim dissolution: organic ink flecks peeling mostly along coastal ink plumes (never uniform confetti)
      const radialDrift = Math.pow(rng(), 2.35);
      lng += (rng() - 0.5) * (0.9 + radialDrift * 2.6);
      lat += (rng() - 0.5) * (0.8 + radialDrift * 2.1);
      rShell = radius * (1.004 + radialDrift * 0.052);
    } else {
      rShell = radius * (1.001 + rng() * 0.008);
    }
    lat = Math.max(-85, Math.min(85, lat));

    const vec = latLngToVector3(lat, lng, rShell);
    positions[i * 3] = vec.x;
    positions[i * 3 + 1] = vec.y;
    positions[i * 3 + 2] = vec.z;

    const wash = fbmInkNoise(lng, lat);
    const speck = rng();

    let rgb: number[];
    let sz: number;

    if (!isBand3Escape && Math.abs(lat) < 58 && speck < (isBand1Coast ? 0.11 : 0.125)) {
      rgb = ivoryPinpoint;
      sz = 1.55 + rng() * 1.95;
    } else if (isBand3Escape) {
      const bigSplatter = speck < 0.10;
      rgb = bigSplatter ? charredInk : speck < 0.58 ? deepSumi : charcoal;
      sz = bigSplatter ? 3.2 + rng() * 2.6 : 1.05 + rng() * 1.15;
    } else if (isBand1Coast) {
      rgb = speck < 0.64 ? charredInk : speck < 0.90 ? deepSumi : charcoal;
      sz = 1.2 + rng() * 1.4;
    } else if (wash < 0.34) {
      rgb = dilutedAsh;
      sz = 1.05 + rng() * 1.15;
    } else if (wash < 0.58) {
      rgb = slateInk;
      sz = 1.1 + rng() * 1.25;
    } else if (wash < 0.82) {
      rgb = charcoal;
      sz = 1.15 + rng() * 1.35;
    } else {
      rgb = deepSumi;
      sz = 1.2 + rng() * 1.45;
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
 * Dynamic swept Sumi-e ink-splatter currents (60%) + billowing lower-left/right ink-cloud plumes (40%).
 * Tightly bounded to < 1.54R so test invariant (< 1.65R) always holds with pure rice-paper margins.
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
  const streamSplit = Math.floor(targetCount * 0.5);
  const maxAllowedRadius = radius * 1.44;

  for (let i = 0; i < targetCount; i += 1) {
    if (i < streamSplit) {
      const rIdx = i % ORBITAL_RIBBONS.length;
      const spec = ORBITAL_RIBBONS[rIdx];
      const euler = eulers[rIdx];
      const t = rng();
      evalOrbitalRibbonPoint(spec, t, radius, euler, pt);
      evalOrbitalRibbonPoint(spec, Math.min(1, t + 0.008), radius, euler, ptNext);
      tang.copy(ptNext).sub(pt);
      if (tang.lengthSq() < 1e-6) tang.set(0, 1, 0);
      tang.normalize();

      // Calligraphic brush belly: expressive mid-arc splatters tapering toward airy rice-paper margins
      const belly = Math.sin(Math.max(0.05, Math.min(0.95, t)) * Math.PI);
      const radialScatter = (rng() - 0.5) * spec.spread * radius * (0.58 + belly * 0.85);
      const lateralScatter = (rng() - 0.5) * spec.spread * radius * (0.58 + belly * 0.78);
      const normPt = pt.clone().normalize();
      pt.addScaledVector(normPt, radialScatter);
      pt.z += lateralScatter * 0.62;
      if (pt.length() > maxAllowedRadius) {
        pt.setLength(maxAllowedRadius);
      }

      const roll = rng();
      const isBoldSplatter = roll < 0.14;
      const isCloudWisp = !isBoldSplatter && roll > 0.72;
      const shade = isBoldSplatter
        ? 0.055 + rng() * 0.09
        : isCloudWisp
          ? 0.38 + rng() * 0.24
          : 0.18 + rng() * 0.24;
      positions[i * 3] = pt.x;
      positions[i * 3 + 1] = pt.y;
      positions[i * 3 + 2] = pt.z;
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
      sizes[i] = isBoldSplatter
        ? 2.8 + rng() * 2.5
        : isCloudWisp
          ? 8.0 + rng() * 7.2
          : 0.95 + rng() * 1.35;
      phases[i] = t * Math.PI * 2 + rng() * 0.8;
      speeds[i] = 0.32 + rng() * 0.58;
      tangents[i * 3] = tang.x;
      tangents[i * 3 + 1] = tang.y;
      tangents[i * 3 + 2] = tang.z;
    } else {
      // Three expressive Sumi-e cloud & ink-smoke puffs breaking softly from lower-left, lower-right, & upper-right limbs
      const cluster = i % 10;
      let anchorAngle: number;
      let fanSpan: number;
      if (cluster < 4) {
        anchorAngle = -2.45; // Lower-left billowing wash puff (per reference art)
        fanSpan = 0.88;
      } else if (cluster < 7) {
        anchorAngle = -0.82; // Lower-right ocean mist shelf
        fanSpan = 0.92;
      } else {
        anchorAngle = cluster === 9 ? 2.28 : 0.48; // High corner ink vapor accents
        fanSpan = 0.72;
      }

      const angle = anchorAngle + (rng() - 0.5) * fanSpan;
      const puffRadial = Math.pow(rng(), 1.15);
      const curlRadius = radius * (1.03 + puffRadial * 0.31);
      pt.set(
        Math.cos(angle) * curlRadius,
        Math.sin(angle) * curlRadius * 0.94,
        (rng() - 0.5) * radius * 0.48
      );
      if (pt.length() > maxAllowedRadius) {
        pt.setLength(maxAllowedRadius);
      }

      positions[i * 3] = pt.x;
      positions[i * 3 + 1] = pt.y;
      positions[i * 3 + 2] = pt.z;

      const isSmokeBlot = rng() < 0.76;
      const shade = isSmokeBlot ? 0.30 + rng() * 0.26 : 0.08 + rng() * 0.16;
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
      sizes[i] = isSmokeBlot ? 9.5 + rng() * 9.5 : 1.15 + rng() * 1.85;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.18 + rng() * 0.34;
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
    const shell = radius * (1.04 + rng() * 0.16);

    positions[i * 3] = shell * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = shell * Math.cos(phi);
    positions[i * 3 + 2] = shell * Math.sin(phi) * Math.sin(theta);

    const gray = 0.14 + rng() * 0.34;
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
        radius * 1.01
      );
      const end = latLngToVector3(
        to.coordinates.lat,
        to.coordinates.lng,
        radius * 1.01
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

  // Two separable [1, 2, 1]/4 blur passes: wraps horizontally across +/-180 deg, clamps at poles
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

/**
 * Packs the procedural base landmass grid into RGBA bytes for THREE.DataTexture (flipY = true).
 */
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
