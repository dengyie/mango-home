#!/usr/bin/env python3
"""
Song-Dynasty Monochrome Pine-Soot & Tea-Umber Sumi-e (宋代松烟茶墨 · 破墨山水) 3D Earth Compiler v7.0:
  - Authentic `计白当黑 · 墨分五色 · 破墨层染 · 水晕流金` Song Album-Leaf Physics (`scripts/bake-sumi-earth.py`).
  - Restores V1 & Song underpainting (`earth-backdrop.webp`) pure warm pine-soot / tea-umber monochrome palette
    (`R >= G >= B`, zero green camo, zero cyan worms, zero cow-spot blisters) united with 3D NPR Shanshui craft.

Compiles:
  1. `public/textures/earth-sumi-watercolor.webp` (1536x768 LOSSLESS `exact=True` 4-channel field):
       - Channel R: Signed Coastline & Shelf Distance Field (`128/255` = exact shore, full Antarctica preserved).
       - Channel G: Crisp Shanshui 3D Ridge-Spine & Valley-Carved Elevation Field `H(u,v) in [0..1]`.
       - Channel B: Dual-Domain Field (`inland`: cohesive multi-glaze Song pine-soot & tea-umber wet watercolor wash;
                    `ocean`: shelf ink-bleed envelope & gentle gyre streamfunction).
       - Channel A: `128 + round(127 * city_halo_field)` (`>= 128` premultiply-safe):
                    Desert-denoised multi-scale metropolitan & harbor amber watercolor bloom (`水晕流金场`).
  2. `src/components/globe/sumiRidgeData.ts`:
       - ~190 non-crossing RK2-curved 3D mountain-spine calligraphic strokes (`SUMI_RIDGE_STROKE_B64`).
       - ~480 well-spaced coast-hugging quadratic Bezier Ma-Yuan water-vein arcs (`SUMI_OCEAN_ARC_B64`).
       - 5,200 3D-elevation-matched V1-soul monochrome Sumi-e & golden-ivory particles (`SUMI_INK_PARTICLE_B64`).
"""

import base64
import math
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_TEX = f"{ROOT}/public/textures/earth-sumi-watercolor.webp"
OUT_TS = f"{ROOT}/src/components/globe/sumiRidgeData.ts"

W, H = 1536, 768
rng = np.random.default_rng(20261222)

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


def spherical_gaussian(arr, sig):
    v_blur = ndimage.gaussian_filter1d(arr, sigma=sig, axis=0, mode="nearest")
    out = np.empty_like(v_blur)
    for r in range(H):
        c_row = max(0.035, float(clat[r, 0]))
        sx_row = min(W * 0.25, sig / c_row)
        out[r] = ndimage.gaussian_filter1d(v_blur[r], sigma=sx_row, mode="wrap")
    return out


print("[1/3] Compiling Song-Dynasty Pine-Soot & Tea-Umber 4-Channel Field (SDF + Ridge Bone + Cohesive Wet Wash + Amber City Halo)...")

sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 17.0),
    0.5 + 0.5 * np.tanh(signed_dist / 26.0),
).astype(np.float32)

topo_f = spherical_gaussian(topo_raw, 1.45)
topo_m = spherical_gaussian(topo_raw, 4.6)
topo_b = spherical_gaussian(topo_raw, 13.5)

dty, dtx = np.gradient(topo_f)
pole_grad_taper = smoothstep(88.0, 76.0, np.abs(lat_grid))
dtx_phys = (dtx / np.maximum(0.14, clat)) * pole_grad_taper
grad_mag = np.hypot(dtx_phys, dty * pole_grad_taper)

dog_fine = np.maximum(0.0, topo_f - topo_m * 0.94)
dog_broad = np.maximum(0.0, topo_m - topo_b * 0.90)

warp_x = fbm3d(sx * 2.8 + 0.5, sy * 2.8 - 0.9, sz * 2.8 + 0.3, octaves=3) - 0.5
warp_y = fbm3d(sx * 2.8 - 1.7, sy * 2.8 + 1.4, sz * 2.8 - 0.8, octaves=3) - 0.5
warp_z = fbm3d(sx * 2.8 + 2.1, sy * 2.8 + 0.4, sz * 2.8 - 1.5, octaves=3) - 0.5
wsx, wsy, wsz = sx + warp_x * 0.18, sy + warp_y * 0.18, sz + warp_z * 0.18

# Chinese Shanshui folded mountain spines (`折带山骨`) + carved river gorges (`破墨断谷`, preventing flat Tibet dark oval!)
tectonic_ridges = ridged3d(wsx * 9.0 + 1.3, wsy * 10.2 - 0.8, wsz * 9.0 + 2.1, octaves=4)
valley_carve = 0.32 + 0.68 * smoothstep(0.22, 0.78, fbm3d(wsx * 6.2 - 1.7, wsy * 8.8 + 1.1, wsz * 6.2 + 0.6, octaves=3))
island_arc_lift = np.exp(-dist_inland / 4.8) * smoothstep(0.3, 2.2, dist_inland) * 0.32

elev_raw = (
    np.tanh((dog_fine * 7.8 + dog_broad * 4.2 + grad_mag * 13.5) * 1.28) * 0.58
    + np.tanh(topo_m * 1.80) * 0.42 * valley_carve * (0.44 + 0.56 * tectonic_ridges)
    + (tectonic_ridges ** 1.18) * 0.23 * smoothstep(0.03, 0.30, topo_b + 0.08)
    + island_arc_lift
)

ant_pole_blend = smoothstep(-80.0, -88.5, lat_grid)
isotropic_ant_dome = 0.30 + 0.24 * tectonic_ridges * valley_carve
elev_blended = elev_raw * (1.0 - ant_pole_blend) + isotropic_ant_dome * ant_pole_blend

ridge_field = np.clip(elev_blended * smoothstep(0.18, 0.64, land_clean), 0.0, 0.99)
ridge_field = spherical_gaussian(ridge_field, 0.82)
for r_pole in range(H - 12, H):
    w_zonal = smoothstep(H - 13.0, H - 1.5, float(r_pole))
    row_mean = float(np.mean(ridge_field[r_pole]))
    ridge_field[r_pole] = ridge_field[r_pole] * (1.0 - w_zonal) + row_mean * w_zonal


# Channel B (Land): Cohesive Song-Dynasty Multi-Glaze Wet Watercolor Wash (Broad soft clouds, ZERO cow-spot blisters!)
def deform_poly(pts, bleed, iters):
    cur = list(pts)
    for it in range(iters):
        if len(cur) > 160:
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
            gn = (rng.random() + rng.random() + rng.random() - 1.5) * 0.88
            gt = (rng.random() - 0.5) * 0.22
            disp = gn * min(elen * 0.40, bleed * decay)
            nxt.append((ax + dx * (0.5 + gt) + nx_p * disp, ay + dy * (0.5 + gt) + ny_p * disp))
        cur = nxt
    return cur


wash_canvas = Image.new("RGB", (W, H), (255, 255, 255))
wash_draw = ImageDraw.Draw(wash_canvas, "RGBA")
macro_flow = fbm3d(wsx * 2.3, wsy * 2.6, wsz * 2.3, octaves=4)
mid_flow = fbm3d(wsx * 5.0 + 2.7, wsy * 5.6 - 1.5, wsz * 5.0 + 0.9, octaves=3)


def paint_wash_tier(count, prob_map, rx_range, alpha_range):
    p = np.clip(prob_map * np.maximum(0.06, clat), 0.0, None).ravel()
    p /= np.sum(p)
    chosen = rng.choice(W * H, size=count, replace=True, p=p)
    for idx in chosen:
        cy, cx = divmod(int(idx), W)
        rx = float(rng.uniform(*rx_range))
        ry = rx * float(rng.uniform(0.48, 0.82))
        ang = float(rng.uniform(-0.58, 0.58))
        ca, sa = math.cos(ang), math.sin(ang)
        pts = []
        for k in range(14):
            th = (k / 14.0) * 2.0 * math.pi
            mr = 0.74 + rng.random() * 0.42
            lx, ly = math.cos(th) * rx * mr, math.sin(th) * ry * mr
            pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))
        poly = deform_poly(pts, rx * 0.34, 3)
        # Alpha >= 14 (> 0.055) avoids 8-bit Skia banding while building layered Song wet-on-wet glazes
        a_fill = int(rng.integers(alpha_range[0], alpha_range[1] + 1))
        for shift_x in (0, W if cx < 140 else (-W if cx > W - 140 else None)):
            if shift_x is None:
                continue
            sp = [(x + shift_x, y) for x, y in poly] if shift_x != 0 else poly
            wash_draw.polygon(sp, fill=(0, 0, 0, a_fill))


# Broad, harmonious Song wet-on-wet watercolor layers (`浑厚华滋 · 浓淡相破`)
paint_wash_tier(1100, (0.35 + 0.65 * macro_flow) * land_bin, (34.0, 92.0), (14, 22))
paint_wash_tier(950, (0.22 + 0.50 * mid_flow + 0.58 * ridge_field) * land_bin, (18.0, 52.0), (14, 24))
paint_wash_tier(680, (0.06 + 0.94 * (ridge_field ** 1.15)) * land_bin, (11.0, 28.0), (16, 28))
paint_wash_tier(540, np.exp(-dist_inland / 9.5) * land_bin, (10.0, 26.0), (15, 25))

puddle_ink = 1.0 - (np.asarray(wash_canvas, dtype=np.float32)[..., 0] / 255.0)
# Soft watercolor diffusion (sigma=1.45) eliminates harsh cow-spot rings while keeping gentle wet-wash edges
puddle_ink = spherical_gaussian(puddle_ink, 0.85)

coast_ink_weight = np.exp(-dist_inland / 12.0) * 0.22
wetness_raw = (
    0.20
    + 0.34 * smoothstep(0.16, 0.86, macro_flow * 0.58 + mid_flow * 0.42)
    + puddle_ink * 0.56 * (1.0 - ant_pole_blend)
    + coast_ink_weight * (1.0 - ant_pole_blend)
)
w_q = np.percentile(wetness_raw[land_bin & (lat_grid > -60.0)], [2.5, 22.0, 50.0, 78.0, 97.5])
land_wetness = np.interp(wetness_raw, w_q, [0.20, 0.38, 0.56, 0.75, 0.94]).astype(np.float32)

# Channel B (Ocean): Shelf Water-Mouth Envelope & Gentle Gyre Stream Field
mid_ocean_ridge = ridged3d(wsx * 3.4 - 0.9, wsy * 3.4 + 1.4, wsz * 3.4 - 0.5, octaves=3)
gyre_lat = np.sin(lat_r * 3.0) * np.cos(lat_r) - 0.38 * np.exp(-((lat_grid + 56.0) / 8.5) ** 2)
gyre_turb = fbm3d(sx * 1.8 + 1.2, sy * 2.2 - 0.7, sz * 1.8 + 0.4, octaves=3) - 0.5
ocean_stream_psi = (gyre_lat * 0.85 + gyre_turb * 0.26) * smoothstep(0.0, 14.0, dist_ocean) * smoothstep(82.0, 66.0, np.abs(lat_grid))

shelf_bathy = np.exp(-dist_ocean / 11.0) * 0.26
trench_dip = np.exp(-((dist_ocean - 14.0) / 6.5) ** 2) * 0.14
ocean_bathy = np.clip(
    0.48 + shelf_bathy - trench_dip + 0.24 * ocean_stream_psi + 0.20 * (mid_ocean_ridge - 0.45) * smoothstep(5.0, 24.0, dist_ocean),
    0.04,
    0.96,
).astype(np.float32)

land_blend = smoothstep(-1.4, 1.4, signed_dist)
dual_b_field = land_wetness * land_blend + ocean_bathy * (1.0 - land_blend)
dual_b_field = ndimage.gaussian_filter(dual_b_field, sigma=(0.55, 0.55), mode=("nearest", "wrap"))
for r_pole in range(H - 12, H):
    w_zonal = smoothstep(H - 13.0, H - 1.5, float(r_pole))
    row_mean = float(np.mean(dual_b_field[r_pole]))
    dual_b_field[r_pole] = dual_b_field[r_pole] * (1.0 - w_zonal) + row_mean * w_zonal


# ── Channel A (128..255): DESERT-DENOISED MULTI-SCALE HARBOR & METROPOLITAN AMBER HALO (`水晕流金场`) ──
night_linear = np.maximum(0.0, night_raw[..., 0] * 0.74 + night_raw[..., 1] * 0.26)
# Subtract ~0.098 compression/desert floor so Sahara & Outback sand never trigger false city glow!
night_clean = np.maximum(0.0, night_linear - 0.115) / (1.0 - 0.115)
habitable_gate = smoothstep(66.0, 56.0, np.abs(lat_grid)) * smoothstep(-58.0, -48.0, lat_grid)
night_seeded = night_clean * smoothstep(0.08, 0.55, land_clean) * habitable_gate

halo_tight = spherical_gaussian(night_seeded, 1.3)
halo_mid = spherical_gaussian(night_seeded, 4.2)
halo_wide = spherical_gaussian(night_seeded, 10.5)
city_halo_raw = halo_tight * 0.30 + halo_mid * 0.44 + halo_wide * 0.46
city_halo_field = np.clip(smoothstep(0.0025, 0.052, city_halo_raw), 0.0, 1.0).astype(np.float32)

city_core_field = np.clip(
    smoothstep(0.058, 0.24, night_linear) * smoothstep(0.2, 0.6, land_clean) * habitable_gate,
    0.0,
    1.0,
)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(dual_b_field * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 3] = np.clip(128 + np.round(city_halo_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"

print(
    f"Saved lossless 4-channel Song Pine-Soot & Tea-Umber Sumi-e field: {OUT_TEX} "
    f"({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err}, "
    f"amber_halo%={(city_halo_field[land_bin] > 0.15).mean()*100:.1f}%)"
)


# ── 2. RESTRAINED MA YUAN WATER-VEIN BEZIER ARCS (WELL-SPACED, ZERO TANGLED BAY SWIRLS) ──
print("[2/3] Tracing 480 restrained coast-hugging water-vein Bezier arcs...")

psi_smooth = ndimage.gaussian_filter(
    (gyre_lat * 0.86 + gyre_turb * 0.24) * smoothstep(0.0, 18.0, dist_ocean),
    sigma=(6.5, 6.5),
    mode=("nearest", "wrap"),
)
dpsi_dy_img, dpsi_dx_img = np.gradient(psi_smooth)
v_east = dpsi_dy_img.astype(np.float32)
v_north = (dpsi_dx_img / np.maximum(0.24, clat)).astype(np.float32)
v_speed = np.hypot(v_east, v_north)

ocean_seed_prob = (
    (dist_ocean >= 4.5)
    & (dist_ocean <= 96.0)
    & (lat_grid < 62.0)
    & (lat_grid > -64.0)
    & (v_speed > 0.0016)
).astype(np.float32) * (0.38 + 1.35 * np.exp(-dist_ocean / 26.0)) * np.sqrt(v_speed + 1e-6) * np.maximum(0.20, clat)

oy_idx, ox_idx = np.where(ocean_seed_prob > 0.0)
oscores = ocean_seed_prob[oy_idx, ox_idx] * rng.uniform(0.72, 1.28, size=len(oy_idx))
o_order = np.argsort(-oscores)

ocean_occ = np.zeros((H, W), dtype=np.uint8)
TARGET_OCEAN_ARCS = 480
OCEAN_STEP = 8.4
ocean_arcs_i16 = []


def sample_ocean_vel(px, py):
    ix = int(round(px)) % W
    iy = max(0, min(H - 1, int(round(py))))
    ve, vn = float(v_east[iy, ix]), float(v_north[iy, ix])
    sp = math.hypot(ve, vn)
    if sp < 1e-6:
        return 0.0, 0.0, 0.0
    return ve / sp, vn / sp, sp


for idx_o in o_order:
    if len(ocean_arcs_i16) >= TARGET_OCEAN_ARCS:
        break
    py0, px0 = float(oy_idx[idx_o]), float(ox_idx[idx_o])
    ix0, iy0 = int(round(px0)) % W, int(round(py0))
    if ocean_occ[max(0, iy0 - 5):min(H, iy0 + 6), max(0, ix0 - 5):min(W, ix0 + 6)].any():
        continue

    pts_xy = [(px0, py0)]
    cx_c, cy_c = px0, py0
    sp_acc = 0.0
    ok = True
    for _ in range(4):
        de, dn, sp = sample_ocean_vel(cx_c, cy_c)
        if sp < 0.0011:
            ok = False
            break
        lat_rad = math.radians(90.0 - ((cy_c + 0.5) / H) * 180.0)
        inv_c = 1.0 / max(0.28, math.cos(lat_rad))
        mx = (cx_c + 0.5 * OCEAN_STEP * de * inv_c) % W
        my = cy_c - 0.5 * OCEAN_STEP * dn
        if my < 10 or my >= H - 10 or dist_ocean[int(round(my)), int(round(mx)) % W] < 3.2:
            ok = False
            break
        mde, mdn, msp = sample_ocean_vel(mx, my)
        if msp < 0.0010 or de * mde + dn * mdn < 0.74:
            ok = False
            break
        nx = (cx_c + OCEAN_STEP * mde * inv_c) % W
        ny = cy_c - OCEAN_STEP * mdn
        if ny < 10 or ny >= H - 10 or dist_ocean[int(round(ny)), int(round(nx)) % W] < 3.4:
            ok = False
            break
        cx_c, cy_c = nx, ny
        sp_acc += msp
        pts_xy.append((cx_c, cy_c))

    if not ok or len(pts_xy) < 5:
        continue

    ux = [pts_xy[0][0]]
    for k in range(1, 5):
        dx = pts_xy[k][0] - pts_xy[k - 1][0]
        if dx > W * 0.5:
            dx -= W
        elif dx < -W * 0.5:
            dx += W
        ux.append(ux[-1] + dx)

    p0_x, p0_y = ux[0], pts_xy[0][1]
    pm_x, pm_y = ux[2], pts_xy[2][1]
    p2_x, p2_y = ux[4], pts_xy[4][1]
    p1_x = 2.0 * pm_x - 0.5 * (p0_x + p2_x)
    p1_y = 2.0 * pm_y - 0.5 * (p0_y + p2_y)

    if dist_ocean[int(round(pm_y)), int(round(pm_x)) % W] < 3.2:
        continue

    for qx, qy in pts_xy:
        qix, qiy = int(round(qx)) % W, int(round(qy))
        ocean_occ[max(0, qiy - 4):min(H, qiy + 5), max(0, qix - 4):min(W, qix + 5)] = 1

    def xy_to_ll(x_val, y_val):
        return (90.0 - ((y_val + 0.5) / H) * 180.0, ((x_val + 0.5) / W) * 360.0 - 180.0)

    ll0 = xy_to_ll(p0_x, p0_y)
    ll1 = xy_to_ll(p1_x, p1_y)
    ll2 = xy_to_ll(p2_x, p2_y)
    shift = -360.0 if ll1[1] > 180.0 else (360.0 if ll1[1] < -180.0 else 0.0)
    sp_norm = float(np.clip((sp_acc / 4.0) * 115.0, 0.25, 1.0))

    ocean_arcs_i16.append([
        int(np.clip(round(ll0[0] * 320.0), -32767, 32767)),
        int(np.clip(round((ll0[1] + shift) * 90.0), -32767, 32767)),
        int(np.clip(round(ll1[0] * 320.0), -32767, 32767)),
        int(np.clip(round((ll1[1] + shift) * 90.0), -32767, 32767)),
        int(np.clip(round(ll2[0] * 320.0), -32767, 32767)),
        int(np.clip(round((ll2[1] + shift) * 90.0), -32767, 32767)),
        int(np.clip(round(sp_norm * 30000.0), 1000, 32767)),
    ])

ocean_arr = np.array(ocean_arcs_i16, dtype="<i2")
N_OCEAN_ARCS = len(ocean_arr)
print(f"Traced {N_OCEAN_ARCS} restrained Ma-Yuan water-vein Bezier sub-arcs")


# ── 3. NON-CROSSING CURVED RK2 SHANSHUI RIDGE STROKES + 5,200 V1-SOUL MONOCHROME SUMI-E PARTICLES ──
print("[3/3] Tracing non-crossing curved Shanshui ridge strokes & 5,200 monochrome Song Sumi-e particles...")

ridge_etf_src = spherical_gaussian(ridge_field * smoothstep(0.2, 0.8, land_clean), 3.2)
gy_img, gx_img = np.gradient(ridge_etf_src)
gx_e = gx_img / np.maximum(0.28, clat)
gy_n = -gy_img
tsig = (11.0, 11.0)
Jxx = ndimage.gaussian_filter(gx_e * gx_e, sigma=tsig, mode=("nearest", "wrap"))
Jxy = ndimage.gaussian_filter(gx_e * gy_n, sigma=tsig, mode=("nearest", "wrap"))
Jyy = ndimage.gaussian_filter(gy_n * gy_n, sigma=tsig, mode=("nearest", "wrap"))
coherence = np.hypot(Jxx - Jyy, 2.0 * Jxy) / (Jxx + Jyy + 1e-7)
ridge_theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + 0.5 * math.pi
flow_east = np.cos(ridge_theta).astype(np.float32)
flow_north = np.sin(ridge_theta).astype(np.float32)

ridge_blur_wide = spherical_gaussian(ridge_field, 7.0)
crest_prom = np.maximum(0.0, ridge_field - ridge_blur_wide * 0.86)

cy_idx, cx_idx = np.where(
    (coherence > 0.28)
    & (ridge_field > 0.35)
    & (crest_prom > 0.020)
    & (dist_inland >= 3.5)
    & (lat_grid < 62.0)
    & (lat_grid > -56.0)
)
scores = (coherence[cy_idx, cx_idx] * (ridge_field[cy_idx, cx_idx] ** 1.3) * (0.4 + crest_prom[cy_idx, cx_idx] * 4.0)) * rng.uniform(0.88, 1.12, size=len(cy_idx))
order = np.argsort(-scores)

occupied = np.zeros((H, W), dtype=np.uint8)
streamlines = []
RIDGE_STEP_PX = 4.2


def sample_ridge_dir(px, py, prev_fe, prev_fn):
    ix = int(round(px)) % W
    iy = max(0, min(H - 1, int(round(py))))
    fe, fn = float(flow_east[iy, ix]), float(flow_north[iy, ix])
    if fe * prev_fe + fn * prev_fn < 0.0:
        fe, fn = -fe, -fn
    return fe, fn


for idx_ord in order:
    if len(streamlines) >= 200:
        break
    sy0, sx0 = float(cy_idx[idx_ord]), float(cx_idx[idx_ord])
    ix0, iy0 = int(round(sx0)) % W, int(round(sy0))
    if occupied[max(0, iy0 - 4):min(H, iy0 + 5), max(0, ix0 - 4):min(W, ix0 + 5)].any():
        continue

    fe0, fn0 = float(flow_east[iy0, ix0]), float(flow_north[iy0, ix0])

    def trace_half(sign_dir):
        pts_half = []
        cx_p, cy_p = sx0, sy0
        pfe, pfn = fe0 * sign_dir, fn0 * sign_dir
        for _ in range(3):
            lat_rad = math.radians(90.0 - ((cy_p + 0.5) / H) * 180.0)
            inv_c = 1.0 / max(0.32, math.cos(lat_rad))
            mx = cx_p + 0.5 * RIDGE_STEP_PX * pfe * inv_c
            my = cy_p - 0.5 * RIDGE_STEP_PX * pfn
            miy, mix = int(round(my)), int(round(mx)) % W
            if miy < 8 or miy >= H - 8 or dist_inland[miy, mix] < 3.0 or ridge_field[miy, mix] < 0.28:
                return None
            mfe, mfn = sample_ridge_dir(mx, my, pfe, pfn)
            if mfe * pfe + mfn * pfn < 0.72:
                return None
            nx = cx_p + RIDGE_STEP_PX * mfe * inv_c
            ny = cy_p - RIDGE_STEP_PX * mfn
            niy, nix = int(round(ny)), int(round(nx)) % W
            if niy < 8 or niy >= H - 8 or dist_inland[niy, nix] < 3.0 or ridge_field[niy, nix] < 0.26:
                return None
            if occupied[max(0, niy - 3):min(H, niy + 4), max(0, nix - 3):min(W, nix + 4)].any():
                return None
            cx_p, cy_p = nx, ny
            pfe, pfn = mfe, mfn
            pts_half.append((cx_p, cy_p))
        return pts_half

    back_pts = trace_half(-1.0)
    fwd_pts = trace_half(1.0)
    if back_pts is None or fwd_pts is None:
        continue

    full_xy = list(reversed(back_pts)) + [(sx0, sy0)] + fwd_pts
    for qx, qy in full_xy:
        qix, qiy = int(round(qx)) % W, int(round(qy))
        occupied[max(0, qiy - 3):min(H, qiy + 4), max(0, qix - 3):min(W, qix + 4)] = 1

    ux = [full_xy[0][0]]
    for k in range(1, 7):
        dx = full_xy[k][0] - full_xy[k - 1][0]
        if dx > W * 0.5:
            dx -= W
        elif dx < -W * 0.5:
            dx += W
        ux.append(ux[-1] + dx)

    pts_ll = [
        (90.0 - ((full_xy[k][1] + 0.5) / H) * 180.0, ((ux[k] + 0.5) / W) * 360.0 - 180.0)
        for k in range(7)
    ]
    elev_val = float(np.clip(ridge_field[iy0, ix0], 0.30, 0.99))
    w_scale = float(rng.uniform(0.68, 1.12))
    tone_val = float(np.clip(0.05 + (1.0 - elev_val) * 0.16, 0.05, 0.22))
    streamlines.append((pts_ll, elev_val, w_scale, tone_val))

N_STROKES = len(streamlines)
print(f"Traced {N_STROKES} non-crossing curved RK2 Shanshui mountain-spine strokes")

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

# Match refined +0.034 sculptural 3D vertex relief (zero bumpy horizon distortion!):
shelf_map = smoothstep(0.0, 0.036, sdf_norm - (128.0 / 255.0))
terrain_lift = (0.006 * shelf_map + 0.034 * np.power(np.maximum(0.0, ridge_field), 1.08)) / 1.18

sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)

cluster_gate = 0.14 + 0.86 * (smoothstep(0.32, 0.74, macro_flow * 0.56 + mid_flow * 0.44) ** 1.35)
pole_safe_area = np.maximum(0.0, clat) * smoothstep(-85.0, -75.0, lat_grid)
polar_pale_zone = np.clip(smoothstep(68.0, 78.0, lat_grid) + smoothstep(-60.0, -72.0, lat_grid), 0.0, 1.0)

# V1 Iconic Coastal & Archipelago Sumi Splatter (`沿海母子飞墨`)
w_coast = (
    ((dist_inland >= 0.1) & (dist_inland <= 2.4)).astype(np.float32) * 1.45
    + ((dist_ocean >= 0.1) & (dist_ocean <= 3.8) & (cluster_gate > 0.36)).astype(np.float32) * 0.82
) * cluster_gate * pole_safe_area * np.clip(1.0 - polar_pale_zone * 0.72, 0.18, 1.0)

w_peaks = (
    (smoothstep(0.34, 0.88, ridge_field) ** 1.45)
    * (0.28 + 0.72 * cluster_gate)
    * land_bin
    * pole_safe_area
    * np.clip(1.0 - polar_pale_zone * 0.85, 0.10, 1.0)
)

hub_coords = [
    (35.68, 139.65),
    (31.23, 121.47),
    (22.32, 114.17),
    (1.35, 103.82),
    (50.11, 8.68),
    (37.77, -122.42),
]
hub_boost = np.zeros((H, W), dtype=np.float32)
for h_lat, h_lng in hub_coords:
    d_lat = lat_grid - h_lat
    d_lng = ((lon_grid - h_lng + 180.0) % 360.0 - 180.0) * clat
    hub_boost += np.exp(-(d_lat * d_lat + d_lng * d_lng) / (2.0 * 4.2 * 4.2))

w_cities = (
    ((smoothstep(0.20, 0.85, city_core_field) ** 1.10) + hub_boost * 0.65)
    * land_bin
    * np.maximum(0.20, clat)
    * smoothstep(-60.0, -50.0, lat_grid)
)

# Kind 3: Fine Interior Foothill & Plateau Tea-Sumi Stipple Grain (`内陆苍茶飞白微粒`, 100% monochrome Song ink!)
w_foothills = (
    (0.25 + 0.75 * smoothstep(0.18, 0.72, land_wetness))
    * land_bin
    * pole_safe_area
    * (0.35 + 0.65 * cluster_gate)
    * np.clip(1.0 - polar_pale_zone * 0.80, 0.12, 1.0)
)

N_COAST, N_PEAKS, N_CITIES, N_FOOTHILLS = 2100, 1250, 1250, 600
N_PARTICLES = N_COAST + N_PEAKS + N_CITIES + N_FOOTHILLS


def pick_indices(w_map, n_pick):
    p = w_map.ravel().copy()
    p /= np.sum(p)
    return rng.choice(W * H, size=n_pick, replace=False, p=p)


idx_coast = pick_indices(w_coast, N_COAST)
idx_peaks = pick_indices(w_peaks, N_PEAKS)
idx_cities = pick_indices(w_cities, N_CITIES)
idx_foothills = pick_indices(w_foothills, N_FOOTHILLS)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")

all_picks = (
    [(idx, 0) for idx in idx_coast]
    + [(idx, 1) for idx in idx_peaks]
    + [(idx, 2) for idx in idx_cities]
    + [(idx, 3) for idx in idx_foothills]
)
for i, (idx, kind) in enumerate(all_picks):
    py, px = divmod(int(idx), W)
    is_off = not bool(land_bin[py, px])
    base_lift = float(terrain_lift[py, px])
    r_val = float(ridge_field[py, px])

    jitter = 0.28 if is_off else 0.15
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-jitter, jitter))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-jitter, jitter))

    if kind in (1, 3) and coherence[py, px] > 0.22:
        ang = math.atan2(float(flow_east[py, px]), float(flow_north[py, px]))
    else:
        gx_c, gy_c = float(cs_dx[py, px]), -float(cs_dy[py, px])
        ang = math.atan2(-gy_c, gx_c)
    ang = ((ang + float(rng.uniform(-0.20, 0.20)) + math.pi) % (2.0 * math.pi)) - math.pi

    if kind == 0:
        hover = float(rng.uniform(0.003, 0.018)) if is_off else float(rng.uniform(0.002, 0.006))
        mother = rng.random() < 0.17
        sz_norm = float(rng.uniform(0.62, 0.95) if mother else rng.uniform(0.16, 0.46))
        tn_norm = float(rng.uniform(0.04, 0.09) if mother else rng.uniform(0.05, 0.18))
    elif kind == 1:
        is_mist_vapor = rng.random() < 0.18
        if is_mist_vapor:
            hover = float(rng.uniform(0.012, 0.032))
            sz_norm = float(rng.uniform(0.76, 0.98))
            tn_norm = float(rng.uniform(0.36, 0.52))
        else:
            hover = float(rng.uniform(0.003, 0.014))
            sz_norm = float(rng.uniform(0.18, 0.58))
            tn_norm = float(np.clip(0.04 + (1.0 - r_val) * 0.13, 0.04, 0.18))
    elif kind == 2:
        hover = float(rng.uniform(0.004, 0.026))
        sz_norm = float(rng.uniform(0.24, 0.80))
        tn_norm = float(rng.uniform(0.74, 0.99))
    else:
        # Monochrome warm tea-sumi interior stipple
        hover = float(rng.uniform(0.002, 0.010))
        sz_norm = float(rng.uniform(0.15, 0.48))
        tn_norm = float(rng.uniform(0.12, 0.34))

    tot_lift = min(0.085, base_lift + hover)
    sz_u6 = int(np.clip(round(sz_norm * 63.0), 1, 63))
    tn_u7 = int(np.clip(round(tn_norm * 127.0), 1, 127))
    packed = ((kind & 0x3) << 13) | (sz_u6 << 7) | tn_u7

    part_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    part_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    part_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    part_i16[i, 3] = int(np.clip(round(tot_lift * 250000.0), 0, 32767))
    part_i16[i, 4] = int(np.clip(packed, 0, 32767))

stroke_b64 = base64.b64encode(stroke_i16.tobytes()).decode("ascii")
part_b64 = base64.b64encode(part_i16.tobytes()).decode("ascii")
ocean_b64 = base64.b64encode(ocean_arr.tobytes()).decode("ascii")

ts_code = f"""// Auto-generated by scripts/bake-sumi-earth.py (npm run bake:sumi) — DO NOT EDIT MANUALLY.
export const SUMI_RIDGE_STROKE_COUNT = {N_STROKES};
export const SUMI_RIDGE_STROKE_STRIDE = 17;
export const SUMI_RIDGE_STROKE_B64 = "{stroke_b64}";

export const SUMI_INK_PARTICLE_COUNT = {N_PARTICLES};
export const SUMI_INK_PARTICLE_B64 = "{part_b64}";

export const SUMI_OCEAN_ARC_COUNT = {N_OCEAN_ARCS};
export const SUMI_OCEAN_ARC_B64 = "{ocean_b64}";
"""

with open(OUT_TS, "w", encoding="utf-8") as f:
    f.write(ts_code)

print(f"Saved {OUT_TS} ({len(ts_code) // 1024} KB: {N_STROKES} curved strokes + {N_PARTICLES} particles + {N_OCEAN_ARCS} water-vein arcs)")
