import xml.etree.ElementTree as ET,json,math
from collections import Counter
r=ET.parse('/tmp/nookat.osm').getroot()
LAT,LON=40.2657054,72.6177976
S=111320; SX=S*math.cos(math.radians(LAT))
def coord(n):return [round((float(n.get('lon'))-LON)*SX,1),round((LAT-float(n.get('lat')))*S,1)]
nodes={n.get('id'):coord(n) for n in r.findall('node')}
def tags(el):return {x.get('k'):x.get('v') for x in el.findall('tag')}
def inside(p):return abs(p[0])<1450 and abs(p[1])<1650
roads=[]; buildings=[]; lands=[]; water=[]; pois=[]
for w in r.findall('way'):
 t=tags(w); p=[nodes[x.get('ref')] for x in w.findall('nd') if x.get('ref') in nodes]
 if len(p)<2 or not any(inside(a) for a in p):continue
 if 'highway' in t:
  typ=t['highway']
  if typ not in ['footway','pedestrian','steps','path','cycleway']:
   dist=0
   for i in range(1,len(p)):dist+=math.dist(p[i-1],p[i])
   if dist>0:
    roads.append(dict(p=p,t=typ,n=t.get('name',''),s=t.get('surface','')))
  continue
 if 'building' in t and len(p)>=4:
  if p[0]==p[-1]:p=p[:-1]
  if len(p)<3:continue
  if not all(abs(x)<1600 and abs(z)<1800 for x,z in p):continue
  typ=t['building']; h=None
  try:h=float(t.get('height','').split(' ')[0])
  except:
   try:h=float(t['building:levels'])*3.2
   except:pass
  buildings.append(dict(p=p,t=typ,h=h))
 if 'waterway' in t:
  water.append(p)
 if 'landuse' in t and len(p)>=4 and p[0]==p[-1] and t['landuse'] not in ['residential']:
  lands.append(dict(p=p[:-1],t=t['landuse']))
 if t.get('name') and t.get('amenity') in ['school','hospital','marketplace','townhall','bus_station','fuel','college','theatre']:
  px=sum(a[0] for a in p)/len(p);pz=sum(a[1] for a in p)/len(p)
  pois.append(dict(x=round(px,1),z=round(pz,1),n=t['name'],t=t['amenity']))
for n in r.findall('node'):
 t=tags(n)
 if t.get('name') and t.get('amenity') in ['hospital','bus_station','marketplace','school','townhall','fuel','college','theatre']:
  x,z=coord(n);pois.append(dict(x=x,z=z,n=t['name'],t=t['amenity']))
data=dict(origin=[LAT,LON],bbox=[72.602,40.252,72.634,40.28],roads=roads,buildings=buildings,lands=lands,water=water,pois=pois,attribution='© OpenStreetMap contributors — ODbL 1.0')
with open('dist/nookat-map.json','w') as f:json.dump(data,f,ensure_ascii=False,separators=(',',':'))
print(len(roads),len(buildings),len(pois))
print(sorted([(min(math.hypot(*p) for p in x['p']),x['t'],x['n'],x['p'][:2]) for x in roads])[:15])
