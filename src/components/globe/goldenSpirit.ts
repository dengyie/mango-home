/**
 * Autonomous Flowing Golden Spirit Particle Stream.
 *
 * Renders warm champagne-gold & honey-amber particle filaments orbiting gently
 * beside the lower-right side of the monochrome Sumi-e Earth, providing an
 * organic golden focal counterpoint.
 *
 * TODO(Phase 2 - Golden Cat):
 * 接入高精度三维金渐层猫目标点云 `targetPositions` 后，可通过着色器 `uMorphFactor`
 * 在「自由流动金色粒子流 ↔ 聚合成形金渐层猫 / 散化飘散」之间做无跳变平滑形变。
 */

export interface GoldenSpiritParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  speeds: Float32Array;
  count: number;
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

export function buildGoldenSpiritParticles(
  targetCount: number
): GoldenSpiritParticleData {
  const rng = mulberry32(20260730);
  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);
  const speeds = new Float32Array(targetCount);

  const deepAmber = [0.76, 0.46, 0.14];
  const warmGold = [0.91, 0.67, 0.27];
  const champagneMist = [0.96, 0.83, 0.52];
  const creamHighlight = [0.99, 0.94, 0.78];

  for (let i = 0; i < targetCount; i += 1) {
    // Organic Lissajous/ribbon stream sweeping from bottom-right up toward the Earth limb
    const t = i / targetCount;
    const strand = i % 3;
    const ribbonT = t * Math.PI * 2 + strand * 0.42;

    const spread = 0.04 + Math.pow(rng(), 1.3) * 0.22;
    const bx = 1.05 + Math.cos(ribbonT) * 0.38 - Math.sin(t * Math.PI) * 0.28;
    const by = -0.58 + (t - 0.3) * 0.92 + Math.sin(ribbonT * 1.5) * 0.16;
    const bz = 0.24 + Math.sin(ribbonT) * 0.28;

    positions[i * 3] = bx + (rng() - 0.5) * spread;
    positions[i * 3 + 1] = by + (rng() - 0.5) * spread;
    positions[i * 3 + 2] = bz + (rng() - 0.5) * spread * 0.8;

    const roll = rng();
    const rgb =
      roll < 0.22
        ? deepAmber
        : roll < 0.62
          ? warmGold
          : roll < 0.88
            ? champagneMist
            : creamHighlight;

    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];

    sizes[i] = roll > 0.86 ? 2.8 + rng() * 1.8 : 1.3 + rng() * 1.9;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.4 + rng() * 0.95;
  }

  return { positions, colors, sizes, phases, speeds, count: targetCount };
}
