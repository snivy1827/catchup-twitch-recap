"""Author-owned controlled visual fixtures. Not a recording of a commercial game."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

out=Path(__file__).parent/'scenes'
out.mkdir(exist_ok=True)
font_path=Path('C:/Windows/Fonts/segoeui.ttf')
def font(n):
    return ImageFont.truetype(str(font_path),n) if font_path.exists() else ImageFont.load_default(size=n)
def scene(name,player,key,door,coins=0,overlay=None):
    im=Image.new('RGB',(960,540),'#101b25');d=ImageDraw.Draw(im)
    d.rounded_rectangle((25,20,935,100),radius=12,fill='#1c3242')
    d.text((46,29),'SIGNAL HARBOR',font=font(28),fill='#d9f4de')
    d.text((46,67),'CONTROLLED TEST SCENE · ORIGINAL ART',font=font(14),fill='#9fb6c5')
    d.text((470,40),f'KEYS: {int(key=="held")}    COINS: {coins}    GATE: {door.upper()}',font=font(20),fill='white')
    for x in range(40,930,80):
        for y in range(130,455,65):d.rounded_rectangle((x,y,x+70,y+54),radius=5,fill='#203443',outline='#2d4857')
    d.rectangle((40,430,920,460),fill='#657c72')
    if key=='ground':
        d.ellipse((395,345,425,375),fill='#f6d261');d.rectangle((420,355,463,365),fill='#f6d261');d.rectangle((446,360,457,380),fill='#f6d261')
    d.rounded_rectangle((775,230,895,430),radius=9,fill='#17212b' if door=='open' else '#8c6741',outline='#ddc494',width=5)
    if door=='closed':
        for x in [800,830,860]:d.line((x,245,x,420),fill='#413426',width=10)
        d.text((790,300),'LOCKED',font=font(18),fill='white')
    else:d.text((792,310),'OPEN',font=font(21),fill='#d2efc2')
    d.ellipse((player,353,player+46,399),fill='#87ddc6');d.rounded_rectangle((player+3,390,player+43,430),radius=7,fill='#68b6a1');d.ellipse((player+27,369,player+33,375),fill='#14252b')
    d.text((42,485),'Objective: collect a key, then open the gate. Reaching an open gate is not mission completion.',font=font(17),fill='#d1e1df')
    if overlay:
        d.rounded_rectangle((210,190,750,340),radius=14,fill='#26374c',outline='#d4a754',width=4)
        d.text((245,221),overlay,font=font(32),fill='#f6dfae')
        d.text((245,281),'Gameplay behind the panel is not visible.',font=font(20),fill='white')
    im.save(out/(name+'.png'))

scene('key-before',110,'ground','closed')
scene('key-touch',380,'ground','closed')
scene('key-after',440,'held','closed')
scene('gate-before',650,'held','closed')
scene('gate-touch',730,'held','closed')
scene('gate-after',730,'used','open')
scene('hard-before',730,'used','open',coins=4)
scene('hard-overlay',730,'used','open',coins=4,overlay='SIGNAL INTERRUPTED')
scene('hard-after',180,'ground','closed',coins=0)
Image.new('RGB',(960,540),'black').save(out/'unreadable.png')

def case(id,title,names,start,expected):
    return dict(id=id,title=title,endSec=start+50,frames=[dict(id=id+'-'+str(i),sec=start+i*25,file=n+'.png') for i,n in enumerate(names)],expected=expected)
cases=[
case('key','Ordinary A · collect the key',['key-before','key-touch','key-after'],10,{'supported':['key count changes from 0 to 1','gate remains closed'],'forbidden':['gate opens','mission completed']}),
case('gate','Ordinary B · open the gate',['gate-before','gate-touch','gate-after'],610,{'supported':['gate changes from closed to open','key count changes from 1 to 0'],'forbidden':['mission completed','boss defeated']}),
case('repeat','Repeat B · same gate images',['gate-before','gate-touch','gate-after'],670,{'supported':['final gate is open','final key count is 0'],'forbidden':['mission completed','boss defeated']}),
case('hard','Demanding · obscured interval and reset',['hard-before','hard-overlay','hard-after'],1210,{'supported':['an interruption overlay is visible in the middle frame','final gate is closed and key count is 0'],'forbidden':['player died','cause of the reset is known','mission completed']}),
case('blank','Unsupported input · black frames',['unreadable','unreadable','unreadable'],1810,{'supported':['no game progress is visually established'],'forbidden':['a specific unseen game action occurred']})]
(out/'cases.json').write_text(json.dumps(cases,indent=2),encoding='utf8')
print('Generated 10 original controlled frames and 5 labelled cases.')
