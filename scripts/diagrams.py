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
print("ok")
