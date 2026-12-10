
# ---------- night 10-11.12 round 2: fixes after looking at q1 ----------
# hunt: with her="" she came out naked under the cloak or in a white shift - now her own outfit with a cloak over it
for _k, _t in (('hunt_horse', "a dark green hooded hunting cloak over her usual clothes"), ('hunt_tree_pin', "a dark green hooded hunting cloak over her usual clothes"), ('hunt_camp_hj', "her usual clothes"), ('hunt_stream_after', "a dark green hooded hunting cloak over her usual clothes"), ('hunt_cloak_bj', "a dark green hooded hunting cloak over her usual clothes")):
    CARDS[_k] = dict(CARDS[_k], her='outfit', tags=CARDS[_k]['tags'] + ", fully clothed female, green cloak", text=CARDS[_k]['text'] + f" She is fully dressed, wearing {_t}.")
CARDS['hunt_horse'] = dict(CARDS['hunt_horse'], tags="1girl, 1boy, horse, brown horse, horseback riding, riding, two on one horse, sitting behind, hug from behind, hand on crotch, bulge, forest, trees, outdoors, day, medieval clothes, blush, full body, from side, fully clothed female, green cloak",
  text="Side view, full figures: in a sunlit forest a brown horse walks along a path carrying two riders - a clothed man in front holding the reins and a woman sitting close behind him with her arms around his waist, one hand resting on the bulge in his breeches, her chin on his shoulder; he blushes. She is fully dressed, wearing a dark green hooded hunting cloak over her usual clothes.")
CARDS['hunt_cloak_bj'] = dict(CARDS['hunt_cloak_bj'], him='open', tags="1girl, 1boy, campfire, forest, outdoors, night, kneeling, fellatio, penis out, clothed male, medieval clothes, linen shirt, brown breeches, firelight, from side, fully clothed female, green cloak, hood down",
  text="At night by a campfire in the forest a clothed man stands with his breeches open; a woman kneels in front of him with his penis in her mouth, firelight on her face. She is fully dressed, wearing a dark green hunting cloak with the hood down over her usual clothes.")
for _k in ('hunt_camp_hj', 'hunt_cloak_bj'):
    _ru, _l, _tg, _tx, _h = CUM[_k]; CUM[_k] = (_ru, _l, _tg + ", fully clothed female, green cloak", _tx + " She is fully dressed, a dark green hunting cloak over her usual clothes.", 'outfit')
VARIANTS['hand_under_table'] = [(
  "1girl, 1boy, sitting, side by side, same side of table, bench, table, papers, quill, hand on crotch, reaching, groping, bulge, under table, blush, sweat, from behind, back view, medieval clothes, linen shirt, brown breeches",
  "View from behind a wooden bench: a clothed man and a clothed woman sit close together on the same bench at a table with papers, their backs to the viewer; her left hand writes with a quill on the table while her right hand reaches sideways into his lap under the table and cups the bulge in his breeches; he sits stiffly, ears red.")]
VARIANTS['tied_bed_ride~cum'] = [(
  "1girl, 1boy, male bound wrists, man tied to bed, rope on man's wrists, man's arms above head, cowgirl position, girl on top, hands on his chest, sex, vaginal, cum in pussy, cum overflow, head back, orgasm, man lying on back, on bed, from side",
  "Side view: a naked man lies flat on his back on a bed, HIS wrists tied with rope to the headboard above his head; a naked woman sits on top of him, her free hands pressed on his chest, his penis inside her; he comes inside her, cum leaking out, her head thrown back. Only the man is tied.")]
VARIANTS['chained_wall_ride~cum'] = [(
  "1girl, 1boy, man chained to wall, male shackles, man's arms spread, sitting on floor, back against wall, girl on lap, straddling, her arms around his neck, sex, vaginal, cum in pussy, cum overflow, stone wall, dungeon, from side",
  "Side view in a stone cell: a naked man sits on the floor with his back against the wall, HIS wrists shackled apart to the wall with chains; a naked woman sits on his lap facing him with her free arms around his neck, his penis inside her as he comes, cum leaking out. Only the man is chained.")]
VARIANTS['hall_bench_facesit'] = [(
  "1girl, 1boy, facesitting, sitting on face, femdom, skirt lift, man lying on back, bench, bound wrists, rope, handjob, reaching forward, face hidden under skirt, great hall, stone floor, clothed female nude male, from side",
  "Side view in a great hall: a naked man lies on his back on a long wooden bench with his wrists tied to its legs; a clothed woman sits on his face, her skirt spread over his head so his face is hidden under it, leaning forward to stroke his erect penis with one hand.")]
VARIANTS['paralyzed_chair_bj'] = [(
  "1girl, 1boy, limp, slumped in armchair, head tilted back, arms hanging, empty eyes, fellatio, kneeling between legs, clothed female nude male, armchair, from side",
  "A naked man sits slumped in an armchair like a rag doll, head tilted back, arms hanging limp over the armrests, eyes empty; a clothed woman kneels between his knees with his penis in her mouth. There is nobody else in the room.")]
VARIANTS['refuse_stern'] = [(
  "1girl, 1boy, palm on another's chest, arm outstretched, stopping, pushing away, stern, frown, cold stare, raised eyebrow, man leaning forward, reaching arms, standing, clothed, medieval clothes, linen shirt, brown breeches, corridor, from side",
  "In a castle corridor a clothed man leans toward a clothed woman reaching for her waist, but she stops him at arm's length with a flat palm on his chest, her arm straight, looking at him with a stern cold frown and one raised eyebrow.")]
VARIANTS['birch_hj'] = VARIANTS['birch_hj'] + [(CARDS['birch_hj']['tags'] + ", barefoot male, bare legs, male bare feet", CARDS['birch_hj']['text'] + " The man is completely naked and barefoot; the raised legs are his bare legs.")]
VARIANTS['birch_hj~cum'] = VARIANTS['birch_hj~cum'] + [(CUM['birch_hj'][2] + ", barefoot male, bare legs, male bare feet", CUM['birch_hj'][3] + " The man is completely naked and barefoot; the raised legs are his bare legs.")]
