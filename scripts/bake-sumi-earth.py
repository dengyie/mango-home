#!/usr/bin/env python3
"""
V1-Reborn ("第一版浓墨流金粒子神韵 × 屏幕宣纸湿墨物理升维") — Sumi-e Physics Field Compiler
(`scripts/bake-sumi-earth.py` / `npm run bake:sumi`).

Preserves 100% of First Version's (`06b11732`) bold charred-ink authority, shimmering golden-ivory
metropolitan constellations, and escaping Sumi-e coastline/rim ink-splatter particles, while curing
First Version's three physical limitations:
  1. High-precision Signed Coastline Distance Field (`Channel R`, `128/255 = shore`) for razor-sharp
     `fwidth(sdf)` capillary wet coastlines at every zoom level (including Act-03 `1.65x` close-up).
  2. Sculptural Valley-Carved Shanshui Mountain Relief (`Channel G`): breaks solid high plateaus
     (like Tibet) into dramatic multi-layered `焦墨/浓墨` mountain spines separated by misty river valleys
     and natural dry-brush rock veins (zero flat black oval block, zero artificial comb-scratch lines!).
  3. Multi-Scale Tyler Hobbs Deformed Watercolor Wash Pools (`Channel B`) with Bousseau capillary
     wet-drying rims so interior plains (Siberia, Europe, Africa, Australia, Americas) have rich,
     organic hand-washed Sumi-e texture from Frame 0.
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

W, H = 1536, 768
rng = np.random.default_rng(20261218)

land_u8 = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-land-mask.webp").convert("L").resize((W, H), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0
topo_raw = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-topo.webp").convert("L").resize((W, H), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0
night_raw = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-night.webp").convert("RGB").resize((W, H), Image.Resampling.BICUBIC),
    dtype=np.float32,
) / 255.0


def smoothstep(e0, e1, x):
    denom = e1 - e0
    if np.isscalar(denom) and abs(denom) < 1e-6:
        denom = 1e-6
    t = np.clip((x - e0) / denom, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


land_closed = ndimage.grey_closing(land_u8, size=(7, 7))
inland_core = smoothstep(0.68, 0.92, ndimage.gaussian_filter(land_closed, sigma=2.0))
land_clean = np.maximum(land_u8, land_closed * inland_core * 0.90)

lat_grid = np.linspace(90.0, -90.0, H, dtype=np.float32)[:, None]
lon_grid = np.linspace(-180.0, 180.0, W, dtype=np.float32)[None, :]
ant_mask = smoothstep(-62.0, -52.0, lat_grid)
land_clean *= ant_mask
land_bin = land_clean > 0.45

dist_inland = ndimage.distance_transform_edt(land_bin).astype(np.float32)
dist_ocean = ndimage.distance_transform_edt(~land_bin).astype(np.float32)
signed_dist = (dist_inland - dist_ocean) + (land_clean - 0.5) * 1.35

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
        px = px * 2.05 + 11.3
        py = py * 2.05 + 7.1
        pz = pz * 2.05 + 4.9
        a *= 0.5
    return v / norm


def ridged3d(x, y, z, octaves=4):
    v = np.zeros_like(x)
    a = 0.52
    norm = 0.0
    px, py, pz = x.copy(), y.copy(), z.copy()
    for _ in range(octaves):
        n = 1.0 - np.abs(noise3(px, py, pz) * 2.0 - 1.0)
        v += (n * n) * a
        norm += a
        px = px * 2.11 + 9.7
        py = py * 2.11 + 5.9
        pz = pz * 2.11 + 3.7
        a *= 0.48
    return v / norm


print("[1/2] Synthesizing V1-Reborn high-contrast Song Sumi-e physics field...")

# Channel R: Signed Coastline Distance Field (128/255 = exact shore)
sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 18.0),
    0.5 + 0.5 * np.tanh(signed_dist / 9.0),
).astype(np.float32)

# Multi-scale de-blocked topography: preserves real mountain ridges (Himalayas, Kunlun, Tian Shan, Qinling,
# Alps, Zagros, Rift, Rockies, Andes) while carving misty valleys through flat plateau blocks!
topo_f = ndimage.gaussian_filter(topo_raw, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
topo_m = ndimage.gaussian_filter(topo_raw, sigma=(5.2, 5.2), mode=("nearest", "wrap"))
topo_b = ndimage.gaussian_filter(topo_raw, sigma=(15.0, 15.0), mode=("nearest", "wrap"))

dty, dtx = np.gradient(topo_f)
dtx_phys = dtx / np.maximum(0.28, clat)
grad_mag = np.hypot(dtx_phys, dty)
fen_ran = np.clip((dtx_phys * 0.64 + dty * 0.77) * 30.0, -0.22, 0.90)

dog_fine = np.maximum(0.0, topo_f - topo_m * 0.97)
dog_broad = np.maximum(0.0, topo_m - topo_b * 0.93)

warp_x = fbm3d(sx * 2.8 + 0.5, sy * 2.8 - 0.9, sz * 2.8 + 0.3, octaves=3) - 0.5
warp_y = fbm3d(sx * 2.8 - 1.7, sy * 2.8 + 1.4, sz * 2.8 - 0.8, octaves=3) - 0.5
warp_z = fbm3d(sx * 2.8 + 2.1, sy * 2.8 + 0.4, sz * 2.8 - 1.5, octaves=3) - 0.5
wsx, wsy, wsz = sx + warp_x * 0.20, sy + warp_y * 0.20, sz + warp_z * 0.20

# Natural Shanshui ridge veins & valley breaks so Tibet has dramatic mountain range veins instead of a solid black oval!
cun_veins = ridged3d(wsx * 8.5 + 1.3, wsy * 10.2 - 0.8, wsz * 8.5 + 2.1, octaves=4)
valley_carve = 0.34 + 0.66 * smoothstep(0.26, 0.74, fbm3d(wsx * 6.8 - 1.7, wsy * 10.6 + 1.1, wsz * 6.8 + 0.6, octaves=3))

ridge_energy = (
    np.tanh((dog_fine * 6.2 + dog_broad * 3.4 + grad_mag * 12.5) * 1.25) * 0.58
    + np.tanh(topo_m * 1.65) * 0.34 * valley_carve * (0.55 + 0.45 * cun_veins)
    + np.maximum(0.0, fen_ran) * 0.26
    + cun_veins * 0.16 * smoothstep(0.05, 0.35, topo_b)
)
ridge_field = np.clip(ridge_energy * smoothstep(0.25, 0.68, land_clean), 0.0, 0.98)
ridge_field = ndimage.gaussian_filter(ridge_field, sigma=(0.65, 0.65), mode=("nearest", "wrap"))


# Channel B: Stacked Tyler Hobbs Deformed Watercolor Wash Pools + Bousseau Capillary Wet Rims
def deform_poly(pts, bleed, iters):
    cur = list(pts)
    for it in range(iters):
        if len(cur) > 140:
            break
        nxt = []
        decay = 0.60 ** it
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
            gn = (rng.random() + rng.random() + rng.random() - 1.5) * 0.90
            gt = (rng.random() - 0.5) * 0.22
            disp = gn * min(elen * 0.40, bleed * decay)
            nxt.append((ax + dx * (0.5 + gt) + nx_p * disp, ay + dy * (0.5 + gt) + ny_p * disp))
        cur = nxt
    return cur


wash_canvas = Image.new("RGB", (W, H), (255, 255, 255))
wash_draw = ImageDraw.Draw(wash_canvas, "RGBA")

macro_flow = fbm3d(wsx * 2.4, wsy * 2.7, wsz * 2.4, octaves=3)
mid_flow = fbm3d(wsx * 5.4 + 2.7, wsy * 6.0 - 1.5, wsz * 5.4 + 0.9, octaves=3)


def paint_wash_tier(count, prob_map, rx_range, alpha_range):
    p = np.clip(prob_map, 0.0, None).ravel()
    p /= np.sum(p)
    chosen = rng.choice(W * H, size=count, replace=True, p=p)
    for idx in chosen:
        cy, cx = divmod(int(idx), W)
        rx = float(rng.uniform(*rx_range))
        ry = rx * float(rng.uniform(0.45, 0.78))
        ang = float(rng.uniform(-0.58, 0.58))
        ca, sa = math.cos(ang), math.sin(ang)
        pts = []
        for k in range(12):
            th = (k / 12.0) * 2.0 * math.pi
            mr = 0.72 + rng.random() * 0.48
            lx, ly = math.cos(th) * rx * mr, math.sin(th) * ry * mr
            pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))
        poly = deform_poly(pts, rx * 0.35, 3)
        a_fill = int(rng.integers(alpha_range[0], alpha_range[1] + 1))

        for shift_x in (0, W if cx < 110 else (-W if cx > W - 110 else None)):
            if shift_x is None:
                continue
            sp = [(x + shift_x, y) for x, y in poly] if shift_x != 0 else poly
            wash_draw.polygon(sp, fill=(0, 0, 0, a_fill))


paint_wash_tier(1400, (0.35 + 0.55 * macro_flow) * land_bin, (24.0, 72.0), (10, 20))
paint_wash_tier(1200, (0.20 + 0.55 * mid_flow + 0.60 * ridge_field) * land_bin, (14.0, 38.0), (12, 24))
paint_wash_tier(750, (0.05 + 0.95 * ridge_field) * land_bin, (9.0, 24.0), (14, 26))

puddle_ink = 1.0 - (np.asarray(wash_canvas, dtype=np.float32)[..., 0] / 255.0)
puddle_ink = ndimage.gaussian_filter(puddle_ink, sigma=(0.85, 0.85), mode=("nearest", "wrap"))

wetness_raw = 0.18 + 0.28 * smoothstep(0.16, 0.86, macro_flow * 0.58 + mid_flow * 0.42) + puddle_ink * 0.72
w_q = np.percentile(wetness_raw[land_bin], [2.0, 25.0, 50.0, 78.0, 98.0])
wetness_field = np.interp(wetness_raw, w_q, [0.12, 0.34, 0.54, 0.74, 0.94]).astype(np.float32)
wetness_field *= smoothstep(-3.0, 1.6, signed_dist)
wetness_field = ndimage.gaussian_filter(wetness_field, sigma=(0.55, 0.55), mode=("nearest", "wrap"))

# Channel A: Linear night-light city field in [128..255] (paired with high-res earth-night.webp in shader)
night_base = np.maximum(0.0, night_raw[..., 0] * 0.74 + night_raw[..., 1] * 0.26)
city_field = np.clip(smoothstep(0.055, 0.25, night_base) * smoothstep(0.2, 0.6, land_clean), 0.0, 1.0)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(wetness_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 3] = np.clip(128 + np.round(city_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"
print(f"Saved lossless 4-channel V1-Reborn physics field: {OUT_TEX} ({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err})")


# ── 2. PRECISION COASTLINE, ESCAPE-HALO & MOUNTAIN-CREST SUMI-E PARTICLES ──
print("[2/2] Sampling 3,600 precision coastline, rim-escape & mountain-crest Sumi-e ink droplets...")

topo_etf = ndimage.gaussian_filter(topo_raw * smoothstep(0.2, 0.8, land_clean), sigma=(3.6, 3.6), mode=("nearest", "wrap"))
gy_img, gx_img = np.gradient(topo_etf)
gx_e = gx_img / np.maximum(0.28, clat)
gy_n = -gy_img
tsig = (12.0, 12.0)
Jxx = ndimage.gaussian_filter(gx_e * gx_e, sigma=tsig, mode=("nearest", "wrap"))
Jxy = ndimage.gaussian_filter(gx_e * gy_n, sigma=tsig, mode=("nearest", "wrap"))
Jyy = ndimage.gaussian_filter(gy_n * gy_n, sigma=tsig, mode=("nearest", "wrap"))
trace = Jxx + Jyy
det_disc = np.hypot(Jxx - Jyy, 2.0 * Jxy)
coherence = det_disc / (trace + 1e-7)
ridge_theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + 0.5 * math.pi
flow_east = np.cos(ridge_theta).astype(np.float32)
flow_north = np.sin(ridge_theta).astype(np.float32)

# Keep compact curved streamline table exported for API/test continuity (subtle ultra-faint crest veins)
cy_idx, cx_idx = np.where((coherence > 0.30) & (ridge_field > 0.38) & (dist_inland >= 4.0) & (np.abs(lat_grid) < 58.0))
scores = (coherence[cy_idx, cx_idx] * ridge_field[cy_idx, cx_idx]) * rng.uniform(0.85, 1.15, size=len(cy_idx))
order = np.argsort(-scores)
occupied = np.zeros((H, W), dtype=np.uint8)
streamlines = []

for idx_ord in order:
    if len(streamlines) >= 320:
        break
    sy0, sx0 = float(cy_idx[idx_ord]), float(cx_idx[idx_ord])
    ix0, iy0 = int(round(sx0)) % W, int(round(sy0))
    if occupied[max(0, iy0 - 3):min(H, iy0 + 4), max(0, ix0 - 3):min(W, ix0 + 4)].any():
        continue
    fe, fn = float(flow_east[iy0, ix0]), float(flow_north[iy0, ix0])
    inv_c = 1.0 / max(0.32, math.cos(math.radians(90.0 - (sy0 / H) * 180.0)))
    pts_ll = []
    ok = True
    for step_k in range(-3, 4):
        px = sx0 + step_k * 2.4 * fe * inv_c
        py = sy0 - step_k * 2.4 * fn
        if py < 6 or py >= H - 6 or dist_inland[int(round(py)), int(round(px)) % W] < 2.5:
            ok = False
            break
        pts_ll.append((90.0 - ((py + 0.5) / H) * 180.0, ((px + 0.5) / W) * 360.0 - 180.0))
    if not ok:
        continue
    occupied[max(0, iy0 - 3):min(H, iy0 + 4), max(0, ix0 - 3):min(W, ix0 + 4)] = 1
    r_v = float(ridge_field[iy0, ix0])
    streamlines.append((pts_ll, float(np.clip(r_v, 0.1, 1.0)), 0.85, 0.08))

N_STROKES = len(streamlines)
stroke_i16 = np.zeros((N_STROKES, 17), dtype="<i2")
for i, (pts_ll, elev, w_scale, tone) in enumerate(streamlines):
    c_lng = pts_ll[3][1]
    shift = -360.0 if c_lng > 180.0 else (360.0 if c_lng < -180.0 else 0.0)
    for k in range(7):
        stroke_i16[i, k * 2] = int(np.clip(round(pts_ll[k][0] * 320.0), -32767, 32767))
        stroke_i16[i, k * 2 + 1] = int(np.clip(round((pts_ll[k][1] + shift) * 90.0), -32767, 32767))
    stroke_i16[i, 14] = int(np.clip(round(elev * 30000.0), 0, 32767))
    stroke_i16[i, 15] = int(np.clip(round(w_scale * 10000.0), 1000, 32767))
    stroke_i16[i, 16] = int(np.clip(round(tone * 30000.0), 0, 32767))

# 3,200 Precision Coastline Sediment, Rim-Escape Fei-Mo & Mountain-Crest Particles
sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)
coast_sediment = (dist_inland >= 0.1) & (dist_inland <= 2.6)
escape_plume = (dist_ocean >= 0.1) & (dist_ocean <= 3.6) & (dist_inland == 0)
interior_grain = land_bin & (dist_inland > 2.6)

particle_weight = (
    coast_sediment.astype(np.float32) * 1.35
    + escape_plume.astype(np.float32) * (0.42 * np.exp(-dist_ocean / 1.8) * (0.4 + 0.6 * macro_flow))
    + interior_grain.astype(np.float32) * (0.14 + 0.36 * ridge_field)
) * np.maximum(0.14, clat) * ant_mask

pw_flat = particle_weight.ravel()
pw_flat /= np.sum(pw_flat)
N_PARTICLES = 3200
part_idx = rng.choice(W * H, size=N_PARTICLES, replace=False, p=pw_flat)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")
for i, idx in enumerate(part_idx):
    py, px = divmod(int(idx), W)
    is_off = not bool(land_bin[py, px])
    d_oc = float(dist_ocean[py, px])
    r_val = float(ridge_field[py, px])

    # Organic radial drift for escaping Fei-Mo droplets flaking off coastlines into Xuan paper (just like V1!)
    jitter = 0.35 + d_oc * 0.42 if is_off else 0.14
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-jitter, jitter))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-jitter, jitter))

    gx_c, gy_c = float(cs_dx[py, px]), -float(cs_dy[py, px])
    ang = math.atan2(-gy_c, gx_c) + float(rng.uniform(-0.25, 0.25))
    ang = ((ang + math.pi) % (2.0 * math.pi)) - math.pi

    if is_off:
        # Radial lift up to 1.055R for escaping perimeter ink splatters!
        elev = float(np.clip(0.18 + (d_oc / 3.6) * 0.80 + rng.uniform(0.0, 0.18), 0.05, 1.0))
        big_drop = rng.random() < 0.14
        sz_norm = float(rng.uniform(0.58, 0.96) if big_drop else rng.uniform(0.14, 0.45))
        tn_norm = float(rng.uniform(0.04, 0.14) if big_drop else rng.uniform(0.08, 0.22))
    else:
        elev = float(np.clip(0.05 + r_val * 0.42, 0.02, 0.65))
        sz_norm = float(rng.uniform(0.16, 0.58))
        tn_norm = float(np.clip(0.04 + (1.0 - r_val) * 0.16 + rng.uniform(-0.02, 0.03), 0.04, 0.24))

    packed_st = (int(round(sz_norm * 120.0)) << 8) | int(round(tn_norm * 200.0))
    part_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    part_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    part_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    part_i16[i, 3] = int(np.clip(round(elev * 30000.0), 0, 32767))
    part_i16[i, 4] = int(np.clip(packed_st, 0, 32767))

stroke_b64 = base64.b64encode(stroke_i16.tobytes()).decode("ascii")
part_b64 = base64.b64encode(part_i16.tobytes()).decode("ascii")

ts_code = f"""// Auto-generated by scripts/bake-sumi-earth.py (npm run bake:sumi) — DO NOT EDIT MANUALLY.
export const SUMI_RIDGE_STROKE_COUNT = {N_STROKES};
export const SUMI_RIDGE_STROKE_STRIDE = 17;
export const SUMI_RIDGE_STROKE_B64 = "{stroke_b64}";

export const SUMI_INK_PARTICLE_COUNT = {N_PARTICLES};
export const SUMI_INK_PARTICLE_B64 = "{part_b64}";
"""
with open(OUT_TS, "w", encoding="utf-8") as f:
    f.write(ts_code)
print(f"Saved V1-Reborn particle & crest table: {OUT_TS} ({os.path.getsize(OUT_TS) // 1024} KB)")
