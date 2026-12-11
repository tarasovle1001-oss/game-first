
# ---------- 12.12 castle-142: naked versions of the acts drawn with her dressed (claude/game2-gen-list-142.md), the thigh ride redone, gift-dress openers ----------
import re as _re
def _ntags(t):
    t = t.replace('clothed female nude male', 'nude, completely nude, nipples, nude female nude male')
    t = _re.sub(r',\s*clothed\s*(?=,|$)', '', t)
    return t + ('' if 'completely nude' in t else ', nude, completely nude, nipples')
def _ntext(t):
    t = _re.sub(r'\b([Aa]) clothed woman', r'\1 naked woman', t)
    if 'naked woman' not in t: t = _re.sub(r'\b([Aa]) woman\b', r'\1 naked woman', t, count=1)
    t = t.replace('the woman ', 'the naked woman ', 1) if 'naked woman' not in t else t
    return t + " She is completely naked too - no dress, no apron, bare breasts and bare skin."
_NK = ['prostate', 'prostate_stroke', 'ignore_handjob', 'fist_hump', 'limp_hj', 'limp_bj', 'limp_laugh', 'limp_angry', 'limp_pity',
       'stroke_for_her', 'oil_prostate', 'oil_hj', 'lap_pillow_hj', 'whisper_hj', 'birch_hj', 'mirror_watch_hj', 'precum_collect', 'spank_him']
for _k in _NK:
    _c0 = dict(CARDS[_k]); _c0['ru'] = _c0['ru'] + " (она голая)"; _c0['her'] = 'nude'; _c0['tags'] = _ntags(_c0['tags']); _c0['text'] = _ntext(_c0['text'])
    CARDS[_k + '_n'] = _c0; N2[_k + '_n'] = _c0
    if _k in CUM:
        _ru, _lv, _tg, _tx, _hc = CUM[_k]
        CUM[_k + '_n'] = (_ru + " (она голая)", _lv, _ntags(_tg), _ntext(_tx), 'nude')
N57 = {
 'kissing_n': _c("Голые, в постели: она прижимается к нему всем телом и целует, руки у него на шее.", "nude", "nude", "hard", 2,
   "1girl, 1boy, hetero, kiss, closed eyes, arms around neck, embrace, lying on bed, nude, completely nude, nipples, breasts pressed against chest, skin contact, upper body, from side",
   "A naked woman lies pressed against a naked man on a bed and kisses him deeply, her arms around his neck, her bare breasts against his chest, both of them flushed."),
 'him_touch_n': _c("Голые: он обнимает её сзади, целует в шею, одна рука у неё между ног, другая на груди.", "nude", "nude", "hard", 2,
   "1girl, 1boy, hug from behind, kiss on neck, fingering, hand between legs, grabbing breast, nude, completely nude, nipples, standing, half-closed eyes",
   "A naked man hugs a naked woman from behind and kisses her neck, one hand between her legs and the other cupping her bare breast; she leans back against him with her eyes half closed."),
 # castle-139 #10: the old thigh_ride frames show HIM thrusting; in the game it is her act - she squeezes and moves
 'thigh_ride2': _c("Она сверху спиной к нему, его член зажат у неё между бёдер (не внутри); она сама двигает бёдрами и сжимает их.", "nude", "nude", "drip", 2,
   "1girl, 1boy, thigh sex, intercrural, penis between thighs, girl on top, reverse straddling, sitting on him, facing away, thighs together, man lying on back, on bed, nude, completely nude, looking back, smirk, from side",
   "A naked man lies on his back on a bed; a naked woman sits astride his hips facing away from him, his erect penis trapped between her tightly closed thighs just below her pussy, its tip poking out in front; she moves her hips herself and looks back over her shoulder with a smirk. He is not inside her.", "wet"),
}
CARDS.update(N57); N2.update(N57)
CUM['thigh_ride2'] = ("Она сверху спиной, его член между её сжатых бёдер - он кончает, сперма у неё на бёдрах и животе.", 2,
   "1girl, 1boy, thigh sex, intercrural, girl on top, reverse straddling, penis between thighs, ejaculation, cum on thighs, cum on stomach, nude, completely nude",
   "A naked woman sits astride a naked man facing away, his penis squeezed between her closed thighs; he comes, cum spurting onto her thighs and belly while she keeps moving.", 'nude')
CUM['kissing_n'] = ("Голые в постели, целуются - он кончает ей на живот, пока она его целует.", 2,
   "1girl, 1boy, kiss, embrace, lying on bed, nude, completely nude, ejaculation, cum on stomach, handjob", "A naked woman kisses a naked man on a bed and strokes him with one hand; he comes onto her belly while she keeps kissing him.", 'nude')
CUM['him_touch_n'] = CUM['him_touch']
# gift openers: the same cards, she in the dress he gave her (H outfit swapped by mk_gift.py)
for _k in ['kissing', 'lap_sit', 'grope_her']: CARDS[_k + '_gift'] = CARDS[_k]; N2[_k + '_gift'] = CARDS[_k]
