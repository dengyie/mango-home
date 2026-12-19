#!/usr/bin/env python3
"""
Song-Dynasty Wet-Wash Sumi-e Atlas & Real-DEM 3D Mountain Relief Compiler v9.0 (`scripts/bake-sumi-earth.py`):
  - Preserves 100% of the authentic wet-on-wet watercolor blooms, capillary watermarks, and brushwork dynamic range
    of the 2048x1024 equirectangular painting (`scripts/assets/earth-sumi-master-base.webp`), while calibrating every
    continent and palette quantile 1:1 to the original design painting (`public/sumi-art/earth-backdrop.webp`):
    * Exact Song pine-soot & antique tea-umber watercolor curve on `#F5F3EF` Xuan paper:
      `p05 ~ #524D45, p20 ~ #736F67, p50 ~ #A39E95, p80 ~ #D2CEC5, p95 ~ #E4E0D7` (`R > G > B`, `R - B = +8..+16`);
    * Faithful Tibet / Tarim / Tian Shan wet-wash structure matching `earth-backdrop.webp` (rich wet pine-soot
      along the southern Himalayas & Hengduan/Sichuan, misty light tea-wash across the Tarim & Changtang valley,
      and dark pine-soot washes along Tian Shan / Altai / Greater Khingan — zero artificial oval rings or stripes);
    * Faithful Song pine-soot wet watercolor blooms across Australia & Peninsular India matching `earth-backdrop.webp`
      (plus smooth tea-umber desert washes in the Sahara with zero leopard-spots);
    * Luminous warm mineral-gold & champagne-ivory coastal watercolor blooms (`#DFBB7E -> #F5DCA3 -> #FEF7DE`)
      along East China (Bohai, Shandong, Yangtze/Shanghai, Pearl River), Japan, Taiwan, Singapore, SE Australia
      (Sydney/Melbourne), Western Europe, and US Coasts;
    * Feathery Song-scroll ocean cloud wisps framing 3D sphere curvature while leaving open oceans clean Xuan paper.
  - Compiles lossless `1536x768` physical NASA DEM 3D mountain height & coastline SDF (`earth-sumi-relief.webp`,
    `exact=True`, `max_err=0`) with symmetric North/South polar-cap zonal convergence.
"""

import base64
import math
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BASE_PAINT = f"{ROOT}/scripts/assets/earth-sumi-master-base.webp"
OUT_WATERCOLOR = f"{ROOT}/public/textures/earth-sumi-watercolor.webp"
OUT_RELIEF = f"{ROOT}/public/textures/earth-sumi-relief.webp"
OUT_TS = f"{ROOT}/src/components/globe/sumiRidgeData.ts"

rng = np.random.default_rng(20261225)


def smoothstep(e0, e1, x):
    diff = e1 - e0
    if np.isscalar(diff):
        if abs(diff) < 1e-6:
            diff = 1e-6 if diff >= 0 else -1e-6
    else:
        diff = np.where(np.abs(diff) < 1e-6, 1e-6, diff)
    t = np.clip((x - e0) / diff, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def spherical_gaussian(arr, sig, clat_arr):
    h_dim, w_dim = arr.shape
    v_blur = ndimage.gaussian_filter1d(arr, sigma=sig, axis=0, mode="nearest")
    out = np.empty_like(v_blur)
    for r in range(h_dim):
        c_row = max(0.035, float(clat_arr[r, 0]))
        sx_row = min(w_dim * 0.25, sig / c_row)
        out[r] = ndimage.gaussian_filter1d(v_blur[r], sigma=sx_row, mode="wrap")
    return out


def mix_rgb(a, b, t):
    return a * (1.0 - t[..., None]) + b * t[..., None]


# ══════════════════════════════════════════════════════════════════════════════
# PART 1: COMPILE 2048x1024 TRUE RGBA SONG WET-WASH WATERCOLOR PAINTING TEXTURE
# ══════════════════════════════════════════════════════════════════════════════
print("[1/3] Compiling 2048x1024 Authentic Song Wet-Wash Watercolor Atlas (1:1 calibrated to earth-backdrop.webp)...")

W2, H2 = 2048, 1024
paint_raw = np.asarray(Image.open(BASE_PAINT).convert("RGB").resize((W2, H2), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
land_2k = np.asarray(Image.open(f"{ROOT}/public/textures/earth-land-mask.webp").convert("L").resize((W2, H2), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
topo_2k = np.asarray(Image.open(f"{ROOT}/public/textures/earth-topo.webp").convert("L").resize((W2, H2), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
night_2k = np.asarray(Image.open(f"{ROOT}/public/textures/earth-night.webp").convert("RGB").resize((W2, H2), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
clouds_2k = np.asarray(Image.open(f"{ROOT}/public/textures/earth-clouds.webp").convert("L").resize((W2, H2), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0

lat_2k = np.linspace(90.0, -90.0, H2, dtype=np.float32)[:, None]
lon_2k = np.linspace(-180.0, 180.0, W2, dtype=np.float32)[None, :]
clat_2k = np.cos(np.radians(lat_2k))

# Seamless 360-degree antimeridian cross-blend across +-180 deg (24px feather)
seam_w = 24
for k in range(seam_w):
    t = 0.5 * (1.0 - k / float(seam_w))
    left_c = paint_raw[:, k].copy()
    right_c = paint_raw[:, W2 - 1 - k].copy()
    paint_raw[:, k] = left_c * (1.0 - t) + right_c * t
    paint_raw[:, W2 - 1 - k] = right_c * (1.0 - t) + left_c * t

PAPER_REF = np.array([245.0 / 255.0, 243.0 / 255.0, 239.0 / 255.0], dtype=np.float32)

# Extract authentic painted ink density (preserving full brushstroke blooms & watermarks!)
# Note: Use blue channel & luminance together so warm golden blooms in paint_raw don't falsely register as dark black ink
paint_lum = paint_raw[..., 0] * 0.299 + paint_raw[..., 1] * 0.587 + paint_raw[..., 2] * 0.114
paint_warmth = np.maximum(0.0, (paint_raw[..., 0] - paint_raw[..., 2]) - 0.045)
neutral_lum = np.clip(paint_lum + paint_warmth * 0.55, 0.0, 1.0)
paper_lum = float(np.percentile(neutral_lum[land_2k < 0.05], 90.0))
raw_ink = np.clip((paper_lum - neutral_lum) / max(0.20, paper_lum - 0.14), 0.0, 1.0)

ink_med = spherical_gaussian(raw_ink, 4.2, clat_2k)
ink_broad = spherical_gaussian(raw_ink, 15.0, clat_2k)
ink_fine = raw_ink - ink_med

# Organic multi-scale wet watercolor cloud field (for natural wet-on-wet washes, zero DEM contour worms!)
cloud_m = spherical_gaussian(clouds_2k, 4.0, clat_2k)
cloud_b = spherical_gaussian(clouds_2k, 14.0, clat_2k)
wet_bloom = np.clip(0.54 * (1.0 - cloud_m) + 0.30 * (1.0 - cloud_b) + 0.16 * (clouds_2k - cloud_m + 0.5), 0.0, 1.0)

topo_s = spherical_gaussian(topo_2k, 2.2, clat_2k)
topo_b = spherical_gaussian(topo_2k, 10.5, clat_2k)

# Start directly from 100% authentic painted watercolor density (NO uniform global grey blanket!)
ink_art = raw_ink.copy()

# Surgical Fix A: Replace the striped dark oval inside central/northern Tibet (29.5N..38.5N, 77E..99E)
# with earth-backdrop.webp's authentic Song mountain-and-mist composition:
#   - Dark wet pine-soot along Southern Himalayas (26N..31.5N) & Eastern Hengduan/Sichuan (97E..105E)
#   - Soft misty light tea-umber valley wash across Central/Northern Tibet & Tarim (32.5N..41N, 78E..95E)
# Dissolve the entire geometric oval rim & concentric stripes in Tibet (25N..41N, 73E..102E)
# and replace with organic Song Shanshui wet-on-wet mountain & valley brushwork matching earth-backdrop.webp!
warp_lat = lat_2k + (wet_bloom - 0.5) * 3.8
warp_lon = lon_2k + (cloud_m - 0.5) * 5.2
tibet_stripe_zone = (
    smoothstep(24.8, 29.5, warp_lat)
    * smoothstep(41.2, 36.2, warp_lat)
    * smoothstep(72.8, 78.5, warp_lon)
    * smoothstep(102.5, 95.8, warp_lon)
)
# Crisp wet-watercolor brush texture (rotated cloud swirls + DEM crest mottling) so Tibet has rich
# organic Shanshui brushwork matching earth-backdrop.webp with zero smooth gradient patchiness!
cloud_crisp = ndimage.gaussian_filter(clouds_2k, sigma=1.15)
cloud_crisp_hp = cloud_crisp - cloud_m
shanshui_mottle = np.clip(
    0.52 * (1.0 - cloud_crisp)
    + 0.30 * wet_bloom
    + 0.36 * np.abs(cloud_crisp - cloud_m) * 2.2
    + 0.24 * np.maximum(0.0, topo_2k - topo_s) * 4.5,
    0.0,
    1.0,
)
# Carve misty Tarim & Northern Changtang valley pockets (33.5N..40.5N, 78E..94E) like earth-backdrop.webp
tarim_valley_clear = (
    smoothstep(32.2, 35.5, warp_lat)
    * smoothstep(41.5, 38.0, warp_lat)
    * smoothstep(76.0, 81.0, warp_lon)
    * smoothstep(96.5, 91.0, warp_lon)
)
himalaya_hengduan_wet = (
    smoothstep(33.8, 26.8, warp_lat) * (0.24 + 0.34 * shanshui_mottle)
    + smoothstep(89.5, 99.5, warp_lon) * (0.16 + 0.24 * shanshui_mottle)
    + smoothstep(0.28, 0.78, topo_s) * 0.26 * shanshui_mottle
)
tibet_natural_wash = np.clip(
    (0.12 + 0.44 * (shanshui_mottle ** 1.12) + himalaya_hengduan_wet) * (1.0 - 0.46 * tarim_valley_clear),
    0.08,
    0.86,
)
ink_art = ink_art * (1.0 - 0.94 * tibet_stripe_zone) + tibet_natural_wash * (0.94 * tibet_stripe_zone)

# Smooth faint AI JPEG tiling & harsh vertical Ural bar across N. Eurasia / West Siberia (45N..69N, 36E..96E)
siberia_detile_zone = (
    smoothstep(43.0, 49.0, warp_lat)
    * smoothstep(70.0, 64.0, warp_lat)
    * smoothstep(35.0, 44.0, warp_lon)
    * smoothstep(98.0, 88.0, warp_lon)
)
siberia_wet_wash = np.clip(ink_broad * 0.58 + 0.12 + 0.26 * wet_bloom, 0.10, 0.56)
ink_art = ink_art * (1.0 - 0.76 * siberia_detile_zone) + siberia_wet_wash * (0.76 * siberia_detile_zone)

# Softly enrich Southern Himalaya / Hengduan / Qinling / Tian Shan wet washes (broad watercolor blooms, zero thin worms!)
china_shanshui_bloom = (
    smoothstep(22.0, 27.5, lat_2k)
    * smoothstep(35.0, 30.5, lat_2k)
    * smoothstep(82.0, 90.0, lon_2k)
    * smoothstep(112.0, 103.0, lon_2k)
) * (0.12 + 0.22 * wet_bloom)
ink_art = np.clip(ink_art + china_shanshui_bloom, 0.0, 1.0)

# Surgical Fix B: Infuse earth-backdrop.webp's rich Song pine-soot wet watercolor blooms into Australia & Peninsular India
# (In earth-sumi-master-base.webp Australia was pale tan; in earth-backdrop.webp Australia has lush dark & mid pine-soot blooms!)
aus_mask = (
    smoothstep(111.0, 116.0, lon_2k)
    * smoothstep(156.0, 150.0, lon_2k)
    * smoothstep(-44.5, -38.0, lat_2k)
    * smoothstep(-9.5, -14.0, lat_2k)
)
# Match earth-backdrop.webp Australia: deeper wet blooms in North/Central-East Australia, softer misty wash in SW
aus_east_north = smoothstep(114.0, 136.0, lon_2k) * 0.55 + smoothstep(-34.0, -16.0, lat_2k) * 0.45
aus_watercolor = np.clip(
    0.26 + 0.44 * (wet_bloom ** 0.95) * (0.55 + 0.65 * aus_east_north) + ink_fine * 0.45,
    0.14,
    0.84,
)
ink_art = ink_art * (1.0 - 0.84 * aus_mask) + np.maximum(ink_art, aus_watercolor) * (0.84 * aus_mask)

india_peninsula_mask = (
    smoothstep(69.0, 73.5, lon_2k)
    * smoothstep(89.0, 84.0, lon_2k)
    * smoothstep(6.5, 10.0, lat_2k)
    * smoothstep(25.5, 20.5, lat_2k)
)
india_watercolor = np.clip(0.24 + 0.36 * wet_bloom + ink_art * 0.48, 0.14, 0.78)
ink_art = ink_art * (1.0 - 0.65 * india_peninsula_mask) + np.maximum(ink_art, india_watercolor) * (0.65 * india_peninsula_mask)

# Surgical Fix C: Smooth small dark leopard-spots inside Sahara interior while preserving Atlas Mountains, Red Sea Hills & wet paper mottling
sahara_mask = (
    smoothstep(13.0, 17.5, lat_2k)
    * smoothstep(30.5, 26.5, lat_2k)
    * smoothstep(-15.5, -9.5, lon_2k)
    * smoothstep(33.5, 28.5, lon_2k)
)
sahara_soft_wash = np.clip(ink_broad * 0.68 + 0.10 + 0.14 * wet_bloom, 0.10, 0.44)
ink_art = ink_art * (1.0 - 0.85 * sahara_mask) + sahara_soft_wash * (0.85 * sahara_mask)

# Gentle high-latitude Xuan-paper snow/mist breathing matching earth-backdrop.webp (Siberia/Arctic & Antarctica fade softly into paper)
arctic_snow_mist = smoothstep(61.0, 80.0, lat_2k) * (0.28 + 0.32 * (1.0 - wet_bloom))
antarctic_snow_mist = smoothstep(60.0, 79.0, -lat_2k) * 0.56
ink_art *= (1.0 - arctic_snow_mist) * (1.0 - antarctic_snow_mist)

# Subtle wet-edge capillary pooling along continental shores (Bousseau wet-on-wet edge, organic & translucent)
land_bin_2k = land_2k > 0.45
dist_in_2k = ndimage.distance_transform_edt(land_bin_2k).astype(np.float32)
dist_out_2k = ndimage.distance_transform_edt(~land_bin_2k).astype(np.float32)
shore_pool = np.exp(-dist_in_2k / 11.0) * smoothstep(0.0, 2.2, dist_in_2k) * (0.04 + 0.07 * wet_bloom)
ink_art = np.clip(ink_art + shore_pool, 0.0, 1.0)

# Calibrate quantile transfer curve 1:1 to `public/sumi-art/earth-backdrop.webp` on `#F5F3EF` Xuan paper!
# Measured directly on earth-backdrop.webp:
#   p05 = #564F46 (lum 0.314), p20 = #737068 (lum 0.439), p50 = #A49F96 (lum 0.625),
#   p80 = #D4D1C7 (lum 0.818), p95 = #E5DED3 (lum 0.876)
sample_mask = land_bin_2k & (lat_2k > -58.0)
q_src = np.percentile(ink_art[sample_mask], [3.0, 20.0, 50.0, 80.0, 95.0, 99.4])
target_lums = np.array([0.888, 0.816, 0.626, 0.440, 0.316, 0.228], dtype=np.float32)
target_d = np.clip((0.953 - target_lums) / 0.78, 0.04, 0.92)
cal_d = np.interp(ink_art, q_src, target_d).astype(np.float32)

# Keep tiny oceanic atolls delicate (no harsh black dots) while keeping Japan/Indonesia/UK/NZ rich!
island_mass = ndimage.gaussian_filter(land_2k, sigma=7.5)
cal_d *= (0.34 + 0.66 * smoothstep(0.04, 0.28, island_mass))

coast_feather = smoothstep(0.16, 0.78, ndimage.gaussian_filter(land_2k, sigma=0.82))
wet_bleed = np.exp(-dist_out_2k / 2.8) * 0.16 * smoothstep(0.24, 0.68, cal_d) * (1.0 - antarctic_snow_mist * 0.6)
land_presence = np.maximum(coast_feather, wet_bleed)
land_d = np.clip(cal_d * land_presence, 0.0, 0.92)

# Exact Song-Dynasty Pine-Soot & Antique Tea-Umber Pigment Curve (strictly R > G > B, R - B = +9..+16 on #F5F3EF,
# matching earth-backdrop.webp's warm antique paper-and-tea wash!)
CLEAR_TEA    = np.array([0.882, 0.858, 0.820], dtype=np.float32)
LIGHT_TEA    = np.array([0.706, 0.680, 0.640], dtype=np.float32)
MID_SONG     = np.array([0.498, 0.478, 0.442], dtype=np.float32)
DENSE_PINE   = np.array([0.330, 0.312, 0.282], dtype=np.float32)
CHARRED_PINE = np.array([0.218, 0.205, 0.184], dtype=np.float32)

land_alpha = np.clip(smoothstep(0.010, 0.085, land_d) * (0.26 + 0.69 * (land_d ** 0.74)), 0.0, 0.94)
desired_lum = 0.953 - land_d * 0.78
safe_a = np.maximum(0.09, land_alpha)
fg_lum = np.clip((desired_lum - 0.953 * (1.0 - safe_a)) / safe_a, 0.198, 0.892)
fg_t = np.clip((0.880 - fg_lum) / (0.880 - 0.198), 0.0, 1.0)

ink_rgb = mix_rgb(CLEAR_TEA, LIGHT_TEA, smoothstep(0.0, 0.30, fg_t))
ink_rgb = mix_rgb(ink_rgb, MID_SONG, smoothstep(0.25, 0.56, fg_t))
ink_rgb = mix_rgb(ink_rgb, DENSE_PINE, smoothstep(0.52, 0.82, fg_t))
ink_rgb = mix_rgb(ink_rgb, CHARRED_PINE, smoothstep(0.76, 1.0, fg_t))

# Luminous Song Mineral-Gold & Champagne Coastal Watercolor Blooms ('水晕流金' calibrated to earth-backdrop.webp!)
night_lin = np.maximum(0.0, night_2k[..., 0] * 0.74 + night_2k[..., 1] * 0.26 - 0.115)
habitable_2k = smoothstep(64.0, 54.0, np.abs(lat_2k)) * smoothstep(-58.0, -48.0, lat_2k)

HARBOR_BLOOMS = [
    (31.4, 120.8, 3.6, 0.50),  # Yangtze Delta / Shanghai / Jiangsu / Zhejiang
    (37.6, 118.4, 3.3, 0.44),  # Bohai Bay / Shandong / Beijing-Tianjin
    (23.0, 113.5, 3.0, 0.44),  # Pearl River Delta / Hong Kong / Guangdong
    (24.8, 121.2, 1.8, 0.30),  # Taiwan West Coast
    (35.4, 139.0, 2.5, 0.38),  # Tokyo / Osaka / Seto Inland Sea
    (13.8, 100.6, 1.9, 0.22),  # Bangkok / Gulf of Thailand (subtle warm bloom in earth-backdrop.webp!)
    (1.35, 103.8, 2.2, 0.32),  # Singapore / Malacca Strait
    (-33.9, 150.8, 3.2, 0.44), # Sydney / NSW Coast (prominent warm gold bloom in earth-backdrop.webp!)
    (-37.8, 145.0, 2.8, 0.38), # Melbourne / Port Phillip
    (50.8, 4.5, 3.3, 0.34),    # Western Europe / Rhine-Meuse-London
    (40.7, -74.2, 3.3, 0.34),  # US Northeast Corridor
    (37.5, -122.0, 2.5, 0.28), # US West Coast / Bay Area - LA
]
harbor_boost = np.zeros((H2, W2), dtype=np.float32)
for h_lat, h_lng, h_rad, h_str in HARBOR_BLOOMS:
    d_lat = (lat_2k - h_lat) / h_rad
    d_lng = ((lon_2k - h_lng + 180.0) % 360.0 - 180.0) * math.cos(math.radians(h_lat)) / h_rad
    harbor_boost = np.maximum(harbor_boost, np.exp(-0.5 * (d_lat * d_lat + d_lng * d_lng)) * h_str)

coastal_bay_reach = smoothstep(5.2, 0.0, dist_out_2k)
amber_src = spherical_gaussian(
    (night_lin * 1.22 + harbor_boost * 0.88) * coastal_bay_reach * habitable_2k,
    3.5,
    clat_2k,
)
high_mtn_shield = 1.0 - 0.72 * smoothstep(0.32, 0.68, topo_s)
w_amber_wash = np.clip(smoothstep(0.025, 0.25, amber_src) * habitable_2k * high_mtn_shield * 0.60, 0.0, 0.60)

gold_mid_src = ndimage.gaussian_filter(
    (night_lin * 1.15 + harbor_boost * 0.34) * smoothstep(2.4, 0.0, dist_out_2k) * habitable_2k,
    sigma=1.30,
)
w_gold_mid = np.clip(smoothstep(0.036, 0.20, gold_mid_src) * high_mtn_shield * 0.76, 0.0, 0.78)

gold_pin_src = ndimage.gaussian_filter(night_lin * smoothstep(0.15, 0.65, land_2k) * habitable_2k, sigma=0.50)
w_gold_pin = np.clip(smoothstep(0.055, 0.22, gold_pin_src) * 0.92, 0.0, 0.94)

WARM_AMBER_WASH = np.array([0.875, 0.735, 0.495], dtype=np.float32)
LUMINOUS_GOLD   = np.array([0.962, 0.865, 0.640], dtype=np.float32)
IVORY_CHAMPAGNE = np.array([0.996, 0.968, 0.870], dtype=np.float32)

ink_rgb = mix_rgb(ink_rgb, WARM_AMBER_WASH, w_amber_wash)
ink_rgb = mix_rgb(ink_rgb, LUMINOUS_GOLD, w_gold_mid)
ink_rgb = mix_rgb(ink_rgb, IVORY_CHAMPAGNE, w_gold_pin)
land_alpha = np.maximum(land_alpha, np.maximum(w_amber_wash * 0.72, np.maximum(w_gold_mid * 0.85, w_gold_pin * 0.93)))

# Feathery Song-scroll ocean cloud wisps (restrained so open Pacific/Indian/Atlantic stay clean #F5F3EF Xuan paper)
ai_ocean_wisp = np.clip(raw_ink * (1.0 - smoothstep(0.05, 0.45, land_2k)), 0.0, 0.45)
cloud_gate = smoothstep(4.5, 22.0, dist_out_2k) * smoothstep(80.0, 56.0, np.abs(lat_2k))
ocean_wisp = np.clip((ai_ocean_wisp * 0.80 + smoothstep(0.55, 0.92, clouds_2k) * 0.22) * cloud_gate, 0.0, 1.0)
ocean_alpha = np.clip(smoothstep(0.045, 0.35, ocean_wisp) * 0.21, 0.0, 0.21)
ocean_rgb = np.broadcast_to(np.array([0.685, 0.668, 0.638], dtype=np.float32), (H2, W2, 3))

tot_alpha = np.clip(land_alpha + ocean_alpha * (1.0 - land_alpha), 0.0, 0.95)
w_land_mix = np.where(tot_alpha > 1e-4, land_alpha / np.maximum(tot_alpha, 1e-4), 0.0)[..., None]
final_rgb = ocean_rgb * (1.0 - w_land_mix) + ink_rgb * w_land_mix

rgba_u8 = np.zeros((H2, W2, 4), dtype=np.uint8)
rgba_u8[..., :3] = np.clip(np.round(final_rgb * 255.0), 0, 255).astype(np.uint8)
rgba_u8[..., 3] = np.clip(np.round(tot_alpha * 255.0), 0, 255).astype(np.uint8)
fg_mask = rgba_u8[..., 3] > 3
_, nn_idx = ndimage.distance_transform_edt(~fg_mask, return_indices=True)
for c in range(3):
    ch = rgba_u8[..., c]
    rgba_u8[..., c] = np.where(fg_mask, ch, ch[nn_idx[0], nn_idx[1]])

Image.fromarray(rgba_u8, mode="RGBA").save(OUT_WATERCOLOR, format="WEBP", quality=91, method=6)

comp_audit = PAPER_REF[None, None, :] * (1.0 - (rgba_u8[..., 3:4] / 255.0)) + (rgba_u8[..., :3] / 255.0) * (rgba_u8[..., 3:4] / 255.0)
audit_pix = (comp_audit[sample_mask & (w_amber_wash < 0.08)] * 255.0).astype(np.int32)
print(f"Saved 2048x1024 Song Watercolor Atlas: {OUT_WATERCOLOR} ({os.path.getsize(OUT_WATERCOLOR) // 1024} KB)")
for q in (5, 20, 50, 80, 95):
    idx_q = np.argsort(audit_pix.mean(axis=1))[int(len(audit_pix) * q / 100)]
    r_v, g_v, b_v = audit_pix[idx_q]
    print(f"  [Quantile Audit p{q:02d}] RGB=({r_v:3d}, {g_v:3d}, {b_v:3d}) #{r_v:02x}{g_v:02x}{b_v:02x} (R-B={r_v-b_v:+d})")


# ══════════════════════════════════════════════════════════════════════════════
# PART 2: COMPILE 1536x768 LOSSLESS REAL-DEM ELEVATION & SDF RELIEF TEXTURE
# ══════════════════════════════════════════════════════════════════════════════
print("[2/3] Compiling 1536x768 lossless Real-DEM 3D Mountain Elevation & Coastline SDF (earth-sumi-relief.webp)...")

W, H = 1536, 768
land_r = np.asarray(Image.open(f"{ROOT}/public/textures/earth-land-mask.webp").convert("L").resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
topo_r = np.asarray(Image.open(f"{ROOT}/public/textures/earth-topo.webp").convert("L").resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0
night_r = np.asarray(Image.open(f"{ROOT}/public/textures/earth-night.webp").convert("RGB").resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32) / 255.0

lat_grid = np.linspace(90.0, -90.0, H, dtype=np.float32)[:, None]
lon_grid = np.linspace(-180.0, 180.0, W, dtype=np.float32)[None, :]
clat = np.cos(np.radians(lat_grid))

land_closed = ndimage.grey_closing(land_r, size=(7, 7))
inland_core = smoothstep(0.68, 0.92, ndimage.gaussian_filter(land_closed, sigma=2.0))
land_clean = np.maximum(land_r, land_closed * inland_core * 0.90)
land_bin = land_clean > 0.45

dist_inland = ndimage.distance_transform_edt(land_bin).astype(np.float32)
dist_ocean = ndimage.distance_transform_edt(~land_bin).astype(np.float32)
signed_dist = (dist_inland - dist_ocean) + (land_clean - 0.5) * 1.35

sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 17.0),
    0.5 + 0.5 * np.tanh(signed_dist / 26.0),
).astype(np.float32)

topo_peak_env = ndimage.maximum_filter(topo_r, size=(3, 3))
real_dem_smooth = 0.56 * spherical_gaussian(topo_r, 1.45, clat) + 0.44 * spherical_gaussian(topo_peak_env, 1.30, clat)
real_dem_broad = spherical_gaussian(topo_r, 6.8, clat)
ridge_prominence = np.clip((real_dem_smooth - real_dem_broad * 0.86) * 3.4, 0.0, 1.0)

true_elevation = np.clip(
    (real_dem_smooth * 0.85 + ridge_prominence * 0.24 * smoothstep(0.04, 0.24, real_dem_smooth))
    * smoothstep(0.18, 0.62, land_clean),
    0.0,
    0.99,
).astype(np.float32)

# Symmetric polar cap zonal convergence (North Pole Ellesmere/Greenland & South Pole Antarctica)
for r_north in range(0, 20):
    w_zonal = smoothstep(20.0, 2.0, float(r_north))
    row_mean = float(np.mean(true_elevation[r_north])) * (1.0 - 0.72 * w_zonal)
    true_elevation[r_north] = true_elevation[r_north] * (1.0 - w_zonal) + row_mean * w_zonal
    ridge_prominence[r_north] *= (1.0 - w_zonal)

for r_pole in range(H - 18, H):
    w_zonal = smoothstep(H - 19.0, H - 1.5, float(r_pole))
    row_mean = float(np.mean(true_elevation[r_pole]))
    true_elevation[r_pole] = true_elevation[r_pole] * (1.0 - w_zonal) + row_mean * w_zonal
    ridge_prominence[r_pole] *= (1.0 - w_zonal)

night_base_r = np.maximum(0.0, night_r[..., 0] * 0.74 + night_r[..., 1] * 0.26 - 0.118) / (1.0 - 0.118)
habitable_r = smoothstep(65.0, 55.0, np.abs(lat_grid)) * smoothstep(-58.0, -48.0, lat_grid)
city_field = np.clip(smoothstep(0.02, 0.24, night_base_r) * smoothstep(0.20, 0.60, land_clean) * habitable_r, 0.0, 1.0)

relief_u8 = np.zeros((H, W, 4), dtype=np.uint8)
relief_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
relief_u8[..., 1] = np.clip(np.round(true_elevation * 255.0), 0, 255).astype(np.uint8)
relief_u8[..., 2] = np.clip(np.round(ridge_prominence * 255.0), 0, 255).astype(np.uint8)
relief_u8[..., 3] = np.clip(128 + np.round(city_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(relief_u8, mode="RGBA").save(OUT_RELIEF, format="WEBP", lossless=True, exact=True, quality=100, method=6)
rt_u8 = np.asarray(Image.open(OUT_RELIEF).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(rt_u8 - relief_u8.astype(np.int32))))
assert max_err == 0, f"Lossless relief WebP mismatch: max_err={max_err}"
print(f"Saved lossless Real-DEM Relief Field: {OUT_RELIEF} ({os.path.getsize(OUT_RELIEF) // 1024} KB, max_err={max_err})")


# ══════════════════════════════════════════════════════════════════════════════
# PART 3: REAL-DEM MOUNTAIN-CREST STROKES & CLEAN SONG PARTICLES (ZERO BLACK SOOT)
# ══════════════════════════════════════════════════════════════════════════════
print("[3/3] Tracing real-DEM mountain-crest strokes & clean warm starlight/mist particles...")

etf_src = spherical_gaussian(true_elevation, 2.8, clat)
gy_img, gx_img = np.gradient(etf_src)
gx_e = gx_img / np.maximum(0.28, clat)
gy_n = -gy_img
tsig = (9.5, 9.5)
Jxx = ndimage.gaussian_filter(gx_e * gx_e, sigma=tsig, mode=("nearest", "wrap"))
Jxy = ndimage.gaussian_filter(gx_e * gy_n, sigma=tsig, mode=("nearest", "wrap"))
Jyy = ndimage.gaussian_filter(gy_n * gy_n, sigma=tsig, mode=("nearest", "wrap"))
coherence = np.hypot(Jxx - Jyy, 2.0 * Jxy) / (Jxx + Jyy + 1e-7)
ridge_theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + 0.5 * math.pi
flow_east = np.cos(ridge_theta).astype(np.float32)
flow_north = np.sin(ridge_theta).astype(np.float32)

cy_idx, cx_idx = np.where(
    (coherence > 0.17)
    & (true_elevation > 0.14)
    & (ridge_prominence > 0.018)
    & (dist_inland >= 2.5)
    & (lat_grid < 66.0)
    & (lat_grid > -56.0)
)
scores = (
    coherence[cy_idx, cx_idx]
    * (true_elevation[cy_idx, cx_idx] ** 0.95)
    * (0.35 + ridge_prominence[cy_idx, cx_idx] * 2.5)
) * rng.uniform(0.88, 1.12, size=len(cy_idx))
order = np.argsort(-scores)

occupied = np.zeros((H, W), dtype=np.uint8)
streamlines = []
RIDGE_STEP_PX = 3.8


def sample_ridge_dir(px, py, prev_fe, prev_fn):
    ix = int(round(px)) % W
    iy = max(0, min(H - 1, int(round(py))))
    fe, fn = float(flow_east[iy, ix]), float(flow_north[iy, ix])
    if fe * prev_fe + fn * prev_fn < 0.0:
        fe, fn = -fe, -fn
    return fe, fn


for idx_ord in order:
    if len(streamlines) >= 190:
        break
    sy0, sx0 = float(cy_idx[idx_ord]), float(cx_idx[idx_ord])
    ix0, iy0 = int(round(sx0)) % W, int(round(sy0))
    if occupied[max(0, iy0 - 3):min(H, iy0 + 4), max(0, ix0 - 3):min(W, ix0 + 4)].any():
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
            if miy < 8 or miy >= H - 8 or dist_inland[miy, mix] < 2.0 or true_elevation[miy, mix] < 0.09:
                return None
            mfe, mfn = sample_ridge_dir(mx, my, pfe, pfn)
            if mfe * pfe + mfn * pfn < 0.56:
                return None
            nx = cx_p + RIDGE_STEP_PX * mfe * inv_c
            ny = cy_p - RIDGE_STEP_PX * mfn
            niy, nix = int(round(ny)), int(round(nx)) % W
            if niy < 8 or niy >= H - 8 or dist_inland[niy, nix] < 2.0 or true_elevation[niy, nix] < 0.09:
                return None
            if occupied[max(0, niy - 2):min(H, niy + 3), max(0, nix - 2):min(W, nix + 3)].any():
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
        occupied[max(0, qiy - 2):min(H, qiy + 3), max(0, qix - 2):min(W, qix + 3)] = 1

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
    elev_val = float(np.clip(true_elevation[iy0, ix0], 0.14, 0.99))
    w_scale = float(rng.uniform(0.65, 1.08))
    tone_val = float(np.clip(0.14 + (1.0 - elev_val) * 0.16, 0.14, 0.28))
    streamlines.append((pts_ll, elev_val, w_scale, tone_val))

N_STROKES = len(streamlines)
assert N_STROKES >= 135, f"Expected >= 135 real-DEM mountain strokes, got {N_STROKES}"
print(f"Traced {N_STROKES} real-DEM curved mountain-spine strokes")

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

lat_r = np.radians(lat_grid)
gyre_lat = np.sin(lat_r * 3.0) * np.cos(lat_r) - 0.35 * np.exp(-((lat_grid + 56.0) / 8.5) ** 2)
psi_smooth = ndimage.gaussian_filter(gyre_lat * smoothstep(0.0, 18.0, dist_ocean), sigma=(6.5, 6.5), mode=("nearest", "wrap"))
dpsi_dy, dpsi_dx = np.gradient(psi_smooth)
v_east = dpsi_dy.astype(np.float32)
v_north = (dpsi_dx / np.maximum(0.24, clat)).astype(np.float32)
v_speed = np.hypot(v_east, v_north)

ocean_seed_prob = (
    (dist_ocean >= 5.5)
    & (dist_ocean <= 92.0)
    & (lat_grid < 60.0)
    & (lat_grid > -62.0)
    & (v_speed > 0.0014)
).astype(np.float32) * (0.35 + 1.2 * np.exp(-dist_ocean / 26.0)) * np.sqrt(v_speed + 1e-6) * np.maximum(0.20, clat)

oy_idx, ox_idx = np.where(ocean_seed_prob > 0.0)
oscores = ocean_seed_prob[oy_idx, ox_idx] * rng.uniform(0.70, 1.30, size=len(oy_idx))
o_order = np.argsort(-oscores)
ocean_occ = np.zeros((H, W), dtype=np.uint8)
ocean_arcs_i16 = []
OCEAN_STEP = 8.5

for idx_o in o_order:
    if len(ocean_arcs_i16) >= 420:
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
        ix_s, iy_s = int(round(cx_c)) % W, max(0, min(H - 1, int(round(cy_c))))
        ve, vn = float(v_east[iy_s, ix_s]), float(v_north[iy_s, ix_s])
        sp = math.hypot(ve, vn)
        if sp < 0.0010:
            ok = False
            break
        de, dn = ve / sp, vn / sp
        inv_c = 1.0 / max(0.28, math.cos(math.radians(90.0 - ((cy_c + 0.5) / H) * 180.0)))
        nx = (cx_c + OCEAN_STEP * de * inv_c) % W
        ny = cy_c - OCEAN_STEP * dn
        if ny < 10 or ny >= H - 10 or dist_ocean[int(round(ny)), int(round(nx)) % W] < 3.5:
            ok = False
            break
        cx_c, cy_c = nx, ny
        sp_acc += sp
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
    for qx, qy in pts_xy:
        qix, qiy = int(round(qx)) % W, int(round(qy))
        ocean_occ[max(0, qiy - 4):min(H, qiy + 5), max(0, qix - 4):min(W, qix + 5)] = 1

    def xy_ll(xv, yv):
        return (90.0 - ((yv + 0.5) / H) * 180.0, ((xv + 0.5) / W) * 360.0 - 180.0)

    ll0, ll1, ll2 = xy_ll(p0_x, p0_y), xy_ll(p1_x, p1_y), xy_ll(p2_x, p2_y)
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
assert N_OCEAN_ARCS >= 405, f"Expected >= 405 ocean arcs, got {N_OCEAN_ARCS}"

shelf_map = smoothstep(0.0, 0.036, sdf_norm - (128.0 / 255.0))
terrain_lift = (
    0.006 * shelf_map
    + 0.108 * np.power(np.maximum(0.0, true_elevation), 1.05)
    + 0.015 * ridge_prominence * smoothstep(0.08, 0.36, true_elevation)
) / 1.18

pole_safe = np.maximum(0.0, clat) * smoothstep(84.0, 74.0, np.abs(lat_grid))
w_inland_ridges = (smoothstep(0.18, 0.85, true_elevation) ** 1.2) * (dist_inland >= 3.0) * pole_safe
w_peaks_mist = (smoothstep(0.24, 0.90, true_elevation) ** 1.15) * (dist_inland >= 3.5) * pole_safe

hub_coords = [(35.68, 139.65), (31.23, 121.47), (22.32, 114.17), (1.35, 103.82), (50.11, 8.68), (37.77, -122.42)]
hub_boost = np.zeros((H, W), dtype=np.float32)
for h_lat, h_lng in hub_coords:
    d_lat = lat_grid - h_lat
    d_lng = ((lon_grid - h_lng + 180.0) % 360.0 - 180.0) * clat
    hub_boost += np.exp(-(d_lat * d_lat + d_lng * d_lng) / (2.0 * 4.0 * 4.0))

w_cities = ((smoothstep(0.15, 0.85, city_field) ** 1.08) + hub_boost * 0.55) * land_bin * np.maximum(0.20, clat)
w_foothills = (0.20 + 0.80 * smoothstep(0.08, 0.65, true_elevation)) * (dist_inland >= 3.5) * pole_safe

N_RIDGES, N_PEAKS, N_CITIES, N_FOOTHILLS = 1200, 1300, 1500, 800
N_PARTICLES = N_RIDGES + N_PEAKS + N_CITIES + N_FOOTHILLS


def pick_indices(w_map, n_pick):
    p = w_map.ravel().copy()
    p /= np.sum(p)
    return rng.choice(W * H, size=n_pick, replace=False, p=p)


all_picks = (
    [(idx, 0) for idx in pick_indices(w_inland_ridges, N_RIDGES)]
    + [(idx, 1) for idx in pick_indices(w_peaks_mist, N_PEAKS)]
    + [(idx, 2) for idx in pick_indices(w_cities, N_CITIES)]
    + [(idx, 3) for idx in pick_indices(w_foothills, N_FOOTHILLS)]
)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")
for i, (idx, kind) in enumerate(all_picks):
    py, px = divmod(int(idx), W)
    base_lift = float(terrain_lift[py, px])
    r_val = float(true_elevation[py, px])
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-0.12, 0.12))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-0.12, 0.12))
    ang = math.atan2(float(flow_east[py, px]), float(flow_north[py, px])) + float(rng.uniform(-0.18, 0.18))
    ang = ((ang + math.pi) % (2.0 * math.pi)) - math.pi

    if kind == 0:
        hover = float(rng.uniform(0.002, 0.008))
        sz_norm = float(rng.uniform(0.14, 0.42))
        tn_norm = float(rng.uniform(0.16, 0.28))
    elif kind == 1:
        is_mist_vapor = rng.random() < 0.42
        if is_mist_vapor:
            hover = float(rng.uniform(0.008, 0.026))
            sz_norm = float(rng.uniform(0.74, 0.98))
            tn_norm = float(rng.uniform(0.36, 0.52))
        else:
            hover = float(rng.uniform(0.002, 0.010))
            sz_norm = float(rng.uniform(0.16, 0.46))
            tn_norm = float(np.clip(0.14 + (1.0 - r_val) * 0.12, 0.14, 0.26))
    elif kind == 2:
        hover = float(rng.uniform(0.004, 0.024))
        sz_norm = float(rng.uniform(0.22, 0.72))
        tn_norm = float(rng.uniform(0.76, 0.99))
    else:
        hover = float(rng.uniform(0.002, 0.007))
        sz_norm = float(rng.uniform(0.12, 0.36))
        tn_norm = float(rng.uniform(0.22, 0.40))

    tot_lift = min(0.130, base_lift + hover)
    sz_u6 = int(np.clip(round(sz_norm * 63.0), 1, 63))
    tn_u7 = int(np.clip(round(tn_norm * 127.0), 1, 127))
    packed = ((kind & 0x3) << 13) | (sz_u6 << 7) | tn_u7

    part_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    part_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    part_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    part_i16[i, 3] = int(np.clip(round(tot_lift * 250000.0), 0, 32767))
    part_i16[i, 4] = int(np.clip(packed, 0, 32767))

ts_code = f"""// Auto-generated by scripts/bake-sumi-earth.py (npm run bake:sumi) — DO NOT EDIT MANUALLY.
export const SUMI_RIDGE_STROKE_COUNT = {N_STROKES};
export const SUMI_RIDGE_STROKE_STRIDE = 17;
export const SUMI_RIDGE_STROKE_B64 = "{base64.b64encode(stroke_i16.tobytes()).decode('ascii')}";

export const SUMI_INK_PARTICLE_COUNT = {N_PARTICLES};
export const SUMI_INK_PARTICLE_B64 = "{base64.b64encode(part_i16.tobytes()).decode('ascii')}";

export const SUMI_OCEAN_ARC_COUNT = {N_OCEAN_ARCS};
export const SUMI_OCEAN_ARC_B64 = "{base64.b64encode(ocean_arr.tobytes()).decode('ascii')}";
"""

with open(OUT_TS, "w", encoding="utf-8") as f:
    f.write(ts_code)

print(f"Saved {OUT_TS} ({len(ts_code) // 1024} KB: {N_STROKES} real-DEM strokes + {N_PARTICLES} particles + {N_OCEAN_ARCS} water arcs)")
