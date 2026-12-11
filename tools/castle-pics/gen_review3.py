# [2026-12-11 Claude] gen_review3.py: viewer of everything laid into the pack in the night 10-11.12 (rounds q1..q4), grouped by game condition
# -> castle\review3\index.html + data.js. Marks go to castle\review\review3.json (serve.py, /api/state?f=review3). Open http://localhost:8765/review3/
import os, sys, json, collections, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build
CASTLE = os.path.normpath(os.path.join(HERE, '..')); GAME = os.path.join(CASTLE, 'game'); OUT = os.path.join(CASTLE, 'review3')
ROUNDS = ('q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12', 'q13', 'q14', 'q15', 'q16'); ORDER = ['marta', 'ingrid', 'lissa', 'isolde', 'veda']
GR = [('00. НОВОЕ 11.12 12:30: ГИПНОЗ (её над ним) и Лисса подыгрывает его гипнозу', r'^hypno_|^fake_'), ('00. НОВОЕ 11.12 днём: спящий - не просыпается', r'^night_sleep_|^sleep_mask'), ('00. НОВОЕ 11.12 днём: слепки на нём и на ней, вялый - её лица, зелья для неё, финалы', r'^cast_in|^cast_ride|^cast_two|^limp_angry|^limp_laugh|^limp_pity|^limp_mouth|^bloom|^truth|^lap_sit|^corridor_pin|^breast_play|^striptease|^him_touch|^chastity|^rimming_him|^exam|^massage_her|^futa_her|^night_ev'), ('00. НОВОЕ ночью: в открытую, при людях (совет, служанка, зал, двор, кухня)', r'^open_'), ('00. НОВОЕ 02:00-03:00: дилдо и он в сторонке, перед не нужен, вялый, слепки, насадка, дойка Веды, заклинания', r'^hourglass|^futa_compare|^futa_over|^flood_bucket|^reward_|^ledger|^toy_watch|^front_ignored|^limp_|^sheath|^cast_|^linked_toy|^puppet|^fin_handsfree|^milk_'), ('01. Большой член (зелье роста): восторг и сцены', r'^huge_|^size_grow'), ('02. Маленький член (зелье): презрение, скука, насмешка', r'^tiny_|^size_tiny|^size_shrink'),
      ('03. Связывание: начало - акты - развязала', r'^tie_|^tied_|^untie|^chained|^xcross|^blindfold|^magic_ropes'), ('04. Заморозка / паралич: щелчок - раздела - акты - отпустила', r'^freeze|^para'),
      ('05. Зелья: онемение, сухой, чувствительность', r'^potion_'), ('06. Совет', r'^council|^hand_under_table'), ('07. Охота', r'^hunt_'),
      ('08. Баня / купальня', r'^bath|^sauna|^wash|^tub|^herbal'), ('09. Библиотека', r'^library'), ('10. Берёзка', r'^birch'),
      ('11. Кончил сразу / в штаны и её реакции', r'^early_|^cum_pants'), ('12. Он пристал - она отказала / лапает', r'^refuse|^grope'), ('13. Ночь, зал и прочее', r'.')]
def grp(a):
    for g, rx in GR:
        if re.search(rx, a): return g
def split(b):
    suf = '~cum' if '~cum' in b else '~hot' if '~hot' in b else ''
    k = b.split(suf)[0] if suf else (b.rsplit('~', 1)[0] if '~' in b and b.rsplit('~', 1)[1].isdigit() else b)
    return k, suf
def ru(k):
    try: return build.build_key(k)[0]
    except Exception: return ''
byact = collections.OrderedDict(); seen = set()
for l in open(os.path.join(HERE, 'lay_log.tsv'), encoding='utf-8'):
    p = l.rstrip('\n').split('\t')
    if len(p) < 3 or p[1] not in ROUNDS: continue
    if not seen: seen.update(os.listdir(os.path.join(GAME, 'pack')))
    kk, s2 = split(p[0][:-4]); a = kk.split('_', 1)[1]
    # the file may have been renamed by compact.py: show every file of this key+suffix that exists now
    byact.setdefault(a, collections.OrderedDict()).setdefault((kk, s2), None)
D = []
for a, ks in byact.items():
    fr = []
    for (k, suf) in sorted(ks, key=lambda x: (0 if not x[1] else 1 if x[1] == '~hot' else 2, ORDER.index(x[0].split('_')[0]) if x[0].split('_')[0] in ORDER else 9)):
        names = [k + suf + '.png'] + ([k + suf + str(i) + '.png' for i in range(2, 7)] if suf else [k + '~' + str(i) + '.png' for i in range(2, 7)])
        for f in names:
            if f in seen: fr.append({'f': 'pack/' + f, 'p': '../game/pack/' + f, 'key': k + suf, 'round': k.split('_')[0], 'seed': suf, 'prompt': ' | ' + (ru(k + suf) or ru(k) or '')})
    if not fr: continue
    t = ru(fr[0]['key'])
    D.append({'id': 'n1011/' + a, 'title': a + (' - ' + t if t else ''), 'grp': grp(a), 'frames': fr})
D.sort(key=lambda s: (s['grp'], s['id']))
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'data.js'), 'w', encoding='utf-8').write('window.DATA=' + json.dumps(D, ensure_ascii=False) + ';')
h = open(os.path.join(CASTLE, 'review', 'index.html'), encoding='utf-8').read()
h = re.sub(r'<title>.*?</title>', '<title>Игра 2 - ночь 10-11.12: новые сцены по условиям</title>', h, count=1)
h = h.replace('KEY="castle_night2_review"', 'KEY="castle_n1011_review"').replace('"/api/state"', '"/api/state?f=review3"')
assert 'state?f=review3' in h, 'patch failed'
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(h)
print(len(D), 'scenes', sum(len(s['frames']) for s in D), 'frames'); [print(' ', g, n) for g, n in sorted(collections.Counter(s['grp'] for s in D).items())]
