import xml.etree.ElementTree as ET,json,math
from pathlib import Path
r=ET.parse('/tmp/nookat.osm').getroot()
f=Path('dist/nookat-map.json');D=json.loads(f.read_text())
lat,lon=D['origin'];sx=111320*math.cos(math.radians(lat))
def coord(n):return [round((float(n.get('lon'))-lon)*sx,1),round((lat-float(n.get('lat')))*111320,1)]
N={n.get('id'):coord(n) for n in r.findall('node')}
def tags(x):return {t.get('k'):t.get('v') for t in x.findall('tag')}
def inside(p,x,z):
 b=False
 for i,a in enumerate(p):
  c=p[i-1]
  if (a[1]>z)!=(c[1]>z) and x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0]:b=not b
 return b
def segdist(p,a,b):
 dx=b[0]-a[0];dz=b[1]-a[1];l=dx*dx+dz*dz
 if not l:return math.dist(p,a)
 t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l))
 return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
def dist(p,b):return 0 if inside(b['p'],*p) else min(segdist(p,a,b['p'][i-1]) for i,a in enumerate(b['p']))
def clean(n):return n.replace("''","").strip()
cats={'restaurant','cafe','fast_food','bank','pharmacy','marketplace','townhall','hospital','theatre','bus_station','college','school','fuel','taxi','post_office','ice_cream','clinic','kindergarten','doctors','place_of_worship'}
buildings={tuple(tuple(p) for p in b['p']):b for b in D['buildings']}
places=[]
for w in r.findall('way'):
 t=tags(w);p=[N[x.get('ref')] for x in w.findall('nd') if x.get('ref') in N]
 if not p:continue
 x=sum(q[0] for q in p)/len(p);z=sum(q[1] for q in p)/len(p)
 if p[0]==p[-1]:p=p[:-1]
 b=buildings.get(tuple(tuple(q) for q in p))
 cat=t.get('shop') if t.get('shop') not in (None,'no') else t.get('amenity','')
 name=clean(t.get('name',''))
 if b:
  if cat:b['cat']=cat
  if name and (cat or b['t'] in ['school','hospital','mosque','commercial']) and abs(x)<950 and abs(z)<950:
   b['n']=name
  if 'building:material' in t:b['mat']=t['building:material']
  if 'roof:material' in t:b['roofmat']=t['roof:material']
 if name and (cat in cats or ('shop' in t and t['shop']!='no')) and abs(x)<1400 and abs(z)<1500:
  places.append({'x':round(x,1),'z':round(z,1),'n':name,'t':cat,'id':'w'+w.get('id')})
for n in r.findall('node'):
 t=tags(n);x,z=coord(n);name=clean(t.get('name',''));cat=t.get('shop') if t.get('shop') not in (None,'no') else t.get('amenity','')
 if not name or not (cat in cats or ('shop' in t and t['shop']!='no')) or abs(x)>1400 or abs(z)>1500:continue
 places.append({'x':x,'z':z,'n':name,'t':cat,'id':'n'+n.get('id')})
 if cat in ['taxi','bus_station','marketplace']:continue
 candidates=[b for b in D['buildings'] if abs(b['p'][0][0]-x)<80 and abs(b['p'][0][1]-z)<80]
 if candidates:
  b=min(candidates,key=lambda b:dist([x,z],b));dd=dist([x,z],b)
  if dd<12:
   b.setdefault('shops',[])
   if name not in [q['n'] for q in b['shops']]:b['shops'].append({'n':name,'t':cat,'x':x,'z':z})
   if not b.get('n'):b['n']=name;b['cat']=cat
# Keep unique and concise names; no contact info or personal attributes.
places.sort(key=lambda p:(p['t']!='marketplace',abs(p['x'])+abs(p['z'])))
D['places']=places
D['market']={'p':next(l['p'] for l in D['lands'] if l['t']=='retail'),'name':'Ноокат борбордук базары','reference':'2011 Wikimedia Commons: Betta27 (public domain)','photo':'assets/bazaar-2011.jpg'}
# Append new actual public landmarks to navigator, deduplicate.
for p in places:
 if not any(q['n']==p['n'] and math.hypot(q['x']-p['x'],q['z']-p['z'])<35 for q in D['pois']):
  D['pois'].append({k:v for k,v in p.items() if k!='id'})
f.write_text(json.dumps(D,ensure_ascii=False,separators=(',',':')))
print('mapped public places', len(places),'labeled buildings',sum('n' in b for b in D['buildings']),'navigation',len(D['pois']))
