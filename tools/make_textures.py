"""Makes every texture and sky used by the viewer, so nothing needs a licence."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = np.random.default_rng(7)
OUT = 'src/tex/'
def noise(n, power, seed, sx=1.0, sy=1.0):
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((n, n)))
    y = np.fft.fftfreq(n)[:, None] * n * sy; x = np.fft.fftfreq(n)[None] * n * sx
    k = np.hypot(x, y); k[0, 0] = 1
    a = np.fft.ifft2(f / k ** power).real
    a -= a.mean(); return a / a.std()
def mix(a, b, t): t = np.clip(t, 0, 1)[..., None]; return np.array(a) * (1 - t) + np.array(b) * t
def save(a, name, q=86): Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(OUT + name, quality=q)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
N = 512
# plaster
p = noise(N, 1.4, 1) * .6 + noise(N, .4, 2) * .35
save(mix((205, 199, 188), (240, 236, 228), .55 + p * .16), 'plaster.jpg')
# wood boards (grain runs vertically)
v, u = np.mgrid[0:N, 0:N]
board = u // 64; tone = np.random.default_rng(3).uniform(-.25, .25, 8)[board]
g = noise(N, 1.1, 4, sx=.16, sy=2.6)
w = mix((150, 102, 64), (212, 160, 112), .5 + g * .17 + tone)
w *= np.where((u % 64) < 3, .45, 1)[..., None]
save(w, 'wood.jpg')
# oak floor
g = noise(N, 1.1, 14, sx=2.6, sy=.16); b = v // 48
tone = np.random.default_rng(8).uniform(-.3, .3, 11)[b]
o = mix((158, 116, 76), (214, 176, 130), .5 + g * .14 + tone); o *= np.where((v % 48) < 2, .7, 1)[..., None]
save(o, 'oak.jpg')
# grass
p = noise(N, 1.2, 5) * .18 + noise(N, .2, 6) * .2
save(mix((62, 84, 38), (124, 146, 72), .5 + p), 'grass.jpg')
# paving
p = noise(N, .9, 7) * .12; tx, ty = u // 128, v // 64
off = (u + (ty % 2) * 64) % N; tile = np.random.default_rng(9).uniform(-.28, .28, (8, 4))[ty, off // 128]
s = mix((158, 150, 138), (214, 207, 195), .55 + p + tile)
s *= np.where((off % 128 < 3) | (v % 64 < 3), .66, 1)[..., None]
save(s, 'paving.jpg')
# asphalt
save(mix((58, 60, 63), (98, 99, 100), .45 + noise(N, .3, 10) * .13 + noise(N, 1.6, 11) * .1), 'asphalt.jpg')
# water normals
h = noise(N, 1.75, 12) * 2.2
dx = np.roll(h, -1, 1) - np.roll(h, 1, 1); dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
n = np.dstack([-dx * 1.6, -dy * 1.6, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
save(n * 127.5 + 127.5, 'water.jpg', 92)
# neighbouring buildings: 4x4 windows per tile, plus which windows are lit at dusk
f = mix((196, 188, 175), (222, 215, 203), .5 + noise(N, 1.3, 15) * .2); e = np.zeros_like(f); r = np.random.default_rng(16)
for j in range(4):
    for i in range(4):
        x, y = i * 128 + 26, j * 128 + 30
        f[y:y+70, x:x+76] = np.linspace(95, 60, 70)[:, None, None] * np.array([.85, 1, 1.08]); f[y+70:y+78, x-6:x+82] = (232, 228, 220); f[y:y+70, x+36:x+40] = (205, 200, 192)
        if r.random() < .4: e[y:y+70, x:x+76] = np.array([255, 190, 110]) * r.uniform(.45, 1)
save(f, 'facade.jpg'); save(e, 'facade-lit.jpg')
# a clump of leaves, cut out
im = Image.new('RGBA', (512, 512), (70, 96, 44, 0)); r = np.random.default_rng(17)
for _ in range(330):
    a = r.uniform(0, 6.28); d = 205 * r.random() ** .55; cx, cy = 256 + np.cos(a) * d, 256 + np.sin(a) * d
    l, wd = r.uniform(26, 46), r.uniform(9, 16); k = r.uniform(.62, 1.15) * (1.08 - .3 * (cy / 512)); c = tuple(int(min(255, z * k)) for z in (94, 124, 54)) + (255,)
    t = Image.new('RGBA', (100, 100), c[:3] + (0,)); ImageDraw.Draw(t).ellipse((50 - l, 50 - wd, 50 + l, 50 + wd), fill=c)
    t = t.rotate(r.uniform(0, 360)); im.alpha_composite(t, (int(np.clip(cx - 50, 0, 412)), int(np.clip(cy - 50, 0, 412))))
A = np.array(im); A[A[..., 3] == 0, :3] = (74, 100, 46); Image.fromarray(A).resize((256, 256), Image.LANCZOS).save(OUT + 'leaves.webp', quality=88)
# palm frond, cut out (leaflets along a spine)
im = Image.new('RGBA', (512, 160), (88, 112, 52, 0)); d = ImageDraw.Draw(im)
for i in range(64):
    x = 14 + i * 7.4; ln = 74 * np.sin(np.pi * (i + 4) / 72) ** .6; k = .75 + .35 * ((i * 7) % 5) / 5
    for s in (-1, 1): d.polygon([(x, 80), (x + 7, 80), (x + 44, 80 + s * ln)], fill=tuple(int(z * k * (1 if s < 0 else .85)) for z in (110, 138, 62)) + (255,))
d.line((0, 80, 500, 80), fill=(122, 130, 70, 255), width=5)
A = np.array(im); A[A[..., 3] == 0, :3] = (88, 112, 52); Image.fromarray(A).save(OUT + 'frond.webp', quality=88)
# a second, modern style of neighbouring building: long glass bands
f = mix((214, 210, 203), (232, 229, 223), .5 + noise(N, 1.3, 25) * .2); e = np.zeros_like(f); r = np.random.default_rng(26)
for j in range(4):
    y = j * 128 + 34; f[y:y+64] = np.linspace(120, 72, 64)[:, None, None] * np.array([.82, .98, 1.08])
    for i in range(8):
        f[y:y+64, i*64:i*64+4] = (88, 92, 94)
        if r.random() < .4: e[y:y+64, i*64+4:i*64+64] = np.array([255, 196, 120]) * r.uniform(.4, 1)
    f[y+64:y+72] = (196, 192, 185)
save(f, 'facade2.jpg'); save(e, 'facade2-lit.jpg')
# soft clouds, read by the sky
save(np.repeat((128 + noise(N, 1.6, 31) * 34)[..., None], 3, 2), 'clouds.jpg', 80)
# small square pool tiles
t = np.random.default_rng(33).uniform(-.25, .25, (16, 16))[v // 32, u // 32]
s = mix((120, 196, 204), (176, 226, 228), .5 + t + noise(N, 1, 34) * .06); s *= np.where((u % 32 < 2) | (v % 32 < 2), 1.1, 1)[..., None]
save(s, 'tile.jpg')
# four rooms, seen through the closed windows
W, H = 1024, 128; a = np.zeros((H, W, 3)); gy, gx = np.mgrid[0:H, 0:256]
for k, wall in enumerate([(214, 200, 178), (190, 180, 166), (203, 206, 198), (120, 112, 104)]):
    lx = [60, 190, 128, 200][k]; glow = np.exp(-(((gx - lx) / 70.) ** 2 + ((gy - 44) / 46.) ** 2))
    c = np.array(wall) * (.42 + .75 * glow)[..., None]; c[:8] *= .75; c[112:] = np.array((120, 88, 60)) * (.5 + .4 * glow[112:, :, None])
    im = Image.fromarray(np.clip(c, 0, 255).astype('uint8')); d = ImageDraw.Draw(im)
    if k == 0: d.rectangle((120, 30, 176, 66), fill=(70, 88, 92), outline=(240, 236, 226), width=3); d.rectangle((96, 86, 208, 116), fill=(84, 108, 104))
    if k == 1: d.rectangle((24, 20, 92, 116), fill=(110, 78, 52)); [d.rectangle((30, 28 + 22 * n, 86, 42 + 22 * n), fill=(160, 130, 100)) for n in range(4)]; d.rectangle((120, 92, 236, 118), fill=(196, 184, 164))
    if k == 2: d.rectangle((40, 78, 210, 118), fill=(226, 220, 210)); d.rectangle((40, 60, 210, 80), fill=(134, 96, 66)); d.rectangle((95, 22, 155, 48), fill=(160, 120, 90))
    if k == 3: d.rectangle((30, 50, 110, 92), fill=(26, 30, 34))
    if k != 3: d.polygon([(lx - 12, 40), (lx + 12, 40), (lx + 8, 22), (lx - 8, 22)], fill=(255, 240, 205)); d.line((lx, 40, lx, 112), fill=(60, 50, 44), width=2)
    a[:, k * 256:(k + 1) * 256] = np.array(im)
save(a, 'rooms.jpg')
