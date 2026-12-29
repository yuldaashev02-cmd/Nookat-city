// Pure driving and collision geometry, shared by both renderers.
// Dimensions in metres, velocity in m/s, heading in radians (+Z forward).
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PLAYER={halfW:1.02,halfL:2.27};
export const NPC={sedan:[.95,2.25],hatchback:[.90,1.94],minivan:[1.02,2.43],suv:[1.02,2.33]};
export function body(x,z,angle,halfW=PLAYER.halfW,halfL=PLAYER.halfL){
 const c=Math.cos(angle),s=Math.sin(angle);
 return {x,z,angle,halfW,halfL,c,s};
}
export function circleHits(b,x,z,r){
 const dx=x-b.x,dz=z-b.z;
 const u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
 return Math.hypot(Math.max(0,Math.abs(u)-b.halfW),Math.max(0,Math.abs(v)-b.halfL))<r;
}
export function rectangleDepth(a,b){
 let min=Infinity;
 for(const [x,z] of [[a.c,-a.s],[a.s,a.c],[b.c,-b.s],[b.s,b.c]]){
  const span=q=>q.halfW*Math.abs(x*q.c-z*q.s)+q.halfL*Math.abs(x*q.s+z*q.c);
  const d=span(a)+span(b)-Math.abs((b.x-a.x)*x+(b.z-a.z)*z);
  if(d<=0)return 0;min=Math.min(min,d);
 }
 return min;
}
// Tests any polygon, including concave building footprints, in car-local space.
// Segment clipping catches edge crossings even when neither polygon contains a vertex.
export function polygonHits(b,poly){
 const local=poly.map(([x,z])=>{const dx=x-b.x,dz=z-b.z;return [dx*b.c-dz*b.s,dx*b.s+dz*b.c]});
 const w=b.halfW,l=b.halfL;
 function inside(x,z){return Math.abs(x)<=w&&Math.abs(z)<=l}
 function clip(a,q){
  let t0=0,t1=1;
  for(const [i,h] of [[0,w],[1,l]]){
   const d=q[i]-a[i];
   if(Math.abs(d)<1e-9){if(Math.abs(a[i])>h)return false;continue}
   let u=(-h-a[i])/d,v=(h-a[i])/d;if(u>v)[u,v]=[v,u];
   t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;
  }return true
 }
 let contains=false;
 for(let i=0,j=local.length-1;i<local.length;j=i++){
  const a=local[i],q=local[j];if(inside(...a)||clip(a,q))return true;
  if((a[1]>0)!==(q[1]>0)&&0<(q[0]-a[0])*(-a[1])/(q[1]-a[1])+a[0])contains=!contains;
 }
 return contains;
}
const toward=(v,target,delta)=>v+clamp(target-v,-delta,delta);
export function stepDrive(state,input,dt,offRoad=false,profile=null){
 let {speed,steer,heading,brakeHold=0}=state;const oldSpeed=speed;
 const {gas,brake,hard,turn}=input;
 // Service brake stops at zero; a deliberate continued hold engages reverse.
 if(hard||(brake&&gas)){
  speed=toward(speed,0,(offRoad?5.0:8.6)*dt);brakeHold=0;
 }else if(brake){
  if(speed>.04){speed=Math.max(0,speed-(offRoad?4.0:(profile?.brake||7.0))*dt);brakeHold=0}
  else{brakeHold+=dt;if(brakeHold>.30)speed=Math.max(-5.5,speed-2.5*dt)}
 }else if(gas){
  brakeHold=0;
  if(speed<0)speed=Math.min(0,speed+5.8*dt);
  else speed+=Math.max(.12,(profile?.accel||3.9)*(1-speed/((profile?.maxSpeed||44)+2)))*dt;
 }else{
  brakeHold=0;speed=toward(speed,0,(.32+.025*Math.abs(speed)+(offRoad?1.2:0))*dt);
 }
 // Avoid discontinuous speed truncation on the shoulder. Lose speed progressively.
 if(offRoad&&speed>13)speed=Math.max(13,speed-4.8*dt);
 // Smooth throttle / service-brake engagement for configured vehicle physics.
 // Emergency brake remains immediate; never creep through the zero-speed hold.
 let acceleration=(speed-oldSpeed)/Math.max(dt,.001);
 if(profile&&Number.isFinite(state.acceleration)&&!hard&&!(brake&&gas)){
  const desired=acceleration,jerk=brake?15:gas?5.5:7;
  acceleration=toward(state.acceleration,desired,jerk*dt);
  let proposed=oldSpeed+acceleration*dt;
  if((speed===0&&oldSpeed*proposed<=0)||(!brake&&oldSpeed<0&&proposed>0)){proposed=0;acceleration=0}
  if(!gas&&!brake&&oldSpeed*proposed<0){proposed=0;acceleration=0}
  speed=proposed;
 }
 speed=clamp(speed,-5.5,profile?.maxSpeed||44);
 if(Math.abs(speed)<.025)speed=0;
 steer=toward(steer,turn,(profile?1.9:2.8)*dt);
 const wheelbase=profile?.wheelbase||2.66,grip=offRoad?3.2:(profile?.grip||5.8);
 const maxAngle=Math.min(.49,Math.atan(grip*wheelbase/Math.max(1,speed*speed)));
 const wheelAngle=steer*maxAngle;
 const yaw=-speed*Math.tan(wheelAngle)/wheelbase;
 const angle=heading+yaw*dt;
 const mid=heading+yaw*dt*.5;
 return {...state,speed,steer,brakeHold,acceleration,wheelAngle,heading:angle,x:state.x+Math.sin(mid)*speed*dt,z:state.z+Math.cos(mid)*speed*dt};
}
