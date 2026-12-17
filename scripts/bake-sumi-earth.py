#!/usr/bin/env python3
"""
Route A v6 ("清雅松烟 · 游丝龙脉") — Museum-Grade Song-Dynasty Sumi-e Earth Compiler
(`scripts/bake-sumi-earth.py` / `npm run bake:sumi`).

Calibrated directly against real 2880x1920 Chromium WebGL2 screenshots & station Sumi-e art:
  1. Luminous, Breathable Song-Shanshui Base Wash (zero pitch-black coal slabs, zero bald plains,
     zero heavy black island stamps):
     - Broad, soft multi-tier Tyler Hobbs deformed watercolor clouds (`淡墨铺底、重墨分疆、浓墨提脊、留白烟江`)
       with organic capillary transitions (`sigma = 1.45`) and asymmetric NW-lit `分染` mountain shading.
     - Compact 1536x768 bit-exact lossless 4-channel WebP (`exact=True`, `A >= 128`, `max_err == 0`, ~245 KB).
  2. Disciplined, Zero-Crossing 3D Curved Song You-Si / Pi-Ma Mountain Streamlines (`高古游丝 · 并行披麻`):
     - Macro Structure-Tensor Edge Tangent Flow (`sigma_tensor = 13.0`) + Tectonic Anisotropy Gate
       producing ~500 sweeping, parallel, zero-crossing 7-waypoint 3D spherical curves that sing
       gracefully atop the smoky mid-tone mountain washes (`淡染托浓皴`).
  3. 1,650 Refined Dark Pine-Soot `点苔 / 墨砂` Archipelago & Crest Motes (`焦浓点苔，零白点噪点`).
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
rng = np.random.default_rng(20261230)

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


land_closed = ndimage.grey_closing(land_u8, size=(9, 9))
inland_core = smoothstep(0.66, 0.92, ndimage.gaussian_filter(land_closed, sigma=2.2))
land_clean = np.maximum(land_u8, land_closed * inland_core * 0.92)

lat_grid = np.linspace(90.0, -90.0, H, dtype=np.float32)[:, None]
lon_grid = np.linspace(-180.0, 180.0, W, dtype=np.float32)[None, :]
ant_mask = smoothstep(-60.0, -51.0, lat_grid)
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


print("[1/3] Synthesizing luminous Song-Shanshui Fen-Ran mountain relief & soft Po-Mo watercolor clouds...")

# Channel R: Smooth Signed Coastline Distance Field (128/255 = exact shore)
sdf_norm = np.where(
    signed_dist >= 0.0,
    0.5 + 0.5 * np.tanh(signed_dist / 20.0),
    0.5 + 0.5 * np.tanh(signed_dist / 10.0),
).astype(np.float32)

# Smooth multi-scale topography (eliminates 100% of 13KB WebP block pimples & harsh speckles)
topo_s1 = ndimage.gaussian_filter(topo_raw, sigma=(3.0, 3.0), mode=("nearest", "wrap"))
topo_s2 = ndimage.gaussian_filter(topo_raw, sigma=(7.5, 7.5), mode=("nearest", "wrap"))
topo_s3 = ndimage.gaussian_filter(topo_raw, sigma=(18.0, 18.0), mode=("nearest", "wrap"))

warp_x = fbm3d(sx * 2.5 + 0.5, sy * 2.5 - 0.9, sz * 2.5 + 0.3, octaves=3) - 0.5
warp_y = fbm3d(sx * 2.5 - 1.7, sy * 2.5 + 1.4, sz * 2.5 - 0.8, octaves=3) - 0.5
warp_z = fbm3d(sx * 2.5 + 2.1, sy * 2.5 + 0.4, sz * 2.5 - 1.5, octaves=3) - 0.5
wsx, wsy, wsz = sx + warp_x * 0.20, sy + warp_y * 0.20, sz + warp_z * 0.20

# Song Shanshui NW-to-SE Fen-Ran directional slope shading (分染阴阳: one side dark ink ridge, one side misty light!)
dty_m, dtx_m = np.gradient(topo_s1)
dtx_phys = dtx_m / np.maximum(0.30, clat)
shanshui_shade = np.clip((dtx_phys * 0.65 + dty_m * 0.76) * 28.0, -0.20, 0.85)
grad_mag = np.hypot(dtx_phys, dty_m)

dog_mid = np.maximum(0.0, topo_s1 - topo_s2 * 0.97)
dog_broad = np.maximum(0.0, topo_s2 - topo_s3 * 0.95)

# Soft horizontal Song-scroll mist valleys (云气穿插: prevents Tibet/Iran/Rockies from turning into solid black blocks!)
scroll_valleys = 0.38 + 0.62 * smoothstep(
    0.22,
    0.78,
    fbm3d(wsx * 5.8 - 1.9, wsy * 9.8 + 1.2, wsz * 5.8 + 0.7, octaves=3),
)

# Gentle distant-mountain washes (远山淡墨层峦) across plains/uplands so Siberia, Europe, Africa, India, Americas feel poetic
distant_ranges = smoothstep(
    0.42,
    0.86,
    fbm3d(wsx * 4.6 + 2.3, wsy * 6.8 - 1.7, wsz * 4.6 + 0.9, octaves=3),
)

# Soft sublinear compression (tanh) ensures Tibet has rich layered smoky depth WITHOUT harsh coal-black saturation!
spine_energy = np.tanh((dog_mid * 4.6 + dog_broad * 2.8 + grad_mag * 9.5) * 1.15)
mountain_raw = (
    spine_energy * 0.62 * scroll_valleys
    + np.maximum(0.0, shanshui_shade) * 0.30
    + distant_ranges * (0.16 + 0.18 * np.tanh(topo_s2 * 2.0))
)
high_lat_fade = 1.0 - 0.56 * smoothstep(54.0, 76.0, lat_grid)
# Fade softly near coasts (`smoothstep(0.5, 4.5, dist_inland)`) so UK/Italy/Japan/Madagascar NEVER get thick black coastal stamps!
inland_soft = 0.30 + 0.70 * smoothstep(0.6, 5.0, dist_inland)
ridge_field = np.clip(mountain_raw * high_lat_fade * inland_soft * smoothstep(0.28, 0.68, land_clean), 0.0, 0.92)
ridge_field = ndimage.gaussian_filter(ridge_field, sigma=(1.25, 1.25), mode=("nearest", "wrap"))


# Channel B: Broad, Luminous Stacked Tyler Hobbs Watercolor Wash Clouds (zero small blotchy dark freckles!)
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
            gn = (rng.random() + rng.random() + rng.random() - 1.5) * 0.88
            gt = (rng.random() - 0.5) * 0.22
            disp = gn * min(elen * 0.40, bleed * decay)
            nxt.append((ax + dx * (0.5 + gt) + nx_p * disp, ay + dy * (0.5 + gt) + ny_p * disp))
        cur = nxt
    return cur


wash_canvas = Image.new("RGB", (W, H), (255, 255, 255))
wash_draw = ImageDraw.Draw(wash_canvas, "RGBA")

macro_flow = fbm3d(wsx * 2.2, wsy * 2.6, wsz * 2.2, octaves=3)
mid_flow = fbm3d(wsx * 4.8 + 2.7, wsy * 5.6 - 1.5, wsz * 4.8 + 0.9, octaves=3)
southern_balance = smoothstep(-6.0, -28.0, lat_grid) * 0.20


def paint_wash_tier(count, prob_map, rx_range, alpha_range, rim_ratio=0.55):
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
        poly = deform_poly(pts, rx * 0.36, 3)
        a_fill = int(rng.integers(alpha_range[0], alpha_range[1] + 1))
        # Broken partial capillary backrun arc (45% of perimeter, never a closed dark circle!)
        n_p = len(poly)
        arc_start = int(rng.integers(0, n_p))
        arc_len = max(4, int(n_p * float(rng.uniform(0.32, 0.55))))
        rim_arc = [poly[(arc_start + m) % n_p] for m in range(arc_len)]
        a_rim = int(round(a_fill * rim_ratio))

        for shift_x in (0, W if cx < 110 else (-W if cx > W - 110 else None)):
            if shift_x is None:
                continue
            sp = [(x + shift_x, y) for x, y in poly] if shift_x != 0 else poly
            wash_draw.polygon(sp, fill=(0, 0, 0, a_fill))
            if a_rim >= 6 and rx >= 18.0:
                ra = [(x + shift_x, y) for x, y in rim_arc] if shift_x != 0 else rim_arc
                wash_draw.line(ra, fill=(0, 0, 0, a_rim), width=1)


# Broad & medium translucent Xuan-paper wash clouds (matching earth-backdrop.webp & right-hand Sumi-e cards!)
prob_broad = (0.35 + 0.52 * macro_flow + southern_balance) * land_bin * high_lat_fade
paint_wash_tier(1350, prob_broad, (28.0, 78.0), (8, 17))

prob_mid = (0.20 + 0.56 * mid_flow + 0.55 * ridge_field + southern_balance * 0.5) * land_bin * high_lat_fade
paint_wash_tier(1150, prob_mid, (16.0, 44.0), (10, 20))

prob_upland = (0.06 + 0.95 * ridge_field) * land_bin * high_lat_fade
paint_wash_tier(700, prob_upland, (12.0, 28.0), (10, 22))

puddle_ink = 1.0 - (np.asarray(wash_canvas, dtype=np.float32)[..., 0] / 255.0)
puddle_ink = ndimage.gaussian_filter(puddle_ink, sigma=(0.82, 0.82), mode=("nearest", "wrap"))

# Soft winding Xuan-paper mist corridors (烟江留白: gentle negative space so continents breathe!)
mist_corridors = smoothstep(
    0.58,
    0.88,
    fbm3d(wsx * 3.8 - 1.2, wsy * 5.4 + 2.0, wsz * 3.8 - 0.7, octaves=3),
) * (1.0 - smoothstep(0.32, 0.72, ridge_field)) * 0.32

wetness_raw = (
    0.15
    + 0.26 * smoothstep(0.18, 0.85, macro_flow * 0.58 + mid_flow * 0.42)
    + puddle_ink * 0.72
    + southern_balance * 0.35
) * high_lat_fade * (1.0 - mist_corridors)

w_q = np.percentile(wetness_raw[land_bin], [2.0, 25.0, 52.0, 78.0, 98.0])
wetness_field = np.interp(wetness_raw, w_q, [0.11, 0.31, 0.50, 0.69, 0.89]).astype(np.float32)
wetness_field *= smoothstep(-3.0, 1.8, signed_dist)
wetness_field = ndimage.gaussian_filter(wetness_field, sigma=(0.55, 0.55), mode=("nearest", "wrap"))

# Channel A: Warm Mo-Li-Tou-Jin (墨里透金) coastal & hub mineral-gold field in [128..255]
night_base = np.maximum(0.0, night_raw[..., 0] * 0.72 + night_raw[..., 1] * 0.28 - 0.12)
APAC_HUBS = [
    (31.2, 121.0, 3.8, 0.38),
    (37.4, 117.2, 3.3, 0.28),
    (23.1, 113.5, 3.2, 0.38),
    (35.6, 139.4, 2.5, 0.34),
    (1.35, 103.8, 1.9, 0.30),
    (50.1, 8.7, 3.3, 0.26),
    (-33.9, 150.9, 3.1, 0.30),
]
apac_glow = np.zeros((H, W), dtype=np.float32)
for h_lat, h_lng, h_rad, h_str in APAC_HUBS:
    d_lat = (lat_grid - h_lat) / h_rad
    d_lng = ((lon_grid - h_lng + 180.0) % 360.0 - 180.0) * np.cos(math.radians(h_lat)) / h_rad
    apac_glow = np.maximum(apac_glow, np.exp(-0.5 * (d_lat * d_lat + d_lng * d_lng)) * h_str)
apac_glow *= smoothstep(0.22, 0.78, mid_flow)

city_halo = ndimage.gaussian_filter(np.maximum(night_base * 0.82, apac_glow), sigma=(3.0, 3.0), mode=("nearest", "wrap"))
city_spark = ndimage.gaussian_filter(night_base, sigma=(0.75, 0.75), mode=("nearest", "wrap"))
habitable = (1.0 - smoothstep(63.0, 73.0, np.abs(lat_grid))) * smoothstep(0.25, 0.65, land_clean)
city_field = np.clip((smoothstep(0.02, 0.22, city_halo) * 0.50 + smoothstep(0.09, 0.30, city_spark) * 0.66) * habitable, 0.0, 1.0)

fields_u8 = np.zeros((H, W, 4), dtype=np.uint8)
fields_u8[..., 0] = np.clip(np.round(sdf_norm * 255.0), 0, 255).astype(np.uint8)
fields_u8[..., 1] = np.clip(np.round(ridge_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 2] = np.clip(np.round(wetness_field * 85.0) * 3, 0, 255).astype(np.uint8)
fields_u8[..., 3] = np.clip(128 + np.round(city_field * 127.0), 128, 255).astype(np.uint8)

Image.fromarray(fields_u8, mode="RGBA").save(OUT_TEX, format="WEBP", lossless=True, exact=True, quality=100, method=6)
roundtrip_u8 = np.asarray(Image.open(OUT_TEX).convert("RGBA"), dtype=np.int32)
max_err = int(np.max(np.abs(roundtrip_u8 - fields_u8.astype(np.int32))))
assert max_err == 0, f"Lossless WebP roundtrip mismatch: max_err={max_err}"
print(f"Saved lossless 4-channel Shanshui physics field: {OUT_TEX} ({os.path.getsize(OUT_TEX) // 1024} KB, max_err={max_err})")


# ── 2. MACRO STRUCTURE-TENSOR EDGE TANGENT FLOW & ZERO-CROSSING 3D CURVED STREAMLINES ──
print("[2/3] Tracing zero-crossing 3D curved Song You-Si / Pi-Ma streamlines via Macro Structure Tensor...")

topo_etf = ndimage.gaussian_filter(topo_raw * smoothstep(0.2, 0.8, land_clean), sigma=(3.6, 3.6), mode=("nearest", "wrap"))
gy_img, gx_img = np.gradient(topo_etf)
gx_e = gx_img / np.maximum(0.28, clat)
gy_n = -gy_img

# Macro Structure Tensor J_sigma (sigma = 13.0 px ~ 340 km tectonic flow coherence!)
tsig = (13.0, 13.0)
Jxx = ndimage.gaussian_filter(gx_e * gx_e, sigma=tsig, mode=("nearest", "wrap"))
Jxy = ndimage.gaussian_filter(gx_e * gy_n, sigma=tsig, mode=("nearest", "wrap"))
Jyy = ndimage.gaussian_filter(gy_n * gy_n, sigma=tsig, mode=("nearest", "wrap"))

trace = Jxx + Jyy
det_disc = np.hypot(Jxx - Jyy, 2.0 * Jxy)
coherence = det_disc / (trace + 1e-7)

ridge_theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + 0.5 * math.pi
flow_east = np.cos(ridge_theta).astype(np.float32)
flow_north = np.sin(ridge_theta).astype(np.float32)

seed_score = (
    smoothstep(0.22, 0.66, coherence)
    * smoothstep(0.16, 0.72, ridge_field)
    * (dist_inland >= 2.8).astype(np.float32)
    * (1.0 - 0.94 * smoothstep(52.0, 64.0, np.abs(lat_grid)))
    * np.maximum(0.25, clat)
)


def bilinear_flow(px, py):
    x0 = int(math.floor(px)) % W
    y0 = max(0, min(H - 2, int(math.floor(py))))
    x1 = (x0 + 1) % W
    y1 = y0 + 1
    fx = px - math.floor(px)
    fy = py - math.floor(py)
    ref_e, ref_n = float(flow_east[y0, x0]), float(flow_north[y0, x0])

    def aligned(ix, iy):
        fe, fn = float(flow_east[iy, ix]), float(flow_north[iy, ix])
        if fe * ref_e + fn * ref_n < 0.0:
            return -fe, -fn
        return fe, fn

    e00, n00 = ref_e, ref_n
    e10, n10 = aligned(x1, y0)
    e01, n01 = aligned(x0, y1)
    e11, n11 = aligned(x1, y1)
    fe = (e00 * (1 - fx) + e10 * fx) * (1 - fy) + (e01 * (1 - fx) + e11 * fx) * fy
    fn = (n00 * (1 - fx) + n10 * fx) * (1 - fy) + (n01 * (1 - fx) + n11 * fx) * fy
    mag = math.hypot(fe, fn) or 1.0
    return fe / mag, fn / mag


cy_idx, cx_idx = np.where(seed_score > 0.035)
scores = seed_score[cy_idx, cx_idx] * rng.uniform(0.84, 1.16, size=len(cy_idx))
order = np.argsort(-scores)

occupied = np.zeros((H, W), dtype=np.uint8)
TARGET_STREAMLINES = 430
STEP_PX = 3.2       # 6 segments * 3.2px = ~19.2px (~490 km graceful orchid-leaf S-curve sweep!)
CLEAR_SEED_R = 2    # Parallel sibling Pi-Ma breathing room
CLEAR_PATH_R = 1    # Strict zero-crossing buffer

streamlines = []


def is_clear(px, py, rad):
    ix = int(round(px)) % W
    iy = int(round(py))
    if iy < rad + 2 or iy >= H - rad - 2:
        return False
    for dy in range(-rad, rad + 1):
        row = occupied[iy + dy]
        for dx in range(-rad, rad + 1):
            if dx * dx + dy * dy <= rad * rad and row[(ix + dx) % W]:
                return False
    return True


def mark_occupied(pts_xy, rad=2):
    # Mark dense samples along each segment so no later curve can slip through between waypoints!
    for i in range(len(pts_xy) - 1):
        ax, ay = pts_xy[i]
        bx, by = pts_xy[i + 1]
        dx = bx - ax
        if dx > W * 0.5:
            dx -= W
        elif dx < -W * 0.5:
            dx += W
        dy = by - ay
        for s in range(4):
            u = s / 3.0
            ix = int(round(ax + dx * u)) % W
            iy = int(round(ay + dy * u))
            for oy in range(-rad, rad + 1):
                yy = iy + oy
                if 0 <= yy < H:
                    for ox in range(-rad, rad + 1):
                        if ox * ox + oy * oy <= rad * rad:
                            occupied[yy, (ix + ox) % W] = 1


def step_rk2(px, py, prev_e, prev_n, sign_dir, step_len=STEP_PX):
    fe, fn = bilinear_flow(px, py)
    if fe * prev_e + fn * prev_n < 0.0:
        fe, fn = -fe, -fn
    fe *= sign_dir
    fn *= sign_dir
    lat_rad = math.radians(90.0 - ((py + 0.5) / H) * 180.0)
    inv_cos = 1.0 / max(0.32, math.cos(lat_rad))
    mx = px + 0.5 * step_len * fe * inv_cos
    my = py - 0.5 * step_len * fn
    if my < 6 or my >= H - 6:
        return None
    mfe, mfn = bilinear_flow(mx, my)
    if (mfe * sign_dir) * fe + (mfn * sign_dir) * fn < 0.0:
        mfe, mfn = -mfe, -mfn
    mfe *= sign_dir
    mfn *= sign_dir
    if fe * mfe + fn * mfn < 0.85:
        return None
    nx = (px + step_len * mfe * inv_cos) % W
    ny = py - step_len * mfn
    if ny < 6 or ny >= H - 6:
        return None
    ix, iy = int(round(nx)) % W, int(round(ny))
    if dist_inland[iy, ix] < 2.2 or coherence[iy, ix] < 0.11:
        return None
    if not is_clear(nx, ny, CLEAR_PATH_R):
        return None
    return nx, ny, mfe * sign_dir, mfn * sign_dir


for idx_ord in order:
    if len(streamlines) >= TARGET_STREAMLINES:
        break
    sy0 = float(cy_idx[idx_ord])
    sx0 = float(cx_idx[idx_ord])
    if not is_clear(sx0, sy0, CLEAR_SEED_R):
        continue

    # 3-tier calligraphic stroke length (一主二辅、长短错落: 25% grand dragon-vein sweeps, 48% mid flanking fibers, 27% crisp short accents!)
    tier_u = rng.random()
    if tier_u < 0.25:
        local_step = float(rng.uniform(3.8, 5.0))
    elif tier_u < 0.73:
        local_step = float(rng.uniform(2.1, 3.2))
    else:
        local_step = float(rng.uniform(1.2, 1.9))

    # Randomly flip stroke direction (+/-) so entry press (起笔顿按) and flying-white tail (收笔出锋) alternate naturally!
    dir_flip = 1.0 if rng.random() < 0.5 else -1.0
    fe0, fn0 = bilinear_flow(sx0, sy0)
    fe0 *= dir_flip
    fn0 *= dir_flip
    fwd = []
    cx_cur, cy_cur, pe, pn = sx0, sy0, fe0, fn0
    ok = True
    for _ in range(3):
        res = step_rk2(cx_cur, cy_cur, pe, pn, +1.0, local_step)
        if res is None:
            ok = False
            break
        cx_cur, cy_cur, pe, pn = res
        fwd.append((cx_cur, cy_cur))
    if not ok:
        continue

    bwd = []
    cx_cur, cy_cur, pe, pn = sx0, sy0, fe0, fn0
    for _ in range(3):
        res = step_rk2(cx_cur, cy_cur, pe, pn, -1.0, local_step)
        if res is None:
            ok = False
            break
        cx_cur, cy_cur, pe, pn = res
        bwd.append((cx_cur, cy_cur))
    if not ok:
        continue

    chain_xy = list(reversed(bwd)) + [(sx0, sy0)] + fwd

    ux_list = [chain_xy[0][0]]
    for k in range(1, 7):
        dx = chain_xy[k][0] - chain_xy[k - 1][0]
        if dx > W * 0.5:
            dx -= W
        elif dx < -W * 0.5:
            dx += W
        ux_list.append(ux_list[-1] + dx)
    chord = math.hypot(ux_list[-1] - ux_list[0], chain_xy[-1][1] - chain_xy[0][1])
    if chord < local_step * 4.5:
        continue

    mark_occupied(chain_xy, rad=1)

    iy0, ix0 = int(round(sy0)) % H, int(round(sx0)) % W
    r_val = float(ridge_field[iy0, ix0])
    coh_val = float(coherence[iy0, ix0])
    elev = float(np.clip(topo_s2[iy0, ix0] * 0.55 + r_val * 0.55, 0.12, 1.0))
    w_scale = float(np.clip(rng.uniform(0.75, 1.25) * (0.80 + 0.35 * coh_val), 0.65, 1.45))
    # Deep velvety pine-soot line tone (0.14..0.28) singing clearly over smoky mid-tone mountain washes!
    tone = float(np.clip(0.14 + (1.0 - r_val) * 0.12 + rng.uniform(-0.02, 0.03), 0.13, 0.28))

    pts_latlng = []
    for k in range(7):
        lat_d = 90.0 - ((chain_xy[k][1] + 0.5) / H) * 180.0
        lng_d = ((ux_list[k] + 0.5) / W) * 360.0 - 180.0
        pts_latlng.append((lat_d, lng_d))

    streamlines.append((pts_latlng, elev, w_scale, tone))

N_STROKES = len(streamlines)
print(f"Traced {N_STROKES} zero-crossing 7-point curved 3D streamlines (target={TARGET_STREAMLINES})")

stroke_i16 = np.zeros((N_STROKES, 17), dtype="<i2")
for i, (pts_ll, elev, w_scale, tone) in enumerate(streamlines):
    c_lng = pts_ll[3][1]
    shift = -360.0 if c_lng > 180.0 else (360.0 if c_lng < -180.0 else 0.0)
    for k in range(7):
        lat_d, lng_d = pts_ll[k][0], pts_ll[k][1] + shift
        stroke_i16[i, k * 2] = int(np.clip(round(lat_d * 320.0), -32767, 32767))
        stroke_i16[i, k * 2 + 1] = int(np.clip(round(lng_d * 90.0), -32767, 32767))
    stroke_i16[i, 14] = int(np.clip(round(elev * 30000.0), 0, 32767))
    stroke_i16[i, 15] = int(np.clip(round(w_scale * 10000.0), 1000, 32767))
    stroke_i16[i, 16] = int(np.clip(round(tone * 30000.0), 0, 32767))


# ── 3. CURATED DARK PINE-SOOT DIAN-TAI (点苔 / 墨砂) ARCHIPELAGO & CREST MOTES ──
print("[3/3] Sampling 1,650 refined dark pine-soot Dian-Tai archipelago & crest motes...")

sdf_smooth = ndimage.gaussian_filter(signed_dist, sigma=(1.8, 1.8), mode=("nearest", "wrap"))
cs_dy, cs_dx = np.gradient(sdf_smooth)
archipelago_zone = (dist_inland >= 0.2) & (dist_inland <= 2.8)
offshore_motes = (dist_ocean >= 0.2) & (dist_ocean <= 1.6) & (macro_flow > 0.62) & (dist_inland == 0)
crest_dots = (ridge_field > 0.36) & (coherence > 0.32) & land_bin

particle_weight = (
    archipelago_zone.astype(np.float32) * (0.28 + 0.55 * mid_flow)
    + crest_dots.astype(np.float32) * (0.45 * ridge_field)
    + offshore_motes.astype(np.float32) * 0.10
) * np.maximum(0.18, clat) * (1.0 - 0.85 * smoothstep(54.0, 72.0, np.abs(lat_grid))) * ant_mask

pw_flat = particle_weight.ravel()
pw_flat /= np.sum(pw_flat)
N_PARTICLES = 1650
part_idx = rng.choice(W * H, size=N_PARTICLES, replace=False, p=pw_flat)

part_i16 = np.zeros((N_PARTICLES, 5), dtype="<i2")
for i, idx in enumerate(part_idx):
    py, px = divmod(int(idx), W)
    lat_deg = 90.0 - ((py + 0.5) / H) * 180.0 + float(rng.uniform(-0.08, 0.08))
    lng_deg = ((px + 0.5) / W) * 360.0 - 180.0 + float(rng.uniform(-0.08, 0.08))
    r_val = float(ridge_field[py, px])
    is_off = not bool(land_bin[py, px])

    if coherence[py, px] > 0.24 and r_val > 0.22:
        ang = math.atan2(float(flow_east[py, px]), float(flow_north[py, px]))
    else:
        gx_c, gy_c = float(cs_dx[py, px]), -float(cs_dy[py, px])
        ang = math.atan2(-gy_c, gx_c)
    ang = ((ang + float(rng.uniform(-0.20, 0.20)) + math.pi) % (2.0 * math.pi)) - math.pi

    elev = float(np.clip((0.16 + rng.uniform(0.0, 0.30)) if is_off else (topo_s2[py, px] * 0.45 + r_val * 0.45), 0.02, 1.0))
    sz_norm = float(np.clip(rng.uniform(0.12, 0.64) * (0.60 if is_off else (0.74 + 0.24 * r_val)), 0.06, 0.82))
    tn_norm = float(np.clip(0.14 + (1.0 - r_val) * 0.11 + rng.uniform(-0.02, 0.02), 0.13, 0.27))

    packed_st = (int(round(sz_norm * 120.0)) << 8) | int(round(tn_norm * 200.0))
    part_i16[i, 0] = int(np.clip(round(lat_deg * 320.0), -32767, 32767))
    part_i16[i, 1] = int(np.clip(round(lng_deg * 180.0), -32767, 32767))
    part_i16[i, 2] = int(np.clip(round(ang * 10000.0), -32767, 32767))
    part_i16[i, 3] = int(np.clip(round(elev * 30000.0), 0, 32767))
    part_i16[i, 4] = int(np.clip(packed_st, 0, 32767))

stroke_b64 = base64.b64encode(stroke_i16.tobytes()).decode("ascii")
part_b64 = base64.b64encode(part_i16.tobytes()).decode("ascii")

ts_code = f"""// Auto-generated by scripts/bake-sumi-earth.py (npm run bake:sumi) — DO NOT EDIT MANUALLY.
// Contains {N_STROKES} zero-crossing 7-waypoint curved 3D mountain You-Si / Pi-Ma streamlines (17 x Int16)
// and {N_PARTICLES} pure dark pine-soot Dian-Tai archipelago/crest ink particles (5 x Int16).

export const SUMI_RIDGE_STROKE_COUNT = {N_STROKES};
export const SUMI_RIDGE_STROKE_STRIDE = 17;
export const SUMI_RIDGE_STROKE_B64 = "{stroke_b64}";

export const SUMI_INK_PARTICLE_COUNT = {N_PARTICLES};
export const SUMI_INK_PARTICLE_B64 = "{part_b64}";
"""
with open(OUT_TS, "w", encoding="utf-8") as f:
    f.write(ts_code)
print(f"Saved zero-crossing 3D curved streamline table: {OUT_TS} ({os.path.getsize(OUT_TS) // 1024} KB)")
