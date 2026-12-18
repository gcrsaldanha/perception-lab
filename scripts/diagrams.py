# Regenerates the SVG diagrams in docs/theory/img/:  python3 scripts/diagrams.py
import math, os
OUT = os.path.join(os.path.dirname(__file__), "..", "docs", "theory", "img")
INK="#1d2129"; MUTED="#6b7280"; ACC="#e0a100"; TEAL="#2a8089"; RED="#e4572e"; BG="#fbfaf7"
def svg(w,h,body,title):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="-apple-system, Segoe UI, Helvetica, Arial, sans-serif" role="img" aria-label="{title}">
<title>{title}</title>
<rect width="{w}" height="{h}" rx="14" fill="{BG}"/>
{body}
</svg>
'''
def L(x1,y1,x2,y2,c=INK,w=2,dash=None,cap="round"):
    d=f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}"{d}/>'
def T(x,y,s,size=14,c=INK,anchor="middle",weight="normal"):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{c}" text-anchor="{anchor}" font-weight="{weight}">{s}</text>'
def C(x,y,r,c=INK,stroke=None):
    st=f' stroke="{stroke}" stroke-width="2"' if stroke else ""
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{c}"{st}/>'
def P(pts,fill="none",stroke=INK,w=2,dash=None,op=1):
    d=f' stroke-dasharray="{dash}"' if dash else ""
    return f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x,y in pts)}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="{w}"{d}/>'
def eye(x,y,label=None,c=INK):
    s=f'<ellipse cx="{x}" cy="{y}" rx="13" ry="8" fill="white" stroke="{c}" stroke-width="2"/>'+C(x,y,4,c)
    if label: s+=T(x,y+28,label,13,c)
    return s
def extend(ex,ey,px,py,k):
    return ex+(px-ex)*k, ey+(py-ey)*k

# 1. Off-axis frustum, top-down, two panels
def frustum_panel(ox, eye_dx, title):
    b=[f'<clipPath id="c{ox}"><rect x="{ox}" y="0" width="340" height="300"/></clipPath><g clip-path="url(#c{ox})">']
    sy=150; sx0=ox+90; sx1=ox+250  # screen
    ex=ox+170+eye_dx; ey=270
    # scene box behind the screen
    b.append(P([(sx0,sy),(sx1,sy),(sx1,40),(sx0,40)],fill="#e8f3f4",stroke=TEAL,w=1.5,dash="5 4"))
    b.append(T((sx0+sx1)/2,32,"the 3D scene, behind the glass",12,TEAL))
    for sx in (sx0,sx1):
        x2,y2=extend(ex,ey,sx,sy,(40-ey)/(sy-ey))
        b.append(L(ex,ey,x2,y2,ACC,2))
    b.append("</g>")
    b.append(L(sx0,sy,sx1,sy,INK,6,cap="butt"))
    b.append(T(sx1+8,sy+5,"screen",12,INK,"start"))
    b.append(eye(ex,ey))
    b.append(T(ox+170,312,title,14,INK,"middle","600"))
    return "".join(b)
body = frustum_panel(10,0,"Eye centred: symmetric view") + frustum_panel(360,75,"Eye to the right: skewed view")
body += T(360,350,"The yellow lines always pass through the screen's edges. Moving the eye skews the view; the screen stays the window.",12,MUTED)
open(f"{OUT}/window-frustum.svg","w").write(svg(720,365,body,"Off-axis projection seen from above"))

# 2. Why things stretch: drawn for one eye, seen from another
b=[]
sy=170; b.append(L(120,sy,600,sy,INK,6,cap="butt")); b.append(T(606,sy+5,"screen",12,INK,"start"))
bx,by,br=455,120,26
b.append(C(bx,by,br,"#ffd9cc",RED)); b.append(T(bx+br+8,by-br+4,"ball behind the glass",12,RED,"start"))
ax,ay=150,320  # assumed eye (far left)
# tangent-ish rays: aim at ball edges perpendicular to view direction
dx,dy=bx-ax,by-ay; n=math.hypot(dx,dy); px,py=-dy/n,dx/n
hits=[]
for s in (1,-1):
    tx,ty=bx+s*br*px,by+s*br*py
    t=(sy-ay)/(ty-ay); hx=ax+(tx-ax)*t
    hits.append(hx); b.append(L(ax,ay,tx,ty,ACC,1.8))
b.append(L(min(hits),sy,max(hits),sy,RED,8,cap="butt"))
b.append(T(min(hits)-6,sy+22,"what gets drawn: a long smear",12,RED,"end"))
b.append(eye(ax,ay,"the eye the app assumes",ACC))
b.append(eye(470,320,"your real eye",INK))
b.append(L(470,310,(hits[0]+hits[1])/2,sy+6,MUTED,1.5,"4 4"))
b.append(T(360,388,"Seen from where it was drawn for, the smear is a ball. Seen from anywhere else, it's a stretched blob.",12,MUTED))
open(f"{OUT}/window-stretch.svg","w").write(svg(720,402,"".join(b),"Why off-centre objects look stretched"))

# 3. Ames room plan view
b=[]
ex,ey=300,340
nom=[(200,150),(400,150),(400,262),(200,262)]  # back-left, back-right, front-right, front-left
def k_of(x): return 1.5 if x<300 else 0.75
real=[extend(ex,ey,x,y,k_of(x)) for x,y in nom]
b.append(P(real,fill="#ffe8b0",stroke=ACC,w=3,op=0.55))
b.append(P(nom,stroke=TEAL,w=2.5,dash="8 6"))
for (x,y),(rx,ry) in zip(nom[:2],real[:2]):
    fx,fy=extend(ex,ey,x,y,max(1.08,k_of(x)*1.06))
    b.append(L(ex,ey,fx,fy,MUTED,1.2,"3 4"))
b.append(C(real[0][0]+22,real[0][1]+16,9,RED)); b.append(C(real[1][0]-22,real[1][1]+10,9,"#f3a712"))
b.append(T(real[0][0]+40,real[0][1]+21,"far: looks tiny",12,RED,"start"))
b.append(T(real[1][0]+12,real[1][1]+14,"near: looks huge",12,"#b07a00","start"))
b.append(T(410,145,"the room you see",13,TEAL,"start","600"))
b.append(T(real[0][0]-8,real[0][1]+40,"the real room",13,"#b07a00","end","600"))
b.append(eye(ex,ey,"peephole"))
b.append(T(300,395,"Plan view. Each corner slides along its line of sight, so from the peephole nothing changes.",12,MUTED))
open(f"{OUT}/ames-plan.svg","w").write(svg(600,410,"".join(b),"Ames room seen from above"))

# 4. Line up: side view of pieces slid along rays
b=[]
ex,ey=60,190; sx=250
b.append(L(sx,70,sx,330,INK,6,cap="butt")); b.append(T(sx,60,"screen",12))
pieces=[((sx,120),(sx,152),0.7,TEAL,"in front"),((sx,165),(sx,205),1.9,RED,"behind"),((sx,215),(sx,250),2.6,"#e0a100","far behind")]
for (x1,y1),(x2,y2),k,c,lab in pieces:
    for (x,y) in ((x1,y1),(x2,y2)):
        fx,fy=extend(ex,ey,x,y,max(k,1)*1.05); b.append(L(ex,ey,fx,fy,"#c9cdd6",1.2))
    a=extend(ex,ey,x1,y1,k); z=extend(ex,ey,x2,y2,k)
    b.append(L(a[0],a[1],z[0],z[1],c,7))
    b.append(L(x1,y1,x2,y2,c,3,"2 3"))
    b.append(T(a[0]-10 if k<1 else a[0]+10,(a[1]+z[1])/2+4,lab,12,c,"end" if k<1 else "start"))
b.append(eye(ex,ey,"secret spot"))
b.append(T(360,392,"Side view. Dotted: the flat picture on the screen. Solid: where each piece really is.",12,MUTED))
open(f"{OUT}/lineup-rays.svg","w").write(svg(720,410,"".join(b),"Line up pieces slid along lines of sight"))

# 5. Measure: the three illusions
def fins(x0,x1,y,d):
    f,s=14,11
    return "".join([L(x0,y,x0-d*f,y-s),L(x0,y,x0-d*f,y+s),L(x1,y,x1+d*f,y-s),L(x1,y,x1+d*f,y+s)])
b=[]
# Muller-Lyer
b.append(L(40,70,200,70,INK,2.5)); b.append(fins(40,200,70,1))
b.append(L(40,130,200,130,INK,2.5)); b.append(fins(40,200,130,-1))
b.append(T(120,180,"Müller-Lyer",14,INK,"middle","600")); b.append(T(120,198,"same length",12,MUTED))
# Ebbinghaus
cx=360
b.append(C(cx,62,10,INK))
for i in range(6):
    a=i/6*2*math.pi+math.pi/6; b.append(C(cx+30*math.cos(a),62+30*math.sin(a),15,"#9aa1ad"))
b.append(C(cx,140,10,INK))
for i in range(8):
    a=i/8*2*math.pi; b.append(C(cx+19*math.cos(a),140+19*math.sin(a),4,"#9aa1ad"))
b.append(T(cx,180,"Ebbinghaus",14,INK,"middle","600")); b.append(T(cx,198,"same size",12,MUTED))
# Zollner
for x,s in ((520,1),(570,-1),(620,1)):
    b.append(L(x,25,x,160,INK,2.5))
    for y in range(32,160,11): b.append(L(x-8,y-8*s,x+8,y+8*s,INK,1.3))
b.append(T(570,180,"Zöllner",14,INK,"middle","600")); b.append(T(570,198,"all parallel",12,MUTED))
open(f"{OUT}/measure-illusions.svg","w").write(svg(680,215,"".join(b),"Müller-Lyer, Ebbinghaus and Zöllner illusions"))

# 6. Change blindness: blink and flicker timelines
b=[]
def bar(x0,x1,y,c,label=None,h=26,tc="white"):
    out=f'<rect x="{x0}" y="{y}" width="{x1-x0}" height="{h}" rx="5" fill="{c}"/>'
    if label: out+=T((x0+x1)/2,y+h/2+5,label,12,tc)
    return out
ms=lambda t: 120+t*0.42  # 0..1300 ms -> x
b.append(T(30,48,"Blink mode",14,INK,"start","600"))
b.append(T(110,82,"your eyes",12,MUTED,"end")); b.append(bar(ms(0),ms(600),64,TEAL,"open")); b.append(bar(ms(600),ms(750),64,INK,"shut")); b.append(bar(ms(750),ms(1300),64,TEAL,"open"))
b.append(T(110,120,"the shelves",12,MUTED,"end")); b.append(bar(ms(0),ms(640),102,"#d9d2c4","version A",tc=INK)); b.append(bar(ms(640),ms(1300),102,"#f2c14e","version B",tc=INK))
b.append(L(ms(640),58,ms(640),136,RED,2,"4 3")); b.append(T(ms(640),152,"camera sees the blink: change now",12,RED))
b.append(T(30,196,"Flicker mode (Rensink, O'Regan &amp; Clark, 1997)",14,INK,"start","600"))
x=0
for i,(d,lab,c,tc) in enumerate([(240,"A","#d9d2c4",INK),(80,"","#8a8a8a",INK),(240,"B","#f2c14e",INK),(80,"","#8a8a8a",INK),(240,"A","#d9d2c4",INK),(80,"","#8a8a8a",INK),(240,"B","#f2c14e",INK)]):
    b.append(bar(ms(x),ms(x+d),212,c,lab,tc=tc)); x+=d
b.append(T(ms(120),258,"240 ms",11,MUTED)); b.append(T(ms(280),258,"80 ms blank",11,MUTED))
b.append(T(ms(1300)+10,229,"… until you find it",12,MUTED,"start"))
b.append(T(400,296,"Either way, the change makes no flash of its own: it hides inside a moment you don't notice.",12,MUTED))
open(f"{OUT}/change-blindness.svg","w").write(svg(800,312,"".join(b),"Change hidden in a blink, and the flicker method"))

# 7. Hollow face: why it turns to follow you (top view)
def face_panel(ox, hollow, title, note):
    b=[]
    rimy=150; cx=ox+170
    # profile: a bump of the face (convex toward the viewer = down the page)
    pts=[]
    for i in range(41):
        u=-1+i/20
        d=55*math.sqrt(max(0,1-u*u))+28*math.exp(-(u/0.12)**2)
        pts.append((cx+u*95, rimy+(d if not hollow else -d)))
    path="M"+" L".join(f"{x:.1f},{y:.1f}" for x,y in pts)
    b.append(f'<path d="{path}" fill="none" stroke="{TEAL}" stroke-width="4" stroke-linecap="round"/>')
    tip=pts[20]
    b.append(C(tip[0],tip[1],5,RED))
    b.append(T(tip[0]+12,tip[1]+(16 if not hollow else 14),"nose",12,RED,"start"))
    for ex,lab in ((cx-90,"A"),(cx+90,"B")):
        ey=330
        b.append(L(ex,ey-10,tip[0],tip[1],ACC,1.6,"5 4"))
        b.append(eye(ex,ey,f"eye at {lab}"))
    b.append(L(ox+60,rimy,ox+280,rimy,MUTED,1,"2 4")); b.append(T(ox+285,rimy+4,"rim",11,MUTED,"start"))
    b.append(T(cx,30,title,14,INK,"middle","600"))
    b.append(T(cx,388,note,12,MUTED))
    return "".join(b)
body=face_panel(10,False,"Real face (seen from above)","Moving A → B, the near nose slides against you.")
body+=face_panel(380,True,"Hollow mask (seen from above)","The far nose slides with you: the brain reads 'it turned'.")
open(f"{OUT}/hollow-face.svg","w").write(svg(740,405,body,"Why a hollow face seems to turn and follow you"))

# 8. Clap on the beat: asynchrony and the phone's own delay
b=[]
y=90; x0=60
b.append(L(x0,y,x0+620,y,MUTED,1.5))
for i in range(5):
    bx=x0+40+i*140
    b.append(L(bx,y-26,bx,y+26,ACC,3)); 
    if i==0: b.append(T(bx,y-34,"beat",12,"#b07a00"))
    cx=bx-14-(i%2)*6
    b.append(C(cx,y,7,"#2a8fbf"))
    if i==1: b.append(L(cx,y+34,bx,y+34,RED,2)); b.append(T((cx+bx)/2,y+52,"~40 ms early",12,RED))
b.append(T(x0+40-14,y-34+70+30,"",12))
b.append(T(30,40,"Most people's claps (blue) land just ahead of the beat (yellow).",14,INK,"start","600"))
# delay chain
yy=210
b.append(T(30,yy-20,"How the phone measures your clap",14,INK,"start","600"))
boxes=[("app plays click",TEAL),("speaker out","#5a6070"),("you hear it","#5a6070"),("you clap","#2a8fbf"),("mic in","#5a6070"),("app hears clap",TEAL)]
for i,(lab,c) in enumerate(boxes):
    bx=30+i*120
    b.append(f'<rect x="{bx}" y="{yy}" width="104" height="34" rx="6" fill="{c}"/>'+T(bx+52,yy+22,lab,12,"white"))
    if i<5: b.append(L(bx+106,yy+17,bx+118,yy+17,INK,2))
b.append(T(30,yy+70,"The speaker-out and mic-in delays are unknown, but their sum isn't: the app plays clicks and times how long",12,MUTED,"start"))
b.append(T(30,yy+88,"it takes to hear them through its own microphone, then subtracts that from every clap.",12,MUTED,"start"))
open(f"{OUT}/clap-timing.svg","w").write(svg(760,310,"".join(b),"Negative mean asynchrony and how the delay is measured"))
print("ok")
