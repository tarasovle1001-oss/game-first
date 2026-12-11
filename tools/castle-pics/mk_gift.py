# [2026-12-12 Claude] castle-142: like mk.py, but every heroine wears the dress he gave her (game\pack\<her>_gift.png, described 11.12)
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cards
GIFT = {
 'marta': ("a long sheer black lace gown with a high collar and long lace sleeves, translucent, black lingerie visible underneath", "black lace dress, see-through dress, long sleeves, high collar"),
 'ingrid': ("a tight white lingerie bodysuit with thin straps, bare legs", "white leotard, lingerie, bare legs"),
 'lissa': ("a short sheer white babydoll nightie with lace trim and white thigh-high stockings with bows", "white babydoll, see-through, lace trim, white thighhighs"),
 'isolde': ("a sleeveless burgundy ribbed turtleneck top and a long black skirt with a high thigh slit", "red sleeveless turtleneck, black long skirt, side slit"),
 'veda': ("a short dark teal-green halter dress tied behind her neck, completely open back down to the hips and open sides so the side of her breasts shows", "dark green halter dress, teal dress, backless dress, sideboob, short dress, bare back"),  # castle-143: Alexey 12.12 - "#12, in the colour of #3/#5" (was a white linen off-shoulder dress - "an old nightgown")
}
for h, (o, t) in GIFT.items(): cards.H[h]['outfit'] = o; cards.H[h]['ctags'] = t
import re
def _gift_card(act):
    c = dict(cards.CARDS[act])
    c['her'] = 'outfit'
    c['tags'] = re.sub(r'(,\s*)?(completely nude|nude female nude male|nude female|nipples|nude)(?=,|$)', '', c['tags']).strip(', ') + ', clothed female, wearing lingerie dress'
    c['text'] = re.sub(r'\bnaked woman', 'woman', c['text']).replace(' She is completely naked too - no dress, no apron, bare breasts and bare skin.', '') + " She keeps on the dress he gave her; it is pulled aside or up only as far as the act needs."
    return c
for _l in open(sys.argv[1], encoding='utf-8-sig'):
    _l = _l.strip()
    if _l.endswith('_gift'): _a = _l.split('_', 1)[1][:-5]; cards.CARDS[_a + '_gift'] = _gift_card(_a)
from build import build_key
src, rnd = sys.argv[1], sys.argv[2]
opts = dict(a.split('=') for a in sys.argv[3:])
frames, seed0, chunk = int(opts.get('frames', 4)), int(opts.get('seed', 8300000)), int(opts.get('chunk', 40))
plan = [l.strip() for l in open(src, encoding='utf-8-sig') if l.strip() and not l.startswith('#')]
d = os.path.join(HERE, 'run', rnd); os.makedirs(d, exist_ok=True)
jobs, lines = [], []
for key in plan:
    ru, tags, text, neg = build_key(key)
    for i in range(frames):
        s = seed0 + len(jobs); p = f"tcstyle, {tags} | {text}"
        jobs.append(dict(name=key, scene=key, seed=s, ru=ru, prompt=p, neg=neg)); lines.append(f"{p} --n {neg} --w 832 --h 1216 --d {s} --s 10 --l 1")
json.dump(jobs, open(os.path.join(d, 'jobs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(os.path.join(d, 'prompts.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
names = []
for c, i in enumerate(range(0, len(lines), chunk)):
    nm = f"{rnd}_{c:02d}"; names.append(nm); cd = os.path.join(d, nm); os.makedirs(cd, exist_ok=True)
    open(os.path.join(cd, 'prompts.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines[i:i + chunk]) + '\n')
open(os.path.join(d, 'chunks.txt'), 'w', newline='\n').write('\n'.join(names) + '\n')
print(rnd, len(plan), 'keys', len(jobs), 'frames', len(names), 'chunks')
