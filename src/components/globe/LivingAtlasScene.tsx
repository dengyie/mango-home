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

  float xuanScreenFiber(vec2 scrPx) {
    float ang = fbm2(scrPx * 0.008) * 6.2831853;
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 q = vec2(scrPx.x * ca + scrPx.y * sa, -scrPx.x * sa + scrPx.y * ca);
    float longMulberry = noise2(vec2(q.x * 0.024, q.y * 0.13));
    float softCloud = fbm2(scrPx * 0.036);
    return longMulberry * 0.58 + softCloud * 0.42;
  }
`;

// Shared 3D Click Shockwave & Cursor Wake Helper for Particle Shaders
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
        float waveR = 0.018 + 0.52 * (1.0 - exp(-age * 2.25));
        float life = pow(max(0.0, 1.0 - age / 1.95), 1.30);
        float band = exp(-pow((dist - waveR) / 0.068, 2.0)) * life;
        if (band > 0.005 && dist > 0.0001) {
          vec3 tangPush = normalize(diff - unitDir * dot(diff, unitDir));
          outPush += (unitDir * 0.056 + tangPush * 0.042) * band;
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
    float dv = 0.0044;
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
    vec4 fAvg = fc * 0.28 + (fe + fw + fn + fs) * 0.11 + (fne + fnw + fse + fsw) * 0.07;

    float sdfAvg = fAvg.r - (128.0 / 255.0);
    float ridgeAvg = fAvg.g;
    float shelf = smoothstep(0.0, 0.036, sdfAvg);
    float limbSmooth = 0.74 + 0.26 * smoothstep(0.02, 0.26, ndv);

    float disp = (shelf * 0.015 + pow(max(0.0, ridgeAvg), 1.02) * 0.088) * limbSmooth * uWatercolorReady;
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

  vec2 wrapEquirect(vec2 uv) {
    return vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999));
  }

  void main() {
    vec3 smoothN = normalize(vViewNormal);
    vec3 keyLight = normalize(vec3(-0.60, 0.50, 0.62));
    float ndotv = clamp(smoothN.z, 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.1);

    vec2 scrPx = gl_FragCoord.xy / max(1.0, uPixelRatio);
    float scrFiber = xuanScreenFiber(scrPx);

    float drift = uMotion > 0.5 ? sin(uTime * 0.14) * 0.035 : 0.0;
    float washFbm = fbm3(vLocalPos * 4.8 + vec3(drift));
    float dryBrushFbm = fbm3(vLocalPos * 18.0 * vec3(1.36, 0.86, 1.22) + vec3(-0.7, 1.3, 0.4));

    vec2 wob = vec2(
      fbm2(scrPx * 0.018) - 0.5,
      fbm2(scrPx * 0.018 + vec2(5.1, -3.7)) - 0.5
    ) * vec2(0.0012, 0.0009);

    vec3 globePos = normalize(vec3(-vLocalPos.z, vLocalPos.y, vLocalPos.x));

    // ── LIVE 4-NODE CURSOR TRAIL & 3-SLOT CLICK SHOCKWAVE FIELD ──
    float dCur0 = distance(globePos, uCursorLocal);
    float dTr0 = distance(globePos, uTrailP0);
    float dTr1 = distance(globePos, uTrailP1);
    float dTr2 = distance(globePos, uTrailP2);
    float dTr3 = distance(globePos, uTrailP3);

    float cursorHead = uCursorStrength * exp(-dCur0 * 8.5);
    float cursorTrail = uCursorStrength * (
      exp(-dTr0 * 9.0) * 0.85 +
      exp(-dTr1 * 10.0) * 0.64 +
      exp(-dTr2 * 11.0) * 0.44 +
      exp(-dTr3 * 12.0) * 0.26
    );
    float pondOsc = 0.0;
    if (cursorHead + cursorTrail > 0.005) {
      pondOsc = (
        sin(dCur0 * 64.0 - uTime * 7.8) * cursorHead +
        sin(min(min(dTr0, dTr1), min(dTr2, dTr3)) * 82.0 - uTime * 9.2) * cursorTrail * 0.65
      );
      wob += vec2(pondOsc, -pondOsc) * 0.0015;
    }

    // Evaluate up to 3 concurrent expanding 3D click shockwaves!
    float clickWaveHeight = 0.0;
    float clickFoamRing = 0.0;
    float clickTroughRing = 0.0;
    float clickGoldPulse = 0.0;
    float clickSealCore = 0.0;
    for (int k = 0; k < 3; k++) {
      float age = k == 0 ? uClickAges.x : (k == 1 ? uClickAges.y : uClickAges.z);
      if (age >= 0.0 && age < 1.95) {
        vec3 cPos = k == 0 ? uClickC0 : (k == 1 ? uClickC1 : uClickC2);
        float dClick = distance(globePos, cPos);
        float waveR = 0.018 + 0.52 * (1.0 - exp(-age * 2.25));
        float life = pow(max(0.0, 1.0 - age / 1.95), 1.30);

        // Leading 3D shockwave ring + 2 harmonic trailing ripples!
        float deltaR = dClick - waveR;
        float envBand = exp(-pow(deltaR / 0.040, 2.0)) * life;
        float trailEnv = exp(-pow((deltaR + 0.055) / 0.068, 2.0)) * step(deltaR, 0.025) * life * 0.68;
        float osc = cos(deltaR * 96.0);

        clickWaveHeight += (osc * envBand + cos(deltaR * 124.0) * trailEnv) * 0.16;
        clickFoamRing += pow(max(0.0, osc), 6.0) * (envBand + trailEnv * 0.85);
        clickTroughRing += pow(max(0.0, -osc), 5.0) * (envBand + trailEnv * 0.75);
        clickGoldPulse += envBand * (0.65 + 0.35 * max(0.0, osc));
        clickSealCore += exp(-pow(dClick / 0.034, 2.0)) * pow(max(0.0, 1.0 - age / 1.15), 1.6);
      }
    }

    vec2 suv = wrapEquirect(vUv + wob);
    vec4 f0 = texture2D(uWatercolorTex, suv);
    vec4 fE = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0018, 0.0)));
    vec4 fW = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0018, 0.0)));
    vec4 fN = texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0, 0.0018)));
    vec4 fS = texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0, 0.0018)));
    vec4 fFar = (fE + fW + fN + fS) * 0.25;

    float sdf = f0.r - (128.0 / 255.0);
    float ridge = f0.g;
    float dualB = f0.b;
    float dualBFar = fFar.b;
    float sdfFar = fFar.r - (128.0 / 255.0);
    // Decode lossless Channel A global biome moisture field [0..1] (0 = desert ash-grey, 1 = lush grassland green)!
    float biome = mix(0.46, clamp((f0.a - (128.0 / 255.0)) / (127.0 / 255.0), 0.0, 1.0), uWatercolorReady);

    float fw = clamp(fwidth(sdf), 0.0020, 0.022);
    float organicEdge = (washFbm - 0.5) * 0.013 + (scrFiber - 0.5) * 0.004;
    float hiLandMask = smoothstep(-fw * 1.25, fw * 1.35, sdf + organicEdge);

    float baseLand = texture2D(uBaseLandTex, wrapEquirect(vUv)).r;
    float fbLandMask = smoothstep(0.26, 0.66, baseLand + (washFbm - 0.5) * 0.20 + (dryBrushFbm - 0.5) * 0.08);
    float landMask = mix(fbLandMask, hiLandMask, uWatercolorReady);

    float fbRidge = clamp(ridged4(vLocalPos * 5.0 + vec3(0.4, -0.3, 0.7)) * 0.75, 0.0, 0.95);
    float effRidge = mix(fbRidge, ridge, uWatercolorReady);
    float effWet = mix(washFbm, dualB, uWatercolorReady);
    float offDist = max(0.0, -sdf);

    // ── 1. ANISOTROPIC WIND-SWELL LIQUID WATER WAVES, SAND DUNES & 3D MOUNTAIN NORMALS ──
    float waveT = uMotion > 0.5 ? uTime * 0.14 : 0.42;
    vec3 swellCoordA = vec3(vLocalPos.x * 10.5 + vLocalPos.z * 3.5, vLocalPos.y * 26.0, vLocalPos.z * 10.5 - vLocalPos.x * 3.5);
    vec3 swellCoordB = vec3(vLocalPos.x * 16.0 - vLocalPos.z * 5.0, vLocalPos.y * 38.0, vLocalPos.z * 16.0 + vLocalPos.x * 5.0);
    float seaSwell = fbm3(vLocalPos * 7.2 + vec3(waveT * 0.45, -waveT * 0.28, waveT * 0.35));
    float capA = fbm3(swellCoordA + vec3(waveT * 1.10, -waveT * 0.70, waveT * 0.85));
    float capB = fbm3(swellCoordB + vec3(-waveT * 1.35, waveT * 0.95, -waveT * 0.80));
    float facetWave = 1.0 - abs((capA + capB - 1.0) * 1.95);

    float shoalPhase = offDist * 144.0 + (uMotion > 0.5 ? uTime * 1.45 : 0.0) + (seaSwell - 0.5) * 3.0;
    float shoalCrest = pow(max(0.0, 1.0 - abs(sin(shoalPhase))), 2.4) * exp(-offDist * 8.2);

    // Subtle wind-carved 3D sand-dune ripples inside arid deserts!
    float desertMask = smoothstep(0.42, 0.13, biome);
    float duneField = sin(vLocalPos.y * 145.0 + washFbm * 8.5 + vLocalPos.x * 32.0) * 0.024 * desertMask;

    float waterWaveH =
      dualB * 0.12 +
      seaSwell * 0.07 +
      facetWave * 0.048 +
      shoalCrest * 0.095 +
      pondOsc * 0.11 +
      clickWaveHeight;

    float landHeightH = 0.20 + effRidge * 0.98 + duneField + clickWaveHeight * 0.35;
    float heightField = mix(waterWaveH, landHeightH, landMask);

    vec3 dpdx = dFdx(vViewPos);
    vec3 dpdy = dFdy(vViewPos);
    float dhdx = dFdx(heightField);
    float dhdy = dFdy(heightField);
    vec3 r1 = cross(dpdy, smoothN);
    vec3 r2 = cross(smoothN, dpdx);
    float det = dot(dpdx, r1);
    float bumpAmp = mix(0.032, 0.144, landMask);
    vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
    vec3 terrainN = normalize(abs(det) * smoothN - bumpAmp * surfGrad);

    float ndotlSmooth = clamp(dot(smoothN, keyLight) * 0.5 + 0.5, 0.0, 1.0);
    float ndotlTerrain = clamp(dot(terrainN, keyLight) * 0.5 + 0.5, 0.0, 1.0);
    float reliefShade = clamp(dot(terrainN, keyLight) - dot(smoothN, keyLight), -0.75, 0.75);

    // ── 2. LIQUID TRANSLUCENT SONG-HUAQING & CELADON OCEAN + CURSOR/CLICK WATER WAKES ──
    float shelfHalo = exp(-offDist * 8.2) * uWatercolorReady;
    float midSea = exp(-offDist * 2.6) * uWatercolorReady;
    float shoalSand = exp(-offDist * 26.0) * uWatercolorReady;

    vec3 shoalReefCol = vec3(0.812, 0.852, 0.832);
    vec3 shelfJadeCol = vec3(0.736, 0.810, 0.808);
    vec3 sunlitSeaCol = vec3(0.836, 0.874, 0.880);
    vec3 deepSeaCol   = vec3(0.742, 0.796, 0.818);
    vec3 abyssCol     = vec3(0.674, 0.744, 0.778);

    vec3 oceanCol = mix(deepSeaCol, sunlitSeaCol, smoothstep(0.08, 0.86, ndotlSmooth));
    float abyssMask = clamp((0.56 - dualB) * 1.25, 0.0, 0.68) * uWatercolorReady;
    oceanCol = mix(oceanCol, abyssCol, abyssMask);
    oceanCol = mix(oceanCol, shelfJadeCol, shelfHalo * 0.78 + midSea * 0.24);
    oceanCol = mix(oceanCol, shoalReefCol, shoalSand * 0.48);

    float waveRelief = clamp(dot(terrainN, keyLight) - dot(smoothN, keyLight), -0.35, 0.35);
    oceanCol += vec3(0.11, 0.12, 0.11) * max(0.0, waveRelief) - vec3(0.09, 0.08, 0.06) * max(0.0, -waveRelief);
    float waterFresnel = pow(1.0 - clamp(terrainN.z, 0.0, 1.0), 3.0);
    oceanCol = mix(oceanCol, vec3(0.935, 0.946, 0.944), waterFresnel * 0.36);

    float surfGate = smoothstep(0.28, 0.68, fbm3(vLocalPos * 15.0 + vec3(0.0, waveT * 0.25, 0.0)));
    float surfEnvelope = exp(-offDist * 12.5) * smoothstep(0.0015, 0.010, offDist) * surfGate * uWatercolorReady;
    float crestFoam = pow(max(0.0, cos(shoalPhase * 2.0)), 12.0) * surfEnvelope;
    float troughInk = pow(max(0.0, cos(shoalPhase * 2.0 + 1.35)), 8.0) * surfEnvelope;
    oceanCol = mix(oceanCol, vec3(0.28, 0.42, 0.48), troughInk * 0.56);
    oceanCol = mix(oceanCol, vec3(0.976, 0.980, 0.972), crestFoam * 0.78);

    float openWaveMask = smoothstep(0.56, 0.86, facetWave) * smoothstep(0.02, 0.10, offDist) * (0.4 + 0.6 * ndotlSmooth) * uWatercolorReady;
    oceanCol = mix(oceanCol, vec3(0.945, 0.956, 0.950), openWaveMask * 0.28);

    // Upgraded Mouse Move Kelvin Water-Wake Trail (掠水成波 · 浮光尾迹)!
    if ((cursorHead + cursorTrail) > 0.006 && landMask < 0.5) {
      float pCrest = pow(max(0.0, cos(dCur0 * 64.0 - uTime * 7.8)), 8.0) * cursorHead;
      float pTrough = pow(max(0.0, -cos(dCur0 * 64.0 - uTime * 7.8)), 7.0) * cursorHead;
      float wakeSheen = clamp(cursorTrail * 0.52, 0.0, 0.68);
      oceanCol = mix(oceanCol, vec3(0.22, 0.41, 0.48), pTrough * 0.58);
      oceanCol = mix(oceanCol, vec3(0.96, 0.93, 0.80), wakeSheen * 0.46);
      oceanCol = mix(oceanCol, vec3(0.99, 0.995, 0.985), pCrest * 0.85);
    }

    // Upgraded Mouse Click 3D Ocean Shockwave (沧海击水 · 琼花激澜)!
    if ((clickFoamRing + clickTroughRing + clickSealCore) > 0.004 && landMask < 0.5) {
      oceanCol = mix(oceanCol, vec3(0.20, 0.38, 0.46), clamp(clickTroughRing * 0.68, 0.0, 0.78));
      oceanCol = mix(oceanCol, vec3(0.97, 0.86, 0.52), clamp(clickGoldPulse * 0.38, 0.0, 0.55));
      oceanCol = mix(oceanCol, vec3(0.992, 0.996, 0.992), clamp(clickFoamRing * 0.92 + clickSealCore * 0.65, 0.0, 0.96));
    }

    vec3 halfVec = normalize(keyLight + vec3(0.0, 0.0, 1.0));
    float ndothWater = max(0.0, dot(terrainN, halfVec));
    float broadSheen = pow(ndothWater, 18.0) * 0.11;
    float sparkleGlint = pow(ndothWater, 76.0) * 0.44;
    oceanCol += vec3(0.96, 0.95, 0.90) * broadSheen + vec3(1.0, 0.97, 0.86) * sparkleGlint;
    oceanCol += (scrFiber - 0.5) * 0.015;

    // ── 3. QIANLI-JIANGSHAN (《千里江山》随类赋彩) 3D CONTINENTS: SUMI INK + GRASSLAND GREEN + DESERT ASH-GREY + SNOWFIELD WHITE ──
    float hiCoastRim = exp(-abs(sdf) / max(0.016, fw * 2.6)) * hiLandMask;
    float fbCoastRim = smoothstep(0.16, 0.46, baseLand) * (1.0 - smoothstep(0.56, 0.88, baseLand));
    float coastRim = mix(fbCoastRim, hiCoastRim, uWatercolorReady);

    float cliffShadow = exp(-offDist * 32.0) * clamp(-dot(smoothN.xy, vec2(-0.6, 0.6)), 0.0, 1.0) * uWatercolorReady;
    oceanCol = mix(oceanCol, vec3(0.32, 0.44, 0.48), cliffShadow * 0.46);

    float puddleRim = max(0.0, dualB - dualBFar) * 3.4 + max(0.0, sdfFar - sdf) * 1.6 * hiLandMask;

    // Base Five-Tone Sumi Inkstone Skeleton (墨骨为魂)
    vec3 charredInk  = vec3(0.032, 0.035, 0.041); // 焦墨 (#08090A)
    vec3 richSumi    = vec3(0.100, 0.106, 0.118); // 浓墨 (#191B1E)
    vec3 midWash     = vec3(0.248, 0.256, 0.274); // 重墨 (#3F4146)
    vec3 diluteAsh   = vec3(0.540, 0.550, 0.566); // 淡墨 (#8A8C90)
    vec3 ridgeCrest  = vec3(0.835, 0.820, 0.788);
    vec3 paperTooth  = vec3(0.842, 0.828, 0.802);

    vec3 landCol = mix(diluteAsh, midWash, smoothstep(0.16, 0.66, effWet * 0.58 + effRidge * 0.48));
    landCol = mix(landCol, richSumi, clamp(effRidge * 0.58 + effWet * 0.26 + puddleRim * 0.46, 0.0, 0.88));
    float canyonShadow = max(0.0, -reliefShade) * 0.96;
    landCol = mix(
      landCol,
      charredInk,
      clamp(coastRim * 0.82 + pow(effRidge, 1.36) * 0.60 + canyonShadow + puddleRim * 0.38 + (1.0 - ndotlTerrain) * 0.18, 0.0, 0.96)
    );

    float sunlitRidge = max(0.0, reliefShade) * smoothstep(0.14, 0.68, effRidge);
    landCol = mix(landCol, ridgeCrest, clamp(sunlitRidge * 1.38, 0.0, 0.68));

    float flyWhiteMask =
      (1.0 - smoothstep(0.16, 0.48, effRidge)) *
      smoothstep(0.56, 0.86, dryBrushFbm * 0.58 + scrFiber * 0.42);
    landCol = mix(landCol, paperTooth, flyWhiteMask * 0.28);

    // (A) GRASSLAND & FOREST SONG MINERAL GREEN (草原绿色元素 · 汁绿与千里江山石绿点染)
    float greenMask = smoothstep(0.53, 0.82, biome);
    if (greenMask > 0.005) {
      vec3 deepMalachite = vec3(0.11, 0.24, 0.17); // 苍翠深林墨绿
      vec3 meadowGreen   = vec3(0.28, 0.48, 0.28); // 草原艾草汁绿
      vec3 sunlitSteppe  = vec3(0.46, 0.63, 0.38); // 晴原春草石绿
      vec3 grassTint = mix(deepMalachite, meadowGreen, smoothstep(0.20, 0.72, ndotlTerrain * 0.68 + washFbm * 0.32));
      grassTint = mix(grassTint, sunlitSteppe, clamp(max(0.0, reliefShade) * 1.25 + smoothstep(0.62, 0.92, ndotlTerrain) * 0.45, 0.0, 0.82));
      // Preserve dark Sumi ink coastal edges & deep canyon shadows while glazing plains & slopes in living mineral green!
      float inkPreserve = clamp(coastRim * 0.72 + canyonShadow * 0.76, 0.0, 0.86);
      landCol = mix(landCol, grassTint, greenMask * (1.0 - inkPreserve) * 0.78);
    }

    // (B) DESERT ASH-GREY & WEATHERED GOBI SANDSTONE (沙漠灰色元素 · 大漠苍灰砾砂)
    if (desertMask > 0.005) {
      float duneWave = sin(vLocalPos.y * 145.0 + washFbm * 8.5 + vLocalPos.x * 32.0) * 0.5 + 0.5;
      vec3 basaltAsh   = vec3(0.39, 0.385, 0.375); // 砾漠暗苍灰
      vec3 gobiSlate   = vec3(0.585, 0.570, 0.542); // 戈壁银灰砂
      vec3 sunlitDune  = vec3(0.748, 0.725, 0.680); // 受光风蚀浅灰砂
      vec3 desertCol = mix(basaltAsh, gobiSlate, smoothstep(0.18, 0.70, ndotlTerrain * 0.72 + duneWave * 0.28));
      desertCol = mix(desertCol, sunlitDune, clamp(max(0.0, reliefShade) * 1.15 + smoothstep(0.56, 0.90, ndotlTerrain) * 0.52, 0.0, 0.86));
      float highRockKeep = smoothstep(0.52, 0.82, effRidge) * 0.68;
      float desertInkKeep = clamp(coastRim * 0.68 + canyonShadow * 0.66 + highRockKeep, 0.0, 0.86);
      landCol = mix(landCol, desertCol, desertMask * (1.0 - desertInkKeep) * 0.86);
    }

    // (C) SNOWFIELDS & HIGH-ALTITUDE ALPINE SNOWCAPS (雪原白色元素 · 北国雪原、格陵兰、南极与高山终年积雪)
    float latSin = clamp(vLocalPos.y, -1.0, 1.0);
    float antSnow = smoothstep(-0.845, -0.945, latSin);
    // Greenland 3D geographic mask (~72N, -40W -> globePos around (-0.20, 0.95, 0.24))
    float greenlandDot = dot(globePos, normalize(vec3(-0.20, 0.95, 0.24)));
    float greenlandSnow = smoothstep(0.952, 0.978, greenlandDot + (washFbm - 0.5) * 0.015);
    // Sweeping Northern Siberia, Alaska & Canadian Arctic Snow-Plains (> 64N with organic FBM snowdrift border)
    float northernSnowPlains = smoothstep(0.896, 0.958, latSin + (washFbm - 0.5) * 0.062);
    // Crisp High-Altitude 3D Mountain Crest Snowcaps (crowns sharp peaks of Himalayas, Kunlun, Tian Shan, Alps, Rockies, Andes — never a flat white plateau blob!)
    float ridgeProminence = clamp((effRidge - fFar.g * 0.90) * 6.5, 0.0, 1.0);
    float snowLine = mix(0.80, 0.54, smoothstep(0.46, 0.88, abs(latSin)));
    float alpineSnow =
      smoothstep(snowLine - 0.05, snowLine + 0.12, effRidge + ridgeProminence * 0.09 + (dryBrushFbm - 0.5) * 0.05) *
      (0.35 + 0.65 * ridgeProminence) *
      (1.0 - clamp(canyonShadow * 1.05, 0.0, 0.82)) *
      uWatercolorReady;

    float totalSnow = clamp(
      max(max(antSnow, greenlandSnow * 0.96), max(northernSnowPlains * 0.88, alpineSnow * 0.90)),
      0.0,
      1.0
    );
    if (totalSnow > 0.005) {
      vec3 snowShadow = vec3(0.75, 0.80, 0.835);   // 雪谷冷青影
      vec3 snowField  = vec3(0.948, 0.958, 0.960); // 蛤粉雪原白
      vec3 snowCrest  = vec3(0.992, 0.995, 0.994); // 晴雪耀白高光
      vec3 glacierCol = mix(snowShadow, snowField, smoothstep(0.14, 0.80, ndotlTerrain));
      glacierCol = mix(glacierCol, snowCrest, clamp(max(0.0, reliefShade) * 1.35 + smoothstep(0.72, 0.96, ndotlTerrain) * 0.45, 0.0, 0.88));
      vec3 iceCliffInk = vec3(0.16, 0.21, 0.24);
      float rockRibs = clamp(coastRim * 0.84 + canyonShadow * 0.78, 0.0, 0.86);
      vec3 snowLandCol = mix(glacierCol, iceCliffInk, rockRibs * (0.45 + 0.55 * antSnow));
      landCol = mix(landCol, snowLandCol, totalSnow * 0.92);
    }

    // Upgraded Mouse Move Land Brush-Aura & Topographic Spotlight (拂山生岚 · 灵气微光)!
    if ((cursorHead + cursorTrail) > 0.006 && landMask >= 0.5) {
      float landAura = clamp(cursorHead * 0.75 + cursorTrail * 0.42, 0.0, 0.85);
      vec3 auraTint = mix(vec3(0.96, 0.84, 0.50), vec3(0.58, 0.82, 0.54), greenMask * 0.65);
      landCol = mix(landCol, auraTint, landAura * (0.16 + 0.34 * smoothstep(0.2, 0.8, effRidge)));
    }

    // Upgraded Mouse Click Land Topographic Gold-Vermilion Shockwave & Seal Mark (点山振岳 · 朱砂金印脉动)!
    if ((clickGoldPulse + clickSealCore) > 0.004 && landMask >= 0.5) {
      vec3 pulseGold = vec3(0.98, 0.82, 0.42);
      vec3 sealVermilion = vec3(0.84, 0.26, 0.19); // #D64230 Cinnabar seal touch!
      float ridgeCatch = 0.45 + 0.55 * smoothstep(0.15, 0.75, effRidge);
      landCol = mix(landCol, pulseGold, clamp(clickGoldPulse * 0.68 * ridgeCatch, 0.0, 0.82));
      landCol = mix(landCol, sealVermilion, clamp(clickSealCore * 0.72, 0.0, 0.78));
    }

    vec3 surfaceCol = mix(oceanCol, landCol, landMask);

    vec3 xuanPaperBg = vec3(0.961, 0.953, 0.937);
    vec3 rimCol = mix(xuanPaperBg, vec3(0.76, 0.745, 0.72), landMask * 0.22);
    surfaceCol = mix(surfaceCol, rimCol, mix(smoothstep(0.46, 0.08, ndotv), fresnel * 0.26, landMask));

    // Shimmering Golden-Ivory Metropolitan Constellations nestled in valleys & coasts
    vec3 nightSample = texture2D(uNightTex, wrapEquirect(vUv)).rgb;
    float cityRaw = nightSample.r * 0.74 + nightSample.g * 0.26;
    float liveCity = smoothstep(0.068, 0.24, cityRaw) * uNightReady * (1.0 - antSnow) * (1.0 - greenlandSnow);
    float city = liveCity * (0.26 + 0.74 * landMask) * (1.0 - fresnel * 0.28);
    float twinkle = uMotion > 0.5 ? (0.88 + 0.12 * sin(uTime * 1.7 + vUv.x * 98.0 + vUv.y * 52.0)) : 1.0;
    vec3 cityGold = mix(vec3(0.96, 0.79, 0.42), vec3(1.0, 0.985, 0.92), pow(max(0.0, city), 0.68));
    surfaceCol = mix(surfaceCol, cityGold, clamp(city * 0.96 * twinkle, 0.0, 0.97));
    surfaceCol += cityGold * pow(max(0.0, city), 1.05) * 0.84 * twinkle;

    float oceanRimMelt = smoothstep(0.16, 0.54, ndotv + (washFbm - 0.5) * 0.28);
    float oceanAlpha = oceanRimMelt * (0.86 + 0.11 * shelfHalo + 0.03 * washFbm);
    float rimBreak = smoothstep(0.03, 0.26, ndotv + (dryBrushFbm - 0.5) * 0.22);
    float landAlpha = 0.98 * rimBreak;
    float finalAlpha = clamp(mix(oceanAlpha, landAlpha, landMask), 0.0, 0.98);
    gl_FragColor = vec4(surfaceCol, finalAlpha);
  }
`;

// Stratum 1: Coast-Hugging Bezier Ocean-Current Sea-Foam, Sun-Glint & Water-Eddy Comet Droplets!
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
    if (ndotv < 0.06) {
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
        pos += (swirl * 0.048 + uCursorVelLocal * 0.056 + unitN * 0.024) * falloff;
        curveVel += (swirl * 0.22 + uCursorVelLocal * 0.28) * falloff;
        wakeBoost = falloff;
      }
    }

    vec3 clickPush = vec3(0.0);
    float clickBoost = evalClickWaveOnParticle(unitN, clickPush);
    pos += clickPush;
    if (clickBoost > 0.01) {
      vColor = mix(vColor, vec3(0.99, 0.96, 0.84), clamp(clickBoost * 0.75, 0.0, 0.85));
    }

    vec3 mvVel = normalMatrix * curveVel;
    float vLen = length(mvVel.xy);
    vDir2D = vLen > 0.0001 ? normalize(vec2(mvVel.x, -mvVel.y)) : vec2(1.0, 0.0);

    float lifeFade = sin(tau * 3.14159265);
    float limbFade = smoothstep(0.10, 0.38, ndotv);
    vAlpha = (0.64 + 0.30 * wakeBoost + 0.32 * clickBoost + 0.14 * uDragEnergy) * pow(max(0.0, lifeFade), 0.60) * limbFade;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * 1.48 * uPixelRatio * uScalePx * (0.88 + 0.26 * lifeFade + 0.34 * wakeBoost + 0.42 * clickBoost);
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

    float rawAlong = dot(p, vDir2D);
    float rawAcross = dot(p, perp);
    float alongNorm = rawAlong > 0.0 ? (rawAlong / 0.22) : (rawAlong / 0.46);
    float tailPinch = rawAlong < 0.0 ? mix(1.0, 2.2, clamp(-rawAlong / 0.46, 0.0, 1.0)) : 1.0;
    float acrossNorm = (rawAcross * tailPinch) / 0.16;

    float d2 = alongNorm * alongNorm + acrossNorm * acrossNorm;
    if (d2 > 1.0) discard;
    float d = sqrt(d2);
    float headCore = rawAlong > -0.05 ? exp(-d * 2.0) : exp(-d * 2.7);
    float feather = (1.0 - d2) * headCore;
    float a = clamp(vAlpha * feather * 1.38, 0.0, 0.96);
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
    vLimb = smoothstep(0.14, 0.46, ndotv);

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

    float taper = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
    float halfWid = 0.0080 * wScale * (0.28 + 0.72 * taper);
    mvPos.xy += perp2D * ((uv.y > 0.5 ? 1.0 : -1.0) * halfWid);
    gl_Position = projectionMatrix * mvPos;
  }
`;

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

    float wakeWash = pow(sinV, 1.35);
    float crestThread = pow(sinV, 7.5);

    float flowWave = uMotion > 0.5 ? fract(t - uTime * vSpeed + vPhase) : fract(t + vPhase);
    float pulse = 0.36 + 0.64 * pow(sin(flowWave * 3.14159265), 1.9);

    vec3 huaqingWake = mix(vec3(0.30, 0.45, 0.51), vec3(0.76, 0.62, 0.32), vWarm * 0.65);
    vec3 foamCrest   = mix(vec3(0.96, 0.98, 0.97), vec3(0.98, 0.90, 0.66), vWarm * 0.80);

    vec3 col = mix(huaqingWake, foamCrest, clamp(crestThread * 0.82, 0.0, 0.88));
    float a = (wakeWash * 0.22 + crestThread * 0.34) * endFade * pulse * vLimb;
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
    float mistLimb = smoothstep(0.05, 0.30, ndotv);
    if (mistLimb < 0.005) discard;

    float windAngle = uMotion > 0.5 ? (-0.24 + uTime * 0.020) : -0.24;
    float cw = cos(windAngle);
    float sw = sin(windAngle);
    vec3 mp = vec3(vLocalPos.x * cw + vLocalPos.z * sw, vLocalPos.y, -vLocalPos.x * sw + vLocalPos.z * cw);

    float mFlow = fbm4(vec3(mp.x * 2.2, mp.y * 9.0, mp.z * 2.2));
    float mSoft = fbm3(vec3(mp.x * 4.6 + 1.9, mp.y * 14.0 - 1.1, mp.z * 4.6 + 0.6));
    float latGate = 1.0 - smoothstep(0.76, 0.94, abs(mp.y));

    float mistBand = smoothstep(0.62, 0.89, mFlow * 0.72 + mSoft * 0.28);
    float totA = clamp(mistBand * mistLimb * latGate * 0.14, 0.0, 0.14) * uShowInkMist;
    if (totA < 0.006) discard;

    vec3 paperMist = vec3(0.965, 0.957, 0.941);
    gl_FragColor = vec4(paperMist, totA);
  }
`;

const RIDGE_BRUSH_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aCurveDir;
  attribute vec4 aMeta;
  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vBrushUv = uv;
    vTone = aMeta.z;
    vSeed = aMeta.w;
    vAlpha = 0.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIDGE_BRUSH_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    discard;
  }
`;

// 4-Family 3D Particles: Coast (0), Mountain Dian-Tai & Mist (1), Golden Cities (2), Biome Snow/Grass/Sand (3)!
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
    vec3 displaced = aNormal * mix(baseR * 1.004, curR, uWatercolorReady);

    float windLift = 0.0;
    float emberLife = 1.0;

    if (uMotion > 0.5) {
      if (aKind > 2.5) {
        // Family 3: Biome Spirits (drifting snow crystals, grassland malachite moss, desert sand dust)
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

    // Upgraded 3D Cursor-Wind Vortex & Shimmer Lift!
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

    // Upgraded 3D Click Shockwave Particle Levitation!
    vec3 clickPush = vec3(0.0);
    float clickBoost = evalClickWaveOnParticle(aNormal, clickPush);
    displaced += clickPush;

    float frontFactor = smoothstep(-0.14, 0.36, ndotv);
    if (aKind > 2.5) {
      vColor = color;
      vDepthAlpha = mix(0.12, color.b > 0.85 ? 0.92 : 0.82, frontFactor);
    } else if (aKind > 1.5) {
      vColor = color;
      vDepthAlpha = (0.28 + 0.72 * pow(max(0.0, emberLife), 0.75)) * smoothstep(-0.02, 0.26, ndotv);
    } else if (aKind > 0.5 && aSize > 4.2) {
      vColor = color;
      vDepthAlpha = mix(0.04, 0.26, frontFactor);
    } else {
      vColor = clamp(color, vec3(0.032), vec3(0.28));
      vDepthAlpha = mix(0.06, aSize > 2.6 ? 0.88 : 0.78, frontFactor);
    }

    if (windLift + clickBoost > 0.02) {
      float glowMix = clamp(windLift * 0.48 + clickBoost * 0.78, 0.0, 0.88);
      vColor = mix(vColor, vec3(0.98, 0.84, 0.46), glowMix);
      vDepthAlpha = min(1.0, vDepthAlpha + glowMix * 0.25);
    }

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float kindScale = (aKind > 1.5 && aKind < 2.5) ? 1.82 : (aKind > 2.5 ? 1.24 : 1.0);
    gl_PointSize = aSize * kindScale * uPixelRatio * uScalePx * (mix(0.86, 1.14, clamp(ndotv * 0.5 + 0.5, 0.0, 1.0)) + 0.34 * windLift + 0.46 * clickBoost);
  }
`;

// Dedicated 3D Click Fountain Burst Particles (点墨激澜 · 破空飞沫流金喷泉!)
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
    // Ballistic 3D fountain arc above the clicked point with gentle spherical gravity pullback!
    vec3 upDir = normalize(aOrigin);
    vec3 pos = aOrigin + aVelocity * (age * (1.0 - 0.38 * tNorm)) - upDir * (0.14 * age * age);

    vec3 viewN = normalize(normalMatrix * upDir);
    float vis = smoothstep(-0.10, 0.22, viewN.z);
    vAlpha = pow(1.0 - tNorm, 1.35) * vis * 0.94;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (1.18 - 0.48 * tNorm);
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
    // Luminous core for golden/foam sparks, crisp organic droplet for ink splashes!
    float isBright = (vColor.r + vColor.g) > 1.1 ? 1.0 : 0.0;
    if (isBright > 0.5) {
      float core = 1.0 - smoothstep(0.0, 0.38, d);
      float halo = exp(-d * 2.8) * (1.0 - d * d);
      vec3 c = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.75);
      gl_FragColor = vec4(c, clamp((halo * 0.9 + core * 0.8) * vAlpha, 0.0, 1.0));
    } else {
      float ang = atan(p.y, p.x);
      float wob = 0.80 + 0.14 * sin(3.0 * ang + vSeed * 4.3) + 0.06 * cos(5.0 * ang - vSeed * 2.1);
      float nr = (d * 0.5) / (0.5 * wob);
      if (nr > 1.0) discard;
      float edge = smoothstep(1.0, 0.30, nr);
      gl_FragColor = vec4(vColor, edge * vAlpha);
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

const LAND_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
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

  void main() {
    vColor = color;
    vKind = 0.0;
    vSeed = aPhase;
    vSize = aSize;
    vec3 displaced = position;
    vec3 dir = length(position) > 0.0 ? normalize(position) : vec3(0.0, 1.0, 0.0);
    float windLift = 0.0;
    if (uMotion > 0.5) {
      float breathe = sin(uTime * 0.75 + aPhase) * 0.0024;
      float scatter = (aSize > 2.6 || aPhase > 4.2) ? uDragEnergy * 0.020 * sin(aPhase * 3.1 + uTime * 2.2) : 0.0;
      displaced += dir * (breathe + scatter);
    }
    vec3 delta = dir - uCursorLocal;
    float cDist = length(delta);
    if (uCursorStrength > 0.004 && cDist < 0.38 && cDist > 0.0001) {
      float falloff = pow(1.0 - cDist / 0.38, 1.5) * uCursorStrength;
      vec3 swirlDir = normalize(cross(dir, delta));
      vec3 pushDir = normalize(delta - dir * dot(delta, dir));
      displaced += (swirlDir * 0.052 + pushDir * 0.030 + uCursorVelLocal * 0.055) * falloff;
      displaced += dir * (0.030 * falloff);
      windLift = falloff;
    }
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    float frontFactor = smoothstep(0.04, 0.42, viewNormal.z);
    vDepthAlpha = mix(0.0, aSize > 3.2 ? 0.78 : 0.68, frontFactor);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (mix(0.86, 1.10, clamp(viewNormal.z * 0.5 + 0.5, 0.0, 1.0)) + 0.22 * windLift);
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
      // Soft glowing six-petal / frost-star snow crystal over snowfields & alpine peaks!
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
    float wobAmp = smoothstep(2.6, 5.2, vSize);
    float wobble = mix(0.96, 0.78 + 0.14 * sin(3.0 * ang + vSeed * 4.7) + 0.08 * cos(5.0 * ang - vSeed * 2.9), wobAmp);
    float nr = r / (0.5 * wobble);
    if (nr > 1.0) discard;

    float feather = smoothstep(1.0, mix(0.18, 0.44, wobAmp), nr);
    vec3 col = vColor;
    if (vSize > 2.6 && abs(vColor.r - vColor.b) < 0.03) {
      float wetRim = smoothstep(0.52, 0.84, nr) * (1.0 - smoothstep(0.84, 1.0, nr));
      col *= (1.0 - wetRim * 0.24);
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
    vColor = vec3(0.84, 0.79, 0.70);
    float rimBias = (1.0 - smoothstep(0.28, 0.56, viewNormal.z)) * smoothstep(0.06, 0.24, viewNormal.z);
    vDepthAlpha = 0.004 * rimBias * flicker * uMistReveal;
    gl_Position = projectionMatrix * mvPos;
    float rainBoost = abs(uWeatherMode - 2.0) < 0.2 ? 1.55 : 1.0;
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
      "/textures/earth-sumi-watercolor.webp?v=20261218-biomes-fx",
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
        if (roll < 4) {
          // Luminous warm gold-ivory starlight sparks!
          burstColors[idx * 3] = 0.99;
          burstColors[idx * 3 + 1] = 0.86;
          burstColors[idx * 3 + 2] = 0.44;
          burstSizes[idx] = 3.2 + Math.random() * 3.4;
        } else if (roll < 7) {
          // Pure white sea-spray / snow-blossom droplets!
          burstColors[idx * 3] = 0.97;
          burstColors[idx * 3 + 1] = 0.99;
          burstColors[idx * 3 + 2] = 0.98;
          burstSizes[idx] = 2.6 + Math.random() * 2.8;
        } else if (roll < 9) {
          // Crisp charred-ink Fei-Mo calligraphy splatters!
          burstColors[idx * 3] = 0.08;
          burstColors[idx * 3 + 1] = 0.10;
          burstColors[idx * 3 + 2] = 0.12;
          burstSizes[idx] = 2.4 + Math.random() * 2.8;
        } else {
          // Restrained vermilion cinnabar-seal spark accent!
          burstColors[idx * 3] = 0.86;
          burstColors[idx * 3 + 1] = 0.25;
          burstColors[idx * 3 + 2] = 0.19;
          burstSizes[idx] = 2.8 + Math.random() * 2.4;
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
      uniforms: sharedUniforms,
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
      ridgeBrushMesh.visible = false;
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
