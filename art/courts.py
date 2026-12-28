# The twelve court figures as one picture, from the same traced deck, inside the printed frame.
import subprocess, os, numpy as np
from PIL import Image
D='/home/claude/decks/richardschneider_cardsJS/cards/'
N=['JC','JH','JD','JS','QC','QH','QD','QS','KC','KH','KD','KS']; W,H=224,364
# one set of inks for the whole deck, taken from photographs of three real Bee No. 92 decks with the paper as white
INKS=[((212,0,0),(178,15,42)),((226,207,0),(240,212,38)),((19,31,103),(12,38,104)),((0,0,0),(20,20,22)),((255,255,255),(255,255,255))]
src=np.array([a for a,_ in INKS],float); dst=np.array([b for _,b in INKS],np.uint8)
sheet=Image.new('RGB',(W*4,H*3),(255,255,255))
for i,c in enumerate(N):
    subprocess.run(['rsvg-convert','-w','1500',D+c+'.svg','-b','white','-o','/tmp/ag/big.png']); im=Image.open('/tmp/ag/big.png').convert('RGB'); a=np.asarray(im).astype(int); h,w,_=a.shape
    navy=(a[:,:,2]>70)&(a[:,:,0]<60)&(a[:,:,1]<70)
    cols=navy[int(h*.2):int(h*.8)].mean(0); rows=navy[:,int(w*.2):int(w*.8)].mean(1)
    L=[x for x in range(int(w*.08),int(w*.2)) if cols[x]>.55]; R=[x for x in range(int(w*.8),int(w*.92)) if cols[x]>.55]; T=[y for y in range(int(h*.05),int(h*.13)) if rows[y]>.55]; B=[y for y in range(int(h*.87),int(h*.96)) if rows[y]>.55]
    x0,x1,y0,y1=max(L)+2,min(R)-1,max(T)+2,min(B)-1
    flat=Image.fromarray(dst[((a[y0:y1,x0:x1][:,:,None,:]-src)**2).sum(3).argmin(2)])
    if c=='KS': # the trace left his lower sword guard white; real cards print it yellow, like the upper one
        k=np.asarray(flat).copy(); q=k[::-1,::-1]; import cv2
        near=cv2.dilate((np.abs(q.astype(int)-INKS[1][1]).sum(2)<9).astype(np.uint8),np.ones((9,9),np.uint8)); blank=(k.min(2)>250).astype(np.uint8)
        count,parts=cv2.connectedComponents(blank)
        for j in range(1,count):
            m=parts==j
            if m.sum()>400 and near[m].mean()>.9: k[m]=INKS[1][1]
        flat=Image.fromarray(k)
    if 0: best=min(((np.abs(np.roll(np.roll(g[::-1,::-1],dy,0),dx,1)-g).sum(2)>150).mean(),dx,dy) for dx in range(-24,25,4) for dy in range(-24,25,4))
    print(c,[round(v*100/w,2) for v in (min(L),max(R),min(T),max(B))],'inside',(x1-x0,y1-y0))
    sheet.paste(flat.resize((W,H),Image.LANCZOS),((i%4)*W,(i//4)*H))
sheet.save('/tmp/ag/courts.png')
sheet.quantize(48,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB').save('/home/claude/poker/art/courts.webp',lossless=True,quality=100,method=6)
print(os.path.getsize('/home/claude/poker/art/courts.webp'))
