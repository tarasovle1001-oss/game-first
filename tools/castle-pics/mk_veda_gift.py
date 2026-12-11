# [2026-12-12 Claude] castle-143: Veda's bought outfit - candidates (Alexey: "looks like an old nightgown"), one figure, half-turned at her work. -> run\l8\jobs.json
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cards
NEG = open(os.path.join(HERE, 'neg.txt'), encoding='utf-8').read().strip() + ", 1boy, male, penis"
V = cards.H['veda']
O_ALL = {
 'halter_apron': ("a dark green knit halter top tied behind her neck, bare back and open sides so the side of her breasts shows, a short brown wrap skirt and a small linen herb apron at the hips", "green halter top, backless, sideboob, bare shoulders, short skirt, small apron"),
 'corset_chemise': ("a sheer white chemise slipping off both shoulders under a tight dark green underbust corset laced at the front, very low neckline, short ruffled skirt, bare legs", "underbust corset, green corset, see-through chemise, off-shoulder, cleavage, short skirt"),
 'wrap_robe': ("a loose emerald green silk robe tied only with a sash at the waist, gaping open at the side and the neckline, nothing underneath, bare legs", "green robe, silk robe, loose clothes, sideboob, no bra, bare legs, sash"),
 'tabard': ("a long sleeveless cream linen tabard open at the sides from armpit to hip, held only by two thin green cords, bare skin and the sides of her breasts visible through the gaps, nothing underneath", "sleeveless tabard, sideless outfit, sideboob, side cutout, no bra, linen"),
 'velvet_gown': ("a fitted deep green velvet sleeveless gown with a plunging neckline, open sides at the waist and a high slit up one leg", "green dress, velvet dress, plunging neckline, side cutout, side slit, sleeveless"),
 'apron_only': ("only a long white linen apron over bare skin, tied with a green ribbon at the waist and behind the neck, bare back, bare sides and bare hips", "naked apron, apron only, bare back, sideboob, ribbon"),
 'bodice_shirtless': ("a laced dark green leather bodice worn with nothing under it, laces loose so her breasts nearly spill out, a long split skirt open at the front over bare legs", "green bodice, corset, no shirt, loose laces, cleavage, split skirt, bare legs"),
 'shawl_wrap': ("only a large knitted moss-green shawl wrapped around her body and knotted at one hip, one shoulder and the side of her breast bare, bare legs", "green shawl, wrapped in shawl, bare shoulder, sideboob, bare legs"),
 'peasant_low': ("a white peasant blouse pulled down off both shoulders and tied under her breasts, bare midriff, a short green flared skirt and a herb pouch on a belt", "white peasant blouse, off-shoulder, tied shirt, midriff, short green skirt, belt pouch"),
 'herb_harness': ("a sheer pale green chiffon slip dress, nearly see-through, with thin leather straps crossing over it like a herbalist's harness holding small vials", "see-through dress, green slip dress, chiffon, leather harness, vials, thin straps"),
 'side_lace_gown': ("a long ivory linen gown laced up both sides with green ribbons, the lacing wide open so bare skin shows from armpit to thigh, deep neckline", "white dress, side lacing, side cutout, sideboob, long dress, ribbons"),
 'halter_dress_open_back': ("a short moss-green halter dress tied at the neck, completely open back down to the hips and open sides, the side of her breasts visible", "green halter dress, backless dress, sideboob, short dress, bare back"),
 'apron_tunic': ("a short sleeveless green tunic belted at the waist with deep armholes cut down to the waist so the sides of her breasts show, bare thighs", "sleeveless tunic, deep armholes, sideboob, belt, green tunic, bare thighs"),
 'nurse_wrap': ("a tight white linen wrap dress with a plunging neckline held by a single knot at the hip, short hem, a small red herb pouch on a cord", "white wrap dress, plunging neckline, short dress, tight dress, pouch"),
}
O = {'gift': ("a short dark teal-green halter dress tied behind her neck, completely open back down to the hips and open sides so the side of her breasts shows", "dark green halter dress, teal dress, backless dress, sideboob, short dress, bare back")}
P = [("standing at a wooden herb table in a castle infirmary, half turned away, from side, grinding herbs in a stone mortar, looking over her shoulder with a warm smile, glass vials, dried herbs", "She stands at a wooden table in a castle infirmary, half turned, grinding herbs in a stone mortar and glancing back over her shoulder with a warm smile."),
     ("reaching up to a high shelf of glass jars, on tiptoes, from side, arm raised, castle infirmary, dried herbs hanging, soft daylight", "She reaches up on tiptoe to a high shelf of glass jars in a castle infirmary, seen from the side, one arm raised.")]
jobs, seed = [], 9146000
for k, (o, t) in O.items():
    for i, (pt, px) in enumerate(P + P):
        seed += 1
        tags = f"1girl, solo, {V['tags']}, {t}, {pt}, medieval fantasy"
        text = f"{V['desc']} She wears {o}. {px}"
        jobs.append({'name': 'veda_gift', 'seed': seed, 'ru': k, 'prompt': f"tcstyle, {tags} | {text}", 'neg': NEG})
d = os.path.join(HERE, 'run', 'l10p'); os.makedirs(d, exist_ok=True)
json.dump(jobs, open(os.path.join(d, 'jobs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(jobs))
