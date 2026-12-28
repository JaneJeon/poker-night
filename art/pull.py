# Pulls the figures, suits and pip positions out of the traced deck, in units where a card is 100 wide.
import svgelements as S, json, sys
D='/home/claude/decks/richardschneider_cardsJS/cards/'; RANKS=['2','3','4','5','6','7','8','9','10','J','Q','K','A']; SUITS='CHDS'
def paths(name):
    svg=S.SVG.parse(D+name+'.svg'); W=float(svg.width); H=float(svg.height); k=100/W; out=[]
    for e in svg.elements():
        if isinstance(e,S.Shape):
            p=S.Path(e); p.reify(); p*=S.Matrix(f'scale({k})'); p.reify(); b=p.bbox()
            if b: out.append((p,[round(v,2) for v in b],str(e.fill),str(e.stroke)))
    return out,H*k
if __name__=='__main__':
    for n in sys.argv[1:]:
        o,h=paths(n); print(n,'height',round(h,2),len(o))
        for p,b,f,s in o[:40]: print('  ',b,f,s,len(p))
