import {carHull} from './car-mesh.js';
import * as T from './three.module.js';
import {CityTraffic,signalState} from './traffic.js';
import {Cockpit,loadImage} from './cockpit.js';
import {PhotoVisuals,wallTiles,paintFacade,paintCarFace,carPanelColor} from './realism.js';
import {body,polygonHits,stepDrive} from './physics.js';
import {roadSurface,sideStrips,facadeStyle} from './streets.js';
import {blinkOn,windSway} from './motion.js';
import {RainField} from './atmosphere.js';
import {VEHICLES,VEHICLE_IDS,getVehicle,bodySize,transmission,suspension} from './vehicles.js';
const visuals=new PhotoVisuals(),staticBoxes=[],junctions=new Map();
const $=id=>document.getElementById(id), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let data,scene,renderer,camera,car,bodyMat,hemi,sun,night=false,lights=[],roadSegments=[],roadGrid=new Map(),buildingGrid=new Map(),graph=new Map(),route=[],goal=null,goalName='',marker=null,routeObj=null;
let px=0,pz=0,heading=0,speed=0,camMode=1,started=false,modal=true,keys={},touch={},last=0,uiTick=0,currentRoad=null,toastTimer,camReady=false,mobile=matchMedia('(pointer:coarse)').matches;
let brakeHold=0,driveAccel=0,playerWheelAngle=0;const activePointers=new Map();
let initial,worldBounds,miniCtx=$('miniMap').getContext('2d'),bigCtx=$('bigMap').getContext('2d'),bigTransform;
let software=false,softTrees=[],photoAtlas=null,roadAtlas=null,photoTree=null,cockpit=null,steerVisual=0,gasVisual=false,playerHeadlamps=[],playerBrakeMat=null;let stats={dist:0};let prevDrawTime=0,prevDrawState='';let seed=2034;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const roadWidths={trunk:8.6,trunk_link:5.6,secondary:8.2,tertiary:7.2,residential:5.7,unclassified:5.6,service:4,road:5,living_street:5,track:3.6};
const mainTypes=new Set(['trunk','secondary','tertiary']);
const C=x=>new T.Color(x);
// Detailed streetscape uses real OSM geometry and names. Architectural finishes are illustrative.
let selectedVehicle='nexia',vehicle=getVehicle(selectedVehicle),chassisMotion={roll:0,pitch:0,bounce:0},wheelSpin=0,playerSprite=null;
try{const id=localStorage.getItem('nooqat-vehicle-v10');if(VEHICLES[id])selectedVehicle=id;vehicle=getVehicle(selectedVehicle)}catch{}
let rain=false,rainField=null,visualTime=0,playerSignal=0,signalUI='',playerIndicators=[],wetRoadMaterials=[],photoPanels=[],softPlants=[];
let streetLamps=[],streetDetails=[],detailBoxes=[],detailSigns=[],detailFaces=[],mappedBuildings=[],bazaarEntrance=null,taxiRoof=null,passenger=null;
const storefrontCats=new Set(['mall','supermarket','convenience','clothes','mobile_phone','computer','car_parts','outpost','restaurant','cafe','fast_food','ice_cream','dairy','bank','post_office','doctors','clinic','kindergarten','shop','commercial','pharmacy']);
const civicCats=new Set(['townhall','school','hospital','college','theatre','place_of_worship']);
const materialCache=new Map(),textureCache=new Map();
function surfaceTexture(kind){
 if(textureCache.has(kind))return textureCache.get(kind);
 if((roadAtlas&&['asphalt','paving','gravel','grass'].includes(kind))||(photoAtlas&&['asphalt','plaster','grass','roof'].includes(kind))){
   const source=roadAtlas&&['asphalt','paving','gravel','grass'].includes(kind)?roadAtlas:photoAtlas;
   let [col,row]=(source===roadAtlas?{asphalt:[0,0],paving:[1,0],gravel:[0,1],grass:[1,1]}:{asphalt:[0,0],plaster:[1,0],grass:[0,1],roof:[1,1]})[kind],cv=document.createElement('canvas');cv.width=cv.height=512;
   cv.getContext('2d').drawImage(source,col*source.width/2,row*source.height/2,source.width/2,source.height/2,0,0,512,512);
   let t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;textureCache.set(kind,t);return t;
 }
 let cv=document.createElement('canvas');cv.width=cv.height=128;let ctx=cv.getContext('2d');let img=ctx.createImageData(128,128);
 for(let i=0;i<img.data.length;i+=4){let n=Math.floor(rand()*(kind==='asphalt'?48:30));let b=kind==='asphalt'?177:kind==='brick'?213:kind==='roof'?205:kind==='foliage'?170:225;img.data[i]=img.data[i+1]=img.data[i+2]=b+n;img.data[i+3]=255}
 ctx.putImageData(img,0,0);
 if(kind==='brick'){ctx.lineWidth=1.5;ctx.strokeStyle='rgba(90,79,63,.35)';for(let y=0;y<=128;y+=16){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(128,y);ctx.stroke();for(let x=(y/16%2)*16;x<128;x+=32){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+16);ctx.stroke()}}}
 if(kind==='roof'){ctx.lineWidth=1;for(let x=0;x<128;x+=9){ctx.strokeStyle='rgba(40,45,45,.27)';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,128);ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.17)';ctx.beginPath();ctx.moveTo(x+2,0);ctx.lineTo(x+2,128);ctx.stroke()}}
 if(kind==='plaster'){for(let i=0;i<110;i++){ctx.fillStyle='rgba(70,65,55,.035)';ctx.fillRect(rand()*128,rand()*128,2+rand()*9,2+rand()*9)}}
 if(kind==='foliage'){for(let i=0;i<1100;i++){ctx.fillStyle=i%3?'rgba(255,255,235,.17)':'rgba(35,46,30,.24)';ctx.beginPath();ctx.ellipse(rand()*128,rand()*128,1+rand()*2.4,1+rand()*1.2,rand()*6.28,0,6.28);ctx.fill()}}
 if(kind==='asphalt'){for(let i=0;i<1700;i++){ctx.fillStyle=rand()>.5?'rgba(20,20,20,.22)':'rgba(255,255,255,.19)';ctx.fillRect(rand()*128,rand()*128,1+rand()*1.4,1)}}
 let t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;textureCache.set(kind,t);return t;
}
function textureMaterial(kind,color='#ffffff'){let key=kind+color;if(materialCache.has(key))return materialCache.get(key);let mat=new T.MeshStandardMaterial({color,map:surfaceTexture(kind),roughness:.91,vertexColors:false,side:T.DoubleSide});materialCache.set(key,mat);return mat}
function batchTexture(kind){return new T.MeshStandardMaterial({vertexColors:true,map:surfaceTexture(kind),side:T.DoubleSide,roughness:kind==='roof'?.75:1})}
function genericMaterial(color){if(!materialCache.has(color))materialCache.set(color,new T.MeshStandardMaterial({color,roughness:.75,side:T.DoubleSide}));return materialCache.get(color)}
function detailBox(x,y,z,w,h,d,angle,color,kind=null,soft=true){
 let record={x,y,z,w,h,d,angle,color,kind};if(!software)staticBoxes.push(record);if(soft)detailBoxes.push(record);return record;
}
function flushStaticBoxes(){
 const groups=new Map();for(const b of staticBoxes){let key=[b.kind,b.color,Math.floor(b.x/140),Math.floor(b.z/140)].join('|');if(!groups.has(key))groups.set(key,{material:b.kind?textureMaterial(b.kind,b.color):genericMaterial(b.color),items:[]});groups.get(key).items.push([b.x,b.y,b.z,b.w,b.h,b.d,b.angle])}
 const geo=new T.BoxGeometry(1,1,1);for(const group of groups.values())instanced(geo,group.material,group.items);staticBoxes.length=0
}
function signTexture(text,bg,fg='#ffffff',sub=''){
 let cv=document.createElement('canvas');cv.width=768;cv.height=160;let c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,160);c.fillStyle=fg;c.font='bold 68px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';let width=c.measureText(text).width;if(width>732)c.font='bold '+Math.floor(68*732/width)+'px Arial, sans-serif';c.fillText(text,384,sub?64:80);if(sub){c.font='bold 25px Arial, sans-serif';c.fillText(sub,384,126)}let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function detailSign(x,y,z,w,h,angle,text,bg,fg='#fff',sub=''){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:signTexture(text,bg,fg,sub),side:T.DoubleSide,transparent:false}));mesh.position.set(x,y,z);mesh.rotation.y=angle;scene.add(mesh);detailSigns.push({x,y,z,w,h,angle,text,bg,fg,sub});return mesh
}
function localPoint(x,z,angle,along,out=0){return [x+Math.cos(angle)*along+Math.sin(angle)*out,z-Math.sin(angle)*along+Math.cos(angle)*out]}
function frontage(b){
 let best=null;for(let i=0;i<b.p.length;i++){let a=b.p[i],c=b.p[(i+1)%b.p.length],l=distance(a,c);if(l<3)continue;let x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,n=nearestRoad(x,z);if(!n)continue;let dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l;let side=(n.x-x)*(-dz)+(n.z-z)*dx;let angle=Math.atan2(-dz,dx)+(side<0?Math.PI:0);let score=n.d-Math.min(8,l*.17);if(!best||score<best.score)best={x,z,l,angle,score,n}}
 return best;
}
function shopColor(cat,name){if(name?.toLowerCase().includes('o!store'))return '#a41e3d';if(name?.includes('Al Brands'))return '#343a37';if(cat==='bank')return '#29475a';if(cat==='restaurant'||cat==='cafe'||cat==='fast_food')return '#883b2d';if(cat==='mobile_phone')return '#a23b45';if(cat==='computer'||cat==='outpost')return '#374b72';if(cat==='clinic'||cat==='doctors'||cat==='pharmacy')return '#36786e';if(cat==='school'||cat==='townhall')return '#3b5260';if(cat==='fuel')return '#345e43';if(cat==='mall'||cat==='supermarket')return '#5e6351';return '#37594b'}
// Photographic reference landmarks. Unsurveyed facade measurements remain estimates.
function improveLandmarks(){
 const cultural=data.places.find(p=>p.n==='Дворец культуры');if(cultural&&!data.buildings.some(b=>b.n===cultural.n)){
  // The source has a mapped POI but no usable outline. Create an explicitly estimated two-storey mass at the mapped point.
  let n=nearestRoad(cultural.x,cultural.z,true);let angle=Math.atan2(n.z-cultural.z,n.x-cultural.x);let a=Math.atan2(n.x-cultural.x,n.z-cultural.z);let p=[[-18,-10],[18,-10],[18,10],[-18,10]].map(q=>localPoint(cultural.x,cultural.z,a,q[0],q[1]));data.buildings.push({n:cultural.n,p,t:'theatre',cat:'theatre',h:7.5,estimated:true})
 }
 for(let b of data.buildings){if(b.n==='Администрация'){b.h=8.7;b.cat='townhall'}if(b.n?.includes('Al Brands')){b.cat='clothes'}}
}
function accentFacade(b,f){
 let {x,z,l,angle}=f,w=Math.min(l*.92,38),h=b.h,name=b.n||'',p=(a,d)=>localPoint(x,z,angle,a,d),box=(a,y,d,ww,hh,dd,col,kind)=>{let q=p(a,d);return detailBox(q[0],y,q[1],ww,hh,dd,angle,col,kind)},sign=(a,y,d,ww,hh,txt,bg,fg,sub='')=>{let q=p(a,d);return detailSign(q[0],y,q[1],ww,hh,angle,txt,bg,fg,sub)};
 if(name==='Дворец культуры'){
  // White stone cladding, repeated geometric arches, front steps from the Kabar 2025 photo.
  if(!software)box(0,h/2,.16,w,h,.22,'#e0ded5','plaster');
  let bays=Math.max(3,Math.floor(w/3.65));for(let i=0;i<bays;i++){let a=(i+.5-bays/2)*w/bays,bw=w/bays;box(a,3.86,.29,bw*.70,5.25,.09,'#c8c9c1','plaster');box(a,3.44,.35,bw*.46,4.05,.10,'#476674');box(a,5.60,.38,bw*.48,.48,.10,'#b4bcb8');box(a-bw*.33,3.55,.41,.13,5.6,.14,'#f2eee3');box(a+bw*.33,3.55,.41,.13,5.6,.14,'#f2eee3');
   // Arches are original simplified geometry, not a pasted photograph.
   let arc=new Batch(),r=bw*.33,R=r+.13,cy=5.65;function pt(u,v,d){let q=p(a+u,d);return[q[0],v,q[1]]}for(let j=0;j<20;j++){let t=j*Math.PI/20,t2=(j+1)*Math.PI/20;let q=[pt(r*Math.cos(t),cy+r*Math.sin(t),.46),pt(r*Math.cos(t2),cy+r*Math.sin(t2),.46),pt(R*Math.cos(t2),cy+R*Math.sin(t2),.46),pt(R*Math.cos(t),cy+R*Math.sin(t),.46)];arc.quad(...q,C('#f2eee3'));detailFaces.push({p:q,c:'#f2eee3',x,z})}arc.mesh(batchTexture('plaster'))
  }
  box(0,h-.18,.32,w+.6,.37,.48,'#c3c3bc','plaster');box(0,1.5,.52,3.6,2.8,.20,'#314f5c');box(0,2.94,.74,5.5,.25,1.3,'#dfddd2','plaster');for(let i=0;i<3;i++)box(0,.1+i*.11,1.25-i*.34,Math.min(8,w*.7),.20,2.1-i*.45,'#a9aaa2','plaster');sign(0,h-.66,.58,Math.min(w*.78,17),.62,'МАДАНИЯТ ҮЙҮ','#eeeae0','#596569');return true
 }
 if(name==='Администрация'){
  // Historic reference shows a formal symmetric facade and red-yellow Kyrgyz sign canopy.
  box(0,.30,.12,w,.6,.20,'#92958b','plaster');for(let i=0;i<Math.max(3,Math.floor(w/3.6));i++){let n=Math.max(3,Math.floor(w/3.6)),a=(i+.5-n/2)*w/n;for(let k=0;k<3;k++){box(a,1.52+k*2.65,.12,1.55,1.37,.14,'#45616d');box(a,1.52+k*2.65,.22,.08,1.37,.08,'#daddd6');box(a,1.52+k*2.65,.22,1.55,.07,.08,'#daddd6')}}box(0,1.35,.38,3.75,2.60,.24,'#3b535d');box(0,3.05,.79,7.05,.35,1.50,'#a5262a');sign(0,3.05,1.57,6.8,.33,'НООКАТ РАЙОНДУК МАМЛЕКЕТТИК АДМИНИСТРАЦИЯСЫ','#9b2429','#f3d46d');for(let i=0;i<3;i++)box(0,.1+i*.1,1.27-i*.26,5.0,.2,1.8-i*.37,'#a5a69e','plaster');box(0,h+1.2,0,.075,2.4,.075,'#999e9b');box(.54,h+1.64,.02,1.08,.58,.05,'#b62529');return true
 }
 return false
}
function merchandise(b,f,w,glassTop,mainWidth){
 let {x,z,angle}=f,type=b.cat,name=b.n||'',box=(a,y,d,ww,hh,dd,col,kind)=>{let q=localPoint(x,z,angle,a,d);detailBox(q[0],y,q[1],ww,hh,dd,angle,col,kind)},sign=(a,y,d,ww,hh,txt,bg,fg)=>{let q=localPoint(x,z,angle,a,d);detailSign(q[0],y,q[1],ww,hh,angle,txt,bg,fg)};
 let bays=Math.max(2,Math.min(10,Math.round(mainWidth/1.65))),gap=mainWidth/bays;
 for(let j=0;j<bays;j++){let a=-mainWidth/2+(j+.5)*gap;if(Math.abs(a)<.80)continue;
  // A subtly reflective display window with original merchandise, no social media photo used as a texture.
  if(type==='clothes'||name.includes('Brands')){for(let k=0;k<3;k++){let c=['#c9b294','#657b8c','#874a42','#9caaa4','#e8e2d2'][(j+k)%5];box(a+(.29*(k-1)),1.48,.21,.235,.49,.075,c);box(a+(.29*(k-1)),1.62,.22,.34,.20,.065,c)}box(a,1.88,.21,gap*.78,.043,.045,'#bfc2b9')}
  else if(type==='mobile_phone'||type==='computer'){box(a,.68,.21,gap*.80,.13,.09,'#c6c7b8');for(let k=0;k<3;k++){let a2=a+(k-1)*gap*.23;box(a2,1.0,.23,.14,.28,.06,'#c4c9c5');box(a2,1.0,.27,.10,.23,.023,['#3e7695','#8a526d','#547e98'][(j+k)%3])}if(j%3===0)sign(a,1.95,.23,gap*.70,.38,'АКСЕССУАРЫ','#334a53','#f4efe3')}
  else if(type==='supermarket'||type==='convenience'||type==='shop'){for(let k=0;k<3;k++){let y=.59+k*.48;box(a,y,.20,gap*.83,.08,.06,'#b5b8a9');for(let q=0;q<4;q++){let c=['#b24b40','#d8b64e','#759660','#c8c3a6','#af713f'][(q+j+k)%5];box(a+(q-1.5)*gap*.18,y+.16,.22,gap*.14,.25,.08,c)}}}
  else if(type==='bank'){if(j%3===0)sign(a,1.6,.23,gap*.7,.56,'БАНК','#e4e3d8','#3e6269')}
  else if(type==='restaurant'||type==='cafe'||type==='fast_food'){box(a,.85,.22,gap*.68,.14,.07,'#ad8b69');if(j%3===0)sign(a,1.85,.23,gap*.77,.45,'МЕНЮ','#74513e','#f6edcf')}
  // Architectural window reflections and dark kickplate.
  box(a,glassTop-.30,.226,gap*.75,.035,.027,'#8aabb4');box(a,.47,.226,gap*.82,.050,.035,'#74888a')
 }
}
function landmarkTravel(name){if(taxiActive&&taxiPhase!=='idle'){showToast('Avval taksi buyurtmasini yakunlang.');return}if(name==='market'){viewBazaar();return}let p=name==='circle'?roundaboutCenter:data.places.find(q=>q.n===(name==='culture'?'Дворец культуры':'Администрация'));if(!p)return;let n=nearestRoad(p.x,p.z);if(!n)return;let a=Math.atan2(p.x-n.x,p.z-n.z);px=n.x-Math.sin(a)*2;pz=n.z-Math.cos(a)*2;heading=a;speed=0;camReady=false;clearRoute();closeModal('mapOverlay');showToast(name==='circle'?'Markaziy aylanma':name==='culture'?'Madaniyat saroyi · foto asosida':'Hokimiyat · foto asosida')}

function shopPhoto(category){if(['supermarket','convenience','dairy','shop'].includes(category))return 2;if(category==='clothes')return 1;if(['cafe','restaurant','fast_food','ice_cream'].includes(category))return 4;if(category==='car_parts')return 5;return -1}
function photoPanel(x,z,angle,w,h,y,index,out=0){
 const im=visuals.market[index];if(!im)return false;
 let a=localPoint(x,z,angle,-w/2,out),b=localPoint(x,z,angle,w/2,out),p=[[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]];
 photoPanels.push({p,x,z,index,im});return true
}
function flushPhotoPanels(){
 if(software)return;
 const batches=new Map();for(const a of photoPanels){if(!batches.has(a.index))batches.set(a.index,new Batch());let batch=batches.get(a.index);batch.quad(...a.p,C('#ffffff'));batch.uv.splice(batch.uv.length-12,12,0,0,1,0,1,1,0,0,1,1,0,1)}
 for(const [index,b] of batches){let tex=new T.CanvasTexture(visuals.market[index]);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;b.mesh(new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.9,side:T.DoubleSide}))}
}
function buildFacade(b){
 let f=frontage(b);if(!f||f.l<3.5)return;if(accentFacade(b,f))return;
 let {x,z,l,angle}=f,w=Math.min(l*.92,28),h=b.h,commercial=storefrontCats.has(b.cat)||b.shops?.length>0,sign=String(b.n||({clothes:'ОДЕЖДА',dairy:'МОЛОЧНЫЕ ПРОДУКТЫ',cafe:'КАФЕ',restaurant:'РЕСТОРАН',convenience:'МАГАЗИН'}[b.cat]||'МАГАЗИН')).trim(),bg=shopColor(b.cat,sign);
 const box=(along,y,out,ww,hh,dd,col,kind)=>{let [xx,zz]=localPoint(x,z,angle,along,out);return detailBox(xx,y,zz,ww,hh,dd,angle,col,kind)};
 const label=(along,y,out,ww,hh,text,color,fg,sub)=>{let [xx,zz]=localPoint(x,z,angle,along,out);detailSign(xx,y,zz,ww,hh,angle,text,color,fg,sub)};
 if(commercial){
 // Fine storefront structure: glazed bays, mullions, awning, kickplates, signage and steps.
 let mainWidth=w*.91,glassTop=Math.min(2.65,h-.55),glassHeight=Math.max(1.15,glassTop-.38);
 box(0,glassTop-.5,0.075,mainWidth,glassHeight,.1,'#283f45');
 const photoIndex=shopPhoto(b.cat),hasShopPhoto=!!visuals.market[photoIndex];if(hasShopPhoto){let bays=Math.max(1,Math.round(mainWidth/4.1));for(let j=0;j<bays;j++){let q=localPoint(x,z,angle,(j+.5-bays/2)*mainWidth/bays,0);photoPanel(q[0],q[1],angle,mainWidth/bays-.04,Math.max(1.6,glassTop-.35),.35,photoIndex,.34)}}
 box(0,.18,.12,mainWidth,.35,.18,'#666a64','plaster');
 let bays=Math.max(2,Math.min(12,Math.round(mainWidth/1.65)));
 for(let j=0;j<=bays;j++){let a=-mainWidth/2+j*mainWidth/bays;box(a,(glassTop+.24)/2,.17,.07,glassTop-.20,.11,'#c0c6bd');if(j<bays)box(a+mainWidth/bays*.5,1.45,.15,mainWidth/bays-.08,.045,.06,'#bec8c2')}
 let doorW=Math.min(1.35,mainWidth/3);box(0,1.22,.21,doorW,2.22,.11,'#53676a');box(0,1.22,.29,.05,2.2,.05,'#a8b3b2');box(.3,1.05,.29,.25,.07,.08,'#d8d8ca');box(0,.12,.67,doorW+1,.24,.96,'#aca79a','plaster');
 let fasciaY=clamp(glassTop+.42,2.1,h-.28),signHeight=Math.max(.48,Math.min(.9,h-glassTop-.15));
 box(0,fasciaY,.23,mainWidth+.2,signHeight,.32,bg);label(0,fasciaY,.402,mainWidth*.97,signHeight*.95,sign.toUpperCase(),bg,'#f6f1dc');
 let awnY=glassTop+.02;box(0,awnY,0.73,mainWidth+.4,.12,1.35,'#777b72','roof');
 if(h>4.7){let uy=Math.min(h-.85,glassTop+1.8);for(let a=-w*.36;a<=w*.4;a+=2.5){box(a,uy,.07,1.6,1.25,.12,'#48616c');box(a,uy,.15,.045,1.25,.055,'#c1c4bd')}}
 if(!hasShopPhoto)merchandise(b,f,w,glassTop,mainWidth);
 if(b.shops?.length>1){let names=b.shops.slice(0,3).map(p=>p.n).filter(n=>n!==sign);for(let i=0;i<names.length;i++)label((i+.5-names.length/2)*Math.min(4,mainWidth/names.length),Math.min(h-.3,fasciaY+signHeight*.9),.27,Math.min(3.9,mainWidth/names.length),.52,names[i].toUpperCase(),shopColor('shop',names[i]),'#fff')}
 }else if(civicCats.has(b.cat)||b.n){
 let signW=Math.min(w*.8,12);box(0,Math.min(h-.3,3.2),.12,signW,.8,.18,'#d5d1c2','plaster');label(0,Math.min(h-.3,3.2),.23,signW,.68,sign.toUpperCase(),bg);
 if(civicCats.has(b.cat)){box(0,1.3,.12,Math.min(3,w*.5),2.6,.18,'#40565b');box(0,.13,.61,Math.min(4,w*.7),.26,1.2,'#b8b5a6','plaster')}
 }
}
function addMarket(){
 if(!data.market)return;let p=data.market.p;
 // Approximate gateway position along the mapped western market frontage. Historical photo (2011) is the visual reference.
 // Survey-free candidate chosen on the market polygon where the mapped building footprints leave a clear approach.
 let x=271.9,z=171.8,angle=.528;
 bazaarEntrance={x,z,angle,name:'No‘o‘qat markaziy bozori'};let entryPath=new Batch(),walkA=localPoint(x,z,angle,0,-13),walkB=localPoint(x,z,angle,0,8);entryPath.line(walkA,walkB,7,.019,C('#acaa9f'));entryPath.mesh(batchTexture('plaster'));
 const box=(along,y,out,w,h,d,col,kind)=>{let q=localPoint(x,z,angle,along,out);detailBox(q[0],y,q[1],w,h,d,angle,col,kind)};
 const label=(along,y,out,w,h,t,bg,fg,sub)=>{let q=localPoint(x,z,angle,along,out);detailSign(q[0],y,q[1],w,h,angle,t,bg,fg,sub)};
 // Brick piers, semi-circular arch and period signboard from the archival gateway.
 const brick='#b3ab91',mortar='#928a76';
 for(let s of [-1,1]){box(s*4.7,2.7,0,1.55,5.4,1.55,brick,'brick');box(s*4.7,.22,0,1.9,.44,1.85,mortar,'brick');box(s*4.7,5.45,0,1.8,.34,1.8,'#978d76','plaster')}
 // Smooth arch: real gateway has brick piers and a wide semi-circular opening.
 const arch=new Batch();let R=3.8,outer=4.55,cy=2.18,depth=.68;const wp=(u,v,d)=>{let q=localPoint(x,z,angle,u,d);return[q[0],v,q[1]]};
 for(let k=0;k<32;k++){let a=k*Math.PI/32,b=(k+1)*Math.PI/32;
  let f1=wp(R*Math.cos(a),cy+R*Math.sin(a),depth),f2=wp(R*Math.cos(b),cy+R*Math.sin(b),depth),f3=wp(outer*Math.cos(b),cy+outer*Math.sin(b),depth),f4=wp(outer*Math.cos(a),cy+outer*Math.sin(a),depth);
  let b1=wp(R*Math.cos(a),cy+R*Math.sin(a),-depth),b2=wp(R*Math.cos(b),cy+R*Math.sin(b),-depth),b3=wp(outer*Math.cos(b),cy+outer*Math.sin(b),-depth),b4=wp(outer*Math.cos(a),cy+outer*Math.sin(a),-depth);
  for(let face of [[f1,f2,f3,f4],[b1,b4,b3,b2],[f1,b1,b2,f2],[f4,f3,b3,b4]]){arch.quad(...face,C(brick));detailFaces.push({p:face,c:brick,x,z})}
 }
 arch.mesh(batchTexture('brick'));
 box(0,6.68,0,10.8,1.18,1.42,brick,'brick');box(0,7.31,0,11.1,.15,1.55,'#6e6b5d','roof');
 let q=localPoint(x,z,angle,0,.737);let actualSign=detailSign(q[0],6.68,q[1],10.6,1.05,angle,'НООКАТ СООДА-БАЗАР','#883a36','#efe9d9','КОШ КЕЛИҢИЗДЕР!');detailSigns.at(-1).archive=true;
 // Crop is performed via texture UVs, using the original public-domain reference photograph.
 new T.TextureLoader().load('assets/bazaar-2011.jpg',tex=>{tex.colorSpace=T.SRGBColorSpace;tex.repeat.set(487/858,98/640);tex.offset.set(200/858,1-251/640);actualSign.material.map.dispose();actualSign.material.map=tex;actualSign.material.needsUpdate=true});
 box(0,7.88,0,9.6,.10,.22,'#48483f');for(let s of [-4.2,0,4.2])box(s,7.59,0,.10,.73,.12,'#494a3d');
 let titleCanvas=document.createElement('canvas');titleCanvas.width=768;titleCanvas.height=160;let titleCtx=titleCanvas.getContext('2d');titleCtx.clearRect(0,0,768,160);titleCtx.font='900 138px Arial Black, Arial, sans-serif';titleCtx.textAlign='center';titleCtx.textBaseline='middle';titleCtx.fillStyle='#654a32';titleCtx.fillText('Б А З А Р',384,80);let titleTex=new T.CanvasTexture(titleCanvas);titleTex.colorSpace=T.SRGBColorSpace;let titleMesh=new T.Mesh(new T.PlaneGeometry(9.3,1.65),new T.MeshBasicMaterial({map:titleTex,transparent:true,side:T.DoubleSide,depthWrite:false}));q=localPoint(x,z,angle,0,.19);titleMesh.position.set(q[0],8.32,q[1]);titleMesh.rotation.y=angle;scene.add(titleMesh);detailSigns.push({x:q[0],y:8.32,z:q[1],w:9.3,h:1.65,angle,text:'Б А З А Р',bg:'transparent',fg:'#654a32',sub:'',letters:true});
 // Actual market parcel, with illustrative covered retail rows and produce tables where space is available.
 let minX=Math.min(...p.map(a=>a[0])),maxX=Math.max(...p.map(a=>a[0])),minZ=Math.min(...p.map(a=>a[1])),maxZ=Math.max(...p.map(a=>a[1])),count=0;
 for(let zz=minZ+8;zz<maxZ-5;zz+=13)for(let xx=minX+7;xx<maxX-4;xx+=12){
 if(count>=62||!pointIn(xx,zz,p)||blocked(xx,zz)||blocked(xx+2.7,zz+2.5)||blocked(xx-2.7,zz-2.5))continue;
 let near=nearestRoad(xx,zz);if(near&&near.d<near.s.w/2+4)continue;
 let along=(xx-x)*Math.cos(angle)-(zz-z)*Math.sin(angle),out=(xx-x)*Math.sin(angle)+(zz-z)*Math.cos(angle);if(Math.hypot(xx-x,zz-z)<11||(Math.abs(along)<4.5&&out<2&&out> -15))continue;count++;let yaw=(count%2)*Math.PI*.5,cols=['#adb6ac','#6d8a84','#9b7967','#bcc1af'],col=cols[count%cols.length];
 function stall(a,y,d,w,h,depth,co,kind){let q=localPoint(xx,zz,yaw,a,d);detailBox(q[0],y,q[1],w,h,depth,yaw,co,kind)}
 stall(0,.1,0,6.5,.2,4.5,'#b3ad9f','plaster');for(let aa of [-2.7,2.7])for(let dd of [-1.9,1.9])stall(aa,1.55,dd,.11,2.9,.11,'#6d7776');
 stall(0,3.05,0,6.8,.20,4.9,col,'roof');if(photoPanel(xx,zz,yaw,5.45,2.45,.31,(count%5===0?3:count%4),1.73)){stall(0,.24,1.74,5.55,.26,.13,'#968575');continue}stall(0,1.03,-.25,5.5,.28,1.45,'#997651','plaster');for(let i=0;i<6;i++){let co=['#b94334','#779047','#e0ad42','#c77a36','#63824e','#954234'][i];stall(-2.2+.88*i,1.16,-.25,.79,.14,1.12,'#9c7b55');for(let k=0;k<6;k++){let a=-2.2+.88*i+(k%2-.5)*.28,dd=-.59+Math.floor(k/2)*.29;stall(a,1.32,dd,.25,.23,.24,co)}}
 }
}
function viewBazaar(){
 if(taxiActive&&taxiPhase!=='idle'){showToast('Avval taksi buyurtmasini yakunlang.');return}
 if(!bazaarEntrance)return;let n=nearestRoad(bazaarEntrance.x,bazaarEntrance.z);if(!n)return;
 // Stop on real nearby road and face the market in the direction of the closest usable segment.
 let h=Math.atan2(bazaarEntrance.x-n.x,bazaarEntrance.z-n.z);px=n.x-Math.sin(h)*1.5;pz=n.z-Math.cos(h)*1.5;heading=h;speed=0;camReady=false;clearRoute();closeModal('mapOverlay');showToast('No‘o‘qat markaziy bozori · arxiv asosidagi darvoza');
}

class Batch{
 constructor(){this.pos=[];this.col=[];this.uv=[];}
 tri(a,b,c,color){this.pos.push(...a,...b,...c);let ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(let p of [a,b,c]){this.col.push(color.r,color.g,color.b);if(Math.abs(ny)>Math.max(Math.abs(nx),Math.abs(nz))*.75)this.uv.push(p[0]*.42,p[2]*.42);else this.uv.push((Math.abs(nx)>Math.abs(nz)?p[2]:p[0])*.5,p[1]*.5)}}
 quad(a,b,c,d,color){this.tri(a,b,c,color);this.tri(a,c,d,color)}
 photoQuad(a,b,c,d,tile,color){
 const n=visuals.facades.length===9?3:2,k=1/n,x=(tile%n)*k,y=1-(Math.floor(tile/n)+1)*k,u=x+.002,v=y+.002,U=x+k-.002,V=y+k-.002;
 this.quad(a,b,c,d,color);this.uv.splice(this.uv.length-12,12,u,v,U,v,U,V,u,v,U,V,u,V)
 }
 polygon(p,y,color){if(p.length<3)return;const pts=p.map(q=>new T.Vector2(q[0],q[1]));const tris=T.ShapeUtils.triangulateShape(pts,[]);for(let t of tris){const a=p[t[0]],b=p[t[1]],c=p[t[2]];this.tri([a[0],y,a[1]],[c[0],y,c[1]],[b[0],y,b[1]],color)}}
 mesh(mat){if(!this.pos.length)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m}
 line(a,b,w,y,color){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;const x=-dz/l*w/2,z=dx/l*w/2;this.quad([a[0]+x,y,a[1]+z],[b[0]+x,y,b[1]+z],[b[0]-x,y,b[1]-z],[a[0]-x,y,a[1]-z],color)}
 disk(p,r,y,color){const k=10;for(let i=0;i<k;i++){let a=i*TAU/k,b=(i+1)*TAU/k;this.tri([p[0],y,p[1]],[p[0]+Math.cos(b)*r,y,p[1]+Math.sin(b)*r],[p[0]+Math.cos(a)*r,y,p[1]+Math.sin(a)*r],color)}}
}
const groundMat=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
function addGrid(grid,item,minX,minZ,maxX,maxZ,cell=70){for(let i=Math.floor(minX/cell);i<=Math.floor(maxX/cell);i++)for(let j=Math.floor(minZ/cell);j<=Math.floor(maxZ/cell);j++){let k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(item)}}
function gridAround(grid,x,z,r=1,cell=70){let a=[],seen=new Set();let i0=Math.floor(x/cell),j0=Math.floor(z/cell);for(let i=i0-r;i<=i0+r;i++)for(let j=j0-r;j<=j0+r;j++)for(let q of grid.get(i+','+j)||[])if(!seen.has(q)){seen.add(q);a.push(q)}return a}
function closestOn(x,z,s){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len2=dx*dx+dz*dz;const t=clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(len2||1),0,1);let qx=s.a[0]+t*dx,qz=s.a[1]+t*dz;return{x:qx,z:qz,d:Math.hypot(x-qx,z-qz),s,t}}
function nearestRoad(x,z,major=false){let segments=gridAround(roadGrid,x,z,1);if(!segments.length)segments=roadSegments;let best=null;for(let s of segments){if(major&&!mainTypes.has(s.t))continue;let p=closestOn(x,z,s);if(!best||p.d<best.d)best=p}if(!best&&major)return nearestRoad(x,z,false);if(!best||best.d>130){for(let s of roadSegments){if(major&&!mainTypes.has(s.t))continue;let p=closestOn(x,z,s);if(!best||p.d<best.d)best=p}}return best}
function pointIn(x,z,p){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let a=p[i],c=p[j];if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])b=!b}return b}
function collidesBuilding(x,z,angle){
 const carBody=body(x,z,angle,...bodySize(vehicle));
 for(const b of gridAround(buildingGrid,x,z,1)){
  if(x<b.minX-3||x>b.maxX+3||z<b.minZ-3||z>b.maxZ+3)continue;
  if(polygonHits(carBody,b.p))return true;
 }
 return false;
}
function blocked(x,z){for(let b of gridAround(buildingGrid,x,z,0)){if(x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ&&pointIn(x,z,b.p))return true}return false}
function nodeId(p){return p[0]+','+p[1]}
function connect(a,b){let ka=nodeId(a),kb=nodeId(b),w=distance(a,b);if(!graph.has(ka))graph.set(ka,{p:a,e:[]});if(!graph.has(kb))graph.set(kb,{p:b,e:[]});graph.get(ka).e.push([kb,w]);graph.get(kb).e.push([ka,w])}
function makeGround(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;let c=canvas.getContext('2d');let d=c.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){let q=Math.floor(rand()*18);d.data[i]=117+q;d.data[i+1]=137+q;d.data[i+2]=98+q;d.data[i+3]=255}c.putImageData(d,0,0);let tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(140,140);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 if(photoAtlas){tex=surfaceTexture('grass').clone();tex.repeat.set(750,750);tex.needsUpdate=true}let g=new T.Mesh(new T.PlaneGeometry(7000,7000),new T.MeshStandardMaterial({map:tex,roughness:1}));g.rotation.x=-Math.PI/2;g.position.y=-.075;g.receiveShadow=true;scene.add(g);
 let lands=new Batch();for(let l of data.lands){let col=C(l.t==='farmland'?'#a1a075':l.t==='cemetery'?'#7c9272':l.t==='retail'?'#c2b6a1':l.t==='orchard'?'#789168':'#91a67a');lands.polygon(l.p,-.04,col)}lands.mesh(groundMat());
 let water=new Batch();for(let r of data.water)for(let i=1;i<r.length;i++){water.line(r[i-1],r[i],12,-.015,C('#789eab'));}water.mesh(groundMat());
 if(visuals.sky)return;
 // Stylized distant foothills, outside the mapped playable rectangle.
 let hill=new Batch(),n=92,ring=[1850,2350,3100,4300], heights=[];
 for(let k=0;k<ring.length;k++){heights[k]=[];for(let i=0;i<n;i++){let a=i*TAU/n;heights[k][i]= k===0?0:Math.max(0,Math.sin(a*3+.6)*80+Math.sin(a*7)*37+Math.sin(a*11+1.5)*24+(k===1?65:k===2?150:100)+(Math.max(0,Math.sin(a-1.4))*120)+rand()*35)}}
 for(let k=0;k<ring.length-1;k++)for(let i=0;i<n;i++){let j=(i+1)%n,a=i*TAU/n,b=j*TAU/n,pt=(r,a,h)=>[Math.cos(a)*r,h,Math.sin(a)*r];let col=C(k===0?'#889779':k===1?'#89988a':'#859393').multiplyScalar(.94+rand()*.13);hill.quad(pt(ring[k],a,heights[k][i]),pt(ring[k+1],a,heights[k+1][i]),pt(ring[k+1],b,heights[k+1][j]),pt(ring[k],b,heights[k][j]),col)}hill.mesh(groundMat())
}
function markingTrim(p){return (junctions.get(nodeId(p))?.size||0)>2?6.8:0}
function makeRoads(){
 for(const r of data.roads)for(let i=1;i<r.p.length;i++){const a=nodeId(r.p[i-1]),b=nodeId(r.p[i]);if(!junctions.has(a))junctions.set(a,new Set());if(!junctions.has(b))junctions.set(b,new Set());junctions.get(a).add(b);junctions.get(b).add(a)}

 let edges=new Batch(),road=new Batch(),unpaved=new Batch(),line=new Batch(),walks=new Batch(),curbs=new Batch();const edgeCol=C('#c1b8a4'),asphalt=C(roadAtlas?'#dfe0df':'#727878'),secondary=C(roadAtlas?'#c9c8c5':'#858986'),white=C('#e5e1d0'),dirt=C(roadAtlas?'#efe6d6':'#b5ab95');
 for(let r of data.roads){let width=r.roundabout?6.0:r.t==='trunk'&&r.n?10.8:roadWidths[r.t]||5;let surface=roadSurface(r.t,r.s), color=surface==='gravel'?dirt:(mainTypes.has(r.t)?asphalt:secondary),roadBatch=surface==='gravel'?unpaved:road;for(let i=1;i<r.p.length;i++){let a=r.p[i-1],b=r.p[i],l=distance(a,b);if(l<.05)continue;if(Math.min(a[0],b[0])>1550||Math.max(a[0],b[0])< -1550||Math.min(a[1],b[1])>1750||Math.max(a[1],b[1])< -1750)continue;
 let s={a,b,t:r.t,n:r.n,w:width,l,surface,oneway:!!r.roundabout};roadSegments.push(s);addGrid(roadGrid,s,Math.min(a[0],b[0])-width,Math.min(a[1],b[1])-width,Math.max(a[0],b[0])+width,Math.max(a[1],b[1])+width);connect(a,b);
 edges.line(a,b,width+(mainTypes.has(r.t)?2.4:1.4),.025,edgeCol);roadBatch.line(a,b,width,.04,color);
 for(const k of sideStrips(s,markingTrim(a),markingTrim(b))){streetDetails.push(k);(k.kind==='paving'?walks:curbs).line(k.a,k.b,k.w,k.y,C(k.kind==='paving'?'#e7e0d2':'#bbbcb4'));}
 if(i===1){edges.disk(a,width/2+.7,.025,edgeCol);roadBatch.disk(a,width/2,.04,color)}edges.disk(b,width/2+.7,.025,edgeCol);roadBatch.disk(b,width/2,.04,color);
 if(mainTypes.has(r.t)&&l>8&&!r.roundabout){for(let along=Math.max(4,markingTrim(a));along<l-Math.max(1,markingTrim(b));along+=12){let end=Math.min(along+4,l-Math.max(1,markingTrim(b)));let aa=[mix(a[0],b[0],along/l),mix(a[1],b[1],along/l)],bb=[mix(a[0],b[0],end/l),mix(a[1],b[1],end/l)];line.line(aa,bb,.14,.055,white)}if(width>=7.5&&l>markingTrim(a)+markingTrim(b)+2){const dx=b[0]-a[0],dz=b[1]-a[1],ta=markingTrim(a)/l,tb=1-markingTrim(b)/l;for(let sign of [-1,1]){const offset=(width/2-.4)*sign;line.line([mix(a[0],b[0],ta)-dz/l*offset,mix(a[1],b[1],ta)+dx/l*offset],[mix(a[0],b[0],tb)-dz/l*offset,mix(a[1],b[1],tb)+dx/l*offset],.09,.053,C('#b5bba9'))}}}
 }}
 edges.mesh(batchTexture(roadAtlas?"gravel":"plaster"));let asphaltMesh=road.mesh(batchTexture("asphalt"));if(asphaltMesh)wetRoadMaterials.push(asphaltMesh.material);unpaved.mesh(batchTexture("gravel"));walks.mesh(batchTexture("paving"));curbs.mesh(groundMat());line.mesh(groundMat());
}
function makeStreetFurniture(){
 let locations=new Set(),lamps=[];for(let s of roadSegments){if(!mainTypes.has(s.t)||s.oneway||s.l<24)continue;let dx=(s.b[0]-s.a[0])/s.l,dz=(s.b[1]-s.a[1])/s.l;for(let k=Math.max(9,markingTrim(s.a));k<s.l-9;k+=38){let side=(Math.floor((s.a[0]+s.a[1]+k)/38)%2?1:-1),o=(s.w/2+2.25)*side,x=s.a[0]+dx*k-dz*o,z=s.a[1]+dz*k+dx*o;let cell=Math.floor(x/25)+','+Math.floor(z/25);if(locations.has(cell)||blocked(x,z))continue;locations.add(cell);let angle=Math.atan2(-dz,dx),q=localPoint(x,z,angle,0,-side*.68);detailBox(x,2.65,z,.10,5.3,.10,angle,'#858982');detailBox(x,.18,z,.24,.36,.24,angle,'#777b76');detailBox(q[0],5.30,q[1],.11,.10,1.35,angle,'#8c908b');let end=localPoint(x,z,angle,0,-side*1.30);detailBox(end[0],5.26,end[1],.25,.12,.49,angle,'#c5c8ba');lamps.push({x:end[0],z:end[1],y:5.18});}}
 streetLamps=lamps;
}
function makeBuildings(){
 const walls=new Batch(),photoWalls=new Batch(),roofs=new Batch(),windows=new Batch(),found=new Batch();
 const palette=['#c8bba6','#d7d1bb','#b5b6aa','#cbbda9','#a7b4af','#d2c9b4','#bfa99a','#e1d7c4','#b8b19f'];
 const roofPalette=['#716d64','#85857b','#8d5e4f','#5d6970','#797e76','#766c62','#a8836d','#546d6c'];
 for(let b of data.buildings){let p=b.p;if(p.length<3)continue;let minX=Math.min(...p.map(x=>x[0])),maxX=Math.max(...p.map(x=>x[0])),minZ=Math.min(...p.map(x=>x[1])),maxZ=Math.max(...p.map(x=>x[1]));let cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,area=Math.abs(p.reduce((sum,q,i)=>sum+q[0]*p[(i+1)%p.length][1]-q[1]*p[(i+1)%p.length][0],0)/2);if(area<3)continue;
 let box={p,minX,maxX,minZ,maxZ,n:b.n,cat:b.cat,shops:b.shops};addGrid(buildingGrid,box,minX,minZ,maxX,maxZ);
 let small=area<180,h=clamp(b.h||((b.t==='school'||b.t==='hospital'||b.t==='apartments')?6.5+(rand()*3):storefrontCats.has(b.cat)?(area>160?5.8:3.8):small?2.7+rand()*1.1:3.8+rand()*2.0),2.3,24);
 let wall=C(b.n==='Дворец культуры'?'#e0ded4':b.n==='Администрация'?'#d7d4c8':palette[Math.floor(rand()*palette.length)]),roof=C(roofPalette[Math.floor(rand()*roofPalette.length)]),shade=C('#253a3a'),trim=C('#ded9cc');box.h=h;box.wall=wall.getStyle();box.roof=roof.getStyle();box.pitched=p.length===4&&small&&area>25&&!storefrontCats.has(b.cat);if(b.n||storefrontCats.has(b.cat))mappedBuildings.push(box);
 box.photoStyle=area>20&&b.t!=='garage'&&!['Дворец культуры','Администрация'].includes(b.n)?facadeStyle(visuals.facades.length,storefrontCats.has(b.cat)||b.shops?.length>0,h,Math.abs(Math.floor(cx*31+cz*17))):-1;
 // A thin foundation and walls follow the actual building footprint.
 found.polygon(p,.012,C('#868b77'));
 for(let i=0;i<p.length;i++){let a=p[i],bb=p[(i+1)%p.length],l=distance(a,bb);if(l<.1)continue;let cw=wall.clone().multiplyScalar(.84+.16*Math.abs((bb[0]-a[0])/l));if(box.photoStyle>=0&&l>3.5){for(const q of wallTiles(a,bb,h,box.photoStyle))photoWalls.photoQuad(...q,box.photoStyle,C('#ffffff'));continue}walls.quad([a[0],.01,a[1]],[bb[0],.01,bb[1]],[bb[0],h,bb[1]],[a[0],h,a[1]],cw);
 // Windows and doors are generic visual details, not surveyed façade data.
 if(l>4&&area>20&&b.t!=='garage'){let count=Math.min(14,Math.floor(l/3.4)),levels=Math.max(1,Math.floor(h/3.1));for(let j=0;j<count;j++){let t=(j+.5)/count,w=Math.min(1.05,l/count*.42),t1=t-w/(2*l),t2=t+w/(2*l);for(let k=0;k<levels;k++){let y=.95+k*3.05,top=Math.min(h-.28,y+1.2);if(top<y+.25)continue;let ox=-(bb[1]-a[1])/l*.025,oz=(bb[0]-a[0])/l*.025;let ax=mix(a[0],bb[0],t1),az=mix(a[1],bb[1],t1),bx=mix(a[0],bb[0],t2),bz=mix(a[1],bb[1],t2);for(let s of [-1,1])windows.quad([ax+ox*s,y,az+oz*s],[bx+ox*s,y,bz+oz*s],[bx+ox*s,top,bz+oz*s],[ax+ox*s,top,az+oz*s],shade)}}}}
 // Hip roofs on simple rectangular homes; other footprints receive flat roofs.
 if(box.pitched&&b.t!=='garage'){let ridgeH=h+clamp(Math.sqrt(area)*.135,.8,2.1);let mid=[cx,ridgeH,cz];for(let i=0;i<4;i++){let a=p[i],d=p[(i+1)%4];roofs.tri([a[0],h,a[1]],[d[0],h,d[1]],mid,roof.clone().multiplyScalar(.88+rand()*.16))}}
 else roofs.polygon(p,h+.02,roof);
 }
 found.mesh(groundMat());const standardWalls=walls.mesh(batchTexture('plaster'));if(standardWalls)standardWalls.castShadow=true;
 if(visuals.facadeAtlas&&photoWalls.pos.length){const tex=new T.Texture(visuals.facadeAtlas);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;tex.anisotropy=8;const mesh=photoWalls.mesh(new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.96,side:T.DoubleSide}));mesh.castShadow=true}roofs.mesh(batchTexture('roof')).castShadow=true;windows.mesh(new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:.05,side:T.DoubleSide}));
}
function instanced(geometry,material,transforms){if(!transforms.length)return;const m=new T.InstancedMesh(geometry,material,transforms.length),o=new T.Object3D();transforms.forEach((t,i)=>{o.position.set(t[0],t[1],t[2]);o.scale.set(t[3],t[4],t[5]);o.rotation.set(0,t[6]||0,0);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(t[7])m.setColorAt(i,C(t[7]))});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.castShadow=m.receiveShadow=true;scene.add(m);return m}
function makeScenery(){
 let trunks=[],crowns=[],streetPoles=[],lampArms=[],lampBulbs=[],shadowTrees=new Batch();
 const used=new Set();for(let i=0;i<2700;i++){let x=(rand()-.5)*2640,z=(rand()-.5)*3000;if(i<1400){let seg=roadSegments[Math.floor(rand()*roadSegments.length)];let t=rand(),l=seg.l,side=(rand()<.5?-1:1)*(seg.w/2+3+rand()*5);x=mix(seg.a[0],seg.b[0],t)-(seg.b[1]-seg.a[1])/l*side;z=mix(seg.a[1],seg.b[1],t)+(seg.b[0]-seg.a[0])/l*side}
 if(Math.abs(x)>1350||Math.abs(z)>1500||blocked(x,z)||(data.market&&pointIn(x,z,data.market.p)))continue;let nr=nearestRoad(x,z);if(nr&&nr.d<nr.s.w/2+1.6)continue;let key=Math.floor(x/4)+','+Math.floor(z/4);if(used.has(key))continue;used.add(key);let h=3+rand()*4,r=1.6+rand()*1.2;let type=Math.abs(Math.floor(x*13+z*7))%3===0?1:Math.abs(Math.floor(x*17+z*11))%3===0?2:Math.abs(Math.floor(x*5+z*17))%6===0?4:0;softTrees.push({x,z,h:type===1?h*1.40:h,r,type});trunks.push([x,h*.36,z,.26,h*.72,.26,0]);crowns.push([x,h*.82,z,r,h*.62,r,rand()*TAU,['#607e43','#789653','#4f7341','#8a9d58'][Math.floor(rand()*4)]]);if(rand()>.5)crowns.push([x+.6,h*.98,z+.3,r*.8,h*.5,r*.8,rand()*TAU,'#769556']);shadowTrees.disk([x+.7,z+.5],r*.8,.003,C('#74846c'))}
 shadowTrees.mesh(groundMat());
 // Additional decorative shrubs and roadside ground cover placed clear of buildings and travel lanes.
 for(let i=0;i<softTrees.length;i+=5){let t=softTrees[i],x=t.x+Math.sin(i*1.71)*2.4,z=t.z+Math.cos(i*1.23)*2.4,n=nearestRoad(x,z);if(!n||n.d<n.s.w/2+2.15||blocked(x,z))continue;let type=i%15===0?5:3,h=type===5?.37:.90+(i%4)*.13;softPlants.push({x,z,h,r:h*.48,type})}
 if(photoTree||visuals.flora.some(Boolean)){
 const groups=new Map();for(let t of [...softTrees,...softPlants]){let im=visuals.flora[t.type??0]||(t.h>1.6?photoTree:null);if(!im)continue;let h=t.h,w=h*im.width/im.height,angle=((Math.sin(t.x*11+t.z*7)*.5+.5)*TAU);if(!groups.has(im))groups.set(im,[]);for(let j=0;j<2;j++)groups.get(im).push([t.x,h*.5,t.z,w,h,1,angle+j*Math.PI/2])}
 if(!software)for(let [im,trees] of groups){let tex=new T.CanvasTexture(im);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;let mat=new T.MeshStandardMaterial({map:tex,alphaTest:.42,side:T.DoubleSide,roughness:1});instanced(new T.PlaneGeometry(1,1),mat,trees)}
 }else{instanced(new T.CylinderGeometry(.5,.7,1,6),new T.MeshStandardMaterial({color:'#796549',roughness:1}),trunks);instanced(new T.IcosahedronGeometry(1,2),new T.MeshStandardMaterial({color:'#ffffff',roughness:1,map:surfaceTexture('foliage'),vertexColors:false}),crowns);}
 let lampSet=new Set();for(let s of roadSegments){if(!mainTypes.has(s.t)||s.l<22)continue;for(let t=12;t<s.l;t+=36){let side=s.w/2+.8,x=mix(s.a[0],s.b[0],t/s.l)-(s.b[1]-s.a[1])/s.l*side,z=mix(s.a[1],s.b[1],t/s.l)+(s.b[0]-s.a[0])/s.l*side;let key=Math.round(x/15)+','+Math.round(z/15);if(lampSet.has(key)||blocked(x,z))continue;lampSet.add(key);let angle=Math.atan2(s.b[0]-s.a[0],s.b[1]-s.a[1])+Math.PI/2;streetPoles.push([x,2.65,z,.13,5.3,.13,0]);let xx=x+Math.sin(angle)*.6,zz=z+Math.cos(angle)*.6;lampArms.push([xx,5.2,zz,.13,.12,1.2,angle]);lampBulbs.push([xx+Math.sin(angle)*.48,5.12,zz+Math.cos(angle)*.48,.32,.12,.5,angle])}}
 for(let p of streetPoles)detailBoxes.push({x:p[0],y:p[1],z:p[2],w:p[3],h:p[4],d:p[5],angle:p[6],color:'#889592'});for(let p of lampArms)detailBoxes.push({x:p[0],y:p[1],z:p[2],w:p[3],h:p[4],d:p[5],angle:p[6],color:'#6e7f7c'});for(let p of lampBulbs)detailBoxes.push({x:p[0],y:p[1],z:p[2],w:p[3],h:p[4],d:p[5],angle:p[6],color:'#dbddce'});
 instanced(new T.CylinderGeometry(.5,.6,1,6),new T.MeshStandardMaterial({color:'#8d9897'}),streetPoles);instanced(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:'#757f7e'}),lampArms);let lampMat=new T.MeshStandardMaterial({color:'#f1edd3',emissive:'#ffddab',emissiveIntensity:0});instanced(new T.BoxGeometry(1,1,1),lampMat,lampBulbs);lights.push(lampMat);
}
function makeCar(){
 const color=bodyMat?'#'+bodyMat.color.getHexString():$('carColor').value;
 if(car){scene.remove(car);bodyMat?.dispose();}
 
 for(const h of playerHeadlamps){scene.remove(h.light);scene.remove(h.light.target)}playerHeadlamps=[];playerIndicators=[];
 const [w,l,h]=vehicle.dims;car=makeNpcCar({kind:vehicle.kind,model:vehicle.id,color},true);
 bodyMat=car.userData.paint;playerBrakeMat=car.userData.red;playerIndicators=car.userData.indicators;
 taxiRoof=piece(car,0,h+.12,-.15,.85,.22,.38,new T.MeshStandardMaterial({color:'#ffd66f',emissive:'#c59b34',emissiveIntensity:.20}));taxiRoof.visible=!!taxiActive;
 if(!software)for(let x of [-w*.34,w*.34]){let light=new T.SpotLight('#fff2d5',0,60,.31,.55,1.2);scene.add(light);scene.add(light.target);playerHeadlamps.push({light,x})}
 let sc=document.createElement('canvas');sc.width=sc.height=64;let ct=sc.getContext('2d'),gr=ct.createRadialGradient(32,32,4,32,32,32);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');ct.fillStyle=gr;ct.fillRect(0,0,64,64);let st=new T.CanvasTexture(sc);let shadow=new T.Mesh(new T.PlaneGeometry(w*1.8,l*1.25),new T.MeshBasicMaterial({map:st,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.065;car.add(shadow);
 wheelSpin=0;chassisMotion={roll:0,pitch:0,bounce:0};camReady=false;
}
function vehiclePreview(){
 for(const id of ['introCar','carModel'])$(id).value=selectedVehicle;
 $('vehicleName').textContent=vehicle.name;
 $('carInfo').textContent=vehicle.version+' • '+(vehicle.kind==='suv'?'SUV':vehicle.kind==='hatchback'?'Ixcham xetchbek':'Sedan');
 const im=visuals.preview(selectedVehicle);for(let id of ['introPreview','settingsPreview']){let c=$(id),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);if(im){let f=Math.min(c.width*.95/im.width,c.height*.96/im.height),w=im.width*f,h=im.height*f;ctx.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h)}}
}
function selectVehicle(id){
 if(!VEHICLES[id])return;if(id===selectedVehicle)return;
 if(started&&(Math.abs(speed)>.9||taxiActive&&taxiPhase!=='idle')){vehiclePreview();showToast(taxiActive&&taxiPhase!=='idle'?'Avval buyurtmani yakunlang':'Avval avtomobilni to‘xtating');return}
 const newVehicle=getVehicle(id),sizes=bodySize(newVehicle);
 if(started&&(traffic?.collides(px,pz,heading,...sizes)||gridAround(buildingGrid,px,pz,1).some(b=>polygonHits(body(px,pz,heading,...sizes),b.p)))){vehiclePreview();showToast('Avtomobilni almashtirish uchun ochiq joyga chiqing');return}
 vehicle=newVehicle;selectedVehicle=id;speed=0;brakeHold=0;driveAccel=0;playerWheelAngle=0;steerVisual=0;clearDriveInput();makeCar();cockpit?.select(id);
 try{localStorage.setItem('nooqat-vehicle-v10',id)}catch{}vehiclePreview();prevDrawTime=0;if(started)showToast(vehicle.name+' tanlandi');
}
function dimensions(v){return v.model?getVehicle(v.model).dims:carDims[v.kind]}
let traffic=null,carModels=new Map(),peopleModels=new Map(),signalModels=[],roadPaint=[],lastTrafficToast=0,roundaboutCenter=null;
const carDims={sedan:[1.83,4.45,1.58],hatchback:[1.72,3.78,1.58],minivan:[1.94,4.80,1.99],suv:[1.94,4.57,1.87]},signalColors={red:'#ff423b',yellow:'#ffcd49',green:'#41f18d'};
const cityMaterials=new Map(),unitBox=new T.BoxGeometry(1,1,1),unitWheel=new T.CylinderGeometry(1,1,1,16),unitSphere=new T.SphereGeometry(1,12,9);
function cityMat(col,met=0,rough=.74){let key=col+met+rough;if(!cityMaterials.has(key))cityMaterials.set(key,new T.MeshStandardMaterial({color:col,metalness:met,roughness:rough}));return cityMaterials.get(key)}
function piece(parent,x,y,z,w,h,d,mat,geo=unitBox){let m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function shellPoints(r){let [y,w,f,b]=r,a=w/2,c=Math.min(.30,w*.18,(f-b)*.13);let pts=[];for(let corner of [[a-c,b+c,-Math.PI/2], [a-c,f-c,0],[-a+c,f-c,Math.PI/2],[-a+c,b+c,Math.PI]]){for(let j=0;j<4;j++){let t=corner[2]+j*Math.PI/6;pts.push([corner[0]+Math.cos(t)*c,y,corner[1]+Math.sin(t)*c])}}return pts}
function roundedShell(parent,rings,mat){let pts=rings.flatMap(shellPoints),N=shellPoints(rings[0]).length,idx=[];for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){let a=i*N+j,b=i*N+(j+1)%N,c=b+N,d=a+N;idx.push(a,c,b,a,d,c)}let k=(rings.length-1)*N;for(let i=1;i<N-1;i++)idx.push(k,k+i+1,k+i,0,i,i+1);let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex(idx);g.computeVertexNormals();let m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function vehicleRings(kind,model){let [w,l,h]=model?getVehicle(model).dims:carDims[kind],large=kind==='suv'||kind==='minivan',f=l*(large?.28:.20),b=-l*(large?.39:kind==='hatchback'?.36:.27);
 return [[[.30,w*.90,l*.46,-l*.46],[.48,w,l*.50,-l*.50],[h*.57,w*.99,l*.48,-l*.48],[h*.64,w*.90,l*.44,-l*.44]],[[h*.63,w*.85,f,b],[h-.07,w*.72,f-l*.10,b+l*.09]],[[h-.08,w*.73,f-l*.10,b+l*.09],[h,w*.67,f-l*.115,b+l*.10]]]}
const vehicleGeometry=new Map();
function hullGeometry(model,kind){
 const key=model+'|'+kind;if(vehicleGeometry.has(key))return vehicleGeometry.get(key);
 const positions=[],uv=[],normals=[];
 for(const f of carHull(model).faces)if(f.kind===kind){
  for(let i=1;i<f.vertices.length-1;i++)for(const k of [0,i,i+1]){
   positions.push(...f.vertices[k]);uv.push(...(f.uv?.[k]||[0,0]));normals.push(...(f.normals?.[k]||f.normal));
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));vehicleGeometry.set(key,g);return g;
}
function attachHull(shell,v,paint){
 const model=v.model;const skins={};
 for(const kind of ['side','front','rear','roof','hood','deck','windshield','rearGlass','under']){
  let photo=kind==='under'?null:visuals.surface(model,v.color,kind);
  const gl=kind==='windshield'||kind==='rearGlass';
  let mat=kind==='under'?cityMat('#25292b'):new T.MeshPhysicalMaterial({color:'#ffffff',map:photo?visuals.texture(T,photo):null,roughness:gl?.25:.36,metalness:gl?.1:.24,clearcoat:.7,clearcoatRoughness:.22,side:T.DoubleSide});
  if(kind!=='under')skins[kind]=mat;
  let m=new T.Mesh(hullGeometry(model,kind),mat);m.castShadow=m.receiveShadow=true;shell.add(m);
 }
 shell.userData.skins=skins;
}
function updateCarColor(){
 bodyMat.color.set($('carColor').value);
 const color='#'+bodyMat.color.getHexString();
 for(const [kind,mat] of Object.entries(car.userData.shell.userData.skins||{})){let photo=visuals.surface(selectedVehicle,color,kind);if(photo){mat.map=visuals.texture(T,photo);mat.needsUpdate=true}}
}
// Rounded rubber shoulder and tread; a short sidewall taper stops the
// tyres looking like narrow black cylinders.
const roundedTyre=new T.LatheGeometry([new T.Vector2(.68,-.31),new T.Vector2(.87,-.32),new T.Vector2(.96,-.25),new T.Vector2(1,-.13),new T.Vector2(1,.13),new T.Vector2(.96,.25),new T.Vector2(.87,.32),new T.Vector2(.68,.31),new T.Vector2(.68,-.31)],28);
function makeNpcCar(v,player=false){let g=new T.Group(),[w,l,h]=dimensions(v),profile=v.model?getVehicle(v.model):null,wr=profile?.radius||.355,wb=profile?.wheelbase||l*.60,paint=player?new T.MeshPhysicalMaterial({color:v.color,metalness:.50,roughness:.22,clearcoat:1,clearcoatRoughness:.15}):cityMat(v.color,.42,.28),glass=cityMat('#304c60',.55,.17),black=cityMat('#20282d'),rim=cityMat('#b8c2c6',.8,.28),red=new T.MeshStandardMaterial({color:'#a5252c',emissive:'#ae1424',emissiveIntensity:.25}),white=cityMat('#e9f0e9',.2,.24),rings=vehicleRings(v.kind,v.model);
 const shell=new T.Group();g.add(shell);g.userData.shell=shell;g.userData.paint=paint;if(v.model){attachHull(shell,v,paint)}else{roundedShell(shell,rings[0],paint);roundedShell(shell,rings[1],glass);roundedShell(shell,rings[2],paint);}g.userData.wheels=[];g.userData.indicators=[];
 for(let s of [-1,1]){let x=s*w*.31;
 if(!v.model){piece(shell,x,h*.51,l*.481,w*.24,.135,.09,white);piece(shell,x,h*.51,-l*.487,w*.24,.155,.09,red)}
 let amber=new T.MeshStandardMaterial({color:'#a86c2b',emissive:'#ff9a15',emissiveIntensity:.01,transparent:true,opacity:0});let brake=new T.MeshStandardMaterial({color:'#dd2532',emissive:'#ff3540',emissiveIntensity:1.1,transparent:true,opacity:0});
 piece(shell,s*w*.37,h*.43,l*.501,.17,.065,.025,amber);piece(shell,s*w*.37,h*.53,-l*.501,.17,.065,.025,amber);piece(shell,s*w*.34,h*.55,-l*.499,w*.14,.078,.025,brake);
 g.userData.indicators.push({side:s,mat:amber});(g.userData.brakes||=[]).push(brake);
 piece(shell,s*w*.49,h*.66,l*.13,.11,.10,.20,paint,unitSphere);piece(shell,s*w*.535,h*.66,l*.125,.035,.076,.145,glass,unitSphere);
 for(let j of [-1,1]){let pivot=new T.Group(),spin=new T.Group();pivot.position.set(s*w*.44,wr,j*wb/2);g.add(pivot);pivot.add(spin);let wheel=piece(spin,0,0,0,wr,wr,wr,black,roundedTyre);wheel.rotation.z=Math.PI/2;let hub=piece(spin,s*wr*.35,0,0,wr*.66,.025,wr*.66,rim,unitWheel);hub.rotation.z=Math.PI/2;for(let i=0;i<5;i++){let a=i*TAU/5,m=piece(spin,s*wr*.40,Math.cos(a)*wr*.33,Math.sin(a)*wr*.33,.018,wr*.4,.032,black);m.rotation.x=a}g.userData.wheels.push({pivot,spin,front:j>0})}}
 if(!v.model){piece(shell,0,.41,l*.465,w*.83,.14,.25,black);piece(shell,0,.41,-l*.465,w*.83,.14,.25,black)}
 scene.add(g);g.userData.red=red;return g}
function makeNpcPed(p){let g=new T.Group(),coat=cityMat(p.coat),pants=cityMat(p.pants),skin=cityMat(p.skin),black=cityMat('#273238'),hair=cityMat('#382f2b'),arms=[],legs=[];piece(g,0,1.09,0,.40,.58,.26,coat);piece(g,0,1.57,0,.139,.17,.135,skin,unitSphere);piece(g,0,1.69,-.022,.142,.09,.138,hair,unitSphere);piece(g,0,1.43,0,.125,.11,.13,skin);
 for(let s of [-1,1]){let a=new T.Group();a.position.set(s*.24,1.34,0);g.add(a);piece(a,0,-.20,0,.12,.43,.12,coat);piece(a,0,-.45,0,.103,.13,.10,skin);arms.push(a);let b=new T.Group();b.position.set(s*.103,.81,0);g.add(b);piece(b,0,-.33,0,.15,.65,.15,pants);piece(b,0,-.715,.04,.16,.13,.26,black);legs.push(b)}
 if(p.id%5===0){piece(g,0,1.64,-.002,.149,.153,.146,cityMat('#b7b1a2'),unitSphere);piece(g,0,1.43,.02,.31,.20,.22,cityMat('#b7b1a2'))}
 g.scale.setScalar(p.height/1.73);g.userData={arms,legs};scene.add(g);return g}
function initTraffic(){traffic=new CityTraffic(roadSegments,data.trafficSignals||[],worldBounds,blocked);$('trafficDensity').value=mobile?'low':'medium';traffic.configure($('trafficDensity').value,{x:px,z:pz,angle:heading});let batch=new Batch();
 function stripe(a,b,w){batch.line(a,b,w,.083,C('#e4e1cd'));roadPaint.push({a,b,w})}
 for(let c of traffic.crossings){let n=Math.max(4,Math.floor(c.w/.80));for(let i=0;i<n;i++){let p=localPoint(c.x,c.z,c.angle,(i-(n-1)/2)*.8,0);stripe(localPoint(...p,c.angle,0,-1.5),localPoint(...p,c.angle,0,1.5),.43)}}
 for(let s of traffic.signals)for(let a of s.approaches){let angle=a.angle,[x,z]=localPoint(s.x,s.z,angle,-a.w/2-.75,-(s.crossing?3.4:5.2)),g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;piece(g,0,1.73,0,.065,3.46,.065,cityMat('#859292',.40),unitWheel);piece(g,0,3.12,0,.36,.96,.25,cityMat('#283032'));let lamps=[];for(let [i,color] of ['red','yellow','green'].entries()){let mat=new T.MeshStandardMaterial({color:'#253231',emissive:signalColors[color],emissiveIntensity:.02});piece(g,0,3.44-i*.29,-.135,.107,.108,.10,mat,unitSphere);piece(g,0,3.57-i*.29,-.16,.26,.05,.17,cityMat('#202a2b'));lamps.push([color,mat])}scene.add(g);signalModels.push({x,z,angle,s,lamps});let st=localPoint(s.x,s.z,angle,0,-6.5);stripe(localPoint(...st,angle,-a.w*.48,0),localPoint(...st,angle,-.08,0),.20)}
 batch.mesh(groundMat());syncTraffic();}
function actorPhoto(g,photo,x,z,w,h,visible){
 let sprite=g.userData.photoSprite;if(!photo||!visible){if(sprite)sprite.visible=false;return false}
 if(!sprite){sprite=new T.Sprite(new T.SpriteMaterial({transparent:true,alphaTest:.30,depthWrite:true,toneMapped:false}));sprite.center.set(.5,0);scene.add(sprite);g.userData.photoSprite=sprite}
 let tex=visuals.texture(T,photo);if(sprite.material.map!==tex){sprite.material.map=tex;sprite.material.needsUpdate=true}sprite.material.color.set(night?'#87939f':'#ffffff');sprite.position.set(x,.035,z);sprite.scale.set(w,h,1);sprite.visible=true;g.visible=false;return true
}
function syncTraffic(){if(!traffic||software)return;for(let v of traffic.vehicles){let g=carModels.get(v.id);if(!g&&v.enabled){g=makeNpcCar(v);carModels.set(v.id,g)}if(!g)continue;g.visible=!!(v.active&&v.enabled&&Math.hypot(v.x-px,v.z-pz)<290);if(!g.visible){if(g.userData.photoSprite)g.userData.photoSprite.visible=false;continue}
 actorPhoto(g,null,v.x,v.z,1,1,false);g.position.set(v.x,0,v.z);g.rotation.y=v.angle;g.userData.red.emissiveIntensity=v.braking?1.5:night?.7:.15;for(let b of g.userData.brakes||[])b.opacity=v.braking?.9:night?.35:0;for(let a of g.userData.indicators||[])a.mat.opacity=blinkOn(visualTime)&&v.indicator===a.side?.92:0;for(let w of g.userData.wheels||[]){w.spin.rotation.x=v.wheelPhase||0;w.pivot.rotation.y=w.front?(v.steerVisual||0):0}}
 for(let p of traffic.people){let g=peopleModels.get(p.id);if(!g&&p.enabled){g=makeNpcPed(p);peopleModels.set(p.id,g)}if(!g)continue;g.visible=!!(p.active&&p.enabled&&Math.hypot(p.x-px,p.z-pz)<155);if(!g.visible){if(g.userData.photoSprite)g.userData.photoSprite.visible=false;continue}
 const dist=Math.hypot(p.x-camera.position.x,p.z-camera.position.z),pv=camMode!==3&&dist>3.2&&dist<100?visuals.ped(p,camera.position):null;if(pv&&actorPhoto(g,pv,p.x,p.z,p.height*pv.im.width/pv.im.height,p.height,true))continue;actorPhoto(g,null,p.x,p.z,1,1,false);g.position.set(p.x,0,p.z);g.rotation.y=p.angle;let a=p.walking?Math.sin(p.walk)*.55:0;g.userData.arms.forEach((m,i)=>m.rotation.x=a*(i?1:-1));g.userData.legs.forEach((m,i)=>m.rotation.x=a*(i?-1:1))}
 for(let l of signalModels){let state=signalState(l.s,l.angle,traffic.clock);for(let [key,m] of l.lamps){m.color.set(key===state?signalColors[key]:'#23312f');m.emissiveIntensity=key===state?2.2:.02}}}
function updateSignalHud(){let q=traffic?.nearSignal(px,pz,heading,60),el=$('signalHud');el.hidden=!q||!started;if(q){el.dataset.light=q.state;$('signalText').textContent=q.state==='red'?'Qizil — to‘xtang':q.state==='yellow'?'Sariq — sekinlang':'Yashil — yo‘l ochiq';$('signalDist').textContent=Math.round(q.distance)+' m'}}
function addRoundabout(){let road=data.roads.find(r=>r.roundabout);if(!road)return;let ps=road.p.slice(0,-1),x=ps.reduce((n,p)=>n+p[0],0)/ps.length,z=ps.reduce((n,p)=>n+p[1],0)/ps.length,r=9.1;roundaboutCenter={x,z,r};let batch=new Batch();batch.disk([x,z],r+.45,.063,C('#c6bdab'));batch.disk([x,z],r,.07,C('#86966e'));let inner=batch.mesh(groundMat());inner.receiveShadow=true;
 // The mapped central island and the existence of its monument are reference-based;
 // the precise monument sculpture, garden layout, and scale are illustrative.
 detailBox(x,.18,z,4.6,.36,4.6,0,'#a8ada6','plaster');detailBox(x,.64,z,3.35,.62,3.35,0,'#c4c4bc','plaster');detailBox(x,1.22,z,1.82,.70,1.82,0,'#8f9390','plaster');detailBox(x,2.5,z,.68,2.0,.68,0,'#b8b8ab','plaster');
 for(let i=0;i<12;i++){let a=i*TAU/12,xx=x+Math.sin(a)*7.7,zz=z+Math.cos(a)*7.7;detailBox(xx,.13,zz,1.3,.23,.64,a,i%2?'#6b8051':'#89955d');if(i%3===0)softTrees.push({x:xx,z:zz,h:3.8,r:1.25})}
}
function configureShadows(){if(software)return;let q=$('quality').value;renderer.shadowMap.enabled=q==='high'||(q==='auto'&&!mobile);renderer.shadowMap.type=T.PCFSoftShadowMap;sun.castShadow=renderer.shadowMap.enabled;sun.shadow.mapSize.set(q==='high'?2048:1024,q==='high'?2048:1024);let cam=sun.shadow.camera;cam.left=cam.bottom=-68;cam.right=cam.top=68;cam.near=10;cam.far=240;cam.updateProjectionMatrix();sun.shadow.bias=-.00016;sun.shadow.normalBias=.06}
function followShadows(){if(!software&&renderer.shadowMap.enabled){let x=Math.round(px/10)*10,z=Math.round(pz/10)*10;sun.target.position.set(x,0,z);sun.position.set(x-65,110,z+50)}}
function daySky(){if(software)return;if(visuals.sky){const tex=new T.Texture(visuals.sky);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;scene.userData.sky=tex;scene.background=tex;scene.environment=tex;scene.environmentIntensity=.50;return}let c=document.createElement('canvas');c.width=1024;c.height=512;let ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#377dab');g.addColorStop(.36,'#a8cde0');g.addColorStop(.5,'#d9e3d8');g.addColorStop(.7,'#adb69c');g.addColorStop(1,'#65705e');ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);for(let k=0;k<18;k++){let x=rand()*1024,y=70+rand()*150;for(let j=0;j<8;j++){let xx=x+rand()*110-55,yy=y+rand()*25-12,r=18+rand()*50,gr=ctx.createRadialGradient(xx,yy,0,xx,yy,r);gr.addColorStop(0,'rgba(246,248,245,.22)');gr.addColorStop(1,'rgba(246,248,245,0)');ctx.fillStyle=gr;ctx.save();ctx.translate(xx,yy);ctx.scale(1,.32);ctx.translate(-xx,-yy);ctx.fillRect(xx-r,yy-r,r*2,r*2);ctx.restore()}}let tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;scene.userData.sky=tex;scene.background=tex;scene.environment=tex;scene.environmentIntensity=.50}

function initSpawn(){let n=nearestRoad(-100,16,true)||nearestRoad(0,0);let s=n.s;heading=Math.atan2(s.b[0]-s.a[0],s.b[1]-s.a[1]);if(Math.sin(heading)<0)heading+=Math.PI;px=n.x-Math.cos(heading)*Math.min(1.8,s.w*.23);pz=n.z+Math.sin(heading)*Math.min(1.8,s.w*.23);initial={px,pz,heading};currentRoad=nearestRoad(px,pz)}
function setPosition(resetAll=false){
 let n=resetAll?null:nearestRoad(px,pz);let target=initial;
 if(n&&n.d<200){
  let h=Math.atan2(n.s.b[0]-n.s.a[0],n.s.b[1]-n.s.a[1]);if(Math.cos(heading-h)<0)h+=Math.PI;
  const lane=Math.min(1.8,n.s.w*.23);
  for(const shift of [0,4,-4,8,-8,12,-12,20,-20]){
   const x=n.x-Math.cos(h)*lane+Math.sin(h)*shift,z=n.z+Math.sin(h)*lane+Math.cos(h)*shift;
   if(!collidesBuilding(x,z,h)&&!traffic?.collides(x,z,h,...bodySize(vehicle))&&x>worldBounds.minX+12&&x<worldBounds.maxX-12&&z>worldBounds.minZ+12&&z<worldBounds.maxZ-12){target={px:x,pz:z,heading:h};break}
  }
 }
 ({px,pz,heading}=target);speed=0;brakeHold=0;driveAccel=0;playerWheelAngle=0;steerVisual=0;clearDriveInput();camReady=false;showToast('Avtomobil yo‘lga qaytarildi')
}
function resize(){let w=innerWidth,h=innerHeight;renderer.setSize(w,h);cockpit?.resize(w,h);rainField?.resize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();if(!$('mapOverlay').hidden)drawBigMap()}
function setQuality(){let q=$('quality').value;configureShadows();renderer.setPixelRatio(software?(mobile&&q!=='high'?.88:1):q==='low'?1:q==='high'?Math.min(2,devicePixelRatio):Math.min(mobile?1.3:1.65,devicePixelRatio));resize()}
function applyWeather(){if(!scene)return;if(rain){hemi.intensity=night?.47:1.32;sun.intensity=night?.13:.80;scene.fog.near=night?80:190;scene.fog.far=night?760:1150;scene.fog.color.set(night?'#172936':'#9eacb6')}else {hemi.intensity=night?.62:1.9;sun.intensity=night?.18:2.15;scene.fog.near=night?100:320;scene.fog.far=night?1050:2150;scene.fog.color.set(night?'#182d43':'#b9d7e7')}for(let m of wetRoadMaterials){m.roughness=rain?.34:1;m.metalness=rain?.16:0;m.color.set(rain?'#9eacb6':'#ffffff');m.needsUpdate=true}}
function setWeather(w){rain=w==='rain';$('weather').value=rain?'rain':'clear';rainField?.set(rain);applyWeather();prevDrawTime=0;showToast(rain?'Yomg‘ir — oyna tozalagichlar ishlaydi':'Ochiq ob-havo')}
function setPlayerSignal(s){playerSignal=playerSignal===s?0:s;signalUI='';prevDrawTime=0}
function indicatorActive(side){return (playerSignal===side||playerSignal===2)&&blinkOn(visualTime)}
function refreshIndicators(){const flash=blinkOn(visualTime),key=playerSignal+'|'+flash;if(key===signalUI)return;signalUI=key;for(const [id,side] of [['signalLeft',-1],['hazard',2],['signalRight',1]]){let e=$(id),active=playerSignal===side;e.setAttribute('aria-pressed',String(active));e.classList.toggle('flashing',active&&flash)}}
function setNight(){night=!night;scene.background=C(night?'#182d43':'#b9d7e7');scene.fog.color.set(night?'#182d43':'#b9d7e7');if(!software){if(!night&&scene.userData.sky)scene.background=scene.userData.sky;scene.environmentIntensity=night?.12:.5}scene.fog.near=night?100:320;scene.fog.far=night?1050:2150;hemi.intensity=night?.62:1.9;hemi.color.set(night?'#a2bcef':'#d9ebff');sun.intensity=night?.18:2.15;sun.color.set(night?'#aec6ff':'#fff1d7');for(let l of lights)l.emissiveIntensity=night?1.65:.25;applyWeather();$('day').querySelector('span').textContent=night?'Tun':'Kunduz';showToast(night?'Tungi rejim':'Kunduzgi rejim')}
const cameraNames=['Tashqi','Salon','Kapot','Yuqoridan'];
function setCamera(mode,notify=true){camMode=mode;camReady=false;$('camera').querySelector('span').textContent=cameraNames[mode];$('camera').title='Kamera: '+cameraNames[mode]+' (C)';$('cameraMode').value=String(mode);$('cockpitView').hidden=!(started&&mode===1&&cockpit?.dashboard);$('game').classList.toggle('cockpit-mode',started&&mode===1);if(notify)showToast(cameraNames[mode]+' kamerasi')}
function changeCamera(){setCamera((camMode+1)%4)}
function showToast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2100)}
function drawMap(ctx,canvas,transform,full=false){let w=canvas.width,h=canvas.height,scale=transform.scale,cx=transform.cx,cz=transform.cz;const tx=x=>w/2+(x-cx)*scale,tz=z=>h/2+(z-cz)*scale;ctx.clearRect(0,0,w,h);ctx.fillStyle='#273b32';ctx.fillRect(0,0,w,h);ctx.lineCap='round';ctx.lineJoin='round';
 function path(p){ctx.beginPath();ctx.moveTo(tx(p[0][0]),tz(p[0][1]));for(let i=1;i<p.length;i++)ctx.lineTo(tx(p[i][0]),tz(p[i][1]));}
 if(!full){const radX=w/(2*scale)+30,radZ=h/(2*scale)+30;ctx.fillStyle='#43574b';for(let b of data.buildings){let p=b.p;if(Math.abs(p[0][0]-cx)>radX||Math.abs(p[0][1]-cz)>radZ)continue;path(p);ctx.closePath();ctx.fill()}}
 for(let r of data.water){path(r);ctx.strokeStyle='#507b90';ctx.lineWidth=Math.max(1.8,10*scale);ctx.stroke()}
 for(let r of data.roads){path(r.p);let main=mainTypes.has(r.t);ctx.strokeStyle=main?'#95a398':'#61766a';ctx.lineWidth=Math.max(main?2:1,(roadWidths[r.t]||5)*scale*.7);ctx.stroke()}
 if(route.length){path(route);ctx.strokeStyle=taxiActive&&taxiPhase!=='idle'?'#ffda80':'#baf56b';ctx.lineWidth=Math.max(2.5,scale*4);ctx.stroke()}
 if(goal){ctx.fillStyle='#baf56b';ctx.strokeStyle='#16271c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(tx(goal[0]),tz(goal[1]),full?5:4,0,TAU);ctx.fill();ctx.stroke()}
 if(traffic){for(let s of traffic.signals){ctx.fillStyle='#ffce6b';ctx.beginPath();ctx.arc(tx(s.x),tz(s.z),full?3:4,0,TAU);ctx.fill()}if(!full){ctx.fillStyle='#dce6df';for(let v of traffic.vehicles)if(v.active&&v.enabled){ctx.beginPath();ctx.arc(tx(v.x),tz(v.z),2.1,0,TAU);ctx.fill()}}}
 if(full){for(let p of data.pois){ctx.fillStyle=p.t==='marketplace'?'#ffda80':'#d8cf9e';ctx.beginPath();ctx.arc(tx(p.x),tz(p.z),2.5,0,TAU);ctx.fill()}}
 let x=tx(px),z=tz(pz);ctx.save();ctx.translate(x,z);ctx.rotate(-heading+Math.PI);ctx.fillStyle='#baf56b';ctx.strokeStyle='#13281c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(7,7);ctx.lineTo(0,3);ctx.lineTo(-7,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function drawMini(){drawMap(miniCtx,$('miniMap'),{cx:px,cz:pz,scale:1.05})}
function drawBigMap(){let c=$('bigMap'),r=c.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio);c.width=Math.max(1,Math.round(r.width*dpr));c.height=Math.max(1,Math.round(r.height*dpr));let b=worldBounds;bigTransform={cx:(b.minX+b.maxX)/2,cz:(b.minZ+b.maxZ)/2,scale:Math.min(c.width/(b.maxX-b.minX),c.height/(b.maxZ-b.minZ))*.92};drawMap(bigCtx,c,bigTransform,true)}
class Heap{constructor(){this.a=[]}push(v){let a=this.a;a.push(v);let i=a.length-1;while(i){let p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p}a[i]=v}pop(){let a=this.a,first=a[0],v=a.pop();if(a.length){let i=0;while(2*i+1<a.length){let j=2*i+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=v[0])break;a[i]=a[j];i=j}a[i]=v}return first}}
function findRoute(from,to){if(from.s===to.s)return [[from.x,from.z],[to.x,to.z]];let start=nodeId(from.t<.5?from.s.a:from.s.b),end=nodeId(to.t<.5?to.s.a:to.s.b);let d=new Map([[start,0]]),prev=new Map(),heap=new Heap();heap.push([0,start]);while(heap.a.length){let [val,k]=heap.pop();if(val!==d.get(k))continue;if(k===end)break;for(let [key,w] of graph.get(k)?.e||[]){let nd=val+w;if(nd<(d.get(key)??Infinity)){d.set(key,nd);prev.set(key,k);heap.push([nd,key])}}}if(!d.has(end))return null;let out=[];let k=end;while(k!==undefined){out.push(graph.get(k).p);if(k===start)break;k=prev.get(k)}out.reverse();return [[from.x,from.z],...out,[to.x,to.z]]}
function clearRoute(){route=[];goal=null;goalName='';if(marker){scene.remove(marker);marker.geometry.dispose();marker.material.dispose();marker=null}if(routeObj){scene.remove(routeObj);routeObj.geometry.dispose();routeObj.material.dispose();routeObj=null}$('routeReset').hidden=true;$('routeInfo').textContent='Marshrut tanlanmagan.';$('destination').value='';if(!$('mapOverlay').hidden)drawBigMap()}
function setRoute(x,z,name='Tanlangan manzil',forTaxi=false){if(taxiActive&&taxiPhase!=='idle'&&!forTaxi){showToast('Faol taksi buyurtmasi bor.');return false}let from=nearestRoad(px,pz),to=nearestRoad(x,z);if(!to||!from)return false;let r=findRoute(from,to);if(!r){$('routeInfo').textContent='Bu yo‘l tarmog‘iga marshrut topilmadi. Boshqa joy tanlang.';return false}clearRoute();route=r;goal=[to.x,to.z];goalName=name;let total=0;for(let i=1;i<route.length;i++)total+=distance(route[i-1],route[i]);$('routeInfo').textContent=name+' · '+(total/1000).toFixed(2)+' km';$('routeReset').hidden=false;let b=new Batch();for(let i=1;i<r.length;i++)b.line(r[i-1],r[i],.6,.082,C(forTaxi?'#ffd66f':'#b7ee71'));routeObj=b.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.7}));marker=new T.Mesh(new T.ConeGeometry(1.5,3.5,14),new T.MeshBasicMaterial({color:'#baf56b'}));marker.rotation.x=Math.PI;marker.position.set(goal[0],4,goal[1]);scene.add(marker);if(!$('mapOverlay').hidden)drawBigMap();if(forTaxi)$('routeReset').hidden=true;return true}
function clearDriveInput(){keys={};touch={};activePointers.clear();document.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed'))}
function openModal(id){if(!started)return;modal=true;clearDriveInput();$(id).hidden=false;if(id==='mapOverlay')requestAnimationFrame(drawBigMap)}
function closeModal(id){$(id).hidden=true;modal=false;clearDriveInput()}
function setTouch(flag){if(!flag)clearDriveInput();$('showTouch').checked=flag;$('touchControls').classList.toggle('active',flag);$('game').classList.toggle('touch-mode',flag)}
function start(){if(started)return;started=true;modal=false;setCamera(camMode,false);$('loading').hidden=true;showToast('No‘o‘qatga xush kelibsiz!')}
// Taxi career: fictional trips on the real mapped road network.
let taxiActive=false,taxiPhase='idle',taxiJob=null,taxiWallet=0,taxiTripCount=0,taxiReady=false;
try{let saved=JSON.parse(localStorage.getItem('nooqat-taxi-v2')||'{}');taxiWallet=Math.max(0,Number(saved.money)||0);taxiTripCount=Math.max(0,Number(saved.trips)||0)}catch{}
function saveTaxi(){try{localStorage.setItem('nooqat-taxi-v2',JSON.stringify({money:taxiWallet,trips:taxiTripCount}))}catch{}}
function taxiRouteLen(r){return r?.reduce((n,q,i)=>i?n+distance(r[i-1],q):0,0)||0}
function taxiRouteBetween(a,b){let aa=nearestRoad(a.x,a.z),bb=nearestRoad(b.x,b.z);return aa&&bb?findRoute(aa,bb):null}
function taxiSwitch(force){
 if(!started)return;
 if(force===false||taxiActive){if(taxiPhase!=='idle')showToast('Buyurtma bekor qilindi.');taxiActive=false;taxiPhase='idle';taxiJob=null;clearRoute();removePassenger();if(taxiRoof)taxiRoof.visible=false;$('taxiHud').hidden=true;$('taxiToggle').classList.remove('active');$('game').classList.remove('taxi-mode');$('driveType').textContent='ERKIN HAYDASH';return}
 taxiActive=true;taxiPhase='idle';taxiJob=null;clearRoute();if(taxiRoof)taxiRoof.visible=true;$('taxiHud').hidden=false;$('taxiToggle').classList.add('active');$('game').classList.add('taxi-mode');$('driveType').textContent='TAKSI REJIMI';updateTaxiHud();showToast('Taksi xizmati yoqildi');
}
function generateJob(){
 const stands=data.places.filter(p=>['taxi','bus_station'].includes(p.t));
 let candidates=[...stands,...data.places.filter(p=>['marketplace','cafe','restaurant','mall','hospital','school'].includes(p.t))].sort((a,b)=>Math.hypot(a.x-px,a.z-pz)-Math.hypot(b.x-px,b.z-pz));
 let from=nearestRoad(px,pz);if(!from)return null;
 // Prefer a nearby and reachable taxi stop, with a real destination elsewhere in the city.
 let pk=candidates.find(p=>{let n=nearestRoad(p.x,p.z),r=n?findRoute(from,n):null;let d=taxiRouteLen(r);return r&&d>=12&&d<=650})||candidates.find(p=>taxiRouteLen(taxiRouteBetween({x:px,z:pz},p))>=12);
 if(!pk)return null;
 let targets=data.places.filter(p=>['marketplace','hospital','school','mall','cafe','bus_station','townhall','bank'].includes(p.t)&&p.n!==pk.n&&Math.hypot(p.x-pk.x,p.z-pk.z)>160);
 if(taxiTripCount===0){targets.sort((a,b)=>Number(b.t==='marketplace')-Number(a.t==='marketplace')||Math.hypot(a.x-pk.x,a.z-pk.z)-Math.hypot(b.x-pk.x,b.z-pk.z))}
 else{let i=Math.floor(rand()*Math.max(1,targets.length));targets=[...targets.slice(i),...targets.slice(0,i)]}
 let dest=null,len=0;for(let q of targets){let r=taxiRouteBetween(pk,q),l=taxiRouteLen(r);if(r&&l>=150&&l<3200){dest=q;len=l;break}}
 if(!dest)return null;
 const fare=Math.round((75+len/1000*28)/5)*5;
 return {pickup:pk,dropoff:dest,fare,len};
}
function spawnPassenger(p){
 removePassenger();let n=nearestRoad(p.x,p.z);if(!n)return;let dx=p.x-n.x,dz=p.z-n.z,l=Math.hypot(dx,dz)||1;let x=n.x+dx/l*(n.s.w/2+1.1),z=n.z+dz/l*(n.s.w/2+1.1);let g=new T.Group();g.position.set(x,0,z);let torso=new T.Mesh(new T.CapsuleGeometry(.23,.55,4,8),genericMaterial('#d9a24f'));torso.position.y=1.15;g.add(torso);let head=new T.Mesh(new T.SphereGeometry(.17,10,8),genericMaterial('#c49678'));head.position.y=1.73;g.add(head);for(let side of [-1,1]){let leg=new T.Mesh(new T.BoxGeometry(.14,.7,.17),genericMaterial('#303b42'));leg.position.set(side*.115,.36,0);g.add(leg)}scene.add(g);passenger=g;passenger.userData={x,z}; 
}
function removePassenger(){if(passenger){scene.remove(passenger);passenger.traverse(m=>{if(m.isMesh)m.geometry.dispose()});passenger=null}}
function updateTaxiHud(){
 if(!taxiActive)return;
 $('taxiMoney').innerHTML=Math.round(taxiWallet)+' <span>som</span>';$('taxiTrips').textContent=taxiTripCount;
 let state=$('taxiState'),title=$('taxiTitle'),desc=$('taxiDescription'),action=$('taxiAction');
 $('taxiStops').hidden=!taxiJob;$('taxiFare').hidden=!taxiJob;
 if(taxiJob){$('taxiPickup').textContent=taxiJob.pickup.n;$('taxiDropoff').textContent=taxiJob.dropoff.n;$('taxiFareValue').textContent=taxiJob.fare+' som'}
 let dist=goal?Math.hypot(px-goal[0],pz-goal[1]):Infinity,ready=dist<16&&Math.abs(speed)<1.8;taxiReady=ready;
 if(taxiPhase==='idle'){state.textContent='BO‘SH';title.textContent='Navbatdagi buyurtma';desc.textContent='Yo‘lovchi olib, belgilangan manzilga yetkazing.';action.textContent='Buyurtma olish';action.disabled=false}
 else if(taxiPhase==='pickup'){state.textContent='YO‘LOVCHIGA';title.textContent='Yo‘lovchi kutmoqda';desc.textContent=dist<16?'Belgilangan joyda to‘xtang.':(dist<100?Math.round(dist)+' m':(dist/1000).toFixed(2)+' km')+' qoldi (to‘g‘ri chiziqda).';action.textContent=ready?'Yo‘lovchini olish':dist<16?'Avval to‘xtang':'Yo‘lovchi tomon boring';action.disabled=!ready}
 else if(taxiPhase==='dropoff'){state.textContent='SAFAR';title.textContent='Manzilga olib boring';desc.textContent=dist<16?'Yo‘lovchini tushirish uchun to‘xtang.':(dist<100?Math.round(dist)+' m':(dist/1000).toFixed(2)+' km')+' qoldi (to‘g‘ri chiziqda).';action.textContent=ready?'Safarni yakunlash':dist<16?'Avval to‘xtang':'Manzil tomon boring';action.disabled=!ready}
}
function taxiAction(){
 if(!taxiActive)return;
 if(taxiPhase==='idle'){let job=generateJob();if(!job){showToast('Yaqin buyurtma topilmadi. Boshqa joyga boring.');return}taxiJob=job;taxiPhase='pickup';if(!setRoute(job.pickup.x,job.pickup.z,job.pickup.n,true)){taxiPhase='idle';taxiJob=null;updateTaxiHud();return}spawnPassenger(job.pickup);showToast('Buyurtma qabul qilindi');}
 else if(taxiPhase==='pickup'&&taxiReady){let d=taxiJob.dropoff;if(!setRoute(d.x,d.z,d.n,true)){showToast('Marshrut topilmadi.');return}taxiPhase='dropoff';removePassenger();showToast('Yo‘lovchi avtomobilda!')}
 else if(taxiPhase==='dropoff'&&taxiReady){taxiWallet+=taxiJob.fare;taxiTripCount++;saveTaxi();showToast('Safar yakunlandi! +'+taxiJob.fare+' som');taxiJob=null;taxiPhase='idle';clearRoute();}
 updateTaxiHud()
}

function setupEvents(){
 $('introCar').onchange=()=>selectVehicle($('introCar').value);$('carModel').onchange=()=>selectVehicle($('carModel').value);
 $('weather').onchange=()=>setWeather($('weather').value);$('signalLeft').onclick=()=>setPlayerSignal(-1);$('signalRight').onclick=()=>setPlayerSignal(1);$('hazard').onclick=()=>setPlayerSignal(2);
 window.addEventListener('keydown',e=>{if(e.repeat||!started||modal||['INPUT','SELECT'].includes(document.activeElement?.tagName))return;let k=e.key.toLowerCase();if(k==='b')setWeather(rain?'clear':'rain');if(k==='q')setPlayerSignal(-1);if(k==='e')setPlayerSignal(1);if(k==='h')setPlayerSignal(2)});

 $('start').onclick=start;$('startExterior').onclick=()=>{camMode=0;start()};$('cameraMode').onchange=()=>setCamera(+$('cameraMode').value,false);$('taxiToggle').onclick=()=>taxiSwitch();$('taxiClose').onclick=()=>taxiSwitch(false);$('taxiCompact').onclick=()=>{const collapsed=$('taxiHud').classList.toggle('compact');$('taxiCompact').setAttribute('aria-expanded',String(!collapsed));$('taxiCompact').textContent=collapsed?'+':'−';};$('taxiAction').onclick=taxiAction;$('viewBazaar').onclick=viewBazaar;document.querySelectorAll('[data-landmark]').forEach(b=>b.onclick=()=>landmarkTravel(b.dataset.landmark));$('sourceToggle').onclick=()=>{$('referencePanel').hidden=!$('referencePanel').hidden;$('sourceToggle').textContent=$('referencePanel').hidden?'Foto va video manbalari':'Manbalarni yopish'};$('camera').onclick=changeCamera;$('day').onclick=setNight;$('reset').onclick=()=>setPosition(false);$('settings').onclick=()=>openModal('settingsOverlay');$('openMap').onclick=()=>openModal('mapOverlay');$('closeMap').onclick=$('drive').onclick=()=>closeModal('mapOverlay');$('closeSettings').onclick=$('resume').onclick=()=>closeModal('settingsOverlay');$('settingsReset').onclick=()=>{if(taxiActive)taxiSwitch(false);setPosition(true);clearRoute();closeModal('settingsOverlay')};$('carColor').onchange=updateCarColor;$('quality').onchange=setQuality;$('trafficDensity').onchange=()=>{traffic.configure($('trafficDensity').value,{x:px,z:pz,angle:heading});syncTraffic()};$('showTouch').onchange=() =>setTouch($('showTouch').checked);$('routeReset').onclick=()=>{if(taxiActive&&taxiPhase!=='idle')showToast('Taksi buyurtmasi davom etmoqda.');else clearRoute()};$('fullScreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>showToast('Bu brauzer to‘liq ekranni qo‘llamaydi'));else showToast('Telefonni yon tomonga aylantiring')};
 for(let [i,p] of data.pois.entries()){let o=document.createElement('option');o.value=i;o.textContent=p.n;$('destination').append(o)}$('destination').onchange=()=>{const idx=$('destination').value;if(idx===''){if(!taxiActive||taxiPhase==='idle')clearRoute();return}const p=data.pois[+idx];setRoute(p.x,p.z,p.n);$('destination').value=idx};
 $('bigMap').addEventListener('pointerdown',e=>{if(!bigTransform)return;let c=$('bigMap'),b=c.getBoundingClientRect(),x=(e.clientX-b.left)*c.width/b.width,z=(e.clientY-b.top)*c.height/b.height;let worldX=(x-c.width/2)/bigTransform.scale+bigTransform.cx,worldZ=(z-c.height/2)/bigTransform.scale+bigTransform.cz;setRoute(worldX,worldZ)});
 const controls=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '];window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(controls.includes(k)){if(['INPUT','SELECT'].includes(document.activeElement.tagName))return;e.preventDefault();if(!started&& !$('start').hidden)start();keys[k]=true}if(e.repeat)return;if(k==='t'&&started&&!modal)taxiSwitch();if(k==='c'&&started&&!modal)changeCamera();if(k==='v'&&started&&!modal)setCamera(1);if(k==='r'&&started&&!modal)setPosition(false);if(k==='n'&&started&&!modal)setNight();if(k==='m'&&started){if($('mapOverlay').hidden&&$('settingsOverlay').hidden)openModal('mapOverlay');else if(!$('mapOverlay').hidden)closeModal('mapOverlay')}if(k==='escape'&&started){if(!$('mapOverlay').hidden)closeModal('mapOverlay');else if(!$('settingsOverlay').hidden)closeModal('settingsOverlay');else openModal('settingsOverlay')}});
 window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
 window.addEventListener('blur',clearDriveInput);window.addEventListener('pagehide',clearDriveInput);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearDriveInput();last=0}});
 const refresh=()=>{touch={};for(const key of activePointers.values())touch[key]=true;document.querySelectorAll('[data-drive]').forEach(el=>el.classList.toggle('pressed',!!touch[el.dataset.drive]))};
 document.querySelectorAll('[data-drive]').forEach(el=>{
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('dragstart',e=>e.preventDefault());
  el.addEventListener('selectstart',e=>e.preventDefault());
  el.addEventListener('pointerdown',e=>{e.preventDefault();if(modal||!started||e.button!==0)return;activePointers.set(e.pointerId,el.dataset.drive);try{el.setPointerCapture(e.pointerId)}catch{}refresh()});
  el.addEventListener('lostpointercapture',e=>{activePointers.delete(e.pointerId);refresh()});
 });
 for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,e=>{activePointers.delete(e.pointerId);refresh()});
 // Safari may still trigger a long-press selection on SVG/text descendants.
 $('touchControls').addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
 $('touchControls').addEventListener('contextmenu',e=>e.preventDefault());
 setTouch(mobile);addEventListener('resize',resize);
}
function update(dt){
 const oldSpeed=speed;let offRoad=false;
 if(started&&!modal){let gas=!!(keys.w||keys.arrowup||touch.gas),brake=!!(keys.s||keys.arrowdown||touch.brake),left=!!(keys.a||keys.arrowleft||touch.left),right=!!(keys.d||keys.arrowright||touch.right),hard=!!keys[' '];
 currentRoad=nearestRoad(px,pz);const off=!currentRoad||currentRoad.d>currentRoad.s.w/2+.7;offRoad=off;
 const next=stepDrive({x:px,z:pz,heading,speed,steer:steerVisual,brakeHold,acceleration:driveAccel},{gas,brake,hard,turn:(right?1:0)-(left?1:0)},dt,off,vehicle);
 steerVisual=next.steer;playerWheelAngle=next.wheelAngle;driveAccel=next.acceleration;gasVisual=gas&&!brake;brakeHold=next.brakeHold;
 const [halfW,halfL]=bodySize(vehicle);traffic?.update(dt,{x:px,z:pz,angle:heading,speed,halfW,halfL});
 const margin=12,inside=next.x>worldBounds.minX+margin&&next.x<worldBounds.maxX-margin&&next.z>worldBounds.minZ+margin&&next.z<worldBounds.maxZ-margin;
 const moving=Math.abs(next.speed)>.025;
 const hit=moving?traffic?.collides(next.x,next.z,next.heading,halfW,halfL):null;
 const obstacle=moving&&collidesBuilding(next.x,next.z,next.heading);
 if(inside&&!obstacle&&!hit){
  stats.dist+=Math.hypot(next.x-px,next.z-pz);px=next.x;pz=next.z;heading=next.heading;speed=next.speed;
 }else{
  // Do not advance into an obstacle, even if it has the same type as a previous hit.
  speed=0;brakeHold=0;driveAccel=0;playerWheelAngle=0;
  if(performance.now()-lastTrafficToast>2500){showToast(hit==='person'?'Piyodaga yo‘l bering':hit==='car'?'Xavfsiz masofa saqlang':obstacle?'Bino — ehtiyot bo‘ling':'Xarita chegarasi');lastTrafficToast=performance.now()}
 }
 if(goal&&(!taxiActive||taxiPhase==='idle')&&Math.hypot(goal[0]-px,goal[1]-pz)<9){showToast('Manzilga yetib keldingiz!');clearRoute()}
 }
 if(!started||modal){steerVisual*=Math.exp(-dt*8);gasVisual=false}
 car.position.set(px,0,pz);car.rotation.y=heading;
 if(started&&!modal)wheelSpin=(wheelSpin+speed*dt/vehicle.radius)%TAU;chassisMotion=suspension(vehicle,chassisMotion,steerVisual,speed,(speed-oldSpeed)/Math.max(dt,.001),dt,visualTime,offRoad);
 for(let m of car.userData.wheels){m.pivot.rotation.y=m.front?-playerWheelAngle:0;m.spin.rotation.x=wheelSpin}
 car.userData.shell.rotation.z=chassisMotion.roll;car.userData.shell.rotation.x=chassisMotion.pitch;car.userData.shell.position.y=chassisMotion.bounce;
 for(let a of playerIndicators)a.mat.opacity=indicatorActive(a.side)?.95:0;
 for(let b of car.userData.brakes||[])b.opacity=(keys.s||keys.arrowdown||touch.brake||keys[' '])?.92:night?.35:0;
 if(playerBrakeMat)playerBrakeMat.emissiveIntensity=(keys.s||keys.arrowdown||touch.brake||keys[' '])?2.5:night?1.6:.38;
 for(let h of playerHeadlamps){let q=localPoint(px,pz,heading,h.x,vehicle.dims[1]*.48),b=localPoint(px,pz,heading,h.x,30);h.light.position.set(q[0],vehicle.dims[2]*.52,q[1]);h.light.target.position.set(b[0],.35,b[1]);h.light.intensity=night?59:rain?30:0}
 let dir=new T.Vector3(Math.sin(heading),0,Math.cos(heading)),offset=camMode===0?new T.Vector3(-dir.x*(vehicle.dims[1]+5),vehicle.dims[2]+2.8,-dir.z*(vehicle.dims[1]+5)):camMode===1?new T.Vector3(-dir.x*.17+dir.z*.37,vehicle.eye+chassisMotion.bounce,-dir.z*.17-dir.x*.37):camMode===2?new T.Vector3(dir.x*1.2,1.35,dir.z*1.2):new T.Vector3(-dir.x*10,25,-dir.z*10),target=new T.Vector3(px+offset.x,offset.y,pz+offset.z);
 if(!camReady){camera.position.copy(target);camReady=true}else camera.position.lerp(target,1-Math.exp(-dt*(camMode===1?30:8)));
 camera.lookAt(px+dir.x*((camMode===1||camMode===2)?27:4.2),camMode===1?-2.65+(vehicle.eye-1.63)+chassisMotion.pitch*5:camMode===2?.5:camMode===3?.3:1.25,pz+dir.z*((camMode===1||camMode===2)?27:4.2));car.visible=camMode===0||camMode===3;
 if(marker)marker.position.y=4.6+Math.sin(performance.now()*.002)*.6;
 uiTick+=dt;if(uiTick>.18){uiTick=0;$('speed').textContent=Math.round(Math.abs(speed)*3.6);$('gear').textContent=transmission(speed,gasVisual,vehicle).gear;$('speedFill').style.width=clamp(Math.abs(speed)*3.6/180*100,0,100)+'%';$('street').textContent=currentRoad?.s.n||'No‘o‘qat shahri';$('substreet').textContent=goal?'Manzil: '+goalName:currentRoad&&currentRoad.d>currentRoad.s.w/2+2?'Yo‘ldan tashqarida':'Erkin haydash';let lat=data.origin[0]-pz/111320,lon=data.origin[1]+px/(111320*Math.cos(data.origin[0]*Math.PI/180));$('coords').textContent=lat.toFixed(4)+'° N · '+lon.toFixed(4)+'° E';drawMini();updateTaxiHud();updateSignalHud()}
}
function frame(t){requestAnimationFrame(frame);let dt=last?Math.min((t-last)/1000,.25):.016;last=t;if(started&&!modal)visualTime+=dt;let steps=Math.max(1,Math.ceil(dt/.018));for(let i=0;i<steps;i++)update(dt/steps);refreshIndicators();if(started&&!modal)rainField?.draw(dt,speed,night,camMode===1);let drawState=[px.toFixed(2),pz.toFixed(2),heading.toFixed(3),camMode,night,rain,playerSignal,taxiActive,taxiPhase,bodyMat.color.getHexString(),selectedVehicle,route.length].join('|');if(!software||((drawState!==prevDrawState||started&&!modal||t-prevDrawTime>350)&&t-prevDrawTime>32)){syncTraffic();followShadows();renderer.render(scene,camera);prevDrawTime=t;prevDrawState=drawState;if(started&&camMode===1)cockpit?.draw({px,pz,heading,speed,steer:steerVisual,gas:gasVisual,model:selectedVehicle,bodyMotion:chassisMotion,night,rain,time:visualTime,signal:playerSignal,flash:blinkOn(visualTime),roads:gridAround(roadGrid,px,pz,2),buildings:gridAround(buildingGrid,px,pz,2),traffic:traffic?.vehicles,visuals,mini:$('miniMap'),taxi:taxiActive})}}
function makeSoftwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});const archPhoto=new Image();archPhoto.src='assets/bazaar-2011.jpg';let W=0,H=0,ratio=1,mat,f,cmds=[];
 const css=(hex)=>{let c=new T.Color(hex);if(night)c.multiplyScalar(.23);return c.getStyle()};
 const colorCache=new Map(),patterns=new Map();function tint(str,factor){let key=str+'|'+factor+'|'+night;if(colorCache.has(key))return colorCache.get(key);let c=new T.Color(str);c.multiplyScalar(factor*(night?.25:1));let result=c.getStyle();colorCache.set(key,result);return result}
 function cv(p){let e=mat;return [e[0]*p[0]+e[4]*p[1]+e[8]*p[2]+e[12],e[1]*p[0]+e[5]*p[1]+e[9]*p[2]+e[13],-(e[2]*p[0]+e[6]*p[1]+e[10]*p[2]+e[14])]}
 function clip(p){let out=[];for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],ai=a[2]>=.27,bi=b[2]>=.27;if(ai)out.push(a);if(ai!==bi){let t=(.27-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),.27])}}return out}
 function project(p){return [W*.5+p[0]*f/p[2],H*.5-p[1]*f/p[2]]}
 function face(pts,col,immediate=false,stroke=false,kind=null){let cpts=clip(pts.map(cv));if(cpts.length<3)return;let projected=cpts.map(project),minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,d=0;for(let i=0;i<projected.length;i++){let [x,y]=projected[i];minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);d+=cpts[i][2]}if(maxX<0||minX>W||maxY<0||minY>H||d/cpts.length>850)return;let a={p:projected,c:col,d:d/cpts.length,s:stroke,kind};if(immediate)paint(a);else cmds.push(a)}
 function paint(a){if(a.facade&&paintFacade(ctx,a.facade,a.p,night,a.depths))return;ctx.fillStyle=a.c;if(a.gloss&&a.d<75){let y0=Math.min(...a.p.map(p=>p[1])),y1=Math.max(...a.p.map(p=>p[1]));if(y1-y0>2){let g=ctx.createLinearGradient(0,y0,0,y1),c=new T.Color(a.c);g.addColorStop(0,c.clone().multiplyScalar(night?1.30:1.25).getStyle());g.addColorStop(.23,c.clone().lerp(new T.Color(night?'#3e5067':'#d9e6eb'),a.gloss==='glass'?.38:.16).getStyle());g.addColorStop(.63,c.getStyle());g.addColorStop(1,c.clone().multiplyScalar(.76).getStyle());ctx.fillStyle=g}}ctx.beginPath();ctx.moveTo(a.p[0][0],a.p[0][1]);for(let i=1;i<a.p.length;i++)ctx.lineTo(a.p[i][0],a.p[i][1]);ctx.closePath();ctx.fill();if(a.carSurface)paintCarFace(ctx,a.carSurface,a.p,a.carUV,night);if(a.kind&&a.d<78){let p=a.p,loX=Math.max(0,Math.min(...p.map(q=>q[0]))),hiX=Math.min(W,Math.max(...p.map(q=>q[0]))),loY=Math.max(0,Math.min(...p.map(q=>q[1]))),hiY=Math.min(H,Math.max(...p.map(q=>q[1])));if((hiX-loX)*(hiY-loY)>650){let pat=patterns.get(a.kind);if(!pat){pat=ctx.createPattern(surfaceTexture(a.kind).image,'repeat');patterns.set(a.kind,pat)}if(pat){let scale=clamp(f/a.d/(a.kind==='asphalt'?260:a.kind==='paving'?125:64),.045,a.kind==='asphalt'?.36:.85);pat.setTransform(new DOMMatrix().scale(scale));ctx.save();ctx.clip();ctx.globalAlpha=roadAtlas&&['asphalt','gravel','paving'].includes(a.kind)?(night?.16:.42):a.kind==='asphalt'?.60:a.kind==='brick'?.57:.36;ctx.globalCompositeOperation=roadAtlas&&['asphalt','gravel','paving'].includes(a.kind)&&!night?'source-over':'multiply';ctx.fillStyle=pat;ctx.fillRect(loX,loY,hiX-loX,hiY-loY);ctx.restore()}}}if(a.decor){ctx.save();ctx.clip();for(let d of a.decor)paint(d);ctx.restore()}if(a.s){ctx.strokeStyle=a.c;ctx.lineWidth=.6;ctx.stroke()}if(a.sign&&a.h>4){let q=a.p,xx=q.reduce((n,v)=>n+v[0],0)/q.length,yy=q.reduce((n,v)=>n+v[1],0)/q.length;ctx.save();ctx.translate(xx,yy);let angle=Math.atan2(q[1][1]-q[0][1],q[1][0]-q[0][0]);if(Math.abs(angle)>Math.PI/2)angle+=Math.PI;ctx.rotate(angle);if(a.sign.archive&&archPhoto.complete&&archPhoto.naturalWidth){ctx.drawImage(archPhoto,200,153,487,98,-a.w/2,-a.h/2,a.w,a.h);ctx.restore();return}ctx.fillStyle=a.sign.fg;ctx.textAlign='center';ctx.textBaseline='middle';let fs=Math.min(a.sign.letters?75:32,Math.max(3,a.h*(a.sign.sub?.48:a.sign.letters?.92:.69)));ctx.font='bold '+fs+'px Arial,sans-serif';let w=ctx.measureText(a.sign.text).width;if(w>a.w*.9)ctx.font='bold '+Math.max(2,fs*a.w*.9/w)+'px Arial,sans-serif';ctx.fillText(a.sign.text,0,a.sign.sub?-a.h*.13:0);if(a.sign.sub&&a.h>10){ctx.font='bold '+Math.max(3,a.h*.22)+'px Arial,sans-serif';ctx.fillText(a.sign.sub,0,a.h*.25)}ctx.restore()}}
 function strip(a,b,w,y,col,kind=null){let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;let x=-dz/l*w/2,z=dx/l*w/2;face([[a[0]+x,y,a[1]+z],[b[0]+x,y,b[1]+z],[b[0]-x,y,b[1]-z],[a[0]-x,y,a[1]-z]],col,true,true,kind);
 // Small world-space surface tiles produce correct road foreshortening near the vehicle.
 if(!roadAtlas||night||$('quality').value==='low'||!['asphalt','paving','gravel'].includes(kind))return;
 const near=closestOn(camera.position.x,camera.position.z,{a,b});if(near.d>36)return;
 const step=kind==='paving'?2:3.2,n=Math.max(1,Math.ceil(w/step)),begin=Math.max(0,Math.floor((near.t*l-28)/step)),end=Math.min(Math.ceil(l/step),Math.ceil((near.t*l+40)/step)),im=surfaceTexture(kind).image;
 for(let k=begin;k<end;k++)for(let j=0;j<n;j++){let p0=k*step,p1=Math.min(l,(k+1)*step),q0=-w/2+j*w/n,q1=-w/2+(j+1)*w/n;let pos=(d,o)=>[a[0]+dx/l*d-dz/l*o,y,a[1]+dz/l*d+dx/l*o];let view=[pos(p0,q0),pos(p0,q1),pos(p1,q1),pos(p1,q0)].map(cv);if(view.some(v=>v[2]<.45))continue;let p=view.map(project),X=p.map(q=>q[0]),Y=p.map(q=>q[1]);let x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y);if(x1<0||x0>W||y1<0||y0>H||(x1-x0)*(y1-y0)<210)continue;ctx.save();ctx.globalAlpha=kind==='asphalt'?.74:.68;if(rain&&kind==='asphalt')ctx.filter='brightness(.59) saturate(.65)';paintFacade(ctx,im,p,false,view.map(q=>q[2]));ctx.restore()}
 }
 function softBox(b){
  let d=Math.hypot(b.x-px,b.z-pz);if(d>115)return;let center=cv([b.x,b.y,b.z]);if(center[2]<-.5||Math.abs(center[0])>Math.max(15,center[2]*1.5+b.w+b.d))return;
  const local=(x,y,z)=>{let q=localPoint(b.x,b.z,b.angle,x,z);return[q[0],b.y+y,q[1]]};let p=[];
  for(let y of [-b.h/2,b.h/2])for(let z of [-b.d/2,b.d/2])for(let x of [-b.w/2,b.w/2])p.push(local(x,y,z));
  let sides=[[0,1,5,4],[1,3,7,5],[3,2,6,7],[2,0,4,6],[4,5,7,6]];
  for(let i=0;i<sides.length;i++){let q=sides[i].map(j=>p[j]);face(q,tint(b.color,i===4?1.05:i%2?.82:.93),false,true,b.kind)}
 }
 function softSign(b){let d=Math.hypot(b.x-px,b.z-pz);if(d>110)return;let q=cv([b.x,b.y,b.z]);if(q[2]<.4)return;let dirX=Math.sin(b.angle),dirZ=Math.cos(b.angle);if((camera.position.x-b.x)*dirX+(camera.position.z-b.z)*dirZ<-.3)return;
 let left=localPoint(b.x,b.z,b.angle,-b.w/2),right=localPoint(b.x,b.z,b.angle,b.w/2);
 let p=[[left[0],b.y-b.h/2,left[1]],[right[0],b.y-b.h/2,right[1]],[right[0],b.y+b.h/2,right[1]],[left[0],b.y+b.h/2,left[1]]].map(cv);
 if(p.some(v=>v[2]<.3))return;let a=p.map(project);let w=Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1]),h=Math.hypot(a[3][0]-a[0][0],a[3][1]-a[0][1]);if(w<4||h<2||a.every(v=>v[0]<0||v[0]>W||v[1]<0||v[1]>H))return;
 cmds.push({p:a,c:b.letters?'rgba(0,0,0,0)':tint(b.bg,1),d:q[2]-.08,s:true,sign:b,w,h});
 }

 function actorShadow(x,z,rx){let q=cv([x,.07,z]);if(q[2]<.4||q[2]>130)return;let p=project(q),r=clamp(f/q[2]*rx,1,145);if(p[0]+r<0||p[0]-r>W)return;let g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,'rgba(25,29,27,.43)');g.addColorStop(1,'rgba(25,29,27,0)');ctx.save();ctx.translate(p[0],p[1]);ctx.scale(1,.48);ctx.translate(-p[0],-p[1]);ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.fill();ctx.restore()}
 function paintSprite(a){
  if(a.chase){let x=a.x+a.w/2,y=a.y+a.h*.95,r=a.w*.55;ctx.save();ctx.translate(x,y);ctx.scale(1,.20);let g=ctx.createRadialGradient(0,0,r*.2,0,0,r);g.addColorStop(0,'rgba(10,12,11,.50)');g.addColorStop(1,'rgba(10,12,11,0)');ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()}
  ctx.save();if(night)ctx.filter='brightness(.48) saturate(.75)';ctx.translate(a.x+a.w/2,a.y+a.h*.85-(a.bounce||0)*a.h*.32);if(a.roll)ctx.rotate(a.roll);if(a.flip)ctx.scale(-1,1);ctx.drawImage(a.im,-a.w/2,-a.h*.85,a.w,a.h);
  if(a.vehicle&&a.model&&a.index===2&&a.moving&&a.w>63){let p=getVehicle(a.model),[u,v,y,rr]=p.wheelCenters,r=a.w*rr*.61;for(let k of [u,v]){let x=(k-.5)*a.w,yy=(y-.85)*a.h;ctx.save();ctx.translate(x,yy);ctx.rotate(a.wheelPhase);ctx.strokeStyle=p.spokeColor;ctx.globalAlpha=.65;ctx.lineWidth=Math.max(.5,r*.12);for(let j=0;j<p.spokes;j++){let t=j*TAU/p.spokes;ctx.beginPath();ctx.moveTo(Math.cos(t)*r*.22,Math.sin(t)*r*.22);ctx.lineTo(Math.cos(t)*r,Math.sin(t)*r);ctx.stroke()}ctx.restore()}}ctx.restore();
  if(a.taxi){ctx.fillStyle='#f0cb60';ctx.fillRect(a.x+a.w*.33,a.y-4,a.w*.34,Math.max(4,a.h*.08));if(a.w>65){ctx.fillStyle='#332c20';ctx.textAlign='center';ctx.font='bold '+Math.max(7,a.h*.06)+'px Arial';ctx.fillText('TAXI',a.x+a.w*.5,a.y+Math.max(3,a.h*.03))}}
  if(a.vehicle&&a.blinks?.length){for(let side of a.blinks){let x=a.x+a.w*(side<0?.16:.84),y=a.y+a.h*(a.chase?.54:.62),r=clamp(a.w*.095,2.0,18);let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,219,99,.96)');g.addColorStop(.35,'rgba(255,159,24,.68)');g.addColorStop(1,'rgba(255,128,0,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}}
  if(a.vehicle&&a.index>=3&&a.index!==2&&(night||a.braking)){for(const side of [.20,.80]){let x=a.x+a.w*side,y=a.y+a.h*(a.chase?.70:.66),r=Math.max(2,a.w*.10),g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,81,50,.52)');g.addColorStop(1,'rgba(255,25,10,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}}
 }
 function softVehicle(v){let d=Math.hypot(v.x-px,v.z-pz);if(d>135)return;let q=cv([v.x,1,v.z]);if(q[2]<-.5||Math.abs(q[0])>Math.max(12,q[2]*1.35))return;let [w,l,h]=dimensions(v),angle=v.angle,rings=vehicleRings(v.kind,v.model),blinks=blinkOn(visualTime)?(v.indicator===2?[-1,1]:v.indicator?[v.indicator]:[]):[],point=(a)=>{let p=localPoint(v.x,v.z,angle,a[0],a[2]);return [p[0],a[1],p[1]]};
 function visible(q,col,gloss=null){let a=q[0],b=q[1],c=q[2],ab=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),ac=new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]);if(ab.cross(ac).dot(new T.Vector3(camera.position.x-a[0],camera.position.y-a[1],camera.position.z-a[2]))<0){let old=cmds.length;face(q,col);if(cmds.length>old&&gloss)cmds.at(-1).gloss=gloss}}
 function shell(r,col){let ps=r.map(a=>shellPoints(a).map(point));for(let i=0;i<ps.length-1;i++)for(let j=0;j<ps[0].length;j++){let k=(j+1)%ps[0].length;visible([ps[i][j],ps[i][k],ps[i+1][k],ps[i+1][j]],tint(col,.82+.19*(.5+.5*Math.cos(j/ps[0].length*TAU-1))),col==='#355467'?'glass':'body')}visible(ps.at(-1),tint(col,1.07),col==='#355467'?'glass':'body')}
 function b(x,y,z,w,h,d,col){let p=localPoint(v.x,v.z,angle,x,z);softBox({x:p[0],z:p[1],y,w,h,d,angle,color:col})}
 // A contact patch ties wheels to the asphalt, and stays in world space.
 face([point([-w*.47,.10,-l*.48]),point([w*.47,.10,-l*.48]),point([w*.47,.10,l*.48]),point([-w*.47,.10,l*.48])],night?'rgba(0,0,0,.55)':'rgba(20,26,27,.35)');
 if(v.model){let hull=carHull(v.model,v.player||d<15?'high':'low'),surf={};
  for(let kind of ['front','rear','side','roof','hood','deck','windshield','rearGlass'])surf[kind]=visuals.surface(v.model,v.color,kind)?.im;
  for(const ff of hull.faces){if(ff.kind==='under')continue;
   let [nx,ny,nz]=ff.normal,ca=Math.cos(angle),sa=Math.sin(angle);
   const ax=camera.position.x-v.x,az=camera.position.z-v.z,localX=ax*ca-az*sa,localZ=ax*sa+az*ca,localY=camera.position.y;
   const a=ff.vertices[0];if(nx*(localX-a[0])+ny*(localY-a[1])+nz*(localZ-a[2])<=0)continue;
   let pts=ff.vertices.map(([x,y,z])=>{if(v.player)y+=chassisMotion.bounce+x*chassisMotion.roll-z*chassisMotion.pitch;return point([x,y,z])});
   let base=tint(v.color,ff.shade),old=cmds.length;face(pts,base);
   if(cmds.length>old){let cmd=cmds.at(-1);if(surf[ff.kind]&&ff.uv&&cmd.p.length===ff.uv.length&&pts.map(cv).every(a=>a[2]>.45)){cmd.carSurface=surf[ff.kind];cmd.carUV=ff.uv;cmd.c=carPanelColor(surf[ff.kind],ff.uv,night)||base;}}
  }
 }else{shell(rings[0],v.color);shell(rings[1],'#355467');shell(rings[2],v.color);}

 for(let side of [-1,1]){for(let j of [-1,1]){let pr=v.model?getVehicle(v.model):null,wr=pr?.radius||.355,z=j*(pr?.wheelbase||l*.60)/2,x=side*w*.488,N=d<35?24:12,turn=j>0?(v.player?-playerWheelAngle:(v.steerVisual||0)):0;
  const wheelPoint=(xx,yy,zz)=>point([x+(xx-x)*Math.cos(turn)+zz*Math.sin(turn),wr+yy,z+zz*Math.cos(turn)-(xx-x)*Math.sin(turn)]);
  const circle=(xx,r)=>Array.from({length:N},(_,i)=>wheelPoint(xx,Math.sin(i*TAU/N)*r,Math.cos(i*TAU/N)*r));
  const edge=circle(x,wr*.91),o=circle(x-side*wr*.095,wr),inn=circle(x-side*wr*.52,wr),inside=circle(x-side*wr*.64,wr*.91);
  for(let k=0;k<N;k++){let j=(k+1)%N,factor=.79+.22*Math.sin(k*TAU/N)**2;face([edge[k],edge[j],o[j],o[k]],tint('#282c30',factor));face([o[k],o[j],inn[j],inn[k]],tint('#222729',factor*.85));if(d<25)face([inn[k],inn[j],inside[j],inside[k]],tint('#252a2e',factor*.84));}
  if((camera.position.x-v.x)*Math.cos(angle)*side-(camera.position.z-v.z)*Math.sin(angle)*side>0){face(circle(x+side*.012,wr*.91),tint('#222729',1));face(circle(x+side*.017,wr*.70),tint('#abb2b6',.88));face(circle(x+side*.021,wr*.59),tint('#293238',1));
   if(d<45)for(let n=0;n<(pr?.spokes||8);n++){let a=n*TAU/(pr?.spokes||8)+(v.wheelPhase||0),ps=[[.06,a-.12],[.22,a-.05],[.22,a+.10],[.06,a+.12]].map(k=>wheelPoint(x+side*.026,Math.sin(k[1])*k[0]*wr/.36,Math.cos(k[1])*k[0]*wr/.36));face(ps,tint('#c8d0d2',.95))}
   face(circle(x+side*.03,wr*.19),tint('#bfc6c9',1));}
  }
  if(!v.model){b(side*w*.31,h*.51,l*.49,w*.24,.14,.07,'#ebf1e9');b(side*w*.31,h*.51,-l*.49,w*.24,.15,.07,v.braking?'#ff4d3b':'#b72e38')}
  if(blinks.includes(side)){b(side*w*.32,h*.43,l*.50,.14,.065,.025,'#ffbb42');b(side*w*.32,h*.52,-l*.50,.14,.065,.025,'#ffbb42')}
  if(v.braking)b(side*w*.31,h*.55,-l*.50,w*.14,.065,.026,'#ff4145');
 }
 if(v.player&&taxiRoof.visible)b(0,h+.11,-.15,.85,.22,.40,'#f6ce68')
 }
 function softPed(p){if(Math.hypot(p.x-px,p.z-pz)>105)return;let a=p.angle,sc=p.height/1.73;let pv=camMode!==3?visuals.ped(p,camera.position):null;
 if(pv){let foot=cv([p.x,0,p.z]),head=cv([p.x,p.height,p.z]);if(foot[2]>.6&&head[2]>.6){let A=project(foot),B=project(head),hh=A[1]-B[1],ww=hh*pv.im.width/pv.im.height;if(hh>2&&A[0]+ww/2>=0&&A[0]-ww/2<W){let ahead=project(cv([p.x+Math.sin(a)*.5,0,p.z+Math.cos(a)*.5]));cmds.push({sprite:true,d:foot[2],im:pv.im,flip:pv.animated?pv.index===2&&ahead[0]<A[0]:pv.index%3===2&&ahead[0]<A[0],x:A[0]-ww/2,y:B[1],w:ww,h:hh});return}}}
 let stride=p.walking?Math.sin(p.walk)*.15:0;function b(x,y,z,w,h,d,col){let q=localPoint(p.x,p.z,a,x*sc,z*sc);softBox({x:q[0],z:q[1],y:y*sc,w:w*sc,h:h*sc,d:d*sc,angle:a,color:col})}
 b(0,1.09,0,.39,.58,.27,p.coat);let pp=cv([p.x,1.57*sc,p.z]);if(pp[2]>.35){let q=project(pp),r=clamp(f*.128*sc/pp[2],.8,100);cmds.push({personHead:true,d:pp[2]-.01,x:q[0],y:q[1],r,skin:tint(p.skin,1),hair:tint(p.id%5===0?'#a7a89b':'#342f2b',1)})}for(let s of [-1,1]){b(s*.105,.41,s*stride,.15,.67,.17,p.pants);b(s*.105,.06,s*stride+.035,.17,.12,.25,'#293239');b(s*.235,1.12,-s*stride,.115,.41,.13,p.coat);b(s*.235,.87,-s*stride,.103,.14,.10,p.skin)}}
 function softSignal(l){if(Math.hypot(l.x-px,l.z-pz)>115)return;let a=l.angle,dx=Math.sin(a),dz=Math.cos(a),state=signalState(l.s,a,traffic.clock);softBox({x:l.x,z:l.z,y:1.73,w:.12,h:3.46,d:.12,angle:a,color:'#89989a'});softBox({x:l.x,z:l.z,y:3.12,w:.36,h:.96,d:.25,angle:a,color:'#283131'});for(let [i,key] of ['red','yellow','green'].entries()){let col=state===key?signalColors[key]:'#30413a';softBox({x:l.x-dx*.143,z:l.z-dz*.143,y:3.44-.29*i,w:.19,h:.19,d:.035,angle:a,color:col});if(state===key){let q=cv([l.x-dx*.19,3.44-i*.29,l.z-dz*.19]);if(q[2]>.5&&q[2]<100&&(camera.position.x-l.x)*dx+(camera.position.z-l.z)*dz<0){let [x,y]=project(q);cmds.push({lamp:true,x,y,d:q[2]-.2,r:clamp(f*.13/q[2],1.6,13),c:col})}}}}

 function render(){
 camera.updateMatrixWorld(true);mat=camera.matrixWorldInverse.elements;f=H/2/Math.tan(camera.fov*Math.PI/360);
 let camdir=new T.Vector3();camera.getWorldDirection(camdir);let hor=cv([camera.position.x+camdir.x*10000,camera.position.y,camera.position.z+camdir.z*10000]);let horizon=hor[2]>0?clamp(project(hor)[1],-H,H*1.4):0;
 let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,night?'#122238':'#87bad9');sky.addColorStop(.75,night?'#3a5066':'#d6e4df');sky.addColorStop(1,night?'#3a5066':'#d6e4df');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const photoSky=visuals.skyDraw(ctx,W,H,horizon,heading,night);
 if(!photoSky&&!night&&horizon>6)for(let i=0;i<8;i++){let x=((i*.19+heading*.065)%1+1)%1*W,y=horizon*.32+Math.sin(i*2.1)*horizon*.12,r=W*(.065+.025*Math.sin(i*3.2));let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(247,248,244,.61)');g.addColorStop(1,'rgba(247,248,244,0)');ctx.save();ctx.translate(x,y);ctx.scale(1,.28);ctx.translate(-x,-y);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()}
 if(!photoSky&&horizon>0){for(let j=0;j<4;j++){let step=6,base=(10+j*17),col=night?['#536172','#455460','#394952','#34424a'][j]:['#bbc8c9','#a7b7b9','#91a6a4','#879c87'][j];ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,horizon+20);for(let i=0;i<=W+step;i+=step){let q=i/W*TAU*1.5+heading*(.9+j*.10),n=Math.sin(q*1.73+j)*.50+Math.sin(q*4.27+j*2.2)*.24+Math.sin(q*9.3+j*.6)*.11+Math.sin(q*22.9+j)*.055+Math.sin(q*51.4)*.022;let y=horizon-base-(n+.84)*(23+j*7);ctx.lineTo(i,y)}ctx.lineTo(W,horizon+20);ctx.closePath();ctx.fill()}}
 let ground=ctx.createLinearGradient(0,clamp(horizon,0,H-1),0,H);ground.addColorStop(0,night?'#37473c':'#9ea88a');ground.addColorStop(1,night?'#2d3b2c':'#82976c');ctx.fillStyle=ground;ctx.fillRect(0,Math.max(0,horizon),W,H-Math.max(0,horizon));if(photoAtlas){let p=patterns.get('grass');if(!p){p=ctx.createPattern(surfaceTexture('grass').image,'repeat');patterns.set('grass',p)}p.setTransform(new DOMMatrix().scale(.47));ctx.save();ctx.globalAlpha=night?.12:.30;ctx.fillStyle=p;ctx.fillRect(0,Math.max(0,horizon+12),W,H-Math.max(0,horizon+12));ctx.restore()}
 // Ground footprints and actual street geometry.
 for(let l of data.lands){if(l.p.some(p=>distance(p,[px,pz])<500))face(l.p.map(p=>[p[0],0,p[1]]),tint(l.t==='farmland'?'#b0ae85':l.t==='retail'?'#b9b5a3':'#94a47b',1),true)}
 if(bazaarEntrance&&Math.hypot(bazaarEntrance.x-px,bazaarEntrance.z-pz)<100){let b=bazaarEntrance;strip(localPoint(b.x,b.z,b.angle,0,-13),localPoint(b.x,b.z,b.angle,0,8),7,.02,tint('#acaa9f',1))}let segs=gridAround(roadGrid,px,pz,6);let ed=tint('#a99f8b',1),main=tint(rain?'#434e56':'#777b7c',1),small=tint(rain?'#626b70':'#898b86',1),lane=tint('#dedcc9',1.05);
 for(let s of segs)if(closestOn(px,pz,s).d<650)strip(s.a,s.b,s.w+(mainTypes.has(s.t)?2.4:1.4),.025,ed,closestOn(px,pz,s).d<35?'gravel':null);
 for(let s of segs)if(closestOn(px,pz,s).d<650)strip(s.a,s.b,s.w,.04,s.surface==='gravel'?tint('#b4a894',1):mainTypes.has(s.t)?main:small,closestOn(px,pz,s).d<70?s.surface:null);
 if(rain)for(let s of segs){if(s.surface!=='asphalt'||closestOn(px,pz,s).d>40)continue;strip(s.a,s.b,s.w*.29,.049,'rgba(156,187,208,.12)')}
 for(let k of streetDetails)if(Math.min(distance(k.a,[px,pz]),distance(k.b,[px,pz]))<205||closestOn(px,pz,k).d<90)strip(k.a,k.b,k.w,k.y,tint(k.kind==='paving'?'#bfb9ac':'#e0dacf',1),k.kind==='paving'?'paving':null);
 for(let s of segs)if(mainTypes.has(s.t)&&closestOn(px,pz,s).d<170&&s.l>3&&s.w>=7.5&&!s.oneway){let dx=(s.b[0]-s.a[0])/s.l,dz=(s.b[1]-s.a[1])/s.l;for(let side of [-1,1]){let o=(s.w/2-.35)*side,ta=markingTrim(s.a),tb=markingTrim(s.b);if(s.l>ta+tb+1)strip([s.a[0]-dz*o+dx*ta,s.a[1]+dx*o+dz*ta],[s.b[0]-dz*o-dx*tb,s.b[1]+dx*o-dz*tb],.12,.054,tint('#d1cbb9',.95));}}
 for(let s of segs)if(mainTypes.has(s.t)&&closestOn(px,pz,s).d<290&&s.l>7&&!s.oneway){for(let k=Math.max(4,markingTrim(s.a));k<s.l-Math.max(1,markingTrim(s.b));k+=12){if(k>600&&s.l>900)break;let aa=[mix(s.a[0],s.b[0],k/s.l),mix(s.a[1],s.b[1],k/s.l)],bb=[mix(s.a[0],s.b[0],Math.min(k+4,s.l-Math.max(1,markingTrim(s.b)))/s.l),mix(s.a[1],s.b[1],Math.min(k+4,s.l-Math.max(1,markingTrim(s.b)))/s.l)];strip(aa,bb,.15,.056,lane)}}
 if(roundaboutCenter){let {x,z,r}=roundaboutCenter,p=Array.from({length:32},(_,i)=>[x+Math.cos(i*TAU/32)*(r+.35),.07,z+Math.sin(i*TAU/32)*(r+.35)]);face(p,tint('#b8b3a4',1),true);face(p.map(q=>[x+(q[0]-x)*.94,.08,z+(q[2]-z)*.94]),tint('#8c9a70',1),true)}
 for(let m of roadPaint)if(distance(m.a,[px,pz])<300)strip(m.a,m.b,m.w,.083,tint('#e5e3d3',1));
 for(let i=1;i<route.length;i++)if(distance(route[i-1],[px,pz])<400)strip(route[i-1],route[i],.5,.1,taxiActive&&taxiPhase!=='idle'?'#ffda80':'#baf56b');
 if(car.visible){let cc=cv([px,.07,pz]);if(cc[2]>.4){let p=project(cc),r=f/cc[2]*1.4;let grad=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r*1.35);grad.addColorStop(0,'#1a1b1a75');grad.addColorStop(1,'#1a1b1a00');ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(p[0],p[1],r*1.35,r*.64,0,0,TAU);ctx.fill()}}
 if(!night){for(let b of gridAround(buildingGrid,px,pz,2)){let x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;if(Math.hypot(x-px,z-pz)>110)continue;face(b.p.map(p=>[p[0]+b.h*.49,.078,p[1]-b.h*.25]),'rgba(31,43,35,.16)',true)}for(let t of softTrees)if(Math.hypot(t.x-px,t.z-pz)<105)actorShadow(t.x+t.h*.48,t.z-t.h*.28,t.r*1.40)}
 if(traffic){for(let v of traffic.vehicles)if(v.active&&v.enabled)actorShadow(v.x,v.z,2.0);for(let p of traffic.people)if(p.active&&p.enabled)actorShadow(p.x,p.z,.55)}
 cmds=[];
 let bs=gridAround(buildingGrid,px,pz,4);for(let b of bs){let d=Math.hypot((b.minX+b.maxX)/2-px,(b.minZ+b.maxZ)/2-pz);if(d>270)continue;let v=cv([(b.minX+b.maxX)/2,b.h*.5,(b.minZ+b.maxZ)/2]);if(v[2]< -25 || Math.abs(v[0])>Math.max(35,v[2]*1.42+Math.max(b.maxX-b.minX,b.maxZ-b.minZ)))continue;let p=b.p,h=b.h;let orientation=Math.sign(p.reduce((sum,a,i)=>sum+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0))||1,maxDepth=d>70;for(let i=0;i<p.length;i++){let a=p[i],c=p[(i+1)%p.length],l=distance(a,c);if(l<.2)continue;let facing=orientation*((c[1]-a[1])*(camera.position.x-a[0])-(c[0]-a[0])*(camera.position.z-a[1]));if(facing<-.05)continue;let wcol=tint(b.wall,Math.abs(c[0]-a[0])>Math.abs(c[1]-a[1])?.86:1),before=cmds.length;
 if(b.photoStyle>=0&&l>3.5&&d<165){for(const q of wallTiles(a,c,h,b.photoStyle)){let base=cmds.length;face(q,wcol,false,false,'plaster');if(cmds.length>base&&q.every(p=>cv(p)[2]>.30)){cmds.at(-1).facade=visuals.facades[b.photoStyle];cmds.at(-1).depths=q.map(p=>cv(p)[2])}}continue}
 face([[a[0],0,a[1]],[c[0],0,c[1]],[c[0],h,c[1]],[a[0],h,a[1]]],wcol,false,false,'plaster');if(cmds.length===before)continue;let wallcmd=cmds.at(-1);function wallrect(u0,y0,u1,y1,col){let xyz=(u,y)=>[mix(a[0],c[0],u),y,mix(a[1],c[1],u)];face([xyz(u0,y0),xyz(u1,y0),xyz(u1,y1),xyz(u0,y1)],col,false,false)}
 let idx=cmds.length;wallrect(0,0,1,.34,tint('#85867b',.8));wallrect(0,h-.17,1,h,tint('#b3ae9f',.92));if(!maxDepth&&l>3.5){let count=Math.min(18,Math.max(1,Math.floor(l/3.2))),levels=Math.max(1,Math.floor(h/3.1));for(let j=0;j<count;j++)for(let k=0;k<levels;k++){let t=(j+.5)/count,w=Math.min(.41/count,1.2/l),y=.86+k*3.05,top=Math.min(h-.35,y+1.32);if(top-y<.35)continue;wallrect(t-w-.045/l,y-.075,t+w+.045/l,top+.075,tint('#e1ddd0',.95));wallrect(t-w,y,t+w,top,tint('#38545e',1));wallrect(t-w*.88,top-.12,t+w*.88,top-.03,tint('#9eafb7',.8));wallrect(t-.025/l,y,t+.025/l,top,tint('#c4c6bd',1));wallrect(t-w,y+(top-y)*.48,t+w,y+(top-y)*.52,tint('#a4b4b6',.9));wallrect(t-w-.08/l,y-.09,t+w+.08/l,y-.03,tint('#858780',1))}}wallcmd.decor=cmds.splice(idx);
 }
 if(b.pitched){let center=[(b.minX+b.maxX)/2,h+1.25,(b.minZ+b.maxZ)/2];for(let i=0;i<p.length;i++){let a=p[i],c=p[(i+1)%p.length];face([[a[0],h,a[1]],[c[0],h,c[1]],center],tint(b.roof,i%2?.9:1),false,true,'roof')}}else if(camera.position.y>h+.02)face(p.map(p=>[p[0],h+.02,p[1]]),tint(b.roof,1),false,true,'roof')}
 for(let t of [...softTrees,...softPlants]){let d=Math.hypot(t.x-px,t.z-pz);if(d>(t.h<1.6?58:170))continue;let p=cv([t.x,t.h,t.z]),q=cv([t.x,0,t.z]);if(p[2]<.4||q[2]<.4)continue;let pp=project(p),qq=project(q),r=clamp(t.r*f/p[2],1,150);if(pp[0]+r*2<0||pp[0]-r*2>W)continue;let im=visuals.flora[t.type??0]||(t.h>1.6?photoTree:null);if(t.h<1.6&&!im)continue;cmds.push({d:p[2],tree:true,pp,qq,r,im,sway:windSway(visualTime,t.x,t.z,rain),c:tint('#64894b',1),c2:tint('#8ca667',1)})}
 for(let d of photoPanels){if(Math.hypot(d.x-px,d.z-pz)>115)continue;let before=cmds.length;face(d.p,tint('#c6beb0',1));if(cmds.length>before&&d.p.every(p=>cv(p)[2]>.30)){let a=cmds.at(-1);a.facade=d.im;a.depths=d.p.map(p=>cv(p)[2])}}
 for(let d of detailBoxes)softBox(d);if(night)for(let lamp of streetLamps){let q=cv([lamp.x,lamp.y,lamp.z]);if(q[2]>.55&&q[2]<105){let [x,y]=project(q);if(x>0&&x<W&&y>0&&y<H)cmds.push({lamp:true,x,y,d:q[2]-.10,r:clamp(f*.19/q[2],1.2,15),c:'#ffe4a4'})}}for(let d of detailFaces)if(Math.hypot(d.x-px,d.z-pz)<120)face(d.p,tint(d.c,1),false,true,'brick');for(let d of detailSigns)softSign(d);
 if(passenger){let {x,z}=passenger.userData;softBox({x,y:1.08,z,w:.46,h:.69,d:.36,angle:0,color:'#d8a143'});softBox({x,y:1.60,z,w:.32,h:.33,d:.29,angle:0,color:'#c29d82'});for(let i of [-1,1])softBox({x:x+i*.115,y:.35,z,w:.16,h:.7,d:.19,angle:0,color:'#303b42'})}
 // Render the same original sedan with its low-poly mesh, without WebGL.
 if(traffic){for(let v of traffic.vehicles)if(v.active&&v.enabled)softVehicle(v);for(let p of traffic.people)if(p.active&&p.enabled)softPed(p);for(let l of signalModels)softSignal(l)}
 if(car.visible)softVehicle({kind:vehicle.kind,model:selectedVehicle,x:px,z:pz,angle:heading,color:'#'+bodyMat.color.getHexString(),braking:!!(keys.s||keys.arrowdown||touch.brake||keys[' ']),indicator:playerSignal,wheelPhase:wheelSpin,player:true});
 cmds.sort((a,b)=>b.d-a.d);for(let a of cmds){if(a.sprite){paintSprite(a)}else if(a.personHead){ctx.save();let g=ctx.createRadialGradient(a.x-a.r*.32,a.y-a.r*.25,0,a.x,a.y,a.r*1.3);g.addColorStop(0,a.skin);g.addColorStop(1,tint(a.skin,.65));ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(a.x,a.y,a.r,a.r*1.14,0,0,TAU);ctx.fill();ctx.fillStyle=a.hair;ctx.beginPath();ctx.ellipse(a.x,a.y-a.r*.53,a.r*1.03,a.r*.61,0,Math.PI,TAU);ctx.closePath();ctx.fill();ctx.restore()}else if(a.lamp){let g=ctx.createRadialGradient(a.x,a.y,0,a.x,a.y,a.r*2);g.addColorStop(0,a.c);g.addColorStop(.45,a.c+'c0');g.addColorStop(1,a.c+'00');ctx.fillStyle=g;ctx.beginPath();ctx.arc(a.x,a.y,a.r*2,0,TAU);ctx.fill()}else if(a.tree&&a.im){let p=a.pp,q=a.qq,h=Math.max(2,q[1]-p[1]),w=h*a.im.width/a.im.height;ctx.save();if(night)ctx.filter='brightness(.45) saturate(.8)';ctx.translate(q[0],q[1]);ctx.rotate(a.sway||0);ctx.drawImage(a.im,-w*.5,-h,w,h);ctx.restore()}else if(a.tree){let p=a.pp,q=a.qq;ctx.strokeStyle=tint('#6f5a42',1);ctx.lineWidth=Math.max(1,a.r*.15);ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(p[0],p[1]);ctx.stroke();let g=ctx.createRadialGradient(p[0]-a.r*.35,p[1]-a.r*.42,a.r*.06,p[0],p[1],a.r*1.25);g.addColorStop(0,a.c2);g.addColorStop(.65,a.c);g.addColorStop(1,tint('#395c37',1));ctx.fillStyle=g;ctx.beginPath();for(let k=0;k<21;k++){let t=k*TAU/21,r=a.r*(.86+.12*Math.sin(k*3.9));let x=p[0]+Math.cos(t)*r,y=p[1]+Math.sin(t)*r*1.13;if(k)ctx.lineTo(x,y);else ctx.moveTo(x,y)}ctx.closePath();ctx.fill();if(a.r>5){ctx.save();ctx.clip();for(let j=0;j<20;j++){let ang=j*2.399,r=a.r*.77*Math.sqrt((j+.6)/20),x=p[0]+Math.cos(ang)*r,y=p[1]+Math.sin(ang)*r*.99,rr=a.r*(.17+.10*Math.sin(j*3.1)**2),gr=ctx.createRadialGradient(x-rr*.28,y-rr*.35,0,x,y,rr*1.24);gr.addColorStop(0,j%3===0?a.c2:a.c);gr.addColorStop(1,'rgba(37,78,43,.04)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,rr,0,TAU);ctx.fill()}let pat=patterns.get('foliage');if(!pat){pat=ctx.createPattern(surfaceTexture('foliage').image,'repeat');patterns.set('foliage',pat)}if(pat){pat.setTransform(new DOMMatrix().scale(clamp(a.r/54,.15,.8)));ctx.globalAlpha=.27;ctx.globalCompositeOperation='multiply';ctx.fillStyle=pat;ctx.fillRect(p[0]-a.r,p[1]-a.r*1.2,a.r*2,a.r*2.4)}ctx.restore()}}else paint(a)}
 if(goal){let p=cv([goal[0],4.5,goal[1]]);if(p[2]>0){let [x,y]=project(p);ctx.fillStyle='#baf56b';ctx.beginPath();ctx.arc(x,y,Math.max(4,20-p[2]*.04),0,TAU);ctx.fill()}}
 }
 return {domElement:canvas,setPixelRatio(r){ratio=r},setSize(w,h){W=Math.round(w*ratio);H=Math.round(h*ratio);canvas.width=W;canvas.height=H;canvas.style.width=w+'px';canvas.style.height=h+'px'},render};
}

async function init(){
 try{
 data=await fetch('./nookat-map.json').then(r=>{if(!r.ok)throw Error('Xarita fayli topilmadi');return r.json()});
 let [lat,lon]=data.origin,[w,s,e,n]=data.bbox,scale=111320*Math.cos(lat*Math.PI/180);worldBounds={minX:(w-lon)*scale,maxX:(e-lon)*scale,minZ:(lat-n)*111320,maxZ:(lat-s)*111320};
 scene=new T.Scene();scene.background=C('#b9d7e7');scene.fog=new T.Fog('#b9d7e7',320,2150);camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.12,6500);
 try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch(e){software=true;renderer=makeSoftwareRenderer();console.info('Canvas 3D compatibility mode enabled')};renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;$('viewport').append(renderer.domElement);hemi=new T.HemisphereLight('#d9ebff','#9c9d78',1.9);scene.add(hemi);sun=new T.DirectionalLight('#fff1d7',2.15);sun.position.set(-100,135,70);scene.add(sun);scene.add(sun.target);
 $('loadStatus').querySelector('span').textContent='Haqiqiy yo‘llar va binolar tayyorlanmoqda…';
 cockpit=new Cockpit($('cockpitView'));rainField=new RainField($('weatherCanvas'));$('loadStatus').querySelector('span').textContent='Realistik salon va materiallar yuklanmoqda…';
 [photoAtlas,photoTree,roadAtlas]=await Promise.all([loadImage('./assets/surfaces.webp'),loadImage('./assets/tree.webp'),loadImage('./assets/road-v08.webp'),cockpit.load(),visuals.load()]);
 cockpit.select(selectedVehicle);
 makeGround();makeRoads();improveLandmarks();makeBuildings();makeStreetFurniture();for(let b of mappedBuildings)buildFacade(b);addMarket();flushPhotoPanels();makeScenery();addRoundabout();flushStaticBoxes();makeCar();initSpawn();initTraffic();daySky();setupEvents();vehiclePreview();setQuality();$('introGarage').hidden=false;
 $('introMeta').textContent=data.roads.length+' yo‘l uchastkasi · '+data.buildings.filter(b=>!b.estimated).length.toLocaleString('en-US').replace(',',' ')+' xaritadagi bino · '+data.places.length+' joy nomi';if(software)$('introMeta').textContent+=' · Yengil 3D rejimi';$('loadStatus').hidden=true;$('start').hidden=false;$('startExterior').hidden=false;$('introDetails').hidden=false;
 requestAnimationFrame(frame);
 }catch(e){console.error(e);$('loadStatus').innerHTML='<span>3D o‘yin yuklanmadi. WebGL qo‘llaydigan brauzerda qayta urinib ko‘ring.</span>';let b=$('start');b.hidden=false;b.textContent='Qayta yuklash';b.onclick=()=>location.reload()}
}
init();
