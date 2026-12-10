# [2026-12-11 Claude] compact.py: after frames were moved out of the pack - if key.png is gone but key~N.png is left, the lowest one is renamed to key.png
# (same for key~cum.png <- key~cum2.png, key~hot.png <- key~hot2.png). Only keys from lay_log.tsv of the rounds given: compact.py q1 q2 q3 q4
import os, sys, re
HERE = os.path.dirname(os.path.abspath(__file__)); PACK = os.path.normpath(os.path.join(HERE, '..', 'game', 'pack'))
keys = set()
for l in open(os.path.join(HERE, 'lay_log.tsv'), encoding='utf-8'):
    p = l.rstrip('\n').split('\t')
    if len(p) >= 2 and p[1] in sys.argv[1:]:
        b = p[0][:-4]; m = re.match(r'^(.*?)(~cum|~hot)?(\d*)$', b) if ('~cum' in b or '~hot' in b) else re.match(r'^(.*?)()(?:~(\d+))?$', b)
        keys.add((m.group(1), m.group(2) or ''))
n = 0
for k, suf in sorted(keys):
    base = os.path.join(PACK, k + (suf or '') + '.png')
    if os.path.exists(base): continue
    cand = [k + suf + str(i) + '.png' for i in range(2, 7)] if suf else [k + '~' + str(i) + '.png' for i in range(2, 7)]
    cand = [c for c in cand if os.path.exists(os.path.join(PACK, c))]
    if cand: os.rename(os.path.join(PACK, cand[-1]), base); n += 1; print('renamed', cand[-1], '->', os.path.basename(base))
    else: print('EMPTY', k + suf)
print(n)
