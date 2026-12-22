"""Rose des vents japonaise de la carte de campagne (« Carte du ciel », choix B d'Hervé le 22/12/2026) :
les douze branches terrestres (nord = 子, le Rat, en haut, en bengara) autour de la Grande Ourse et de nuages.
Dessin exporté en image, pour ne dépendre d'aucune police dans le jeu.
Usage : python3 tools/campagne/rose.py && node tools/campagne/rose.mjs   (écrit src/assets/campagne/rose-ciel.webp)"""
import math
B="子丑寅卯辰巳午未申酉戌亥"
ink="#4f3c2a"; red="#8f4536"
def P(r,a): t=math.radians(a-90); return (r*math.cos(t),r*math.sin(t))
def f(p): return "%.1f,%.1f"%p
def ring(r,w): return f'<circle r="{r}" fill="none" stroke="{ink}" stroke-width="{w}"/>'
def rose():
    s='<g filter="url(#h)">'+ring(97,1.7)+ring(93.5,.8)+ring(62,1.3)
    for i in range(12):
        a=i*30+15; s+=f'<path d="M{f(P(62,a))}L{f(P(93.5,a))}" stroke="{ink}" stroke-width="1"/>'
    for i in range(72):
        a=i*5; s+=f'<path d="M{f(P(62,a))}L{f(P(58.5 if i%6 else 55,a))}" stroke="{ink}" stroke-width="{.7 if i%6 else 1.3}"/>'
    st=[(-32,-20),(-18,-27),(-4,-22),(9,-15),(13,1),(32,3),(33,-15)]
    s+=f'<path d="M{" L".join(f(p) for p in st)} L{f(st[3])}" fill="none" stroke="{ink}" stroke-width="1.2"/>'
    for p in st: s+=f'<circle cx="{p[0]}" cy="{p[1]}" r="3.4" fill="#efe6d2" stroke="{ink}" stroke-width="1.3"/>'
    def cl(x,y,k):return f'<g transform="translate({x},{y}) scale({k})" fill="none" stroke="{ink}" stroke-width="1.3" stroke-linecap="round"><path d="M-26,6c-6,-1 -7,-9 0,-10c0,-8 11,-10 14,-4c4,-7 15,-5 15,3c7,-2 11,6 6,10M-16,1c0,-5 7,-6 8,-1M-1,0c0,-5 8,-6 8,0M-22,10c12,-4 22,3 34,0s16,-1 20,-3M-10,15c10,-3 18,2 28,-1"/></g>'
    s+=cl(-16,22,.95)+cl(22,38,.55)
    s+=f'<path d="M{f(P(53,0))}l-4.5,9h9z" fill="{red}"/>'
    s+='</g>'
    for i,c in enumerate(B):
        card=i%3==0
        s+=f'<g transform="rotate({i*30}) translate(0,-78)"><text text-anchor="middle" y="{7.6 if card else 6.6}" font-size="{22 if card else 18.5}" font-weight="{800 if card else 600}" fill="{red if i==0 else ink}" opacity="{1 if card else .82}">{c}</text></g>'
    return f'<svg viewBox="-101 -101 202 202" style="width:SZ"><defs><filter id="h" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="1" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2"/></filter></defs>{s}</svg>'
import sys
open(sys.argv[1] if len(sys.argv)>1 else '/tmp/rose-ciel.html','w').write('<meta charset=utf8><link href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@600;800&display=swap" rel="stylesheet"><style>body{margin:0}text{font-family:"Shippori Mincho",serif}svg{display:block}</style>'+rose().replace("SZ","516px"))
