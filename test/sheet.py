import sys,glob,json
from PIL import Image,ImageDraw,ImageFont
d,out,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); names=json.load(open(sys.argv[6] if len(sys.argv) > 6 else '/tmp/moments/all.json')); only=[int(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else None
fs=[f for f in sorted(glob.glob(d+'/*.png')) if not only or int(f[-6:-4]) in only]; im=[Image.open(f).convert('RGB') for f in fs]; h=int(im[0].height*w/im[0].width); rows=-(-len(im)//cols)
o=Image.new('RGB',(cols*(w+8),rows*(h+34)),'white'); dr=ImageDraw.Draw(o); ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17)
for i,(f,x) in enumerate(zip(fs,im)):
    X,Y=(i%cols)*(w+8),(i//cols)*(h+34); n=int(f[-6:-4]); dr.text((X+4,Y+6),f'{n}. {names[n-1]["name"]}',fill='black',font=ft); o.paste(x.resize((w,h),Image.LANCZOS),(X,Y+30))
o.save(out); print(o.size)
