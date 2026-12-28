import json, subprocess, os, svgelements as S, numpy as np
from pull import paths, D, RANKS
from PIL import Image
Q=20 # twentieths of a card unit
def enc(subs):
    out='';
    for sp in subs:
        cur=None; start=None
        for e in sp:
            if isinstance(e,S.Move): cur=(round(e.end.x*Q),round(e.end.y*Q)); start=cur; out+=f'M{cur[0]} {cur[1]}'; last=''; continue
            if isinstance(e,S.Close): out+='z'; last='z'; cur=start; continue
            if isinstance(e,S.Arc): segs=list(e.as_cubic_curves(max(1,int(abs(e.sweep)/1.6)+1)))
            elif isinstance(e,S.QuadraticBezier): segs=[S.CubicBezier(e.start,e.start+(e.control-e.start)*2/3,e.end+(e.control-e.end)*2/3,e.end)]
            else: segs=[e]
            for g in segs:
                pts=[g.end] if isinstance(g,S.Line) else [g.control1,g.control2,g.end]; c='l' if isinstance(g,S.Line) else 'c'
                r=[(round(p.x*Q)-cur[0],round(p.y*Q)-cur[1]) for p in pts]
                if r[-1]==(0,0) and c=='l': continue
                t=''
                for n in [v for p in r for v in p]: t+=(' ' if t and n>=0 else '')+str(n)
                out+=c+t; cur=(cur[0]+r[-1][0],cur[1]+r[-1][1])
        if not out.endswith('z'): out+='z'
    return out
fig={}; pos={s:{} for s in 'CHDS'}; ic={s:[] for s in 'CHDS'}
def subs_in(p,x1,y1):
    r=[]
    for sp in p.as_subpaths():
        q=S.Path(sp); b=q.bbox()
        if b and b[2]<x1 and b[3]<y1: r.append((q,b))
    return r
for r in RANKS:
    suit='S'; o,h=paths(r+suit); c=[]
    for p,b,f,s in o[1:]:
        for q,bb in subs_in(p,14.4,22.3): c.append((q,bb))
    fig[r]=enc([q for q,_ in c]); b=[min(x[1][0] for x in c),min(x[1][1] for x in c),max(x[1][2] for x in c),max(x[1][3] for x in c)]
    print(r,len(c),[round(float(v),2) for v in b],len(fig[r]))
big={}
for s in 'CHDS':
    for r in RANKS[:9]+['A']:
        o,h=paths(r+s); pc=[]
        for p,b,f,st in o[1:]:
            w=b[2]-b[0]
            if w>15: pc.append(((b[0]+b[2])/2,(b[1]+b[3])/2)); big.setdefault(s,(p,b))
            elif 22<b[1]<30 and b[0]<14: ic[s].append(b)
        pos[s][r]=sorted((round(float(x),1),round(float(y),1)) for x,y in pc)
    p,b=big[s]; cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2; m=S.Path(p)*S.Matrix(f'translate({13.5-cx},{13.5-cy})'); m.reify(); fig['s'+s]=enc([S.Path(x) for x in m.as_subpaths()])
    a=np.array(ic[s],float); w=np.median(a,0); print(s,'pip',[round(float(b[2]-b[0]),2),round(float(b[3]-b[1]),2)],'corner',[round(float(w[2]-w[0]),2),round(float(w[3]-w[1]),2)],'at',[round(float(w[0]+w[2])/2,2),round(float(w[1]+w[3])/2,2)],len(fig['s'+s]))
    print('   ',{k:pos[s][k] for k in ('2','4','5','7','8','9','10')})
json.dump(fig,open('fig.json','w')); print(sum(map(len,fig.values())),'characters')
