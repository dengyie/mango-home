// 已查 awesome-ui v3.19.0 registry 无对应组件（3D 水墨粒子地球专属组件），周边控件复用 UiIcon (#0) 与 SegmentedControl (#265)。
import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  getHubProjects,
  getPinCssVar,
  resolveSemanticPinColor,
  type PinColor,
  type ProjectItem,
  type RegionHub,
  type RegionHubId,
} from "../../data/projects";
import {
  buildArcData,
  buildArcPulseData,
  buildBaseLandTextureData,
  buildCalligraphyCurveLines,
  buildInkCalligraphySplashes,
  buildInkCloudMistParticles,
  buildInkLandParticles,
  buildOceanCurrentParticles,
  buildOceanCurrentRibbons,
  buildRouteARidgeStrokes,
  buildRouteASumiParticles,
  buildWeatherParticles,
  computeTargetRotation,
  getParticleBudget,
  latLngToVector3,
  shortestAngleDelta,
} from "./globeGeo";
import { ATLAS_HEIGHT, ATLAS_WIDTH } from "./worldAtlasData";
import {
  DEFAULT_STAGE_POSE,
  type AtlasStagePose,
} from "../../lib/scrollChoreography";

export interface LivingFocusTarget {
  lat: number;
  lng: number;
  nonce: number;
}

export interface LivingTetherProjection {
  x: number;
  y: number;
  facing: number;
  visible: boolean;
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
  onTelemetryUpdate?: (
    lat: number,
    lng: number,
    fps: number,
    glLabel: string
  ) => void;
  onLoadStateChange?: (
    phase: "webgl" | "textures" | "ready" | "fallback",
    progress: number
  ) => void;
  stagePose?: AtlasStagePose;
  stagePoseRef?: React.RefObject<AtlasStagePose>;
  tetherTarget?: { lat: number; lng: number } | null;
  onTetherProject?: (point: LivingTetherProjection) => void;
  className?: string;
}

const HUB_PIN_RGB: Record<PinColor, [number, number, number]> = {
  vermilion: [0.878, 0.227, 0.176], // #E03A2D (degraded / offline)
  cobalt: [0.169, 0.384, 0.918], // #2B62EA (healthy)
  gold: [0.788, 0.541, 0.227], // #C98A3A (featured / amber)
};

const WEATHER_MODE_ID: Record<RegionHub["weatherKind"], number> = {
  mist: 0,
  cloudy: 1,
  rain: 2,
  breeze: 3,
};

const GLSL_NOISE_3D = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
      mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
      u.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 3; i++) {
      v += noise3(p) * a;
      p = p * 2.07 + vec3(13.1, 7.7, 5.3);
      a *= 0.48;
    }
    return v;
  }

  float fbm4(vec3 p) {
    float v = 0.0;
    float a = 0.50;
    for (int i = 0; i < 4; i++) {
      v += noise3(p) * a;
      p = p * 2.05 + vec3(13.1, 7.7, 5.3);
      a *= 0.50;
    }
    return v;
  }

  float ridged4(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
      v += (n * n) * a;
      p = p * 2.12 + vec3(9.7, 5.9, 3.7);
      a *= 0.48;
    }
    return v;
  }
`;

// Authentic Mulberry Xuan-Paper Fibre & Bousseau Pigment-Pooling Helpers (after Chu & Tai MoXi / Bousseau et al.)
const GLSL_SCREEN_PAPER_2D = /* glsl */ `
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += noise2(p) * a;
      p = p * 2.03 + vec2(7.3, 4.1);
      a *= 0.5;
    }
    return v / 0.875;
  }

  vec2 xuanFibreCoords(vec2 scrPx) {
    float ang = fbm2(scrPx * 0.011) * 9.424778;
    float ca = cos(ang);
    float sa = sin(ang);
    return vec2(scrPx.x * ca + scrPx.y * sa, -scrPx.x * sa + scrPx.y * ca);
  }

  float xuanScreenFiber(vec2 scrPx) {
    vec2 q = xuanFibreCoords(scrPx);
    float longMulberry = noise2(vec2(q.x * 0.026, q.y * 0.18));
    float fineRidge = pow(max(0.0, 1.0 - abs(2.0 * noise2(vec2(q.x * 0.042, q.y * 1.15)) - 1.0)), 10.0);
    float softCloud = fbm2(scrPx * 0.032);
    return clamp(longMulberry * 0.48 + softCloud * 0.36 + fineRidge * 0.24, 0.0, 1.0);
  }

  // Bousseau et al. watercolor capillary edge-darkening & paper granulation: C' = C - (C - C^2)*(d - 1)
  vec3 bousseauEdgeDarken(vec3 col, float lumFar, vec2 scrPx, float kEdge, float granStrength) {
    float lc = dot(col, vec3(0.299, 0.587, 0.114));
    float dens = 1.0 + kEdge * max(0.0, lumFar - lc);
    float turb = fbm2(scrPx * 0.012) - 0.5;
    float grain = fbm2(scrPx * 0.24) - 0.5;
    dens *= 1.0 + 0.20 * turb + granStrength * grain * (1.0 - lc);
    dens = clamp(dens, 0.72, 3.2);
    return clamp(col - (col - col * col) * (dens - 1.0), vec3(0.02), vec3(0.995));
  }

  // Mulberry bark fibres in Xuan sheet: light lifted ridges + ink pigment settling beside fibres
  vec3 applyXuanPaperFibres(vec3 col, vec2 scrPx, float lightAmt, float settleAmt) {
    vec2 q = xuanFibreCoords(scrPx);
    float fibLight = pow(max(0.0, 1.0 - abs(2.0 * noise2(vec2(q.x * 0.048, q.y * 1.45)) - 1.0)), 14.0);
    float fibSettle = pow(max(0.0, 1.0 - abs(2.0 * noise2(vec2(q.x * 0.038 + 7.1, q.y * 1.28)) - 1.0)), 12.0);
    float lc = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 outCol = mix(col, min(vec3(0.985), col * 1.04 + vec3(0.015)), fibLight * lightAmt);
    outCol *= 1.0 - fibSettle * settleAmt * (1.0 - lc);
    return outCol;
  }
`;

// Exact O(1) Inverse Spherical Fibonacci Lattice (after Keinert et al. & shuding/cobe, zero polar distortion!)
const GLSL_SPHERICAL_FIBONACCI = /* glsl */ `
  float nearestFibonacciStipple(vec3 n, out float outSeed) {
    const float DOTS = 24000.0;
    const float BY_DOTS = 1.0 / 24000.0;
    const float SQRT5 = 2.23606798;
    const float PI_C = 3.14159265;
    const float TAU_C = 6.28318531;
    const float PHI_C = 1.61803399;

    float lon = atan(n.x, n.z);
    float sin2 = max(0.00008, 1.0 - n.y * n.y);
    float k = max(2.0, floor(log2(SQRT5 * DOTS * PI_C * sin2) * 0.72021));

    vec2 f = floor(pow(PHI_C, k) / SQRT5 * vec2(1.0, PHI_C) + 0.5);
    vec2 br1 = fract((f + 1.0) * (PHI_C - 1.0)) * TAU_C - 3.88322208;
    vec2 br2 = -2.0 * f;
    vec2 sp = vec2(lon, n.y - 1.0);
    float det = br1.x * br2.y - br2.x * br1.y;
    vec2 c = floor(
      vec2(
        br2.y * sp.x - br1.y * (sp.y * DOTS + 1.0),
        -br2.x * sp.x + br1.x * (sp.y * DOTS + 1.0)
      ) / det
    );

    float mindist = 9.0;
    float bestIdx = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(
        (i == 1 || i == 3) ? 1.0 : 0.0,
        (i >= 2) ? 1.0 : 0.0
      );
      float idx = dot(f, c + o);
      if (idx >= 0.0 && idx <= DOTS) {
        float sinA = 1.0 - 2.0 * idx * BY_DOTS;
        if (abs(sinA) <= 1.0) {
          float idxHi = floor(idx / 128.0);
          float idxLo = idx - idxHi * 128.0;
          float b = fract(idxHi * 0.10835056 + idxLo * 0.61803399) * TAU_C;
          float cosA = sqrt(max(0.0, 1.0 - sinA * sinA));
          vec3 dotPt = vec3(cosA * sin(b), sinA, cosA * cos(b));
          float d = distance(n, dotPt);
          if (d < mindist) {
            mindist = d;
            bestIdx = idx;
          }
        }
      }
    }
    outSeed = fract(bestIdx * 0.61803399);
    return mindist;
  }
`;

// Shared 3D Click Wet-Ink Wave & Cursor Wake Helper for Particle Shaders
const GLSL_CLICK_PARTICLE_WAVE = /* glsl */ `
  uniform vec3 uClickC0;
  uniform vec3 uClickC1;
  uniform vec3 uClickC2;
  uniform vec3 uClickAges;

  float evalClickWaveOnParticle(vec3 unitDir, out vec3 outPush) {
    outPush = vec3(0.0);
    float totalBoost = 0.0;
    for (int k = 0; k < 3; k++) {
      float age = k == 0 ? uClickAges.x : (k == 1 ? uClickAges.y : uClickAges.z);
      if (age >= 0.0 && age < 1.95) {
        vec3 cPos = k == 0 ? uClickC0 : (k == 1 ? uClickC1 : uClickC2);
        vec3 diff = unitDir - cPos;
        float dist = length(diff);
        float waveR = 0.018 + 0.50 * (1.0 - exp(-age * 2.15));
        float life = pow(max(0.0, 1.0 - age / 1.95), 1.30);
        float band = exp(-pow((dist - waveR) / 0.068, 2.0)) * life;
        if (band > 0.005 && dist > 0.0001) {
          vec3 tangPush = normalize(diff - unitDir * dot(diff, unitDir));
          outPush += (unitDir * 0.054 + tangPush * 0.044) * band;
          totalBoost += band;
        }
      }
    }
    return clamp(totalBoost, 0.0, 1.35);
  }
`;

const EARTH_SURFACE_VERTEX = /* glsl */ `
  uniform sampler2D uWatercolorTex;
  uniform float uWatercolorReady;

  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vDisp;

  vec2 wrapUvV(vec2 u) {
    return vec2(fract(u.x), clamp(u.y, 0.001, 0.999));
  }

  void main() {
    vUv = uv;
    vLocalPos = normalize(position);
    vec3 viewN0 = normalize(normalMatrix * normal);
    float ndv = clamp(viewN0.z, 0.0, 1.0);

    float cosLatV = max(0.22, sqrt(max(0.0, 1.0 - vLocalPos.y * vLocalPos.y)));
    float dv = 0.0042;
    float du = min(0.020, dv / cosLatV);
    vec4 fc  = texture2D(uWatercolorTex, wrapUvV(uv));
    vec4 fe  = texture2D(uWatercolorTex, wrapUvV(uv + vec2(du, 0.0)));
    vec4 fw  = texture2D(uWatercolorTex, wrapUvV(uv - vec2(du, 0.0)));
    vec4 fn  = texture2D(uWatercolorTex, wrapUvV(uv + vec2(0.0, dv)));
    vec4 fs  = texture2D(uWatercolorTex, wrapUvV(uv - vec2(0.0, dv)));
    vec4 fne = texture2D(uWatercolorTex, wrapUvV(uv + vec2(du, dv)));
    vec4 fnw = texture2D(uWatercolorTex, wrapUvV(uv + vec2(-du, dv)));
    vec4 fse = texture2D(uWatercolorTex, wrapUvV(uv + vec2(du, -dv)));
    vec4 fsw = texture2D(uWatercolorTex, wrapUvV(uv + vec2(-du, -dv)));
    vec4 fAvg = fc * 0.30 + (fe + fw + fn + fs) * 0.11 + (fne + fnw + fse + fsw) * 0.065;

    float sdfAvg = fAvg.r - (128.0 / 255.0);
    float ridgeAvg = fAvg.g;
    float shelf = smoothstep(0.0, 0.036, sdfAvg);
    // Smooth south-polar ice-dome horizon while keeping temperate/alpine 3D mountain peaks tall and sculptural (+0.096)!
    float polarHorizonTaper = 1.0 - 0.68 * smoothstep(-0.84, -0.96, vLocalPos.y);
    float limbSmooth = (0.35 + 0.65 * smoothstep(0.03, 0.26, ndv)) * polarHorizonTaper + 0.42 * polarHorizonTaper * (1.0 - smoothstep(0.03, 0.26, ndv));

    float disp = (shelf * 0.014 + pow(max(0.0, ridgeAvg), 1.04) * 0.096) * limbSmooth * uWatercolorReady;
    vDisp = disp;
    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = mvPos.xyz;
    vViewNormal = viewN0;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EARTH_SURFACE_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseLandTex;
  uniform sampler2D uWatercolorTex;
  uniform sampler2D uNightTex;
  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uWatercolorReady;
  uniform float uNightReady;
  uniform float uShowInkMist;
  uniform float uMotion;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;
  uniform vec3 uTrailP0;
  uniform vec3 uTrailP1;
  uniform vec3 uTrailP2;
  uniform vec3 uTrailP3;
  uniform vec3 uClickC0;
  uniform vec3 uClickC1;
  uniform vec3 uClickC2;
  uniform vec3 uClickAges;

  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vDisp;

  ${GLSL_NOISE_3D}
  ${GLSL_SCREEN_PAPER_2D}
  ${GLSL_SPHERICAL_FIBONACCI}

  vec2 wrapEquirect(vec2 uv) {
    return vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999));
  }

  void main() {
    vec3 smoothN = normalize(vViewNormal);
    vec3 keyLight = normalize(vec3(-0.62, 0.52, 0.59));
    float ndotv = clamp(smoothN.z, 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.1);

    vec2 scrPx = gl_FragCoord.xy / max(1.0, uPixelRatio);
    float scrFiber = xuanScreenFiber(scrPx);

    float drift = uMotion > 0.5 ? sin(uTime * 0.12) * 0.030 : 0.0;
    float washFbm = fbm3(vLocalPos * 4.8 + vec3(drift));
    float fineFbm = fbm3(vLocalPos * 12.5 + vec3(1.7, -0.9, 2.3));
    float dryBrushFbm = fbm3(vLocalPos * 21.0 * vec3(1.38, 0.86, 1.24) + vec3(-0.7, 1.3, 0.4));

    // Subtle hand-painted brush wobble (23ag1 handWobble) so wash edges never look computer-traced!
    vec2 wob = vec2(
      fbm2(scrPx * 0.020) - 0.5,
      fbm2(scrPx * 0.020 + vec2(5.1, -3.7)) - 0.5
    ) * vec2(0.0015, 0.0011);

    vec3 globePos = normalize(vec3(-vLocalPos.z, vLocalPos.y, vLocalPos.x));

    // ── LIVE 4-NODE CALLIGRAPHIC BRUSH-WAKE & 3-SLOT WET-INK BLOOM (挥毫掠水 · 滴墨破墨) ──
    float dCur0 = distance(globePos, uCursorLocal);
    float dTr0 = distance(globePos, uTrailP0);
    float dTr1 = distance(globePos, uTrailP1);
    float dTr2 = distance(globePos, uTrailP2);
    float dTr3 = distance(globePos, uTrailP3);

    float cursorHead = uCursorStrength * exp(-dCur0 * 8.2);
    float minTrailD = min(min(dCur0, dTr0), min(dTr1, min(dTr2, dTr3)));
    float cursorTrail = uCursorStrength * (
      exp(-dTr0 * 8.8) * 0.86 +
      exp(-dTr1 * 9.8) * 0.66 +
      exp(-dTr2 * 10.8) * 0.46 +
      exp(-dTr3 * 11.8) * 0.28
    );

    if (cursorHead + cursorTrail > 0.005) {
      float wakeWob = sin(minTrailD * 76.0 - uTime * 7.2) * (cursorHead * 0.7 + cursorTrail * 0.45);
      wob += vec2(wakeWob, -wakeWob) * 0.0013;
    }

    // Evaluate up to 3 concurrent razor-crisp calligraphic Sumi wet-ink ripples & blooms ('滴墨生莲 · 游丝水晕')!
    float clickInkWash = 0.0;
    float clickCapillaryRim = 0.0;
    float clickWaterHalo = 0.0;
    float clickSealCore = 0.0;
    float clickGoldPulse = 0.0;
    for (int k = 0; k < 3; k++) {
      float age = k == 0 ? uClickAges.x : (k == 1 ? uClickAges.y : uClickAges.z);
      if (age >= 0.0 && age < 1.95) {
        vec3 cPos = k == 0 ? uClickC0 : (k == 1 ? uClickC1 : uClickC2);
        float dClick = distance(globePos, cPos);
        float baseWaveR = 0.014 + 0.40 * (1.0 - exp(-age * 2.25));
        float life = pow(max(0.0, 1.0 - age / 1.95), 1.30);

        // High-frequency fibrous brush-edge warp + calligraphic dry-brush breaks (never blurry smoke rings!)
        float featherWarp = (washFbm - 0.5) * 0.026 + (dryBrushFbm - 0.5) * 0.018 + (scrFiber - 0.5) * 0.010;
        float effR = dClick + featherWarp * smoothstep(0.008, 0.10, dClick);
        float dryArcBreak = 0.35 + 0.65 * smoothstep(0.28, 0.72, dryBrushFbm * 0.65 + fineFbm * 0.35);

        // Inner wet-ink blossom pool (tight & organic around epicenter)
        float bloomR = min(0.11, baseWaveR * 0.48);
        float inBloom = (1.0 - smoothstep(bloomR - 0.014, bloomR + 0.004, effR)) * pow(max(0.0, 1.0 - age / 1.55), 1.4);
        float bloomEdge = exp(-pow((effR - bloomR) / 0.0045, 2.0)) * pow(max(0.0, 1.0 - age / 1.55), 1.3);

        // 3 razor-thin calligraphic '游丝水纹' concentric capillary rings!
        float ring1 = exp(-pow((effR - baseWaveR) / 0.0048, 2.0)) * dryArcBreak * life;
        float ring2 = exp(-pow((effR - baseWaveR * 0.72) / 0.0042, 2.0)) * dryArcBreak * life * 0.72;
        float ring3 = exp(-pow((effR - baseWaveR * 0.46) / 0.0038, 2.0)) * life * 0.48;
        float outerHalo = exp(-pow((effR - (baseWaveR + 0.014)) / 0.014, 2.0)) * life;

        clickInkWash += inBloom * 0.46;
        clickCapillaryRim += (ring1 + ring2 + ring3 + bloomEdge * 0.85);
        clickWaterHalo += outerHalo;
        clickGoldPulse += (ring1 + ring2 * 0.6);
        clickSealCore += exp(-pow((dClick + featherWarp * 0.22) / 0.020, 2.0)) * pow(max(0.0, 1.0 - age / 1.30), 1.45);
      }
    }

    vec2 suv = wrapEquirect(vUv + wob);
    float cosLat = max(0.20, sqrt(max(0.0, 1.0 - vLocalPos.y * vLocalPos.y)));
    float stepV = 0.0020;
    float stepU = min(0.010, stepV / cosLat);

    vec4 f0 = texture2D(uWatercolorTex, suv);
    vec4 fE = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(stepU, 0.0)));
    vec4 fW = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(stepU, 0.0)));
    vec4 fN = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0, stepV)));
    vec4 fS = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0, stepV)));
    vec4 fFarE = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(stepU * 2.6, 0.0)));
    vec4 fFarW = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(stepU * 2.6, 0.0)));
    vec4 fFarN = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0, stepV * 2.6)));
    vec4 fFarS = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0, stepV * 2.6)));
    vec4 fNear = (fE + fW + fN + fS) * 0.25;
    vec4 fFar = (fFarE + fFarW + fFarN + fFarS) * 0.25;

    float sdf = f0.r - (128.0 / 255.0);
    float ridge = f0.g;
    float dualB = f0.b;
    float biome = mix(0.46, clamp((f0.a - (128.0 / 255.0)) / (127.0 / 255.0), 0.0, 1.0), uWatercolorReady);

    float fw = clamp(fwidth(sdf), 0.0018, 0.022);
    float organicEdge = (washFbm - 0.5) * 0.014 + (scrFiber - 0.5) * 0.005;
    float hiLandMask = smoothstep(-fw * 1.15, fw * 1.25, sdf + organicEdge);

    float baseLand = texture2D(uBaseLandTex, wrapEquirect(vUv)).r;
    float fbLandMask = smoothstep(0.26, 0.66, baseLand + (washFbm - 0.5) * 0.20 + (dryBrushFbm - 0.5) * 0.08);
    float landMask = mix(fbLandMask, hiLandMask, uWatercolorReady);

    float fbRidge = clamp(ridged4(vLocalPos * 5.0 + vec3(0.4, -0.3, 0.7)) * 0.75, 0.0, 0.95);
    float effRidge = mix(fbRidge, ridge, uWatercolorReady);
    float effWet = mix(washFbm, dualB, uWatercolorReady);
    float offDist = max(0.0, -sdf);

    // Compute exact O(1) Spherical Fibonacci Lattice micro-stipple distance ('shuding/cobe' precision craft!)
    float fibSeed = 0.0;
    float fibDist = nearestFibonacciStipple(globePos, fibSeed);

    // ── 1. 计白当黑 · 马远《水图》水墨宣纸海洋 (XUAN-PAPER NEGATIVE-SPACE SEA + CALLIGRAPHIC WAVE LINES) ──
    vec3 xuanBaseBright = vec3(0.961, 0.953, 0.937); // #F5F3EF exact warm Xuan rice paper
    vec3 xuanBaseShade  = vec3(0.934, 0.925, 0.907); // subtle aged paper mottle
    float ndotlSmooth = clamp(dot(smoothN, keyLight) * 0.5 + 0.5, 0.0, 1.0);
    vec3 oceanCol = mix(xuanBaseShade, xuanBaseBright, smoothstep(0.12, 0.85, ndotlSmooth * 0.65 + washFbm * 0.35));

    // (a) Coastal Wet-Ink Capillary Bleed & Faint Song Huaqing Water-Mouth Halo ('水口渗墨 · 淡花青晕圈')
    float waterMouthBleed = exp(-offDist * (28.0 - 12.0 * scrFiber)) * (0.62 + 0.38 * washFbm) * uWatercolorReady;
    float shelfHuaqingWash = exp(-offDist * 8.5) * (0.55 + 0.45 * dualB) * uWatercolorReady;
    float shelfWaterMarkRim = exp(-pow((offDist - (0.046 + (washFbm - 0.5) * 0.022)) / 0.011, 2.0)) * uWatercolorReady;

    vec3 dampInkHalo  = vec3(0.755, 0.775, 0.785); // 宿墨渗纸水晕
    vec3 paleHuaqing  = vec3(0.838, 0.872, 0.876); // 清花青极淡罩水
    vec3 waterRimTint = vec3(0.745, 0.792, 0.806); // 水渍毛细干边

    oceanCol = mix(oceanCol, paleHuaqing, shelfHuaqingWash * 0.38);
    oceanCol = mix(oceanCol, waterRimTint, shelfWaterMarkRim * 0.22);
    oceanCol = mix(oceanCol, dampInkHalo, waterMouthBleed * 0.34);

    // (b) Ma Yuan *Twelve Water Studies* ('马远《水图》：鱼鳞水口波 + 洞庭风细') Directional Calligraphic Wave-Crests!
    // Uses directional wind-swell coordinates + narrow near-shore envelope (offDist < 0.042) so bays NEVER form closed bullseyes!
    float waveTime = uMotion > 0.5 ? uTime * 0.85 : 0.35;
    float lonRad = atan(globePos.x, globePos.z);
    float latRad = asin(clamp(vLocalPos.y, -1.0, 1.0));
    float uSw = lonRad * cosLat * 18.0 + (washFbm - 0.5) * 2.2;
    float vSw = latRad * 44.0 + sin(uSw * 1.35 - waveTime * 0.55) * 0.85 + (fineFbm - 0.5) * 1.4;

    // Family I: Tight near-shore '水口拍岸细波' (strictly within offDist < 0.036, broken into short tapered brush arcs!)
    float shorePhase = offDist * 260.0 - waveTime * 1.1 + (washFbm - 0.5) * 3.8 + sin(uSw * 2.2) * 1.1;
    float shoreCrest = 1.0 - smoothstep(0.0, 0.20, abs(sin(shorePhase)));
    float shoreArcGate = smoothstep(0.48, 0.74, fbm3(vLocalPos * 22.0 + vec3(0.5, -0.3, 0.9)))
                       * (1.0 - smoothstep(0.016, 0.038, offDist))
                       * smoothstep(0.0020, 0.0075, offDist);
    float coastalWaveInk = shoreCrest * shoreArcGate * uWatercolorReady;

    // Family II: Ma Yuan *Fish-Scale / Dongting Fine Wind* directional crescent wavelets ('鱼鳞微澜')
    float scaleRow = vSw * 2.35 - waveTime * 0.65;
    float rowIdx = floor(scaleRow);
    float rowFrac = fract(scaleRow);
    // Stagger alternate wave rows by 0.5 phase to form authentic Song-dynasty fish-scale crescent wave strokes ('鱼鳞水纹')!
    float cellU = fract(uSw * 0.95 + mod(rowIdx, 2.0) * 0.5);
    float crescentY = 0.32 + 0.34 * sin(cellU * 3.14159265);
    float crescentStroke = (1.0 - smoothstep(0.0, 0.095, abs(rowFrac - crescentY)))
                         * sin(cellU * 3.14159265); // '兰叶描' pointed tips at both ends of every wave stroke!
    float windCluster = smoothstep(0.52, 0.76, fbm3(globePos * 4.8 + vec3(0.4, -0.2, 0.8)))
                      * smoothstep(0.36, 0.68, dryBrushFbm)
                      * smoothstep(0.008, 0.045, offDist)
                      * smoothstep(0.18, 0.56, ndotv)
                      * (1.0 - smoothstep(0.74, 0.88, abs(vLocalPos.y)));
    float openWaveInk = crescentStroke * windCluster * uWatercolorReady;

    vec3 huaqingInkLine = vec3(0.26, 0.35, 0.41); // 花青调宿墨细勾水纹
    oceanCol = mix(oceanCol, huaqingInkLine, clamp(coastalWaveInk * 0.42 + openWaveInk * 0.30, 0.0, 0.50));

    // (c) Ancient Oriental Celestial-Atlas Broken Graticule Threads ('古舆图经纬游丝线') & Shelf Fibonacci Stipple
    float latDeg = asin(clamp(vLocalPos.y, -1.0, 1.0)) * 57.2957795;
    float lonDeg = atan(globePos.x, globePos.z) * 57.2957795;
    float dGratLat = abs( fract((latDeg + 90.0) / 18.0 + 0.5) - 0.5 ) * 18.0;
    float dGratLon = abs( fract((lonDeg + 180.0) / 24.0 + 0.5) - 0.5 ) * 24.0 * cosLat;
    float gratLine = max(
      1.0 - smoothstep(0.06, 0.22, dGratLat),
      (1.0 - smoothstep(0.06, 0.22, dGratLon)) * smoothstep(80.0, 62.0, abs(latDeg))
    );
    float gratDryBreak = smoothstep(0.32, 0.68, dryBrushFbm * 0.7 + scrFiber * 0.3);
    float gratMask = gratLine * gratDryBreak * smoothstep(0.018, 0.065, offDist) * smoothstep(0.20, 0.58, ndotv);
    oceanCol = mix(oceanCol, vec3(0.46, 0.48, 0.49), gratMask * 0.085);

    // Subtle 'cobe' Fibonacci micro-ink bathymetric stipple along continental shelves!
    float oceanFibDot = smoothstep(0.0044, 0.0018, fibDist) * shelfHuaqingWash * smoothstep(0.46, 0.74, washFbm);
    oceanCol = mix(oceanCol, vec3(0.34, 0.43, 0.48), oceanFibDot * 0.26);

    // Apply Xuan mulberry paper fibres across the entire sea sheet
    oceanCol = applyXuanPaperFibres(oceanCol, scrPx, 0.36, 0.05);

    // Upgraded Mouse Move Calligraphic Water-Ripple Brush-Wake ('挥毫掠水 · 游丝水波')
    if ((cursorHead + cursorTrail) > 0.006 && landMask < 0.5) {
      float brushRip = 1.0 - smoothstep(0.0, 0.26, abs(sin(minTrailD * 86.0 - uTime * 7.5 + washFbm * 3.0)));
      float brushWash = clamp(cursorHead * 0.45 + cursorTrail * 0.34, 0.0, 0.65);
      oceanCol = mix(oceanCol, vec3(0.76, 0.83, 0.85), brushWash * 0.36);
      oceanCol = mix(oceanCol, vec3(0.22, 0.34, 0.41), brushRip * clamp(cursorHead + cursorTrail * 0.7, 0.0, 0.85) * 0.48);
    }

    // Upgraded Mouse Click Wet-Ink Drop Diffusion in Water ('滴墨入水 · 破墨水晕与朱砂印心')
    if ((clickInkWash + clickCapillaryRim + clickWaterHalo + clickSealCore) > 0.004 && landMask < 0.5) {
      oceanCol = mix(oceanCol, vec3(0.79, 0.84, 0.86), clamp(clickWaterHalo * 0.48, 0.0, 0.55));
      oceanCol = mix(oceanCol, vec3(0.44, 0.48, 0.52), clamp(clickInkWash * 0.62, 0.0, 0.58));
      oceanCol = mix(oceanCol, vec3(0.11, 0.14, 0.17), clamp(clickCapillaryRim * 0.68, 0.0, 0.76));
      oceanCol = mix(oceanCol, vec3(0.79, 0.23, 0.17), clamp(clickSealCore * 0.52, 0.0, 0.62));
    }

    // ── 2. 宋画水墨山水大陆：墨分五色层染 + Bousseau 水渍凝边 + 披麻/斧劈皴 + 焦墨勾骨 + 云断山腰 ──
    // Compute spherical topographic gradient '(gEast, gNorth)' for directional Shanshui brushwork ('以皴代光影')!
    float gEast = (fE.g - fW.g) / max(0.24, cosLat);
    float gNorth = fN.g - fS.g;
    float slopeMag = length(vec2(gEast, gNorth));
    vec2 slopeDir = slopeMag > 0.0004 ? (vec2(gEast, gNorth) / slopeMag) : vec2(0.707, 0.707);
    // Sun from top-left (-East, +North): shadow falls on South-East mountain faces ('阴面重墨皴擦，阳面宣纸留白')
    float slopeSun = dot(slopeDir, normalize(vec2(0.66, -0.75)));
    float shadowFace = clamp(0.5 - slopeSun * min(1.0, slopeMag * 18.0) * 1.15, 0.0, 1.0);
    float litFace = clamp(0.5 + slopeSun * min(1.0, slopeMag * 18.0) * 1.25, 0.0, 1.0);

    // Pre-sample night city density so Duan-inkstone washes deepen subtly under metropolitan corridors ('浓墨托流金')!
    vec3 nightSample = texture2D(uNightTex, wrapEquirect(vUv)).rgb;
    float cityRaw = nightSample.r * 0.74 + nightSample.g * 0.26;
    float cityAnchor = smoothstep(0.06, 0.22, cityRaw) * uNightReady;

    // (a) Multi-Glaze Overlapping Watercolor Washes ('清 · 淡 · 重 · 浓 · 焦' with authoritative Song Duan-ink depth!)
    float washPot = clamp(
      effWet * 0.54 +
      effRidge * 0.48 +
      shadowFace * 0.22 * smoothstep(0.06, 0.42, effRidge) +
      cityAnchor * 0.16 +
      (washFbm - 0.5) * 0.15,
      0.0,
      1.0
    );

    vec3 clearPaperInk = vec3(0.835, 0.822, 0.796); // 清墨宣纸底 (richer antique Xuan undertone, zero chalky wash-out!)
    vec3 lightWashInk  = vec3(0.515, 0.520, 0.532); // 淡墨初染 (#838588)
    vec3 heavyWashInk  = vec3(0.245, 0.254, 0.270); // 重墨积染 (#3E4145)
    vec3 darkSumiInk   = vec3(0.098, 0.104, 0.116); // 浓墨醒山 (#191B1E)
    vec3 charredBone   = vec3(0.030, 0.033, 0.039); // 焦墨勾皴 (#08080A)

    float glaze1 = smoothstep(0.16, 0.27, washPot);
    float glaze2 = smoothstep(0.38, 0.50, washPot);
    float glaze3 = smoothstep(0.60, 0.73, washPot);

    vec3 landCol = clearPaperInk;
    landCol = mix(landCol, lightWashInk, glaze1 * 0.90);
    landCol = mix(landCol, heavyWashInk, glaze2 * 0.90);
    landCol = mix(landCol, darkSumiInk, glaze3 * 0.90);

    // Focused sunlit ridge-edge '飞白高光' (crisp dry-brush highlight on sunlit crests without bleaching broad plains!)
    float litPaperReserve = smoothstep(0.68, 0.94, litFace) * smoothstep(0.24, 0.68, effRidge) * smoothstep(0.45, 0.82, dryBrushFbm);
    landCol = mix(landCol, vec3(0.895, 0.882, 0.855), litPaperReserve * 0.44);

    // Restrained basin dry-brush paper tooth ('枯笔飞白露纸')
    float flyWhite = (1.0 - smoothstep(0.14, 0.40, effRidge)) * smoothstep(0.66, 0.90, dryBrushFbm * 0.56 + scrFiber * 0.44) * (1.0 - cityAnchor * 0.75);
    landCol = mix(landCol, vec3(0.890, 0.878, 0.852), flyWhite * 0.36);

    // Exact Bousseau Capillary Edge Darkening ('边浓中淡 · 水渍毛细沉积') from far-neighborhood wash contrast!
    float washPotFar = clamp(fFar.b * 0.54 + fFar.g * 0.46, 0.0, 1.0);
    float lumFarApprox = mix(0.84, 0.12, smoothstep(0.16, 0.74, washPotFar));
    float coastDryPool = exp(-abs(sdf) / max(0.016, fw * 2.8)) * hiLandMask;
    lumFarApprox = min(1.0, lumFarApprox + coastDryPool * 0.38);
    landCol = bousseauEdgeDarken(landCol, lumFarApprox, scrPx, 1.95, 0.36);

    // (b) Fine Strassmann Hairy-Brush Topographic '披麻皴 / 斧劈皴' Bristle Strokes Oriented Along 3D Mountain Slopes!
    vec2 eqPos = vec2(vUv.x * 2.0 * cosLat, vUv.y) * 235.0 + vec2(washFbm, fineFbm) * 1.6;
    float alongSlope = dot(eqPos, slopeDir);
    float acrossSlope = dot(eqPos, vec2(-slopeDir.y, slopeDir.x));
    float bristleA = noise2(vec2(alongSlope * 1.50, acrossSlope * 18.5));
    float bristleB = noise2(vec2(alongSlope * 2.85 + 4.7, acrossSlope * 31.0 - 3.1));
    float drySkip = smoothstep(0.36, 0.78, fbm2(vec2(alongSlope * 0.52, acrossSlope * 2.6)));
    float cunBristles = smoothstep(0.56, 0.86, bristleA * 0.60 + bristleB * 0.40) * drySkip;
    float cunWeight =
      cunBristles *
      smoothstep(0.12, 0.50, effRidge) *
      (0.22 + 0.78 * smoothstep(0.30, 0.82, shadowFace)) *
      uWatercolorReady;
    landCol = mix(landCol, charredBone, clamp(cunWeight * 0.78, 0.0, 0.82));

    // (c) 'shuding/cobe' Spherical Fibonacci Calligraphic Micro-Ink Stipple ('宿墨微点苔')
    float stippleCluster = smoothstep(0.36, 0.74, washFbm * 0.60 + fineFbm * 0.40);
    float dotRadius = (0.0026 + 0.0030 * effWet) * (0.68 + 0.62 * fibSeed);
    float fibInkDot = smoothstep(dotRadius, dotRadius * 0.30, fibDist) * stippleCluster;
    landCol = mix(landCol, charredBone, fibInkDot * 0.46);

    // (d) Restrained Song-Dynasty '浅绛青绿 · 没骨淡设色' Translucent Mineral Biomes (Authoritative Sumi Ink Bone!)
    //   (i) Grassland & Monsoon Forest ('草原绿 — 宋画老汁绿/苍翠石绿水彩罩染')
    float greenMask = smoothstep(0.56, 0.84, biome);
    if (greenMask > 0.005) {
      vec3 deepPineJade    = vec3(0.17, 0.31, 0.21); // 苍翠深汁绿 (deep Song pine-jade inkstone)
      vec3 steppeMalachite = vec3(0.34, 0.48, 0.32); // 晴原艾草二绿 (translucent steppe malachite)
      float greenPool = smoothstep(0.24, 0.70, effWet * 0.62 + shadowFace * 0.38);
      vec3 grassWash = mix(steppeMalachite, deepPineJade, greenPool);
      float landLum = dot(landCol, vec3(0.299, 0.587, 0.114));
      float midToneWindow = smoothstep(0.06, 0.26, landLum) * (1.0 - cityAnchor * 0.55);
      vec3 glazedGreen = mix(landCol, grassWash, 0.62);
      landCol = mix(landCol, glazedGreen, greenMask * midToneWindow * 0.76);
    }

    //   (ii) Arid Deserts & Gobi ('沙漠灰 — 浅绛苍灰砾砂枯擦')
    float desertMask = smoothstep(0.40, 0.12, biome);
    if (desertMask > 0.005) {
      float windSweep = noise2(vec2(vUv.x * 240.0 * cosLat + washFbm * 6.0, vUv.y * 560.0));
      vec3 basaltAshGrey = vec3(0.46, 0.448, 0.425); // 砾漠暗苍灰
      vec3 gobiSandGrey  = vec3(0.73, 0.705, 0.660); // 戈壁风蚀银砂灰
      vec3 desertWash = mix(basaltAshGrey, gobiSandGrey, smoothstep(0.22, 0.78, windSweep * 0.42 + litFace * 0.58));
      float highRockBone = smoothstep(0.48, 0.80, effRidge) * 0.74;
      landCol = mix(landCol, desertWash, desertMask * (1.0 - highRockBone) * (1.0 - cunWeight * 0.78) * 0.72);
      landCol = mix(landCol, vec3(0.24, 0.23, 0.21), fibInkDot * desertMask * 0.42);
    }

    //   (iii) Snowfields & High Alpine Peaks ('雪原白 — 借地留白 · 蛤粉积雪 · 焦墨破雪')
    //   Antarctica & Greenland keep 85%+ luminous pure '蛤粉雪白' interior with crisp dark coastal ice-cliffs & thin ridge crevices!
    float latSin = clamp(vLocalPos.y, -1.0, 1.0);
    float antSnow = smoothstep(-0.838, -0.925, latSin);
    float greenlandDot = dot(globePos, normalize(vec3(-0.20, 0.95, 0.24)));
    float greenlandSnow = smoothstep(0.952, 0.978, greenlandDot + (washFbm - 0.5) * 0.015);
    float northernSnowPlains = smoothstep(0.902, 0.962, latSin + (washFbm - 0.5) * 0.056);
    float ridgeProminence = clamp((effRidge - fFar.g * 0.91) * 7.2, 0.0, 1.0);
    float snowLine = mix(0.79, 0.53, smoothstep(0.46, 0.88, abs(latSin)));
    float alpineSnow =
      smoothstep(snowLine - 0.05, snowLine + 0.11, effRidge + ridgeProminence * 0.10 + (dryBrushFbm - 0.5) * 0.05) *
      (0.32 + 0.68 * ridgeProminence) *
      (1.0 - shadowFace * 0.48) *
      uWatercolorReady;

    float totalSnow = clamp(
      max(max(antSnow, greenlandSnow * 0.96), max(northernSnowPlains * 0.86, alpineSnow * 0.92)),
      0.0,
      1.0
    );
    if (totalSnow > 0.005) {
      vec3 clamShellSnow = vec3(0.972, 0.968, 0.956); // 蛤粉宣纸高洁雪白
      vec3 snowMistShade = vec3(0.878, 0.892, 0.898); // 雪原极淡花青冰影
      vec3 snowCol = mix(snowMistShade, clamShellSnow, smoothstep(0.18, 0.72, litFace * 0.62 + (1.0 - washFbm) * 0.38));
      // Restrict dark '焦墨破雪' rock ribs on Antarctica/Greenland strictly to coastal ice-cliffs & sharp ridge crests (never blotchy grey interiors)!
      float polarInteriorClean = max(antSnow, greenlandSnow) * smoothstep(0.015, 0.055, sdf);
      float fineIceCrevice = cunWeight * smoothstep(0.54, 0.84, ridgeProminence + effRidge * 0.35);
      float snowRockCrevice = clamp(
        coastDryPool * 0.72 + mix(cunWeight * 0.78, fineIceCrevice * 0.65, polarInteriorClean),
        0.0,
        0.84
      );
      snowCol = mix(snowCol, vec3(0.12, 0.14, 0.17), snowRockCrevice * 0.62);
      landCol = mix(landCol, snowCol, totalSnow * 0.94);
    }

    // (e) '云断山腰' (Subtle Drifting Shanshui Mountain-Waist Mist Tongues — Never Washing Out Dark Ink Core!)
    float mistTime = uMotion > 0.5 ? uTime * 0.025 : 0.0;
    float waistCloudNoise = fbm3(vec3(globePos.x * 4.2 - mistTime, globePos.y * 12.5 + 1.3, globePos.z * 4.2 + mistTime * 0.7));
    float waistBand =
      smoothstep(0.08, 0.22, effRidge) *
      (1.0 - smoothstep(0.32, 0.50, effRidge)) *
      smoothstep(0.64, 0.88, waistCloudNoise) *
      smoothstep(0.025, 0.070, sdf) *
      (1.0 - cityAnchor * 0.80) *
      (1.0 - antSnow * 0.85) *
      uShowInkMist *
      uWatercolorReady;
    vec3 mountainMistHue = vec3(0.948, 0.940, 0.924);
    landCol = mix(landCol, mountainMistHue, waistBand * 0.46);

    // (f) Razor-Fine Calligraphic '勾线' ('狼毫中锋细勾岸 · 折带勾山脊' — Zero Thick Wormy Blobs!)
    float coastBrushPress = 0.48 + 0.88 * smoothstep(0.30, 0.76, washFbm);
    float coastDrySkip = 1.0 - 0.72 * smoothstep(0.75, 0.90, dryBrushFbm);
    float coastLineW = max(0.0032, fw * 1.35) * coastBrushPress;
    float coastInkStroke = exp(-pow(abs(sdf + organicEdge * 0.55) / coastLineW, 1.75)) * coastDrySkip * uWatercolorReady;

    // Needle-crisp Laplacian ridge-spine hairline ('狼毫铁线勾山骨')
    float crestSharp = max(0.0, effRidge - fNear.g * 0.985) * 22.0;
    float crestDrySkip = smoothstep(0.36, 0.76, dryBrushFbm * 0.65 + scrFiber * 0.35);
    float ridgeInkStroke =
      smoothstep(0.52, 0.95, crestSharp) *
      smoothstep(0.34, 0.68, effRidge) *
      crestDrySkip *
      (1.0 - waistBand * 0.85) *
      (1.0 - max(antSnow, greenlandSnow) * 0.55) *
      uWatercolorReady;

    // Apply paper-fibre texture to continents before laying top crisp brush ink ('23ag1' paint order!)
    landCol = applyXuanPaperFibres(landCol, scrPx, 0.30, 0.08);
    landCol = mix(landCol, charredBone, clamp(ridgeInkStroke * 0.76, 0.0, 0.82));

    // Upgraded Mouse Move Land Mountain-Mist & Gold-Leaf Breeze ('拂山生岚 · 金粉微飏')
    if ((cursorHead + cursorTrail) > 0.006 && landMask >= 0.5) {
      float landBreeze = clamp(cursorHead * 0.68 + cursorTrail * 0.38, 0.0, 0.82);
      vec3 breezeMist = mix(mountainMistHue, vec3(0.95, 0.84, 0.54), smoothstep(0.25, 0.72, effRidge) * 0.65);
      landCol = mix(landCol, breezeMist, landBreeze * 0.32);
    }

    // Upgraded Mouse Click Land Wet-Ink Bloom & Vermilion Artist Seal ('点山破墨 · 朱砂钤印')
    if ((clickInkWash + clickCapillaryRim + clickSealCore) > 0.004 && landMask >= 0.5) {
      vec3 pulseGold = vec3(0.94, 0.78, 0.38);
      vec3 cinnabarSeal = vec3(0.80, 0.22, 0.16); // #CC3829 authentic vermilion seal paste!
      float ridgeCatch = 0.35 + 0.65 * smoothstep(0.18, 0.74, effRidge);
      landCol = mix(landCol, charredBone, clamp(clickCapillaryRim * 0.52 * (1.0 - ridgeCatch * 0.5), 0.0, 0.65));
      landCol = mix(landCol, pulseGold, clamp(clickGoldPulse * 0.64 * ridgeCatch, 0.0, 0.76));
      landCol = mix(landCol, cinnabarSeal, clamp(clickSealCore * 0.78, 0.0, 0.82));
    }

    // Composite Xuan-paper Ocean & Shanshui Continents, then lay Coastline Calligraphic '焦墨勾线' cleanly across shore!
    vec3 surfaceCol = mix(oceanCol, landCol, landMask);
    surfaceCol = mix(surfaceCol, charredBone, clamp(coastInkStroke * 0.84, 0.0, 0.88));

    // Aerial Perspective ('近浓远淡 · 远山宿墨入雾'): Distant limb ridges soften into bluish-warm antique ink & Xuan mist!
    vec3 farShanshuiHaze = vec3(0.50, 0.53, 0.56);
    float limbDepth = smoothstep(0.42, 0.06, ndotv);
    surfaceCol = mix(surfaceCol, mix(surfaceCol, farShanshuiHaze, 0.45), limbDepth * landMask * 0.62);
    surfaceCol = mix(surfaceCol, xuanBaseBright, mix(smoothstep(0.48, 0.10, ndotv), fresnel * 0.38, landMask));

    // Shimmering Golden-Ivory Metropolitan Constellations nestled inside dark Sumi ink valleys ('万家灯火流金微星')
    float liveCity = smoothstep(0.068, 0.24, cityRaw) * uNightReady * (1.0 - antSnow) * (1.0 - greenlandSnow);
    float city = liveCity * (0.20 + 0.80 * landMask) * (1.0 - fresnel * 0.32) * (1.0 - waistBand * 0.45);
    float twinkle = uMotion > 0.5 ? (0.88 + 0.12 * sin(uTime * 1.7 + vUv.x * 98.0 + vUv.y * 52.0)) : 1.0;
    vec3 cityGold = mix(vec3(0.95, 0.77, 0.38), vec3(1.0, 0.985, 0.92), pow(max(0.0, city), 0.68));
    surfaceCol = mix(surfaceCol, cityGold, clamp(city * 0.94 * twinkle, 0.0, 0.96));
    surfaceCol += cityGold * pow(max(0.0, city), 1.10) * 0.72 * twinkle;

    // '藏露溶散' Zero-Hard-Border Xuan-Paper Dissolution:
    // Open ocean is largely transparent/translucent into the page's #F5F3EF Xuan paper except where water-lines,
    // coastal ink-bleed, or click ripples are drawn — completely eliminating the 3D circular ball sticker!
    float oceanInkActivity = clamp(
      waterMouthBleed * 0.85 +
      shelfHuaqingWash * 0.65 +
      coastalWaveInk * 0.95 +
      openWaveInk * 0.85 +
      gratMask * 0.55 +
      (cursorHead + cursorTrail) * 0.65 +
      (clickInkWash + clickCapillaryRim + clickWaterHalo + clickSealCore) * 0.95,
      0.0,
      1.0
    );
    float oceanRimMelt = smoothstep(0.18, 0.58, ndotv + (washFbm - 0.5) * 0.30);
    float oceanAlpha = oceanRimMelt * (0.26 + 0.68 * oceanInkActivity);
    float rimBreak = smoothstep(0.02, 0.24, ndotv + (dryBrushFbm - 0.5) * 0.22);
    float landAlpha = 0.985 * rimBreak;
    float finalAlpha = clamp(mix(oceanAlpha, landAlpha, clamp(landMask + coastInkStroke * 0.65, 0.0, 1.0)), 0.0, 0.985);
    gl_FragColor = vec4(surfaceCol, finalAlpha);
  }
`;

// Stratum 1: Coast-Hugging Ma-Yuan Water-Current Ink & Mud-Gold Droplets (visible on #F5F3EF Xuan paper!)
const OCEAN_CURRENT_VERTEX = /* glsl */ `
  attribute vec3 aP0;
  attribute vec3 aP1;
  attribute vec3 aP2;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;

  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uDragEnergy;
  uniform vec3 uCursorLocal;
  uniform vec3 uCursorVelLocal;
  uniform float uCursorStrength;

  ${GLSL_CLICK_PARTICLE_WAVE}

  varying vec3 vColor;
  varying vec2 vDir2D;
  varying float vAlpha;
  varying float vTau;

  void main() {
    vColor = color;
    float tau = uMotion > 0.5 ? fract(aPhase + uTime * aSpeed) : aPhase;
    vTau = tau;
    float omt = 1.0 - tau;

    vec3 curvePos = omt * omt * aP0 + 2.0 * omt * tau * aP1 + tau * tau * aP2;
    vec3 curveVel = 2.0 * omt * (aP1 - aP0) + 2.0 * tau * (aP2 - aP1);

    float rTarget = length(aP0);
    vec3 unitN = normalize(curvePos);
    vec3 pos = unitN * rTarget;

    vec3 viewN = normalize(normalMatrix * unitN);
    float ndotv = viewN.z;
    if (ndotv < 0.08) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAlpha = 0.0;
      vDir2D = vec2(1.0, 0.0);
      return;
    }

    float wakeBoost = 0.0;
    if (uCursorStrength > 0.004) {
      vec3 delta = unitN - uCursorLocal;
      float cDist = length(delta);
      if (cDist < 0.42 && cDist > 0.0001) {
        float falloff = pow(1.0 - cDist / 0.42, 1.45) * uCursorStrength;
        vec3 swirl = normalize(cross(unitN, delta));
        pos += (swirl * 0.046 + uCursorVelLocal * 0.054 + unitN * 0.020) * falloff;
        curveVel += (swirl * 0.22 + uCursorVelLocal * 0.28) * falloff;
        wakeBoost = falloff;
      }
    }

    vec3 clickPush = vec3(0.0);
    float clickBoost = evalClickWaveOnParticle(unitN, clickPush);
    pos += clickPush;
    if (clickBoost > 0.01) {
      vColor = mix(vColor, vec3(0.14, 0.22, 0.28), clamp(clickBoost * 0.65, 0.0, 0.78));
    }

    vec3 mvVel = normalMatrix * curveVel;
    float vLen = length(mvVel.xy);
    vDir2D = vLen > 0.0001 ? normalize(vec2(mvVel.x, -mvVel.y)) : vec2(1.0, 0.0);

    float lifeFade = sin(tau * 3.14159265);
    float limbFade = smoothstep(0.14, 0.44, ndotv);
    vAlpha = (0.44 + 0.28 * wakeBoost + 0.30 * clickBoost + 0.12 * uDragEnergy) * pow(max(0.0, lifeFade), 0.65) * limbFade;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * 1.42 * uPixelRatio * uScalePx * (0.86 + 0.26 * lifeFade + 0.32 * wakeBoost + 0.38 * clickBoost);
  }
`;

const OCEAN_CURRENT_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying vec2 vDir2D;
  varying float vAlpha;
  varying float vTau;

  void main() {
    if (vAlpha < 0.005) discard;
    vec2 p = gl_PointCoord - vec2(0.5);
    vec2 perp = vec2(-vDir2D.y, vDir2D.x);

    // Tapered '兰叶游丝' calligraphic water-tick profile!
    float rawAlong = dot(p, vDir2D);
    float rawAcross = dot(p, perp);
    float alongNorm = rawAlong > 0.0 ? (rawAlong / 0.26) : (rawAlong / 0.48);
    float tailPinch = rawAlong < 0.0 ? mix(1.0, 2.5, clamp(-rawAlong / 0.48, 0.0, 1.0)) : mix(1.0, 1.8, clamp(rawAlong / 0.26, 0.0, 1.0));
    float acrossNorm = (rawAcross * tailPinch) / 0.13;

    float d2 = alongNorm * alongNorm + acrossNorm * acrossNorm;
    if (d2 > 1.0) discard;
    float d = sqrt(d2);
    float feather = (1.0 - d2) * exp(-d * 1.85);
    float a = clamp(vAlpha * feather * 1.35, 0.0, 0.88);
    if (a < 0.006) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

const OCEAN_RIBBON_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aCurveDir;
  attribute vec4 aMeta;

  uniform float uTime;
  uniform float uMotion;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;

  varying vec2 vUvR;
  varying float vSpeed;
  varying float vPhase;
  varying float vWarm;
  varying float vLimb;

  void main() {
    vUvR = uv;
    vSpeed = aMeta.x;
    vPhase = aMeta.y;
    vWarm = aMeta.z;
    float wScale = aMeta.w;

    vec3 viewN = normalize(normalMatrix * aNormal);
    float ndotv = viewN.z;
    vLimb = smoothstep(0.18, 0.52, ndotv);

    vec3 pos = position;
    if (uCursorStrength > 0.004) {
      float cDist = distance(aNormal, uCursorLocal);
      if (cDist < 0.40) {
        float w = pow(1.0 - cDist / 0.40, 1.5) * uCursorStrength;
        vec3 bitan = normalize(cross(aNormal, aCurveDir));
        pos += bitan * (sin(uTime * 5.5 + vPhase * 6.28 + uv.x * 5.0) * 0.018 * w);
      }
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 mvTan = normalMatrix * aCurveDir;
    float tLen = length(mvTan.xy);
    vec2 dir2D = tLen > 0.001 ? (mvTan.xy / tLen) : vec2(1.0, 0.0);
    vec2 perp2D = vec2(-dir2D.y, dir2D.x);

    // Graceful '兰叶/游丝描' brush-width profile ('sin(pi*t)^0.8')
    float taper = pow(max(0.0, sin(clamp(uv.x, 0.0, 1.0) * 3.14159265)), 0.80);
    float halfWid = 0.0068 * wScale * (0.18 + 0.82 * taper);
    mvPos.xy += perp2D * ((uv.y > 0.5 ? 1.0 : -1.0) * halfWid);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Ma-Yuan Calligraphic Multi-Bristle '飞白' Water-Vein Ribbons on Xuan Paper!
const OCEAN_RIBBON_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uMotion;

  varying vec2 vUvR;
  varying float vSpeed;
  varying float vPhase;
  varying float vWarm;
  varying float vLimb;

  void main() {
    if (vLimb < 0.005) discard;
    float t = vUvR.x;
    float v = vUvR.y;
    float sinV = sin(clamp(v, 0.0, 1.0) * 3.14159265);
    float endFade = sin(clamp(t, 0.0, 1.0) * 3.14159265);

    // Multi-bristle parallel '游丝飞白' water threads across the brush width!
    float bristleThreads = 0.45 + 0.55 * sin(v * 21.991 + vPhase * 12.0 + sin(t * 9.42) * 1.4);
    float hairlineCore = pow(max(0.0, sinV), 4.2);
    float softWash = pow(max(0.0, sinV), 1.4) * bristleThreads;

    float flowWave = uMotion > 0.5 ? fract(t - uTime * vSpeed + vPhase) : fract(t + vPhase);
    float pulse = 0.28 + 0.72 * pow(sin(flowWave * 3.14159265), 1.8);

    // Song Huaqing-Sumi water ink ('花青宿墨') + restrained warm-current mud-gold ('泥金')
    vec3 huaqingThread = mix(vec3(0.26, 0.36, 0.42), vec3(0.72, 0.56, 0.26), vWarm * 0.62);
    vec3 diluteWash    = mix(vec3(0.46, 0.55, 0.59), vec3(0.84, 0.71, 0.42), vWarm * 0.55);

    vec3 col = mix(diluteWash, huaqingThread, clamp(hairlineCore * 0.88, 0.0, 0.92));
    float a = (softWash * 0.14 + hairlineCore * 0.24) * endFade * pulse * vLimb;
    if (a < 0.005) discard;
    gl_FragColor = vec4(col, a);
  }
`;

const ZANG_LU_MIST_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Elevated 3D '云烟流岚' Mountain-Waist Mist Ribbons (Parallax Shanshui Cloud Bands!)
const ZANG_LU_MIST_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uMotion;
  uniform float uShowInkMist;

  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  ${GLSL_NOISE_3D}

  void main() {
    if (uShowInkMist < 0.01) discard;
    float ndotv = clamp(normalize(vViewNormal).z, 0.0, 1.0);
    float mistLimb = smoothstep(0.06, 0.34, ndotv);
    if (mistLimb < 0.005) discard;

    float windAngle = uMotion > 0.5 ? (-0.24 + uTime * 0.018) : -0.24;
    float cw = cos(windAngle);
    float sw = sin(windAngle);
    vec3 mp = vec3(vLocalPos.x * cw + vLocalPos.z * sw, vLocalPos.y, -vLocalPos.x * sw + vLocalPos.z * cw);

    // Two counter-drifting torn Shanshui mist octaves ('23ag1 mistDrift')
    float mFlow = fbm4(vec3(mp.x * 2.5, mp.y * 8.2, mp.z * 2.5));
    float mTorn = fbm3(vec3(mp.x * 5.2 + 1.9, mp.y * 13.5 - 1.1, mp.z * 5.2 + 0.6));
    float latGate = 1.0 - smoothstep(0.74, 0.92, abs(mp.y));

    float mistPatch = smoothstep(0.58, 0.86, mFlow * 0.68 + mTorn * 0.32);
    float totA = clamp(mistPatch * mistLimb * latGate * 0.22, 0.0, 0.22) * uShowInkMist;
    if (totA < 0.006) discard;

    // Subtle dark mist-underbelly transitioning to luminous warm Xuan-paper cloud crest ('烘云托山')
    vec3 mistUnder = vec3(0.875, 0.868, 0.852);
    vec3 mistCrest = vec3(0.968, 0.960, 0.944);
    vec3 col = mix(mistUnder, mistCrest, smoothstep(0.60, 0.88, mFlow));
    gl_FragColor = vec4(col, totA);
  }
`;

// Re-Awakened 3D Curved Shanshui Mountain-Spine Strassmann '侧锋皴擦' Brush Ribbons!
// Samples 'uWatercolorTex' live so every 13-station curved stroke hugs the exact +0.094 3D mountain crest!
const RIDGE_BRUSH_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aCurveDir;
  attribute vec4 aMeta;

  uniform sampler2D uWatercolorTex;
  uniform float uWatercolorReady;

  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;
  varying float vLimbDepth;

  vec2 unitToEquirectUv(vec3 gPos) {
    // Convert globeGroup unit vector back to earthMesh (-PI/2 Y-rotated) equirectangular UV!
    vec3 eLocal = normalize(vec3(gPos.z, gPos.y, -gPos.x));
    float u = fract(atan(-eLocal.z, eLocal.x) / 6.28318531 + 0.5);
    float v = clamp(asin(clamp(eLocal.y, -1.0, 1.0)) / 3.14159265 + 0.5, 0.001, 0.999);
    return vec2(u, v);
  }

  void main() {
    vBrushUv = uv;
    float wScale = aMeta.x;
    float elevMeta = aMeta.y;
    vTone = aMeta.z;
    vSeed = aMeta.w;

    vec3 unitN = normalize(aNormal);
    vec3 viewN = normalize(normalMatrix * unitN);
    float ndotv = clamp(viewN.z, 0.0, 1.0);
    vLimbDepth = smoothstep(0.42, 0.06, ndotv);

    if (ndotv < 0.03 || uWatercolorReady < 0.25) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAlpha = 0.0;
      return;
    }

    // Sample live 3D displacement so the brush ribbon crowns the true 3D mountain crest seamlessly!
    vec2 eUv = unitToEquirectUv(unitN);
    vec4 fc = texture2D(uWatercolorTex, eUv);
    float sdf = fc.r - (128.0 / 255.0);
    float ridge = max(elevMeta * 0.75, fc.g);
    float shelf = smoothstep(0.0, 0.036, sdf);
    float limbSmooth = 0.80 + 0.20 * smoothstep(0.01, 0.24, ndotv);
    float disp = (shelf * 0.015 + pow(max(0.0, ridge), 1.02) * 0.094) * limbSmooth * uWatercolorReady;

    vec3 crestPos = unitN * (1.18 + disp + 0.0036);
    vec4 mvPos = modelViewMatrix * vec4(crestPos, 1.0);

    vec3 mvTan = normalMatrix * aCurveDir;
    float tLen = length(mvTan.xy);
    vec2 dir2D = tLen > 0.001 ? (mvTan.xy / tLen) : vec2(1.0, 0.0);
    vec2 perp2D = vec2(-dir2D.y, dir2D.x);

    // Calligraphic '顿入 -> 兰叶腹 -> 鼠尾提锋' width profile ('23ag1/references/brush.md' §1)
    float t = clamp(uv.x, 0.0, 1.0);
    float entryPress = t < 0.14 ? (0.45 + (t / 0.14) * 0.55) : 1.0;
    float exitLift = 1.0 - pow(max(0.0, (t - 0.14) / 0.86), 2.1) * 0.78;
    float halfWid = 0.0054 * wScale * entryPress * exitLift;

    mvPos.xy += perp2D * ((uv.y > 0.5 ? 1.0 : -1.0) * halfWid);
    vAlpha = smoothstep(0.05, 0.28, ndotv) * uWatercolorReady * 0.64;
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Strassmann 12-Bristle Side-Brush ('侧锋斧劈 / 折带皴', 'tipSide = 0.80') Fragment Shader!
const RIDGE_BRUSH_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;
  varying float vLimbDepth;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise12(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    if (vAlpha < 0.005) discard;
    float t = clamp(vBrushUv.x, 0.0, 1.0);
    float v = clamp(vBrushUv.y, 0.0, 1.0);

    // '侧锋' ('tipSide'): v -> 0 is the crisp dark brush tip along the ridge crest; v -> 1 is the frayed dry heel!
    float tipCore = exp(-pow(v / 0.34, 1.8));
    float heelWash = (1.0 - smoothstep(0.25, 1.0, v));

    // 14 parallel wolf-hair bristles running along 't', progressively running dry ('飞白') toward exit & heel!
    float bristleId = v * 14.0 + vSeed * 5.7;
    float bristleNoise = noise12(vec2(t * 4.6 + vSeed * 3.1, bristleId));
    float fineHair = 0.5 + 0.5 * sin(bristleId * 6.28318 + noise12(vec2(t * 8.0, v * 6.0)) * 2.2);
    float dryThreshold = 0.18 + 0.52 * pow(t, 1.15) + 0.28 * v;
    float hairInk = smoothstep(dryThreshold - 0.12, dryThreshold + 0.16, bristleNoise * 0.68 + fineHair * 0.32);

    float endFeather = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.86, 1.0, t));
    float strokeMask = clamp(tipCore * 0.85 + heelWash * 0.55, 0.0, 1.0) * hairInk * endFeather;

    float a = strokeMask * vAlpha;
    if (a < 0.008) discard;

    // Charred pine-soot core ('焦墨') shifting gently toward antique '远山宿墨' at the distant horizon limb
    vec3 nearInk = vec3(0.042 + vTone * 0.35, 0.046 + vTone * 0.35, 0.052 + vTone * 0.36);
    vec3 limbInk = vec3(0.38, 0.42, 0.46);
    vec3 col = mix(nearInk, limbInk, vLimbDepth * 0.58);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.86));
  }
`;

// 4-Family 3D Particles: Coast Fei-Mo (0), Mountain Dian-Tai & Mist (1), Golden Cities (2), Biome Snow/Grass/Sand (3)!
const SUMI_PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aTangent;
  attribute float aSize;
  attribute float aPhase;
  attribute float aKind;

  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uDragEnergy;
  uniform vec3 uCursorLocal;
  uniform vec3 uCursorVelLocal;
  uniform float uCursorStrength;
  uniform float uWatercolorReady;

  ${GLSL_CLICK_PARTICLE_WAVE}

  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;
  varying float vKind;

  void main() {
    vSeed = aPhase;
    vKind = aKind;
    vSize = aSize;
    vec3 viewN = normalize(normalMatrix * aNormal);
    float ndotv = viewN.z;

    if (ndotv < -0.14) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vDepthAlpha = 0.0;
      vColor = color;
      return;
    }

    float baseR = 1.18;
    float curR = length(position);
    // Scale particle lift cleanly with the taller +0.094 3D mountain peaks
    vec3 displaced = aNormal * mix(baseR * 1.004, curR * 1.004, uWatercolorReady);

    float windLift = 0.0;
    float emberLife = 1.0;

    if (uMotion > 0.5) {
      if (aKind > 2.5) {
        float isSnow = color.b > 0.85 ? 1.0 : 0.0;
        float driftAmp = 0.008 + 0.012 * isSnow;
        displaced += aTangent * (sin(uTime * 0.9 + aPhase) * driftAmp);
        displaced += aNormal * (cos(uTime * 0.75 + aPhase) * (0.004 + 0.008 * isSnow));
      } else if (aKind > 1.5) {
        float rise = fract(uTime * 0.18 + aPhase * 0.159155);
        displaced += aNormal * (0.010 + rise * 0.074);
        displaced += aTangent * (sin(uTime * 1.5 + aPhase) * 0.011 * rise);
        emberLife = sin(rise * 3.14159265);
      } else if (aKind > 0.5) {
        float isMist = aSize > 4.2 ? 1.0 : 0.0;
        float hover = sin(uTime * (0.85 - 0.35 * isMist) + aPhase) * (0.0055 + 0.008 * isMist);
        displaced += aNormal * hover + aTangent * (cos(uTime * 0.65 + aPhase) * (0.006 + 0.012 * isMist));
      } else {
        displaced += aNormal * (sin(uTime * 0.78 + aPhase) * 0.0024);
        displaced += aTangent * (sin(uTime * 0.62 + aPhase) * 0.0035);
      }

      displaced += aTangent * (uDragEnergy * 0.026 * sin(aPhase * 2.3 + uTime * 2.3));
    } else if (aKind > 1.5 && aKind < 2.5) {
      float staticRise = fract(aPhase * 0.159155);
      displaced += aNormal * (0.010 + staticRise * 0.070);
      emberLife = sin(staticRise * 3.14159265);
    }

    vec3 delta = aNormal - uCursorLocal;
    float cDist = length(delta);
    if (uCursorStrength > 0.004 && cDist < 0.42 && cDist > 0.0001) {
      float falloff = pow(1.0 - cDist / 0.42, 1.48) * uCursorStrength;
      vec3 swirlDir = normalize(cross(aNormal, delta));
      vec3 pushDir = normalize(delta - aNormal * dot(delta, aNormal));
      displaced += (swirlDir * 0.064 + pushDir * 0.038 + uCursorVelLocal * 0.066) * falloff;
      displaced += aNormal * (0.046 * falloff);
      windLift = falloff;
    }

    vec3 clickPush = vec3(0.0);
    float clickBoost = evalClickWaveOnParticle(aNormal, clickPush);
    displaced += clickPush;

    float frontFactor = smoothstep(-0.14, 0.36, ndotv);
    if (aKind > 2.5) {
      vColor = color;
      vDepthAlpha = mix(0.10, color.b > 0.85 ? 0.88 : 0.74, frontFactor);
    } else if (aKind > 1.5) {
      vColor = color;
      vDepthAlpha = (0.28 + 0.72 * pow(max(0.0, emberLife), 0.75)) * smoothstep(-0.02, 0.26, ndotv);
    } else if (aKind > 0.5 && aSize > 4.2) {
      // Soft mountain-waist Xuan mist vapor puff!
      vColor = vec3(0.94, 0.932, 0.916);
      vDepthAlpha = mix(0.03, 0.22, frontFactor);
    } else {
      vColor = clamp(color, vec3(0.030), vec3(0.24));
      vDepthAlpha = mix(0.06, aSize > 2.6 ? 0.86 : 0.76, frontFactor);
    }

    if (windLift + clickBoost > 0.02) {
      float glowMix = clamp(windLift * 0.45 + clickBoost * 0.72, 0.0, 0.85);
      vec3 highlightInk = aKind < 1.5 ? vec3(0.78, 0.24, 0.18) : vec3(0.96, 0.80, 0.40);
      vColor = mix(vColor, highlightInk, glowMix * 0.65);
      vDepthAlpha = min(1.0, vDepthAlpha + glowMix * 0.24);
    }

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float kindScale = (aKind > 1.5 && aKind < 2.5) ? 1.76 : (aKind > 2.5 ? 1.18 : 1.0);
    gl_PointSize = aSize * kindScale * uPixelRatio * uScalePx * (mix(0.86, 1.14, clamp(ndotv * 0.5 + 0.5, 0.0, 1.0)) + 0.34 * windLift + 0.46 * clickBoost);
  }
`;

// Dedicated 3D Click '飞墨' Calligraphic Splatter & Starlight Fountain Burst!
const CLICK_BURST_VERTEX = /* glsl */ `
  attribute vec3 aOrigin;
  attribute vec3 aVelocity;
  attribute float aBirth;
  attribute float aSize;

  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float age = uTime - aBirth;
    if (aBirth < 0.0 || age < 0.0 || age > 1.45) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAlpha = 0.0;
      vColor = color;
      vSeed = 0.0;
      return;
    }

    vColor = color;
    vSeed = aBirth * 13.7 + aSize;
    float tNorm = age / 1.45;
    vec3 upDir = normalize(aOrigin);
    vec3 pos = aOrigin + aVelocity * (age * (1.0 - 0.38 * tNorm)) - upDir * (0.14 * age * age);

    vec3 viewN = normalize(normalMatrix * upDir);
    float vis = smoothstep(-0.10, 0.22, viewN.z);
    vAlpha = pow(1.0 - tNorm, 1.30) * vis * 0.94;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (1.22 - 0.46 * tNorm);
  }
`;

const CLICK_BURST_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    if (vAlpha < 0.005) discard;
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float isBright = (vColor.r + vColor.g) > 1.15 ? 1.0 : 0.0;
    if (isBright > 0.5) {
      float core = 1.0 - smoothstep(0.0, 0.38, d);
      float halo = exp(-d * 2.8) * (1.0 - d * d);
      vec3 c = mix(vColor, vec3(1.0, 0.99, 0.94), core * 0.72);
      gl_FragColor = vec4(c, clamp((halo * 0.9 + core * 0.8) * vAlpha, 0.0, 1.0));
    } else {
      // Organic harmonic-deformed Sumi '飞墨' droplet with Bousseau dark capillary rim!
      float ang = atan(p.y, p.x);
      float wob = 0.78 + 0.15 * sin(3.0 * ang + vSeed * 4.3) + 0.07 * cos(5.0 * ang - vSeed * 2.1);
      float nr = (d * 0.5) / (0.5 * wob);
      if (nr > 1.0) discard;
      float edge = smoothstep(1.0, 0.24, nr);
      float capRim = smoothstep(0.52, 0.86, nr) * (1.0 - smoothstep(0.86, 1.0, nr));
      vec3 inkC = vColor * (1.0 - capRim * 0.28);
      gl_FragColor = vec4(inkC, edge * vAlpha);
    }
  }
`;

const CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = normalize(position);
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uCloudTex;
  uniform float uTime;
  uniform float uCloudReady;
  uniform float uMistReveal;
  uniform float uMotion;

  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  ${GLSL_NOISE_3D}

  void main() {
    float drift = uMotion > 0.5 ? uTime * 0.0042 : 0.0;
    vec2 uvPrimary = vec2(fract(vUv.x + drift), vUv.y);
    vec2 uvDetail = vec2(fract(vUv.x + drift * 1.45 + 0.03 * sin(vUv.y * 8.0 + drift * 7.0)), vUv.y);

    float c1 = texture2D(uCloudTex, uvPrimary).r;
    float c2 = texture2D(uCloudTex, uvDetail).r;
    float swirl = fbm3(vLocalPos * 6.2 + vec3(drift * 6.0));
    float cloudDensity = smoothstep(
      0.66,
      0.94,
      c1 * 0.64 + c2 * 0.36 + (swirl - 0.5) * 0.22
    ) * uCloudReady * uMistReveal;

    float ndotv = clamp(vViewNormal.z, 0.0, 1.0);
    float limbFade = smoothstep(0.08, 0.48, ndotv);

    vec3 warmCloudMist = vec3(0.845, 0.830, 0.802);
    vec3 xuanCloudCrest = vec3(0.978, 0.970, 0.954);
    vec3 col = mix(warmCloudMist, xuanCloudCrest, smoothstep(0.64, 0.92, c1));

    float alpha = cloudDensity * 0.16 * limbFade;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const AURA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uMistReveal;

  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  ${GLSL_NOISE_3D}

  void main() {
    float rim = clamp(1.0 + vViewNormal.z, 0.0, 1.0);
    float mistMod = 0.55 + 0.45 * fbm3(vLocalPos * 3.8);
    float aura = smoothstep(0.30, 0.72, rim) * (1.0 - smoothstep(0.76, 1.0, rim)) * 0.065 * mistMod * uMistReveal;
    vec3 col = mix(vec3(0.92, 0.905, 0.88), vec3(0.74, 0.72, 0.685), smoothstep(0.45, 0.88, rim) * 0.38);
    gl_FragColor = vec4(col, aura);
  }
`;

// 3D-Terrain-Aware Sumi '宿墨点苔' Micro-Stipple Layer ('landPoints.visible = sceneRevealed')
const LAND_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;

  uniform sampler2D uWatercolorTex;
  uniform float uWatercolorReady;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uDragEnergy;
  uniform vec3 uCursorLocal;
  uniform vec3 uCursorVelLocal;
  uniform float uCursorStrength;

  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;
  varying float vKind;

  vec2 dirToEquirectUv(vec3 gDir) {
    vec3 eLocal = normalize(vec3(gDir.z, gDir.y, -gDir.x));
    float u = fract(atan(-eLocal.z, eLocal.x) / 6.28318531 + 0.5);
    float v = clamp(asin(clamp(eLocal.y, -1.0, 1.0)) / 3.14159265 + 0.5, 0.001, 0.999);
    return vec2(u, v);
  }

  void main() {
    vColor = color;
    vKind = 0.0;
    vSeed = aPhase;
    vSize = aSize;

    vec3 dir = length(position) > 0.0 ? normalize(position) : vec3(0.0, 1.0, 0.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    float ndotv = viewNormal.z;
    // Mask out polar snowfields ('|y| > 0.84') so pristine '蛤粉留白' snow stays free of dark dust!
    float snowFade = 1.0 - smoothstep(0.82, 0.91, abs(dir.y));

    if (ndotv < 0.03 || snowFade < 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vDepthAlpha = 0.0;
      return;
    }

    // Ride the exact +0.094 3D displaced mountain terrain!
    vec2 eUv = dirToEquirectUv(dir);
    vec4 fc = texture2D(uWatercolorTex, eUv);
    float sdf = fc.r - (128.0 / 255.0);
    float shelf = smoothstep(0.0, 0.036, sdf);
    float limbSmooth = 0.80 + 0.20 * smoothstep(0.01, 0.24, clamp(ndotv, 0.0, 1.0));
    float disp = (shelf * 0.015 + pow(max(0.0, fc.g), 1.02) * 0.094) * limbSmooth * uWatercolorReady;

    vec3 displaced = dir * (1.18 + disp + 0.0035);
    float windLift = 0.0;
    if (uMotion > 0.5) {
      float breathe = sin(uTime * 0.75 + aPhase) * 0.0020;
      float scatter = (aSize > 2.2 || aPhase > 4.2) ? uDragEnergy * 0.018 * sin(aPhase * 3.1 + uTime * 2.2) : 0.0;
      displaced += dir * (breathe + scatter);
    }
    vec3 delta = dir - uCursorLocal;
    float cDist = length(delta);
    if (uCursorStrength > 0.004 && cDist < 0.38 && cDist > 0.0001) {
      float falloff = pow(1.0 - cDist / 0.38, 1.5) * uCursorStrength;
      vec3 swirlDir = normalize(cross(dir, delta));
      vec3 pushDir = normalize(delta - dir * dot(delta, dir));
      displaced += (swirlDir * 0.050 + pushDir * 0.028 + uCursorVelLocal * 0.052) * falloff;
      displaced += dir * (0.028 * falloff);
      windLift = falloff;
    }

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    float frontFactor = smoothstep(0.06, 0.44, ndotv);
    vDepthAlpha = mix(0.0, 0.46, frontFactor) * snowFade;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * 0.92 * uPixelRatio * uScalePx * (mix(0.86, 1.08, clamp(ndotv * 0.5 + 0.5, 0.0, 1.0)) + 0.22 * windLift);
  }
`;

const INK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;
  varying float vKind;

  void main() {
    if (vDepthAlpha < 0.004) discard;
    vec2 p = gl_PointCoord - vec2(0.5);
    if (vKind > 2.5 && vColor.b > 0.85) {
      float d = length(p) * 2.0;
      if (d > 1.0) discard;
      float ang = atan(p.y, p.x);
      float hexPetal = 0.84 + 0.16 * cos(6.0 * ang + vSeed * 3.0);
      float nr = d / hexPetal;
      if (nr > 1.0) discard;
      float frost = pow(1.0 - nr, 1.35);
      gl_FragColor = vec4(vColor, frost * vDepthAlpha);
      return;
    }
    if (vKind > 1.5 && vKind < 2.5) {
      float d = length(p) * 2.0;
      if (d > 1.0) discard;
      float core = 1.0 - smoothstep(0.0, 0.34, d);
      float halo = exp(-d * 3.1) * (1.0 - d * d);
      vec3 starCol = mix(vColor, vec3(1.0, 0.992, 0.95), core * 0.90);
      gl_FragColor = vec4(starCol, clamp((halo * 0.92 + core * 0.78) * vDepthAlpha, 0.0, 1.0));
      return;
    }
    if (vKind > 0.5 && vKind < 1.5 && vSize > 4.2) {
      float r = length(p);
      float ang = atan(p.y, p.x);
      float mistWob = 0.76 + 0.15 * sin(2.0 * ang + vSeed * 3.7) + 0.09 * cos(3.0 * ang - vSeed * 2.3);
      float nr = r / (0.5 * mistWob);
      if (nr > 1.0) discard;
      float vapor = pow(1.0 - nr, 1.55);
      gl_FragColor = vec4(vColor, vapor * vDepthAlpha);
      return;
    }
    float r = length(p);
    float ang = atan(p.y, p.x);
    float wobAmp = smoothstep(2.2, 5.0, vSize);
    float wobble = mix(0.94, 0.76 + 0.15 * sin(3.0 * ang + vSeed * 4.7) + 0.09 * cos(5.0 * ang - vSeed * 2.9), wobAmp);
    float nr = r / (0.5 * wobble);
    if (nr > 1.0) discard;

    float feather = smoothstep(1.0, mix(0.18, 0.44, wobAmp), nr);
    vec3 col = vColor;
    if (vSize > 2.4 && abs(vColor.r - vColor.b) < 0.04) {
      float wetRim = smoothstep(0.50, 0.84, nr) * (1.0 - smoothstep(0.84, 1.0, nr));
      col *= (1.0 - wetRim * 0.28);
    }
    gl_FragColor = vec4(col, feather * vDepthAlpha);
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
  uniform float uMistReveal;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vColor = color;
    vSeed = aPhase;
    vec3 pos = position;
    if (uMotion > 0.5) {
      float swirl = uTime * aSpeed * 0.13 + aPhase * 0.15;
      float s = sin(swirl);
      float c = cos(swirl);
      pos.xz = mat2(c, -s, s, c) * pos.xz;
      pos.y += sin(uTime * aSpeed * 0.5 + aPhase) * 0.022;
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 dir = length(pos) > 0.0 ? normalize(pos) : vec3(0.0, 1.0, 0.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    float limbRim = smoothstep(0.04, 0.22, viewNormal.z) * (1.0 - smoothstep(0.24, 0.44, viewNormal.z));
    vAlpha = 0.011 * limbRim * uMistReveal;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const MIST_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);
    float ang = atan(p.y, p.x);
    float wobble = 0.74 + 0.16 * sin(2.0 * ang + vSeed * 3.1) + 0.10 * cos(4.0 * ang - vSeed * 2.3);
    float nr = r / (0.5 * wobble);
    if (nr > 1.0) discard;
    float smoke = pow(1.0 - nr, 1.65);
    gl_FragColor = vec4(vColor, smoke * vAlpha);
  }
`;

const SPLASH_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aTangent;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uDragEnergy;
  uniform float uMistReveal;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vSize;

  void main() {
    vColor = color;
    vSeed = aPhase;
    vSize = aSize;
    vec3 pos = position;
    if (uMotion > 0.5) {
      float driftWave = sin(uTime * aSpeed + aPhase);
      pos += aTangent * (driftWave * (0.036 + uDragEnergy * 0.034));
      pos += normalize(pos) * (cos(uTime * aSpeed * 0.7 + aPhase) * (0.012 + uDragEnergy * 0.016));
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = uMotion > 0.5 ? (0.84 + 0.16 * sin(uTime * 1.4 + aPhase)) : 1.0;
    if (aSize > 6.8) {
      vAlpha = (0.12 + uDragEnergy * 0.08) * twinkle * (0.35 + 0.65 * uMistReveal);
    } else if (aSize > 2.9) {
      vAlpha = (0.64 + uDragEnergy * 0.20) * twinkle * (0.45 + 0.55 * uMistReveal);
    } else {
      vAlpha = (0.46 + uDragEnergy * 0.18) * twinkle * (0.45 + 0.55 * uMistReveal);
    }
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (1.0 + uDragEnergy * 0.22);
  }
`;

const SPLASH_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vSize;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);
    float ang = atan(p.y, p.x);

    if (vSize > 6.8) {
      float blotWobble = 0.72 + 0.17 * sin(2.0 * ang + vSeed * 3.9) + 0.11 * cos(3.0 * ang - vSeed * 2.1);
      float nr = r / (0.5 * blotWobble);
      if (nr > 1.0) discard;
      float wash = pow(1.0 - nr, 1.45);
      gl_FragColor = vec4(vColor, wash * vAlpha);
      return;
    }

    float wobAmp = smoothstep(2.4, 5.2, vSize);
    float dropWobble = mix(0.96, 0.76 + 0.16 * sin(3.0 * ang + vSeed * 5.3) + 0.08 * cos(5.0 * ang - vSeed * 3.1), wobAmp);
    float nr = r / (0.5 * dropWobble);
    if (nr > 1.0) discard;
    float edge = smoothstep(1.0, mix(0.16, 0.36, wobAmp), nr);
    float rim = smoothstep(0.45, 0.82, nr) * (1.0 - smoothstep(0.82, 1.0, nr));
    vec3 col = vColor * (1.0 - rim * 0.22 * wobAmp);
    gl_FragColor = vec4(col, edge * vAlpha);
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
  uniform float uMistReveal;
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;

  void main() {
    vColor = color;
    vSeed = aPhase;
    vec3 pos = position;
    if (uMotion > 0.5) {
      float t = uTime * aSpeed;
      if (abs(uWeatherMode - 2.0) < 0.2) {
        pos.y = mod(pos.y + 1.3 - t * 0.28 + aPhase, 2.6) - 1.3;
        pos.x += sin(t * 0.8 + aPhase) * 0.03;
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
        pos.y += cos(t * 0.4 + aPhase) * 0.025;
      }
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 dir = length(pos) > 0.0 ? normalize(pos) : vec3(0.0, 1.0, 0.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    float flicker = 0.65 + 0.35 * sin(uTime * 1.4 + aPhase);
    vColor = vec3(0.42, 0.44, 0.46);
    float rimBias = (1.0 - smoothstep(0.28, 0.56, viewNormal.z)) * smoothstep(0.06, 0.24, viewNormal.z);
    vDepthAlpha = 0.014 * rimBias * flicker * uMistReveal;
    gl_Position = projectionMatrix * mvPos;
    float rainBoost = abs(uWeatherMode - 2.0) < 0.2 ? 1.65 : 1.0;
    gl_PointSize = aSize * rainBoost * uPixelRatio * uScalePx;
  }
`;

const WEATHER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uWeatherMode;
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    if (abs(uWeatherMode - 2.0) < 0.2) {
      float s = -0.275;
      float c = 0.961;
      vec2 pr = mat2(c, -s, s, c) * p;
      float xDist = abs(pr.x) / 0.11;
      float yDist = abs(pr.y) / 0.46;
      if (xDist > 1.0 || yDist > 1.0) discard;
      float needle = (1.0 - xDist * xDist) * (1.0 - yDist * yDist);
      gl_FragColor = vec4(vColor, needle * vDepthAlpha * 0.92);
      return;
    }

    float r = length(p);
    float ang = atan(p.y, p.x);
    float wobble = 0.78 + 0.14 * sin(3.0 * ang + vSeed * 4.1) + 0.08 * cos(5.0 * ang - vSeed * 2.5);
    float nr = r / (0.5 * wobble);
    if (nr > 1.0) discard;
    float feather = smoothstep(1.0, 0.38, nr);
    gl_FragColor = vec4(vColor, feather * vDepthAlpha);
  }
`;

const PULSE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  uniform float uPixelRatio;
  uniform float uScalePx;
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec3 dir = length(position) > 0.0 ? normalize(position) : vec3(0.0, 1.0, 0.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    vDepthAlpha = mix(0.08, 0.94, smoothstep(-0.18, 0.38, viewNormal.z));
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx;
  }
`;

const PULSE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float glow = exp(-dist * 5.2);
    gl_FragColor = vec4(vColor, glow * vDepthAlpha);
  }
`;

const BEACON_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aActive;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vActive;

  void main() {
    vColor = color;
    vActive = aActive;
    vec3 dir = length(position) > 0.0 ? normalize(position) : vec3(0.0, 1.0, 0.0);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    vDepthAlpha = mix(0.06, 1.0, smoothstep(-0.15, 0.28, viewNormal.z));
    float breathe = (uMotion > 0.5 && aActive > 0.5) ? (1.0 + sin(uTime * 3.2) * 0.09) : 1.0;
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * breathe * uPixelRatio * uScalePx;
  }
`;

const BEACON_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vActive;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    float halo = exp(-d * 3.1) * (0.48 + 0.38 * vActive);
    float ring = smoothstep(0.22, 0.36, d) * (1.0 - smoothstep(0.46, 0.62, d)) * (0.78 + 0.22 * vActive);
    float core = 1.0 - smoothstep(0.11, 0.25, d);

    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.97), clamp(core * 0.94, 0.0, 1.0));
    float alpha = clamp(halo + ring * 0.95 + core, 0.0, 1.0) * vDepthAlpha;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createNeutralTexture(r: number, g: number, b: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  tex.needsUpdate = true;
  return tex;
}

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
  onLoadStateChange,
  stagePose,
  stagePoseRef,
  tetherTarget = null,
  onTetherProject,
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
  const onLoadStateChangeRef = useRef(onLoadStateChange);
  onLoadStateChangeRef.current = onLoadStateChange;
  const stagePoseValRef = useRef<AtlasStagePose | undefined>(stagePose);
  stagePoseValRef.current = stagePose;
  const stagePoseExternalRef = useRef(stagePoseRef);
  stagePoseExternalRef.current = stagePoseRef;
  const tetherTargetRef = useRef(tetherTarget);
  tetherTargetRef.current = tetherTarget;
  const onTetherProjectRef = useRef(onTetherProject);
  onTetherProjectRef.current = onTetherProject;

  const initialRot = useMemo(() => computeTargetRotation(14, 115), []);
  const rotRef = useRef({ x: initialRot.rotX, y: initialRot.rotY });
  const targetRotRef = useRef<{ x: number; y: number } | null>(null);
  const velRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);
  const hoverPauseRef = useRef(false);
  const cursorParallaxRef = useRef({ x: 0, y: 0 });
  const cursorLocalRef = useRef(new THREE.Vector3(0, 0, 2));
  const cursorVelLocalRef = useRef(new THREE.Vector3(0, 0, 0));
  const cursorStrengthTargetRef = useRef(0);
  const cursorStrengthRef = useRef(0);
  const dragEnergyRef = useRef(0);
  const pulseBoostRef = useRef(0);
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
      pulseBoostRef.current = 1.0;
      wakeLoopRef.current();
    }
  }, [pulseNonce]);

  useEffect(() => {
    wakeLoopRef.current();
  }, [autoRotate, showWeather, showConnections, showInkMist, activeHubId, stagePose, tetherTarget]);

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
        onLoadStateChangeRef.current?.("fallback", 100);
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
      onLoadStateChangeRef.current?.("fallback", 100);
      return;
    }

    setFallbackMode(false);
    onLoadStateChangeRef.current?.("webgl", 42);
    const glRenderer = renderer;
    const glLabel = glRenderer.capabilities.isWebGL2 ? "WEBGL2" : "WEBGL";
    const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    glRenderer.setPixelRatio(dpr);
    glRenderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1.6, 0.1, 25);
    camera.position.set(0, 0, 5.0);

    const globeGroup = new THREE.Group();
    globeGroup.rotation.order = "XYZ";
    globeGroup.rotation.x = rotRef.current.x;
    globeGroup.rotation.y = rotRef.current.y;
    scene.add(globeGroup);

    const globeRadius = 1.18;
    const budget = getParticleBudget(reducedMotion);
    const maxAniso = Math.min(16, glRenderer.capabilities.getMaxAnisotropy());

    const sharedUniforms = {
      uPixelRatio: { value: dpr },
      uScalePx: { value: 1.0 },
      uTime: { value: 0 },
      uMotion: { value: reducedMotion ? 0 : 1 },
      uDragEnergy: { value: 0 },
      uMistReveal: { value: 0.0 },
      uCursorLocal: { value: new THREE.Vector3(0, 0, 2) },
      uCursorVelLocal: { value: new THREE.Vector3(0, 0, 0) },
      uCursorStrength: { value: 0.0 },
      uTrailP0: { value: new THREE.Vector3(0, 0, 2) },
      uTrailP1: { value: new THREE.Vector3(0, 0, 2) },
      uTrailP2: { value: new THREE.Vector3(0, 0, 2) },
      uTrailP3: { value: new THREE.Vector3(0, 0, 2) },
      uClickC0: { value: new THREE.Vector3(0, 0, 2) },
      uClickC1: { value: new THREE.Vector3(0, 0, 2) },
      uClickC2: { value: new THREE.Vector3(0, 0, 2) },
      uClickAges: { value: new THREE.Vector3(-1, -1, -1) },
    };

    const baseLandTex = new THREE.DataTexture(
      buildBaseLandTextureData(),
      ATLAS_WIDTH,
      ATLAS_HEIGHT,
      THREE.RGBAFormat
    );
    baseLandTex.flipY = true;
    baseLandTex.wrapS = THREE.RepeatWrapping;
    baseLandTex.wrapT = THREE.ClampToEdgeWrapping;
    baseLandTex.magFilter = THREE.LinearFilter;
    baseLandTex.minFilter = THREE.LinearFilter;
    baseLandTex.needsUpdate = true;

    const placeholderCloud = createNeutralTexture(0, 0, 0);
    const placeholderNight = createNeutralTexture(0, 0, 0);
    const placeholderWatercolor = createNeutralTexture(245, 243, 239);

    const earthUniforms = {
      ...sharedUniforms,
      uBaseLandTex: { value: baseLandTex as THREE.Texture },
      uWatercolorTex: { value: placeholderWatercolor as THREE.Texture },
      uNightTex: { value: placeholderNight as THREE.Texture },
      uWatercolorReady: { value: 0.0 },
      uNightReady: { value: 0.0 },
      uShowInkMist: { value: 1.0 },
    };

    const cloudUniforms = {
      ...sharedUniforms,
      uCloudTex: { value: placeholderCloud as THREE.Texture },
      uCloudReady: { value: 0.0 },
    };

    const loadedTextures: THREE.Texture[] = [];
    let watercolorLoaded = false;
    let watercolorReady = 0.0;
    let earthCoreReady = false;
    let sceneRevealed = false;
    let firstFrameFired = false;
    let earthRevealedAt: number | null = null;
    let clockTime = 0;
    let mistRevealLinear = 0.0;
    let disposed = false;

    const texLoader = new THREE.TextureLoader();

    const maybeRevealScene = () => {
      if (disposed || sceneRevealed || !firstFrameFired || !earthCoreReady) return;
      sceneRevealed = true;
      earthRevealedAt = clockTime;
      setWebglReady(true);
      onLoadStateChangeRef.current?.("ready", 100);
      wakeLoopRef.current();
    };

    const activateEarthCore = () => {
      if (disposed || earthCoreReady) return;
      earthCoreReady = true;
      maybeRevealScene();
      wakeLoopRef.current();
    };

    const coreSafetyTimer = window.setTimeout(() => {
      activateEarthCore();
    }, 7500);

    onLoadStateChangeRef.current?.("textures", 68);
    texLoader.load(
      "/textures/earth-night.webp",
      (ntex) => {
        if (disposed) {
          ntex.dispose();
          return;
        }
        ntex.wrapS = THREE.RepeatWrapping;
        ntex.wrapT = THREE.ClampToEdgeWrapping;
        ntex.anisotropy = maxAniso;
        ntex.colorSpace = THREE.NoColorSpace;
        ntex.needsUpdate = true;
        loadedTextures.push(ntex);
        earthUniforms.uNightTex.value = ntex;
        earthUniforms.uNightReady.value = 1.0;
        wakeLoopRef.current();
      }
    );

    texLoader.load(
      "/textures/earth-sumi-watercolor.webp?v=20261218-sumi-master",
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.premultiplyAlpha = false;
        tex.anisotropy = maxAniso;
        tex.colorSpace = THREE.NoColorSpace;
        tex.needsUpdate = true;
        loadedTextures.push(tex);
        earthUniforms.uWatercolorTex.value = tex;
        if (!sceneRevealed) {
          earthUniforms.uWatercolorReady.value = 1.0;
          watercolorReady = 1.0;
        }
        watercolorLoaded = true;
        activateEarthCore();
      },
      undefined,
      () => {
        if (!disposed) activateEarthCore();
      }
    );

    // 1. Sculptural 384x256 Qianli-Jiangshan Biome + Taller 3D Relief + Liquid Ocean Sphere (renderOrder = 1)
    const earthGeo = new THREE.SphereGeometry(globeRadius, 384, 256);
    const earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_SURFACE_VERTEX,
      fragmentShader: EARTH_SURFACE_FRAGMENT,
      uniforms: earthUniforms,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: true,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.rotation.y = -Math.PI / 2;
    earthMesh.renderOrder = 1;
    globeGroup.add(earthMesh);

    // 1b. Independent 1.054R Valley Zang-Lu (藏露) Drifting Mist Shell
    const zangLuMistGeo = new THREE.SphereGeometry(globeRadius * 1.054, 72, 48);
    const zangLuMistMat = new THREE.ShaderMaterial({
      vertexShader: ZANG_LU_MIST_VERTEX,
      fragmentShader: ZANG_LU_MIST_FRAGMENT,
      uniforms: earthUniforms,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    });
    const zangLuMistMesh = new THREE.Mesh(zangLuMistGeo, zangLuMistMat);
    zangLuMistMesh.renderOrder = 2;
    globeGroup.add(zangLuMistMesh);

    // 1c. Legacy Ridge Streamline Geometry buffer
    const strokeInstanceBudget = budget.tier === "compact" ? 200 : 240;
    const ridgeStrokeData = buildRouteARidgeStrokes(strokeInstanceBudget, globeRadius);
    const ridgeBrushGeo = new THREE.BufferGeometry();
    ridgeBrushGeo.setAttribute("position", new THREE.BufferAttribute(ridgeStrokeData.positions, 3));
    ridgeBrushGeo.setAttribute("uv", new THREE.BufferAttribute(ridgeStrokeData.uvs, 2));
    ridgeBrushGeo.setAttribute("aNormal", new THREE.BufferAttribute(ridgeStrokeData.vertexNormals, 3));
    ridgeBrushGeo.setAttribute("aCurveDir", new THREE.BufferAttribute(ridgeStrokeData.curveDirs, 3));
    ridgeBrushGeo.setAttribute("aMeta", new THREE.BufferAttribute(ridgeStrokeData.metas, 4));
    ridgeBrushGeo.setIndex(new THREE.BufferAttribute(ridgeStrokeData.indices, 1));

    const ridgeBrushMat = new THREE.ShaderMaterial({
      vertexShader: RIDGE_BRUSH_VERTEX,
      fragmentShader: RIDGE_BRUSH_FRAGMENT,
      uniforms: earthUniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const ridgeBrushMesh = new THREE.Mesh(ridgeBrushGeo, ridgeBrushMat);
    ridgeBrushMesh.frustumCulled = false;
    ridgeBrushMesh.renderOrder = 3;
    globeGroup.add(ridgeBrushMesh);

    // 1c-ocean. Dual-Layer Liquid Ocean-Current Streams + White Sea-Foam & Golden Glint Droplets
    const oceanArcBudget = budget.tier === "compact" ? 480 : budget.tier === "balanced" ? 680 : 860;
    const oceanRibbonData = buildOceanCurrentRibbons(oceanArcBudget, globeRadius);
    const oceanRibbonGeo = new THREE.BufferGeometry();
    oceanRibbonGeo.setAttribute("position", new THREE.BufferAttribute(oceanRibbonData.positions, 3));
    oceanRibbonGeo.setAttribute("aNormal", new THREE.BufferAttribute(oceanRibbonData.normals, 3));
    oceanRibbonGeo.setAttribute("aCurveDir", new THREE.BufferAttribute(oceanRibbonData.curveDirs, 3));
    oceanRibbonGeo.setAttribute("uv", new THREE.BufferAttribute(oceanRibbonData.uvs, 2));
    oceanRibbonGeo.setAttribute("aMeta", new THREE.BufferAttribute(oceanRibbonData.metas, 4));
    oceanRibbonGeo.setIndex(new THREE.BufferAttribute(oceanRibbonData.indices, 1));
    const oceanRibbonMat = new THREE.ShaderMaterial({
      vertexShader: OCEAN_RIBBON_VERTEX,
      fragmentShader: OCEAN_RIBBON_FRAGMENT,
      uniforms: earthUniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const oceanRibbonMesh = new THREE.Mesh(oceanRibbonGeo, oceanRibbonMat);
    oceanRibbonMesh.frustumCulled = false;
    oceanRibbonMesh.renderOrder = 2;
    globeGroup.add(oceanRibbonMesh);

    const oceanPartData = buildOceanCurrentParticles(oceanArcBudget, 3, globeRadius);
    const oceanCurrentGeo = new THREE.BufferGeometry();
    oceanCurrentGeo.setAttribute("position", new THREE.BufferAttribute(oceanPartData.positions, 3));
    oceanCurrentGeo.setAttribute("aP0", new THREE.BufferAttribute(oceanPartData.p0s, 3));
    oceanCurrentGeo.setAttribute("aP1", new THREE.BufferAttribute(oceanPartData.p1s, 3));
    oceanCurrentGeo.setAttribute("aP2", new THREE.BufferAttribute(oceanPartData.p2s, 3));
    oceanCurrentGeo.setAttribute("color", new THREE.BufferAttribute(oceanPartData.colors, 3));
    oceanCurrentGeo.setAttribute("aSize", new THREE.BufferAttribute(oceanPartData.sizes, 1));
    oceanCurrentGeo.setAttribute("aPhase", new THREE.BufferAttribute(oceanPartData.phases, 1));
    oceanCurrentGeo.setAttribute("aSpeed", new THREE.BufferAttribute(oceanPartData.speeds, 1));

    const oceanCurrentMat = new THREE.ShaderMaterial({
      vertexShader: OCEAN_CURRENT_VERTEX,
      fragmentShader: OCEAN_CURRENT_FRAGMENT,
      uniforms: earthUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const oceanCurrentPoints = new THREE.Points(oceanCurrentGeo, oceanCurrentMat);
    oceanCurrentPoints.frustumCulled = false;
    oceanCurrentPoints.renderOrder = 3;
    globeGroup.add(oceanCurrentPoints);

    // 1d. 4-Family 3D-Terrain-Matched Particles (Coast, Mountain Mist/Motes, Golden Cities, Biome Snow/Grass/Sand)
    const sumiParticleBudget = budget.tier === "compact" ? 2700 : budget.tier === "balanced" ? 3800 : 4800;
    const sumiPartData = buildRouteASumiParticles(sumiParticleBudget, globeRadius);
    const sumiParticleGeo = new THREE.BufferGeometry();
    sumiParticleGeo.setAttribute("position", new THREE.BufferAttribute(sumiPartData.positions, 3));
    sumiParticleGeo.setAttribute("aNormal", new THREE.BufferAttribute(sumiPartData.normals, 3));
    sumiParticleGeo.setAttribute("aTangent", new THREE.BufferAttribute(sumiPartData.tangents, 3));
    sumiParticleGeo.setAttribute("color", new THREE.BufferAttribute(sumiPartData.colors, 3));
    sumiParticleGeo.setAttribute("aSize", new THREE.BufferAttribute(sumiPartData.sizes, 1));
    sumiParticleGeo.setAttribute("aPhase", new THREE.BufferAttribute(sumiPartData.phases, 1));
    sumiParticleGeo.setAttribute("aKind", new THREE.BufferAttribute(sumiPartData.kinds, 1));

    const sumiParticleMat = new THREE.ShaderMaterial({
      vertexShader: SUMI_PARTICLE_VERTEX,
      fragmentShader: INK_FRAGMENT_SHADER,
      uniforms: earthUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const sumiParticlePoints = new THREE.Points(sumiParticleGeo, sumiParticleMat);
    sumiParticlePoints.renderOrder = 4;
    globeGroup.add(sumiParticlePoints);

    // 1e. Dedicated 3D Click Fountain Burst Pool (3 slots x 72 particles = 216 dynamic splash particles!)
    const BURST_SLOTS = 3;
    const BURST_PER_CLICK = 72;
    const BURST_TOTAL = BURST_SLOTS * BURST_PER_CLICK;
    const burstOrigins = new Float32Array(BURST_TOTAL * 3);
    const burstVels = new Float32Array(BURST_TOTAL * 3);
    const burstColors = new Float32Array(BURST_TOTAL * 3);
    const burstBirths = new Float32Array(BURST_TOTAL).fill(-10);
    const burstSizes = new Float32Array(BURST_TOTAL);

    const clickBurstGeo = new THREE.BufferGeometry();
    // Dummy position attribute required by Three.js Points pipeline
    const burstOriginAttr = new THREE.BufferAttribute(burstOrigins, 3);
    const burstVelAttr = new THREE.BufferAttribute(burstVels, 3);
    const burstColorAttr = new THREE.BufferAttribute(burstColors, 3);
    const burstBirthAttr = new THREE.BufferAttribute(burstBirths, 1);
    const burstSizeAttr = new THREE.BufferAttribute(burstSizes, 1);
    clickBurstGeo.setAttribute("position", burstOriginAttr);
    clickBurstGeo.setAttribute("aOrigin", burstOriginAttr);
    clickBurstGeo.setAttribute("aVelocity", burstVelAttr);
    clickBurstGeo.setAttribute("color", burstColorAttr);
    clickBurstGeo.setAttribute("aBirth", burstBirthAttr);
    clickBurstGeo.setAttribute("aSize", burstSizeAttr);

    const clickBurstMat = new THREE.ShaderMaterial({
      vertexShader: CLICK_BURST_VERTEX,
      fragmentShader: CLICK_BURST_FRAGMENT,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const clickBurstPoints = new THREE.Points(clickBurstGeo, clickBurstMat);
    clickBurstPoints.frustumCulled = false;
    clickBurstPoints.renderOrder = 6;
    globeGroup.add(clickBurstPoints);

    let nextClickSlot = 0;
    const clickBirthTimes = [-10, -10, -10];
    const spawnClickEffect = (localUnitHit: THREE.Vector3) => {
      const slot = nextClickSlot;
      nextClickSlot = (nextClickSlot + 1) % BURST_SLOTS;
      clickBirthTimes[slot] = clockTime;
      if (slot === 0) sharedUniforms.uClickC0.value.copy(localUnitHit);
      else if (slot === 1) sharedUniforms.uClickC1.value.copy(localUnitHit);
      else sharedUniforms.uClickC2.value.copy(localUnitHit);

      // Construct local orthonormal tangent basis (t1, t2) around localUnitHit
      const refUp = Math.abs(localUnitHit.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const t1 = new THREE.Vector3().crossVectors(refUp, localUnitHit).normalize();
      const t2 = new THREE.Vector3().crossVectors(localUnitHit, t1).normalize();
      const baseOrigin = localUnitHit.clone().multiplyScalar(globeRadius * 1.032);

      const baseIdx = slot * BURST_PER_CLICK;
      for (let p = 0; p < BURST_PER_CLICK; p += 1) {
        const idx = baseIdx + p;
        const az = (p / BURST_PER_CLICK) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const tangSpeed = 0.08 + Math.random() * 0.28;
        const radSpeed = 0.10 + Math.random() * 0.24;

        burstOrigins[idx * 3] = baseOrigin.x;
        burstOrigins[idx * 3 + 1] = baseOrigin.y;
        burstOrigins[idx * 3 + 2] = baseOrigin.z;

        const vx =
          localUnitHit.x * radSpeed +
          (t1.x * Math.cos(az) + t2.x * Math.sin(az)) * tangSpeed;
        const vy =
          localUnitHit.y * radSpeed +
          (t1.y * Math.cos(az) + t2.y * Math.sin(az)) * tangSpeed;
        const vz =
          localUnitHit.z * radSpeed +
          (t1.z * Math.cos(az) + t2.z * Math.sin(az)) * tangSpeed;
        burstVels[idx * 3] = vx;
        burstVels[idx * 3 + 1] = vy;
        burstVels[idx * 3 + 2] = vz;

        const roll = p % 10;
        if (roll < 5) {
          // Crisp charred pine-soot Fei-Mo calligraphy splatters (焦墨飞墨)!
          const shade = Math.random() * 0.10;
          burstColors[idx * 3] = 0.05 + shade;
          burstColors[idx * 3 + 1] = 0.06 + shade;
          burstColors[idx * 3 + 2] = 0.07 + shade;
          burstSizes[idx] = 2.6 + Math.random() * 3.4;
        } else if (roll < 8) {
          // Luminous warm gold-ivory starlight sparks (流金星芒)!
          burstColors[idx * 3] = 0.96;
          burstColors[idx * 3 + 1] = 0.80;
          burstColors[idx * 3 + 2] = 0.38;
          burstSizes[idx] = 3.0 + Math.random() * 3.2;
        } else if (roll === 8) {
          // Song Huaqing mineral water droplet (花青水珠)!
          burstColors[idx * 3] = 0.22;
          burstColors[idx * 3 + 1] = 0.36;
          burstColors[idx * 3 + 2] = 0.44;
          burstSizes[idx] = 2.8 + Math.random() * 2.8;
        } else {
          // Restrained vermilion cinnabar-seal spark accent (朱砂飞点)!
          burstColors[idx * 3] = 0.82;
          burstColors[idx * 3 + 1] = 0.23;
          burstColors[idx * 3 + 2] = 0.17;
          burstSizes[idx] = 2.8 + Math.random() * 2.6;
        }
        burstBirths[idx] = clockTime;
      }
      burstOriginAttr.needsUpdate = true;
      burstVelAttr.needsUpdate = true;
      burstColorAttr.needsUpdate = true;
      burstBirthAttr.needsUpdate = true;
      burstSizeAttr.needsUpdate = true;
    };

    const cloudGeo = new THREE.SphereGeometry(globeRadius * 1.018, 72, 48);
    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERTEX_SHADER,
      fragmentShader: CLOUD_FRAGMENT_SHADER,
      uniforms: cloudUniforms,
      transparent: true,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.rotation.y = -Math.PI / 2;
    cloudMesh.visible = false;
    globeGroup.add(cloudMesh);

    const auraGeo = new THREE.SphereGeometry(globeRadius * 1.088, 64, 48);
    const auraMat = new THREE.ShaderMaterial({
      vertexShader: AURA_VERTEX_SHADER,
      fragmentShader: AURA_FRAGMENT_SHADER,
      uniforms: {
        uMistReveal: sharedUniforms.uMistReveal,
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    auraMesh.visible = false;
    globeGroup.add(auraMesh);

    const landData = buildInkLandParticles(budget.grainCount, globeRadius);
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute("position", new THREE.BufferAttribute(landData.positions, 3));
    landGeo.setAttribute("color", new THREE.BufferAttribute(landData.colors, 3));
    landGeo.setAttribute("aSize", new THREE.BufferAttribute(landData.sizes, 1));
    landGeo.setAttribute("aPhase", new THREE.BufferAttribute(landData.phases, 1));

    const landMat = new THREE.ShaderMaterial({
      vertexShader: LAND_VERTEX_SHADER,
      fragmentShader: INK_FRAGMENT_SHADER,
      uniforms: earthUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const landPoints = new THREE.Points(landGeo, landMat);
    landPoints.visible = false;
    globeGroup.add(landPoints);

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
    mistPoints.visible = false;
    globeGroup.add(mistPoints);

    const splashGroup = new THREE.Group();
    splashGroup.visible = false;
    const splashData = buildInkCalligraphySplashes(budget.splashCount, globeRadius);
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute("position", new THREE.BufferAttribute(splashData.positions, 3));
    splashGeo.setAttribute("color", new THREE.BufferAttribute(splashData.colors, 3));
    splashGeo.setAttribute("aSize", new THREE.BufferAttribute(splashData.sizes, 1));
    splashGeo.setAttribute("aPhase", new THREE.BufferAttribute(splashData.phases, 1));
    splashGeo.setAttribute("aSpeed", new THREE.BufferAttribute(splashData.speeds, 1));
    splashGeo.setAttribute("aTangent", new THREE.BufferAttribute(splashData.tangents, 3));

    const splashMat = new THREE.ShaderMaterial({
      vertexShader: SPLASH_VERTEX_SHADER,
      fragmentShader: SPLASH_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const splashPoints = new THREE.Points(splashGeo, splashMat);
    splashGroup.add(splashPoints);

    const orbitLineMats: THREE.LineBasicMaterial[] = [];
    const orbitLineGeos: THREE.BufferGeometry[] = [];
    const curveLines = buildCalligraphyCurveLines(globeRadius);
    for (const pts of curveLines) {
      const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lMat = new THREE.LineBasicMaterial({
        color: new THREE.Color("#2D2F33"),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      orbitLineGeos.push(lGeo);
      orbitLineMats.push(lMat);
      splashGroup.add(new THREE.Line(lGeo, lMat));
    }
    scene.add(splashGroup);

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
      fragmentShader: WEATHER_FRAGMENT_SHADER,
      uniforms: weatherUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.visible = false;
    globeGroup.add(weatherPoints);

    const arcs = buildArcData(projectsRef.current, globeRadius);
    const arcGroup = new THREE.Group();
    arcGroup.visible = false;
    const arcObjects: {
      mat: THREE.LineBasicMaterial;
      fromHub: RegionHubId;
      toHub: RegionHubId;
    }[] = [];

    const byProjectId = new Map(projectsRef.current.map((p) => [p.id, p]));
    for (const arc of arcs) {
      const aGeo = new THREE.BufferGeometry().setFromPoints(arc.points);
      const aMat = new THREE.LineBasicMaterial({
        color: new THREE.Color("#7E6B4B"),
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

    const pulseData = buildArcPulseData(arcs, budget.arcSparksPerArc);
    const pulseGeo = new THREE.BufferGeometry();
    const pulsePosAttr = new THREE.BufferAttribute(pulseData.positions, 3);
    pulseGeo.setAttribute("position", pulsePosAttr);
    pulseGeo.setAttribute("color", new THREE.BufferAttribute(pulseData.colors, 3));
    pulseGeo.setAttribute("aSize", new THREE.BufferAttribute(pulseData.sizes, 1));

    const pulseMat = new THREE.ShaderMaterial({
      vertexShader: PULSE_VERTEX_SHADER,
      fragmentShader: PULSE_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const pulsePoints = new THREE.Points(pulseGeo, pulseMat);
    arcGroup.add(pulsePoints);
    arcGroup.renderOrder = 5;
    globeGroup.add(arcGroup);

    const hubVecs = new Map<RegionHubId, THREE.Vector3>();
    const hubCount = hubsRef.current.length;
    const hubPosArr = new Float32Array(hubCount * 3);
    const hubColArr = new Float32Array(hubCount * 3);
    const hubSizeArr = new Float32Array(hubCount);
    const hubActiveArr = new Float32Array(hubCount);

    hubsRef.current.forEach((hub, idx) => {
      const v = latLngToVector3(
        hub.coordinates.lat,
        hub.coordinates.lng,
        globeRadius * 1.058
      );
      hubVecs.set(hub.id, v);
      hubPosArr[idx * 3] = v.x;
      hubPosArr[idx * 3 + 1] = v.y;
      hubPosArr[idx * 3 + 2] = v.z;
      const effectivePin = resolveSemanticPinColor(hub.pinColor, hub.health);
      const rgb = HUB_PIN_RGB[effectivePin];
      hubColArr[idx * 3] = rgb[0];
      hubColArr[idx * 3 + 1] = rgb[1];
      hubColArr[idx * 3 + 2] = rgb[2];
      hubSizeArr[idx] = 22.0;
      hubActiveArr[idx] = hub.id === activeHubRef.current ? 1.0 : 0.0;
    });

    const hubGeo = new THREE.BufferGeometry();
    hubGeo.setAttribute("position", new THREE.BufferAttribute(hubPosArr, 3));
    hubGeo.setAttribute("color", new THREE.BufferAttribute(hubColArr, 3));
    const hubSizeAttr = new THREE.BufferAttribute(hubSizeArr, 1);
    const hubActiveAttr = new THREE.BufferAttribute(hubActiveArr, 1);
    hubGeo.setAttribute("aSize", hubSizeAttr);
    hubGeo.setAttribute("aActive", hubActiveAttr);

    const hubMat = new THREE.ShaderMaterial({
      vertexShader: BEACON_VERTEX_SHADER,
      fragmentShader: BEACON_FRAGMENT_SHADER,
      uniforms: sharedUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const hubPoints = new THREE.Points(hubGeo, hubMat);
    hubPoints.renderOrder = 6;
    globeGroup.add(hubPoints);

    let viewWidth = 1000;
    let viewHeight = 720;
    const basePose = {
      isMobile: false,
      x: 0.02,
      y: 0.015,
      globeScale: 1.12,
      splashScale: 1.12,
    };
    const curPose: AtlasStagePose = {
      ...(stagePoseExternalRef.current?.current ??
        stagePoseValRef.current ??
        DEFAULT_STAGE_POSE),
    };

    const applyGlobePose = () => {
      const activePose = basePose.isMobile ? DEFAULT_STAGE_POSE : curPose;
      const gx = basePose.x + activePose.offsetX;
      const gy = basePose.y + activePose.offsetY;
      globeGroup.position.set(gx, gy, 0);
      globeGroup.scale.setScalar(basePose.globeScale * activePose.scaleMultiplier);
      splashGroup.position.set(gx, gy, 0);
      splashGroup.scale.setScalar(basePose.splashScale * activePose.scaleMultiplier);
    };

    const layoutStage = () => {
      const rect = container.getBoundingClientRect();
      viewWidth = Math.max(300, Math.round(rect.width));
      viewHeight = Math.max(320, Math.round(rect.height));
      glRenderer.setSize(viewWidth, viewHeight, false);
      camera.aspect = viewWidth / viewHeight;

      const isMobile = viewWidth < 1024;
      const aspect = viewWidth / Math.max(1, viewHeight);
      camera.fov = isMobile ? 42 : 33;
      camera.position.set(0, 0, isMobile ? 5.05 : 5.55);
      camera.updateProjectionMatrix();

      if (isMobile) {
        basePose.isMobile = true;
        basePose.x = 0;
        basePose.y = 0.03;
        basePose.globeScale = 1.0;
        basePose.splashScale = 0.96;
      } else {
        const aspectClamp = Math.min(1.0, Math.max(0.76, aspect / 1.5));
        const desktopScale = 1.12 * aspectClamp;
        basePose.isMobile = false;
        basePose.x = 0.02;
        basePose.y = 0.015;
        basePose.globeScale = desktopScale;
        basePose.splashScale = desktopScale;
      }
      applyGlobePose();

      const scaleUnit = Math.min(viewWidth, viewHeight) / 720;
      sharedUniforms.uScalePx.value = Math.max(0.65, Math.min(1.55, scaleUnit));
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
    const arcPtTmp = new THREE.Vector3();
    let hubScreenList: { hub: RegionHub; x: number; y: number; visible: boolean }[] = [];

    let rafId = 0;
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

      if (watercolorLoaded && watercolorReady < 1.0) {
        watercolorReady = reducedMotion ? 1.0 : Math.min(1.0, watercolorReady + dt * 3.2);
        earthUniforms.uWatercolorReady.value = watercolorReady;
      }

      const mistStageElapsed =
        sceneRevealed && earthRevealedAt !== null ? clockTime - earthRevealedAt : 0;
      const canStartMist = sceneRevealed && (reducedMotion || mistStageElapsed >= 0.45);
      if (canStartMist && mistRevealLinear < 1.0) {
        mistRevealLinear = reducedMotion
          ? 1.0
          : Math.min(1.0, mistRevealLinear + dt * 0.9);
      }
      const mistEase = 1 - Math.pow(1 - mistRevealLinear, 3);
      sharedUniforms.uMistReveal.value = mistEase;

      earthUniforms.uShowInkMist.value = showInkMistRef.current ? mistEase : 0.0;
      zangLuMistMesh.visible = showInkMistRef.current && sceneRevealed && mistEase > 0.005;
      ridgeBrushMesh.visible = sceneRevealed;
      oceanRibbonMesh.visible = sceneRevealed;
      oceanCurrentPoints.visible = sceneRevealed;
      sumiParticlePoints.visible = sceneRevealed;
      clickBurstPoints.visible = sceneRevealed;
      cloudMesh.visible = false;
      landPoints.visible = sceneRevealed;
      mistPoints.visible = false;
      splashGroup.visible = showInkMistRef.current && sceneRevealed;
      auraMesh.visible = false;
      weatherPoints.visible = showWeatherRef.current && mistEase > 0.005;

      // Update 4-node lagged 3D cursor trail & 3-slot click shockwave ages!
      const cEase = 1 - Math.exp(-10.0 * dt);
      cursorStrengthRef.current += (cursorStrengthTargetRef.current - cursorStrengthRef.current) * cEase;
      cursorStrengthTargetRef.current *= Math.exp(-2.2 * dt);
      cursorVelLocalRef.current.multiplyScalar(Math.exp(-6.0 * dt));
      sharedUniforms.uCursorLocal.value.lerp(cursorLocalRef.current, Math.min(1, dt * 16.0));
      sharedUniforms.uTrailP0.value.lerp(sharedUniforms.uCursorLocal.value, Math.min(1, dt * 11.0));
      sharedUniforms.uTrailP1.value.lerp(sharedUniforms.uTrailP0.value, Math.min(1, dt * 8.0));
      sharedUniforms.uTrailP2.value.lerp(sharedUniforms.uTrailP1.value, Math.min(1, dt * 5.8));
      sharedUniforms.uTrailP3.value.lerp(sharedUniforms.uTrailP2.value, Math.min(1, dt * 4.2));
      sharedUniforms.uCursorVelLocal.value.copy(cursorVelLocalRef.current);
      sharedUniforms.uCursorStrength.value = reducedMotion ? 0.0 : cursorStrengthRef.current;

      let hasActiveClickWave = false;
      const age0 = clickBirthTimes[0] >= 0 ? clockTime - clickBirthTimes[0] : -1;
      const age1 = clickBirthTimes[1] >= 0 ? clockTime - clickBirthTimes[1] : -1;
      const age2 = clickBirthTimes[2] >= 0 ? clockTime - clickBirthTimes[2] : -1;
      sharedUniforms.uClickAges.value.set(
        age0 >= 0 && age0 < 2.0 ? age0 : -1,
        age1 >= 0 && age1 < 2.0 ? age1 : -1,
        age2 >= 0 && age2 < 2.0 ? age2 : -1
      );
      if (
        (age0 >= 0 && age0 < 2.0) ||
        (age1 >= 0 && age1 < 2.0) ||
        (age2 >= 0 && age2 < 2.0)
      ) {
        hasActiveClickWave = true;
      }

      for (const lMat of orbitLineMats) {
        lMat.opacity = showInkMistRef.current ? 0.046 : 0.0;
      }
      arcGroup.visible = showConnectionsRef.current && sceneRevealed;

      const currentHub =
        hubsRef.current.find((h) => h.id === activeHubRef.current) ?? hubsRef.current[0];
      if (currentHub) {
        weatherUniforms.uWeatherMode.value = WEATHER_MODE_ID[currentHub.weatherKind];
      }

      if (dragEnergyRef.current > 0.002) {
        dragEnergyRef.current *= Math.exp(-2.8 * dt);
      } else {
        dragEnergyRef.current = 0;
      }
      sharedUniforms.uDragEnergy.value = dragEnergyRef.current;

      if (pulseBoostRef.current > 0.002) {
        pulseBoostRef.current *= Math.exp(-3.2 * dt);
      } else {
        pulseBoostRef.current = 0;
      }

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
            -1.22,
            Math.min(1.22, rotRef.current.x + velRef.current.x * dt)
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
            rotRef.current.y += dt * 0.068;
          }
        }
      }

      const rawTargetPose =
        stagePoseExternalRef.current?.current ??
        stagePoseValRef.current ??
        DEFAULT_STAGE_POSE;
      const targetPose = basePose.isMobile ? DEFAULT_STAGE_POSE : rawTargetPose;
      const poseEase = reducedMotion ? 1 : 1 - Math.exp(-7.6 * dt);
      curPose.offsetX += (targetPose.offsetX - curPose.offsetX) * poseEase;
      curPose.offsetY += (targetPose.offsetY - curPose.offsetY) * poseEase;
      curPose.scaleMultiplier +=
        (targetPose.scaleMultiplier - curPose.scaleMultiplier) * poseEase;
      curPose.arcBoost += (targetPose.arcBoost - curPose.arcBoost) * poseEase;
      curPose.pillsAlpha += (targetPose.pillsAlpha - curPose.pillsAlpha) * poseEase;
      applyGlobePose();

      globeGroup.rotation.x = rotRef.current.x;
      globeGroup.rotation.y = rotRef.current.y;
      globeGroup.updateMatrixWorld();

      if (!reducedMotion) {
        const pxTarget = cursorParallaxRef.current.x * 0.08;
        const pyTarget = cursorParallaxRef.current.y * 0.06;
        splashGroup.rotation.y +=
          (pxTarget + Math.sin(clockTime * 0.14) * 0.04 - splashGroup.rotation.y) *
          Math.min(1, dt * 4.5);
        splashGroup.rotation.x +=
          (pyTarget - splashGroup.rotation.x) * Math.min(1, dt * 4.5);
      }

      if (showConnectionsRef.current) {
        for (const aObj of arcObjects) {
          const hot =
            aObj.fromHub === activeHubRef.current || aObj.toHub === activeHubRef.current;
          const baseArcOpacity = hot ? 0.68 : 0.2;
          aObj.mat.opacity = Math.min(
            0.92,
            baseArcOpacity + curPose.arcBoost * (hot ? 0.22 : 0.34)
          );
          aObj.mat.color.set(hot ? "#9E7C4B" : "#5B5750");
        }

        if (!reducedMotion && arcs.length > 0 && pulseData.count > 0) {
          const posArr = pulsePosAttr.array as Float32Array;
          for (let i = 0; i < pulseData.count; i += 1) {
            const arc = arcs[pulseData.arcIndices[i]];
            if (!arc) continue;
            const u = (pulseData.progress[i] + clockTime * pulseData.speeds[i]) % 1;
            arc.curve.getPoint(u, arcPtTmp);
            posArr[i * 3] = arcPtTmp.x;
            posArr[i * 3 + 1] = arcPtTmp.y;
            posArr[i * 3 + 2] = arcPtTmp.z;
          }
          pulsePosAttr.needsUpdate = true;
        }
      }

      const hSizes = hubSizeAttr.array as Float32Array;
      const hActives = hubActiveAttr.array as Float32Array;
      hubsRef.current.forEach((hub, idx) => {
        const isActive = hub.id === activeHubRef.current;
        hSizes[idx] = isActive ? 31.0 : 21.0;
        hActives[idx] = isActive ? 1.0 : 0.0;
      });
      hubSizeAttr.needsUpdate = true;
      hubActiveAttr.needsUpdate = true;

      glRenderer.render(scene, camera);
      if (!firstFrameFired) {
        firstFrameFired = true;
      }
      maybeRevealScene();

      if (nowMs - lastTelemetryReport > 120) {
        lastTelemetryReport = nowMs;
        const centerLat = rotRef.current.x / (Math.PI / 180);
        const rawLng = (-rotRef.current.y / (Math.PI / 180)) % 360;
        const centerLng =
          rawLng > 180 ? rawLng - 360 : rawLng < -180 ? rawLng + 360 : rawLng;
        onTelemetryRef.current?.(centerLat, centerLng, currentFps, glLabel);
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
        if (!sceneRevealed || facing < (isActive ? -0.05 : 0.16)) {
          pillEl.style.opacity = "0";
          pillEl.style.pointerEvents = "none";
          pillEl.tabIndex = -1;
          pillEl.setAttribute("aria-hidden", "true");
          pillEl.inert = true;
        } else {
          let fade = isActive ? 1 : Math.min(1, Math.max(0.78, facing * 2.1));
          const pillW = Math.max(128, pillEl.offsetWidth || 154);
          const firstFoldCorridor = !basePose.isMobile && curPose.offsetX < 0.35;
          const rightEdgeLimit = firstFoldCorridor
            ? viewWidth - Math.min(332, Math.round(viewWidth * 0.235))
            : viewWidth - (curPose.pillsAlpha < 0.96 ? 64 : 20);
          const placeLeftOfDot =
            hub.id === "shanghai" || sx + 14 + pillW > rightEdgeLimit;
          const rawPx = placeLeftOfDot ? sx - pillW - 12 : sx + 14;
          const px = Math.max(14, Math.min(viewWidth - pillW - 14, rawPx));
          const minSafeY = basePose.isMobile ? 20 : 74;
          const maxSafeY = Math.max(minSafeY + 40, viewHeight - (basePose.isMobile ? 56 : 76));
          const py = Math.max(minSafeY, Math.min(maxSafeY, sy - 16));

          if (firstFoldCorridor) {
            const leftCardEdge = Math.min(332, Math.round(viewWidth * 0.235));
            if (px < leftCardEdge) {
              fade *= Math.max(0, Math.min(1, (px - (leftCardEdge - 56)) / 56));
            }
            const rightCardLeft = viewWidth - Math.min(324, Math.round(viewWidth * 0.228));
            const inRightCardY = py > viewHeight * 0.36 && py < viewHeight * 0.74;
            if (inRightCardY && px + pillW > rightCardLeft) {
              fade *= Math.max(0, Math.min(1, (rightCardLeft + 48 - (px + pillW)) / 48));
            }
          }
          activePills.push({ id: hub.id, x: px, y: py, fade });
          hubScreenList.push({ hub, x: sx, y: sy, visible: true });
        }
      }

      activePills.sort((a, b) => a.y - b.y);
      for (let i = 1; i < activePills.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          const dx = Math.abs(activePills[i].x - activePills[j].x);
          const dy = activePills[i].y - activePills[j].y;
          if (dx < 146 && dy < 44) {
            activePills[i].y = Math.min(viewHeight - 54, activePills[j].y + 44);
          }
        }
      }
      for (const p of activePills) {
        const el = pillRefs.current[p.id];
        if (!el) continue;
        const effectiveFade = Math.max(0, Math.min(1, p.fade * curPose.pillsAlpha));
        const interactivePill = effectiveFade > 0.18;
        el.style.opacity = String(effectiveFade.toFixed(2));
        el.style.pointerEvents = interactivePill ? "auto" : "none";
        el.tabIndex = interactivePill ? 0 : -1;
        if (interactivePill) {
          el.removeAttribute("aria-hidden");
        } else {
          el.setAttribute("aria-hidden", "true");
        }
        el.inert = !interactivePill;
        el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
      }

      if (onTetherProjectRef.current) {
        const tCoords = tetherTargetRef.current;
        if (!tCoords || !sceneRevealed) {
          onTetherProjectRef.current({ x: 0, y: 0, facing: -1, visible: false });
        } else {
          const tVec = latLngToVector3(tCoords.lat, tCoords.lng, globeRadius * 1.058);
          normTmp.copy(tVec).normalize().applyEuler(globeGroup.rotation);
          const tFacing = normTmp.z;
          projTmp.copy(tVec).applyMatrix4(globeGroup.matrixWorld).project(camera);
          const tx = ((projTmp.x + 1) * 0.5) * viewWidth;
          const ty = ((-projTmp.y + 1) * 0.5) * viewHeight;
          onTetherProjectRef.current({
            x: tx,
            y: ty,
            facing: tFacing,
            visible: tFacing > 0.05 && tx > 0 && tx < viewWidth && ty > 0 && ty < viewHeight,
          });
        }
      }

      const poseSettling =
        Math.abs(targetPose.offsetX - curPose.offsetX) > 0.0015 ||
        Math.abs(targetPose.offsetY - curPose.offsetY) > 0.0015 ||
        Math.abs(targetPose.scaleMultiplier - curPose.scaleMultiplier) > 0.0015 ||
        Math.abs(targetPose.pillsAlpha - curPose.pillsAlpha) > 0.004;

      if (
        !reducedMotion ||
        poseSettling ||
        hasActiveClickWave ||
        cursorStrengthRef.current > 0.005 ||
        targetRotRef.current ||
        pulseBoostRef.current > 0.01 ||
        (watercolorLoaded && watercolorReady < 1.0) ||
        (sceneRevealed && mistRevealLinear < 1.0)
      ) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startRaf = () => {
      if (rafId || !inView || !docVisible) return;
      prevMs = null;
      rafId = requestAnimationFrame(renderFrame);
    };
    wakeLoopRef.current = startRaf;
    const onWindowScroll = () => startRaf();
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    startRaf();

    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastMs = 0;
    let totalMove = 0;

    const raycastGlobeLocal = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
      const rayOrigin = camera.position;
      const rayDir = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(rayOrigin).normalize();
      const sphereCenter = globeGroup.position;
      const worldR = globeRadius * globeGroup.scale.x;
      const ocX = rayOrigin.x - sphereCenter.x;
      const ocY = rayOrigin.y - sphereCenter.y;
      const ocZ = rayOrigin.z - sphereCenter.z;
      const bHalf = ocX * rayDir.x + ocY * rayDir.y + ocZ * rayDir.z;
      const cTerm = ocX * ocX + ocY * ocY + ocZ * ocZ - worldR * worldR;
      const disc = bHalf * bHalf - cTerm;
      if (disc < 0) return null;
      const tHit = -bHalf - Math.sqrt(disc);
      if (tHit <= 0) return null;
      const worldHit = new THREE.Vector3(
        rayOrigin.x + rayDir.x * tHit,
        rayOrigin.y + rayDir.y * tHit,
        rayOrigin.z + rayDir.z * tHit
      );
      globeGroup.updateMatrixWorld();
      return globeGroup.worldToLocal(worldHit).normalize();
    };

    const hitTestHub = (clientX: number, clientY: number): RegionHub | null => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let best: RegionHub | null = null;
      let bestD = 28;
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
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        // Synthetic or untrusted pointer events may not have an active hardware pointerId
      }
      canvas.style.cursor = "grabbing";
      startRaf();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        cursorParallaxRef.current = { x: ndcX, y: -ndcY };

        if (!reducedMotion) {
          const localHit = raycastGlobeLocal(e.clientX, e.clientY);
          if (localHit) {
            const wasInactive = cursorStrengthRef.current < 0.02;
            const moveDelta = localHit.clone().sub(cursorLocalRef.current);
            if (!wasInactive && moveDelta.lengthSq() < 0.35) {
              cursorVelLocalRef.current.lerp(moveDelta.multiplyScalar(7.5), 0.48);
            }
            cursorLocalRef.current.copy(localHit);
            if (wasInactive) {
              sharedUniforms.uCursorLocal.value.copy(localHit);
              sharedUniforms.uTrailP0.value.copy(localHit);
              sharedUniforms.uTrailP1.value.copy(localHit);
              sharedUniforms.uTrailP2.value.copy(localHit);
              sharedUniforms.uTrailP3.value.copy(localHit);
            }
            cursorStrengthTargetRef.current = Math.min(
              1.0,
              0.56 + cursorVelLocalRef.current.length() * 0.90
            );
            startRaf();
          }
        }
      }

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
      rotRef.current.x = Math.max(-1.22, Math.min(1.22, rotRef.current.x + dy * speed));
      velRef.current.y = (dx * speed) / dt;
      velRef.current.x = (dy * speed) / dt;
      dragEnergyRef.current = Math.min(
        1.0,
        dragEnergyRef.current + Math.min(0.32, Math.hypot(dx, dy) * 0.015)
      );
      startRaf();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      draggingRef.current = false;
      canvas.style.cursor = "grab";
      try {
        if (canvas.hasPointerCapture?.(e.pointerId)) {
          canvas.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore synthetic pointer release errors
      }

      const moved = Math.max(totalMove, Math.hypot(e.clientX - startX, e.clientY - startY));
      if (moved < 7) {
        // Trigger 3D Surface Shockwave + Fountain Splash Particle Burst anywhere on the Earth!
        if (!reducedMotion) {
          const clickHit = raycastGlobeLocal(e.clientX, e.clientY);
          if (clickHit) {
            spawnClickEffect(clickHit);
            pulseBoostRef.current = Math.max(pulseBoostRef.current, 0.85);
          }
        }
        const hit = hitTestHub(e.clientX, e.clientY);
        if (hit) {
          onSelectHubRef.current(hit);
        }
      } else if (moved > 18) {
        pulseBoostRef.current = 0.9;
        dragEnergyRef.current = Math.min(1.0, Math.max(dragEnergyRef.current, 0.72));
      }
      startRaf();
    };

    const onPointerLeave = () => {
      hoverPauseRef.current = false;
      cursorParallaxRef.current = { x: 0, y: 0 };
      cursorStrengthTargetRef.current = 0;
      if (!pointerDown) onHoverHubRef.current(null);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    return () => {
      disposed = true;
      window.clearTimeout(coreSafetyTimer);
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("scroll", onWindowScroll);
      document.removeEventListener("visibilitychange", onVisChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);

      baseLandTex.dispose();
      placeholderWatercolor.dispose();
      placeholderNight.dispose();
      placeholderCloud.dispose();
      for (const tex of loadedTextures) {
        tex.dispose();
      }

      earthGeo.dispose();
      earthMat.dispose();
      zangLuMistGeo.dispose();
      zangLuMistMat.dispose();
      ridgeBrushGeo.dispose();
      ridgeBrushMat.dispose();
      oceanRibbonGeo.dispose();
      oceanRibbonMat.dispose();
      oceanCurrentGeo.dispose();
      oceanCurrentMat.dispose();
      sumiParticleGeo.dispose();
      sumiParticleMat.dispose();
      clickBurstGeo.dispose();
      clickBurstMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      auraGeo.dispose();
      auraMat.dispose();
      landGeo.dispose();
      landMat.dispose();
      mistGeo.dispose();
      mistMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      for (const g of orbitLineGeos) g.dispose();
      for (const m of orbitLineMats) m.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      for (const obj of arcObjects) {
        obj.mat.dispose();
      }
      arcGroup.children.forEach((child) => {
        if ((child as THREE.Line).geometry) (child as THREE.Line).geometry.dispose();
      });
      hubGeo.dispose();
      hubMat.dispose();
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
          aria-label="水墨粒子地球与流墨轨道"
          className={`block h-full w-full touch-none transition-opacity duration-700 ${
            webglReady ? "opacity-100" : "opacity-0"
          }`}
        />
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
              tabIndex={-1}
              aria-hidden="true"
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
              style={{
                opacity: 0,
                left: 0,
                top: 0,
                transform: "translate3d(-9999px, -9999px, 0)",
                transitionProperty: "border-color, background-color, box-shadow",
              }}
              className={`atlas-card absolute z-20 flex items-center gap-2 rounded-xl px-3 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--atlas-gold)] ${
                isActive ? "border-[var(--atlas-line-strong)] bg-[var(--atlas-surface-solid)]" : ""
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/80"
                style={{
                  backgroundColor: getPinCssVar(hub.pinColor, hub.health),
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
