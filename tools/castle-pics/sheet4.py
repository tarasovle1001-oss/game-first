# [2026-12-11 Claude] sheet4.py <round> [cols=3] [rows=5]: like sheet3, but each key shows at most 4 frames (keys with more get "key+" cells) -> out\<round>_s\s_NN.jpg
import json, os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); r = sys.argv[1]; C = int(sys.argv[2]) if len(sys.argv) > 2 else 3; R = int(sys.argv[3]) if len(sys.argv) > 3 else 5; HH = int(os.environ.get('HH', 240))
fr = json.load(open(os.path.join(HERE, 'run', r, 'frames.json'), encoding='utf-8'))
cells = []
for k in fr:
    fs = fr[k]
    for o in range(0, len(fs), 4): cells.append((k + ('' if o == 0 else f' +{o}'), fs[o:o + 4], o))
d = os.path.join(HERE, 'out', r + '_s'); os.makedirs(d, exist_ok=True)
TW = int(HH * 832 / 1216); CW = 4 * (TW + 3) + 8; CH = HH + 20; per = C * R; idx = []
for n, i in enumerate(range(0, len(cells), per)):
    c = Image.new('RGB', (C * CW, R * CH), (255, 255, 255)); dr = ImageDraw.Draw(c)
    for q, (k, fs, o) in enumerate(cells[i:i + per]):
        x0, y0 = (q % C) * CW, (q // C) * CH
        dr.text((x0 + 3, y0 + 3), k, fill=(200, 0, 0))
        for j, f in enumerate(fs):
            if not f: continue
            im = Image.open(f).convert('RGB').resize((TW, HH), Image.LANCZOS); x = x0 + j * (TW + 3)
            c.paste(im, (x, y0 + 16)); dr.rectangle([x, y0 + 16, x + 14, y0 + 30], fill=(0, 0, 0)); dr.text((x + 3, y0 + 17), str(o + j), fill=(255, 255, 0))
    nm = f"s_{n:02d}.jpg"; c.save(os.path.join(d, nm), 'JPEG', quality=82); idx.append(nm + '\t' + ' '.join(k for k, _, _ in cells[i:i + per]))
open(os.path.join(d, 's_index.txt'), 'w', encoding='utf-8').write('\n'.join(idx) + '\n'); print(len(idx), 'sheets ->', d)
