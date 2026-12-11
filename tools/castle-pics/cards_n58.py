
# ---------- 12.12 castle-142 (Alexey 22:49 "шире: одетая / купленное / голая, раз карту взяли"): more naked versions ----------
for _k in ['fisting_him', 'cage_check', 'chastity', 'kneel_serve', 'tiny_laugh_point', 'tiny_contempt', 'tiny_pity_pat', 'tiny_bored_hj', 'tiny_fingers', 'tiny_ruler',
           'huge_two_hands', 'huge_awe', 'huge_bj', 'hourglass_hj', 'edge_ice', 'reading_hj', 'potion_glow']:
    _c0 = dict(CARDS[_k]); _c0['ru'] = _c0['ru'] + " (она голая)"; _c0['her'] = 'nude'; _c0['tags'] = _ntags(_c0['tags']); _c0['text'] = _ntext(_c0['text'])
    CARDS[_k + '_n'] = _c0; N2[_k + '_n'] = _c0
    if _k in CUM:
        _ru, _lv, _tg, _tx, _hc = CUM[_k]
        CUM[_k + '_n'] = (_ru + " (она голая)", _lv, _ntags(_tg), _ntext(_tx), 'nude')
