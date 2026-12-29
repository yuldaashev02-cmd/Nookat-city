import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepDrive,body,polygonHits,rectangleDepth,circleHits} from '../dist/physics.js';
import {CityTraffic,signalState} from '../dist/traffic.js';
const dt=.01,neutral={gas:false,brake:false,hard:false,turn:0};
const initial=(speed=0)=>({x:0,z:0,heading:0,speed,steer:0,brakeHold:0});
const simulate=(state,input,seconds,off=false)=>{
 for(let i=0;i<Math.round(seconds/dt);i++)state=stepDrive(state,{...neutral,...input},dt,off);
 return state;
};
test('smooth acceleration, coasting and reversing',()=>{
 const moving=simulate(initial(),{gas:true},6);
 assert.ok(moving.speed>10&&moving.speed<25);
 assert.ok(moving.z>20);
 const stopped=simulate(initial(7),{brake:true},1);
 assert.ok(stopped.speed>=0&&stopped.speed<.1);
 assert.equal(simulate(stopped,{brake:true},.15).speed,0);
 assert.ok(simulate(stopped,{brake:true},1).speed<0);
 assert.ok(simulate(initial(20),{},2).speed<20);
});
test('steering respects lateral grip at 72 km/h; steering is gradual',()=>{
 let s=initial(20);let max=0;
 for(let i=0;i<100;i++){
  const n=stepDrive(s,{...neutral,turn:1,gas:true},dt);
  max=Math.max(max,Math.abs(n.heading-s.heading)/dt*Math.abs(n.speed));s=n
 }
 assert.ok(max<=5.81,'lateral acceleration '+max);
 assert.ok(s.heading<0);
 assert.ok(stepDrive(initial(20),{...neutral,turn:1},dt).steer<.1);
});
test('off-road speed decreases gradually rather than snapping to the cap',()=>{
 const s=stepDrive(initial(25),{...neutral,gas:true},dt,true);
 assert.ok(s.speed>24&&s.speed<25);
 assert.ok(simulate(initial(25),{gas:true},8,true).speed<=13.1);
});
test('hard brake is bounded and cannot reverse',()=>{
 const first=stepDrive(initial(20),{...neutral,hard:true},dt);
 assert.ok(first.speed>19.8);
 assert.equal(simulate(initial(10),{hard:true},5).speed,0);
});
test('rectangle catches front, side, rear and angled car contact',()=>{
 const a=body(0,0,0);
 assert.ok(rectangleDepth(a,body(0,4.2,0))>0);
 assert.ok(rectangleDepth(a,body(1.9,0,.1))>0);
 assert.ok(rectangleDepth(a,body(0,-4.2,0))>0);
 assert.equal(rectangleDepth(a,body(3,0,0)),0);
 assert.ok(circleHits(a,1.2,-2.1,.38));
 assert.ok(!circleHits(a,2,3,.38));
});
test('building edges, concave polygons, corners and containment',()=>{
 const a=body(0,0,0);
 assert.ok(polygonHits(a,[[-5,1],[5,1],[5,1.1],[-5,1.1]]));
 assert.ok(polygonHits(a,[[.95,-2.3],[2,-2.3],[2,-1.8],[.95,-1.8]]));
 assert.ok(polygonHits(a,[[-5,-5],[5,-5],[5,5],[-5,5]]));
 assert.ok(polygonHits(a,[[-3,-3],[3,-3],[3,-1],[.8,-1],[.8,2],[-3,2]]));
 assert.ok(!polygonHits(a,[[2,2],[3,2],[3,3],[2,3]]));
});
test('NPC lanes avoid impossible passing, player collisions include whole car',()=>{
 const segs=[{a:[-30,0],b:[30,0],l:60,t:'secondary',w:8.2},{a:[0,0],b:[0,30],l:30,t:'service',w:4}];
 const city=new CityTraffic(segs,[],{minX:-500,maxX:500,minZ:-500,maxZ:500},()=>false);
 assert.equal(city.edges.length,2);
 city.vehicles=[{kind:'sedan',active:true,enabled:true,x:0,z:4.2,angle:0}];
 assert.equal(city.collides(0,0,0),'car');
 city.vehicles=[];city.people=[{active:true,enabled:true,x:1.2,z:-2.1}];
 assert.equal(city.collides(0,0,0),'person');
 assert.equal(city.collides(8,8,0),null);
});
test('signal cycle preserves green, yellow and red',()=>{
 const s={phase:0,crossing:false};
 assert.equal(signalState(s,0,2),'green');
 assert.equal(signalState(s,0,15),'yellow');
 assert.equal(signalState(s,0,20),'red');
});
