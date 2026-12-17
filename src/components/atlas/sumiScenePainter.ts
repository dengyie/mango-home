/**
 * Museum-Grade Canvas 2D Sumi-e Architectural Landmark & Project Feature Painter.
 *
 * Completely reconstructed on authentic Sumi-e watercolor & brushwork foundations:
 * - Zero geometric vector boxes or uniform CAD borders.
 * - Multi-layer translucent polygon deformation washes (破墨晕染 / 边浓中淡).
 * - Fine ruled-line architectural latticework (界画) for Eiffel / Tokyo Tower & skylights.
 * - Directional mist dissolution (藏露), axe-cut rock texture strokes (斧劈皴),
 *   hand-carved stone seals (朱砂印章), and tileable Xuan-paper fiber grain.
 */

import type { WeatherKind } from "../../data/projects";
import type { SumiLandmarkKind } from "../../lib/visitorWeather";
import { paintWatercolorMapleLeaf } from "./sumiBranchEngine";
import {
  fbmNoise,
  mulberry32,
  paintArtisanSeal,
  paintLoadedBrushStroke,
  paintRuledInkLine,
  paintWatercolorWash,
  paintWetCloudMist,
  paintXuanPaperGrain,
  type Point2D,
} from "./sumiWatercolorCore";

export type ProjectArtKind =
  | "gateway"
  | "mail"
  | "lighthouse"
  | "mesh"
  | "agents"
  | "companion"
  | "studio"
  | "vault";

export type SumiCardSceneSpec =
  | {
      mode: "visitor" | "hub";
      landmark: SumiLandmarkKind;
      weatherKind: WeatherKind;
    }
  | {
      mode: "project";
      artKind: ProjectArtKind;
      pinColor: "vermilion" | "cobalt" | "gold";
    };

export function getProjectArtKind(projectId: string): ProjectArtKind {
  switch (projectId) {
    case "mango-api":
    case "zcode-hub":
    case "cnb2api":
    case "pan-router":
      return "gateway";
    case "one-mail":
      return "mail";
    case "little-lighthouse":
      return "lighthouse";
    case "mango-hub":
    case "cf-doh":
    case "tetherly":
    case "tether-pool":
      return "mesh";
    case "agent-fleet":
    case "decidex":
    case "phone-playwright":
    case "awesome-skills":
    case "slidex":
      return "agents";
    case "open-pet":
      return "companion";
    case "awesome-ui":
    case "one-image":
    case "one-video":
    case "mango-share":
      return "studio";
    case "2fa-hub":
    case "trader-hub":
    default:
      return "vault";
  }
}

/**
 * Multi-plane Chinese Shanshui distant mountains painted with layered watercolor bleeds
 * and dry-brush ridge texture (皴) fading softly left into Xuan-paper void.
 */
function paintWatercolorMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  horizonY = h * 0.86,
  darkness = 1.0
): void {
  const ranges = [
    {
      startX: w * 0.24,
      peakY: horizonY - h * 0.26,
      amp: h * 0.16,
      rgb: "82, 88, 94",
      alpha: 0.12 * darkness,
      bleed: 4.5,
      crestCun: false,
    },
    {
      startX: w * 0.34,
      peakY: horizonY - h * 0.16,
      amp: h * 0.13,
      rgb: "54, 56, 58",
      alpha: 0.18 * darkness,
      bleed: 3.8,
      crestCun: true,
    },
    {
      startX: w * 0.42,
      peakY: horizonY - h * 0.08,
      amp: h * 0.09,
      rgb: "36, 35, 33",
      alpha: 0.24 * darkness,
      bleed: 3.0,
      crestCun: true,
    },
  ];

  ranges.forEach((layer, idx) => {
    const poly: Point2D[] = [];
    const steps = 16;
    const ridgePts: Point2D[] = [];

    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const x = layer.startX + t * (w + 10 - layer.startX);
      const lift =
        fbmNoise(t * 2.8 + idx * 4.1, seed * 0.07 + idx, 3) * 0.72 +
        Math.sin(t * Math.PI * 1.15 + idx * 0.8) * 0.28;
      const fadeIn = Math.min(1, t * 2.1);
      const y = layer.peakY + (1 - lift * fadeIn) * layer.amp;
      poly.push([x, y]);
      if (t > 0.22 && t < 0.94) ridgePts.push([x, y]);
    }
    poly.push([w + 12, horizonY + 10]);
    poly.push([layer.startX, horizonY + 10]);

    paintWatercolorWash(ctx, poly, {
      rgb: layer.rgb,
      alpha: layer.alpha,
      bleedPx: layer.bleed,
      layers: 8,
      iterations: 2,
      seed: seed + idx * 43,
      wetRim: 0.18,
      fadeTopY: layer.peakY - 6,
      fadeBottomY: horizonY + 4,
    });

    if (layer.crestCun && ridgePts.length >= 4) {
      paintLoadedBrushStroke(ctx, ridgePts.slice(1, ridgePts.length - 1), {
        wid: idx === 1 ? 1.0 : 1.35,
        rgb: layer.rgb,
        alpha: 0.24 * darkness,
        noi: 0.65,
        tip: 0.45,
        dry: 0.55,
        seed: seed + idx * 71,
        breakChance: 0.65,
      });
    }
  });
}

/**
 * Misty wet-ink skyline silhouettes using stacked watercolor bleeds (zero fillRect slabs).
 */
function paintWatercolorSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  seed: number,
  baseY: number,
  startX = w * 0.44
): void {
  const rng = mulberry32(seed);
  // Two depth passes: pale blue-grey far mass behind muted charcoal midground rooftops
  const passes = [
    { rgb: "86, 92, 98", alpha: 0.14, minH: 14, maxH: 34, step: 9 },
    { rgb: "54, 53, 50", alpha: 0.2, minH: 9, maxH: 25, step: 11 },
  ];

  passes.forEach((pass, pIdx) => {
    let x = startX + pIdx * 10;
    let idx = 0;
    while (x < w - 8) {
      const bw = 7 + rng() * 9;
      const bh = pass.minH + rng() * (pass.maxH - pass.minH);
      const skew = (rng() - 0.5) * 3.5;
      const leftRatio = Math.max(0.25, Math.min(1, (x - startX) / (w * 0.48)));
      const roofPoly: Point2D[] = [
        [x, baseY + 4],
        [x + 0.8, baseY - bh + (rng() < 0.35 ? skew : 0)],
        [x + bw * 0.5, baseY - bh - (rng() < 0.28 ? 3.5 : 0)],
        [x + bw - 0.8, baseY - bh + (rng() < 0.35 ? -skew : 0)],
        [x + bw, baseY + 4],
      ];
      paintWatercolorWash(ctx, roofPoly, {
        rgb: pass.rgb,
        alpha: pass.alpha * leftRatio,
        bleedPx: 2.1,
        layers: 5,
        iterations: 2,
        seed: seed + pIdx * 97 + idx * 13,
        wetRim: 0.12,
        fadeTopY: baseY - bh - 4,
        fadeBottomY: baseY + 2,
      });
      x += pass.step + rng() * 5;
      idx += 1;
    }
  });
}

function paintWaterRipples(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  seed = 313
): void {
  const rng = mulberry32(seed);
  for (let i = 0; i < 4; i += 1) {
    const ry = y + 3.2 + i * 3.8;
    const span = (x1 - x0) * (0.86 - i * 0.17);
    const sx = x0 + (x1 - x0 - span) * (0.45 + (rng() - 0.5) * 0.18);
    paintRuledInkLine(
      ctx,
      [
        [sx, ry],
        [sx + span * 0.5, ry + (rng() - 0.5) * 0.9],
        [sx + span, ry],
      ],
      {
        width: 0.68,
        alpha: 0.28 - i * 0.045,
        rgb: "54, 54, 50",
        seed: seed + i * 29,
        breakChance: 0.48,
        jitter: 0.2,
      }
    );
  }
}

function paintWatercolorSakuraSpray(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number
): void {
  const twigPts: Point2D[] = [
    [w + 6, h * 0.72],
    [w * 0.87, h * 0.77],
    [w * 0.73, h * 0.81],
    [w * 0.58, h * 0.84],
  ];
  paintLoadedBrushStroke(ctx, twigPts, {
    wid: 1.9,
    rgb: "46, 38, 36",
    alpha: 0.68,
    noi: 0.52,
    tip: 0.35,
    dry: 0.42,
    seed,
  });

  const clusters: [number, number, number][] = [
    [w * 0.63, h * 0.81, 4.2],
    [w * 0.69, h * 0.76, 4.8],
    [w * 0.75, h * 0.81, 4.6],
    [w * 0.81, h * 0.74, 5.0],
    [w * 0.88, h * 0.77, 4.5],
    [w * 0.93, h * 0.73, 3.8],
  ];

  const rng = mulberry32(seed + 19);
  clusters.forEach(([cx, cy, rad], cIdx) => {
    const rotBase = rng() * Math.PI * 2;
    for (let p = 0; p < 5; p += 1) {
      const a = rotBase + (p / 5) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const dist = rad * 0.58;
      const px = cx + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist;
      const petalPoly: Point2D[] = [];
      for (let k = 0; k < 6; k += 1) {
        const ka = a + (k / 6) * Math.PI * 2;
        const kr = rad * 0.46 * (k % 2 === 0 ? 1.15 : 0.78);
        petalPoly.push([px + Math.cos(ka) * kr, py + Math.sin(ka) * kr]);
      }
      paintWatercolorWash(ctx, petalPoly, {
        rgb: p % 2 === 0 ? "216, 138, 152" : "228, 166, 178",
        alpha: 0.56 + rng() * 0.16,
        bleedPx: 0.95,
        layers: 4,
        iterations: 1,
        seed: seed + cIdx * 31 + p * 7,
        wetRim: 0.35,
      });
    }
    ctx.fillStyle = "rgba(128, 46, 48, 0.52)";
    ctx.beginPath();
    ctx.arc(cx, cy, 0.95, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * 1 & 2. TOKYO TOWER / PARIS EIFFEL TOWER — Authentic Sumi-e Lattice Architecture (界画 + 破墨晕染 + 藏露).
 * Concave parabolic iron ribs, vaulted arch portal, delicate broken X-truss latticework,
 * shadowed cantilevered observation galleries, misty skyline, and botanical foreground spray.
 */
function paintLatticeIronTowerScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number,
  style: "tokyo" | "paris"
): void {
  const seed = style === "paris" ? 6608 : 3567;
  paintWatercolorSkyline(ctx, w, seed, botY, w * 0.44);

  const tx = w * 0.77;
  const topY = h * 0.21;
  const ht = Math.max(76, botY - topY);
  const spireBaseY = topY + ht * 0.155;
  const legSpanH = botY - spireBaseY;
  const baseHW = Math.min(24, w * 0.092);

  const outerHalfW = (u: number): number =>
    baseHW * Math.pow(Math.max(0, 1 - u), 1.85) + 1.15;
  const legThick = (u: number): number =>
    u < 0.33
      ? Math.max(1.9, (5.4 - u * 4.5) * (baseHW / 24))
      : Math.max(0.85, outerHalfW(u) * 0.24);
  const yAtU = (u: number): number => botY - u * legSpanH;

  // Shaded left flank watercolor wash inside tower aperture (open filigree right side preserves paper sky)
  const shaftWashPoly: Point2D[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const u = i / 8;
    shaftWashPoly.push([tx - outerHalfW(u) * 0.92, yAtU(u)]);
  }
  for (let i = 8; i >= 0; i -= 1) {
    const u = i / 8;
    shaftWashPoly.push([tx + outerHalfW(u) * 0.18, yAtU(u)]);
  }
  paintWatercolorWash(ctx, shaftWashPoly, {
    rgb: style === "tokyo" ? "84, 52, 48" : "46, 45, 42",
    alpha: style === "tokyo" ? 0.16 : 0.15,
    bleedPx: 1.3,
    layers: 4,
    iterations: 1,
    seed: seed + 13,
    wetRim: 0.06,
    fadeTopY: spireBaseY,
    fadeBottomY: botY + 2,
  });

  // Left & right concave outer leg structural lines (界画 with strong chisel contrast)
  const leftOuter: Point2D[] = [];
  const rightOuter: Point2D[] = [];
  const leftInner: Point2D[] = [];
  const rightInner: Point2D[] = [];
  const uSamples = 14;
  for (let i = 0; i <= uSamples; i += 1) {
    const u = i / uSamples;
    const hw = outerHalfW(u);
    const th = legThick(u);
    const py = yAtU(u);
    leftOuter.push([tx - hw, py]);
    rightOuter.push([tx + hw, py]);
    if (u <= 0.62) {
      leftInner.push([tx - Math.max(0.6, hw - th), py]);
      rightInner.push([tx + Math.max(0.6, hw - th), py]);
    }
  }

  const ribRgb = style === "tokyo" ? "38, 28, 26" : "24, 24, 22";
  paintRuledInkLine(ctx, leftOuter, {
    width: 1.25,
    alpha: 0.88,
    rgb: ribRgb,
    seed: seed + 21,
    breakChance: 0.15,
    fadeBelowY: botY - 8,
    jitter: 0.2,
  });
  paintRuledInkLine(ctx, rightOuter, {
    width: 0.98,
    alpha: 0.72,
    rgb: ribRgb,
    seed: seed + 23,
    breakChance: 0.25,
    fadeBelowY: botY - 8,
    jitter: 0.2,
  });
  paintRuledInkLine(ctx, leftInner, {
    width: 0.76,
    alpha: 0.7,
    rgb: ribRgb,
    seed: seed + 25,
    breakChance: 0.25,
    fadeBelowY: botY - 8,
    jitter: 0.18,
  });
  paintRuledInkLine(ctx, rightInner, {
    width: 0.66,
    alpha: 0.6,
    rgb: ribRgb,
    seed: seed + 27,
    breakChance: 0.3,
    fadeBelowY: botY - 8,
    jitter: 0.18,
  });

  // Grand Eiffel / Tokyo vaulted semicircular base arch (拱券)
  const archTopU = 0.27;
  const archSpanHW = outerHalfW(0.06) - legThick(0.06) * 0.65;
  const archBaseY = yAtU(0.06);
  const archCrownY = yAtU(archTopU);
  const archPts: Point2D[] = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12;
    const ang = Math.PI - t * Math.PI;
    archPts.push([
      tx + Math.cos(ang) * archSpanHW,
      archBaseY - Math.sin(ang) * (archBaseY - archCrownY),
    ]);
  }
  paintRuledInkLine(ctx, archPts, {
    width: 0.78,
    alpha: 0.66,
    rgb: ribRgb,
    seed: seed + 31,
    breakChance: 0.2,
    jitter: 0.18,
  });

  // Intricate diagonal X-truss latticework in legs, waist & upper shaft (0.48-0.65px calligraphic filigree)
  const drawCrossTruss = (
    x0L: number,
    x0R: number,
    y0: number,
    x1L: number,
    x1R: number,
    y1: number,
    rgbTruss: string,
    alphaTruss: number,
    trussSeed: number
  ) => {
    paintRuledInkLine(
      ctx,
      [
        [x0L, y0],
        [x1R, y1],
      ],
      {
        width: 0.52,
        alpha: alphaTruss,
        rgb: rgbTruss,
        seed: trussSeed,
        breakChance: 0.38,
        fadeBelowY: botY - 10,
        jitter: 0.16,
      }
    );
    paintRuledInkLine(
      ctx,
      [
        [x0R, y0],
        [x1L, y1],
      ],
      {
        width: 0.52,
        alpha: alphaTruss * 0.92,
        rgb: rgbTruss,
        seed: trussSeed + 7,
        breakChance: 0.38,
        fadeBelowY: botY - 10,
        jitter: 0.16,
      }
    );
  };

  // Lower flared leg bays (4 per leg)
  const bayUs1 = [0.05, 0.12, 0.19, 0.26, 0.32];
  for (let b = 0; b < bayUs1.length - 1; b += 1) {
    const u0 = bayUs1[b];
    const u1 = bayUs1[b + 1];
    const hw0 = outerHalfW(u0);
    const hw1 = outerHalfW(u1);
    const th0 = legThick(u0);
    const th1 = legThick(u1);
    const y0 = yAtU(u0);
    const y1 = yAtU(u1);
    drawCrossTruss(tx - hw0, tx - hw0 + th0, y0, tx - hw1, tx - hw1 + th1, y1, ribRgb, 0.44, seed + 100 + b * 11);
    drawCrossTruss(tx + hw0 - th0, tx + hw0, y0, tx + hw1 - th1, tx + hw1, y1, ribRgb, 0.4, seed + 200 + b * 11);
  }

  // Mid waist & upper shaft stacked X-lattice bays
  const accentTrussRgb = style === "tokyo" ? "148, 52, 42" : "34, 33, 31";
  const shaftBays = [0.36, 0.42, 0.48, 0.54, 0.6, 0.65, 0.71, 0.77, 0.83, 0.9];
  for (let b = 0; b < shaftBays.length - 1; b += 1) {
    const u0 = shaftBays[b];
    const u1 = shaftBays[b + 1];
    if (Math.abs(u0 - 0.6) < 0.015) continue;
    const hw0 = outerHalfW(u0);
    const hw1 = outerHalfW(u1);
    drawCrossTruss(
      tx - hw0,
      tx + hw0,
      yAtU(u0),
      tx - hw1,
      tx + hw1,
      yAtU(u1),
      accentTrussRgb,
      style === "tokyo" ? 0.58 : 0.52,
      seed + 300 + b * 13
    );
  }

  // Two tiered cantilevered observation galleries with dark under-eave shadow bands
  const drawGalleryDeck = (uDeck: number, padRatio: number, heightPx: number, deckSeed: number) => {
    const deckY = yAtU(uDeck);
    const hw = outerHalfW(uDeck) * padRatio + 1.8;
    paintWatercolorWash(
      ctx,
      [
        [tx - hw, deckY - heightPx * 0.55],
        [tx + hw, deckY - heightPx * 0.55],
        [tx + hw * 0.92, deckY + heightPx * 0.6],
        [tx - hw * 0.92, deckY + heightPx * 0.6],
      ],
      {
        rgb: "26, 25, 23",
        alpha: 0.68,
        bleedPx: 0.8,
        layers: 4,
        iterations: 1,
        seed: deckSeed,
        wetRim: 0.25,
      }
    );
    paintRuledInkLine(
      ctx,
      [
        [tx - hw - 1.2, deckY - heightPx * 0.55],
        [tx + hw + 1.2, deckY - heightPx * 0.55],
      ],
      { width: 0.82, alpha: 0.78, rgb: "22, 22, 20", seed: deckSeed + 5, breakChance: 0.1 }
    );
  };

  drawGalleryDeck(0.33, 1.12, 3.8, seed + 401);
  drawGalleryDeck(0.61, 1.18, 3.0, seed + 409);
  drawGalleryDeck(0.89, 1.35, 2.2, seed + 419);

  // Tapering Eiffel/Tokyo summit antenna needle dissolving faintly into upper sky
  paintRuledInkLine(
    ctx,
    [
      [tx, spireBaseY + 2],
      [tx, topY],
    ],
    {
      width: 0.85,
      alpha: 0.78,
      rgb: "24, 24, 22",
      seed: seed + 433,
      breakChance: 0.12,
      taperEnds: false,
      jitter: 0.14,
    }
  );

  // Rolling mist cloud belts softening lower city + base legs (藏露)
  paintWetCloudMist(ctx, tx - 26, botY - 8, 36, 9.5, seed + 501, {
    rgb: "252, 250, 246",
    alpha: 0.58,
  });
  paintWetCloudMist(ctx, tx + 6, botY - 4, 28, 8.0, seed + 509, {
    rgb: "252, 250, 246",
    alpha: 0.64,
  });

  // Foreground botanical framing
  if (style === "tokyo") {
    paintWatercolorSakuraSpray(ctx, w, h, seed + 601);
  } else {
    // Paris: slender autumn twig with 3 miniature 5-lobed Sumi-e maple leaves
    paintLoadedBrushStroke(
      ctx,
      [
        [w + 4, h * 0.74],
        [w * 0.87, h * 0.79],
        [w * 0.71, h * 0.83],
      ],
      { wid: 1.5, rgb: "42, 34, 32", alpha: 0.66, seed: seed + 611 }
    );
    paintWatercolorMapleLeaf(
      ctx,
      {
        x: w * 0.87,
        y: h * 0.79,
        angle: -2.5,
        length: 13.5,
        width: 12.5,
        alpha: 0.76,
        kind: "maple-cinnabar",
        lobes: 5,
        petioleLen: 3.5,
        squashX: 0.88,
        seed: seed + 621,
      },
      0.8
    );
    paintWatercolorMapleLeaf(
      ctx,
      {
        x: w * 0.79,
        y: h * 0.81,
        angle: -2.15,
        length: 11.5,
        width: 10.5,
        alpha: 0.72,
        kind: "maple-amber",
        lobes: 5,
        petioleLen: 3.0,
        squashX: 0.84,
        seed: seed + 629,
      },
      0.75
    );
    paintWatercolorMapleLeaf(
      ctx,
      {
        x: w * 0.71,
        y: h * 0.83,
        angle: -2.85,
        length: 10.5,
        width: 9.8,
        alpha: 0.68,
        kind: "ink-mid",
        lobes: 5,
        petioleLen: 2.8,
        squashX: 0.9,
        seed: seed + 637,
      },
      0.72
    );
  }
}

/**
 * 3. SHANGHAI — Misty Pudong watercolor skyline + Oriental Pearl + Huangpu river mist.
 */
function paintShanghaiScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorSkyline(ctx, w, 3123, botY, w * 0.44);
  const px = w * 0.78;
  const topY = h * 0.14;
  const ht = Math.max(78, botY - topY);

  // Tripod slant base & upper shafts in fine 界画
  paintRuledInkLine(ctx, [[px, topY], [px, topY + ht * 0.22]], { width: 0.95, alpha: 0.8, rgb: "24, 24, 22", seed: 11 });
  paintRuledInkLine(ctx, [[px - 4.2, botY], [px - 2.4, topY + ht * 0.24]], { width: 0.9, alpha: 0.68, rgb: "28, 28, 26", seed: 13, fadeBelowY: botY - 8 });
  paintRuledInkLine(ctx, [[px + 4.2, botY], [px + 2.4, topY + ht * 0.24]], { width: 0.9, alpha: 0.68, rgb: "28, 28, 26", seed: 15, fadeBelowY: botY - 8 });
  paintRuledInkLine(ctx, [[px - 14.5, botY], [px - 6, topY + ht * 0.67]], { width: 1.0, alpha: 0.62, rgb: "28, 28, 26", seed: 17, fadeBelowY: botY - 8 });
  paintRuledInkLine(ctx, [[px + 14.5, botY], [px + 6, topY + ht * 0.67]], { width: 1.0, alpha: 0.62, rgb: "28, 28, 26", seed: 19, fadeBelowY: botY - 8 });

  // Ink-wash spheres with crescent Xuan-paper light reserve
  for (const [ry, rr, spSeed] of [
    [topY + ht * 0.27, 3.6, 41],
    [topY + ht * 0.43, 5.6, 43],
    [topY + ht * 0.67, 8.4, 47],
  ] as [number, number, number][]) {
    const spherePoly: Point2D[] = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      spherePoly.push([px + Math.cos(a) * rr, ry + Math.sin(a) * rr]);
    }
    paintWatercolorWash(ctx, spherePoly, {
      rgb: "32, 31, 29",
      alpha: 0.56,
      bleedPx: 1.2,
      layers: 6,
      iterations: 1,
      seed: spSeed,
      wetRim: 0.35,
    });
    // Left paper highlight crescent (留白)
    ctx.fillStyle = "rgba(253, 251, 247, 0.72)";
    ctx.beginPath();
    ctx.arc(px - rr * 0.28, ry - rr * 0.25, rr * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }

  paintWetCloudMist(ctx, px - 12, botY - 6, 38, 8.5, 811, { alpha: 0.62 });
  paintWaterRipples(ctx, w * 0.5, w * 0.96, botY, 3129);
}

/**
 * 4. SINGAPORE — Wu Guanzhong Ink-Wash Marina Bay Sands (expressive wash volumes + curved lotus + mist).
 */
function paintSingaporeScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorMountains(ctx, w, h, 1038, botY - 4, 0.65);

  const bx = w * 0.77;
  const deckY = h * 0.41;

  // Triple MBS monolith towers: shadow wash on left flank fading rightward into light (zero vector boxes!)
  for (let i = 0; i < 3; i += 1) {
    const dx = (i - 1) * 14.5;
    const tx = bx + dx;
    // Slightly inward curving silhouette
    paintWatercolorWash(
      ctx,
      [
        [tx - 4.2, botY],
        [tx - 2.8, deckY + 2],
        [tx + 2.8, deckY + 2],
        [tx + 4.4, botY],
      ],
      {
        rgb: i === 1 ? "34, 33, 31" : "44, 43, 40",
        alpha: i === 1 ? 0.42 : 0.34,
        bleedPx: 1.3,
        layers: 6,
        iterations: 1,
        seed: 1100 + i * 23,
        wetRim: 0.22,
        fadeTopY: deckY,
        fadeBottomY: botY + 2,
      }
    );
    // Crisp dark ink edge along sunward-shadowed left spine + delicate interior 界画 curtain line
    paintRuledInkLine(
      ctx,
      [
        [tx - 2.8, deckY + 2],
        [tx - 3.9, botY - 2],
      ],
      { width: 0.85, alpha: 0.68, rgb: "24, 24, 22", seed: 1200 + i * 11, fadeBelowY: botY - 12 }
    );
    paintRuledInkLine(
      ctx,
      [
        [tx + 0.5, deckY + 4],
        [tx + 0.7, botY - 6],
      ],
      { width: 0.55, alpha: 0.32, rgb: "250, 248, 244", seed: 1210 + i * 11, breakChance: 0.4 }
    );
  }

  // Sweeping SkyPark cantilever hull crowning the 3 towers as an expressive loaded-brush curve
  paintLoadedBrushStroke(
    ctx,
    [
      [bx - 28, deckY + 3.5],
      [bx - 6, deckY + 0.5],
      [bx + 15, deckY - 2.5],
      [bx + 30, deckY - 6.0],
    ],
    {
      wid: 5.2,
      fun: (t) => 0.65 + 0.42 * Math.sin(t * Math.PI),
      rgb: "22, 22, 20",
      alpha: 0.84,
      noi: 0.3,
      tip: 0.45,
      dry: 0.25,
      seed: 1311,
    }
  );
  paintRuledInkLine(
    ctx,
    [
      [bx - 24, deckY - 1.5],
      [bx + 26, deckY - 8.2],
    ],
    { width: 0.55, alpha: 0.48, rgb: "26, 26, 24", seed: 1319, breakChance: 0.25 }
  );

  // Curved watercolor ArtScience lotus petals nestled gracefully by the left waterfront
  const lx = w * 0.56;
  for (const [ang, len, pIdx] of [
    [-0.56, 12.5, 0],
    [-0.22, 15.0, 1],
    [0.16, 15.0, 2],
    [0.52, 11.5, 3],
  ] as [number, number, number][]) {
    const tipX = lx + Math.sin(ang) * len;
    const tipY = botY - Math.cos(ang) * len;
    const midX = lx + Math.sin(ang) * (len * 0.55);
    const midY = botY - Math.cos(ang) * (len * 0.55);
    const perpX = Math.cos(ang) * 2.5;
    const perpY = Math.sin(ang) * 2.5;
    paintWatercolorWash(
      ctx,
      [
        [lx, botY],
        [midX - perpX, midY - perpY],
        [tipX, tipY],
        [midX + perpX, midY + perpY],
      ],
      {
        rgb: "42, 41, 38",
        alpha: 0.42,
        bleedPx: 0.9,
        layers: 5,
        iterations: 1,
        seed: 1410 + pIdx * 17,
        wetRim: 0.28,
        fadeTopY: tipY,
        fadeBottomY: botY,
      }
    );
  }

  // Expressive Supertree canopy mist + hyperbolic trunk filigree on right foreground
  const sx = w * 0.935;
  const sy = h * 0.58;
  paintWatercolorWash(
    ctx,
    [
      [sx - 10, sy + 2],
      [sx - 3, sy - 4],
      [sx + 5, sy - 3],
      [sx + 10, sy + 2],
      [sx + 2, sy + 6],
      [sx - 3, sy + 6],
    ],
    {
      rgb: "54, 62, 56",
      alpha: 0.34,
      bleedPx: 1.8,
      layers: 6,
      iterations: 2,
      seed: 1511,
      wetRim: 0.16,
    }
  );
  paintRuledInkLine(
    ctx,
    [
      [sx - 6, sy + 1],
      [sx - 1.5, sy + 9],
      [sx - 2.2, botY - 2],
    ],
    { width: 0.72, alpha: 0.56, rgb: "38, 37, 34", seed: 1521, fadeBelowY: botY - 8 }
  );
  paintRuledInkLine(
    ctx,
    [
      [sx + 6, sy + 1],
      [sx + 1.5, sy + 9],
      [sx + 2.2, botY - 2],
    ],
    { width: 0.68, alpha: 0.5, rgb: "38, 37, 34", seed: 1523, fadeBelowY: botY - 8 }
  );

  // Soft harbor morning cloud belt dissolving building footings + tranquil bay ripples
  paintWetCloudMist(ctx, bx, botY - 4, 46, 8.5, 1601, { alpha: 0.6 });
  paintWaterRipples(ctx, w * 0.48, w * 0.97, botY, 1611);
}

/**
 * 5. HONG KONG — Dramatic Victoria Peak washes + faceted Bank of China 界画 lines.
 */
function paintHongKongScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorMountains(ctx, w, h, 2231, botY, 0.95);
  const hx = w * 0.785;
  const topY = h * 0.19;

  paintWatercolorWash(
    ctx,
    [
      [hx - 11, botY],
      [hx - 11, h * 0.42],
      [hx, h * 0.3],
      [hx + 11, h * 0.42],
      [hx + 11, botY],
    ],
    {
      rgb: "28, 28, 26",
      alpha: 0.48,
      bleedPx: 1.5,
      layers: 6,
      iterations: 1,
      seed: 2241,
      wetRim: 0.2,
      fadeTopY: h * 0.3,
      fadeBottomY: botY,
    }
  );
  paintRuledInkLine(ctx, [[hx - 2, topY], [hx - 2, h * 0.31]], { width: 0.85, alpha: 0.74, rgb: "22, 22, 20", seed: 2251 });
  paintRuledInkLine(ctx, [[hx + 2, topY + 4], [hx + 2, h * 0.32]], { width: 0.85, alpha: 0.7, rgb: "22, 22, 20", seed: 2253 });
  paintRuledInkLine(ctx, [[hx - 11, h * 0.64], [hx + 11, h * 0.42]], { width: 0.75, alpha: 0.56, rgb: "250, 248, 244", seed: 2255 });
  paintRuledInkLine(ctx, [[hx + 11, h * 0.64], [hx - 11, h * 0.42]], { width: 0.75, alpha: 0.56, rgb: "250, 248, 244", seed: 2257 });

  paintWetCloudMist(ctx, hx - 8, botY - 6, 38, 8.5, 2261, { alpha: 0.58 });
  paintWaterRipples(ctx, w * 0.52, w * 0.96, botY, 2271);
}

/**
 * 6. BEIJING — Song/Ming double-eave flying pavilion (飞檐) + crimson timber + carved chop seal.
 */
function paintBeijingScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorMountains(ctx, w, h, 3991, botY - 4, 0.72);
  const cx = w * 0.78;

  // Upper flying-eave roof (sweeping curve)
  paintWatercolorWash(
    ctx,
    [
      [cx, h * 0.3],
      [cx + 15, h * 0.45],
      [cx, h * 0.465],
      [cx - 15, h * 0.45],
    ],
    {
      rgb: "24, 24, 22",
      alpha: 0.66,
      bleedPx: 1.4,
      layers: 6,
      iterations: 1,
      seed: 3995,
      wetRim: 0.3,
    }
  );
  paintLoadedBrushStroke(
    ctx,
    [
      [cx - 17, h * 0.445],
      [cx - 8, h * 0.46],
      [cx + 8, h * 0.46],
      [cx + 17, h * 0.445],
    ],
    { wid: 2.0, rgb: "20, 20, 18", alpha: 0.85, noi: 0.32, seed: 3999 }
  );

  // Lower double-eave sweep
  paintWatercolorWash(
    ctx,
    [
      [cx, h * 0.46],
      [cx + 22, h * 0.6],
      [cx, h * 0.62],
      [cx - 22, h * 0.6],
    ],
    {
      rgb: "26, 26, 24",
      alpha: 0.62,
      bleedPx: 1.5,
      layers: 6,
      iterations: 1,
      seed: 4003,
      wetRim: 0.28,
    }
  );
  paintLoadedBrushStroke(
    ctx,
    [
      [cx - 24, h * 0.595],
      [cx - 10, h * 0.615],
      [cx + 10, h * 0.615],
      [cx + 24, h * 0.595],
    ],
    { wid: 2.2, rgb: "20, 20, 18", alpha: 0.84, noi: 0.32, seed: 4007 }
  );

  // Subdued vermilion lacquer columns fading into terrace mist
  for (const dx of [-11, -3.5, 3.5, 11]) {
    paintRuledInkLine(
      ctx,
      [
        [cx + dx, h * 0.615],
        [cx + dx, botY - 2],
      ],
      { width: 1.3, alpha: 0.64, rgb: "138, 46, 36", seed: 4020 + dx, fadeBelowY: botY - 8 }
    );
  }
  paintWetCloudMist(ctx, cx, botY - 4, 34, 8, 4031, { alpha: 0.58 });
  paintArtisanSeal(ctx, w - 22, h * 0.36, 9, 4041);
}

/**
 * 7. FRANKFURT — Soft watercolor Main skyline & Gothic Dom spire filigree.
 */
function paintFrankfurtScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorSkyline(ctx, w, 5011, botY, w * 0.46);
  const fx = w * 0.77;

  paintWatercolorWash(
    ctx,
    [
      [fx - 9, botY],
      [fx - 9, h * 0.34],
      [fx + 9, h * 0.27],
      [fx + 9, botY],
    ],
    {
      rgb: "32, 31, 29",
      alpha: 0.42,
      bleedPx: 1.6,
      layers: 6,
      iterations: 1,
      seed: 5019,
      wetRim: 0.2,
      fadeTopY: h * 0.27,
      fadeBottomY: botY,
    }
  );
  paintRuledInkLine(ctx, [[fx + 1, h * 0.17], [fx + 1, h * 0.28]], {
    width: 0.85,
    alpha: 0.76,
    rgb: "22, 22, 20",
    seed: 5023,
  });
  paintWetCloudMist(ctx, fx - 4, botY - 5, 34, 8, 5031, { alpha: 0.58 });
  paintWaterRipples(ctx, w * 0.52, w * 0.96, botY, 5041);
}

/**
 * 8. US-WEST — Golden Gate twin towers in subdued vermilion-ink 界画 dissolving into Pacific fog.
 */
function paintUsWestScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorMountains(ctx, w, h, 4551, botY - 4, 0.78);
  const t1 = w * 0.63;
  const t2 = w * 0.88;
  const roadY = botY - h * 0.14;
  const topY = h * 0.25;

  for (const [idx, tx] of [t1, t2].entries()) {
    paintRuledInkLine(ctx, [[tx - 2.2, topY], [tx - 2.2, botY]], {
      width: 1.25,
      alpha: 0.76,
      rgb: "118, 48, 38",
      seed: 4560 + idx,
      fadeBelowY: botY - 12,
    });
    paintRuledInkLine(ctx, [[tx + 2.2, topY + 2], [tx + 2.2, botY]], {
      width: 1.15,
      alpha: 0.66,
      rgb: "118, 48, 38",
      seed: 4570 + idx,
      fadeBelowY: botY - 12,
    });
    paintRuledInkLine(ctx, [[tx - 3.4, topY + 9], [tx + 3.4, topY + 9]], {
      width: 1.0,
      alpha: 0.68,
      rgb: "118, 48, 38",
      seed: 4580 + idx,
    });
  }

  paintRuledInkLine(ctx, [[w * 0.45, roadY], [w * 0.97, roadY - 2]], {
    width: 1.35,
    alpha: 0.7,
    rgb: "42, 40, 38",
    seed: 4591,
  });
  paintLoadedBrushStroke(
    ctx,
    [
      [w * 0.48, roadY - 11],
      [t1, topY],
      [(t1 + t2) * 0.5, roadY - 8],
      [t2, topY + 2],
      [w * 0.97, roadY - 9],
    ],
    { wid: 1.05, rgb: "68, 44, 38", alpha: 0.68, noi: 0.25, seed: 4599 }
  );

  paintWetCloudMist(ctx, w * 0.74, botY - 10, 48, 11, 4611, { alpha: 0.64 });
  paintWaterRipples(ctx, w * 0.5, w * 0.96, botY, 4621);
}

/**
 * 9. SHANSHUI — Song misty mountains, lakeside pavilion, stone arch bridge & carved seal.
 */
function paintShanshuiScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  botY: number
): void {
  paintWatercolorMountains(ctx, w, h, 7788, botY - 2, 1.0);
  const px = w * 0.79;

  paintWatercolorWash(
    ctx,
    [
      [px, h * 0.37],
      [px + 16, h * 0.51],
      [px - 16, h * 0.51],
    ],
    {
      rgb: "24, 24, 22",
      alpha: 0.64,
      bleedPx: 1.3,
      layers: 5,
      iterations: 1,
      seed: 7791,
      wetRim: 0.28,
    }
  );
  paintRuledInkLine(ctx, [[px - 8.5, h * 0.51], [px - 8.5, botY - 9]], {
    width: 0.95,
    alpha: 0.68,
    rgb: "28, 28, 26",
    seed: 7793,
  });
  paintRuledInkLine(ctx, [[px + 8.5, h * 0.51], [px + 8.5, botY - 9]], {
    width: 0.95,
    alpha: 0.68,
    rgb: "28, 28, 26",
    seed: 7795,
  });
  paintLoadedBrushStroke(
    ctx,
    [
      [w * 0.48, botY - 3],
      [w * 0.58, botY - 12],
      [w * 0.67, botY - 4],
    ],
    { wid: 1.5, rgb: "32, 32, 30", alpha: 0.64, noi: 0.4, seed: 7799 }
  );

  paintWetCloudMist(ctx, px - 12, botY - 5, 36, 8, 7805, { alpha: 0.56 });
  paintWaterRipples(ctx, w * 0.5, w * 0.96, botY, 7811);
  paintArtisanSeal(ctx, w - 22, h * 0.34, 9, 7821);
}

/**
 * Custom Project Feature Architectural & Symbolic Sumi-e Paintings (kept above footer strip).
 */
function paintProjectArtStatic(
  ctx: CanvasRenderingContext2D,
  artKind: ProjectArtKind,
  w: number,
  h: number
): void {
  const safeBotY = h * 0.77;

  if (artKind === "gateway") {
    paintWatercolorMountains(ctx, w, h, 101, safeBotY, 0.84);
    // Expressive rainbow arch stone bridge (虹桥飞渡) spanning misty twin cliffs
    paintLoadedBrushStroke(
      ctx,
      [
        [w * 0.47, safeBotY - 2],
        [w * 0.61, h * 0.54],
        [w * 0.76, h * 0.5],
        [w * 0.94, safeBotY - 2],
      ],
      {
        wid: 4.8,
        fun: (t) => 0.72 + 0.38 * Math.sin(t * Math.PI),
        rgb: "24, 24, 22",
        alpha: 0.82,
        noi: 0.38,
        tip: 0.4,
        dry: 0.32,
        seed: 109,
      }
    );
    paintWetCloudMist(ctx, w * 0.71, safeBotY - 3, 42, 8.5, 117, { alpha: 0.6 });
    paintArtisanSeal(ctx, w - 22, h * 0.33, 9, 127);
  } else if (artKind === "mail") {
    paintWatercolorMountains(ctx, w, h, 202, safeBotY, 0.66);
    // Unfurling Xuan-paper scroll painted with translucent fold shadow + calligraphy line + seal
    paintWatercolorWash(
      ctx,
      [
        [w * 0.6, h * 0.52],
        [w * 0.9, h * 0.43],
        [w * 0.92, h * 0.64],
        [w * 0.58, h * 0.73],
      ],
      {
        rgb: "64, 62, 58",
        alpha: 0.22,
        bleedPx: 2.2,
        layers: 6,
        iterations: 2,
        seed: 211,
        wetRim: 0.3,
      }
    );
    paintRuledInkLine(
      ctx,
      [
        [w * 0.63, h * 0.55],
        [w * 0.86, h * 0.49],
      ],
      { width: 0.75, alpha: 0.45, rgb: "34, 34, 32", seed: 219, breakChance: 0.3 }
    );
    paintArtisanSeal(ctx, w * 0.81, h * 0.57, 9, 229);
  } else if (artKind === "lighthouse") {
    paintWatercolorMountains(ctx, w, h, 303, safeBotY - 4, 0.82);

    const lx = w * 0.785;
    const topY = h * 0.25;

    // Craggy coastal cliff rocks with axe-cut dry brushwork (斧劈皴)
    paintWatercolorWash(
      ctx,
      [
        [lx - 26, safeBotY + 4],
        [lx - 14, safeBotY - 14],
        [lx + 4, safeBotY - 18],
        [lx + 24, safeBotY - 8],
        [lx + 26, safeBotY + 4],
      ],
      {
        rgb: "30, 29, 27",
        alpha: 0.54,
        bleedPx: 2.6,
        layers: 8,
        iterations: 2,
        seed: 311,
        wetRim: 0.25,
        fadeTopY: safeBotY - 18,
        fadeBottomY: safeBotY + 3,
      }
    );
    paintLoadedBrushStroke(
      ctx,
      [
        [lx - 18, safeBotY - 6],
        [lx - 6, safeBotY - 13],
        [lx + 8, safeBotY - 14],
      ],
      { wid: 2.2, rgb: "22, 22, 20", alpha: 0.65, noi: 0.62, tip: 0.75, dry: 0.5, seed: 319 }
    );

    // Sculptural weathered stone lighthouse shaft (shaded right flank, Xuan-paper sunlit left!)
    const baseFootY = safeBotY - 11;
    paintWatercolorWash(
      ctx,
      [
        [lx - 7.5, baseFootY],
        [lx - 4.4, topY + 13],
        [lx + 4.4, topY + 13],
        [lx + 7.5, baseFootY],
      ],
      {
        rgb: "32, 31, 29",
        alpha: 0.44,
        bleedPx: 1.2,
        layers: 7,
        iterations: 1,
        seed: 331,
        wetRim: 0.16,
        fadeTopY: topY + 12,
        fadeBottomY: baseFootY + 2,
      }
    );

    // Sunward whitewash highlight along left stone face (反衬留白)
    paintLoadedBrushStroke(
      ctx,
      [
        [lx - 2.6, topY + 15],
        [lx - 4.8, baseFootY - 3],
      ],
      { wid: 2.8, rgb: "253, 251, 247", alpha: 0.52, noi: 0.35, dry: 0.45, seed: 337 }
    );

    // Shadowed ink contour & weathered horizontal masonry rings (界画)
    paintRuledInkLine(
      ctx,
      [
        [lx + 4.4, topY + 13],
        [lx + 7.4, baseFootY],
      ],
      { width: 0.95, alpha: 0.76, rgb: "22, 22, 20", seed: 341, fadeBelowY: baseFootY - 5 }
    );
    paintRuledInkLine(
      ctx,
      [
        [lx - 4.4, topY + 13],
        [lx - 7.4, baseFootY],
      ],
      { width: 0.72, alpha: 0.54, rgb: "28, 28, 26", seed: 343, breakChance: 0.35, fadeBelowY: baseFootY - 5 }
    );
    for (const uRing of [0.28, 0.54, 0.78]) {
      const ry = topY + 13 + (baseFootY - (topY + 13)) * uRing;
      const hw = 4.4 + uRing * 2.6;
      paintRuledInkLine(ctx, [[lx - hw * 0.85, ry], [lx + hw * 0.9, ry]], {
        width: 0.55,
        alpha: 0.42,
        rgb: "26, 26, 24",
        seed: 350 + Math.round(uRing * 100),
        breakChance: 0.3,
      });
    }

    // Iron watch-gallery balcony + lantern cupola + watercolor amber beacon haze
    paintRuledInkLine(ctx, [[lx - 6.8, topY + 13], [lx + 6.8, topY + 13]], {
      width: 1.35,
      alpha: 0.82,
      rgb: "20, 20, 18",
      seed: 361,
    });
    paintWatercolorWash(
      ctx,
      [
        [lx - 5.2, topY + 7],
        [lx, topY],
        [lx + 5.2, topY + 7],
      ],
      { rgb: "22, 22, 20", alpha: 0.78, bleedPx: 0.7, layers: 4, iterations: 1, seed: 367, wetRim: 0.25 }
    );
    paintWatercolorWash(
      ctx,
      [
        [lx - 11, topY + 6],
        [lx, topY - 4],
        [lx + 11, topY + 6],
        [lx + 7, topY + 16],
        [lx - 7, topY + 16],
      ],
      { rgb: "224, 158, 54", alpha: 0.28, bleedPx: 3.5, layers: 6, iterations: 2, seed: 373, wetRim: 0.04 }
    );

    // Coastal surf mist curling past cliff foot (藏露)
    paintWetCloudMist(ctx, lx - 8, safeBotY - 2, 34, 7.5, 379, { alpha: 0.62 });
  } else if (artKind === "mesh") {
    paintWatercolorMountains(ctx, w, h, 404, safeBotY, 0.88);
    const nodes: Point2D[] = [
      [w * 0.56, h * 0.56],
      [w * 0.71, h * 0.39],
      [w * 0.87, h * 0.48],
      [w * 0.78, h * 0.65],
    ];
    for (let i = 0; i < nodes.length - 1; i += 1) {
      paintRuledInkLine(ctx, [nodes[i], nodes[i + 1]], {
        width: 0.95,
        alpha: 0.58,
        rgb: "152, 114, 58",
        seed: 410 + i * 11,
      });
    }
    for (let idx = 0; idx < nodes.length; idx += 1) {
      const [nx, ny] = nodes[idx];
      paintRuledInkLine(ctx, [[nx, ny], [nx, safeBotY]], {
        width: 0.8,
        alpha: 0.45,
        rgb: "28, 28, 26",
        seed: 430 + idx,
        fadeBelowY: safeBotY - 8,
      });
      ctx.fillStyle = "rgba(186, 52, 38, 0.82)";
      ctx.beginPath();
      ctx.arc(nx, ny, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    paintWetCloudMist(ctx, w * 0.74, safeBotY - 4, 34, 7.5, 441, { alpha: 0.56 });
  } else if (artKind === "agents") {
    paintWatercolorMountains(ctx, w, h, 505, safeBotY, 0.75);
    const cx = w * 0.79;
    const cy = h * 0.51;
    paintWatercolorWash(
      ctx,
      [
        [cx - 8, safeBotY],
        [cx, h * 0.33],
        [cx + 8, safeBotY],
      ],
      {
        rgb: "28, 28, 26",
        alpha: 0.48,
        bleedPx: 1.5,
        layers: 6,
        iterations: 1,
        seed: 511,
        wetRim: 0.2,
        fadeTopY: h * 0.33,
        fadeBottomY: safeBotY,
      }
    );
    // Calligraphic orbital brush sweeps around spire
    paintLoadedBrushStroke(
      ctx,
      [
        [cx - 28, cy + 7],
        [cx - 8, cy - 11],
        [cx + 28, cy - 6],
        [cx + 6, cy + 12],
      ],
      { wid: 1.4, rgb: "38, 36, 34", alpha: 0.44, noi: 0.45, dry: 0.4, seed: 521 }
    );
    paintWetCloudMist(ctx, cx, safeBotY - 3, 30, 7, 529, { alpha: 0.56 });
  } else if (artKind === "companion") {
    paintWatercolorMountains(ctx, w, h, 606, safeBotY, 0.62);
    const gx = w * 0.77;
    const gy = h * 0.53;
    // Hand-painted Zen Enso brushstroke + miniature maple leaf accent
    const ensoPts: Point2D[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const a = Math.PI * 0.82 + (i / 16) * (Math.PI * 1.38);
      ensoPts.push([gx + Math.cos(a) * 20, gy + Math.sin(a) * 20]);
    }
    paintLoadedBrushStroke(ctx, ensoPts, {
      wid: 3.1,
      fun: (t) => 0.45 + 0.55 * Math.sin(t * Math.PI),
      rgb: "26, 25, 23",
      alpha: 0.74,
      noi: 0.42,
      tip: 0.35,
      dry: 0.55,
      seed: 617,
    });
    paintWatercolorMapleLeaf(
      ctx,
      {
        x: gx + 14,
        y: gy + 14,
        angle: -2.2,
        length: 12,
        width: 11,
        alpha: 0.78,
        kind: "maple-cinnabar",
        lobes: 5,
        petioleLen: 3,
        squashX: 0.9,
        seed: 627,
      },
      0.75
    );
  } else if (artKind === "studio") {
    paintWatercolorMountains(ctx, w, h, 707, safeBotY, 0.64);
    paintWatercolorWash(
      ctx,
      [
        [w * 0.62, h * 0.34],
        [w * 0.82, h * 0.34],
        [w * 0.82, h * 0.65],
        [w * 0.62, h * 0.65],
      ],
      {
        rgb: "42, 41, 38",
        alpha: 0.16,
        bleedPx: 2.0,
        layers: 5,
        iterations: 2,
        seed: 713,
        wetRim: 0.25,
      }
    );
    paintWatercolorWash(
      ctx,
      [
        [w * 0.72, h * 0.42],
        [w * 0.9, h * 0.42],
        [w * 0.9, h * 0.71],
        [w * 0.72, h * 0.71],
      ],
      {
        rgb: "28, 28, 26",
        alpha: 0.22,
        bleedPx: 2.0,
        layers: 5,
        iterations: 2,
        seed: 719,
        wetRim: 0.28,
      }
    );
    paintArtisanSeal(ctx, w * 0.86, h * 0.31, 9, 727);
  } else {
    // "vault"
    paintWatercolorMountains(ctx, w, h, 808, safeBotY, 0.88);
    paintLoadedBrushStroke(
      ctx,
      [
        [w * 0.48, safeBotY - 4],
        [w * 0.6, h * 0.61],
        [w * 0.72, h * 0.64],
        [w * 0.86, h * 0.35],
      ],
      { wid: 2.0, rgb: "24, 24, 22", alpha: 0.74, noi: 0.42, seed: 817 }
    );
    paintWatercolorWash(
      ctx,
      [
        [w * 0.81, safeBotY],
        [w * 0.86, h * 0.35],
        [w * 0.91, safeBotY],
      ],
      {
        rgb: "28, 28, 26",
        alpha: 0.42,
        bleedPx: 1.8,
        layers: 6,
        iterations: 1,
        seed: 823,
        wetRim: 0.22,
        fadeTopY: h * 0.35,
        fadeBottomY: safeBotY,
      }
    );
    paintArtisanSeal(ctx, w - 22, h * 0.3, 9, 829);
  }
}

/**
 * Bakes the static Sumi-e landmark or project miniature scene onto an offscreen canvas,
 * finished with subtle Xuan-paper mulberry fiber grain.
 */
export function bakeStaticSceneCanvas(
  spec: SumiCardSceneSpec,
  width: number,
  height: number,
  dpr = 1
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);

  if (spec.mode === "project") {
    paintProjectArtStatic(ctx, spec.artKind, width, height);
  } else {
    const botY = spec.mode === "hub" ? height * 0.74 : height * 0.88;
    switch (spec.landmark) {
      case "tokyo":
        paintLatticeIronTowerScene(ctx, width, height, botY, "tokyo");
        break;
      case "paris":
        paintLatticeIronTowerScene(ctx, width, height, botY, "paris");
        break;
      case "shanghai":
        paintShanghaiScene(ctx, width, height, botY);
        break;
      case "singapore":
        paintSingaporeScene(ctx, width, height, botY);
        break;
      case "hong-kong":
        paintHongKongScene(ctx, width, height, botY);
        break;
      case "beijing":
        paintBeijingScene(ctx, width, height, botY);
        break;
      case "frankfurt":
        paintFrankfurtScene(ctx, width, height, botY);
        break;
      case "us-west":
        paintUsWestScene(ctx, width, height, botY);
        break;
      case "shanshui":
      default:
        paintShanshuiScene(ctx, width, height, botY);
        break;
    }
  }

  // Unified Xuan-paper fiber & mineral tooth finish across every baked scene
  paintXuanPaperGrain(ctx, width, height, 0.55);

  return canvas;
}

/**
 * Composites lightweight 30 FPS atmospheric mist, ink rain, petals, or golden sparks.
 */
export function paintAnimatedSceneOverlay(
  ctx: CanvasRenderingContext2D,
  spec: SumiCardSceneSpec,
  width: number,
  height: number,
  timeSec: number
): void {
  if (spec.mode !== "project") {
    if (spec.landmark === "tokyo" || spec.landmark === "paris") {
      const isParis = spec.landmark === "paris";
      for (let i = 0; i < 4; i += 1) {
        const cycle = (timeSec * 0.13 + i * 0.25) % 1;
        const px =
          width * 0.94 -
          cycle * width * 0.42 +
          Math.sin(timeSec * 1.3 + i) * 6;
        const py = height * (0.42 + i * 0.08) + cycle * 26;
        const alpha = Math.sin(cycle * Math.PI) * 0.74;
        if (alpha <= 0.03) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(timeSec * 0.85 + i);
        ctx.fillStyle = isParis
          ? `rgba(178, 62, 42, ${alpha.toFixed(3)})`
          : `rgba(224, 150, 166, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(-2.6, 0);
        ctx.quadraticCurveTo(0, -2.2, 2.8, 0);
        ctx.quadraticCurveTo(0, 2.0, -2.6, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    if (spec.weatherKind === "rain") {
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i += 1) {
        const fall = (timeSec * (1.05 + (i % 3) * 0.18) + i * 0.17) % 1;
        const rx = width * (0.48 + ((i * 37) % 48) / 100) - fall * 9;
        const ry = height * 0.16 + fall * height * 0.66;
        const len = 8 + (i % 4) * 2.5;
        ctx.strokeStyle = `rgba(68, 72, 78, ${(0.18 + (i % 3) * 0.05).toFixed(2)})`;
        ctx.lineWidth = i % 2 === 0 ? 0.75 : 0.95;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.3, ry + len);
        ctx.stroke();
      }
    } else if (spec.weatherKind === "mist" || spec.weatherKind === "cloudy") {
      for (let m = 0; m < 2; m += 1) {
        const drift = Math.sin(timeSec * 0.32 + m * 2.1) * 12;
        const mx = width * (0.64 + m * 0.14) + drift;
        const my = height * (0.58 + m * 0.13);
        const g = ctx.createRadialGradient(mx, my, 2, mx, my, 36);
        g.addColorStop(0, "rgba(252, 250, 246, 0.34)");
        g.addColorStop(1, "rgba(252, 250, 246, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(mx, my, 36, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let d = 0; d < 4; d += 1) {
        const t = (timeSec * 0.18 + d * 0.25) % 1;
        const dx = width * (0.58 + d * 0.08) + Math.cos(timeSec + d) * 7;
        const dy = height * (0.72 - t * 0.38);
        const a = Math.sin(t * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(202, 138, 48, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (spec.artKind === "lighthouse") {
    const lx = width * 0.785;
    const ly = height * 0.25 + 8;
    const sweep = -0.35 + Math.sin(timeSec * 0.85) * 0.4;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(sweep);
    const beam = ctx.createLinearGradient(0, 0, -86, 0);
    beam.addColorStop(0, "rgba(224, 162, 58, 0.24)");
    beam.addColorStop(1, "rgba(224, 162, 58, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-86, -15);
    ctx.lineTo(-86, 15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (spec.artKind === "mail") {
    for (let g = 0; g < 3; g += 1) {
      const cycle = (timeSec * 0.12 + g * 0.18) % 1;
      const gx = width * 0.92 - cycle * width * 0.44;
      const gy = height * (0.32 + g * 0.08) - Math.sin(cycle * Math.PI) * 9;
      const flap = Math.sin(timeSec * 4.5 + g) * 2.0;
      const a = Math.sin(cycle * Math.PI) * 0.72;
      ctx.strokeStyle = `rgba(28, 28, 26, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(gx - 5, gy + flap);
      ctx.quadraticCurveTo(gx - 2, gy - 2, gx, gy);
      ctx.quadraticCurveTo(gx + 2, gy - 2, gx + 5, gy + flap);
      ctx.stroke();
    }
    return;
  }

  for (let s = 0; s < 5; s += 1) {
    const t = (timeSec * 0.32 + s * 0.2) % 1;
    const sx = width * (0.52 + t * 0.38);
    const sy = height * (0.68 - Math.sin(t * Math.PI) * 0.24);
    const a = Math.sin(t * Math.PI) * 0.76;
    ctx.fillStyle = `rgba(204, 142, 48, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.65, 0, Math.PI * 2);
    ctx.fill();
  }
}
