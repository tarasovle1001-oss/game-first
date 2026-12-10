# [2026-12-11 Claude] sheet5.py <picks.tsv> <name> [cols=5] [rows=3]: big sheets of the PICKED frames only -> out\<name>_p\p_NN.jpg ; label "n: key #i" ; index p_index.tsv (n, key, round, job, i)
import json, os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); P = sys.argv[1]; NAME = sys.argv[2]; C = int(sys.argv[3]) if len(sys.argv) > 3 else 5; R = int(sys.argv[4]) if len(sys.argv) > 4 else 3; HH = int(os.environ.get('HH', 400))
fr = {}; items = []
for l in open(os.path.join(HERE, P), encoding='utf-8'):
    if not l.strip() or l.startswith('#'): continue
    p = l.rstrip('\n').split('\t'); key, rnd, job, i = p[0], p[1], p[2], int(p[3])
    if rnd not in fr: fr[rnd] = json.load(open(os.path.join(HERE, 'run', rnd, 'frames.json'), encoding='utf-8'))
    items.append((key, rnd, job, i, fr[rnd][job][i]))
d = os.path.join(HERE, 'out', NAME + '_p'); os.makedirs(d, exist_ok=True)
TW = int(HH * 832 / 1216); CW = TW + 4; CH = HH + 18; per = C * R; idx = []
for n, s in enumerate(range(0, len(items), per)):
    c = Image.new('RGB', (C * CW, R * CH), (255, 255, 255)); dr = ImageDraw.Draw(c)
    for q, (key, rnd, job, i, f) in enumerate(items[s:s + per]):
        x0, y0 = (q % C) * CW, (q // C) * CH
        dr.text((x0 + 3, y0 + 3), f"{s + q}: {key} #{i}", fill=(200, 0, 0))
        if f: c.paste(Image.open(f).convert('RGB').resize((TW, HH), Image.LANCZOS), (x0, y0 + 16))
        idx.append(f"{s + q}\t{key}\t{rnd}\t{job}\t{i}")
    c.save(os.path.join(d, f"p_{n:02d}.jpg"), 'JPEG', quality=84)
open(os.path.join(d, 'p_index.tsv'), 'w', encoding='utf-8').write('\n'.join(idx) + '\n'); print(n + 1, 'sheets ->', d)
