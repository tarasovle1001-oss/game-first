
# ---------- 12.12 castle-142 (playtest 142 #61-63 "the bath is a different place - its look and what they wear there"): bath variants of the acts that had none ----------
_BATH = "bathhouse, wooden bathtub, steam, wet skin, wet hair, water droplets, stone walls, lantern light"
N59 = {
 'bath_kiss': _c("Купальня: в пару, по пояс в воде, она прижимается к нему и целует, руки на шее.", "nude", "nude", "hard", 2,
   "1girl, 1boy, hetero, kiss, closed eyes, arms around neck, embrace, partially submerged, in water, nude, completely nude, " + _BATH,
   "In a steamy castle bathhouse a naked woman stands waist-deep in a large wooden tub pressed against a naked man and kisses him, her arms around his neck, steam rising around them."),
 'bath_undress': _c("Купальня: она входит в пар, распускает шнуровку и роняет платье, глядя на него в воде.", "partial: dress falling off one shoulder", "nude", "", 1,
   "1girl, 1boy, undressing, dress slipping off, bare shoulders, looking at viewer, smirk, man in bathtub, " + _BATH,
   "In a steamy castle bathhouse a man sits in a large wooden tub; a woman stands at the edge, unlacing her dress and letting it slip from her shoulders, watching him with a small smile."),
 'bath_prostate': _c("Купальня: он у края купели на четвереньках, она в воде сзади, пальцы в нём, другой рукой держит за бедро.", "nude", "nude", "drip", 2,
   "1girl, 1boy, anal fingering, fingers in anus, prostate milking, femdom, male on all fours, leaning on tub edge, from behind, nude, completely nude, " + _BATH,
   "In a steamy castle bathhouse a naked man leans forward over the edge of a wooden tub on his knees in the water; a naked woman stands in the water behind him, two fingers pushed inside his anus, her other hand on his hip; water drips from them both."),
 'bath_titfuck': _c("Купальня: он сидит на краю купели, она в воде между его коленей, зажала член мокрой грудью.", "nude", "nude", "drip", 2,
   "1girl, 1boy, paizuri, penis between breasts, wet breasts, man sitting on tub edge, woman in water, looking up, nude, completely nude, " + _BATH,
   "In a steamy castle bathhouse a naked man sits on the edge of a wooden tub; a naked woman stands in the water between his knees and squeezes his erect penis between her wet breasts, looking up at him."),
 'bath_cunni': _c("Купальня: она сидит на краю купели, ноги разведены, он в воде лижет её.", "nude", "nude", "hard", 3,
   "1girl, 1boy, cunnilingus, woman sitting on tub edge, spread legs, hand on his head, man in water, head between thighs, nude, completely nude, " + _BATH,
   "In a steamy castle bathhouse a naked woman sits on the edge of a wooden tub with her legs spread, one hand in the hair of a naked man standing in the water who licks her between her thighs; her head is thrown back.", "dripping"),
 'bath_sex': _c("Купальня: она опирается на край купели, он сзади в воде, по бёдра.", "nude", "nude", "hard", 3,
   "1girl, 1boy, sex from behind, doggystyle, standing, leaning on tub edge, in water, hands on hips, nude, completely nude, " + _BATH,
   "In a steamy castle bathhouse a naked woman leans forward on the edge of a wooden tub, standing thigh-deep in the water; a naked man takes her from behind, his hands on her hips, water splashing around them.", "dripping"),
 'bath_tease': _c("Купальня: он связан полотенцами у стены парной, она в пару водит по нему мокрой губкой и останавливается на краю.", "nude", "nude", "drip", 2,
   "1girl, 1boy, teasing, sponge, femdom, man sitting on bench, steam, edging, smirk, hand on his thigh, nude, completely nude, " + _BATH,
   "In the steam room of a castle bathhouse a naked man sits on a wooden bench, flushed and leaking; a naked woman stands over him trailing a soapy sponge along his erect penis and stopping just short, smirking through the steam."),
}
CARDS.update(N59); N2.update(N59)
CUM['bath_prostate'] = ("Купальня: он кончает от её пальцев в нём, сперма в воду.", 3, "1girl, 1boy, anal fingering, prostate milking, ejaculation, cum in water, male on all fours, leaning on tub edge, nude, completely nude, " + _BATH, "In a steamy bathhouse a naked man leaning over the tub edge comes from the woman's fingers inside him, his cum dripping into the water.", 'nude')
CUM['bath_titfuck'] = ("Купальня: он кончает ей на мокрую грудь.", 2, "1girl, 1boy, paizuri, ejaculation, cum on breasts, wet breasts, man sitting on tub edge, nude, completely nude, " + _BATH, "In a steamy bathhouse a naked man sitting on the tub edge comes onto the wet breasts of the naked woman in the water.", 'nude')
CUM['bath_sex'] = ("Купальня: он кончает в неё сзади у края купели.", 3, "1girl, 1boy, sex from behind, cum inside, creampie, leaning on tub edge, in water, nude, completely nude, " + _BATH, "In a steamy bathhouse a naked man comes inside the naked woman leaning on the tub edge, cum dripping down her thigh into the water.", 'nude')
CUM['bath_tease'] = ("Купальня: на краю губка всё-таки доводит его - сперма в пару.", 2, "1girl, 1boy, ejaculation, sponge, man sitting on bench, steam, nude, completely nude, " + _BATH, "In the steam room a naked man on the bench comes under the soapy sponge, the woman watching with a smirk.", 'nude')
