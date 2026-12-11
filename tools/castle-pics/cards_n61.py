
# ---------- 12.12 night castle-145: frames the picture audit found missing (test/audit.ts) ----------
for _k in ['serve_table']:
    _c0 = dict(CARDS[_k]); _c0['ru'] = _c0['ru'] + " (она голая)"; _c0['her'] = 'nude'; _c0['tags'] = _ntags(_c0['tags']); _c0['text'] = _ntext(_c0['text'])
    CARDS[_k + '_n'] = _c0; N2[_k + '_n'] = _c0
for _k in ['tease_denial', 'dildo_him_stroke', 'rimming_him']:
    _ru, _lv, _tg, _tx, _hc = CUM[_k]
    CUM[_k + '_n'] = (_ru + " (она голая)", _lv, _ntags(_tg), _ntext(_tx), 'nude')
    if _k + '_n' not in CARDS: _c0 = dict(CARDS[_k]); _c0['her'] = 'nude'; _c0['tags'] = _ntags(_c0['tags']); _c0['text'] = _ntext(_c0['text']); CARDS[_k + '_n'] = _c0; N2[_k + '_n'] = _c0
CUM.update({
 'potion_keen_back': ("Зелье чувствительности: она только тронула его сзади - и он кончает без рук, вздрагивая всем телом; она удивлённо смеётся.", 2,
   "1girl, 1boy, hands-free ejaculation, untouched penis, cum, man on all fours, fingering ass from behind, trembling, glowing skin, magic, surprised smile, nude female nude male, on bed, from side",
   "A naked man on all fours on a bed shudders and comes untouched onto the sheets the moment a naked woman behind him slides a finger into him; his skin faintly glows from a potion; she laughs in surprise.", "nude"),
 'edge_ice': ("Лёд на краю: она прижимает кусочек льда - поздно, он кончает ей в ладонь и на лёд; она смеётся.", 2,
   "1girl, 1boy, holding ice cube, ice on penis, handjob, ejaculation, cum on hand, laughing, man kneeling, nude female nude male, from side",
   "A naked woman presses an ice cube to a naked kneeling man's penis a moment too late - he comes over her hand and the melting ice; she laughs.", "nude"),
})
