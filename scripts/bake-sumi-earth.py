#!/usr/bin/env python3
"""
3D Sculptural Qianli-Jiangshan Sumi-e Earth Compiler:
Taller Mountains + Full Antarctica + Real Global Biomes (Grassland Green, Snowfield White, Desert Ash-Grey)
+ Liquid Song Shui-Tu Ocean & 4-Stratum Biome-Aware Particles (`scripts/bake-sumi-earth.py` / `npm run bake:sumi`).

Compiles:
  1. `public/textures/earth-sumi-watercolor.webp` (1536x768 LOSSLESS `exact=True` 4-channel physics field):
       - Channel R: Signed Coastline & Offshore Shelf Distance Field (`128/255` = exact shore).
       - Channel G: Sculptural 3D Topographic Elevation & Mountain Ridge Field `H(u,v) in [0..1]`.
       - Channel B: Dual-Domain Field (`inland`: Tyler Hobbs deformed watercolor wash pools; `ocean`: bathymetry & gyres).
       - Channel A: `128 + round(127 * biome_moisture)` (`>= 128` premultiply-safe everywhere!):
                    * `0.00 .. 0.34`: Arid Deserts & Gobi Steppe (Sahara, Arabia, Taklamakan/Gobi, Outback, Namib, Mojave, Atacama) -> Ash-Grey & Weathered Gobi Sand (`大漠苍灰砂岩`).
                    * `0.35 .. 0.56`: Transitional Sumi Inkstone & Semi-Arid Foothills.
                    * `0.57 .. 1.00`: Verdant Grasslands, Savannas & Monsoon/Temperate Forests (Hulunbuir/Eurasian Steppe, Jiangnan, Savanna, Europe, Prairies, Pampas/Amazon) -> Song Mineral Grassland & Malachite Green (`千里江山草绿/石绿`).
                    (Snowfields & Alpine Snowcaps are evaluated in high-res 3D shader from latitude, Greenland/Antarctica masks, and 3D ridge elevation so snow overlays arid & humid mountains cleanly without false green halos!)
  2. `src/components/globe/sumiRidgeData.ts`:
       - 860 sweeping coast-hugging quadratic Bezier ocean-current sub-arcs (`SUMI_OCEAN_ARC_B64`).
       - 4,800 3D-elevation-matched clustered particles (`SUMI_INK_PARTICLE_B64`):
         * `kind = 0` (1,550): Clustered windward headland & archipelago `母子飞墨` droplets.
         * `kind = 1` (1,250): Elevated 3D mountain-crest `焦墨点苔` + floating `山岚浮雾` vapor motes.
         * `kind = 2` (1,200): Volumetric ascending golden-ivory metropolitan & 6-hub starlight embers.
         * `kind = 3` (800): Biome Spirit Particles — drifting polar/alpine snow crystals (`飞雪冰晶`), grassland malachite-moss `石绿点翠`, and Gobi/Sahara ash-sand wind motes (`大漠风沙`).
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


print("[1/3] Compiling 3D Relief + Real Global Biomes (Grassland/Snowfield/Desert) + Liquid Ocean 4-Channel Field...")

sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 17.0),
    0.5 + 0.5 * np.tanh(signed_dist / 26.0),
).astype(np.float32)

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

tectonic_ridges = ridged3d(wsx * 9.0 + 1.3, wsy * 10.2 - 0.8, wsz * 9.0 + 2.1, octaves=4)
valley_carve = 0.34 + 0.66 * smoothstep(0.22, 0.74, fbm3d(wsx * 6.5 - 1.7, wsy * 9.4 + 1.1, wsz * 6.5 + 0.6, octaves=3))
island_arc_lift = np.exp(-dist_inland / 4.5) * smoothstep(0.3, 2.2, dist_inland) * 0.34

elev_raw = (
    np.tanh((dog_fine * 7.4 + dog_broad * 4.2 + grad_mag * 13.8) * 1.30) * 0.58
    + np.tanh(topo_m * 1.85) * 0.44 * valley_carve * (0.48 + 0.52 * tectonic_ridges)
    + tectonic_ridges * 0.24 * smoothstep(0.03, 0.30, topo_b + 0.08)
    + island_arc_lift
)

ant_pole_blend = smoothstep(-80.0, -88.5, lat_grid)
isotropic_ant_dome = 0.34 + 0.28 * tectonic_ridges * valley_carve
elev_blended = elev_raw * (1.0 - ant_pole_blend) + isotropic_ant_dome * ant_pole_blend

ridge_field = np.clip(elev_blended * smoothstep(0.18, 0.64, land_clean), 0.0, 0.99)
ridge_field = spherical_gaussian(ridge_field, 0.80)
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

# Channel B (Ocean): Translucent Bathymetry & Planetary Gyres
mid_ocean_ridge = ridged3d(wsx * 3.4 - 0.9, wsy * 3.4 + 1.4, wsz * 3.4 - 0.5, octaves=3)
gyre_lat = np.sin(lat_r * 3.0) * np.cos(lat_r) - 0.38 * np.exp(-((lat_grid + 56.0) / 8.5) ** 2)
gyre_turb = fbm3d(sx * 1.8 + 1.2, sy * 2.2 - 0.7, sz * 1.8 + 0.4, octaves=3) - 0.5
ocean_stream_psi = (gyre_lat * 0.85 + gyre_turb * 0.26) * smoothstep(0.0, 14.0, dist_ocean) * smoothstep(82.0, 66.0, np.abs(lat_grid))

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


# ── Channel A (128..255): REAL GLOBAL BIOME MOISTURE & ECOLOGY FIELD ──
# Warped latitude/longitude coordinates so biome transitions look like hand-painted Song mineral washes!
b_lat = lat_grid + (macro_flow - 0.5) * 8.5 + (mid_flow - 0.5) * 3.8
b_lon = lon_grid + (macro_flow - 0.5) * 11.0 + (mid_flow - 0.5) * 4.5


def soft_region(lat_c, lon_c, lat_r_deg, lon_r_deg, power=1.25):
    dlat = np.abs(b_lat - lat_c) / max(1.0, lat_r_deg)
    dlon = np.abs(((b_lon - lon_c + 180.0) % 360.0) - 180.0) / max(1.0, lon_r_deg)
    dist = np.power(np.power(dlat, 2.4) + np.power(dlon, 2.4), 1.0 / 2.4)
    return np.power(smoothstep(1.28, 0.25, dist), power)


# 1) Major World Deserts & Gobi Arid Belts -> Ash-Grey & Weathered Sandstone (low moisture -> 0.04..0.24)
desert_field = np.zeros((H, W), dtype=np.float32)
desert_regions = [
    (23.5, 11.0, 9.5, 26.0, 1.00),    # Sahara Desert (West to Red Sea)
    (24.0, 46.0, 8.5, 13.0, 0.96),    # Arabian Desert & Rub' al Khali
    (31.5, 56.5, 5.5, 10.5, 0.86),    # Iranian / Dasht-e Kavir / Balochistan
    (41.5, 62.0, 5.0, 10.5, 0.82),    # Karakum & Kyzylkum (Central Asia)
    (27.0, 71.5, 4.2, 4.8, 0.85),     # Thar Desert
    (40.5, 84.5, 4.5, 9.5, 0.98),     # Taklamakan Desert (Tarim Basin)
    (42.5, 102.5, 4.8, 12.5, 0.94),   # Gobi, Alashan & Badain Jaran Deserts
    (36.8, 95.0, 3.2, 6.5, 0.82),     # Qaidam Arid Basin
    (-24.5, 128.5, 6.5, 13.5, 0.96),  # Australian Outback (Great Victoria / Gibson / Simpson)
    (-23.5, 18.5, 6.5, 5.8, 0.88),    # Namib & Kalahari Deserts
    (32.5, -111.5, 7.5, 8.0, 0.88),   # Mojave, Sonoran & Great Basin
    (-24.5, -69.0, 8.5, 3.5, 0.90),   # Atacama Desert
    (-44.0, -68.0, 7.0, 4.0, 0.76),   # Patagonian Arid Steppe
    (9.0, 47.0, 5.0, 5.5, 0.78),      # Horn of Africa / Somali Arid Belt
]
for lc, lnc, lr, lnr, w_amp in desert_regions:
    desert_field = np.maximum(desert_field, soft_region(lc, lnc, lr, lnr) * w_amp)

# 2) Major World Grasslands, Savannas & Lush Monsoon/Temperate Forests -> Song Mineral Green (high moisture -> 0.62..0.98)
green_field = np.zeros((H, W), dtype=np.float32)
green_regions = [
    (49.5, 115.0, 5.5, 13.0, 0.92),   # Hulunbuir, Xilingol & Eastern Mongolian Grasslands!
    (51.5, 78.0, 5.5, 34.0, 0.86),    # Eurasian / Kazakh-Siberian Steppe & Forest-Steppe Belt!
    (25.5, 113.0, 9.5, 11.5, 0.94),   # Jiangnan, Lingnan, Sichuan & East China Hills!
    (16.0, 102.5, 9.0, 9.5, 0.96),    # Indo-China Monsoon Grasslands & Forests
    (-1.5, 114.0, 9.5, 24.0, 0.96),   # Malay-Indonesian Archipelago & Borneo/Java/New Guinea
    (36.0, 136.0, 8.5, 9.5, 0.88),    # Japan, Korean Peninsula & Taiwan
    (19.5, 81.5, 8.5, 9.5, 0.90),     # Indian Gangetic Plains, Bengal & Western Ghats
    (-2.0, 22.0, 13.5, 18.5, 0.94),   # Congo Basin & East/Southern African Serengeti Savanna!
    (9.5, -1.0, 4.5, 15.0, 0.84),     # West African Guinean Savanna
    (50.5, 14.0, 8.5, 24.0, 0.90),    # European Temperate Meadows & Woodlands
    (41.0, -90.0, 12.0, 16.0, 0.90),  # North American Great Plains / Prairies & Eastern Woodlands
    (47.0, -122.0, 8.5, 5.0, 0.88),   # Pacific Northwest Lush Forests
    (-8.0, -58.0, 14.0, 17.0, 0.98),  # Amazon & Cerrado
    (-31.0, -58.0, 7.5, 8.5, 0.92),   # South American Pampas Grasslands
    (-30.0, 150.0, 9.5, 5.5, 0.85),   # Eastern Australia Verdant Belt
    (-14.5, 136.0, 4.2, 10.0, 0.82),  # Northern Australia Tropical Savanna
    (-41.5, 173.0, 6.5, 6.5, 0.94),   # New Zealand Pastures & Forests
]
for lc, lnc, lr, lnr, w_amp in green_regions:
    green_field = np.maximum(green_field, soft_region(lc, lnc, lr, lnr) * w_amp)

# Combine baseline coastal moisture + regional green grasslands/forests - arid deserts
coastal_humidity = np.exp(-dist_inland / 24.0) * 0.18 * (1.0 - desert_field * 0.85) * smoothstep(66.0, 48.0, np.abs(lat_grid))
biome_moisture = 0.45 + coastal_humidity + green_field * 0.48 * (1.0 - desert_field * 0.75) - desert_field * 0.52 + (mid_flow - 0.5) * 0.10
biome_moisture = np.clip(biome_moisture, 0.02, 0.98).astype(np.float32)
biome_moisture = spherical_gaussian(biome_moisture, 1.8)

night_base = np.maximum(0.0, night_raw[..., 0] * 0.74 + night_raw[..., 1] * 0.26)
city_field = np.clip(smoothstep(0.055, 0.25, night_base) * smoothstep(0.2, 0.6, land_clean) * smoothstep(-60.0, -50.0, lat_grid), 0.0, 1.0)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(dual_b_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 3] = np.clip(128 + np.round(biome_moisture * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"

land_biome_vals = biome_moisture[land_bin & (lat_grid > -58.0)]
print(
    f"Saved lossless 4-channel 3D Relief + Global Biome + Liquid Ocean field: {OUT_TEX} "
    f"({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err}, "
    f"desert%={(land_biome_vals < 0.34).mean()*100:.1f}%, green%={(land_biome_vals > 0.58).mean()*100:.1f}%)"
)


# ── 2. SHORELINE-RESPECTING SPHERICAL STREAMFUNCTION OCEAN-CURRENT BEZIER ARCS ──
print("[2/3] Tracing 860 sweeping coast-hugging ocean-current Bezier arcs...")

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
print(f"Traced {N_OCEAN_ARCS} sweeping coast-hugging ocean-current Bezier sub-arcs")


# ── 3. 4-FAMILY 3D-ELEVATION-MATCHED PARTICLES (COAST + PEAKS + GOLDEN CITIES + BIOME SNOW/GRASS/SAND SPIRITS) ──
print("[3/3] Sampling 4,800 3D-terrain-matched coastal plumes, mountain motes, city sparks & biome snow/grass/sand particles...")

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

# Match taller +0.088 3D vertex elevation:
shelf_map = smoothstep(0.0, 0.036, sdf_norm - (128.0 / 255.0))
terrain_lift = (0.015 * shelf_map + 0.088 * np.power(np.maximum(0.0, ridge_field), 1.02)) / 1.18

sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)

cluster_gate = 0.06 + 0.94 * (smoothstep(0.36, 0.72, macro_flow * 0.62 + mid_flow * 0.38) ** 1.45)
pole_safe_area = np.maximum(0.0, clat) * smoothstep(-85.0, -76.0, lat_grid)

# Family 3 (Biome Spirit Motes): Snowfield/Alpine Snow Crystals + Grassland Malachite Dian-Tai + Desert Sand Motes!
greenland_box = soft_region(72.0, -40.0, 11.5, 17.0)
snow_zone = np.clip(
    smoothstep(63.0, 73.0, lat_grid)
    + smoothstep(-58.0, -68.0, lat_grid)
    + greenland_box
    + smoothstep(0.76, 0.92, ridge_field) * smoothstep(22.0, 48.0, np.abs(lat_grid)),
    0.0,
    1.0,
)

no_snow_ink = np.clip(1.0 - snow_zone * 0.94, 0.04, 1.0)
w_coast = (
    ((dist_inland >= 0.1) & (dist_inland <= 2.2)).astype(np.float32) * 1.25
    + ((dist_ocean >= 0.1) & (dist_ocean <= 3.0) & (cluster_gate > 0.45)).astype(np.float32) * 0.65
) * cluster_gate * pole_safe_area * np.clip(1.0 - snow_zone * 0.75, 0.15, 1.0)

w_peaks = (
    (smoothstep(0.35, 0.88, ridge_field) ** 1.45)
    * (0.30 + 0.70 * cluster_gate)
    * land_bin
    * pole_safe_area
    * no_snow_ink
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


grass_zone = smoothstep(0.62, 0.88, biome_moisture) * (1.0 - snow_zone) * (1.0 - smoothstep(0.15, 0.45, city_field))
desert_zone = smoothstep(0.34, 0.10, biome_moisture) * (1.0 - snow_zone)

w_biomes = (snow_zone * 0.95 + grass_zone * 1.10 + desert_zone * 0.85) * land_bin * pole_safe_area * (0.35 + 0.65 * cluster_gate)

N_COAST, N_PEAKS, N_CITIES, N_BIOMES = 1550, 1250, 1200, 800
N_PARTICLES = N_COAST + N_PEAKS + N_CITIES + N_BIOMES


def pick_indices(w_map, n_pick):
    p = w_map.ravel().copy()
    p /= np.sum(p)
    return rng.choice(W * H, size=n_pick, replace=False, p=p)


idx_coast = pick_indices(w_coast, N_COAST)
idx_peaks = pick_indices(w_peaks, N_PEAKS)
idx_cities = pick_indices(w_cities, N_CITIES)
idx_biomes = pick_indices(w_biomes, N_BIOMES)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")

all_picks = (
    [(idx, 0) for idx in idx_coast]
    + [(idx, 1) for idx in idx_peaks]
    + [(idx, 2) for idx in idx_cities]
    + [(idx, 3) for idx in idx_biomes]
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
    elif kind == 2:
        hover = float(rng.uniform(0.005, 0.034))
        sz_norm = float(rng.uniform(0.28, 0.86))
        tn_norm = float(rng.uniform(0.76, 0.99))
    else:
        # kind == 3: Encode biome sub-family into tn_norm:
        #   - Snow crystal (`tn_norm in 0.72..0.98`): frost-white drifting snow crystal
        #   - Grassland emerald Dian-Tai (`tn_norm in 0.36..0.64`): Song malachite/spring-grass moss dot
        #   - Desert ash-sand mote (`tn_norm in 0.04..0.28`): weathered Gobi grey-ochre sand dust
        s_val = float(snow_zone[py, px])
        g_val = float(grass_zone[py, px])
        d_val = float(desert_zone[py, px])
        if s_val >= g_val and s_val >= d_val:
            hover = float(rng.uniform(0.008, 0.036))
            sz_norm = float(rng.uniform(0.30, 0.78))
            tn_norm = float(rng.uniform(0.74, 0.98))
        elif g_val >= d_val:
            hover = float(rng.uniform(0.003, 0.018))
            sz_norm = float(rng.uniform(0.26, 0.74))
            tn_norm = float(rng.uniform(0.38, 0.64))
        else:
            hover = float(rng.uniform(0.006, 0.028))
            sz_norm = float(rng.uniform(0.22, 0.68))
            tn_norm = float(rng.uniform(0.05, 0.28))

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
print(f"Saved 4-Family Particle & Ocean Streamline Table: {OUT_TS} ({os.path.getsize(OUT_TS) // 1024} KB)")
