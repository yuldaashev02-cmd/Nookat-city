// Original photographic-style atlas renderer. Geographic coordinates remain in nookat-map.json.
import {loadImage} from './cockpit.js';
import {gaitPose} from './motion.js';
import {VEHICLE_IDS,getVehicle} from './vehicles.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function tiles(source,cols,rows,actor=false,person=false,cuts=null){
 if(!source)return [];
 const cell=Math.floor(source.width/cols),h=Math.floor(source.height/rows),out=[];
 for(let i=0;i<cols*rows;i++){
  const col=i%cols,row=Math.floor(i/cols),left=cuts?Math.round(cuts[row][col]*source.width/1536):col*cell,right=cuts?Math.round(cuts[row][col+1]*source.width/1536):(col+1)*cell,w=right-left;
  const cv=canvas(w,h),ctx=cv.getContext('2d',{willReadFrequently:actor});
  ctx.drawImage(source,left,row*h,w,h,0,0,w,h);
  if(!actor){out.push(cv);continue}
  const pixels=ctx.getImageData(0,0,w,h),a=pixels.data;
  // Generated portraits include a slightly translucent studio matte. Remove it at draw time.
  let x0=w,y0=h,x1=0,y1=0,visible=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=(y*w+x)*4,alpha=a[k+3];
   const value=person?clamp((alpha-216)/27,0,1)*255:alpha<32?0:alpha;
   a[k+3]=value;if(value>110){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);visible++}
  }
  if(!visible||visible>w*h*.93||x1-x0<10||y1-y0<10){out.push(null);continue}
  ctx.putImageData(pixels,0,0);x0=Math.max(0,x0-2);y0=Math.max(0,y0-2);x1=Math.min(w-1,x1+2);y1=Math.min(h-1,y1+2);
  const cut=canvas(x1-x0+1,y1-y0+1);cut.getContext('2d').drawImage(cv,x0,y0,cut.width,cut.height,0,0,cut.width,cut.height);out.push(cut)
 }
 return out
}
// Hand-aligned crop boundaries keep all six generated car angles intact.
const CAR_CUTS={matiz:[[0,446,982,1536],[0,547,1048,1536]],nexia:[[0,495,1015,1536],[0,524,1050,1536]],lexus:[[0,486,1015,1536],[0,517,1041,1536]],palisade:[[0,490,1008,1536],[0,524,1045,1536]]};
export function wallTiles(a,b,height,style){
 const len=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.max(1,Math.min(24,Math.round(len/([2,8].includes(style)?8:6.5))));
 const at=(t,y)=>[a[0]+(b[0]-a[0])*t,y,a[1]+(b[1]-a[1])*t];
 return Array.from({length:n},(_,i)=>[at(i/n,.015),at((i+1)/n,.015),at((i+1)/n,height),at(i/n,height)])
}
function triangle(ctx,im,s,p,seam=0){
 const [a,b,c]=s,[A,B,C]=p;
 const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],z=c[1]-a[1],det=u*z-w*v;
 if(Math.abs(det)<1e-8)return;
 const U=B[0]-A[0],V=B[1]-A[1],W=C[0]-A[0],Z=C[1]-A[1];
 const xx=(U*z-W*v)/det,xy=(V*z-Z*v)/det,yx=(W*u-U*w)/det,yy=(Z*u-V*w)/det;
 ctx.save();ctx.beginPath();
 const center=[(A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3],extend=q=>{const dx=q[0]-center[0],dy=q[1]-center[1],l=Math.hypot(dx,dy)||1;return [q[0]+dx/l*seam,q[1]+dy/l*seam]};
 ctx.moveTo(...extend(A));ctx.lineTo(...extend(B));ctx.lineTo(...extend(C));ctx.closePath();ctx.clip();
 ctx.transform(xx,xy,yx,yy,A[0]-xx*a[0]-yx*a[1],A[1]-xy*a[0]-yy*a[1]);ctx.drawImage(im,0,0);ctx.restore()
}
export function paintFacade(ctx,im,p,night,depths=null){
 if(!im||p.length!==4)return false;
 const w=im.width,h=im.height;
 ctx.save();if(night)ctx.filter='brightness(.32) saturate(.7)';
 // Adaptive subdivision corrects the obvious diagonal stretch of a single affine quad.
 const span=Math.max(Math.abs(p[1][0]-p[0][0]),Math.abs(p[3][1]-p[0][1]));
 const subdiv=depths&&span>70&&Math.max(...depths)/Math.max(.01,Math.min(...depths))>1.24?2:1;
 function point(u,v){const k=[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v];let den=0,x=0,y=0;for(let i=0;i<4;i++){let t=k[i]*(depths?.[i]||1);den+=t;x+=p[i][0]*t;y+=p[i][1]*t}return [x/den,y/den]}
 for(let i=0;i<subdiv;i++)for(let j=0;j<subdiv;j++){let u=i/subdiv,v=j/subdiv,U=(i+1)/subdiv,V=(j+1)/subdiv;let a=[u*w,(1-v)*h],b=[U*w,(1-v)*h],c=[U*w,(1-V)*h],d=[u*w,(1-V)*h];let A=point(u,v),B=point(U,v),C=point(U,V),D=point(u,V);triangle(ctx,im,[a,b,c],[A,B,C]);triangle(ctx,im,[a,c,d],[A,C,D])}
 ctx.restore();return true
}
// Maps a small polygon to its fixed vehicle-local UVs, not to a billboard.
const panelPixels=new WeakMap();
export function carPanelColor(im,uv,night=false){
 if(!im||!uv?.length)return null;
 let cached=panelPixels.get(im);if(!cached){const pixels=im.getContext('2d',{willReadFrequently:true}).getImageData(0,0,im.width,im.height).data;cached={pixels,w:im.width,h:im.height};panelPixels.set(im,cached)}
 const {pixels,w,h}=cached;
 const u=uv.reduce((sum,p)=>sum+p[0],0)/uv.length,v=uv.reduce((sum,p)=>sum+p[1],0)/uv.length;
 let x=clamp(Math.round(u*(w-1)),0,w-1),y=clamp(Math.round((1-v)*(h-1)),0,h-1),r=0,g=0,b=0,n=0;
 for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){const k=(clamp(y+a,0,h-1)*w+clamp(x+c,0,w-1))*4;r+=pixels[k];g+=pixels[k+1];b+=pixels[k+2];n++}
 const mul=(night?.38:1)/n;return 'rgb('+[r,g,b].map(k=>Math.round(k*mul)).join(',')+')';
}
export function paintCarFace(ctx,im,p,uv,night){
 if(!im||p.length!==uv.length||p.length<3)return false;
 const coords=uv.map(([u,v])=>[u*im.width,(1-v)*im.height]);
 const span=Math.max(...p.map(q=>q[0]))-Math.min(...p.map(q=>q[0]))+Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1]));
 const seam=clamp(span*.055,.36,.81);
 ctx.save();if(night)ctx.filter='brightness(.38) saturate(.75)';
 for(let i=1;i<p.length-1;i++)triangle(ctx,im,[coords[0],coords[i],coords[i+1]],[p[0],p[i],p[i+1]],seam);
 ctx.restore();return true;
}
// Calibrated crops of the original six-view reference atlases. Each panel
// uses its own UVs; the glass is not a distorted continuation of the grille.
const PANEL_CROPS={
 matiz:{windshield:[.040,.285,.26,.74,.145,.855],rearGlass:[.063,.332,.25,.75,.18,.82],roof:[.23,.05,.77,.32]},
 nexia:{windshield:[.045,.285,.26,.74,.15,.85],rearGlass:[.078,.29,.25,.75,.17,.83],roof:[.23,.05,.77,.30]},
 lexus:{windshield:[.052,.280,.29,.71,.17,.83],rearGlass:[.10,.29,.28,.72,.15,.85],roof:[.23,.032,.77,.32]},
 palisade:{windshield:[.055,.290,.26,.74,.16,.84],rearGlass:[.090,.285,.24,.76,.19,.81],roof:[.24,.04,.76,.37]}
};
function paintedPanel(id,color,kind){
 const c=canvas(256,256),ctx=c.getContext('2d'),w=c.width,h=c.height;
 const rgb=/^#[0-9a-f]{6}$/i.test(color)?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)):[160,169,176];
 const tone=(f,b=0)=>'rgb('+rgb.map(n=>Math.round(clamp(n*f+b,0,255))).join(',')+')';
 const g=ctx.createLinearGradient(0,0,w,0);
 g.addColorStop(0,tone(.63,12));g.addColorStop(.16,tone(.89,10));g.addColorStop(.37,tone(.97,17));g.addColorStop(.58,tone(.91,22));g.addColorStop(.83,tone(.91,9));g.addColorStop(1,tone(.69,11));
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'rgba(180,214,240,.15)');sky.addColorStop(.4,'rgba(230,238,246,.055)');sky.addColorStop(1,'rgba(26,45,59,.12)');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 // Very fine metal-panel breaks follow the actual hood/trunk contours.
 ctx.strokeStyle='rgba(26,36,44,.19)';ctx.lineWidth=1.4;
 for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(w*(.5+side*.39),4);ctx.bezierCurveTo(w*(.5+side*.37),h*.24,w*(.5+side*.30),h*.72,w*(.5+side*.35),h-4);ctx.stroke()}
 return c;
}
function glassPanel(source,id,kind,color){
 const c=canvas(240,144),ctx=c.getContext('2d');
 ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);
 const [top,bottom,tl,tr,bl,br]=PANEL_CROPS[id][kind];
 // Rectify the trapezoid of the photograph into a proper windscreen texture.
 // Original clouds, interior shadow and reflections are kept, not baked as
 // white highlights across the whole bonnet.
 for(let y=0;y<c.height;y++){
  const t=y/(c.height-1),l=tl+(bl-tl)*t,r=tr+(br-tr)*t;
  ctx.drawImage(source,l*source.width,(top+(bottom-top)*t)*source.height,(r-l)*source.width,Math.max(1,source.height*(bottom-top)/c.height),0,y,c.width,1.04);
 }
 const frame=ctx.createLinearGradient(0,0,c.width,0);
 frame.addColorStop(0,'rgba(11,19,24,.65)');frame.addColorStop(.055,'rgba(11,19,24,.12)');frame.addColorStop(.12,'rgba(11,19,24,0)');frame.addColorStop(.88,'rgba(11,19,24,0)');frame.addColorStop(.945,'rgba(11,19,24,.12)');frame.addColorStop(1,'rgba(11,19,24,.65)');
 ctx.fillStyle=frame;ctx.fillRect(0,0,c.width,c.height);
 ctx.strokeStyle='rgba(17,23,29,.88)';ctx.lineWidth=2;ctx.strokeRect(1,1,c.width-2,c.height-2);return c;
}
export class PhotoVisuals{
 constructor(){this.cars=[];this.modelCars={};this.people=[];this.walkers=[];this.flora=[];this.market=[];this.facades=[];this.sky=null;this.cache=new Map();this.maps=new Map();this.carSurfaces=new Map()}
 async load(){
  const [cars,oldFacades,people,sky,newFacades,chase,walkA,walkB,flora,market]=await Promise.all(['cars-photo','facades-photo','people-photo','sky-photo','facades-v08','chase-v08','walk-man-v09','walk-woman-v09','flora-v09','market-v09'].map(n=>loadImage('./assets/'+n+'.webp')));
  this.walkers=[walkA,walkB].map(source=>{const a=tiles(source,4,3,true,true);if(a.length!==12)return [];for(let row=0;row<3;row++){let frames=a.slice(row*4,row*4+4);if(frames.some(x=>!x))continue;let aspect=Math.max(...frames.map(x=>x.width/x.height)),h=260,w=Math.ceil(aspect*h);for(let k=0;k<4;k++){let im=frames[k],cv=canvas(w,h),ww=im.width*h/im.height;cv.getContext('2d').drawImage(im,(w-ww)/2,0,ww,h);a[row*4+k]=cv}}return a});
  const models=await Promise.all(VEHICLE_IDS.map(id=>loadImage('./assets/car-'+id+'-v10.webp')));for(let i=0;i<VEHICLE_IDS.length;i++){const id=VEHICLE_IDS[i];this.modelCars[id]=tiles(models[i],3,2,true,false,CAR_CUTS[id])}const m=this.modelCars.matiz?.[1];if(m){const cv=canvas(m.width,m.height),ctx=cv.getContext("2d");ctx.translate(m.width,0);ctx.scale(-1,1);ctx.drawImage(m,0,0);this.modelCars.matiz[1]=cv}
  this.flora=tiles(flora,3,2,true,false);this.market=tiles(market,3,2);
  const facades=newFacades||oldFacades;this.chase=tiles(chase,1,1,true)[0];
  this.cars=tiles(cars,3,2,true);this.people=tiles(people,3,2,true,true);this.facades=tiles(facades,newFacades?3:2,newFacades?3:2);this.sky=sky;this.facadeAtlas=facades
 }
 car(v,camera,chase=false){
  const dx=camera.x-v.x,dz=camera.z-v.z,len=Math.hypot(dx,dz)||1;
  const dot=clamp((dx*Math.sin(v.angle)+dz*Math.cos(v.angle))/len,-1,1),ang=Math.acos(dot)*180/Math.PI;
  const index=chase?5:ang<22?0:ang<67?1:ang<113?2:ang<158?3:4;
  const model=v.model&&this.modelCars[v.model]?.[index]?v.model:null,useChase=chase&&!!(model||this.chase),src=model?this.modelCars[model][index]:useChase?this.chase:this.cars[index];if(!src)return null;
  const color=v.color||'#eeeeee',key=(model||'legacy')+'|'+(useChase?'chase':index)+'|'+color;
  let im=this.cache.get(key);
  if(!im){
   im=canvas(src.width,src.height);let ctx=im.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0);
   if(/^#[\da-f]{6}$/i.test(color)){
    const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),pixels=ctx.getImageData(0,0,im.width,im.height),p=pixels.data;
    for(let i=0;i<p.length;i+=4){let hi=Math.max(p[i],p[i+1],p[i+2]),lo=Math.min(p[i],p[i+1],p[i+2]),lum=(p[i]+p[i+1]+p[i+2])/3;
     let weight=clamp((lum-93)/115,0,1)*clamp((62-hi+lo)/62,0,1)*.86;
     for(let k=0;k<3;k++)p[i+k]=p[i+k]*(1-weight)+clamp(lum*(rgb[k]/230*.88+.12),0,255)*weight
    }ctx.putImageData(pixels,0,0)
   }
   if(this.cache.size>120)this.cache.clear();this.cache.set(key,im)
  }
  return {im,key,index,model,chase:useChase,flip:(index===1||index===2||index===3)&&(model?dx*Math.cos(v.angle)-dz*Math.sin(v.angle)<0:dx*Math.cos(v.angle)-dz*Math.sin(v.angle)>0)}
 }
 surface(model,color,kind){
  const id=model||'palisade',key='surface|'+id+'|'+color+'|'+kind;
  if(this.carSurfaces.has(key))return this.carSurfaces.get(key);
  if(['hood','deck','roof','windshield','rearGlass'].includes(kind)){
   let im;
   if(kind==='windshield'||kind==='rearGlass'){
    const src=this.surface(id,color,kind==='windshield'?'front':'rear')?.im;
    im=src?glassPanel(src,id,kind,color):paintedPanel(id,'#304958',kind);
   }else if(kind==='roof'){
    const src=this.car({model:id,x:0,z:0,angle:0,color},{x:0,z:-100},true)?.im;
    im=paintedPanel(id,color,kind);
    if(src){const [x0,y0,x1,y1]=PANEL_CROPS[id].roof,ctx=im.getContext('2d');
     ctx.drawImage(src,src.width*x0,src.height*y0,src.width*(x1-x0),src.height*(y1-y0),0,0,im.width,im.height);
     // Roof-edge falloff gives the crown a smooth, metallic appearance.
     const g=ctx.createLinearGradient(0,0,im.width,0);g.addColorStop(0,'rgba(25,44,57,.19)');g.addColorStop(.24,'rgba(25,44,57,0)');g.addColorStop(.76,'rgba(25,44,57,0)');g.addColorStop(1,'rgba(25,44,57,.19)');ctx.fillStyle=g;ctx.fillRect(0,0,im.width,im.height);
    }
   }else im=paintedPanel(id,color,kind);
   const surface={im,key,flip:false};this.carSurfaces.set(key,surface);return surface;
  }
  const pos=kind==='front'?{x:0,z:100}:kind==='rear'?{x:0,z:-100}:{x:100,z:0};
  const named=this.car({model:id,x:0,z:0,angle:0,color},pos);
  if(!named)return null;
  const im=named.im,ctx=im.getContext('2d'),pixels=ctx.getImageData(0,0,im.width,im.height).data;
  // Exclude antennae, studio-fringe pixels and detached shadows from the fit.
  let x0=im.width,x1=0,y0=im.height,y1=0;
  const cols=new Uint16Array(im.width);
  for(let y=0;y<im.height;y++){let row=0;for(let x=0;x<im.width;x++)if(pixels[(y*im.width+x)*4+3]>175){row++;cols[x]++}
   if(row>im.width*.15){y0=Math.min(y0,y);y1=y}}
  for(let x=0;x<im.width;x++)if(cols[x]>im.height*(kind==='side'?.07:.15)){x0=Math.min(x0,x);x1=x}
  if(x1-x0<15||y1-y0<15){x0=0;x1=im.width-1;y0=0;y1=im.height-1}
  const cv=canvas(Math.min(480,x1-x0+1),Math.min(480,y1-y0+1)),ct=cv.getContext('2d');
  ct.fillStyle=color;ct.fillRect(0,0,cv.width,cv.height);
  ct.drawImage(im,x0,y0,x1-x0+1,y1-y0+1,0,0,cv.width,cv.height);
  const surface={im:cv,key,flip:false};this.carSurfaces.set(key,surface);return surface;
 }
 preview(id){return this.modelCars[id]?.[1]||this.cars[1]}
 ped(p,camera){
  const dx=camera.x-p.x,dz=camera.z-p.z,len=Math.hypot(dx,dz)||1,dot=(dx*Math.sin(p.angle)+dz*Math.cos(p.angle))/len;
  const gait=gaitPose(p.walk,p.walking,p.angle,dx,dz),kind=p.id%2,im2=this.walkers[kind]?.[gait.index];
  if(im2)return {im:im2,key:'walk'+kind+'-'+gait.index,index:gait.row,flip:gait.flip,animated:true};
  const index=(p.id%2?3:0)+(dot>.62?0:dot<-.62?1:2),im=this.people[index];
  return im?{im,key:'p'+index,index,flip:index%3===2&&dx*Math.cos(p.angle)-dz*Math.sin(p.angle)<0}:null
 }
 skyDraw(ctx,W,H,horizon,angle,night){
  const im=this.sky;if(!im||horizon<1)return false;
  const ww=im.width,hh=im.height,span=ww*.52,scale=W/span;
  const sy=Math.min(scale,H/hh*.82),y=horizon-hh*.54*sy;
  const start=((angle/(Math.PI*2)*ww+ww*.6-span/2)%ww+ww)%ww,first=Math.min(span,ww-start);
  ctx.save();if(night)ctx.filter='brightness(.32) saturate(.65)';
  ctx.drawImage(im,start,0,first,hh,0,y,first*scale,hh*sy);
  if(first<span)ctx.drawImage(im,0,0,span-first,hh,first*scale,y,(span-first)*scale,hh*sy);
  ctx.restore();return true
 }
 texture(T,photo){
  const key=photo.key+'|'+photo.flip;
  if(!this.maps.has(key)){let im=photo.im;if(photo.flip){const c=canvas(im.width,im.height),ctx=c.getContext('2d');ctx.translate(c.width,0);ctx.scale(-1,1);ctx.drawImage(im,0,0);im=c}const t=new T.CanvasTexture(im);t.colorSpace=T.SRGBColorSpace;this.maps.set(key,t)}
  return this.maps.get(key)
 }
}
