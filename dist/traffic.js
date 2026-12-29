import {body,circleHits,rectangleDepth,NPC} from './physics.js';
import {turnIntent} from './motion.js';
import {getVehicle,bodySize} from './vehicles.js';
// Simulated city traffic on the existing real OSM road graph. Signal timing,
// traffic volumes and pedestrian movements are not live or surveyed data.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,id=p=>p.join(',');
const major=new Set(['trunk','trunk_link','secondary','tertiary']);
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function signalState(s,heading,time){let t=(time+s.phase)%36;if(s.crossing)return t<21?'green':t<24?'yellow':'red';let north=Math.abs(Math.cos(heading))>=Math.abs(Math.sin(heading));return north?(t<14?'green':t<17?'yellow':'red'):(t>=18&&t<32?'green':t>=32&&t<35?'yellow':'red')}
function projection(x,z,s){let dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],t=clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(s.l*s.l),0,1),a=lerp(s.a[0],s.b[0],t),b=lerp(s.a[1],s.b[1],t);return {x:a,z:b,t,d:Math.hypot(a-x,b-z),s}}
const vehicleBody=(v,x=v.x,z=v.z,angle=v.angle)=>body(x,z,angle,...(v.model?bodySize(getVehicle(v.model)):(NPC[v.kind]||NPC.sedan)));
function pos(e,t){return {x:lerp(e.a[0],e.b[0],t/e.l)-e.dz*e.offset,z:lerp(e.a[1],e.b[1],t/e.l)+e.dx*e.offset}}
// C1 continuous lane transition around a node. A cubic Hermite/Bezier curve
// joins the lane offsets with tangents to both roads, instead of sliding
// linearly toward the next road while rotating in place.
export function cornerPose(incoming,outgoing,dist){
 const r=Math.min(6,incoming.l*.44,outgoing.l*.44),t=clamp((dist+r)/(2*r),0,1),u=1-t,k=2*r/3;
 const a=pos(incoming,incoming.l-r),d=pos(outgoing,r);
 const b={x:a.x+incoming.dx*k,z:a.z+incoming.dz*k},c={x:d.x-outgoing.dx*k,z:d.z-outgoing.dz*k};
 const value=(axis)=>u*u*u*a[axis]+3*u*u*t*b[axis]+3*u*t*t*c[axis]+t*t*t*d[axis];
 const derivative=(axis)=>3*u*u*(b[axis]-a[axis])+6*u*t*(c[axis]-b[axis])+3*t*t*(d[axis]-c[axis]);
 const dx=derivative('x'),dz=derivative('z');
 return {x:value('x'),z:value('z'),angle:Math.hypot(dx,dz)>.001?Math.atan2(dx,dz):incoming.angle,r};
}
export function trafficPose(v){
 if(v.prev){const r=Math.min(6,v.prev.l*.44,v.e.l*.44);if(v.u<r)return cornerPose(v.prev,v.e,v.u)}
 if(v.next){const r=Math.min(6,v.e.l*.44,v.next.l*.44);if(v.e.l-v.u<r)return cornerPose(v.e,v.next,v.u-v.e.l)}
 return {...pos(v.e,v.u),angle:v.e.angle}
}

export class CityTraffic{
 constructor(segments,signals,bounds,blocked){this.segments=segments;this.bounds=bounds;this.blocked=blocked;this.edges=[];this.nodes=new Map();this.clock=0;this.seed=15887;this.vehicles=[];this.people=[];
 for(let s of segments){if(s.l<.7||s.w<5.4||!this.inside((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2,90))continue;this.addEdge(s,s.a,s.b);if(!s.oneway)this.addEdge(s,s.b,s.a)}
 this.signals=signals.map((p,i)=>{let n=this.nearest(p.x,p.z),angle=Math.atan2(n.s.b[0]-n.s.a[0],n.s.b[1]-n.s.a[1]),approaches=[];for(let e of this.edges)if(Math.hypot(e.b[0]-p.x,e.b[1]-p.z)<7&&!approaches.some(a=>Math.abs(angleDiff(a.angle,e.angle))<.55))approaches.push({angle:e.angle,w:e.s.w});if(!approaches.length)approaches=[{angle,w:n.s.w},{angle:angle+Math.PI,w:n.s.w}];return {...p,phase:i*7+4,angle,w:n.s.w,approaches:approaches.slice(0,4)}});
 // Crossings at mapped signal approaches, plus illustrative crossings near the center where no survey is available.
 this.crossings=this.signals.map(s=>({x:s.x,z:s.z,angle:s.angle,w:s.w,signal:s}));for(let p of [[-81,-6],[7,26],[63,74],[230,157],[-150,15]]){let n=this.nearest(...p);if(n&&n.s.w>5&&!this.crossings.some(c=>Math.hypot(c.x-n.x,c.z-n.z)<22))this.crossings.push({x:n.x,z:n.z,w:n.s.w,angle:Math.atan2(n.s.b[0]-n.s.a[0],n.s.b[1]-n.s.a[1]),signal:null})}}
 rnd(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296}
 inside(x,z,d=0){let b=this.bounds;return x>b.minX-d&&x<b.maxX+d&&z>b.minZ-d&&z<b.maxZ+d}
 nearest(x,z){let best=null;for(let s of this.segments){if(s.l<.7)continue;let q=projection(x,z,s);if(!best||q.d<best.d)best=q}return best}
 addEdge(s,a,b){let dx=(b[0]-a[0])/s.l,dz=(b[1]-a[1])/s.l,e={a,b,s,dx,dz,l:s.l,angle:Math.atan2(dx,dz),offset:s.oneway?0:Math.min(2.5,Math.max(.8,s.w*.24)),from:id(a),to:id(b)};this.edges.push(e);if(!this.nodes.has(e.from))this.nodes.set(e.from,[]);this.nodes.get(e.from).push(e)}
 nearSignal(x,z,heading,range=50){let dx=Math.sin(heading),dz=Math.cos(heading),best=null;for(let s of this.signals){let vx=s.x-x,vz=s.z-z,f=vx*dx+vz*dz,lateral=Math.abs(vx*dz-vz*dx);if(f<-.5||f>range||lateral>Math.max(5,s.w*.7))continue;if(!best||f<best.distance)best={signal:s,distance:f,state:signalState(s,heading,this.clock)}}return best}
 next(e){let opts=(this.nodes.get(e.to)||[]).filter(q=>this.inside(q.b[0],q.b[1],40));let forward=opts.filter(q=>q.to!==e.from);if(forward.length)opts=forward;if(!opts.length)return null;return opts.reduce((best,q)=>{let score=Math.cos(angleDiff(q.angle,e.angle))*1.5+(q.s.n&&q.s.n===e.s.n?.9:0)+this.rnd()*1.4;return !best||score>best.score?{score,q}:best},null).q}
 spawnCar(player,i,v){v=v||{id:i,kind:['sedan','hatchback','suv','suv','sedan','suv'][i%6],model:['nexia','matiz','lexus','palisade','nexia','palisade'][i%6],color:['#e5e5dc','#233744','#507a8b','#b6b9b6','#96574e','#efe9da','#5d615b'][i%7],enabled:true};let pool=this.edges.filter(e=>e.l>4&&Math.min(Math.hypot(e.a[0]-player.x,e.a[1]-player.z),Math.hypot(e.b[0]-player.x,e.b[1]-player.z))<350),best=null;for(let j=0;j<100;j++){let e=pool[Math.floor(this.rnd()*pool.length)];if(!e)break;let u=e.l*(.12+this.rnd()*.76),p=pos(e,u),d=Math.hypot(p.x-player.x,p.z-player.z);if(d<23||d>315||this.blocked(p.x,p.z)||!this.inside(p.x,p.z,-5)||this.vehicles.some(q=>q!==v&&q.active&&q.enabled&&Math.hypot(q.x-p.x,q.z-p.z)<10))continue;let f=(p.x-player.x)*Math.sin(player.angle)+(p.z-player.z)*Math.cos(player.angle),side=Math.abs((p.x-player.x)*Math.cos(player.angle)-(p.z-player.z)*Math.sin(player.angle)),score=(major.has(e.s.t)?3:0)+this.rnd()*3-Math.abs(d-100)*.012+(i<6&&f>20&&side<22?7:0);if(!best||score>best.score)best={e,u,p,score}}
 if(!best){v.active=false;return v}return Object.assign(v,{active:true,e:best.e,u:best.u,...best.p,angle:best.e.angle,velocity:6+this.rnd()*3,cruise:9+this.rnd()*4,braking:false,next:null,prev:null,acceleration:0,indicator:0,wheelPhase:0,steerVisual:0})}
 spawnPed(player,i,p){p=p||{id:i,coat:['#a26e4e','#516b7e','#4c6357','#b3aa97','#724657','#997d49','#333b43'][i%7],pants:['#323a46','#55504b','#3f483e'][i%3],skin:['#d0ad91','#b6896b','#c5a180'][i%3],height:1.53+this.rnd()*.3,pace:1+this.rnd()*.45,walk:0,enabled:true};let a,b,crossing=null;
 if(i%6===0){let c=this.crossings.filter(q=>Math.hypot(q.x-player.x,q.z-player.z)<260);if(c.length){let c0=c[Math.floor(this.rnd()*c.length)],off=c0.w/2+.9;a=[c0.x+Math.cos(c0.angle)*off,c0.z-Math.sin(c0.angle)*off];b=[c0.x-Math.cos(c0.angle)*off,c0.z+Math.sin(c0.angle)*off];if(!this.blocked(...a)&&!this.blocked(...b))crossing=c0;else a=null}}
 if(!a){let pool=this.edges.filter(e=>e.l>10&&Math.min(Math.hypot(e.a[0]-player.x,e.a[1]-player.z),Math.hypot(e.b[0]-player.x,e.b[1]-player.z))<230),best=null;for(let j=0;j<74;j++){let e=pool[Math.floor(this.rnd()*pool.length)];if(!e)break;let k=(e.s.w/2+1.35)*(this.rnd()>.5?1:-1),aa=[lerp(e.a[0],e.b[0],.08)-e.dz*k,lerp(e.a[1],e.b[1],.08)+e.dx*k],bb=[lerp(e.a[0],e.b[0],.92)-e.dz*k,lerp(e.a[1],e.b[1],.92)+e.dx*k],x=(aa[0]+bb[0])/2,z=(aa[1]+bb[1])/2,d=Math.hypot(x-player.x,z-player.z);if(d<15||d>200||this.blocked(x,z)||this.blocked(...aa)||this.blocked(...bb))continue;let f=(x-player.x)*Math.sin(player.angle)+(z-player.z)*Math.cos(player.angle),side=Math.abs((x-player.x)*Math.cos(player.angle)-(z-player.z)*Math.sin(player.angle)),score=this.rnd()*2+(major.has(e.s.t)?2:0)-Math.abs(d-65)*.01+(i<8&&f>5&&side<20?6:0);if(!best||score>best.score)best={aa,bb,score}}
 if(!best){p.active=false;return p}a=best.aa;b=best.bb}
 let t=crossing?0:this.rnd(),dir=1;return Object.assign(p,{active:true,a,b,t,dir,crossing,wait:crossing?2+this.rnd()*3:0,x:lerp(a[0],b[0],t),z:lerp(a[1],b[1],t),angle:Math.atan2(b[0]-a[0],b[1]-a[1]),walking:!crossing})}
 configure(level,player){let n=level==='low'?12:level==='high'?34:22,m=level==='low'?14:level==='high'?40:26;
 for(let i=this.vehicles.length;i<n;i++)this.vehicles.push(this.spawnCar(player,i));for(let i=this.people.length;i<m;i++)this.people.push(this.spawnPed(player,i));this.vehicles.forEach((v,i)=>v.enabled=i<n);this.people.forEach((p,i)=>p.enabled=i<m)}
 update(dt,player){this.clock+=dt;let cars=this.vehicles.filter(v=>v.active&&v.enabled),people=this.people.filter(p=>p.active&&p.enabled);
 for(let p of this.people){if(!p.enabled)continue;if(!p.active||Math.hypot(p.x-player.x,p.z-player.z)>300){this.spawnPed(player,p.id,p);continue}if(p.wait>0){p.wait-=dt;p.walking=false;continue}if(p.crossing&&(p.t<.001||p.t>.999)){let c=p.crossing;if(c.signal&&signalState(c.signal,c.angle,this.clock)!=='red'||cars.some(v=>Math.hypot(v.x-c.x,v.z-c.z)<8&&v.velocity>2)){p.wait=.4;p.walking=false;continue}}
 let l=Math.hypot(p.b[0]-p.a[0],p.b[1]-p.a[1]),t=p.t+p.dir*dt*p.pace/l,x=lerp(p.a[0],p.b[0],clamp(t,0,1)),z=lerp(p.a[1],p.b[1],clamp(t,0,1));if(this.blocked(x,z)){p.dir*=-1;p.wait=.6;p.walking=false;continue}if(circleHits(body(player.x,player.z,player.angle,player.halfW,player.halfL),x,z,.36)){p.wait=.25;p.walking=false;continue}p.t=clamp(t,0,1);p.x=x;p.z=z;p.walk+=dt*p.pace*7;p.walking=true;p.angle=Math.atan2(p.b[0]-p.a[0],p.b[1]-p.a[1])+(p.dir<0?Math.PI:0);if(t>1||t<0){p.dir*=-1;p.wait=p.crossing?2+this.rnd()*3:.6}}
 for(let v of this.vehicles){if(!v.enabled)continue;if(!v.active||Math.hypot(v.x-player.x,v.z-player.z)>470||!this.inside(v.x,v.z,110)){this.spawnCar(player,v.id,v);continue}let e=v.e,target=Math.min(v.cruise,major.has(e.s.t)?14:8.5),sig=this.nearSignal(v.x,v.z,e.angle);if(sig&&sig.state!=='green')target=Math.min(target,Math.sqrt(6*Math.max(0,sig.distance-8.8)));
 function avoid(x,z,buffer,side){let dx=x-v.x,dz=z-v.z,f=dx*e.dx+dz*e.dz,l=Math.abs(dx*e.dz-dz*e.dx);if(f>0&&f<45&&l<side)target=Math.min(target,Math.max(0,(f-buffer)*.8))}for(let q of cars)if(q!==v)avoid(q.x,q.z,5.4,2.4);avoid(player.x,player.z,6.2,2.7);for(let p of people)avoid(p.x,p.z,4.7,1.9);
 if(!v.next&&e.l-v.u<12)v.next=this.next(e);
 v.indicator=turnIntent(e,v.next,e.l-v.u);
 // At an unsignalled shared junction, a vehicle already approaching the
 // conflicting path gets priority, then stable IDs break simultaneous ties.
 if(!sig&&e.l-v.u<13&&(this.nodes.get(e.to)?.length||0)>2){
  const remaining=e.l-v.u;
  for(const q of cars){
   if(q===v||q.e.to!==e.to||Math.abs(angleDiff(q.e.angle,e.angle))<.55)continue;
   const qr=q.e.l-q.u;
   if(qr<13&&(qr<remaining-2||(Math.abs(qr-remaining)<=2&&q.id<v.id)))target=Math.min(target,Math.sqrt(4*Math.max(0,remaining-4.5)));
  }
 }
 if(v.next&&Math.abs(angleDiff(v.next.angle,e.angle))>.7&&e.l-v.u<10)target=Math.min(target,3.8);
 if(v.prev&&v.u<Math.min(6,v.prev.l*.44,v.e.l*.44)&&Math.abs(angleDiff(v.e.angle,v.prev.angle))>.55)target=Math.min(target,4.2);
 const old=v.velocity,desired=clamp((target-old)*1.8,-5.2,1.75);
 v.acceleration=(v.acceleration||0)+clamp(desired-(v.acceleration||0),-9*dt,5*dt);
 v.velocity=Math.max(0,old+v.acceleration*dt);if((target-old)*(target-v.velocity)<=0){v.velocity=target;v.acceleration=0}
 v.braking=v.acceleration<-.35||target<.7;const before={e:v.e,u:v.u,next:v.next,prev:v.prev,x:v.x,z:v.z,angle:v.angle};v.u+=v.velocity*dt;let count=0;while(v.u>=v.e.l&&count++<10){let q=v.next||this.next(v.e);if(!q){v.active=false;break}v.u-=v.e.l;v.prev=v.e;v.e=q;v.next=null}if(v.active){
  let p=trafficPose(v),x=p.x,z=p.z,angle=p.angle;
  // Avoid a one-frame snap following an obstruction or a route change.
  let jump=Math.hypot(x-v.x,z-v.z),maxStep=Math.max(.035,v.velocity*dt*1.75);
  if(jump>maxStep){x=lerp(v.x,x,maxStep/jump);z=lerp(v.z,z,maxStep/jump);angle=v.angle+clamp(angleDiff(angle,v.angle),-1.25*dt,1.25*dt)}
  if(v.velocity<.03){x=v.x;z=v.z;angle=v.angle}
  const nextBody=vehicleBody(v,x,z,angle),currentBody=vehicleBody(v),playerBody=body(player.x,player.z,player.angle,player.halfW,player.halfL);
  // A vehicle may back away from an existing overlap, but never deepen it.
  const worsens=b=>{const before=rectangleDepth(currentBody,b),after=rectangleDepth(nextBody,b);return after>0&&after>=before};
  if(worsens(playerBody)||cars.some(q=>q!==v&&q.active&&Math.abs(q.x-x)<6&&Math.abs(q.z-z)<6&&worsens(vehicleBody(q)))||people.some(q=>circleHits(nextBody,q.x,q.z,.32)&&!circleHits(currentBody,q.x,q.z,.32))){
   Object.assign(v,before);v.velocity=0;v.acceleration=0;v.braking=true;
  }else{const delta=angleDiff(angle,v.angle);v.steerVisual=lerp(v.steerVisual||0,clamp(Math.atan(delta/Math.max(dt,.001)*(v.model?getVehicle(v.model).wheelbase:2.65)/Math.max(.8,v.velocity)),-.5,.5),Math.min(dt*7,1));v.wheelPhase=((v.wheelPhase||0)+Math.hypot(x-v.x,z-v.z)/(v.model?getVehicle(v.model).radius:.355))% (Math.PI*2);v.x=x;v.z=z;v.angle=angle}
 }}
 }
 collides(x,z,angle=0,halfW,halfL){
  const player=body(x,z,angle,halfW,halfL);
  for(const v of this.vehicles){if(v.active&&v.enabled&&rectangleDepth(player,vehicleBody(v))>0)return 'car'}
  for(const p of this.people){if(p.active&&p.enabled&&circleHits(player,p.x,p.z,.38))return 'person'}
  return null
 }
}
