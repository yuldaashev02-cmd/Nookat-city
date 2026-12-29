import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gaitPose,turnIntent,blinkOn,wiperSweep,windSway,TAU} from '../dist/motion.js';
test('walking animation cycles through four poses and stops while waiting',()=>{
 assert.deepEqual([0,.25,.50,.75].map(t=>gaitPose(TAU*t,true,0,0,1).frame),[0,1,2,3]);
 assert.equal(gaitPose(TAU*.9,false,0,0,1).frame,1);
 assert.equal(gaitPose(TAU*.2,false,0,0,1).frame,1);
});
test('walker orientation is camera-relative including mirrored side',()=>{
 assert.equal(gaitPose(0,true,0,0,1).row,0);
 assert.equal(gaitPose(0,true,0,0,-1).row,1);
 assert.equal(gaitPose(0,true,0,-1,0).row,2);
 assert.notEqual(gaitPose(0,true,0,-1,0).flip,gaitPose(0,true,0,1,0).flip);
});
test('traffic indicators follow turning intent only near road transition',()=>{
 const edge={angle:0};assert.equal(turnIntent(edge,{angle:1.4},8),1);
 assert.equal(turnIntent(edge,{angle:-1.4},8),-1);
 assert.equal(turnIntent(edge,{angle:.12},8),0);assert.equal(turnIntent(edge,{angle:1.4},25),0);
 assert.equal(turnIntent({angle:3.1},{angle:-3.1},5),0);
 assert.equal(blinkOn(.1),true);assert.equal(blinkOn(.5),false);assert.equal(blinkOn(.9),true);
});
test('wipers sweep and return to rest; wind stays bounded',()=>{
 assert.equal(wiperSweep(0),0);assert.ok(wiperSweep(.62)>.999);assert.equal(wiperSweep(1.4),0);
 for(let i=0;i<100;i++){assert.ok(wiperSweep(i/10)>=0&&wiperSweep(i/10)<=1);assert.ok(Math.abs(windSway(i/10,10,-15,true))<=.0301)}
});
