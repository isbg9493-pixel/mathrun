"""관절 시트(#01~#50, 같은 틀) → 부위 그림 자르기 + 관절 자리 찾기 + 한 장으로 담기.
  python3 tools/rig_cut.py            (_work/rig/NN.png 를 모두 읽음)
→ assets/rig/rigN.webp (여러 장) + js/rigs.js (부위 좌표·관절 자리)
시트 틀이 모두 같아서 부위는 '자리'로 찾는다: 부위 판의 덩어리마다 가운데가 가장 가까운 자리에 넣는다.
다리는 시트의 '허벅지/종아리'가 둘 다 다리 통째라서, 곧은 쪽(종아리 자리) 다리를 무릎에서 나눠 허벅지·종아리로 쓴다."""
import sys, os, glob, json, cv2, numpy as np
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SC = 0.45                     # 시트 1752px → 게임 그림 배율
TARGET_PAGE = 2048
EYE_FIX = {'36': 0.6}   # 눈을 못 찾는 그림(까마귀: 보라색 눈, 반짝이 없음)
SHX = 0.62   # 몸통 그림에서 눈 아래에 올 가로 자리(앞 어깨 쪽)
TN = 0.12   # 몸통 목: 어깨선(sh)과 몸통 위 12% 중 낮은 곳 — 머리의 잘린 목이 몸통의 목 밑동을 덮도록
BACK = {'16'}   # 꼬리 자리에 '등 가시'가 그려진 시트(고슴도치) → 꼬리 대신 몸통 등에 붙인다   # 머리 목뼈 가로 위치(머리 폭 비율)·턱에서 올림·몸통 목 높이

def mask(im):
    """바탕(종이·격자) = 밝고 색이 거의 없는 곳 중 바깥과 이어진 곳. 나머지가 그림.
    흰 털·흰 옷이 종이와 비슷해도 테두리 선(조금 두껍게 본)에 막혀 바깥과 안 이어지므로 그림으로 남는다."""
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.int16)
    L = lab[..., 0]; A = lab[..., 1] - 128; B = lab[..., 2] - 128; ch = np.hypot(A, B)
    bglike = (L > 185) & (ch < 14) & (B < 3)      # 종이는 살짝 푸르다(흰 털·흰 옷은 따뜻한 흰색)
    wall = ndi.binary_dilation(~bglike, iterations=4)          # 선의 작은 틈을 막음
    lb, n = ndi.label(~wall)
    edge = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]]))) - {0}
    bg = np.isin(lb, list(edge))
    bg = ndi.binary_dilation(bg, iterations=4) & bglike        # 막느라 줄어든 만큼 되돌림
    fg = ~bg
    fg = ndi.binary_opening(fg, iterations=2)
    return fg

def paperlike(im):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.int16)
    L = lab[..., 0]; A = lab[..., 1] - 128; B = lab[..., 2] - 128
    return (L > 185) & (np.hypot(A, B) < 14) & (B < 3)

def comps(im, x0, y0, x1, y1):
    sub = im[y0:y1, x0:x1]; m = mask(sub); pl = paperlike(sub); lb, n = ndi.label(m); out = []
    for i, sl in enumerate(ndi.find_objects(lb), 1):
        ys, xs = sl; a = int((lb[sl] == i).sum()); h = ys.stop - ys.start
        if a < 500 or (h < 46 and a < 3500): continue          # 글자(이름표)는 버림
        if h < 52 and pl[sl][lb[sl] == i].mean() > 0.25: continue   # 글자 한 줄: 낮고, 글자 사이 종이가 많음
        out.append(dict(m=(lb == i), x0=x0, y0=y0, cx=x0 + (xs.start + xs.stop) / 2, cy=y0 + (ys.start + ys.stop) / 2, a=a))
    return out

SLOTS = {   # 부위 자리(시트 좌표, 가운데)
    'head': (531, 1362), 'torso': (485, 1678), 'scarf': (708, 1652), 'pelvis': (524, 1889), 'tail': (290, 1885),
    'fua': (1140, 1268), 'fla': (1330, 1290), 'fhand': (1436, 1383), 'fleg': (1318, 1517),
    'bua': (1140, 1864), 'bla': (1335, 1890), 'bhand': (1457, 1979), 'bleg': (1318, 2113),
}
SKIP = {'thighF': (1115, 1514), 'thighB': (1118, 2108), 'weapon': (704, 1932), 'extra': (330, 1545), 'tip': (370, 2070)}

def rgba(im, c):
    m = c['m']; ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    sub = im[c['y0'] + y0:c['y0'] + y1, c['x0'] + x0:c['x0'] + x1]
    al = (m[y0:y1, x0:x1] * 255).astype(np.uint8)
    al = cv2.GaussianBlur(al, (3, 3), 0)           # 가장자리 부드럽게
    out = np.dstack([sub, al]); out[al == 0] = 0
    return out

def cut(path):
    im = cv2.imread(path)
    cs = comps(im, 48, 1075, 1700, 2285)
    allslots = {**SLOTS, **SKIP}; got = {}
    for c in cs:
        k = min(allslots, key=lambda s: (allslots[s][0] - c['cx']) ** 2 + (allslots[s][1] - c['cy']) ** 2)
        d = ((allslots[k][0] - c['cx']) ** 2 + (allslots[k][1] - c['cy']) ** 2) ** 0.5
        if d > 190: continue
        if k not in got or got[k]['a'] < c['a']: got[k] = c
    # 몸통과 골반이 (가방 끈 등으로) 붙어 한 덩어리면 시트의 골반 높이에서 가른다
    if 'pelvis' not in got and 'torso' in got:
        t = got['torso']; yy = np.arange(t['m'].shape[0])[:, None] + t['y0']
        got['pelvis'] = dict(t, m=t['m'] & (yy >= 1800)); got['torso'] = dict(t, m=t['m'] & (yy < 1800))
    # 머리·몸통·골반: 흰 얼굴·흰 배가 잘린 목으로 바탕과 이어져 지워지는 일이 있어(펭귄 얼굴) 구멍을 메운다
    for k in ('head', 'torso', 'pelvis'):
        if k in got:
            m = got[k]['m']; mm = ndi.binary_fill_holes(m)
            if k == 'head':   # 머리 아래(잘린 목)는 선이 없어 흰 얼굴이 아래로 새어 나감 → 목 아래 몇 줄을 가로로 메우고 다시 구멍 메우기
                ys = np.nonzero(mm.any(1))[0]
                if len(ys):
                    y0, y1 = ys[0], ys[-1]; hh = y1 - y0
                    sealed = mm.copy()
                    for y in range(int(y1 - hh * 0.06), y1 + 1):
                        xs = np.nonzero(mm[y])[0]
                        if len(xs): sealed[y, xs[0]:xs[-1] + 1] = True
                    add = ndi.binary_fill_holes(sealed) & ~mm
                    lb2, n2 = ndi.label(add); area = mm.sum()
                    for j in range(1, n2 + 1):     # 넓은 덩어리(흰 얼굴)만 살리고, 막느라 생긴 가는 줄은 버림
                        cm = lb2 == j
                        if cm.sum() > area * 0.03: mm |= cm
            got[k] = dict(got[k], m=mm)
    parts = {k: rgba(im, got[k]) for k in SLOTS if k in got}
    # 무기가 다리에 붙어 한 덩어리가 된 시트(예: 활) → 그 다리는 버리고 옆의 다른 다리 그림을 씀
    for leg, alt in (('fleg', 'bleg'), ('bleg', 'fleg')):
        a = parts.get(leg)
        if (a is None or a.shape[1] > a.shape[0] * 0.8) and alt in parts: parts[leg] = parts[alt].copy()
    # 무기가 앞다리·앞팔에 붙어 덩어리가 뒷쪽 짝보다 훨씬 크면(예: 스라소니의 활이 종아리·손과 한 덩어리) 뒷쪽 짝을 빌림
    def big(a, b): return (a[..., 3] > 128).sum() > (b[..., 3] > 128).sum() * 1.6 or a.shape[0] > b.shape[0] * 1.35
    for f, b in (('fleg', 'bleg'), ('fla', 'bla')):
        if f in parts and b in parts and big(parts[f], parts[b]):
            parts[f] = parts[b].copy()
            if f == 'fla' and 'bhand' in parts: parts['fhand'] = parts['bhand'].copy()
    # 손이 무기와 함께 다른 덩어리에 붙어 사라졌으면 뒷손(주먹)을 앞손으로
    if 'fhand' not in parts and 'bhand' in parts: parts['fhand'] = parts['bhand'].copy()
    # 아래팔이 손(무기)과 붙어 버렸으면 뒷팔 아래팔·뒷손을 빌려 씀
    if 'fla' not in parts and 'bla' in parts: parts['fla'] = parts['bla'].copy(); parts['fhand'] = parts['bhand'].copy()
    miss = [k for k in SLOTS if k not in parts]
    # 완성 그림(카드·슬라이드에 씀): 판에서 가장 큰 덩어리들
    ref = {}
    for nm, box in (('run', (48, 350, 870, 945)), ('slide', (880, 350, 1705, 945))):
        cc = [c for c in comps(im, *box) if c['a'] > 2500]
        if cc:
            big = max(c['a'] for c in cc); m = np.zeros_like(cc[0]['m'])
            for c in cc:
                if c['a'] > big * 0.04: m |= c['m']
            ref[nm] = rgba(im, dict(m=m, x0=box[0], y0=box[1]))
    return parts, ref, miss

def ends(a):
    """팔다리 그림의 두 끝(긴 축 방향 양 끝에서 두께의 절반만큼 안쪽) — (윗끝, 아랫끝)"""
    ys, xs = np.nonzero(a[..., 3] > 128); P = np.stack([xs, ys], 1).astype(float)
    mu = P.mean(0); u, s, vt = np.linalg.svd(P - mu, full_matrices=False); ax = vt[0]
    t = (P - mu) @ ax; perp = (P - mu) @ vt[1]
    half = np.percentile(np.abs(perp), 90) * 0.85
    e1 = mu + ax * (t.min() + half); e2 = mu + ax * (t.max() - half)
    return (e1, e2) if e1[1] < e2[1] else (e2, e1)

def split_leg(a):
    """다리 통째 → 허벅지·종아리. 무릎 = 키의 43% 줄. 무릎 둘레는 종아리 쪽에 둥글게 붙이고 허벅지는 조금 겹치게."""
    h, w = a.shape[:2]; cut = int(h * 0.43)
    row = np.nonzero(a[cut, :, 3] > 128)[0]; kx = (row.min() + row.max()) / 2 if len(row) else w / 2
    r = (row.max() - row.min()) / 2 if len(row) else w * 0.15
    yy, xx = np.mgrid[0:h, 0:w]; pad = (xx - kx) ** 2 + (yy - cut) ** 2 <= (r * 0.95) ** 2
    th = a.copy(); th[..., 3] = np.where((yy < cut + int(h * 0.05)) & ~pad, th[..., 3], 0)
    ca = a.copy(); ca[..., 3] = np.where((yy >= cut) | pad, ca[..., 3], 0)
    top = np.nonzero(a[:, :, 3].max(1) > 128)[0][0]
    trow = np.nonzero(a[top + int(h * 0.06), :, 3] > 128)[0]; hx = (trow.min() + trow.max()) / 2
    hip = (hx, top + int(h * 0.08))
    brow_y = int(h * 0.80); brow = np.nonzero(a[brow_y, :, 3] > 128)[0]
    ank = ((brow.min() + brow.max()) / 2 if len(brow) else kx, brow_y)
    return th, ca, hip, (kx, cut), ank

def bbox_alpha(a):
    ys, xs = np.nonzero(a[..., 3] > 0); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def rowmid(a, y):
    r = np.nonzero(a[int(y), :, 3] > 128)[0]; return (r.min() + r.max()) / 2 if len(r) else a.shape[1] / 2

def find_eye(hd):
    """머리 그림에서 눈 = 어두운 눈동자 안의 작은 하얀 반짝이(2026-12-20). 못 찾으면 None"""
    # 눈 = 하얀 반짝이(작고 아주 밝음)가 어두운 눈동자 안에 있는 곳
    al=hd[...,3]>128; h,w=al.shape
    L=cv2.cvtColor(np.ascontiguousarray(hd[...,:3]),cv2.COLOR_BGR2LAB)[...,0].astype(int)
    white=(L>225)&al
    lb,n=ndi.label(white); best=None
    for i,sl in enumerate(ndi.find_objects(lb),1):
        m=lb[sl]==i; a=m.sum(); ys,xs=sl
        if a<w*h*0.00008 or a>w*h*0.004: continue
        cx=(xs.start+xs.stop)/2; cy=(ys.start+ys.stop)/2
        if not(0.35*w<cx<0.92*w and 0.2*h<cy<0.8*h): continue
        r=int(max(ys.stop-ys.start,xs.stop-xs.start)*1.6)+4
        y0,y1,x0,x1=max(0,int(cy)-r),min(h,int(cy)+r),max(0,int(cx)-r),min(w,int(cx)+r)
        reg=L[y0:y1,x0:x1]; ok=al[y0:y1,x0:x1]&(reg<=225)
        if ok.sum()<20: continue
        darkfrac=(reg[ok]<90).mean()
        sc=darkfrac*np.sqrt(a)
        if darkfrac>0.35 and (best is None or sc>best[0]): best=(sc,cx,cy)
    return best

def head_neck(hd):
    """머리 그림의 '잘린 목' 자리 = 아래 가장자리가 평평하게 잘린 가장 긴 구간의 가운데(2026-12-20).
    시트 머리는 목 밑동이 수평으로 잘려 있다(토끼·스라소니·늑대·펭귄 모두). 가장 낮은 점(뒷머리 털·갈기)이나
    폭 비율로 잡으면 귀·갈기 때문에 목이 머리 뒤쪽에 꽂혀 얼굴이 앞으로 어긋나거나(토끼) 뒤로 넘어갔다(스라소니·늑대)."""
    al = hd[..., 3] > 128; h, w = al.shape
    bot = np.array([np.nonzero(al[:, x])[0][-1] if al[:, x].any() else -1 for x in range(w)])
    fill = al.sum(0); full = fill >= fill.max() * 0.6   # 머리 덩어리 아래(귀·코·긴 코끝 아래는 가늘다)
    tol = max(2, h * 0.012); best = None; x = 0
    while x < w:
        if bot[x] < 0: x += 1; continue
        x2 = x
        while x2 + 1 < w and bot[x2 + 1] >= 0 and abs(bot[x2 + 1] - bot[x]) <= tol: x2 += 1
        L = x2 - x + 1; cx = (x + x2) / 2
        # 너무 위(턱 밑 털 끝 등)·맨 왼쪽(뒷머리)·맨 오른쪽(코끝)은 빼고, 아래쪽 절반에 있는 평평한 구간만
        # 목은 머리 폭의 40~75% 사이에 있다: 그보다 뒤(왼쪽)는 뒷머리 털·갈기, 앞은 턱·주둥이 — 그 안에서 가장 낮은 평평한 곳
        if bot[x] > h * 0.6 and w * 0.4 < cx < w * 0.75 and full[x:x2 + 1].mean() > 0.7:
            # 잘린 목은 턱·주둥이 아래 평평한 곳보다 더 아래에 있다(캥거루는 주둥이 아래가 더 길고 평평했음) → 낮은 곳 먼저
            score = bot[x] + L * 0.15
            if L >= w * 0.05 and (best is None or score > best[0]): best = (score, cx, bot[x], L)
        x = x2 + 1
    if best is None or best[3] < w * 0.05:   # 평평한 목이 없으면(드묾) 예전처럼 머리 폭 42% · 가장 낮은 줄
        ys = np.nonzero(al.any(1))[0]; return (w * 0.42, ys[-1] - h * 0.05)
    return (best[1], best[2] - h * 0.02)

def torso_neck(to):
    """몸통 그림의 '목 밑동' = 위 가장자리가 평평하게 잘린 구간(2026-12-20). 그 가운데 x, 그리고 그 아래로 내려가며
    몸통 폭이 목 폭의 2.2배가 되는 줄(어깨선) = 머리의 잘린 목이 닿을 높이.
    맨 위 줄 가운데로 잡으면 화살통(스라소니)·옷깃 때문에 목이 옆으로 비켜 머리가 앞으로 떠 보였다(캥거루·스라소니)."""
    al = to[..., 3] > 128; h, w = al.shape
    top = np.array([np.nonzero(al[:, x])[0][0] if al[:, x].any() else h for x in range(w)])
    tol = max(2, h * 0.015); best = None; x = 0
    while x < w:
        if top[x] >= h: x += 1; continue
        x2 = x
        while x2 + 1 < w and top[x2 + 1] < h and abs(top[x2 + 1] - top[x]) <= tol: x2 += 1
        L = x2 - x + 1; cx = (x + x2) / 2
        if top[x] < h * 0.35 and w * 0.3 < cx < w * 0.85 and L > w * 0.08:
            score = L - top[x] * 0.3
            if best is None or score > best[0]: best = (score, cx, top[x], L)
        x = x2 + 1
    if best is None: return None
    _, cx, ty, L = best
    y = int(ty)
    while y < h * 0.5:
        r = np.nonzero(al[y])[0]
        if len(r) and r.max() - r.min() > L * 2.2: break
        y += 1
    return (cx, max(y, ty + h * 0.08))

def rig_points(P, no_now=''):
    """부위마다 관절(pivot)·끝(tip)·붙는 자리(at, 부모 그림 좌표) — 시트 좌표(배율 전)"""
    R = {}
    hd = P['head']; h, w = hd.shape[:2]
    # 머리 가로 자리 = 눈(2026-12-20, 광호 제안): 눈이 앞 어깨 바로 위에 오게 세운다. 목 자리(잘린 목)는 높이만 씀.
    # 잘린 목 가로로만 맞추면 갈기·불꽃(불사조)·주둥이(얼룩말) 모양에 따라 머리가 앞뒤로 쏠려 보였다
    nk = head_neck(hd); e = find_eye(hd); ex = e[1] / w if e else None
    if no_now in EYE_FIX: ex = EYE_FIX[no_now]
    if ex is None or not (0.4 <= ex <= 0.82): ex = 0.72      # 못 찾았거나 코·입을 잘못 잡았으면 보통 눈 자리
    R['head'] = dict(pivot=(w * ex, nk[1]))
    to = P['torso']; h, w = to.shape[:2]
    ty = np.nonzero(to[..., 3].max(1) > 128)[0][0]
    # 몸통 쪽 목: 몸통 그림 맨 위(목 밑동) 가운데에서 조금 아래 — 턱이 어깨선 바로 위에 오도록
    # 어깨선 = 위에서부터 몸통 폭이 가장 넓은 폭의 75%가 되는 첫 줄. 그 위(목 밑동·옷깃 구멍)는 머리가 덮어야
    # 해서, 턱을 어깨선에 맞춘다(토끼는 옷깃 구멍이 보여 머리가 떠 보였다). 적어도 TN 만큼은 내림
    wid = (to[..., 3] > 128).sum(1); sh = int(np.nonzero(wid >= wid.max() * 0.75)[0][0])
    neck = torso_neck(to) or (rowmid(to, ty + h * 0.06), max(ty + h * TN, sh))
    neck = (w * SHX, neck[1])   # 눈이 닿을 가로 자리 = 앞 어깨 쪽
    R['torso'] = dict(pivot=(rowmid(to, h * 0.9), h * 0.9), neck=neck, shF=(w * 0.68, h * 0.3), shB=(w * 0.32, h * 0.33))
    pe = P['pelvis']; h, w = pe.shape[:2]
    R['pelvis'] = dict(pivot=(w * 0.5, h * 0.2), torso=(w * 0.5, h * 0.17), hipF=(w * 0.6, h * 0.58), hipB=(w * 0.38, h * 0.58), tail=(w * 0.12, h * 0.38))
    if 'scarf' in P:
        h, w = P['scarf'].shape[:2]; R['scarf'] = dict(pivot=(w * 0.62, h * 0.38))
    if 'tail' in P:
        t = P['tail']; h, w = t.shape[:2]; xs = np.nonzero(t[..., 3].max(0) > 128)[0]; rx = xs[-1]
        col = np.nonzero(t[:, max(0, rx - int(w * 0.05)), 3] > 128)[0]
        R['tail'] = dict(pivot=(rx - w * 0.07, (col.min() + col.max()) / 2 if len(col) else h / 2))
    for s in 'fb':
        u, l = ends(P[s + 'ua']), ends(P[s + 'la'])
        R[s + 'ua'] = dict(pivot=tuple(u[0]), tip=tuple(u[1]))
        R[s + 'la'] = dict(pivot=tuple(l[0]), tip=tuple(l[1]))
        hd = P[s + 'hand']; h, w = hd.shape[:2]
        # 손목: 주먹 덩어리의 왼쪽 위(시트 그림은 팔이 왼쪽 위에서 내려와 오른쪽 아래 손에 닿음)
        al = hd[..., 3] > 128; ys, xs = np.nonzero(al)
        if s == 'f':   # 무기 든 손: 아래쪽 40% 안에서 가장 왼쪽 → 주먹
            sel = ys > ys.min() + (ys.max() - ys.min()) * 0.45
            fx, fy = xs[sel], ys[sel]
        else: fx, fy = xs, ys
        lx = fx.min(); ly = fy[fx < lx + 8].mean()
        R[s + 'hand'] = dict(pivot=(lx + w * 0.08 if s == 'b' else lx + 12, ly - 4), tip=(fx.mean(), fy.mean()))
    return R

def pack(items):
    """items: [(이름, rgba)] → 쪽마다 줄 쌓기 → [(page_img)], {이름:[x,y,w,h,page]}"""
    items = sorted(items, key=lambda t: -t[1].shape[0]); pages = []; pos = {}
    cur = None; x = y = rowh = 0
    def newpage():
        nonlocal cur, x, y, rowh
        cur = np.zeros((TARGET_PAGE, TARGET_PAGE, 4), np.uint8); pages.append(cur); x = y = rowh = 0
    newpage()
    for n, a in items:
        h, w = a.shape[:2]
        if x + w > TARGET_PAGE: x = 0; y += rowh + 2; rowh = 0
        if y + h > TARGET_PAGE: newpage()
        cur[y:y + h, x:x + w] = a; pos[n] = [x, y, w, h, len(pages) - 1]; x += w + 2; rowh = max(rowh, h)
    # 마지막 쪽은 쓴 높이만큼만
    last = pages[-1]; used = max(p[1] + p[3] for p in pos.values() if p[4] == len(pages) - 1)
    pages[-1] = last[:used + 2]
    return pages, pos

def sc(a): return cv2.resize(a, (max(1, round(a.shape[1] * SC)), max(1, round(a.shape[0] * SC))), interpolation=cv2.INTER_AREA)

if __name__ == '__main__':
    files = sorted(glob.glob(os.path.join(ROOT, '_work/rig/*.png')))
    items = []; meta = {}
    for f in files:
        no = os.path.basename(f)[:2]; id_ = 'm' + no
        P, ref, miss = cut(f)
        if miss: print(id_, '빠진 부위', miss)
        th, ca, hip, knee, ank = split_leg(P['fleg']); P['fthigh'], P['fcalf'] = th, ca
        bth, bca, bhip, bknee, bank = split_leg(P['bleg']); P['bthigh'], P['bcalf'] = bth, bca
        R = rig_points(P, no)
        R['fthigh'] = dict(pivot=hip, tip=knee); R['fcalf'] = dict(pivot=knee, tip=ank)
        R['bthigh'] = dict(pivot=bhip, tip=bknee); R['bcalf'] = dict(pivot=bknee, tip=bank)
        del P['fleg'], P['bleg']
        m = {'pt': {}}
        if no in BACK and 'tail' in P:
            t = P['tail']; h, w = t.shape[:2]; xs = np.nonzero(t[..., 3].max(0) > 128)[0]
            R['tail'] = dict(pivot=(xs[-1] - w * 0.18, h * 0.22))
            to = P['torso']; R['torso']['back'] = (to.shape[1] * 0.3, to.shape[0] * 0.2); m['back'] = 1
        for k, a in P.items():
            # 투명한 테두리 잘라내기(다리 조각) + 점 좌표도 같이 옮김
            x0, y0, x1, y1 = bbox_alpha(a); a = a[y0:y1, x0:x1]
            items.append((id_ + '.' + k, sc(a)))
            m['pt'][k] = {nm: [round((v[0] - x0) * SC, 1), round((v[1] - y0) * SC, 1)] for nm, v in R.get(k, {}).items()}
        for k, a in ref.items(): items.append((id_ + '.' + k, sc(a)))
        meta[id_] = m
        print(id_, 'ok', len(P))
    pages, pos = pack(items)
    os.makedirs(os.path.join(ROOT, 'assets/rig'), exist_ok=True)
    names = []
    for i, p in enumerate(pages):
        n = f'assets/rig/rig{i + 1}.webp'; cv2.imwrite(os.path.join(ROOT, n), p, [cv2.IMWRITE_WEBP_QUALITY, 88]); names.append(n)
    for id_, m in meta.items():
        m['p'] = {k.split('.')[1]: v for k, v in pos.items() if k.split('.')[0] == id_}
    with open(os.path.join(ROOT, 'js/rigs.js'), 'w') as fo:
        fo.write('// tools/rig_cut.py 가 만든 파일 — 손으로 고치지 않기. 관절 친구 부위 좌표(p: [x,y,w,h,쪽])와 관절 자리(pt)\n')
        fo.write('export const RIG_PAGES = ' + json.dumps(names) + ';\n')
        fo.write('export const RIG_SIZES = ' + json.dumps([[p.shape[1], p.shape[0]] for p in pages]) + ';\n')
        fo.write('export const RIGDATA = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
    print('쪽', len(pages), [p.shape for p in pages])
