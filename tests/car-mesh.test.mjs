import test from 'node:test';
import assert from 'node:assert/strict';
import {carHull} from '../dist/car-mesh.js';
import {VEHICLE_IDS,getVehicle} from '../dist/vehicles.js';
import {cornerPose} from '../dist/traffic.js';
import {stepDrive} from '../dist/physics.js';
test('four distinct closed hulls include valid projected surfaces and correct dimensions',()=>{
 const profiles=[];
 for(const id of VEHICLE_IDS){
  const mesh=carHull(id);assert.equal(mesh.profile.id,id);assert.ok(mesh.faces.length>100);
  const [w,l,h]=mesh.dimensions;profiles.push(mesh.faces.map(f=>f.vertices));
  assert.ok(mesh.faces.length>carHull(id,'low').faces.length);
  const roof=mesh.faces.filter(f=>f.kind==='roof').flatMap(f=>f.vertices);
  const peak=Math.max(...roof.map(v=>v[1]));
  assert.ok(roof.some(v=>Math.abs(v[0])>w*.26&&v[1]<peak-h*.022),'roof curves down at the shoulders');
  assert.ok(mesh.faces.some(f=>f.kind==='front'&&Math.abs(f.normal[0])>.14),'bumper wraps around the corners');
  for(const f of mesh.faces){
   assert.ok(f.normals?.every(n=>n.every(Number.isFinite)&&Math.abs(Math.hypot(...n)-1)<.001));
   for(const p of f.vertices){assert.ok(p.every(Number.isFinite));assert.ok(Math.abs(p[0])<=w/2+.001);assert.ok(Math.abs(p[2])<=l/2+.001);assert.ok(p[1]>=0&&p[1]<=h+.001)}
   if(f.uv)assert.ok(f.uv.flat().every(x=>x>=-.001&&x<=1.001));
  }
  for(const kind of ['front','rear','side','roof','hood','deck','windshield','rearGlass'])assert.ok(mesh.faces.some(f=>f.kind===kind));
 }
 assert.notDeepEqual(profiles[0],profiles[1]);assert.notDeepEqual(profiles[2],profiles[3]);
});
test('corner motion meets both lanes continuously with correct tangents',()=>{
 const e={a:[0,-25],b:[0,0],dx:0,dz:1,l:25,offset:2,angle:0};
 const q={a:[0,0],b:[25,0],dx:1,dz:0,l:25,offset:2,angle:Math.PI/2};
 const start=cornerPose(e,q,-6),end=cornerPose(e,q,6),middle=cornerPose(e,q,0);
 assert.deepEqual([start.x,start.z],[-2,-6]);assert.deepEqual([end.x,end.z],[6,2]);
 assert.ok(Math.abs(start.angle)<1e-8);assert.ok(Math.abs(end.angle-Math.PI/2)<1e-8);
 assert.ok(middle.angle>0&&middle.angle<Math.PI/2);
 const a=cornerPose(e,q,-.001),b=cornerPose(e,q,.001);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.025);
});
test('configured player acceleration ramps and wheel angle shrinks at speed',()=>{
 const p=getVehicle('palisade'),input={gas:true,turn:1,brake:false,hard:false};
 let v={x:0,z:0,heading:0,speed:0,steer:0,acceleration:0};
 let a=stepDrive(v,input,.01,false,p);assert.ok(a.acceleration>0&&a.acceleration<.1);
 let slow=stepDrive({...v,speed:3,steer:1},input,.01,false,p);
 let fast=stepDrive({...v,speed:27,steer:1},input,.01,false,p);
 assert.ok(fast.wheelAngle<slow.wheelAngle/4);
});
