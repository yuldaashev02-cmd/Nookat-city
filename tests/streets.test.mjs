import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadSurface,sideStrips,facadeStyle} from '../dist/streets.js';
test('OSM mapped surfaces distinguish dirt, compacted and asphalt',()=>{
 assert.equal(roadSurface('track',''),'gravel');assert.equal(roadSurface('residential','compacted'),'gravel');assert.equal(roadSurface('residential','sand'),'gravel');assert.equal(roadSurface('trunk','asphalt'),'asphalt');
});
test('sidewalk and curb stay outside road, trim junction ends',()=>{
 const s={a:[0,0],b:[100,0],w:8,l:100,t:'trunk'};const strips=sideStrips(s,7,8);assert.equal(strips.length,4);
 for(const k of strips){assert.equal(k.a[0],7);assert.equal(k.b[0],92);assert.ok(Math.abs(k.a[1])-k.w/2>=4);assert.equal(k.a[1],k.b[1])}
});
test('no fictional sidewalks over narrow roads, roundabouts or short junction segments',()=>{
 const s={a:[0,0],b:[10,0],w:4,l:10,t:'service'};
 assert.deepEqual(sideStrips(s),[]);assert.deepEqual(sideStrips({...s,w:8,t:'trunk',oneway:true}),[]);assert.deepEqual(sideStrips({...s,w:8,t:'trunk'},5,5),[]);
});
test('facade selection uses appropriate number of floors, with safe fallback',()=>{
 assert.equal(facadeStyle(9,true,7,7),2);assert.equal(facadeStyle(9,false,8,7),8);
 assert.equal(facadeStyle(9,false,3,2),4);assert.equal(facadeStyle(4,true,3,1),1);assert.equal(facadeStyle(0,true,3,1),-1)
});
