"""Routes de la carte de campagne (Kenbu), calculées d'avance : chemin le plus facile entre deux provinces sur la gravure,
en évitant le relief hachuré (sombre) et la mer. Résultat : src/ui/carteRoutes.json (positions et routes, en pixels de la carte 1344 x 756).

  python3 tools/campagne/routes.py <carte.png> [src/ui/carteRoutes.json]

<carte.png> : la carte complète d'Hervé (kenbu/sources/carte-campagne/carte-agrandie.png dans le dossier du projet).
Positions des provinces (P) mesurées à l'œil sur cette carte : à refaire si la carte change de géométrie."""
import sys, json, heapq
import numpy as np
from PIL import Image, ImageFilter
OUT = sys.argv[2] if len(sys.argv) > 2 else 'src/ui/carteRoutes.json'
im=Image.open(sys.argv[1]).convert('RGB').resize((672,378),Image.LANCZOS)
# ---- mer : peu de détail (papier lisse) ou bleutée, élargie un peu
a=np.asarray(im).astype(float); g=np.asarray(im.convert('L')).astype(float)
def blur(x,r):
    c=np.cumsum(np.cumsum(np.pad(x,((r+1,r),(r+1,r)),mode='edge'),0),1)
    k=2*r+1; return (c[k:,k:]-c[:-k,k:]-c[k:,:-k]+c[:-k,:-k])/(k*k)
m=blur(g,6); sd=np.sqrt(np.maximum(blur(g*g,6)-m*m,0))
br=blur(a[...,2]-a[...,0],3); blue=br>-13
sea=blue|(sd<9)
sea=np.asarray(Image.fromarray((sea*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(11)))>0
# côte nord d'Etchū à Echigo, tracée à la main : le papier lisse n'y était pas reconnu comme la mer et la route passait au large (22/12/2026)
from PIL import ImageDraw
cote=[(560,0),(560,60),(640,60),(655,112),(672,116),(700,111),(735,102),(770,98),(792,89),(812,79),(850,76),(872,66),(892,54),(910,48),(930,32),(950,12),(958,0)]
large=Image.new('L',(672,378),0); ImageDraw.Draw(large).polygon([(x/2,y/2) for x,y in cote],fill=1); sea|=np.asarray(large)>0

# ---- routes : Dijkstra à demi-résolution, coût fort dans le relief, interdit en mer, puis lissage
g=np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(3))).astype(float)
dark=np.clip((225-g)/110,0,1)
cost=1+9*dark**1.5; cost[sea]=400
cost[:10]+=60; cost[-10:]+=60; cost[:,:10]+=60; cost[:,-10:]+=60 # jamais au bord de la feuille
P={'Harima':(95,440),'Settsu':(275,497),'Kii':(330,640),'Ise':(482,528),'Echizen':(430,230),'Ōmi':(445,392),'Mikawa':(655,452),'Hida':(660,290),'Etchū':(622,155),'Shinano':(790,180),'Kai':(960,290),'Suruga':(880,442),'Sagami':(1110,392),'Musashi':(1200,250),'Echigo':(930,60),'Kōzuke':(1080,160),'Shimotsuke':(1270,120),'Tamba':(225,365),'Kazusa':(1270,395),'Izu':(1003,510),'Tōtōmi':(738,470)}
H,W=cost.shape
nb=[(1,0,1),(-1,0,1),(0,1,1),(0,-1,1),(1,1,1.414),(1,-1,1.414),(-1,1,1.414),(-1,-1,1.414)]
def tree(s):
    sx,sy=s[0]//2,s[1]//2
    D=np.full((H,W),np.inf); D[sy,sx]=0; prev={}; q=[(0,sx,sy)]
    while q:
        d,x,y=heapq.heappop(q)
        if d>D[y,x]: continue
        for dx,dy,w in nb:
            X,Y=x+dx,y+dy
            if 0<=X<W and 0<=Y<H:
                nd=d+w*(cost[y,x]+cost[Y,X])/2
                if nd<D[Y,X]: D[Y,X]=nd; prev[(X,Y)]=(x,y); heapq.heappush(q,(nd,X,Y))
    return prev,(sx,sy)
def path(prev,s,t):
    tx,ty=t[0]//2,t[1]//2; pts=[(tx,ty)]
    while pts[-1]!=s: pts.append(prev[pts[-1]])
    p=np.array(pts[::-1],float)
    for _ in range(25): p[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4
    p=p[::5].tolist()+[list(pts[0])]
    return [[int(round(x*2)),int(round(y*2))] for x,y in p]
names=list(P); out={}
for i,a in enumerate(names):
    prev,s=tree(P[a])
    for b in names[i+1:]: out[a+'|'+b]=path(prev,s,P[b])
json.dump({'pos':P,'routes':out},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'routes ->',OUT)
