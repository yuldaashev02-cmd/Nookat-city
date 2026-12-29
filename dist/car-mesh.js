// Original profile-based, closed vehicle hulls. Forward is +Z. Texture coordinates
// use orthographic front/side/rear photographs projected onto real geometry.
// No camera-facing car billboards; wheels are independent of the body.
import {getVehicle} from './vehicles.js';
const SHAPES={
 matiz:[.43,.71,.82,.93,.99,1,1,1,1,.99,.92,.83,.72,.67,.62,.55,.43],
 nexia:[.48,.72,.74,.75,.85,.95,.99,1,1,.99,.88,.73,.66,.64,.60,.56,.42],
 lexus:[.66,.74,.82,.94,.97,.99,1,1,.99,.97,.89,.77,.71,.68,.65,.60,.46],
 palisade:[.64,.76,.94,.97,1,1,1,1,1,.98,.91,.78,.69,.68,.66,.63,.45]
};
const Z=[0,.03,.07,.12,.18,.24,.30,.38,.46,.54,.62,.70,.78,.84,.90,.95,1];
const cache=new Map();
const mix=(a,b,t)=>a+(b-a)*t;
export function carHull(id){
 id=SHAPES[id]?id:'palisade';if(cache.has(id))return cache.get(id);
 const p=getVehicle(id),[w,l,h]=p.dims,r=p.radius,wb=p.wheelbase,faces=[];
 const sections=Z.map((t,i)=>{
  const top=SHAPES[id][i]*h,z=(t-.5)*l;
  // Rounded bumpers and shoulders; lower body clears the wheel arches.
  const end=Math.min(t,1-t),width=w*.5*(.78+.22*Math.min(1,end/.11));
  const wheel=Math.min(Math.abs(z-wb/2),Math.abs(z+wb/2)),arch=r*1.075;
  const low=Math.min(top*.78,Math.max(h*.135,wheel<arch?r+Math.sqrt(arch*arch-wheel*wheel):0));
  const belt=Math.max(low+.035,Math.min(top-.05,h*(id==='matiz'?.57:id==='nexia'?.62:.63)));
  const roofWidth=width*(top>h*.79?(id==='nexia'?.75:.82):.84);
  return {z,top,low,belt,width,roofWidth,ring:[
   [-width*.80,low,z],[-width*.98,mix(low,belt,.5),z],[-width,belt,z],[-roofWidth,top-.025,z],
   [roofWidth,top-.025,z],[width,belt,z],[width*.98,mix(low,belt,.5),z],[width*.80,low,z]
  ]}
 });
 const uv=(a,kind)=>kind==='side'?[(a[2]/l+.5),a[1]/h]:kind==='front'?[.5+a[0]/w,a[1]/h]:[.5-a[0]/w,a[1]/h];
 function add(vertices,kind,shade=1){
  const a=vertices[0],b=vertices[1],c=vertices[2],ab=b.map((n,i)=>n-a[i]),ac=c.map((n,i)=>n-a[i]);
  const normal=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
  if(Math.hypot(...normal)<1e-7)return;
  // Orient outward (all sections ordered from back to front).
  const centroid=a.map((_,i)=>vertices.reduce((s,p)=>s+p[i],0)/vertices.length);
  const outward=[centroid[0],centroid[1]-h*.45,kind==='front'?1:kind==='rear'?-1:0];
  if(normal.reduce((s,n,i)=>s+n*outward[i],0)<0)vertices.reverse();
  faces.push({vertices,kind,shade,uv:kind==='paint'||kind==='under'?null:vertices.map(a=>uv(a,kind))});
 }
 for(let i=0;i<sections.length-1;i++){
  const a=sections[i],b=sections[i+1],slope=(b.top-a.top)/(b.z-a.z);
  for(let j=0;j<8;j++){
   const k=(j+1)%8,vs=[a.ring[j],a.ring[k],b.ring[k],b.ring[j]];
   if(j===7){add(vs,'under',.65);continue}
   if(j===3){const kind=slope>.32?'rear':slope<-.32?'front':'paint';add(vs,kind,kind==='paint'?1.18:1.05)}
   else add(vs,'side',j===0||j===6?.88:1);
  }
 }
 for(const [s,kind] of [[sections[0],'rear'],[sections.at(-1),'front']]){
  // End cap triangulated as a fan. End-on lamps, grilles, bumpers, plates and
  // window details come from the matching model, and stay fixed in world space.
  const center=[0,(s.top+s.low)/2,s.z];
  for(let j=0;j<8;j++)add([center,s.ring[j],s.ring[(j+1)%8]],kind);
 }
 const mesh={faces,dimensions:p.dims,wheelRadius:r,wheelbase:wb,profile:p};
 cache.set(id,mesh);return mesh;
}
