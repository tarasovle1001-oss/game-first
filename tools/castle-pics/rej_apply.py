# [2026-12-11 Claude] rej_apply.py <name> <rej.txt>: frames rejected on the big sheets (numbers n of out\<name>_p\p_index.tsv) -> moved from game\pack to game\pack_rejected_1211 (nothing deleted)
import os, sys, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.normpath(os.path.join(HERE, '..', 'game')); PACK = os.path.join(GAME, 'pack'); REJ = os.path.join(GAME, 'pack_rejected_1211'); os.makedirs(REJ, exist_ok=True)
idx = {}
for l in open(os.path.join(HERE, 'out', sys.argv[1] + '_p', 'p_index.tsv'), encoding='utf-8'):
    p = l.rstrip('\n').split('\t'); idx[p[0]] = (p[2], p[3], p[4])
log = {}
for l in open(os.path.join(HERE, 'lay_log.tsv'), encoding='utf-8'):
    p = l.rstrip('\n').split('\t')
    if len(p) >= 4: log[(p[1], p[2], p[3])] = p[0]
n = 0
for l in open(os.path.join(HERE, sys.argv[2]), encoding='utf-8'):
    k = l.strip()
    if not k: continue
    f = log.get(idx[k]); src = os.path.join(PACK, f) if f else None
    if src and os.path.exists(src): shutil.move(src, os.path.join(REJ, f)); n += 1; print('moved', f)
    else: print('not found', k, idx[k])
print(n)
