# 스프라이트 시트들 → 배경을 지운 조각들 → assets/*.webp (여러 장) + js/atlas.js
#
#   python3 tools/slice.py 모음시트.png 1차달리기.png 2차달리기·슬라이드.png 3차(계열 18명).png
#
# - 모음 시트(젤리·맵·강화·의상·서 있는 캐릭터)는 원래 크기 그대로 → 0번 장(assets/sprites.webp)
# - 달리기·슬라이드 컷은 화질을 올린다: 칸마다 EDSR ×2(초해상도, tools/upscale.py, _work/sr 에 캐시)
#   → 테두리 흰 번짐 빼기(배경색을 덜어 내는 '색 되돌리기') → 줄마다 같은 틀로 자르기 → 1번 장부터(assets/chars1.webp…)
# - 같은 친구가 여러 시트에 있으면 뒤 시트 그림이 이긴다(쓰지 않는 줄은 아예 자르지 않는다 = 시간 절약)
import cv2, numpy as np, json, sys, re, os, itertools
sys.path.insert(0, os.path.dirname(__file__))
from upscale import upscale_many

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = lambda p: os.path.join(ROOT, p)

# ───────── ① 모음 시트 ─────────
src = sys.argv[1]
im = cv2.imread(src); H, W = im.shape[:2]
mn = im.min(axis=2).astype(int); mx = im.max(axis=2).astype(int)
bg = (mn > 196) & ((mx - mn) < 34)          # 모눈종이 바탕
fg = (~bg).astype(np.uint8)
S = W / 1659.0
SEC = {  # 이름: (x0,y0,x1,y1) 보이는 그림 기준(1659 폭)
 'c': (40, 225, 1615, 662), 'j': (40, 775, 1615, 1190), 'm': (40, 1300, 1615, 1680),
 'u': (40, 1790, 808, 2168), 'k': (852, 1790, 1615, 2168) }
out = {}
for key, (x0, y0, x1, y1) in SEC.items():
    x0, y0, x1, y1 = [int(v * S) for v in (x0, y0, x1, y1)]
    m = fg[y0:y1, x0:x1].copy()
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    md = cv2.dilate(m, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(md)
    boxes = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if w < 30 or h < 30 or w > 420 or h > 300: continue
        boxes.append([x + x0, y + y0, w, h])
    boxes.sort(key=lambda b: b[1] + b[3] / 2)
    rows = []
    for b in boxes:
        cy = b[1] + b[3] / 2
        if rows and abs(rows[-1][-1][1] + rows[-1][-1][3] / 2 - cy) < 55: rows[-1].append(b)
        else: rows.append([b])
    k = 0
    for row in rows:
        row.sort(key=lambda b: b[0])
        for b in row:
            k += 1; out['%s%02d' % (key, k)] = b
out = {k: [int(v) for v in b] for k, b in out.items()}
# 손으로 바로잡기: 붙어 버린 조각 나누기, 흰 조각 넓히기
x, y, w, h = out['c01']; half = w // 2
chars = [[x, y, half, h], [x + half, y, w - half, h]] + [out['c%02d' % i] for i in range(2, 35)]
for i, b in enumerate(chars): out['c%02d' % (i + 1)] = b
a, b = out['k03'], out['k05']; out['k04'] = [a[0] + a[2] + 8, a[1], b[0] - a[0] - a[2] - 16, a[3]]
a, b = out['k30'], out['k31']; x0 = min(a[0], b[0]); y0 = min(a[1], b[1])
out['k30'] = [x0 - 6, y0, max(a[0] + a[2], b[0] + b[2]) - x0 + 6, max(a[1] + a[3], b[1] + b[3]) - y0]
out['k31'] = out.pop('k32'); out['k32'] = out.pop('k33')
FULL = {'m18', 'm19', 'm28', 'm29', 'm30', 'm31'}      # 배경 그림은 통째로
base = {}
for name, (x, y, w, h) in out.items():
    p = 3
    x0, y0, x1, y1 = max(0, x - p), max(0, y - p), min(W, x + w + p), min(H, y + h + p)
    crop = im[y0:y1, x0:x1]
    if name in FULL:
        crop = crop[8:-8, 8:-8]; a = np.full(crop.shape[:2], 255, np.uint8)
    else:
        b = bg[y0:y1, x0:x1].astype(np.uint8)
        hh, ww = b.shape
        ff = np.zeros((hh + 2, ww + 2), np.uint8); canvas = (b * 255).copy()
        for sx in range(ww):
            for sy in (0, hh - 1):
                if canvas[sy, sx] == 255: cv2.floodFill(canvas, ff, (sx, sy), 128)
        for sy in range(hh):
            for sx in (0, ww - 1):
                if canvas[sy, sx] == 255: cv2.floodFill(canvas, ff, (sx, sy), 128)
        a = np.where(canvas == 128, 0, 255).astype(np.uint8)
        a = cv2.erode(a, np.ones((2, 2), np.uint8)); a = cv2.GaussianBlur(a, (3, 3), 0)
        ys, xs = np.where(a > 20)
        if len(xs): crop = crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    base[name] = np.dstack([crop, a])

# ───────── ② 달리기·슬라이드 컷 ─────────
def matte(c):
    """크게 키운 칸 하나 → BGRA. 바탕(밝고 색이 옅은 곳)을 테두리에서부터 채워 지우고,
    가장자리 반투명 칸은 바탕색을 덜어 내 원래 색으로 되돌린다(흰 테두리 번짐 없애기)."""
    f = c.astype(np.float32)
    edge = np.concatenate([f[0], f[-1], f[:, 0], f[:, -1]])
    bgc = np.median(edge, axis=0)
    cmn = c.min(axis=2).astype(int); cmx = c.max(axis=2).astype(int)
    bgl = ((cmn > 186) & ((cmx - cmn) < 40)).astype(np.uint8)          # 바탕·그림자·옅은 칸선
    n, lab = cv2.connectedComponents(bgl, connectivity=4)
    touch = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(touch)) & (bgl > 0)
    fgm = (~outside).astype(np.uint8)
    fgm = cv2.morphologyEx(fgm, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    # 부스러기(먼지·반짝이·칸 테두리) 지우기: 가장 큰 덩어리와 그만큼 큰 것만
    n, lab2, st, _ = cv2.connectedComponentsWithStats(fgm)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, 4]))
        keep = np.zeros_like(fgm)
        for i in range(1, n):
            if i == big or st[i, 4] > 0.08 * st[big, 4]: keep[lab2 == i] = 1
        fgm = keep
    a = fgm.astype(np.float32)
    band = (cv2.dilate(fgm, np.ones((5, 5), np.uint8)) > 0) & (fgm == 0)
    dist = np.abs(f - bgc).max(axis=2)
    a[band] = np.clip(dist[band] / 70.0, 0, 1)
    a = cv2.GaussianBlur(a, (3, 3), 0) * np.maximum(a, (fgm > 0).astype(np.float32))
    m = (a > 0.02) & (a < 0.995)
    col = f.copy()
    col[m] = np.clip((f[m] - (1 - a[m])[:, None] * bgc) / a[m][:, None], 0, 255)
    return np.dstack([col.astype(np.uint8), (a * 255).astype(np.uint8)])

SHEETS = []   # (경로, [줄 이름 또는 None], 칸 경계 xs, 줄 ys, 안쪽 여백)
rs = 1752 / 1659.0
if len(sys.argv) > 2:   # 1차 달리기 시트(16명 × 달리기 8, 2026-12-17 오후)
    SHEETS.append((sys.argv[2], ['r%02d' % (r + 1) for r in range(16)],
                   [262 * rs + c * 170.3 * rs for c in range(9)],
                   [(int((161 + r * 126.65) * rs), int((161 + (r + 1) * 126.65) * rs)) for r in range(16)], int(7 * rs)))
if len(sys.argv) > 3:   # 2차(10명 × 달리기 8 + 슬라이드 4, 2026-12-17 밤)
    SHEETS.append((sys.argv[3], ['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07', 'r09', 'r10', 'r14'],
                   [37 + 139.9 * c for c in range(13)], [(244 + k * 210, 408 + k * 210) for k in range(10)], 6))
if len(sys.argv) > 4:   # 3차(계열 18명 × 달리기 8 + 슬라이드 4, 2026-12-17 밤) — 계열: 수인·자연·원소·음식·판타지
    SHEETS.append((sys.argv[4],
                   ['r14', 'r17', 'r18', 'r19', 'r20', 'r21', 'r16', 'r22', 'r10', 'r11', 'r23', 'r12', 'r24', 'r25', 'r26', 'r27', 'r01', 'r05'],
                   [215 + 122.875 * c for c in range(9)] + [1198 + 129.25 * c for c in range(1, 5)],
                   [(197, 307), (308, 417), (419, 528), (529, 638), (640, 748), (775, 891), (893, 1002), (1003, 1111),
                    (1138, 1255), (1256, 1365), (1366, 1475), (1477, 1586), (1587, 1695), (1722, 1838), (1840, 1949), (1950, 2059),
                    (2085, 2202), (2204, 2313)], 5))
# 뒤 시트가 이기도록: 줄마다 마지막으로 나온 시트만 자른다
last = {}
for si, (_, rows, _, _, _) in enumerate(SHEETS):
    for rid in rows:
        if rid: last[rid] = si
jobs = []   # (rid, si, 칸 그림들)
for si, (path, rows, xs, ys, IN) in enumerate(SHEETS):
    sh = cv2.imread(path)
    for rid, (y0, y1) in zip(rows, ys):
        if not rid or last[rid] != si: continue
        cells = [sh[y0 + IN:y1 - IN, int(xs[c]) + IN:int(xs[c + 1]) - IN].copy() for c in range(len(xs) - 1)]
        jobs.append((rid, si, cells))
print('자를 줄', len(jobs), '칸', sum(len(c) for _, _, c in jobs))
ups = upscale_many([c for _, _, cs in jobs for c in cs], os.path.join(ROOT, '_work', 'sr'))
TARGET = 240        # 달리기 컷 한 줄의 키(px) — 아이패드(화면 배율 2)에서 104px 로 그릴 때 또렷하게
frames = {}
k = 0
for rid, si, cells in jobs:
    mt = [matte(ups[k + i]) for i in range(len(cells))]; k += len(cells)
    ys_ = [np.where(t[:, :, 3] > 20)[0] for t in mt]; xs_ = [np.where(t[:, :, 3] > 20)[1] for t in mt]
    ya, yb = min(y.min() for y in ys_), max(y.max() for y in ys_) + 1
    xa, xb = min(x.min() for x in xs_), max(x.max() for x in xs_) + 1
    sc = min(1.0, TARGET / (yb - ya))
    for c, t in enumerate(mt):
        t = t[ya:yb, xa:xb]
        if sc < 1: t = cv2.resize(t, (max(1, round(t.shape[1] * sc)), max(1, round(t.shape[0] * sc))), interpolation=cv2.INTER_AREA)
        frames[rid + ('f%d' % (c + 1) if c < 8 else 's%d' % (c - 7))] = t
    print('컷', rid, 'sheet', si + 2, (yb - ya), '→', round((yb - ya) * sc))

# ── 걸음 짝: 달리기 8컷 가운데 '다리는 가장 다르고 몸은 가장 같은' 두 컷 ──
# AI 가 그린 8컷은 다리가 거의 안 바뀌고 얼굴·팔이 제멋대로 바뀌어서 차례로 넘기면 떨려 보인다.
# 그래서 게임은 이 두 컷만 발 디딜 때 번갈아 쓰고, 몸 튀기기·눌림·먼지로 달리는 느낌을 낸다(run.js).
STEP = {}
for rid in sorted({k[:3] for k in frames if re.match(r'r\d\df1$', k)}):
    fr = []
    for f in range(1, 9):
        t = frames['%sf%d' % (rid, f)].astype(float); al = t[:, :, 3] / 255.
        g = cv2.cvtColor(t[:, :, :3].astype(np.uint8), cv2.COLOR_BGR2GRAY) * al + 255 * (1 - al)
        fr.append((g, al))
    hh = min(x[0].shape[0] for x in fr); ww = min(x[0].shape[1] for x in fr); cut = int(hh * 0.6)
    fr = [(g[:hh, :ww], al[:hh, :ww]) for g, al in fr]
    best = None
    for i, j in itertools.combinations(range(8), 2):
        legs = np.abs(fr[i][1][cut:] - fr[j][1][cut:]).mean() * 100
        body = np.abs(fr[i][0][:cut] - fr[j][0][:cut]).mean()
        sc = legs - body / 6
        if best is None or sc > best[0]: best = (sc, i + 1, j + 1)
    STEP[rid] = [best[1], best[2]]
print('걸음 짝', STEP)

# ───────── ③ 여러 장에 담기(한 장 2048×2048 까지 — 아이패드가 큰 그림을 줄여 버리지 않게) ─────────
def pack(tiles, page0, maxh=2048):
    pages = []; pos = {}
    cur = None
    for name in sorted(tiles, key=lambda n: (-tiles[n].shape[0], n)):
        h, w = tiles[name].shape[:2]
        if cur is None or (cur['x'] + w + 2 > 2048 and cur['y'] + cur['rh'] + 2 + h > maxh):
            cur = {'x': 0, 'y': 0, 'rh': 0, 'items': []}; pages.append(cur)
        if cur['x'] + w + 2 > 2048: cur['x'] = 0; cur['y'] += cur['rh'] + 2; cur['rh'] = 0
        pos[name] = [cur['x'], cur['y'], w, h, page0 + len(pages) - 1]
        cur['items'].append(name); cur['x'] += w + 2; cur['rh'] = max(cur['rh'], h)
    imgs = []
    for pg in pages:
        ph = max(pos[n][1] + pos[n][3] for n in pg['items'])
        a = np.zeros((ph, 2048, 4), np.uint8)
        for n in pg['items']:
            x, y, w, h, _ = pos[n]; a[y:y + h, x:x + w] = tiles[n]
        imgs.append(a)
    return pos, imgs

pos0, img0 = pack(base, 0, maxh=4096)
pos1, img1 = pack(frames, 1)
PAGES, SIZES = [], []
for i, a in enumerate(img0 + img1):
    name = 'assets/sprites.webp' if i == 0 else 'assets/chars%d.webp' % i
    cv2.imwrite(OUT(name), a, [cv2.IMWRITE_WEBP_QUALITY, 90])
    PAGES.append(name); SIZES.append([a.shape[1], a.shape[0]])
    print(name, a.shape, os.path.getsize(OUT(name)) // 1024, 'KB')
for f in os.listdir(OUT('assets')):          # 예전에 만든 남는 장 지우기
    if re.match(r'chars\d+\.webp$', f) and 'assets/' + f not in PAGES: os.remove(OUT('assets/' + f))
ALL = dict(sorted({**pos0, **pos1}.items()))
open(OUT('js/atlas.js'), 'w').write(
    '// tools/slice.py 가 만든 파일 — 손으로 고치지 않는다\n'
    '// ATLAS[이름] = [x, y, 너비, 높이, 장 번호]. 장 = PAGES[장 번호] 그림(크기 SIZES)\n'
    'export const PAGES = ' + json.dumps(PAGES) + ';\n'
    'export const SIZES = ' + json.dumps(SIZES) + ';\n'
    'export const STEP = ' + json.dumps(STEP, separators=(',', ':')) + ';\n'
    'export const ATLAS = ' + json.dumps(ALL, separators=(',', ':')) + ';\n')
print('조각', len(ALL))
