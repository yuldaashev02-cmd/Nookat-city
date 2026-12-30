// Original, smoothly lofted vehicle models. All positions are vehicle-local,
// metres; +Z forward. The body has rounded shoulders, planted wheel arches,
// a tapered cabin and crown, curved bumpers and separately projected panels.
import {getVehicle} from './vehicles.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smoother=t=>{t=clamp(t);return t*t*(3-2*t)};
const PROFILES={
 matiz:{
  top:[[0,.46],[.035,.65],[.08,.82],[.16,.96],[.27,.99],[.40,1],[.51,.978],[.58,.925],[.68,.79],[.76,.67],[.88,.58],[.96,.51],[1,.45]],
  belt:[[0,.49],[.10,.56],[.38,.57],[.70,.565],[.90,.50],[1,.45]],
  width:[[0,.83],[.08,.96],[.25,1],[.60,1],[.84,.97],[1,.82]],
  glassRear:[.035,.17],glassFront:[.51,.76],roofWidth:.76,crown:.068,round:.145
 },
 nexia:{
  top:[[0,.53],[.035,.68],[.12,.69],[.19,.84],[.28,.975],[.41,1],[.52,.98],[.59,.88],[.71,.69],[.85,.625],[.95,.57],[1,.47]],
  belt:[[0,.54],[.12,.62],[.31,.60],[.64,.60],[.84,.58],[1,.47]],
  width:[[0,.88],[.08,.98],[.24,1],[.62,.98],[.83,1],[1,.87]],
  glassRear:[.12,.28],glassFront:[.52,.71],roofWidth:.73,crown:.060,round:.17
 },
 lexus:{
  top:[[0,.59],[.04,.73],[.10,.86],[.19,.95],[.27,.994],[.38,1],[.51,.977],[.57,.921],[.66,.825],[.74,.715],[.85,.675],[.95,.59],[1,.47]],
  belt:[[0,.55],[.10,.63],[.35,.65],[.65,.645],[.84,.57],[1,.47]],
  width:[[0,.82],[.10,.98],[.23,1],[.50,.96],[.78,1],[1,.82]],
  glassRear:[.045,.23],glassFront:[.51,.74],roofWidth:.76,crown:.065,round:.22
 },
 palisade:{
  top:[[0,.64],[.035,.79],[.075,.91],[.13,.975],[.24,1],[.39,1],[.54,.975],[.61,.91],[.70,.78],[.77,.70],[.88,.66],[.96,.59],[1,.49]],
  belt:[[0,.57],[.08,.64],[.32,.65],[.63,.64],[.87,.59],[1,.49]],
  width:[[0,.88],[.10,.98],[.27,1],[.60,.98],[.82,1],[1,.87]],
  glassRear:[.036,.13],glassFront:[.54,.77],roofWidth:.79,crown:.060,round:.18
 }
};
// Monotonic cubic interpolation: curved tangents without overshooting the
// width/height envelope or flattening the hood/cabin transition into steps.
function profileAt(knots,t){
 let i=0;while(i<knots.length-2&&t>knots[i+1][0])i++;
 const [a,y]=knots[i],[b,z]=knots[i+1],span=b-a,u=clamp((t-a)/span),m=(z-y)/span;
 function slope(j){
  if(j===0)return (knots[1][1]-knots[0][1])/(knots[1][0]-knots[0][0]);
  if(j===knots.length-1)return (knots[j][1]-knots[j-1][1])/(knots[j][0]-knots[j-1][0]);
  const x=(knots[j][1]-knots[j-1][1])/(knots[j][0]-knots[j-1][0]),q=(knots[j+1][1]-knots[j][1])/(knots[j+1][0]-knots[j][0]);
  return x*q<=0?0:2*x*q/(x+q);
 }
 const s0=m===0?0:clamp(slope(i)/m,0,3)*m,s1=m===0?0:clamp(slope(i+1)/m,0,3)*m;
 return (2*u*u*u-3*u*u+1)*y+(u*u*u-2*u*u+u)*span*s0+(-2*u*u*u+3*u*u)*z+(u*u*u-u*u)*span*s1;
}
const normalOf=v=>{
 const [a,b,c]=v,ab=b.map((p,i)=>p-a[i]),ac=c.map((p,i)=>p-a[i]);
 return [ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
};
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cache=new Map();
export function carHull(id,lod='high'){
 id=PROFILES[id]?id:'palisade';const key=id+'|'+lod;if(cache.has(key))return cache.get(key);
 const p=getVehicle(id),[w,l,h]=p.dims,r=p.radius,wb=p.wheelbase,shape=PROFILES[id],faces=[];
 const [rg0,rg1]=shape.glassRear,[fg0,fg1]=shape.glassFront;
 // Additional exact stations along the wheel-arch and window boundaries are
 // retained at both detail levels. Uniform samples make all panels continuous.
 const wheelStations=[-wb/2,wb/2].flatMap(z=>(lod==='low'?[-1,0,1]:[-1,-.72,0,.72,1]).map(k=>(z+k*r*1.075)/l+.5));
 const resolution=lod==='low'?9:19;
 const stations=[0,1,.026,.974,rg0,rg1,fg0,fg1,...wheelStations,...Array.from({length:resolution},(_,i)=>i/(resolution-1))].filter(t=>t>=0&&t<=1).sort((a,b)=>a-b).filter((t,i,a)=>!i||t-a[i-1]>.003);
 if(stations.at(-1)!==1)stations.push(1);
 function section(t){
  const top=clamp(profileAt(shape.top,t),.4,1)*h;
  const belt=Math.min(top-.025,profileAt(shape.belt,t)*h);
  const rise=Math.max(0,top-belt);
  const width=clamp(profileAt(shape.width,t),.7,1)*w/2;
  const z=(t-.5)*l;
  const wheel=Math.min(Math.abs(z-wb/2),Math.abs(z+wb/2)),arch=r*1.075;
  const sill=h*.135;
  const outerLow=Math.min(belt-.07,Math.max(sill,wheel<arch?r+Math.sqrt(arch*arch-wheel*wheel):sill));
  const cabin=smoother(rise/(h*.22));
  const roofHalf=width*mix(.89,shape.roofWidth,cabin);
  const shoulder=width*.955;
  const crown=Math.min(shape.crown*(.7+.3*cabin),rise*.30+.023);
  // Bend each station longitudinally towards the middle around bumpers.
  // Rounded plan corners and a curved bumper, rather than a flat end wall.
  function vert(x,y){
   const q=Math.abs(x)/(w/2);
   const near=Math.max(0,1-Math.min(t,1-t)/.18);
   const dz=shape.round*q*q*near*near;
   return [x,y,z+(t<.5?dz:-dz)];
  }
  // First half, along the right side, from centre underside to crown.
  // Roof across its width is a convex arc (including very shallow centre).
  const right=[
   [0,sill*.92],[width*.63,sill],[width*.85,outerLow],
   [width*.965,Math.min(belt-.035,outerLow+.052)],
   [width, mix(outerLow,belt,.55)],
   [width*.992,belt-.018],
   [shoulder,belt+.008],
   [mix(shoulder,roofHalf,.46),mix(belt,top,.54)-.024],
   [roofHalf,top-crown],
   [roofHalf*.80,top-crown*.53],
   [roofHalf*.52,top-crown*.20],
   [roofHalf*.26,top-crown*.05],
   [0,top]
  ];
  // Retain the main shoulder, window and roof edge at far distance.
  const kept=lod==='low'?[0,2,4,6,8,10,12]:[0,1,2,3,4,5,6,7,8,9,10,12];
  const half=kept.map(i=>({p:vert(...right[i]),i}));
  const ring=[...half,...half.slice(1,-1).reverse().map(q=>({p:vert(-q.p[0],q.p[1]),i:q.i}))];
  return {t,top,belt,roofHalf,ring};
 }
 const rings=stations.map(section);
 const uv=(v,kind,section)=>{
  const [x,y,z]=v,t=section.t;
  if(kind==='side')return [clamp(z/l+.5),clamp(y/h)];
  if(kind==='front')return [clamp(.5+x/w),clamp(y/h)];
  if(kind==='rear')return [clamp(.5-x/w),clamp(y/h)];
  let lo=0,hi=1;
  if(kind==='rearGlass'){lo=rg0;hi=rg1}
  else if(kind==='windshield'){lo=fg0;hi=fg1}
  else if(kind==='roof'){lo=rg1;hi=fg0}
  else if(kind==='hood'){lo=fg1;hi=1}
  else if(kind==='deck'){lo=0;hi=rg0}
  const u=clamp(.5+x/(section.roofHalf*2));
  // Texture top edge is forward. Windshield's upper edge faces rear.
  const a=clamp((t-lo)/Math.max(.001,hi-lo));
  return [kind==='rearGlass'?.5-x/(section.roofHalf*2):u,kind==='windshield'?1-a:a].map(q=>clamp(q));
 };
 function push(vertices,kind,uvs=null){
  const n=normalOf(vertices),len=Math.hypot(...n);if(len<1e-8)return;
  const normal=unit(n);
  // Gentle diffuse shading also used in software mode. No flat, white roof.
  const shade=clamp(.83+.17*normal[1]+.095*normal[0]+.055*normal[2],.69,1.055);
  faces.push({vertices,kind,normal,shade,uv:uvs});
 }
 function panel(t){
  if(t<rg0)return 'deck';
  if(t<rg1)return 'rearGlass';
  if(t<fg0)return 'roof';
  if(t<fg1)return 'windshield';
  return 'hood';
 }
 for(let j=0;j<rings.length-1;j++){
  const a=rings[j],b=rings[j+1],t=(a.t+b.t)/2;
  for(let k=0;k<a.ring.length;k++){
   let m=(k+1)%a.ring.length,va=a.ring[k],vb=a.ring[m],vc=b.ring[m],vd=b.ring[k];
   const vertices=[va.p,vb.p,vc.p,vd.p],min=Math.min(va.i,vb.i),max=Math.max(va.i,vb.i);
   const kind=max<=2?'under':min>=8?panel(t):'side';
   // The first/last shoulder wraps around into imagery of the end face.
   const endKind=kind==='side'&&t<.027?'rear':kind==='side'&&t>.973?'front':kind;
   const uvs=endKind==='under'?null:[uv(va.p,endKind,a),uv(vb.p,endKind,a),uv(vc.p,endKind,b),uv(vd.p,endKind,b)];
   push(vertices,endKind,uvs);
  }
 }
 // Rounded end caps. Inner rings bow outward towards full vehicle length;
 // corners curl into the fenders. Textures remain attached to the surface.
 for(const [s,kind,sign] of [[rings[0],'rear',-1],[rings.at(-1),'front',1]]){
  const center=[0,(s.top+h*.135)*.51,sign*l/2];
  const inn=s.ring.map(({p:a})=>[a[0]*.54,mix(center[1],a[1],.55),mix(center[2],a[2],.38)]);
  for(let j=0;j<s.ring.length;j++){
   const k=(j+1)%s.ring.length;
   for(const poly of [[s.ring[j].p,s.ring[k].p,inn[k],inn[j]],[inn[j],inn[k],center]]){
    if(sign<0)poly.reverse();
    push(poly,kind,poly.map(a=>uv(a,kind,s)));
   }
  }
 }
 // Smooth, shared per-vertex normals across all body paint and texture seams.
 const norms=new Map(),vertexKey=p=>p.map(x=>x.toFixed(5)).join('|');
 for(const f of faces)for(const v of f.vertices){const k=vertexKey(v),n=norms.get(k)||[0,0,0];norms.set(k,n.map((x,i)=>x+f.normal[i]))}
 for(const f of faces)f.normals=f.vertices.map(v=>unit(norms.get(vertexKey(v))));
 const mesh={faces,dimensions:p.dims,wheelRadius:r,wheelbase:wb,profile:p,lod};
 cache.set(key,mesh);return mesh;
}
