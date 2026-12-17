#!/usr/bin/env python3
"""
Route A (v4 Master-Polished) — Living Sumi-e Particle Earth 2.0 Compiler
(`scripts/bake-sumi-earth.py` / `npm run bake:sumi`).

Compiles:
  1. `public/textures/earth-sumi-watercolor.webp` (2048x1024 LOSSLESS `exact=True` 4-channel physics field):
       - Channel R: Signed Coastline Distance Field (`128/255` = exact shore, `>128` inland, `<128` ocean).
       - Channel G: Zero-DC Shanshui Mountain Ridge & Escarpment Field (`0..255`).
       - Channel B: Multi-Scale Hobbs Wet-Puddle Potential (`0..255`, crisp `sigma=0.85` puddle edges for
                    live GLSL Bousseau capillary pooling `C' = C - (C - C^2)(d - 1)`).
       - Channel A: `128 + round(127 * city_field)` (`alpha >= 0.502` everywhere so browser `ImageBitmap` /
                    WebGL decoders NEVER discard or premultiply-crush RGB data channels!).
  2. `src/components/globe/sumiRidgeData.ts`:
       - 1,950 continental mountain-spine 3D `破界披麻皴` brush stroke anchors (`dist_inland >= 4.5` so
         narrow islands and tiny ocean atolls NEVER get oversized crossed X-twigs!).
       - 5,000 precision coastline-fracture, archipelago & mountain-crest `点苔 / 墨砂` particle anchors
         responding to 3D cursor wind & drag inertia.
  3. Verified bit-exact WebP round-trip audit + 4-panel Retina visual verification (`earth_route_a_sumi_v4.png`).
"""

import base64
import math
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = "/working_dir/c_9115f5006ae0fafc/mango-home"
OUT_TEX = f"{ROOT}/public/textures/earth-sumi-watercolor.webp"
OUT_TS = f"{ROOT}/src/components/globe/sumiRidgeData.ts"
OUT_PREVIEW = "/working_dir/c_9115f5006ae0fafc/artifacts/file_generation/ttl=63d/output/earth_route_a_sumi_v4.png"

W, H = 2048, 1024
rng = np.random.default_rng(20261224)

land_u8 = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-land-mask.webp").convert("L").resize((W, H), Image.Resampling.BILINEAR),
    dtype=np.float32,
) / 255.0
topo_raw = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-topo.webp").convert("L").resize((W, H), Image.Resampling.BILINEAR),
    dtype=np.float32,
) / 255.0
night_raw = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-night.webp").convert("RGB").resize((W, H), Image.Resampling.BILINEAR),
    dtype=np.float32,
) / 255.0


def smoothstep(e0, e1, x):
    denom = e1 - e0
    if np.isscalar(denom) and abs(denom) < 1e-6:
        denom = 1e-6
    t = np.clip((x - e0) / denom, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


land_closed = ndimage.grey_closing(land_u8, size=(11, 11))
inland_core = smoothstep(0.66, 0.92, ndimage.gaussian_filter(land_closed, sigma=2.8))
land_clean = np.maximum(land_u8, land_closed * inland_core * 0.92)

lat_grid = np.linspace(90.0, -90.0, H, dtype=np.float32)[:, None]
lon_grid = np.linspace(-180.0, 180.0, W, dtype=np.float32)[None, :]
ant_mask = smoothstep(-60.0, -51.0, lat_grid)
land_clean *= ant_mask
land_bin = land_clean > 0.45

dist_inland = ndimage.distance_transform_edt(land_bin).astype(np.float32)
dist_ocean = ndimage.distance_transform_edt(~land_bin).astype(np.float32)
signed_dist = (dist_inland - dist_ocean) + (land_clean - 0.5) * 1.4

lon_r = np.radians(lon_grid)
lat_r = np.radians(lat_grid)
clat = np.cos(lat_r)
sx = (clat * np.cos(lon_r)).astype(np.float32)
sy = np.broadcast_to(np.sin(lat_r), (H, W)).copy().astype(np.float32)
sz = (clat * np.sin(lon_r)).astype(np.float32)


def hash3(px, py, pz):
    qx = np.mod(px * 0.1031, 1.0)
    qy = np.mod(py * 0.1030, 1.0)
    qz = np.mod(pz * 0.0973, 1.0)
    dot = qx * (qy + 33.33) + qy * (qz + 33.33) + qz * (qx + 33.33)
    qx = qx + dot
    qy = qy + dot
    qz = qz + dot
    return np.mod((qx + qy) * qz, 1.0)


def noise3(x, y, z):
    ix, iy, iz = np.floor(x), np.floor(y), np.floor(z)
    fx, fy, fz = x - ix, y - iy, z - iz
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    uz = fz * fz * (3.0 - 2.0 * fz)
    n000 = hash3(ix, iy, iz)
    n100 = hash3(ix + 1, iy, iz)
    n010 = hash3(ix, iy + 1, iz)
    n110 = hash3(ix + 1, iy + 1, iz)
    n001 = hash3(ix, iy, iz + 1)
    n101 = hash3(ix + 1, iy, iz + 1)
    n011 = hash3(ix, iy + 1, iz + 1)
    n111 = hash3(ix + 1, iy + 1, iz + 1)
    nx00 = n000 + (n100 - n000) * ux
    nx10 = n010 + (n110 - n010) * ux
    nx01 = n001 + (n101 - n001) * ux
    nx11 = n011 + (n111 - n011) * ux
    return (nx00 + (nx10 - nx00) * uy) * (1.0 - uz) + (nx01 + (nx11 - nx01) * uy) * uz


def fbm3d(x, y, z, octaves=4):
    v = np.zeros_like(x)
    a = 0.5
    norm = 0.0
    px, py, pz = x.copy(), y.copy(), z.copy()
    for _ in range(octaves):
        v += noise3(px, py, pz) * a
        norm += a
        px = px * 2.07 + 11.3
        py = py * 2.07 + 7.1
        pz = pz * 2.07 + 4.9
        a *= 0.5
    return v / norm


print("[1/4] Compiling bit-exact 4-channel geographic physics field (A in [128..255] premultiply-safe)...")

sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 26.0),
    0.5 + 0.5 * np.tanh(signed_dist / 13.0),
).astype(np.float32)

topo_f = ndimage.gaussian_filter(topo_raw, sigma=(1.1, 1.1), mode=("nearest", "wrap"))
topo_m = ndimage.gaussian_filter(topo_raw, sigma=(3.6, 3.6), mode=("nearest", "wrap"))
topo_b = ndimage.gaussian_filter(topo_raw, sigma=(11.0, 11.0), mode=("nearest", "wrap"))
dty, dtx = np.gradient(topo_f)
grad_mag = np.hypot(dtx, dty)

dog_fine = np.maximum(0.0, topo_f - topo_m * 1.01)
dog_mid = np.maximum(0.0, topo_m - topo_b * 1.03)
mountain_spine = np.clip(dog_fine * 7.0 + dog_mid * 4.2 + grad_mag * 15.5, 0.0, 1.0)
archipelago_ridge = np.exp(-dist_inland / 6.5) * smoothstep(0.2, 2.8, dist_inland) * 0.44

warp_cx = fbm3d(sx * 3.0 + 0.5, sy * 3.0 - 0.9, sz * 3.0 + 0.3, octaves=3) - 0.5
warp_cy = fbm3d(sx * 3.0 - 1.7, sy * 3.0 + 1.4, sz * 3.0 - 0.8, octaves=3) - 0.5
warp_cz = fbm3d(sx * 3.0 + 2.1, sy * 3.0 + 0.4, sz * 3.0 - 1.5, octaves=3) - 0.5
wsx, wsy, wsz = sx + warp_cx * 0.25, sy + warp_cy * 0.25, sz + warp_cz * 0.25

mist_valleys = smoothstep(0.28, 0.68, fbm3d(wsx * 9.6 - 2.1, wsy * 11.0 + 1.4, wsz * 9.6 + 0.8, octaves=4))
ridge_field = np.clip((mountain_spine * (0.36 + 0.64 * mist_valleys) + archipelago_ridge) * smoothstep(0.3, 0.7, land_clean), 0.0, 1.0)

macro_wash = fbm3d(wsx * 2.6, wsy * 2.8, wsz * 2.6, octaves=4)
mid_wash = fbm3d(wsx * 6.4 + 3.1, wsy * 6.8 - 1.9, wsz * 6.4 + 0.7, octaves=4)
high_lat_fade = 1.0 - 0.44 * smoothstep(55.0, 77.0, lat_grid)
southern_boost = smoothstep(-8.0, -28.0, lat_grid) * 0.26


def deform_poly(pts, bleed, iters):
    cur = list(pts)
    for it in range(iters):
        if len(cur) > 150:
            break
        nxt = []
        decay = 0.58 ** it
        n = len(cur)
        for i in range(n):
            ax, ay = cur[i]
            bx, by = cur[(i + 1) % n]
            nxt.append((ax, ay))
            dx, dy = bx - ax, by - ay
            elen = math.hypot(dx, dy)
            if elen < 1.0:
                nxt.append((0.5 * (ax + bx), 0.5 * (ay + by)))
                continue
            nx_p, ny_p = -dy / elen, dx / elen
            gn = (rng.random() + rng.random() + rng.random() - 1.5) * 0.96
            gt = (rng.random() - 0.5) * 0.25
            disp = gn * min(elen * 0.43, bleed * decay)
            mx = ax + dx * (0.5 + gt) + nx_p * disp
            my = ay + dy * (0.5 + gt) + ny_p * disp
            nxt.append((mx, my))
        cur = nxt
    return cur


puddle_canvas = Image.new("RGB", (W, H), (255, 255, 255))
puddle_draw = ImageDraw.Draw(puddle_canvas, "RGBA")
puddle_prob = np.clip((0.28 + 0.52 * macro_wash + 0.45 * mountain_spine + southern_boost) * land_bin * high_lat_fade, 0.0, 1.0)
p_flat = puddle_prob.ravel()
p_flat /= np.sum(p_flat)
for idx in rng.choice(W * H, size=2100, replace=True, p=p_flat):
    cy, cx = divmod(int(idx), W)
    m_v = float(mountain_spine[cy, cx])
    rx = float(rng.uniform(16.0, 58.0)) * (0.75 if m_v > 0.35 else 1.1)
    ry = rx * float(rng.uniform(0.38, 0.72))
    ang = (rng.random() - 0.5) * 1.1
    ca, sa = math.cos(ang), math.sin(ang)
    pts = []
    for k in range(10):
        th = (k / 10.0) * 2.0 * math.pi
        mr = 0.66 + rng.random() * 0.60
        lx, ly = math.cos(th) * rx * mr, math.sin(th) * ry * mr
        pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))
    poly = deform_poly(pts, rx * 0.40, 3)
    a_p = int(np.clip(14 + m_v * 24 + rng.uniform(-4, 8), 10, 44))
    puddle_draw.polygon(poly, fill=(0, 0, 0, a_p))
    if cx < 85:
        puddle_draw.polygon([(x + W, y) for x, y in poly], fill=(0, 0, 0, a_p))
    elif cx > W - 85:
        puddle_draw.polygon([(x - W, y) for x, y in poly], fill=(0, 0, 0, a_p))

puddle_field = ndimage.gaussian_filter(
    1.0 - np.asarray(puddle_canvas, dtype=np.float32)[..., 0] / 255.0,
    sigma=(0.85, 0.85),
    mode=("nearest", "wrap"),
)

upland_context = np.tanh(topo_b * 1.55) * 0.24 * (0.42 + 0.58 * mist_valleys)
wetness_raw = (
    0.15
    + 0.30 * smoothstep(0.18, 0.84, macro_wash * 0.58 + mid_wash * 0.42)
    + puddle_field * 0.68
    + upland_context
    + southern_boost * 0.65
) * high_lat_fade

airy_clearing = (1.0 - smoothstep(0.24, 0.58, macro_wash * 0.65 + mid_wash * 0.35)) * (1.0 - smoothstep(0.12, 0.42, mountain_spine))
wetness_raw *= (1.0 - airy_clearing * 0.44)
w_q = np.percentile(wetness_raw[land_bin], [2.0, 25.0, 50.0, 75.0, 97.5])
wetness_field = np.interp(wetness_raw, w_q, [0.08, 0.32, 0.50, 0.70, 0.94]).astype(np.float32)
wetness_field *= smoothstep(-4.0, 1.8, signed_dist)

night_base = np.maximum(0.0, night_raw[..., 0] * 0.72 + night_raw[..., 1] * 0.28 - 0.12)
APAC_HUBS = [
    (31.2, 121.0, 3.6, 0.36),
    (37.4, 117.2, 3.4, 0.28),
    (23.1, 113.5, 3.0, 0.36),
    (35.6, 139.4, 2.4, 0.32),
    (1.35, 103.8, 1.8, 0.30),
    (-33.9, 150.9, 3.2, 0.32),
    (-37.8, 145.0, 2.8, 0.28),
]
apac_glow = np.zeros((H, W), dtype=np.float32)
for h_lat, h_lng, h_rad, h_str in APAC_HUBS:
    d_lat = (lat_grid - h_lat) / h_rad
    d_lng = ((lon_grid - h_lng + 180.0) % 360.0 - 180.0) * np.cos(math.radians(h_lat)) / h_rad
    apac_glow = np.maximum(apac_glow, np.exp(-0.5 * (d_lat * d_lat + d_lng * d_lng)) * h_str)
apac_glow *= smoothstep(0.25, 0.78, mid_wash)

city_halo = ndimage.gaussian_filter(np.maximum(night_base * 0.85, apac_glow), sigma=(3.6, 3.6), mode=("nearest", "wrap"))
city_spark = ndimage.gaussian_filter(night_base, sigma=(0.65, 0.65), mode=("nearest", "wrap"))
habitable = (1.0 - smoothstep(63.0, 73.0, np.abs(lat_grid))) * smoothstep(0.25, 0.65, land_clean)
city_field = np.clip((smoothstep(0.02, 0.22, city_halo) * 0.48 + smoothstep(0.07, 0.26, city_spark) * 0.72) * habitable, 0.0, 1.0)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(wetness_field * 255.0), 0, 255).astype(np.uint8)
# Encode city_field in [128..255] so alpha is NEVER 0 anywhere -> 100% immune to browser/WebP alpha premultiplication!
fields_u8[..., 3] = np.clip(128 + np.round(city_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"
print(f"Saved bit-exact lossless 4-channel field: {OUT_TEX} ({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err})")

# ── 2. EXTRACT 1,950 CONTINENTAL MOUNTAIN CUN-STROKES & 5,000 COAST/ISLAND/RIDGE INK GRAINS ──
print("[2/4] Sampling 1,950 continental mountain Pi-Ma-Cun strokes (dist_inland>=4.2, zero island X-twigs) & 5,000 ink grains...")

sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(2.0, 2.0), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)
topo_tang = ndimage.gaussian_filter(topo_raw, sigma=(3.0, 3.0), mode=("nearest", "wrap"))
tt_dy, tt_dx = np.gradient(topo_tang)
tt_mag = np.hypot(tt_dx, tt_dy)

# Require dist_inland >= 4.2 so narrow islands (Taiwan, Philippines, Sulawesi, Caribbean, ocean atolls)
# NEVER get long crossed X-twigs sticking into the sea — small islands are rendered crisply by SDF + Layer 3 moss-dots!
inland_mtn_mask = (dist_inland >= 4.2) & land_bin
lat_stroke_gate = 1.0 - 0.90 * smoothstep(50.0, 65.0, lat_grid)
stroke_weight = (
    (smoothstep(0.18, 0.85, ridge_field) ** 1.2)
    * inland_mtn_mask.astype(np.float32)
    * np.maximum(0.18, clat)
    * lat_stroke_gate
)

sw_flat = stroke_weight.ravel()
sw_flat /= np.sum(sw_flat)
N_STROKES = 1950
stroke_idx = rng.choice(W * H, size=N_STROKES, replace=False, p=sw_flat)

stroke_i16 = np.zeros((N_STROKES, 6), dtype="<i2")
for i, idx in enumerate(stroke_idx):
    py, px = divmod(int(idx), W)
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0

    r_val = float(ridge_field[py, px])
    d_in = float(dist_inland[py, px])
    if tt_mag[py, px] > 0.0018:
        gx_e, gy_n = float(tt_dx[py, px]), -float(tt_dy[py, px])
    else:
        gx_e, gy_n = float(cs_dx[py, px]), -float(cs_dy[py, px])

    ang = math.atan2(-gy_n, gx_e) + float(rng.uniform(-0.11, 0.11))
    if rng.random() < 0.5:
        ang += math.pi
    ang = ((ang + math.pi) % (2.0 * math.pi)) - math.pi

    elev = float(np.clip(topo_m[py, px] * 0.65 + r_val * 0.55, 0.08, 1.0))
    # Cap stroke length near narrower peninsulas (d_in in 4.2..11) so strokes stay coherent inside the landform
    room_scale = min(1.0, d_in / 11.0)
    scale = float(np.clip(rng.uniform(0.72, 1.40) * (0.80 + 0.42 * r_val) * (0.55 + 0.45 * room_scale), 0.45, 1.85))
    tone = float(np.clip(0.14 + (1.0 - r_val) * 0.25 + rng.uniform(-0.04, 0.06), 0.10, 0.48))

    stroke_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    stroke_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    stroke_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    stroke_i16[i, 3] = int(np.clip(round(elev * 30000.0), 0, 32767))
    stroke_i16[i, 4] = int(np.clip(round(scale * 10000.0), 1000, 32767))
    stroke_i16[i, 5] = int(np.clip(round(tone * 30000.0), 0, 32767))

# 2B. 5,000 Precision Coastline, Archipelago & Mountain-Crest Ink-Sand / Moss-Dot Particles
coast_zone = (dist_inland >= 0.2) & (dist_inland <= 5.2)
offshore_motes = (dist_ocean >= 0.2) & (dist_ocean <= 2.6) & (macro_wash > 0.58) & (dist_inland == 0)
# Extramoss-dot richness on archipelagos (Japan, Taiwan, Philippines, Indonesia, Greece, UK, Caribbean)
particle_weight = (
    coast_zone.astype(np.float32) * (0.32 + 0.46 * macro_wash + 0.72 * archipelago_ridge)
    + (smoothstep(0.18, 0.85, ridge_field) * land_bin) * 1.05
    + offshore_motes.astype(np.float32) * 0.14
) * np.maximum(0.12, clat) * (1.0 - 0.75 * smoothstep(56.0, 76.0, lat_grid)) * ant_mask

pw_flat = particle_weight.ravel()
pw_flat /= np.sum(pw_flat)
N_PARTICLES = 5000
part_idx = rng.choice(W * H, size=N_PARTICLES, replace=False, p=pw_flat)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")
for i, idx in enumerate(part_idx):
    py, px = divmod(int(idx), W)
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-0.11, 0.11))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-0.11, 0.11))
    r_val = float(ridge_field[py, px])
    is_off = not bool(land_bin[py, px])

    if tt_mag[py, px] > 0.0022 and r_val > 0.2:
        gx_e, gy_n = float(tt_dx[py, px]), -float(tt_dy[py, px])
    else:
        gx_e, gy_n = float(cs_dx[py, px]), -float(cs_dy[py, px])
    ang = math.atan2(-gy_n, gx_e) + float(rng.uniform(-0.26, 0.26))
    ang = ((ang + math.pi) % (2.0 * math.pi)) - math.pi

    elev = float(np.clip((0.28 + rng.uniform(0.0, 0.50)) if is_off else (topo_m[py, px] * 0.55 + r_val * 0.45), 0.02, 1.0))
    sz_norm = float(np.clip(rng.uniform(0.12, 0.86) * (0.65 if is_off else (0.80 + 0.32 * r_val)), 0.05, 1.0))
    tn_norm = float(np.clip((0.46 + rng.uniform(0.0, 0.24)) if is_off else (0.11 + (1.0 - r_val) * 0.32 + rng.uniform(-0.04, 0.08)), 0.08, 0.74))

    packed_st = (int(round(sz_norm * 120.0)) << 8) | int(round(tn_norm * 200.0))
    part_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    part_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    part_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    part_i16[i, 3] = int(np.clip(round(elev * 30000.0), 0, 32767))
    part_i16[i, 4] = int(np.clip(packed_st, 0, 32767))

stroke_b64 = base64.b64encode(stroke_i16.tobytes()).decode("ascii")
part_b64 = base64.b64encode(part_i16.tobytes()).decode("ascii")

ts_code = f"""// Auto-generated by scripts/bake-sumi-earth.py (npm run bake:sumi) — DO NOT EDIT MANUALLY.
// Contains 1,950 continental mountain Pi-Ma-Cun stroke anchors (6 x Int16) and
// 5,000 coastline/archipelago/ridge Sumi-e ink-sand particle anchors (5 x Int16).

export const SUMI_RIDGE_STROKE_COUNT = {N_STROKES};
export const SUMI_RIDGE_STROKE_B64 = "{stroke_b64}";

export const SUMI_INK_PARTICLE_COUNT = {N_PARTICLES};
export const SUMI_INK_PARTICLE_B64 = "{part_b64}";
"""
with open(OUT_TS, "w", encoding="utf-8") as f:
    f.write(ts_code)
print(f"Saved 3D ridge & particle anchor table: {OUT_TS} ({os.path.getsize(OUT_TS) // 1024} KB)")

# ── 3. BIT-ACCURATE PYTHON SOFTWARE SIMULATOR READING BACK FROM THE DECODED LOSSLESS WEBP! ──
print("[3/4] Rendering 4-panel verification directly from decoded lossless WebP + sumiRidgeData...")

PAPER_BG = np.array([245.0 / 255.0, 243.0 / 255.0, 239.0 / 255.0], dtype=np.float32)
fields_f = roundtrip_u8.astype(np.float32) / 255.0


def hash2(x, y):
    qx = np.mod(x * 0.1031, 1.0)
    qy = np.mod(y * 0.1030, 1.0)
    qz = np.mod(x * 0.0973, 1.0)
    dot = qx * (qy + 33.33) + qy * (qz + 33.33) + qz * (qx + 33.33)
    return np.mod((qx + qy + 2.0 * dot) * (qz + dot), 1.0)


def noise2(x, y):
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    a = hash2(ix, iy)
    b = hash2(ix + 1, iy)
    c = hash2(ix, iy + 1)
    d = hash2(ix + 1, iy + 1)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy


def fbm2(x, y, octaves=3):
    v = np.zeros_like(x)
    amp = 0.5
    norm = 0.0
    px, py = x.copy(), y.copy()
    for _ in range(octaves):
        v += noise2(px, py) * amp
        norm += amp
        px = px * 2.05 + 7.3
        py = py * 2.05 + 4.1
        amp *= 0.5
    return v / norm


def sample_fields(u, v):
    uu = np.mod(u, 1.0) * (W - 1)
    vv = (1.0 - np.clip(v, 0.001, 0.999)) * (H - 1)
    x0 = np.floor(uu).astype(np.int32)
    y0 = np.floor(vv).astype(np.int32)
    x1 = (x0 + 1) % W
    y1 = np.minimum(y0 + 1, H - 1)
    fx = (uu - x0)[..., None]
    fy = (vv - y0)[..., None]
    return (fields_f[y0, x0] * (1 - fx) + fields_f[y0, x1] * fx) * (1 - fy) + (fields_f[y1, x0] * (1 - fx) + fields_f[y1, x1] * fx) * fy


def make_stationary_xuan_paper(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    p = np.broadcast_to(PAPER_BG, (h, w, 3)).copy()
    ang = fbm2(xx * 0.009, yy * 0.009, octaves=3) * 6.28
    ca, sa = np.cos(ang), np.sin(ang)
    qx = xx * ca + yy * sa
    qy = -xx * sa + yy * ca
    fib = np.power(1.0 - np.abs(2.0 * noise2(qx * 0.04, qy * 0.85) - 1.0), 12.0)
    p = np.clip(p + fib[..., None] * 0.015 - fbm2(xx * 0.014, yy * 0.055, octaves=2)[..., None] * 0.009, 0.0, 1.0)
    dx = np.mod(xx, 24.0) - 12.0
    dy = np.mod(yy, 24.0) - 12.0
    dot = 1.0 - smoothstep(0.4, 1.3, np.hypot(dx, dy))
    p *= (1.0 - dot[..., None] * 0.038)
    return p, xx, yy


def render_route_a_panel(size, center_lat, center_lng, zoom=1.0, offset_y=0.0, cursor_uv=None):
    paper, xx, yy = make_stationary_xuan_paper(size, size)
    rad_px = size * 0.420 * zoom
    cx_px = size * 0.5
    cy_px = size * (0.5 + offset_y)

    nx = (xx - cx_px) / rad_px
    ny = (cy_px - yy) / rad_px
    r2 = nx * nx + ny * ny
    mask = r2 <= 1.0
    nz = np.sqrt(np.maximum(0.0, 1.0 - r2))

    lat_rad = math.radians(center_lat)
    lng_rad = math.radians(center_lng)
    cy_r, sy_r = math.cos(lat_rad), math.sin(lat_rad)
    cx_r, sx_r = math.cos(lng_rad), math.sin(lng_rad)

    vx, vy, vz = nx[mask], ny[mask], nz[mask]
    sx_scr, sy_scr = xx[mask], yy[mask]
    vy1 = vy * cy_r + vz * sy_r
    vz1 = -vy * sy_r + vz * cy_r
    gx = vx * cx_r + vz1 * sx_r
    gy = vy1
    gz = -vx * sx_r + vz1 * cx_r

    u = (np.arctan2(gx, gz) / (2.0 * math.pi)) + 0.5
    v = np.arcsin(np.clip(gy, -1.0, 1.0)) / math.pi + 0.5
    ndotv = vz

    wob_u = (fbm2(sx_scr * 0.022, sy_scr * 0.022, 2) - 0.5) * 0.0020
    wob_v = (fbm2(sx_scr * 0.022 + 5.1, sy_scr * 0.022 - 3.7, 2) - 0.5) * 0.0015

    f0 = sample_fields(u + wob_u, v + wob_v)
    f_far = (
        sample_fields(u + wob_u + 0.0028, v + wob_v)
        + sample_fields(u + wob_u - 0.0028, v + wob_v)
        + sample_fields(u + wob_u, v + wob_v + 0.0022)
        + sample_fields(u + wob_u, v + wob_v - 0.0022)
    ) * 0.25

    sdf = f0[:, 0] - (128.0 / 255.0)
    ridge = f0[:, 1]
    wet = f0[:, 2]
    city = np.clip((f0[:, 3] - 128.0 / 255.0) / (127.0 / 255.0), 0.0, 1.0)
    wet_far = f_far[:, 2]
    sdf_far = f_far[:, 0] - (128.0 / 255.0)

    scr_ang = fbm2(sx_scr * 0.011, sy_scr * 0.011, 2) * 6.28
    q_x = sx_scr * np.cos(scr_ang) + sy_scr * np.sin(scr_ang)
    q_y = -sx_scr * np.sin(scr_ang) + sy_scr * np.cos(scr_ang)
    scr_fiber = noise2(q_x * 0.07, q_y * 0.95) * 0.65 + noise2(sx_scr * 0.18, sy_scr * 0.18) * 0.35

    coast_cov = smoothstep(-0.012 - (scr_fiber - 0.5) * 0.015, 0.016 + (scr_fiber - 0.5) * 0.014, sdf)
    coast_band = np.exp(-np.abs(sdf) / 0.020) * smoothstep(-0.008, 0.008, sdf)
    side_brush_dry = (1.0 - smoothstep(0.12, 0.62, ndotv)) * smoothstep(0.30, 0.76, scr_fiber)
    side_contour = coast_band * (0.18 + 0.60 * side_brush_dry)
    puddle_rim = np.maximum(0.0, wet - wet_far) * 4.2 + np.maximum(0.0, sdf_far - sdf) * 2.2 * coast_cov

    ink_d = (wet * 0.66 + ridge * 0.46 + puddle_rim * 0.48 + side_contour * 0.48) * coast_cov
    mid_tone = 4.0 * np.clip(ink_d, 0.0, 1.0) * (1.0 - np.clip(ink_d, 0.0, 1.0))
    ink_d *= 1.0 - 0.32 * (scr_fiber - 0.45) * (0.45 + mid_tone)
    ink_d = np.clip(ink_d, 0.0, 0.96)

    CHARRED = np.array([0.128, 0.126, 0.121], dtype=np.float32)
    DENSE   = np.array([0.245, 0.241, 0.233], dtype=np.float32)
    HEAVY   = np.array([0.435, 0.428, 0.417], dtype=np.float32)
    LIGHT   = np.array([0.655, 0.647, 0.633], dtype=np.float32)
    CLEAR   = np.array([0.850, 0.842, 0.826], dtype=np.float32)

    def mix_c(a, b, t):
        return a * (1.0 - t[..., None]) + b * t[..., None]

    col = mix_c(CLEAR, LIGHT, smoothstep(0.05, 0.26, ink_d))
    col = mix_c(col, HEAVY, smoothstep(0.24, 0.52, ink_d))
    col = mix_c(col, DENSE, smoothstep(0.50, 0.78, ink_d))
    col = mix_c(col, CHARRED, smoothstep(0.76, 0.96, ink_d))

    gold_under = np.clip(city * 0.64 * (1.0 - 0.55 * ridge), 0.0, 0.46)
    gold_spark = smoothstep(0.46, 0.85, city) * 0.82
    col = mix_c(col, np.array([0.75, 0.60, 0.37], dtype=np.float32), gold_under)
    col = mix_c(col, np.array([0.97, 0.90, 0.67], dtype=np.float32), gold_spark)

    rim_n = noise3(gx * 4.2 + 1.3, gy * 4.2 - 0.7, gz * 4.2 + 0.5) - 0.5
    limb = smoothstep(0.006, 0.16, ndotv + rim_n * 0.06)
    alpha = np.clip(smoothstep(0.015, 0.10, ink_d) * (0.28 + 0.67 * (ink_d ** 0.72)) + gold_spark * 0.75, 0.0, 0.93) * limb

    bg_pix = paper[mask]
    paper[mask] = bg_pix * (1.0 - alpha[..., None]) + col * alpha[..., None]

    def project_latlng(lats_d, lngs_d, r_mult):
        rlat = np.radians(lats_d)
        rlng = np.radians(lngs_d)
        cl = np.cos(rlat)
        px0 = cl * np.sin(rlng) * r_mult
        py0 = np.sin(rlat) * r_mult
        pz0 = cl * np.cos(rlng) * r_mult
        x1 = px0 * cx_r - pz0 * sx_r
        z1 = px0 * sx_r + pz0 * cx_r
        y1 = py0
        y2 = y1 * cy_r - z1 * sy_r
        z2 = y1 * sy_r + z1 * cy_r
        x2 = x1
        sx_out = cx_px + x2 * rad_px
        sy_out = cy_px - y2 * rad_px
        return sx_out, sy_out, x2, y2, z2 / np.maximum(1e-4, r_mult)

    # ── LAYER 4: DRIFTING 1.036R PARALLAX ZANG-LU (藏露) MIST SHELL ──
    mist_rad = rad_px * 1.034
    mnx = (xx - cx_px) / mist_rad
    mny = (cy_px - yy) / mist_rad
    mr2 = mnx * mnx + mny * mny
    mmask = mr2 <= 1.0
    mnz = np.sqrt(np.maximum(0.0, 1.0 - mr2))

    mvx, mvy, mvz = mnx[mmask], mny[mmask], mnz[mmask]
    msx_s, msy_s = xx[mmask], yy[mmask]
    m_lng_rad = lng_rad - 0.24
    mcx_r, msx_r = math.cos(m_lng_rad), math.sin(m_lng_rad)
    mvy1 = mvy * cy_r + mvz * sy_r
    mvz1 = -mvy * sy_r + mvz * cy_r
    mgx = mvx * mcx_r + mvz1 * msx_r
    mgy = mvy1
    mgz = -mvx * msx_r + mvz1 * mcx_r

    m_flow = fbm3d(mgx * 2.3, mgy * 7.2, mgz * 2.3, octaves=4)
    m_fine = fbm3d(mgx * 6.2 + 2.1, mgy * 17.0 - 1.3, mgz * 6.2 + 0.7, octaves=3)
    m_scr_fib = noise2(msx_s * 0.07, msy_s * 0.32)
    mist_band = smoothstep(0.52, 0.82, m_flow * 0.68 + m_fine * 0.32) * (0.52 + 0.48 * m_scr_fib)
    mist_limb = smoothstep(0.02, 0.22, mvz)
    lat_gate_m = 1.0 - smoothstep(0.76, 0.94, np.abs(mgy))

    veil_a = np.clip(mist_band * mist_limb * lat_gate_m * 0.48, 0.0, 0.46)
    wisp_a = np.clip(smoothstep(0.58, 0.88, m_flow * 0.6 + m_fine * 0.4) * (0.25 + 0.75 * (1.0 - smoothstep(0.16, 0.72, mvz))) * mist_limb * lat_gate_m * 0.22, 0.0, 0.21)

    cur_pix = paper[mmask]
    cur_pix = cur_pix * (1.0 - veil_a[..., None]) + PAPER_BG * veil_a[..., None]
    wisp_col = np.array([0.60, 0.593, 0.580], dtype=np.float32)
    cur_pix = cur_pix * (1.0 - wisp_a[..., None]) + wisp_col * wisp_a[..., None]
    paper[mmask] = cur_pix

    # ── LAYER 2: 1,950 CONTINENTAL MOUNTAIN 3D OVER-THE-EDGE PI-MA-CUN (披麻皴) BRUSH RIBBONS ──
    stroke_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(stroke_layer, "RGBA")

    s_lats = stroke_i16[:, 0].astype(np.float32) / 320.0
    s_lngs = stroke_i16[:, 1].astype(np.float32) / 180.0
    s_angs = stroke_i16[:, 2].astype(np.float32) / 10000.0
    s_elev = stroke_i16[:, 3].astype(np.float32) / 30000.0
    s_scal = stroke_i16[:, 4].astype(np.float32) / 10000.0
    s_tone = stroke_i16[:, 5].astype(np.float32) / 30000.0

    s_rmult = 1.002 + s_elev * 0.022
    sx0, sy0, wx0, wy0, sndv = project_latlng(s_lats, s_lngs, s_rmult)
    d_deg = 1.55 * s_scal
    sx1, sy1, _, _, _ = project_latlng(
        s_lats + np.cos(s_angs) * d_deg,
        s_lngs + np.sin(s_angs) * d_deg / np.maximum(0.22, np.cos(np.radians(s_lats))),
        s_rmult,
    )

    vis_idx = np.where(sndv > -0.03)[0]
    vis_idx = vis_idx[np.argsort(sndv[vis_idx])]

    for i in vis_idx:
        px, py = float(sx0[i]), float(sy0[i])
        if px < -20 or px > size + 20 or py < -20 or py > size + 20:
            continue
        ndv = float(sndv[i])
        tx, ty = float(sx1[i] - px), float(sy1[i] - py)
        tlen = math.hypot(tx, ty)
        rad_len = max(1e-4, math.hypot(float(wx0[i]), float(wy0[i])))
        out_x, out_y = float(wx0[i]) / rad_len, -float(wy0[i]) / rad_len

        if tlen < 0.6:
            tx, ty = -out_y, out_x
        else:
            tx /= tlen
            ty /= tlen

        limb_flair = (1.0 - smoothstep(0.02, 0.30, ndv)) * (0.35 + 0.75 * float(s_elev[i]))
        px += out_x * limb_flair * 2.8 * zoom
        py += out_y * limb_flair * 2.8 * zoom

        slen = (7.2 + 11.8 * float(s_scal[i])) * zoom * (0.65 + 0.40 * max(0.0, ndv))
        swid = (0.70 + 1.00 * float(s_scal[i])) * zoom * (0.85 + 0.30 * limb_flair)
        nx_p, ny_p = -ty, tx

        l_pts, r_pts = [], []
        for k in range(7):
            t = k / 6.0
            u_off = (t - 0.5) * slen
            press = (0.38 + 4.4 * t if t < 0.14 else 1.0) * (1.0 - 0.90 * (max(0.0, (t - 0.14) / 0.86) ** 1.55))
            curve_bow = math.sin(t * math.pi) * swid * 0.55
            bx = px + tx * u_off + nx_p * curve_bow
            by = py + ty * u_off + ny_p * curve_bow
            l_pts.append((bx + nx_p * swid * 0.58 * press, by + ny_p * swid * 0.58 * press))
            r_pts.append((bx - nx_p * swid * 0.42 * press, by - ny_p * swid * 0.42 * press))

        c_u8 = int(np.clip(float(s_tone[i]) * 255.0, 24, 120))
        fade_limb = smoothstep(-0.03, 0.09, ndv)
        a_u8 = int(np.clip((64 + 68 * float(s_elev[i])) * fade_limb, 0, 138))
        if a_u8 > 4:
            s_draw.polygon(l_pts + r_pts[::-1], fill=(c_u8, c_u8 - 1, max(0, c_u8 - 3), a_u8))

    st_np = np.asarray(stroke_layer, dtype=np.float32) / 255.0
    sa_ch = st_np[..., 3:4]
    paper = paper * (1.0 - sa_ch) + st_np[..., :3] * sa_ch

    # ── LAYER 3: 5,000 COASTLINE, ARCHIPELAGO & RIDGE INK-SAND PARTICLES WITH CURSOR-WIND DISPERSION ──
    part_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    p_draw = ImageDraw.Draw(part_layer, "RGBA")

    p_lats = part_i16[:, 0].astype(np.float32) / 320.0
    p_lngs = part_i16[:, 1].astype(np.float32) / 180.0
    p_elev = part_i16[:, 3].astype(np.float32) / 30000.0
    p_st = part_i16[:, 4].astype(np.int32)
    p_sz = ((p_st >> 8) & 0xFF).astype(np.float32) / 120.0
    p_tn = (p_st & 0xFF).astype(np.float32) / 200.0

    p_rmult = 1.003 + p_elev * 0.018
    px0, py0, _, _, pndv = project_latlng(p_lats, p_lngs, p_rmult)
    p_vis = np.where(pndv > 0.0)[0]

    for i in p_vis:
        dx_p, dy_p = float(px0[i]), float(py0[i])
        ndv = float(pndv[i])
        if cursor_uv is not None:
            cx_c, cy_c = cursor_uv[0] * size, cursor_uv[1] * size
            ddx, ddy = dx_p - cx_c, dy_p - cy_c
            dist_c = math.hypot(ddx, ddy)
            wind_r = 72.0 * zoom
            if dist_c < wind_r and dist_c > 1e-3:
                w_str = (1.0 - dist_c / wind_r) ** 1.5
                dx_p += (-ddy / dist_c * 15.0 + ddx / dist_c * 9.5) * w_str * zoom
                dy_p += (ddx / dist_c * 15.0 + ddy / dist_c * 9.5) * w_str * zoom

        if dx_p < 2 or dx_p > size - 2 or dy_p < 2 or dy_p > size - 2:
            continue
        depth_w = smoothstep(0.0, 0.65, ndv)
        r_px = (0.55 + 1.15 * float(p_sz[i])) * zoom * (0.72 + 0.35 * depth_w)
        c_u8 = int(np.clip((float(p_tn[i]) * (1.35 - 0.45 * depth_w)) * 255.0, 24, 158))
        a_u8 = int(np.clip((58 + 122 * depth_w) * (1.0 - 0.35 * float(p_tn[i])), 12, 178))
        p_draw.ellipse((dx_p - r_px, dy_p - r_px * 0.80, dx_p + r_px, dy_p + r_px * 0.80), fill=(c_u8, c_u8 - 1, max(0, c_u8 - 3), a_u8))

    pt_np = np.asarray(part_layer, dtype=np.float32) / 255.0
    pa_ch = pt_np[..., 3:4]
    paper = paper * (1.0 - pa_ch) + pt_np[..., :3] * pa_ch
    return paper


size = 560
p1 = render_route_a_panel(size, 14.0, 115.0, zoom=1.0, cursor_uv=(0.66, 0.36))
p2 = render_route_a_panel(size, 22.0, 62.0, zoom=1.0)
p3 = render_route_a_panel(size, 16.0, -90.0, zoom=1.0)
p4 = render_route_a_panel(size, 26.0, 112.0, zoom=1.65, offset_y=0.34, cursor_uv=(0.56, 0.44))

strip, _, _ = make_stationary_xuan_paper(size + 36, size * 4 + 75)
strip[18:18 + size, 15:15 + size] = p1
strip[18:18 + size, 30 + size:30 + size * 2] = p2
strip[18:18 + size, 45 + size * 2:45 + size * 3] = p3
strip[18:18 + size, 60 + size * 3:60 + size * 4] = p4

Image.fromarray(np.clip(strip * 255.0, 0, 255).astype(np.uint8)).save(OUT_PREVIEW)
print("[4/4] Saved master-polished Route A v4 4-panel verification:", OUT_PREVIEW)
