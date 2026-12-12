import sys, re, json
sys.path.insert(0,'/tmp/cards')
import cards
from cards import CUM, VARIANTS
LOC=[("mouth",r"cum in mouth|swallow|oral ejac|cum overflow|fellatio"),("face",r"facial|cum on face"),("chest",r"cum on breasts|cum on chest|cum on body.*breast"),("inside",r"creampie|cum in pussy|cum inside|cum in ass|internal"),("stomach",r"cum on stomach|cum on abdomen|cum on body"),("hand",r"cum on hand|cum on hands|cum on fingers"),("thighs",r"cum on thighs|cum on legs"),("cup",r"\bcup\b|goblet|vial|jar|bowl"),("ass",r"cum on ass|cum on back|cum on buttocks")]
def loc(t):
    for n,rx in LOC:
        if re.search(rx,t): return n
    return None
out={}
for act,v in CUM.items():
    tags=[v[2]]+[x[0] for x in VARIANTS.get(act+'~cum',[]) if x[0]]
    ls={loc(t) for t in tags}
    out[act]=sorted(x for x in ls if x) if ls!={None} else []
json.dump(out,open('/tmp/cumloc.json','w'),ensure_ascii=False,indent=0)
print(len(out)); 
for a in ["hands","handjob","thigh_ride","titfuck","blowjob","edging","grinding","footjob","kiss","fist_hump"]: print(a,out.get(a))
