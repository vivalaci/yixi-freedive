"""离线画布近似回放：不等于微信渲染实测。"""
import json, math, re, sys, io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageColor
from math import cos,sin,pi
def color(c):
    if c.startswith('rgba'):
        r,g,b,a=map(float,c[5:-1].split(','))
        return (int(r),int(g),int(b),int(255*a))
    return ImageColor.getrgb(c)
def render(ops,w,h,k):
    img=Image.new('RGBA',(w*k,h*k))
    draw=ImageDraw.Draw(img)
    st={'lineWidth':1}
    stack=[]
    a,b,c,d,x,y=k,0,0,k,0,0
    def pt(u,v):return (round(a*u+c*v+x),round(b*u+d*v+y))
    def fill(points,col):
        if len(col)==4:
            # Alpha blend on the opaque water layer.
            box=Image.new('L',img.size)
            ImageDraw.Draw(box).polygon(points,fill=col[3])
            img.paste(col[:3]+(255,),(0,0,*img.size),box)
        else:draw.polygon(points,fill=col)
    for op,*p in ops:
        if op=='set':st[p[0]]=p[1]
        elif op=='save':stack.append((st.copy(),a,b,c,d,x,y))
        elif op=='restore':st,a,b,c,d,x,y=stack.pop()
        elif op=='translate':
            u,v=p;x+=a*u+c*v;y+=b*u+d*v
        elif op=='scale':
            u,v=p;a*=u;b*=u;c*=v;d*=v
        elif op=='rotate':
            u,v=cos(p[0]),sin(p[0]);a,b,c,d=a*u+c*v,b*u+d*v,c*u-a*v,d*u-b*v
        elif op=='beginPath':path=[]
        elif op in ('moveTo','lineTo'):path.append(pt(*p))
        elif op=='arc':
            u,v,r,t,e=p
            for i in range(41):
                f=t+(e-t)*i/40
                path.append(pt(u+r*cos(f),v+r*sin(f)))
        elif op=='fill':fill(path,color(st['fillStyle']))
        elif op=='stroke':draw.line(path,fill=color(st['strokeStyle']),width=max(1,round(st['lineWidth']*math.hypot(a,b))))
        elif op in ('fillRect','strokeRect'):
            u,v,l,j=p
            pts=[pt(u,v),pt(u+l,v),pt(u+l,v+j),pt(u,v+j)]
            if op=='strokeRect':draw.line(pts+[pts[0]],fill=color(st['strokeStyle']),width=int(k*st['lineWidth']),joint='curve')
            elif isinstance(st['fillStyle'],dict):
                first,last=[color(s[1]) for s in st['fillStyle']['stops']]
                for i in range(k*h):
                    draw.line((0,i,k*w,i),fill=tuple(round(g+(f-g)*i/(k*h)) for g,f in zip(first,last)))
            else:fill(pts,color(st['fillStyle']))
        elif op=='sprite':
            sub,u,v,l,j=p
            tile=render(sub,216,216,1).resize((round(l*k),round(j*k)),Image.Resampling.NEAREST)
            img.alpha_composite(tile,pt(u,v))
        elif op=='fillText':
            msg,u,v=p
            font=ImageFont.truetype('msyhbd.ttc',k*int(re.search(r'(\d+)px',st['font'])[1]))
            draw.text(pt(u,v),msg,font=font,fill=color(st['fillStyle']),anchor={'left':'lm','center':'mm','right':'rm'}[st['textAlign']])
        elif op!='closePath':raise ValueError(op)
    assert not stack
    return img
out=Path('海域卡片样张')
out.mkdir(exist_ok=True)
for name,ops in json.loads(sys.stdin.buffer.read()):
    img=render(ops,390,520,3).convert('RGB')
    path=out/(name+'.png')
    stream=io.BytesIO()
    img.save(stream,format='PNG')
    if path.exists() and path.read_bytes()!=stream.getvalue():raise FileExistsError(path)
    if not path.exists():path.write_bytes(stream.getvalue())
    with Image.open(path) as check:
        assert check.size==(1170,1560) and check.format=='PNG'
        assert len(check.getcolors(1000000))>100
        check.load()
    print('PNG 1170x1560',path.stat().st_size)
