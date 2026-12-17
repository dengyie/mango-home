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
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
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

// Layer 1: Sculptural Song-Dynasty Pine-Soot Shanshui Watercolor Earth (3D topographic relief + capillary rings + zero continent fog)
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

  // Silky stationary screen-space Xuan-paper mulberry fibre field (smooth 16-45px long fibers, ZERO 1px Nyquist white pinholes!)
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

const EARTH_SURFACE_VERTEX = /* glsl */ `
  uniform sampler2D uWatercolorTex;
  uniform float uWatercolorReady;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = normalize(position);
    vViewNormal = normalize(normalMatrix * normal);
    float ndv = clamp(vViewNormal.z, 0.0, 1.0);
    float ridge = texture2D(uWatercolorTex, vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999))).g;
    // Smoothly attenuate displacement at extreme grazing limb to prevent multi-layer silhouette fold overdraw
    float safeRelief = smoothstep(0.06, 0.24, ndv);
    vec3 displaced = position + normal * (ridge * 0.009 * safeRelief * uWatercolorReady);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const EARTH_SURFACE_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseLandTex;
  uniform sampler2D uWatercolorTex;
  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uWatercolorReady;
  uniform float uShowInkMist;
  uniform float uMotion;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;

  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vLocalPos;

  ${GLSL_NOISE_3D}
  ${GLSL_SCREEN_PAPER_2D}

  vec2 wrapEquirect(vec2 uv) {
    return vec2(fract(uv.x), clamp(uv.y, 0.001, 0.999));
  }

  vec3 mapPineSootRamp(float d) {
    // Authentic Five-Ink Ladder (墨分五色: 清 #D6D3CC -> 淡 #9D9A93 -> 重 #605E59 -> 浓 #33322F -> 焦 #191817)
    vec3 clearInk   = vec3(0.840, 0.831, 0.816);
    vec3 lightInk   = vec3(0.616, 0.606, 0.592);
    vec3 mediumInk  = vec3(0.378, 0.371, 0.360);
    vec3 heavyInk   = vec3(0.202, 0.198, 0.191);
    vec3 deepSoot   = vec3(0.102, 0.100, 0.096);

    vec3 c = mix(clearInk, lightInk, smoothstep(0.06, 0.28, d));
    c = mix(c, mediumInk, smoothstep(0.26, 0.54, d));
    c = mix(c, heavyInk, smoothstep(0.52, 0.80, d));
    c = mix(c, deepSoot, smoothstep(0.78, 0.98, d));
    return c;
  }

  void main() {
    vec3 viewDir = normalize(vViewNormal);
    float ndotv = clamp(viewDir.z, 0.0, 1.0);

    // Stationary 2D screen-space Xuan-paper coordinates: paper stays STILL while the 3D ink globe rotates!
    vec2 scrPx = gl_FragCoord.xy / max(1.0, uPixelRatio);
    float scrFiber = xuanScreenFiber(scrPx);

    // Gentle hand-painted screen-space wet edge wobble + subtle cursor ink-ripple
    vec2 wob = vec2(
      fbm2(scrPx * 0.016) - 0.5,
      fbm2(scrPx * 0.016 + vec2(5.1, -3.7)) - 0.5
    ) * vec2(0.0014, 0.0011);

    vec3 globePos = vec3(-vLocalPos.z, vLocalPos.y, vLocalPos.x);
    float cursorDist = distance(globePos, uCursorLocal);
    float cursorRipple = uCursorStrength * exp(-cursorDist * 7.5);
    if (cursorRipple > 0.005) {
      float ripWave = sin(cursorDist * 38.0 - uTime * 4.8);
      wob += vec2(ripWave, -ripWave) * (0.0014 * cursorRipple);
    }

    vec2 suv = wrapEquirect(vUv + wob);
    vec4 f0 = texture2D(uWatercolorTex, suv);

    // 4-tap neighborhood gather for soft Bousseau watercolor drying rims (水渍晕章)
    vec4 fFar = (
      texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0032, 0.0))) +
      texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0032, 0.0))) +
      texture2D(uWatercolorTex, wrapEquirect(suv + vec2(0.0, 0.0026))) +
      texture2D(uWatercolorTex, wrapEquirect(suv - vec2(0.0, 0.0026)))
    ) * 0.25;

    float sdf = f0.r - (128.0 / 255.0);
    float ridge = f0.g;
    float wet = f0.b;
    float city = clamp((f0.a - (128.0 / 255.0)) / (127.0 / 255.0), 0.0, 1.0);
    float sdfFar = fFar.r - (128.0 / 255.0);
    float wetFar = fFar.b;
    float ridgeFar = fFar.g;

    // Resolution-independent screen-space fwidth() wet coastline (silky-smooth, zero 1px sawtooth!)
    float fw = clamp(fwidth(sdf), 0.0024, 0.022);
    float fiberEdge = (scrFiber - 0.5) * 0.0035;
    float coastCov = smoothstep(-fw * 1.45 - fiberEdge, fw * 1.55 + fiberEdge, sdf);

    // Restrained watercolor coastline capillary rim (translucent wet edge, never a thick black marker stamp!)
    float coastBand = exp(-abs(sdf) / max(0.015, fw * 2.2)) * smoothstep(-fw, fw, sdf);
    float sideBrushDry = (1.0 - smoothstep(0.18, 0.58, ndotv)) * smoothstep(0.32, 0.78, scrFiber);
    float coastRim = coastBand * (0.14 + 0.22 * sideBrushDry);

    // Soft internal Bousseau watercolor pool & Fen-Ran mountain edges
    float puddleRim =
      max(0.0, wet - wetFar) * 3.8 +
      max(0.0, ridge - ridgeFar) * 2.0 +
      max(0.0, sdfFar - sdf) * 1.3 * coastCov;

    float inkD = (wet * 0.58 + ridge * 0.56 + puddleRim * 0.48 + coastRim * 0.32) * coastCov;

    // Gentle stationary screen-space paper-tooth breath (+/- 7%, ZERO white pinholes!)
    float midTone = 4.0 * clamp(inkD, 0.0, 1.0) * (1.0 - clamp(inkD, 0.0, 1.0));
    inkD *= 1.0 - 0.11 * (scrFiber - 0.5) * (0.35 + midTone);
    inkD = clamp(inkD + cursorRipple * 0.04 * coastCov, 0.0, 0.95);

    vec3 liveCol = mapPineSootRamp(inkD);

    // Warm Mo-Li-Tou-Jin (墨里透金): antique mineral-gold undertone + soft coastal embers
    float goldUnder = clamp(city * 0.58 * (1.0 - 0.38 * ridge), 0.0, 0.44);
    float goldSpark = smoothstep(0.48, 0.88, city) * 0.72;
    float pulse = uMotion > 0.5 ? (0.88 + 0.12 * sin(uTime * 1.50 + suv.x * 50.0 + suv.y * 30.0)) : 1.0;
    liveCol = mix(liveCol, vec3(0.76, 0.61, 0.39), goldUnder);
    liveCol = mix(liveCol, vec3(0.97, 0.90, 0.69) * pulse, goldSpark);

    float liveAlpha = clamp(
      smoothstep(0.012, 0.09, inkD) * (0.26 + 0.62 * pow(max(0.0, inkD), 0.74)) + goldSpark * 0.65,
      0.0,
      0.89
    );

    // Rich Procedural Song-Shanshui Fallback (if offline or before texture finishes):
    // Layered mountain washes + misty valleys + soft capillary coastlines (NEVER bald!)
    float baseLand = texture2D(uBaseLandTex, wrapEquirect(vUv + wob * 0.7)).r;
    float fbFw = clamp(fwidth(baseLand), 0.012, 0.075);
    float fbCoast = smoothstep(0.44 - fbFw, 0.53 + fbFw, baseLand);
    float fbCoastRim = exp(-abs(baseLand - 0.54) / 0.09) * fbCoast;
    float fbMtn = ridged4(vLocalPos * 4.5 + vec3(0.4, -0.3, 0.7));
    float fbPuddle = fbm4(vLocalPos * 3.0 - vec3(1.1, 0.6, -0.5));
    float fbValleys = smoothstep(0.26, 0.76, fbm3(vec3(vLocalPos.x * 4.8, vLocalPos.y * 9.5, vLocalPos.z * 4.8)));
    float fbInk = clamp(
      (0.16 + fbPuddle * 0.38 + fbMtn * 0.40 * fbValleys + fbCoastRim * 0.18) * fbCoast,
      0.0,
      0.88
    );
    fbInk *= 1.0 - 0.10 * (scrFiber - 0.5);
    vec3 fbCol = mapPineSootRamp(fbInk);
    float fbAlpha = clamp(
      smoothstep(0.015, 0.10, fbInk) * (0.26 + 0.60 * pow(max(0.0, fbInk), 0.74)),
      0.0,
      0.86
    );

    vec3 col = mix(fbCol, liveCol, uWatercolorReady);
    float rawAlpha = mix(fbAlpha, liveAlpha, uWatercolorReady);

    // Organic dry-brush limb dissolution (ndotv + rimNoise * 0.18 shatters any geometric circular border!)
    float rimNoise = fbm3(vLocalPos * 4.2 + vec3(1.3, -0.7, 0.5)) - 0.5;
    float limbMelt = smoothstep(0.10, 0.38, ndotv + rimNoise * 0.18 + (uShowInkMist - 0.5) * 0.015);

    float finalAlpha = clamp(rawAlpha * limbMelt, 0.0, 0.93);
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

// Route A Layer 4: Independent 1.034R Parallax Zang-Lu (藏露) Drifting Mist Shell (silky zero-speckle horizontal ribbons)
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
    float mistLimb = smoothstep(0.04, 0.28, ndotv);
    if (mistLimb < 0.005) discard;

    // Independent slow eastward wind rotation so valley mist drifts across rotating mountains with real 3D parallax!
    float windAngle = uMotion > 0.5 ? (-0.24 + uTime * 0.022) : -0.24;
    float cw = cos(windAngle);
    float sw = sin(windAngle);
    vec3 mp = vec3(vLocalPos.x * cw + vLocalPos.z * sw, vLocalPos.y, -vLocalPos.x * sw + vLocalPos.z * cw);

    // Silky, speckle-free horizontal Song-scroll cloud ribbons (云掩山腰)
    float mFlow = fbm4(vec3(mp.x * 2.2, mp.y * 8.4, mp.z * 2.2));
    float mSoft = fbm3(vec3(mp.x * 4.5 + 1.9, mp.y * 13.5 - 1.1, mp.z * 4.5 + 0.6));
    float latGate = 1.0 - smoothstep(0.76, 0.94, abs(mp.y));

    float mistBand = smoothstep(0.58, 0.86, mFlow * 0.72 + mSoft * 0.28);
    float veilA = clamp(mistBand * mistLimb * latGate * 0.24, 0.0, 0.24) * uShowInkMist;
    float horizonBias = 0.20 + 0.80 * (1.0 - smoothstep(0.16, 0.68, ndotv));
    float wispA = clamp(
      smoothstep(0.62, 0.90, mFlow * 0.65 + mSoft * 0.35) * horizonBias * mistLimb * latGate * 0.14,
      0.0,
      0.14
    ) * uShowInkMist;

    float totA = clamp(veilA + wispA * (1.0 - veilA), 0.0, 0.32);
    if (totA < 0.006) discard;

    vec3 paperMist = vec3(0.961, 0.953, 0.937); // #F5F3EF Xuan paper
    vec3 qingWisp  = vec3(0.650, 0.642, 0.628); // 清墨云烟
    vec3 col = mix(qingWisp, paperMist, veilA / max(0.0001, totA));
    gl_FragColor = vec4(col, totA);
  }
`;

// Route A Layer 2: Zero-Crossing 13-Station Curved 3D Spherical You-Si / Pi-Ma Streamlines (淡染托浓皴 · 高古游丝)
const RIDGE_BRUSH_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aCurveDir;
  attribute vec4 aMeta; // (wScale, elev, tone, seed)

  uniform float uTime;
  uniform float uMotion;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;

  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vBrushUv = uv;
    float wScale = aMeta.x;
    float elev = aMeta.y;
    vTone = aMeta.z;
    vSeed = aMeta.w;

    vec3 viewN = normalize(normalMatrix * aNormal);
    float ndotv = viewN.z;

    // Smooth per-station horizon fade (zero detached splinters, graceful horizon crest silhouette!)
    float fadeLimb = smoothstep(0.02, 0.22, ndotv);

    vec3 pos = position;
    float cDist = distance(aNormal, uCursorLocal);
    float cWind = uCursorStrength * exp(-cDist * 6.8);
    if (uMotion > 0.5 && cWind > 0.005) {
      vec3 bitan = normalize(cross(aNormal, aCurveDir));
      pos += bitan * (sin(uTime * 5.0 + vSeed + uv.x * 4.0) * 0.0042 * cWind);
      pos += aNormal * (0.0050 * cWind);
    }

    float limbFlair = (1.0 - smoothstep(0.03, 0.28, max(0.0, ndotv))) * smoothstep(0.0, 0.06, ndotv) * elev;
    pos += aNormal * (limbFlair * 0.0065);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vec3 mvTan = normalMatrix * aCurveDir;
    vec2 tan2D = mvTan.xy;
    float tan2DLen = length(tan2D);
    vec2 dir2D = tan2DLen > 0.001
      ? (tan2D / tan2DLen)
      : normalize(vec2(-viewN.y, viewN.x) + vec2(0.0001));
    vec2 perp2D = vec2(-dir2D.y, dir2D.x);

    // Authentic Dun-Cuo-Ti-An (顿挫提按) orchid-leaf profile: fuller entry belly (t ~ 0.24), slender waist, fine flying-white tip!
    float t = clamp(uv.x, 0.0, 1.0);
    float entryBelly = pow(max(0.0001, t), 0.44) * pow(max(0.0001, 1.0 - t), 1.18) * 2.32;
    float waistWave = 0.84 + 0.24 * sin(t * 9.4 + vSeed * 2.7);
    float taper = clamp(entryBelly * waistWave, 0.0, 1.15);
    float halfWid = (0.00115 + 0.00150 * wScale) * taper * (0.90 + 0.18 * limbFlair);
    float sideSign = uv.y > 0.5 ? 1.0 : -1.0;

    mvPos.xy += perp2D * (sideSign * halfWid);
    vAlpha = (0.34 + 0.28 * elev) * fadeLimb;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RIDGE_BRUSH_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vBrushUv;
  varying float vTone;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    if (vAlpha < 0.003) discard;
    float t = vBrushUv.x;
    float v = vBrushUv.y;

    // 28% of strokes feature an organic mid-stroke Duan-Bi (断笔飞白) brush-lift gap (eliminates mechanical lines!)
    float hasBreak = fract(vSeed * 1.731) < 0.28 ? 1.0 : 0.0;
    float breakPos = 0.42 + 0.28 * fract(vSeed * 3.17);
    float breakMask = 1.0 - hasBreak * (1.0 - smoothstep(0.018, 0.065, abs(t - breakPos)));

    float crossProfile = pow(sin(clamp(v, 0.0, 1.0) * 3.14159265), 0.78);
    float breath = (0.72 + 0.28 * sin(t * 11.0 + vSeed * 4.1) * cos(t * 5.5 - vSeed * 2.3)) * breakMask;
    float exitDry = 1.0 - 0.44 * smoothstep(0.68, 1.0, t) * (0.5 + 0.5 * sin(v * 13.0 + vSeed * 5.3));

    float darkEdge = smoothstep(0.45, 0.88, v);
    vec3 inkRgb = vec3(vTone * 0.68 + 0.004, vTone * 0.68 + 0.002, max(0.04, vTone * 0.68 - 0.003));
    inkRgb *= 1.0 - darkEdge * 0.22;

    float a = vAlpha * crossProfile * breath * exitDry;
    if (a < 0.004) discard;
    gl_FragColor = vec4(inkRgb, a);
  }
`;

// Route A Layer 3: Curated Dark Pine-Soot Dian-Tai (点苔 / 墨砂) Motes with 3D Cursor-Wind Swirl
const SUMI_PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec3 aTangent;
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
  uniform float uWatercolorReady;

  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;

  void main() {
    vSeed = aPhase;
    vSize = aSize;
    vec3 viewN = normalize(normalMatrix * aNormal);
    float ndotv = viewN.z;

    if (ndotv < 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vDepthAlpha = 0.0;
      vColor = color;
      return;
    }

    vec3 displaced = position;
    float windLift = 0.0;
    if (uMotion > 0.5) {
      float breathe = sin(uTime * 0.85 + aPhase) * 0.0018;
      displaced += aNormal * breathe;
      displaced += aTangent * (uDragEnergy * 0.020 * sin(aPhase * 2.3 + uTime * 2.4));

      vec3 delta = normalize(position) - uCursorLocal;
      float cDist = length(delta);
      if (uCursorStrength > 0.004 && cDist < 0.36 && cDist > 0.0001) {
        float falloff = pow(1.0 - cDist / 0.36, 1.6) * uCursorStrength;
        vec3 swirlDir = normalize(cross(aNormal, delta));
        vec3 pushDir = normalize(delta - aNormal * dot(delta, aNormal));
        displaced += (swirlDir * 0.044 + pushDir * 0.026 + uCursorVelLocal * 0.050) * falloff;
        displaced += aNormal * (0.022 * falloff);
        windLift = falloff;
      }
    }

    float depthW = smoothstep(0.04, 0.65, ndotv);
    vColor = clamp(
      color * (1.04 - 0.12 * depthW),
      vec3(0.130, 0.128, 0.124),
      vec3(0.285, 0.280, 0.272)
    );
    vDepthAlpha =
      (0.13 + 0.23 * depthW + 0.18 * windLift) *
      smoothstep(0.02, 0.22, ndotv) *
      (0.55 + 0.45 * uWatercolorReady);

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * (0.72 + 0.30 * depthW + 0.18 * windLift);
  }
`;

// Layer 2: Elevated Drifting Xuan-Paper Cloud Crest Veil (no dark grey blanket)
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
    // Proper high threshold matching earth-clouds.webp distribution (mean=0.70, p90=0.92)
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

// Layer 3: Sculptural BackSide Atmospheric Ink-Mist Rim Aura (FBM-modulated, zero uniform halo line)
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

// Layer 4: Multi-Scale Sumi-e Coastline & Rim-Dissolution Stipple Shell
const LAND_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uPixelRatio;
  uniform float uScalePx;
  uniform float uTime;
  uniform float uMotion;
  uniform float uDragEnergy;
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;

  void main() {
    vColor = color;
    vSeed = aPhase;
    vSize = aSize;
    vec3 displaced = position;
    vec3 dir = length(position) > 0.0 ? normalize(position) : vec3(0.0, 1.0, 0.0);
    if (uMotion > 0.5) {
      float breathe = sin(uTime * 0.75 + aPhase) * 0.0028;
      float scatter = (aSize > 2.6 || aPhase > 4.2) ? uDragEnergy * 0.022 * sin(aPhase * 3.1 + uTime * 2.2) : 0.0;
      displaced += dir * (breathe + scatter);
    }
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vec3 viewNormal = normalize(normalMatrix * dir);
    float frontFactor = smoothstep(0.24, 0.62, viewNormal.z);
    vDepthAlpha = mix(0.0, 0.011, frontFactor);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * uScalePx * mix(0.84, 1.06, clamp(viewNormal.z * 0.5 + 0.5, 0.0, 1.0));
  }
`;

// Organic Irregular Hand-Flicked Sumi-e Ink Droplet Shader with Wet-Edge Capillary Rim
const INK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vDepthAlpha;
  varying float vSeed;
  varying float vSize;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);
    float ang = atan(p.y, p.x);
    // Attenuate angular irregularity on tiny stipples (1.0..2.8px) so sub-3px grains stay soft round ink stipple, not triangles!
    float wobAmp = smoothstep(2.6, 5.2, vSize);
    float wobble = mix(0.96, 0.78 + 0.14 * sin(3.0 * ang + vSeed * 4.7) + 0.08 * cos(5.0 * ang - vSeed * 2.9), wobAmp);
    float nr = r / (0.5 * wobble);
    if (nr > 1.0) discard;

    float feather = smoothstep(1.0, mix(0.18, 0.44, wobAmp), nr);
    vec3 col = vColor;
    // Capillary wet-edge pigment accumulation for dark ink droplets (not bright golden pinpoints)
    if (vSize > 2.6 && (vColor.r - vColor.b) < 0.03) {
      float wetRim = smoothstep(0.52, 0.84, nr) * (1.0 - smoothstep(0.84, 1.0, nr));
      col *= (1.0 - wetRim * 0.24);
    }
    gl_FragColor = vec4(col, feather * vDepthAlpha);
  }
`;

// Swirling Atmospheric Ink-Mist Cloud Wisps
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

// Layer 5: Kinetic Splashed-Ink Streams & Billowing Rim Wash Plumes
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
      pos += aTangent * (driftWave * (0.034 + uDragEnergy * 0.032));
      pos += normalize(pos) * (cos(uTime * aSpeed * 0.7 + aPhase) * (0.012 + uDragEnergy * 0.016));
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = uMotion > 0.5 ? (0.84 + 0.16 * sin(uTime * 1.4 + aPhase)) : 1.0;
    // Museum-still at rest (zero dust clutter on #F5F3EF paper); gently awakens flicked Fei-Mo (飞墨) droplets on hand drag!
    vAlpha = (0.008 + uDragEnergy * 0.24) * twinkle * uMistReveal;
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
      // Painterly multi-lobe Sumi-e ink-smoke wash blot
      float blotWobble = 0.72 + 0.17 * sin(2.0 * ang + vSeed * 3.9) + 0.11 * cos(3.0 * ang - vSeed * 2.1);
      float nr = r / (0.5 * blotWobble);
      if (nr > 1.0) discard;
      float wash = pow(1.0 - nr, 1.45);
      gl_FragColor = vec4(vColor, wash * vAlpha);
      return;
    }

    // Attenuate angular distortion on small grains (< 2.8px) so tiny droplets stay silky organic dots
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

// Dynamic Climate Weather Particles Layer (Rain Ink Needles + Mist/Breeze Motes)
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
      // Diagonal Sumi-e ink rain needle (-16 deg)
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

// Layer 6a: Geodesic Arc Traveling Pulses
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

// Layer 6b: Multi-Ring Radial Bloom Hub Beacon Shader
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

  // Frame heroically on East Asia / APAC curvature at load matching the reference showcase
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
    };

    // Procedural smoothed 240x120 base landmass DataTexture renders real continents on Frame 0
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
    const placeholderWatercolor = createNeutralTexture(245, 243, 239);

    const earthUniforms = {
      ...sharedUniforms,
      uBaseLandTex: { value: baseLandTex as THREE.Texture },
      uWatercolorTex: { value: placeholderWatercolor as THREE.Texture },
      uWatercolorReady: { value: 0.0 },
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

    // Stage 1: Load 2048x1024 hand-painted Song watercolor equirectangular atlas BEFORE revealing canvas (zero post-load shift!)
    onLoadStateChangeRef.current?.("textures", 68);
    texLoader.load(
      "/textures/earth-sumi-watercolor.webp?v=20261217-yousi",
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

    // 1. Route A Layer 1: Live Screen-Space Xuan-Paper + SDF Bousseau Wet-Wash Sphere (renderOrder = 1)
    const earthGeo = new THREE.SphereGeometry(globeRadius, 128, 84);
    const earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_SURFACE_VERTEX,
      fragmentShader: EARTH_SURFACE_FRAGMENT,
      uniforms: earthUniforms,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.rotation.y = -Math.PI / 2;
    earthMesh.renderOrder = 1;
    globeGroup.add(earthMesh);

    // 1b. Route A Layer 4: Independent 1.034R Parallax Zang-Lu (藏露) Drifting Mist Shell (renderOrder = 2, veils foothills)
    const zangLuMistGeo = new THREE.SphereGeometry(globeRadius * 1.034, 72, 48);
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

    // 1c. Route A Layer 2: Zero-Crossing 13-Station Curved 3D Spherical You-Si / Pi-Ma Mountain Streamlines (renderOrder = 3)
    const strokeInstanceBudget = budget.tier === "compact" ? 280 : 430;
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

    // 1d. Route A Layer 3: Curated Dark Pine-Soot Dian-Tai Archipelago & Crest Particles (renderOrder = 4)
    const sumiParticleBudget = budget.tier === "compact" ? 1100 : budget.tier === "balanced" ? 1400 : 1650;
    const sumiPartData = buildRouteASumiParticles(sumiParticleBudget, globeRadius);
    const sumiParticleGeo = new THREE.BufferGeometry();
    sumiParticleGeo.setAttribute("position", new THREE.BufferAttribute(sumiPartData.positions, 3));
    sumiParticleGeo.setAttribute("aNormal", new THREE.BufferAttribute(sumiPartData.normals, 3));
    sumiParticleGeo.setAttribute("aTangent", new THREE.BufferAttribute(sumiPartData.tangents, 3));
    sumiParticleGeo.setAttribute("color", new THREE.BufferAttribute(sumiPartData.colors, 3));
    sumiParticleGeo.setAttribute("aSize", new THREE.BufferAttribute(sumiPartData.sizes, 1));
    sumiParticleGeo.setAttribute("aPhase", new THREE.BufferAttribute(sumiPartData.phases, 1));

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

    // 2. Layer 2: Swirling Sumi-e Cloud & Cyclone Mist Shell (deferred reveal)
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

    // 3. Layer 3: Sculptural BackSide Atmospheric Porcelain-Ink Rim Aura (deferred reveal)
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

    // 4. Layer 4: High-Density Coastline & Ridge Ink-Dust Stipple Shell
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

    // 4b. Delicate Swirling Ink Mist Wisps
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

    // 5. Layer 5a: Flowing Calligraphic Ink Ribbons + 5 Whisper-Thin Orbital Hairlines (deferred reveal)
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

    // 5b. Dynamic Regional Climate Weather Particles Layer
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

    // 6. Layer 6: Luminous Geodesic Hub Arcs + Traveling Golden Pulses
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

    // 6b. Multi-Ring Glowing Hub Beacons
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
        globeRadius * 1.022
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
        // Monumental ~82% viewport height globe on widescreen, scaling down cleanly on narrower laptops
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
      sumiParticlePoints.visible = sceneRevealed;
      cloudMesh.visible = false;
      landPoints.visible = false;
      mistPoints.visible = false;
      splashGroup.visible = showInkMistRef.current && mistEase > 0.01 && dragEnergyRef.current > 0.015;
      auraMesh.visible = false;
      weatherPoints.visible = showWeatherRef.current && mistEase > 0.005;

      // Smoothly relax 3D cursor-wind strength & tangential velocity impulse
      const cEase = 1 - Math.exp(-9.0 * dt);
      cursorStrengthRef.current += (cursorStrengthTargetRef.current - cursorStrengthRef.current) * cEase;
      cursorStrengthTargetRef.current *= Math.exp(-2.6 * dt);
      cursorVelLocalRef.current.multiplyScalar(Math.exp(-6.5 * dt));
      sharedUniforms.uCursorLocal.value.lerp(cursorLocalRef.current, Math.min(1, dt * 14.0));
      sharedUniforms.uCursorVelLocal.value.copy(cursorVelLocalRef.current);
      sharedUniforms.uCursorStrength.value = reducedMotion ? 0.0 : cursorStrengthRef.current;
      for (const lMat of orbitLineMats) {
        lMat.opacity = 0.0;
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

      // Gentle cursor parallax on orbital calligraphy curves
      if (!reducedMotion) {
        const pxTarget = cursorParallaxRef.current.x * 0.08;
        const pyTarget = cursorParallaxRef.current.y * 0.06;
        splashGroup.rotation.y +=
          (pxTarget + Math.sin(clockTime * 0.14) * 0.04 - splashGroup.rotation.y) *
          Math.min(1, dt * 4.5);
        splashGroup.rotation.x +=
          (pyTarget - splashGroup.rotation.x) * Math.min(1, dt * 4.5);
      }

      // Highlight geodesic arcs connected to active hub + glide golden pulses along curves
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
          const tVec = latLngToVector3(tCoords.lat, tCoords.lng, globeRadius * 1.022);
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

        // Project pointer ray onto the 3D globe sphere in local coordinates for live cursor-wind particle swirl!
        if (!reducedMotion) {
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
          if (disc >= 0) {
            const tHit = -bHalf - Math.sqrt(disc);
            if (tHit > 0) {
              const worldHit = new THREE.Vector3(
                rayOrigin.x + rayDir.x * tHit,
                rayOrigin.y + rayDir.y * tHit,
                rayOrigin.z + rayDir.z * tHit
              );
              const localHit = globeGroup.worldToLocal(worldHit).normalize();
              const moveDelta = localHit.clone().sub(cursorLocalRef.current);
              if (moveDelta.lengthSq() < 0.35) {
                cursorVelLocalRef.current.lerp(moveDelta.multiplyScalar(6.5), 0.45);
              }
              cursorLocalRef.current.copy(localHit);
              cursorStrengthTargetRef.current = Math.min(1.0, 0.45 + cursorVelLocalRef.current.length() * 0.85);
              startRaf();
            }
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
      rotRef.current.x = Math.max(-1.15, Math.min(1.15, rotRef.current.x + dy * speed));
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
      sumiParticleGeo.dispose();
      sumiParticleMat.dispose();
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
