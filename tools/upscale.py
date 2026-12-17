# 칸 그림 화질 올리기: EDSR ×2 (OpenCV dnn_superres). 느려서(칸 하나에 몇 초) 결과를 캐시한다.
# 모델: https://github.com/Saafke/EDSR_Tensorflow 의 models/EDSR_x2.pb → _work/EDSR_x2.pb (없으면 받는다)
# 일꾼 2개를 따로 띄운다(같은 프로세스에서 fork 하면 OpenCV 스레드와 엉켜 멈췄다).
import cv2, os, sys, json, hashlib, subprocess, urllib.request

MODEL_URL = 'https://raw.githubusercontent.com/Saafke/EDSR_Tensorflow/master/models/EDSR_x2.pb'

def upscale_many(imgs, cache, procs=2):
    os.makedirs(cache, exist_ok=True)
    model = os.path.join(os.path.dirname(cache), 'EDSR_x2.pb')
    if not os.path.exists(model):
        print('EDSR 모델 받는 중…'); urllib.request.urlretrieve(MODEL_URL, model)
    paths = [os.path.join(cache, hashlib.md5(i.tobytes() + str(i.shape).encode()).hexdigest() + '.png') for i in imgs]
    todo = []
    for i, p in zip(imgs, paths):
        if not os.path.exists(p):
            src = p[:-4] + '.in.png'; cv2.imwrite(src, i); todo.append([src, p])
    if todo:
        print('EDSR ×2:', len(todo), '칸 (캐시', len(imgs) - len(todo), ')', flush=True)
        ws = []
        for k in range(procs):
            part = todo[k::procs]
            if not part: continue
            jf = os.path.join(cache, '_job%d.json' % k); json.dump(part, open(jf, 'w'))
            ws.append(subprocess.Popen([sys.executable, __file__, model, jf]))
        for w in ws: w.wait()
    return [cv2.imread(p) for p in paths]

if __name__ == '__main__':          # 일꾼: python3 upscale.py 모델 작업.json
    cv2.setNumThreads(1)
    sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(sys.argv[1]); sr.setModel('edsr', 2)
    jobs = json.load(open(sys.argv[2]))
    for n, (src, dst) in enumerate(jobs, 1):
        if not os.path.exists(dst):
            cv2.imwrite(dst + '.tmp.png', sr.upsample(cv2.imread(src))); os.replace(dst + '.tmp.png', dst)
        os.remove(src)
        if n % 20 == 0: print('  일꾼', os.getpid(), n, '/', len(jobs), flush=True)
