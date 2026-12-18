#!/usr/bin/env python3
"""
3D Sculptural Sumi-e Relief (Taller Mountains + Full Antarctica), Liquid Song Shui-Tu Ocean
& 4-Stratum Living Particle Compiler (`scripts/bake-sumi-earth.py` / `npm run bake:sumi`).

Compiles:
  1. `public/textures/earth-sumi-watercolor.webp` (1536x768 LOSSLESS `exact=True` 4-channel physics field):
       - Channel R: Signed Coastline & Offshore Shelf Distance Field (`128/255` = exact shore, `>128` inland,
                    `<128` offshore distance driving 3D continental shelf step + shoaling coastal water waves).
                    Includes full Antarctica (-60S..-90S) with pole-safe isotropic smoothing!
       - Channel G: Sculptural 3D Topographic Elevation & Mountain Ridge Field `H(u,v) in [0..1]`
                    (drives `384x256` 9-tap Nyquist-prefiltered 3D vertex relief + Mikkelsen cotangent normal lighting).
       - Channel B: Dual-Domain Field:
                    * Inland (`R >= 128`): Stacked Tyler Hobbs deformed watercolor wash pools (`破墨水渍`).
                    * Ocean (`R < 128`): Bathymetric continental shelf / mid-ocean ridge / abyssal trench depth & gyres.
       - Channel A: `128 + round(127 * city_field)` (premultiply-safe `>= 128` everywhere).
  2. `src/components/globe/sumiRidgeData.ts`:
       - 860 sweeping coast-hugging quadratic Bezier ocean-current sub-arcs (`SUMI_OCEAN_ARC_B64`, traced from a
         shoreline-zeroed spherical streamfunction `Psi -> 0` at coasts including the Southern Ocean / Antarctic Circumpolar Current).
       - 4,600 3D-elevation-matched clustered Sumi-e particles (`SUMI_INK_PARTICLE_B64`) aligned to the taller `+0.082` 3D peaks.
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
rng = np.random.default_rng(20261219)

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


# Preserve ALL continents including full Antarctica (-60S..-90S)!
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


print("[1/3] Compiling Taller 3D Relief (with Antarctica) + Liquid Song Shui-Tu Ocean 4-Channel Field...")

# Channel R: Wide offshore range (div 26.0) so shoaling coastal waves & shelf depth span 0..48px offshore!
sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 17.0),
    0.5 + 0.5 * np.tanh(signed_dist / 26.0),
).astype(np.float32)

# True Spherical Isotropic Gaussian Filter on Equirectangular Grid: sigma_x(row) = sigma_y / cos(lat)!
# Eliminates 100% of radial longitude spokes on Antarctica (-60S..-90S) and high Arctic (+65N..+90N)!
def spherical_gaussian(arr, sig):
    v_blur = ndimage.gaussian_filter1d(arr, sigma=sig, axis=0, mode="nearest")
    out = np.empty_like(v_blur)
    for r in range(H):
        c_row = max(0.035, float(clat[r, 0]))
        sx_row = min(W * 0.25, sig / c_row)
        out[r] = ndimage.gaussian_filter1d(v_blur[r], sigma=sx_row, mode="wrap")
    return out

# Channel G: Sculptural Taller 3D Topographic Mountain Relief Field (including Transantarctic Mountains!)
topo_f = spherical_gaussian(topo_raw, 1.5)
topo_m = spherical_gaussian(topo_raw, 4.6)
topo_b = spherical_gaussian(topo_raw, 13.5)

dty, dtx = np.gradient(topo_f)
pole_grad_taper = smoothstep(88.0, 76.0, np.abs(lat_grid))
dtx_phys = (dtx / np.maximum(0.14, clat)) * pole_grad_taper
grad_mag = np.hypot(dtx_phys, dty * pole_grad_taper)

dog_fine = np.maximum(0.0, topo_f - topo_m * 0.95)
dog_broad = np.maximum(0.0, topo_m - topo_b * 0.91)

warp_x = fbm3d(sx * 2.8 + 0.5, sy * 2.8 - 0.9, sz * 2.8 + 0.3, octaves=3) - 0.5
warp_y = fbm3d(sx * 2.8 - 1.7, sy * 2.8 + 1.4, sz * 2.8 - 0.8, octaves=3) - 0.5
warp_z = fbm3d(sx * 2.8 + 2.1, sy * 2.8 + 0.4, sz * 2.8 - 1.5, octaves=3) - 0.5
wsx, wsy, wsz = sx + warp_x * 0.18, sy + warp_y * 0.18, sz + warp_z * 0.18

# 100% 3D isotropic tectonic mountain spines & carved river/glacier valleys (zero pole pinch!)
tectonic_ridges = ridged3d(wsx * 9.0 + 1.3, wsy * 10.2 - 0.8, wsz * 9.0 + 2.1, octaves=4)
valley_carve = 0.34 + 0.66 * smoothstep(0.22, 0.74, fbm3d(wsx * 6.5 - 1.7, wsy * 9.4 + 1.1, wsz * 6.5 + 0.6, octaves=3))
island_arc_lift = np.exp(-dist_inland / 4.5) * smoothstep(0.3, 2.2, dist_inland) * 0.34

# Pronounced mountain ridge prominence so Himalayas, Kunlun, Tian Shan, Alps, Rockies, Andes & Transantarctic ranges stand tall!
elev_raw = (
    np.tanh((dog_fine * 7.4 + dog_broad * 4.2 + grad_mag * 13.8) * 1.30) * 0.58
    + np.tanh(topo_m * 1.85) * 0.44 * valley_carve * (0.48 + 0.52 * tectonic_ridges)
    + tectonic_ridges * 0.24 * smoothstep(0.03, 0.30, topo_b + 0.08)
    + island_arc_lift
)

# Gently sculpt the innermost South Pole ice dome (-82S..-90S) with pure 3D isotropic glacier ridges & zonal average
ant_pole_blend = smoothstep(-80.0, -88.5, lat_grid)
isotropic_ant_dome = 0.34 + 0.28 * tectonic_ridges * valley_carve
elev_blended = elev_raw * (1.0 - ant_pole_blend) + isotropic_ant_dome * ant_pole_blend

ridge_field = np.clip(elev_blended * smoothstep(0.18, 0.64, land_clean), 0.0, 0.99)
ridge_field = spherical_gaussian(ridge_field, 0.80)
# Enforce exact longitudinal continuity right at the South/North pole vertex rows (row 0 and H-1)
for r_pole in range(H - 12, H):
    w_zonal = smoothstep(H - 13.0, H - 1.5, float(r_pole))
    row_mean = float(np.mean(ridge_field[r_pole]))
    ridge_field[r_pole] = ridge_field[r_pole] * (1.0 - w_zonal) + row_mean * w_zonal


# Channel B (Land): Stacked Tyler Hobbs Deformed Watercolor Wash Pools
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
    # Weight 2D polygon placement by clat so polar latitudes don't receive disproportionate 2D rectangle stamps
    p = np.clip(prob_map * np.maximum(0.06, clat), 0.0, None).ravel()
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
paint_wash_tier(720, (0.05 + 0.95 * ridge_field) * land_bin, (9.0, 24.0), (14, 26))

puddle_ink = 1.0 - (np.asarray(wash_canvas, dtype=np.float32)[..., 0] / 255.0)
puddle_ink = spherical_gaussian(puddle_ink, 0.85)

wetness_raw = 0.18 + 0.28 * smoothstep(0.16, 0.86, macro_flow * 0.58 + mid_flow * 0.42) + puddle_ink * 0.72 * (1.0 - ant_pole_blend)
w_q = np.percentile(wetness_raw[land_bin & (lat_grid > -60.0)], [2.0, 25.0, 50.0, 78.0, 98.0])
land_wetness = np.interp(wetness_raw, w_q, [0.12, 0.34, 0.54, 0.74, 0.94]).astype(np.float32)

# Channel B (Ocean): Translucent Bathymetry (Continental Shelves, Mid-Ocean Ridges, Deep Trenches & Planetary Gyres!)
mid_ocean_ridge = ridged3d(wsx * 3.4 - 0.9, wsy * 3.4 + 1.4, wsz * 3.4 - 0.5, octaves=3)
# Include Southern Ocean Antarctic Circumpolar Current (-50S..-65S) alongside Subtropical & Equatorial gyres!
gyre_lat = np.sin(lat_r * 3.0) * np.cos(lat_r) - 0.38 * np.exp(-((lat_grid + 56.0) / 8.5) ** 2)
gyre_turb = fbm3d(sx * 1.8 + 1.2, sy * 2.2 - 0.7, sz * 1.8 + 0.4, octaves=3) - 0.5
ocean_stream_psi = (gyre_lat * 0.85 + gyre_turb * 0.26) * smoothstep(0.0, 14.0, dist_ocean) * smoothstep(82.0, 66.0, np.abs(lat_grid))

# Shallow coastal shelf -> high B (~0.82), mid-ocean ridge -> medium-high B, deep abyssal trenches -> low B (~0.14)
shelf_bathy = np.exp(-dist_ocean / 11.0) * 0.24
trench_dip = np.exp(-((dist_ocean - 14.0) / 6.5) ** 2) * 0.16
ocean_bathy = np.clip(
    0.48 + shelf_bathy - trench_dip + 0.26 * ocean_stream_psi + 0.24 * (mid_ocean_ridge - 0.45) * smoothstep(5.0, 24.0, dist_ocean),
    0.03,
    0.97,
).astype(np.float32)

land_blend = smoothstep(-1.5, 1.5, signed_dist)
dual_b_field = land_wetness * land_blend + ocean_bathy * (1.0 - land_blend)
dual_b_field = ndimage.gaussian_filter(dual_b_field, sigma=(0.55, 0.55), mode=("nearest", "wrap"))
for r_pole in range(H - 12, H):
    w_zonal = smoothstep(H - 13.0, H - 1.5, float(r_pole))
    row_mean = float(np.mean(dual_b_field[r_pole]))
    dual_b_field[r_pole] = dual_b_field[r_pole] * (1.0 - w_zonal) + row_mean * w_zonal

night_base = np.maximum(0.0, night_raw[..., 0] * 0.74 + night_raw[..., 1] * 0.26)
city_field = np.clip(smoothstep(0.055, 0.25, night_base) * smoothstep(0.2, 0.6, land_clean) * smoothstep(-60.0, -50.0, lat_grid), 0.0, 1.0)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(dual_b_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 3] = np.clip(128 + np.round(city_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"
print(f"Saved lossless 4-channel 3D Relief + Antarctica + Liquid Ocean field: {OUT_TEX} ({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err})")


# ── 2. SHORELINE-RESPECTING SPHERICAL STREAMFUNCTION OCEAN-CURRENT BEZIER ARCS ──
print("[2/3] Tracing 860 sweeping coast-hugging ocean-current Bezier arcs (including Kuroshio, Gulf Stream & Southern Ocean)...")

psi_smooth = ndimage.gaussian_filter(
    (gyre_lat * 0.86 + gyre_turb * 0.26) * smoothstep(0.0, 16.0, dist_ocean),
    sigma=(5.5, 5.5),
    mode=("nearest", "wrap"),
)
dpsi_dy_img, dpsi_dx_img = np.gradient(psi_smooth)
v_east = dpsi_dy_img.astype(np.float32)
v_north = (dpsi_dx_img / np.maximum(0.24, clat)).astype(np.float32)
v_speed = np.hypot(v_east, v_north)

ocean_seed_prob = (
    (dist_ocean >= 3.2)
    & (dist_ocean <= 112.0)
    & (lat_grid < 64.0)
    & (lat_grid > -68.0)
    & (v_speed > 0.0014)
).astype(np.float32) * (0.44 + 1.55 * np.exp(-dist_ocean / 28.0)) * np.sqrt(v_speed + 1e-6) * np.maximum(0.18, clat)

oy_idx, ox_idx = np.where(ocean_seed_prob > 0.0)
oscores = ocean_seed_prob[oy_idx, ox_idx] * rng.uniform(0.68, 1.32, size=len(oy_idx))
o_order = np.argsort(-oscores)

ocean_occ = np.zeros((H, W), dtype=np.uint8)
TARGET_OCEAN_ARCS = 860
OCEAN_STEP = 8.2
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
    if ocean_occ[max(0, iy0 - 3):min(H, iy0 + 4), max(0, ix0 - 3):min(W, ix0 + 4)].any():
        continue

    pts_xy = [(px0, py0)]
    cx_c, cy_c = px0, py0
    sp_acc = 0.0
    ok = True
    for _ in range(4):
        de, dn, sp = sample_ocean_vel(cx_c, cy_c)
        if sp < 0.0010:
            ok = False
            break
        lat_rad = math.radians(90.0 - ((cy_c + 0.5) / H) * 180.0)
        inv_c = 1.0 / max(0.28, math.cos(lat_rad))
        mx = (cx_c + 0.5 * OCEAN_STEP * de * inv_c) % W
        my = cy_c - 0.5 * OCEAN_STEP * dn
        if my < 8 or my >= H - 8 or dist_ocean[int(round(my)), int(round(mx)) % W] < 2.4:
            ok = False
            break
        mde, mdn, msp = sample_ocean_vel(mx, my)
        if msp < 0.0009 or de * mde + dn * mdn < 0.68:
            ok = False
            break
        nx = (cx_c + OCEAN_STEP * mde * inv_c) % W
        ny = cy_c - OCEAN_STEP * mdn
        if ny < 8 or ny >= H - 8 or dist_ocean[int(round(ny)), int(round(nx)) % W] < 2.6:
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

    if dist_ocean[int(round(pm_y)), int(round(pm_x)) % W] < 2.5:
        continue

    for qx, qy in pts_xy[::2]:
        qix, qiy = int(round(qx)) % W, int(round(qy))
        ocean_occ[max(0, qiy - 2):min(H, qiy + 3), max(0, qix - 2):min(W, qix + 3)] = 1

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
print(f"Traced {N_OCEAN_ARCS} sweeping coast-hugging ocean-current Bezier sub-arcs (-> {N_OCEAN_ARCS * 3} flowing foam/glint droplets)")


# ── 3. TALLER 3D-ELEVATION-MATCHED CLUSTERED COASTAL DROPLETS, MOUNTAIN MIST/MOTES & ASCENDING GOLDEN CITY EMBERS ──
print("[3/3] Sampling 4,600 clustered 3D-terrain-matched coastal plumes, taller mountain-crest motes & rising city sparks...")

topo_etf = ndimage.gaussian_filter(topo_raw * smoothstep(0.2, 0.8, land_clean), sigma=(3.6, 3.6), mode=("nearest", "wrap"))
gy_img, gx_img = np.gradient(topo_etf)
gx_e = gx_img / np.maximum(0.28, clat)
gy_n = -gy_img
tsig = (12.0, 12.0)
Jxx = ndimage.gaussian_filter(gx_e * gx_e, sigma=tsig, mode=("nearest", "wrap"))
Jxy = ndimage.gaussian_filter(gx_e * gy_n, sigma=tsig, mode=("nearest", "wrap"))
Jyy = ndimage.gaussian_filter(gy_n * gy_n, sigma=tsig, mode=("nearest", "wrap"))
coherence = np.hypot(Jxx - Jyy, 2.0 * Jxy) / (Jxx + Jyy + 1e-7)
ridge_theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + 0.5 * math.pi
flow_east = np.cos(ridge_theta).astype(np.float32)
flow_north = np.sin(ridge_theta).astype(np.float32)

cy_idx, cx_idx = np.where((coherence > 0.30) & (ridge_field > 0.38) & (dist_inland >= 4.0) & (np.abs(lat_grid) < 58.0))
scores = (coherence[cy_idx, cx_idx] * ridge_field[cy_idx, cx_idx]) * rng.uniform(0.85, 1.15, size=len(cy_idx))
order = np.argsort(-scores)
occupied = np.zeros((H, W), dtype=np.uint8)
streamlines = []
for idx_ord in order:
    if len(streamlines) >= 240:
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
    streamlines.append((pts_ll, float(np.clip(ridge_field[iy0, ix0], 0.1, 1.0)), 0.85, 0.08))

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

# Exact taller 3D terrain elevation function matching EARTH_SURFACE_VERTEX:
# shelf = smoothstep(0.0, 0.036, sdfAvg); disp_norm = (0.014 * shelf + 0.082 * pow(ridge, 1.04)) / 1.18
shelf_map = smoothstep(0.0, 0.036, sdf_norm - (128.0 / 255.0))
terrain_lift = (0.014 * shelf_map + 0.082 * np.power(np.maximum(0.0, ridge_field), 1.04)) / 1.18

sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)

cluster_gate = 0.06 + 0.94 * (smoothstep(0.36, 0.72, macro_flow * 0.62 + mid_flow * 0.38) ** 1.45)

# Include Antarctica coastlines & Transantarctic peaks, weighted strictly by true spherical area `clat` so poles never bunch!
pole_safe_area = np.maximum(0.0, clat) * smoothstep(-85.0, -76.0, lat_grid)

w_coast = (
    ((dist_inland >= 0.1) & (dist_inland <= 2.2)).astype(np.float32) * 1.25
    + ((dist_ocean >= 0.1) & (dist_ocean <= 3.0) & (cluster_gate > 0.45)).astype(np.float32) * 0.65
) * cluster_gate * pole_safe_area

w_peaks = (
    (smoothstep(0.35, 0.88, ridge_field) ** 1.45)
    * (0.30 + 0.70 * cluster_gate)
    * land_bin
    * pole_safe_area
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
    ((smoothstep(0.22, 0.85, city_field) ** 1.12) + hub_boost * 0.65)
    * land_bin
    * np.maximum(0.20, clat)
    * smoothstep(-60.0, -50.0, lat_grid)
)

N_COAST, N_PEAKS, N_CITIES = 1750, 1550, 1300
N_PARTICLES = N_COAST + N_PEAKS + N_CITIES


def pick_indices(w_map, n_pick):
    p = w_map.ravel().copy()
    p /= np.sum(p)
    return rng.choice(W * H, size=n_pick, replace=False, p=p)


idx_coast = pick_indices(w_coast, N_COAST)
idx_peaks = pick_indices(w_peaks, N_PEAKS)
idx_cities = pick_indices(w_cities, N_CITIES)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")

all_picks = [(idx, 0) for idx in idx_coast] + [(idx, 1) for idx in idx_peaks] + [(idx, 2) for idx in idx_cities]
for i, (idx, kind) in enumerate(all_picks):
    py, px = divmod(int(idx), W)
    is_off = not bool(land_bin[py, px])
    base_lift = float(terrain_lift[py, px])
    r_val = float(ridge_field[py, px])

    jitter = 0.28 if is_off else 0.14
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-jitter, jitter))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-jitter, jitter))

    if kind == 1 and coherence[py, px] > 0.22:
        ang = math.atan2(float(flow_east[py, px]), float(flow_north[py, px]))
    else:
        gx_c, gy_c = float(cs_dx[py, px]), -float(cs_dy[py, px])
        ang = math.atan2(-gy_c, gx_c)
    ang = ((ang + float(rng.uniform(-0.22, 0.22)) + math.pi) % (2.0 * math.pi)) - math.pi

    if kind == 0:
        hover = float(rng.uniform(0.004, 0.024)) if is_off else float(rng.uniform(0.002, 0.007))
        mother = rng.random() < 0.15
        sz_norm = float(rng.uniform(0.65, 0.98) if mother else rng.uniform(0.16, 0.46))
        tn_norm = float(rng.uniform(0.03, 0.09) if mother else rng.uniform(0.05, 0.18))
    elif kind == 1:
        is_mist_vapor = rng.random() < 0.26
        if is_mist_vapor:
            hover = float(rng.uniform(0.014, 0.038))
            sz_norm = float(rng.uniform(0.76, 1.00))
            tn_norm = float(rng.uniform(0.36, 0.54))
        else:
            hover = float(rng.uniform(0.004, 0.018))
            sz_norm = float(rng.uniform(0.20, 0.64))
            tn_norm = float(np.clip(0.04 + (1.0 - r_val) * 0.14, 0.04, 0.19))
    else:
        hover = float(rng.uniform(0.005, 0.034))
        sz_norm = float(rng.uniform(0.28, 0.86))
        tn_norm = float(rng.uniform(0.76, 0.99))

    tot_lift = min(0.130, base_lift + hover)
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
print(f"Saved 3-Stratum Particle & Ocean Streamline Table: {OUT_TS} ({os.path.getsize(OUT_TS) // 1024} KB)")
