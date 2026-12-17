#!/usr/bin/env python3
"""
100% Pure-Code Song-Dynasty Sumi-e Calligraphic Earth Painter (scripts/bake-sumi-earth.py).

Synthesizes `public/textures/earth-sumi-watercolor.webp` (2048x1024 RGBA) deterministically
using authentic Chinese ink-wash (水墨) graphic primitives calibrated directly to the
Song Shanshui tonal histogram `[p02=0.22, p10=0.33, p25=0.42, p50=0.53, p75=0.65, p90=0.76]`:
  1. Pure Pine-Soot Five-Ink Monochrome (松烟五墨：焦、浓、重、淡、清 — zero Western brown/yellow sepia).
  2. Two-Stage Po-Mo Wet-on-Wet Hobbs Puddles (淡墨铺底 + 浓墨破淡墨):
     - Stage A: 2,900 broad 2-layer deformed translucent `淡墨/重墨` puddles + capillary drying rims.
     - Stage B: 2,450 ragged 3-pass deformed `浓墨/焦墨` mountain & archipelago ink blots dropped
       wet-on-wet along zero-DC DoG mountain ridges (Himalayas, Kunlun, Tien Shan, Hengduan,
       Great Dividing Range, Alps, Rockies, Andes).
  3. 3,200 Directional Calligraphic Cun-Strokes (披麻皴 / 斧劈皴) + 2,000 Song Moss-Dots (点苔)
     fractured by misty Xuan-paper valleys (计白当黑 & 干笔飞白).
  4. Authentic Mo-Li-Tou-Jin (墨里透金): restrained antique mineral-gold undertone beneath dark
     coastal ink + crisp 1px starlight pinpoints strictly from real city filaments.
  5. Yuan-Shui-Yun-Yan (远水淡墨云烟): fibrous dry-brush domain-warped monochrome cyclone &
     trade-wind cloud wisps drifting across open oceans while leaving 65%+ pure breathing Xuan paper.
"""

import math
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = "/working_dir/c_9115f5006ae0fafc/mango-home"
OUT_TEX = f"{ROOT}/public/textures/earth-sumi-watercolor.webp"
OUT_PREVIEW = "/working_dir/c_9115f5006ae0fafc/artifacts/file_generation/ttl=63d/output/earth_pure_code_sumi_v8.png"

W, H = 2048, 1024
rng = np.random.default_rng(20261221)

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
clouds_raw = np.asarray(
    Image.open(f"{ROOT}/public/textures/earth-clouds.webp").convert("L").resize((W, H), Image.Resampling.BILINEAR),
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


print("[Pass 1] Computing zero-DC Shanshui mountain ridges & ragged Xuan-fiber diffusion fields...")

topo_f = ndimage.gaussian_filter(topo_raw, sigma=(1.1, 1.1), mode=("nearest", "wrap"))
topo_m = ndimage.gaussian_filter(topo_raw, sigma=(3.6, 3.6), mode=("nearest", "wrap"))
topo_b = ndimage.gaussian_filter(topo_raw, sigma=(11.0, 11.0), mode=("nearest", "wrap"))

dty, dtx = np.gradient(topo_f)
grad_mag = np.hypot(dtx, dty)

dog_fine = np.maximum(0.0, topo_f - topo_m * 1.01)
dog_mid = np.maximum(0.0, topo_m - topo_b * 1.03)
mountain_spine = np.clip(dog_fine * 6.8 + dog_mid * 4.0 + grad_mag * 15.0, 0.0, 1.0)
upland_wash = np.tanh(topo_b * 1.55) * 0.25

warp_cx = fbm3d(sx * 3.0 + 0.5, sy * 3.0 - 0.9, sz * 3.0 + 0.3, octaves=3) - 0.5
warp_cy = fbm3d(sx * 3.0 - 1.7, sy * 3.0 + 1.4, sz * 3.0 - 0.8, octaves=3) - 0.5
warp_cz = fbm3d(sx * 3.0 + 2.1, sy * 3.0 + 0.4, sz * 3.0 - 1.5, octaves=3) - 0.5
fiber_tear = fbm3d(sx * 22.0, sy * 24.0, sz * 22.0, octaves=3) - 0.5

wsx = sx + warp_cx * 0.26 + fiber_tear * 0.065
wsy = sy + warp_cy * 0.26 + fiber_tear * 0.065
wsz = sz + warp_cz * 0.26 + fiber_tear * 0.065

macro_wash = fbm3d(wsx * 2.7, wsy * 2.9, wsz * 2.7, octaves=4)
mid_wash = fbm3d(wsx * 6.8 + 3.1, wsy * 7.2 - 1.9, wsz * 6.8 + 0.7, octaves=4)
fine_gran = fbm3d(wsx * 16.5 - 1.4, wsy * 17.5 + 2.3, wsz * 16.5 - 0.9, octaves=3)

mist_valleys = smoothstep(0.30, 0.68, fbm3d(wsx * 9.8 - 2.1, wsy * 11.2 + 1.4, wsz * 9.8 + 0.8, octaves=4))

b_u = wsx * 4.6 + wsz * 4.6
b_v = wsy * 35.0 + (wsx - wsz) * 15.5
bristle_field = fbm3d(b_u, b_v, wsz * 5.2, octaves=3)
flying_white = smoothstep(0.56, 0.80, bristle_field)

high_lat_fade = 1.0 - 0.36 * smoothstep(56.0, 78.0, lat_grid)
archipelago_boost = np.exp(-dist_inland / 9.5) * smoothstep(0.0, 3.0, dist_inland)
southern_continent_boost = smoothstep(-8.0, -28.0, lat_grid) * 0.28

# ── PASS 2: TWO-STAGE PO-MO (破墨法) TYLER HOBBS WET WATERCOLOR PUDDLES & DARK INK BLOTS ──
print("[Pass 2] Painting 2,900 broad Dan-Mo puddles + 2,450 ragged Nong-Mo Po-Mo mountain blots...")


def deform_poly(pts, bleed, iters):
    cur = list(pts)
    for it in range(iters):
        if len(cur) > 180:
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
            gn = (rng.random() + rng.random() + rng.random() - 1.5) * 0.98
            gt = (rng.random() - 0.5) * 0.25
            disp = gn * min(elen * 0.44, bleed * decay)
            mx = ax + dx * (0.5 + gt) + nx_p * disp
            my = ay + dy * (0.5 + gt) + ny_p * disp
            nxt.append((mx, my))
        cur = nxt
    return cur


wash_canvas = Image.new("RGB", (W, H), (255, 255, 255))
wash_draw = ImageDraw.Draw(wash_canvas, "RGBA")

rim_canvas = Image.new("RGB", (W, H), (255, 255, 255))
rim_draw = ImageDraw.Draw(rim_canvas, "RGBA")

puddle_prob = np.clip(
    (0.34 + 0.48 * macro_wash + 0.38 * mountain_spine + 0.30 * archipelago_boost + southern_continent_boost)
    * land_bin
    * high_lat_fade,
    0.0,
    1.0,
)
flat_prob = puddle_prob.ravel()
flat_prob /= np.sum(flat_prob)
chosen_idx = rng.choice(W * H, size=2900, replace=True, p=flat_prob)

for idx in chosen_idx:
    cy, cx = divmod(int(idx), W)
    d_in = float(dist_inland[cy, cx])
    m_val = float(mountain_spine[cy, cx])
    mw_val = float(macro_wash[cy, cx])
    s_boost = float(southern_continent_boost[cy, 0])
    ang = math.atan2(float(dtx[cy, cx]), -float(dty[cy, cx])) if grad_mag[cy, cx] > 0.0035 else (rng.random() - 0.5) * 0.85
    rx = float(rng.uniform(18.0, 60.0)) * (1.14 if d_in > 14 else 0.76)
    ry = rx * float(rng.uniform(0.40, 0.75))
    ca, sa = math.cos(ang), math.sin(ang)
    segs = 10
    base_pts = []
    for k in range(segs):
        th = (k / segs) * 2.0 * math.pi
        mr = 0.68 + rng.random() * 0.58
        lx, ly = math.cos(th) * rx * mr, math.sin(th) * ry * mr
        base_pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))

    bleed = rx * 0.38
    core_poly = deform_poly(base_pts, bleed * 0.56, 2)
    layer_alpha = int(np.clip(8 + mw_val * 10 + m_val * 11 + s_boost * 18 + rng.uniform(-3, 5), 6, 28))

    for layer_i in range(2):
        poly_l = deform_poly(core_poly, bleed * (0.28 + 0.30 * layer_i), 1)
        wash_draw.polygon(poly_l, fill=(0, 0, 0, layer_alpha))
        if cx < 85:
            wash_draw.polygon([(x + W, y) for x, y in poly_l], fill=(0, 0, 0, layer_alpha))
        elif cx > W - 85:
            wash_draw.polygon([(x - W, y) for x, y in poly_l], fill=(0, 0, 0, layer_alpha))

    if rng.random() < 0.60:
        rim_poly = deform_poly(core_poly, bleed * 0.22, 1)
        rim_a = int(np.clip(layer_alpha * 1.55, 12, 44))
        pts_closed = rim_poly + [rim_poly[0]]
        rim_draw.line(pts_closed, fill=(0, 0, 0, rim_a), width=1)
        if cx < 85:
            rim_draw.line([(x + W, y) for x, y in pts_closed], fill=(0, 0, 0, rim_a), width=1)
        elif cx > W - 85:
            rim_draw.line([(x - W, y) for x, y in pts_closed], fill=(0, 0, 0, rim_a), width=1)

pomo_canvas = Image.new("RGB", (W, H), (255, 255, 255))
pomo_draw = ImageDraw.Draw(pomo_canvas, "RGBA")

pomo_prob = np.clip(
    (mountain_spine * 0.85 + archipelago_boost * 0.42 + smoothstep(0.54, 0.86, mid_wash) * 0.24 + southern_continent_boost * 0.75)
    * mist_valleys
    * land_bin,
    0.0,
    1.0,
)
p_pomo = pomo_prob.ravel()
p_pomo /= np.sum(p_pomo)
pomo_seeds = rng.choice(W * H, size=2450, replace=True, p=p_pomo)

for idx in pomo_seeds:
    cy, cx = divmod(int(idx), W)
    m_val = float(mountain_spine[cy, cx])
    ang = math.atan2(-float(dty[cy, cx]), float(dtx[cy, cx])) + math.pi * 0.5 if grad_mag[cy, cx] > 0.003 else (rng.random() - 0.5) * 1.2
    rx = float(rng.uniform(5.5, 22.0)) * (0.76 + 0.55 * m_val)
    ry = rx * float(rng.uniform(0.28, 0.58))
    ca, sa = math.cos(ang), math.sin(ang)
    segs = 8
    base_pts = []
    for k in range(segs):
        th = (k / segs) * 2.0 * math.pi
        mr = 0.62 + rng.random() * 0.68
        lx, ly = math.cos(th) * rx * mr, math.sin(th) * ry * mr
        base_pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))

    blot_poly = deform_poly(base_pts, rx * 0.44, 3)
    a_blot = int(np.clip(15 + m_val * 34 + rng.uniform(-5, 10), 10, 58))
    pomo_draw.polygon(blot_poly, fill=(0, 0, 0, a_blot))
    if cx < 40:
        pomo_draw.polygon([(x + W, y) for x, y in blot_poly], fill=(0, 0, 0, a_blot))
    elif cx > W - 40:
        pomo_draw.polygon([(x - W, y) for x, y in blot_poly], fill=(0, 0, 0, a_blot))

# ── PASS 3: 3,200 DIRECTIONAL CALLIGRAPHIC CUN-STROKES (披麻皴 / 斧劈皴), ISLAND ACCENTS & MOSS DOTS (点苔) ──
print("[Pass 3] Painting 3,200 calligraphic mountain Cun-strokes, island accents & 2,000 Song moss-dots...")

stroke_canvas = Image.new("RGB", (W, H), (255, 255, 255))
stroke_draw = ImageDraw.Draw(stroke_canvas, "RGBA")


def draw_calligraphic_stroke(pts, max_w, alpha_val, dry_split=True):
    if len(pts) < 3:
        return
    n = len(pts)
    left_pts = []
    right_pts = []
    for i, (px, py) in enumerate(pts):
        t = i / max(1, n - 1)
        entry = (0.42 + 4.1 * t) if t < 0.14 else 1.0
        tail = 1.0 - 0.88 * (max(0.0, (t - 0.14) / 0.86) ** 1.65)
        wob = 0.70 + 0.58 * ((math.sin(i * 2.1 + px * 0.19) + 1.0) * 0.5)
        hw = max(0.30, 0.5 * max_w * entry * tail * wob)
        p_prev = pts[max(0, i - 1)]
        p_next = pts[min(n - 1, i + 1)]
        dx, dy = p_next[0] - p_prev[0], p_next[1] - p_prev[1]
        elen = max(1e-4, math.hypot(dx, dy))
        nx_p, ny_p = -dy / elen, dx / elen
        left_pts.append((px + nx_p * hw, py + ny_p * hw))
        right_pts.append((px - nx_p * hw, py - ny_p * hw))

    hull = left_pts + right_pts[::-1]
    stroke_draw.polygon(hull, fill=(0, 0, 0, alpha_val))

    if dry_split and max_w >= 1.8 and n >= 5:
        mid_i = n // 2
        for b_off in (-0.62, 0.54):
            hair = []
            for i in range(mid_i, n):
                px, py = pts[i]
                p_prev = pts[max(0, i - 1)]
                p_next = pts[min(n - 1, i + 1)]
                dx, dy = p_next[0] - p_prev[0], p_next[1] - p_prev[1]
                elen = max(1e-4, math.hypot(dx, dy))
                nx_p, ny_p = -dy / elen, dx / elen
                hair.append((px + nx_p * max_w * b_off, py + ny_p * max_w * b_off))
            stroke_draw.line(hair, fill=(0, 0, 0, int(alpha_val * 0.52)), width=1)


mtn_focus = smoothstep(0.14, 0.78, mountain_spine) * mist_valleys * (0.35 + 0.65 * smoothstep(0.38, 0.82, fine_gran))
mtn_seed_prob = np.clip((mtn_focus ** 1.15) * land_bin, 0.0, 1.0)
p_mtn = mtn_seed_prob.ravel()
p_mtn /= np.sum(p_mtn)
mtn_seeds = rng.choice(W * H, size=3200, replace=True, p=p_mtn)

for idx in mtn_seeds:
    y0, x0 = divmod(int(idx), W)
    pts = [(float(x0), float(y0))]
    cx, cy = float(x0), float(y0)
    steps = int(rng.integers(6, 17))
    step_len = float(rng.uniform(1.9, 3.6))
    sign_dir = 1.0 if rng.random() < 0.5 else -1.0
    for _ in range(steps):
        ix, iy = int(cx) % W, min(H - 1, max(0, int(cy)))
        if not land_bin[iy, ix]:
            break
        gx_v, gy_v = float(dtx[iy, ix]), float(dty[iy, ix])
        gm = math.hypot(gx_v, gy_v)
        if gm > 1e-4:
            tx, ty = (-gy_v / gm) * sign_dir, (gx_v / gm) * sign_dir
        else:
            tx, ty = sign_dir * 0.92, (rng.random() - 0.5) * 0.38
        cx += tx * step_len + (rng.random() - 0.5) * 0.95
        cy += ty * step_len + (rng.random() - 0.5) * 0.95
        pts.append((cx, cy))

    m_loc = float(mountain_spine[y0, x0])
    w_stroke = float(rng.uniform(0.95, 2.7)) * (0.72 + 0.55 * m_loc)
    alp_v = int(np.clip(24 + m_loc * 66 + rng.uniform(-8, 14), 16, 98))
    draw_calligraphic_stroke(pts, w_stroke, alp_v, dry_split=True)

coast_edge = (dist_inland >= 0.5) & (dist_inland <= 2.2)
coast_seed_prob = (
    coast_edge.astype(np.float32)
    * np.clip(archipelago_boost * 0.88 + mountain_spine * 0.62, 0.05, 1.0)
    * smoothstep(0.40, 0.72, macro_wash)
    * (1.0 - 0.72 * smoothstep(54.0, 76.0, lat_grid))
)
p_cst = coast_seed_prob.ravel()
p_cst /= np.sum(p_cst)
coast_seeds = rng.choice(W * H, size=1400, replace=True, p=p_cst)

cdy, cdx = np.gradient(ndimage.gaussian_filter(dist_inland - dist_ocean, sigma=1.25))

for idx in coast_seeds:
    y0, x0 = divmod(int(idx), W)
    pts = [(float(x0), float(y0))]
    cx, cy = float(x0), float(y0)
    steps = int(rng.integers(5, 13))
    step_len = float(rng.uniform(1.8, 3.2))
    sign_dir = 1.0 if rng.random() < 0.5 else -1.0
    for _ in range(steps):
        ix, iy = int(cx) % W, min(H - 1, max(0, int(cy)))
        gx_v, gy_v = float(cdx[iy, ix]), float(cdy[iy, ix])
        gm = math.hypot(gx_v, gy_v)
        if gm < 1e-4:
            break
        tx, ty = (-gy_v / gm) * sign_dir, (gx_v / gm) * sign_dir
        cx += tx * step_len + (rng.random() - 0.5) * 0.48
        cy += ty * step_len + (rng.random() - 0.5) * 0.48
        pts.append((cx, cy))

    draw_calligraphic_stroke(pts, float(rng.uniform(0.9, 2.0)), int(rng.uniform(24, 66)), dry_split=False)

moss_prob = np.clip((mtn_focus * 0.88 + archipelago_boost * 0.32) * land_bin, 0.0, 1.0)
p_moss = moss_prob.ravel()
p_moss /= np.sum(p_moss)
moss_seeds = rng.choice(W * H, size=2000, replace=True, p=p_moss)
for idx in moss_seeds:
    my, mx = divmod(int(idx), W)
    r_dot = float(rng.uniform(0.55, 1.65))
    a_dot = int(rng.uniform(38, 102))
    stroke_draw.ellipse((mx - r_dot, my - r_dot * 0.78, mx + r_dot, my + r_dot * 0.78), fill=(0, 0, 0, a_dot))

# ── PASS 4: HISTOGRAM-ALIGNED SONG FIVE-INK MONOCHROME COMPOSITE ──
print("[Pass 4] Aligning Song Five-Ink tonal curve to reference Shanshui histogram...")

wash_density = 1.0 - (np.asarray(wash_canvas, dtype=np.float32)[..., 0] / 255.0)
rim_density = 1.0 - (np.asarray(rim_canvas, dtype=np.float32)[..., 0] / 255.0)
pomo_density = 1.0 - (np.asarray(pomo_canvas, dtype=np.float32)[..., 0] / 255.0)
stroke_raw = 1.0 - (np.asarray(stroke_canvas, dtype=np.float32)[..., 0] / 255.0)

wash_soft = ndimage.gaussian_filter(wash_density, sigma=(2.4, 2.4), mode=("nearest", "wrap"))
wash_bloom = ndimage.gaussian_filter(wash_density, sigma=(7.5, 7.5), mode=("nearest", "wrap"))
rim_soft = ndimage.gaussian_filter(rim_density, sigma=(0.7, 0.7), mode=("nearest", "wrap"))
pomo_bleed = pomo_density * 0.65 + ndimage.gaussian_filter(pomo_density, sigma=(1.35, 1.35), mode=("nearest", "wrap")) * 0.45
stroke_veined = np.tanh(stroke_raw * 1.15) * (0.42 + 0.58 * mist_valleys)

watercolor_bed = (
    0.16
    + 0.28 * smoothstep(0.20, 0.82, macro_wash * 0.56 + mid_wash * 0.30 + fine_gran * 0.14)
    + upland_wash * (0.45 + 0.55 * mist_valleys)
    + archipelago_boost * 0.22
    + southern_continent_boost
) * high_lat_fade

raw_ink = (
    watercolor_bed * 0.74
    + wash_soft * 0.56
    + wash_bloom * 0.20
    + rim_soft * 0.44
    + pomo_bleed * 0.68
    + stroke_veined * 0.64
)

fw_carve = flying_white * (1.0 - smoothstep(0.30, 0.68, stroke_veined + pomo_bleed)) * smoothstep(3.0, 20.0, dist_inland)
airy_pockets = (1.0 - smoothstep(0.26, 0.58, macro_wash * 0.64 + mid_wash * 0.36)) * (1.0 - smoothstep(0.15, 0.45, mountain_spine))
raw_ink *= (1.0 - fw_carve * 0.26) * (1.0 - airy_pockets * 0.32)

target_lums = np.array([0.82, 0.735, 0.650, 0.535, 0.418, 0.325, 0.212], dtype=np.float32)
target_d = (0.953 - target_lums) / 0.823
q_asc = np.percentile(raw_ink[land_bin], [1.5, 10.0, 25.0, 50.0, 75.0, 90.0, 98.5])
calibrated_d = np.interp(raw_ink, q_asc, target_d).astype(np.float32)

wet_coast_bleed = smoothstep(0.50, 0.80, macro_wash) * np.exp(-dist_ocean / 4.0) * 0.32 * high_lat_fade
coast_feathered = smoothstep(0.16, 0.78, ndimage.gaussian_filter(land_clean, sigma=1.1))
northern_feather = smoothstep(60.0, 77.0, lat_grid) * (1.0 - smoothstep(0.42, 0.70, macro_wash)) * 0.60
land_domain = np.maximum(coast_feathered * (1.0 - northern_feather), wet_coast_bleed)

ink_d = np.clip(calibrated_d * land_domain, 0.0, 0.96)

PAPER_BG    = np.array([245.0 / 255.0, 243.0 / 255.0, 239.0 / 255.0], dtype=np.float32)
CHARRED_INK = np.array([0.130, 0.128, 0.123], dtype=np.float32)  # 焦墨 #21201F
DENSE_INK   = np.array([0.245, 0.241, 0.233], dtype=np.float32)  # 浓墨 #3E3D3B
HEAVY_INK   = np.array([0.430, 0.424, 0.413], dtype=np.float32)  # 重墨 #6E6C69
LIGHT_INK   = np.array([0.650, 0.642, 0.628], dtype=np.float32)  # 淡墨 #A6A4A0
CLEAR_INK   = np.array([0.845, 0.837, 0.822], dtype=np.float32)  # 清墨 #D7D5D2


def mix_rgb(a, b, t):
    return a * (1.0 - t[..., None]) + b * t[..., None]


land_alpha = np.clip(smoothstep(0.015, 0.12, ink_d) * (0.30 + 0.66 * (ink_d ** 0.70)), 0.0, 0.95)
desired_comp_lum = 0.953 - ink_d * 0.823
safe_a = np.maximum(0.12, land_alpha)
fg_lum = np.clip((desired_comp_lum - 0.953 * (1.0 - safe_a)) / safe_a, 0.128, 0.880)
fg_t = np.clip((0.860 - fg_lum) / (0.860 - 0.130), 0.0, 1.0)

ink_col = mix_rgb(CLEAR_INK, LIGHT_INK, smoothstep(0.0, 0.28, fg_t))
ink_col = mix_rgb(ink_col, HEAVY_INK, smoothstep(0.25, 0.55, fg_t))
ink_col = mix_rgb(ink_col, DENSE_INK, smoothstep(0.52, 0.80, fg_t))
ink_col = mix_rgb(ink_col, CHARRED_INK, smoothstep(0.78, 1.0, fg_t))

comp_land_test = PAPER_BG * (1.0 - land_alpha[..., None]) + ink_col * land_alpha[..., None]
land_lum = comp_land_test[land_bin, 0] * 0.299 + comp_land_test[land_bin, 1] * 0.587 + comp_land_test[land_bin, 2] * 0.114
pcts = np.percentile(land_lum, [2, 10, 25, 50, 75, 90])
print(f"[Audit] Composited Land Luminance Percentiles [p02, p10, p25, p50, p75, p90]: {[round(float(x), 3) for x in pcts]}")

# ── PASS 5: RESTRAINED MO-LI-TOU-JIN (墨里透金) & DRY-BRUSH FIBROUS YUAN-SHUI-YUN-YAN (远水淡墨云烟) ──
print("[Pass 5] Adding authentic Mo-Li-Tou-Jin (墨里透金) dark-ink-over-gold & dry-brush fibrous ocean cloud-mist...")

night_base = np.maximum(0.0, night_raw[..., 0] * 0.72 + night_raw[..., 1] * 0.28 - 0.125)
habitable = (1.0 - smoothstep(63.0, 73.0, np.abs(lat_grid))) * smoothstep(0.25, 0.65, land_clean)

APAC_HUBS = [
    (31.2, 120.8, 3.8, 0.34),   # Yangtze Delta
    (37.2, 117.2, 3.6, 0.28),   # North China Plain
    (23.1, 113.5, 3.2, 0.34),   # Pearl River Delta / HK
    (35.5, 139.0, 2.6, 0.28),   # Tokyo-Kansai
    (-34.2, 150.5, 3.6, 0.32),  # Sydney
    (-37.8, 145.0, 3.0, 0.28),  # Melbourne
]
apac_warmth = np.zeros((H, W), dtype=np.float32)
for h_lat, h_lng, h_rad, h_str in APAC_HUBS:
    d_lat = (lat_grid - h_lat) / h_rad
    d_lng = ((lon_grid - h_lng + 180.0) % 360.0 - 180.0) * np.cos(math.radians(h_lat)) / h_rad
    apac_warmth = np.maximum(apac_warmth, np.exp(-0.5 * (d_lat * d_lat + d_lng * d_lng)) * h_str)
apac_warmth *= smoothstep(0.28, 0.78, mid_wash * 0.6 + fine_gran * 0.4)

gold_undertone_src = ndimage.gaussian_filter(np.maximum(night_base * 0.9, apac_warmth), sigma=(4.2, 4.2), mode=("nearest", "wrap"))
ink_shield = 1.0 - 0.55 * smoothstep(0.35, 0.85, stroke_veined + pomo_bleed)
gold_w_undertone = np.clip(smoothstep(0.025, 0.22, gold_undertone_src) * habitable * ink_shield * 0.42, 0.0, 0.42)

gold_pinpoint = ndimage.gaussian_filter(night_base, sigma=(0.65, 0.65), mode=("nearest", "wrap"))
gold_w_pin = np.clip(smoothstep(0.075, 0.26, gold_pinpoint) * habitable * 0.82, 0.0, 0.84)

ANTIQUE_MINERAL_GOLD = np.array([0.74, 0.59, 0.36], dtype=np.float32)
CHAMPAGNE_SPARK      = np.array([0.97, 0.89, 0.66], dtype=np.float32)

ink_col = mix_rgb(ink_col, ANTIQUE_MINERAL_GOLD, gold_w_undertone)
ink_col = mix_rgb(ink_col, CHAMPAGNE_SPARK, gold_w_pin)
land_alpha = np.maximum(land_alpha, gold_w_pin * 0.88)

# Break any flat cloud plateau in clouds_raw with multi-scale dry-brush fibers so every ocean wisp is feathery calligraphy!
cloud_warped = (
    clouds_raw * 0.68
    + fbm3d(wsx * 5.6, wsy * 6.0, wsz * 5.6, octaves=4) * 0.22
    + bristle_field * 0.10
)
c_p56, c_p97 = np.percentile(cloud_warped, [56.0, 97.0])
cloud_fiber_carve = (0.30 + 0.70 * smoothstep(0.30, 0.78, mid_wash * 0.52 + fine_gran * 0.48)) * (1.0 - 0.52 * flying_white)
cloud_wisps = smoothstep(c_p56, c_p97, cloud_warped) * cloud_fiber_carve
cloud_clearings = smoothstep(0.32, 0.68, fbm3d(sx * 2.2 - 0.7, sy * 2.5 + 0.5, sz * 2.2 + 1.1, octaves=4))

open_sea_gate = (
    smoothstep(5.0, 24.0, dist_ocean)
    * smoothstep(-66.0, -24.0, lat_grid)
    * (1.0 - smoothstep(54.0, 82.0, lat_grid))
)
ocean_wisp_density = np.clip(cloud_wisps * cloud_clearings * open_sea_gate, 0.0, 1.0)
ocean_alpha = np.clip(ocean_wisp_density * 0.34, 0.0, 0.26)
ocean_col = np.broadcast_to(np.array([0.595, 0.588, 0.576], dtype=np.float32), (H, W, 3))

total_alpha = np.clip(land_alpha + ocean_alpha * (1.0 - land_alpha), 0.0, 0.95)
w_land = np.where(total_alpha > 1e-4, land_alpha / np.maximum(total_alpha, 1e-4), 0.0)[..., None]
final_rgb = ocean_col * (1.0 - w_land) + ink_col * w_land

rgba_u8 = np.zeros((H, W, 4), dtype=np.uint8)
rgba_u8[..., :3] = np.clip(final_rgb * 255.0, 0, 255).astype(np.uint8)
rgba_u8[..., 3] = np.clip(total_alpha * 255.0, 0, 255).astype(np.uint8)
fg_mask = rgba_u8[..., 3] > 3
_, nn_idx = ndimage.distance_transform_edt(~fg_mask, return_indices=True)
for c in range(3):
    ch = rgba_u8[..., c]
    rgba_u8[..., c] = np.where(fg_mask, ch, ch[nn_idx[0], nn_idx[1]])

Image.fromarray(rgba_u8, mode="RGBA").save(OUT_TEX, format="WEBP", quality=86, method=6)
print(f"Saved 100% pure-code Sumi-e atlas: {OUT_TEX} ({os.path.getsize(OUT_TEX) // 1024} KB)")


def make_paper(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    p = np.broadcast_to(PAPER_BG, (h, w, 3)).copy()
    dx = np.mod(xx, 24.0) - 12.0
    dy = np.mod(yy, 24.0) - 12.0
    dot = 1.0 - smoothstep(0.4, 1.3, np.hypot(dx, dy))
    p *= (1.0 - dot[..., None] * 0.045)
    return p


tex_f = rgba_u8.astype(np.float32) / 255.0


def sample_tex(u, v):
    uu = np.mod(u, 1.0) * (W - 1)
    vv = (1.0 - np.clip(v, 0.001, 0.999)) * (H - 1)
    x0 = np.floor(uu).astype(np.int32)
    y0 = np.floor(vv).astype(np.int32)
    x1 = (x0 + 1) % W
    y1 = np.minimum(y0 + 1, H - 1)
    fx = (uu - x0)[..., None]
    fy = (vv - y0)[..., None]
    return (tex_f[y0, x0] * (1 - fx) + tex_f[y0, x1] * fx) * (1 - fy) + (tex_f[y1, x0] * (1 - fx) + tex_f[y1, x1] * fx) * fy


def render_sphere(size, center_lat, center_lng):
    paper = make_paper(size, size)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    nx = (xx / (size - 1) - 0.5) / 0.425
    ny = (0.5 - yy / (size - 1)) / 0.425
    r2 = nx * nx + ny * ny
    mask = r2 <= 1.0
    nz = np.sqrt(np.maximum(0.0, 1.0 - r2))

    lat_rad = math.radians(center_lat)
    lng_rad = math.radians(center_lng)
    vx, vy, vz = nx[mask], ny[mask], nz[mask]
    cy_r, sy_r = math.cos(lat_rad), math.sin(lat_rad)
    vx1 = vx
    vy1 = vy * cy_r + vz * sy_r
    vz1 = -vy * sy_r + vz * cy_r
    cx_r, sx_r = math.cos(lng_rad), math.sin(lng_rad)
    gx = vx1 * cx_r + vz1 * sx_r
    gy = vy1
    gz = -vx1 * sx_r + vz1 * cx_r

    u = (np.arctan2(gx, gz) / (2.0 * math.pi)) + 0.5
    v = np.arcsin(np.clip(gy, -1.0, 1.0)) / math.pi + 0.5
    ndotv = vz

    s = sample_tex(u, v)
    col = s[:, :3]
    raw_a = s[:, 3]
    is_ocean_wisp = 1.0 - smoothstep(0.18, 0.36, raw_a)
    horizon_lift = 1.0 + 0.48 * (1.0 - smoothstep(0.14, 0.72, ndotv)) * is_ocean_wisp
    rim_n = noise3(gx * 3.8 + 1.3, gy * 3.8 - 0.7, gz * 3.8 + 0.5) - 0.5
    limb = smoothstep(0.012, 0.19, ndotv + rim_n * 0.07)
    a = np.clip(raw_a * horizon_lift * limb, 0.0, 0.96)

    bg_pix = paper[mask]
    paper[mask] = bg_pix * (1.0 - a[..., None]) + col * a[..., None]
    return paper


size = 540
s1 = render_sphere(size, 14.0, 115.0)   # 1: First-Fold Hero (14N, 115E: East Asia & Australia)
s2 = render_sphere(size, 24.0, 82.0)    # 2: Eurasia / Himalayas / Tibet / India
s3 = render_sphere(size, 20.0, 18.0)    # 3: Europe / Africa / Middle East
s4 = render_sphere(size, 18.0, -94.0)   # 4: North & South America

strip = make_paper(size + 36, size * 4 + 75)
strip[18:18 + size, 15:15 + size] = s1
strip[18:18 + size, 30 + size:30 + size * 2] = s2
strip[18:18 + size, 45 + size * 2:45 + size * 3] = s3
strip[18:18 + size, 60 + size * 3:60 + size * 4] = s4
Image.fromarray(np.clip(strip * 255.0, 0, 255).astype(np.uint8)).save(OUT_PREVIEW)
print("Saved final 4-hemisphere pure-code Sumi-e showcase:", OUT_PREVIEW)
