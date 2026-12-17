"""관절 캐릭터 부위 담기 (늑대 시험판, 2026-12-17).
쓰는 법: 부위 그림(parts/*.png, 투명 배경)을 한 폴더에 두고
  python3 tools/rig_pack.py 부위폴더 assets/rig/wolf.webp
→ 한 장으로 담고 위치를 찍는다(js/rig.js 의 RIGS.wolf.parts 에 붙여 넣기).
다리가 '한 통'으로 그려져 오면 split_leg 로 무릎에서 나눈다(무릎 보호대는 종아리 쪽, 허벅지는 14px 겹침)."""
import sys, glob, os, json, cv2, numpy as np

def split_leg(leg, knee_pad, r, cut):
    h, w = leg.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
    pad = (xx - knee_pad[0]) ** 2 + (yy - knee_pad[1]) ** 2 <= r * r
    th = leg.copy(); th[:, :, 3] = np.where((yy < cut + 14) & ~pad, th[:, :, 3], 0)
    ca = leg.copy(); ca[:, :, 3] = np.where((yy >= cut) | pad, ca[:, :, 3], 0)
    return th, ca

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    P = {os.path.basename(f)[:-4]: cv2.imread(f, cv2.IMREAD_UNCHANGED) for f in sorted(glob.glob(src + '/*.png'))}
    if 'fleg' in P: P['fthigh'], P['fcalf'] = split_leg(P.pop('fleg'), (120, 105), 24, 112)
    if 'bleg' in P: P['bthigh'], P['bcalf'] = split_leg(P.pop('bleg'), (108, 108), 20, 112)
    H = max(p.shape[0] for p in P.values()); W = sum(p.shape[1] + 4 for p in P.values())
    atlas = np.zeros((H, W, 4), np.uint8); x = 0; pos = {}
    for n, p in P.items():
        h, w = p.shape[:2]; atlas[:h, x:x + w] = p; pos[n] = [x, 0, w, h]; x += w + 4
    cv2.imwrite(out, atlas, [cv2.IMWRITE_WEBP_QUALITY, 92])
    print(json.dumps(pos))
