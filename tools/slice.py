# 스프라이트 시트 한 장 → 배경을 지운 조각들 → assets/sprites.png + js/atlas.js
import cv2, numpy as np, json, sys, re
src = sys.argv[1]
im = cv2.imread(src); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
mn = im.min(axis=2).astype(int); mx = im.max(axis=2).astype(int)
bg = (mn > 196) & ((mx - mn) < 34)          # 모눈종이 바탕
fg = (~bg).astype(np.uint8)
S = W / 1659.0
SEC = {  # 이름: (x0,y0,x1,y1) 보이는 그림 기준(1659 폭)
 'c': (40, 225, 1615, 662), 'j': (40, 775, 1615, 1190), 'm': (40, 1300, 1615, 1680),
 'u': (40, 1790, 808, 2168), 'k': (852, 1790, 1615, 2168) }
out = {}
dbg = im.copy()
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
    # 줄로 묶기
    boxes.sort(key=lambda b: b[1] + b[3] / 2)
    rows = []
    for b in boxes:
        cy = b[1] + b[3] / 2
        if rows and abs(rows[-1][-1][1] + rows[-1][-1][3] / 2 - cy) < 55: rows[-1].append(b)
        else: rows.append([b])
    k = 0
    for r, row in enumerate(rows):
        row.sort(key=lambda b: b[0])
        for b in row:
            k += 1; out['%s%02d' % (key, k)] = b
            cv2.rectangle(dbg, (b[0], b[1]), (b[0] + b[2], b[1] + b[3]), (0, 0, 255), 2)
            cv2.putText(dbg, '%s%d' % (key, k), (b[0], b[1] + 14), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 0, 0), 2)
    print(key, [len(r) for r in rows], k)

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
tiles = {}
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
    tiles[name] = np.dstack([crop, a])

# ── 달리기 컷 시트: 줄마다 같은 틀로 잘라야 컷끼리 흔들리지 않는다 ──
def cut_cell(rim, rbg, x0, y0, x1, y1):
    crop = rim[y0:y1, x0:x1]; b = rbg[y0:y1, x0:x1]
    hh, ww = b.shape; ff = np.zeros((hh + 2, ww + 2), np.uint8); canvas = (b * 255).copy()
    for sx in range(0, ww, 2):
        for sy in (0, hh - 1):
            if canvas[sy, sx] == 255: cv2.floodFill(canvas, ff, (sx, sy), 128)
    for sy in range(0, hh, 2):
        for sx in (0, ww - 1):
            if canvas[sy, sx] == 255: cv2.floodFill(canvas, ff, (sx, sy), 128)
    a = np.where(canvas == 128, 0, 255).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # 부스러기(먼지·반짝이·칸 테두리) 지우기: 가장 큰 덩어리와 그만큼 큰 것만 남긴다
    n, lab, stt, _ = cv2.connectedComponentsWithStats((a > 0).astype(np.uint8))
    if n > 1:
        big = 1 + int(np.argmax(stt[1:, 4])); keep = np.zeros_like(a)
        for i in range(1, n):
            if i == big or stt[i, 4] > 0.12 * stt[big, 4]: keep[lab == i] = 255
        a = cv2.bitwise_and(a, keep)
    return crop, cv2.GaussianBlur(a, (3, 3), 0)

def cut_sheet(path, rows, ncol, X0, CW, ys, IN, tag):
    """rows: 줄마다 붙일 이름(r01…), ys: 줄마다 (위, 아래). 앞 8칸 = f1~f8, 그 뒤 = s1~"""
    rim = cv2.imread(path)
    rmn = rim.min(axis=2).astype(int); rmx = rim.max(axis=2).astype(int)
    rbg = ((rmn > 190) & ((rmx - rmn) < 40)).astype(np.uint8)
    for rid, (ya0, ya1) in zip(rows, ys):
        cells = [cut_cell(rim, rbg, int(X0 + c * CW) + IN, ya0 + IN, int(X0 + (c + 1) * CW) - IN, ya1 - IN) for c in range(ncol)]
        ys_ = [np.where(a > 20)[0] for _, a in cells]; xs_ = [np.where(a > 20)[1] for _, a in cells]
        ya, yb = min(y.min() for y in ys_), max(y.max() for y in ys_) + 1
        xa, xb = min(x.min() for x in xs_), max(x.max() for x in xs_) + 1
        for c, (crop, a) in enumerate(cells):
            name = rid + ('f%d' % (c + 1) if c < 8 else 's%d' % (c - 7))
            tiles[name] = np.dstack([crop[ya:yb, xa:xb], a[ya:yb, xa:xb]])
        print(tag, rid, 'ok')

# ① 1차 달리기 시트(16명 × 8컷, 2026-12-17 오후)
if len(sys.argv) > 2:
    rs = 1752 / 1659.0
    cut_sheet(sys.argv[2], ['r%02d' % (r + 1) for r in range(16)], 8, 262 * rs, 170.3 * rs,
              [(int((161 + r * 126.65) * rs), int((161 + (r + 1) * 126.65) * rs)) for r in range(16)], int(7 * rs), 'sheet2')
# ② 2차 달리기+슬라이드 시트(10명 × 달리기 8 + 슬라이드 4, 2026-12-17 밤) — 같은 친구는 이 그림으로 덮어쓴다
if len(sys.argv) > 3:
    cut_sheet(sys.argv[3], ['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07', 'r09', 'r10', 'r14'], 12, 37, 139.9,
              [(244 + k * 210, 408 + k * 210) for k in range(10)], 6, 'sheet3')
# ── 걸음 짝: 달리기 8컷 가운데 '다리는 가장 다르고 몸은 가장 같은' 두 컷 ──
# AI 가 그린 8컷은 다리가 거의 안 바뀌고 얼굴·팔이 제멋대로 바뀌어서 차례로 넘기면 떨려 보인다.
# 그래서 게임은 이 두 컷만 발 디딜 때 번갈아 쓰고, 몸 튀기기·눌림·먼지로 달리는 느낌을 낸다(run.js).
import itertools
STEP = {}
for rid in sorted({k[:3] for k in tiles if re.match(r'r\d\df1$', k)}):
    fr = []
    for f in range(1, 9):
        t = tiles['%sf%d' % (rid, f)].astype(float); al = t[:, :, 3] / 255.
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

# 선반 채우기
AW = 2048; x = y = rowh = 0; pos = {}
for name in sorted(tiles, key=lambda n: (-tiles[n].shape[0], n)):
    h, w = tiles[name].shape[:2]
    if x + w + 2 > AW: x = 0; y += rowh + 2; rowh = 0
    pos[name] = [x, y, w, h]; x += w + 2; rowh = max(rowh, h)
AH = y + rowh
atlas = np.zeros((AH, AW, 4), np.uint8)
for name, (x, y, w, h) in pos.items(): atlas[y:y + h, x:x + w] = tiles[name]
cv2.imwrite('assets/sprites.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 92])
open('js/atlas.js', 'w').write('// tools/slice.py 가 만든 파일 — 손으로 고치지 않는다\nexport const AW = %d, AH = %d;\nexport const STEP = ' % (AW, AH) + json.dumps(STEP, separators=(',', ':')) + ';\nexport const ATLAS = ' + json.dumps(dict(sorted(pos.items())), separators=(',', ':')) + ';\n')
# 확인용: 어두운 바탕에 올려 보기
chk = np.zeros((AH, AW, 3), np.uint8); chk[:] = (90, 60, 40)
al = atlas[:, :, 3:4] / 255.0; chk = (chk * (1 - al) + atlas[:, :, :3] * al).astype(np.uint8)
for name, (x, y, w, h) in pos.items(): cv2.putText(chk, name, (x + 2, y + 12), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)
cv2.imwrite('_work/chk.jpg', chk); print(len(pos), atlas.shape)
open('js/atlas.js', 'w').write('// tools/slice.py 가 만든 파일 — 손으로 고치지 않는다\nexport const AW = %d, AH = %d;\nexport const STEP = ' % (AW, AH) + json.dumps(STEP, separators=(',', ':')) + ';\nexport const ATLAS = ' + json.dumps(dict(sorted(pos.items())), separators=(',', ':')) + ';\n')

