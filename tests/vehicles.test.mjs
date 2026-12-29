import {test} from 'node:test';
import assert from 'node:assert/strict';
import {VEHICLES,VEHICLE_IDS,bodySize,transmission,suspension} from '../dist/vehicles.js';
import {stepDrive,body,rectangleDepth} from '../dist/physics.js';
test('four unique models have consistent dimensions, wheelbase and wheels',()=>{
 assert.equal(VEHICLE_IDS.length,4);
 for(const p of Object.values(VEHICLES)){
  assert.ok(p.wheelbase<p.dims[1]); assert.ok(p.radius*2<p.dims[2]); assert.ok(bodySize(p)[1]>p.dims[1]/2);
  assert.ok(p.gears.every((g,i)=>!i||g>p.gears[i-1]));
 }
 assert.ok(VEHICLES.palisade.eye>VEHICLES.nexia.eye);
});
test('model-specific acceleration, grip and speed limit',()=>{
 const init={speed:0,steer:0,heading:0,x:0,z:0};
 const input={gas:true,brake:false,hard:false,turn:0};
 const drive=p=>{let s=init;for(let i=0;i<500;i++)s=stepDrive(s,input,.016,false,p);return s};
 assert.ok(drive(VEHICLES.lexus).speed>drive(VEHICLES.matiz).speed);
 for(const p of Object.values(VEHICLES)){const s=stepDrive({...init,speed:p.maxSpeed},input,.1,false,p);assert.equal(s.speed,p.maxSpeed)}
});
test('transmission and instrument RPM respond to shift, reverse and gas',()=>{
 for(const p of Object.values(VEHICLES)){
  assert.equal(transmission(0,false,p).gear,'P');
  assert.equal(transmission(-3,true,p).gear,'R');
  assert.equal(transmission(2,false,p).gear,'D1');
  assert.equal(transmission((p.gears[0]+1)/3.6,false,p).gear,'D2');
  assert.ok(transmission(0,true,p).rpm>transmission(0,false,p).rpm);
 }
});
test('suspension and size differences change visual movement and collision',()=>{
 const init={roll:0,pitch:0,bounce:0};
 const a=suspension(VEHICLES.matiz,init,1,14,3,.1,0),b=suspension(VEHICLES.palisade,init,1,14,3,.1,0);
 assert.ok(b.roll<a.roll);assert.ok(a.pitch<0);
 let r=a;for(let i=0;i<150;i++)r=suspension(VEHICLES.matiz,r,0,0,0,.02,i*.02);assert.ok(Math.abs(r.roll)<.001);
 const obs=body(0,2.85,0,.4,.4);
 assert.equal(rectangleDepth(body(0,0,0,...bodySize(VEHICLES.matiz)),obs),0);
 assert.ok(rectangleDepth(body(0,0,0,...bodySize(VEHICLES.palisade)),obs)>0);
});
