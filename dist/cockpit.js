// Original photograph-style layered cockpit; all instrumentation is linked to the game.
import {wiperSweep} from './motion.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function loadImage(src){return new Promise(resolve=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=async()=>{if(!/-v0[89]\.webp$/.test(src)){resolve(null);return}try{const r=await fetch(src+'.b64');if(!r.ok)throw Error('missing texture');const b64=(await r.text()).trim();im.onerror=()=>resolve(null);im.src='data:image/webp;base64,'+b64}catch{resolve(null)}};im.src=src})}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
export class Cockpit {
 constructor(canvas){this.cv=canvas;this.ctx=canvas.getContext('2d');this.w=0;this.h=0;this.ratio=1;this.last=0;this.rpm=850;this.steer=0;this.style="premium";this.mirror=document.createElement('canvas');this.mirror.width=360;this.mirror.height=100;}
 async load(){[this.dashboard,this.wheel,this.premium]=await Promise.all([loadImage('./assets/cockpit-dashboard.webp'),loadImage('./assets/steering-wheel.webp'),loadImage('./assets/cockpit-v08.webp')]);}
 resize(w,h){this.w=w;this.h=h;this.ratio=Math.min(1.7,devicePixelRatio||1);this.cv.width=Math.round(w*this.ratio);this.cv.height=Math.round(h*this.ratio)}
 rear(state){const {px,pz,heading,roads,traffic,buildings,night,visuals}=state,c=this.mirror.getContext('2d'),W=360,H=100,hor=30,f=155,si=Math.sin(heading),co=Math.cos(heading);
 const trans=(x,z,y=0)=>{let dx=x-px,dz=z-pz;return [dx*co-dz*si, -dx*si-dz*co-1.9,y]};
 const proj=p=>[W/2+p[0]*f/p[1],hor+(1.45-p[2])*f/p[1]];
 const cut=(a,b)=>{if(a[1]<1&&b[1]<1)return null;if(a[1]<1){let t=(1-a[1])/(b[1]-a[1]);a=a.map((v,i)=>v+(b[i]-v)*t)}else if(b[1]<1){let t=(1-b[1])/(a[1]-b[1]);b=b.map((v,i)=>v+(a[i]-v)*t)}return [a,b]};
 const poly=(p,col)=>{c.fillStyle=col;c.beginPath();p.forEach((u,i)=>i?c.lineTo(...u):c.moveTo(...u));c.closePath();c.fill()};
 let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,night?'#23354c':'#97bad0');g.addColorStop(.29,night?'#3b4e58':'#d2d8c5');g.addColorStop(.30,night?'#394139':'#8d9877');g.addColorStop(1,night?'#1b2525':'#81926b');c.fillStyle=g;c.fillRect(0,0,W,H);visuals?.skyDraw(c,W,H,hor,heading+Math.PI,night);c.fillStyle=night?'#394139':'#8d9877';c.fillRect(0,hor,W,H-hor);
 for(let r of [...roads].sort((a,b)=>Math.hypot(b.a[0]-px,b.a[1]-pz)-Math.hypot(a.a[0]-px,a.a[1]-pz))){let pts=cut(trans(...r.a),trans(...r.b));if(!pts||Math.min(pts[0][1],pts[1][1])>145)continue;let [a,b]=pts;let pa=proj(a),pb=proj(b),wa=f*r.w*.50/a[1],wb=f*r.w*.50/b[1];poly([[pa[0]-wa,pa[1]],[pa[0]+wa,pa[1]],[pb[0]+wb,pb[1]],[pb[0]-wb,pb[1]]],night?'#34383d':'#606565');if(r.w>7){let mid=proj(a.map((x,i)=>(x+b[i])/2));c.strokeStyle=night?'#a5a591':'#d9dacb';c.lineWidth=Math.max(.5,Math.min(2,24/a[1]));c.setLineDash([5,6]);c.beginPath();c.moveTo(...pa);c.lineTo(...mid);c.lineTo(...pb);c.stroke();c.setLineDash([])}}
 let actors=[];for(let b of buildings||[]){let x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2,p=trans(x,z);if(p[1]>3&&p[1]<120){const pt=proj(p);actors.push({d:p[1],pt,w:clamp(f*Math.min(14,Math.max(b.maxX-b.minX,b.maxZ-b.minZ))/p[1],2,200),h:f*b.h/p[1],type:'building',photo:visuals?.facades[b.photoStyle],color:night?'#4e5049':b.wall||'#b6b4a2'})}}
 for(let v of traffic||[]){if(!v.active||!v.enabled)continue;let p=trans(v.x,v.z);if(p[1]>3&&p[1]<100){actors.push({d:p[1],pt:proj(p),w:290/p[1],h:230/p[1],type:'car',photo:visuals?.car(v,{x:px,z:pz}),color:typeof v.color==='string'?v.color:'#c7cacc'})}}
 for(let a of actors.sort((a,b)=>b.d-a.d)){let [x,y]=a.pt,w=a.w,h=a.h;if(x+w<0||x-w>W||y-h>H)continue;c.fillStyle='#17212460';c.fillRect(x-w*.57,y-1,w*1.14,2);if(a.photo){let im=a.photo.im||a.photo;c.save();if(night)c.filter='brightness(.46) saturate(.7)';if(a.photo.flip){c.translate(x+w/2,y-h);c.scale(-1,1);c.drawImage(im,0,0,w,h)}else c.drawImage(im,x-w/2,y-h,w,h);c.restore();continue}if(a.type==='car'){rounded(c,x-w/2,y-h*.65,w,h*.63,Math.min(4,w*.1));c.fillStyle=a.color;c.fill();poly([[x-w*.36,y-h*.65],[x-w*.24,y-h],[x+w*.24,y-h],[x+w*.36,y-h*.65]],a.color);c.fillStyle='#344654';c.fillRect(x-w*.25,y-h*.9,w*.5,h*.2);c.fillStyle=night?'#fff2c1':'#faf6e3';c.fillRect(x-w*.41,y-h*.29,w*.2,Math.max(1,h*.08));c.fillRect(x+w*.21,y-h*.29,w*.2,Math.max(1,h*.08));}else{c.fillStyle=a.color;c.fillRect(x-w/2,y-h,w,h);c.fillStyle=night?'#272e30':'#516066';for(let i=1;i<4;i++)c.fillRect(x-w/2+w*i/5,y-h*.7,w*.12,Math.max(1,h*.20));}}
 let shade=c.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#b6d4e025');shade.addColorStop(.53,'#a8c1cd08');shade.addColorStop(1,'#12171d24');c.fillStyle=shade;c.fillRect(0,0,W,H)
 }
 dial(c,x,y,r,max,val,major,unit,night){ // Clean replacement for the static photographic dial face.
 let g=c.createRadialGradient(x-12,y-12,10,x,y,r);g.addColorStop(0,'#27292a');g.addColorStop(1,'#121314');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
 let from=Math.PI*.83,range=Math.PI*1.34,steps=max/major*5;c.lineCap='round';
 for(let i=0;i<=steps;i++){let t=i/steps,a=from+t*range,big=i%5===0,rr=r-(big?5:7),lr=rr-(big?9:4);c.strokeStyle=t>.81&&max===8?'#eb4546':night?'#d5e7ec':'#e3e6e5';c.lineWidth=big?1.8:.9;c.beginPath();c.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);c.lineTo(x+Math.cos(a)*lr,y+Math.sin(a)*lr);c.stroke();if(big){let tt=Math.round(t*max);c.fillStyle='#e7e8e5';c.font='600 11px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(tt,x+Math.cos(a)*(r-25),y+Math.sin(a)*(r-25))}}
 c.font='10px Arial';c.textAlign='center';c.fillStyle='#b6c2c3';c.fillText(unit,x,y+24);
 let a=from+clamp(val/max,0,1)*range;c.save();c.shadowColor=night?'#ff5555':'#000';c.shadowBlur=night?7:2;c.strokeStyle='#ff5855';c.lineWidth=2.8;c.beginPath();c.moveTo(x-Math.cos(a)*13,y-Math.sin(a)*13);c.lineTo(x+Math.cos(a)*(r-13),y+Math.sin(a)*(r-13));c.stroke();c.restore();c.fillStyle='#b7b7b6';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();c.fillStyle='#343536';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill()
 }
 draw(state){if(!this.dashboard||!this.w||this.cv.hidden)return;
 const ctx=this.ctx,w=this.w,h=this.h,r=this.ratio,now=performance.now(),delta=clamp((now-this.last)/1000,.001,.10);this.last=now;this.steer+=(state.steer-this.steer)*(1-Math.exp(-delta*10));
 const km=Math.abs(state.speed)*3.6,gear=state.speed<-.6?'R':km<1?'P':Math.min(6,Math.floor(km/24)+1),rpm=state.speed<-.6?850+km*95:km<1?(state.gas?2400:850):900+((km%24)/24)*2450+(state.gas?650:0);this.rpm+=(rpm-this.rpm)*(1-Math.exp(-delta*5));
 // Fit a wide windshield in landscape; focus on the driver cluster in portrait.
 const portrait=w/h<1.05,s=portrait?Math.max(w/1020,h/941*.67):Math.max(w/1672,h/941),ox=portrait?w/2-718*s:(w-1672*s)/2,oy=h-941*s;
 ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(s,s);
 // Darkened laminated windshield edges and a faint daylight reflection; the interior image masks the effect.
 ctx.save();ctx.beginPath();ctx.moveTo(155,0);ctx.lineTo(1672,0);ctx.lineTo(1672,353);ctx.quadraticCurveTo(1570,529,1514,516);ctx.quadraticCurveTo(820,474,267,515);ctx.quadraticCurveTo(214,504,195,370);ctx.closePath();ctx.clip();
 const glass=ctx.createLinearGradient(0,0,0,515);glass.addColorStop(0,state.night?'rgba(13,27,41,.20)':'rgba(24,67,90,.17)');glass.addColorStop(.27,state.night?'rgba(13,27,41,.025)':'rgba(83,143,172,.02)');glass.addColorStop(.78,'rgba(255,255,255,0)');glass.addColorStop(1,state.night?'rgba(16,28,37,.14)':'rgba(128,164,169,.07)');ctx.fillStyle=glass;ctx.fillRect(0,0,1672,535);
 if(state.rain){
  const t=state.time||0,sweep=wiperSweep(t);
  // Small beads slide across the glass; the clear sweep follows the two blades.
  ctx.save();ctx.lineCap='round';
  for(let i=0;i<64;i++){
   const x=220+(i*137.31)%1430,y=8+(i*67.17+t*(5+(i%4)*3))%494;
   const rr=1.1+(i%5)*.48,angle=Math.atan2(y-508,x-(x<1040?705:1310)),blade=-3.03+sweep*1.89;
   if(Math.abs(angle-blade)<.15)continue;
   ctx.strokeStyle='rgba(204,228,240,.43)';ctx.lineWidth=rr*.65;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-rr*.6,y+rr*2.2);ctx.stroke();
   ctx.fillStyle='rgba(216,237,247,.3)';ctx.beginPath();ctx.ellipse(x,y,rr,rr*1.4,0,0,Math.PI*2);ctx.fill();
  }
  for(const [x,L] of [[705,495],[1310,460]]){
   const a=-3.03+sweep*1.89,tip=[x+Math.cos(a)*L,508+Math.sin(a)*L],elbow=[x+Math.cos(a)*L*.55,508+Math.sin(a)*L*.55];
   ctx.strokeStyle='#202529';ctx.lineWidth=5.5;ctx.beginPath();ctx.moveTo(x,514);ctx.lineTo(...elbow);ctx.lineTo(...tip);ctx.stroke();
   ctx.strokeStyle='#121719';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*L*.45,508+Math.sin(a)*L*.45);ctx.lineTo(...tip);ctx.stroke();
   ctx.strokeStyle='#58676e';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(...elbow);ctx.lineTo(...tip);ctx.stroke();
  }ctx.restore();
 }ctx.restore();
 ctx.save();ctx.filter=state.night?'brightness(.49) saturate(.82)':'none';ctx.drawImage(this.style==="premium"&&this.premium?this.premium:this.dashboard,0,0,1672,941);ctx.restore();
 if(!this.lastRear||now-this.lastRear>95){this.rear(state);this.lastRear=now}ctx.save();rounded(ctx,1150,74,355,91,24);ctx.clip();ctx.drawImage(this.mirror,1150,74,355,91);ctx.restore();
 this.dial(ctx,592,705,80,8,this.rpm/1000,1,'x1000 RPM',state.night);this.dial(ctx,849,705,80,220,km,20,'km/h',state.night);
 rounded(ctx,688,641,63,103,6);ctx.fillStyle='#11191c';ctx.fill();ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#c6eff1';ctx.font='bold 26px Arial';ctx.fillText(String(Math.round(km)),719,674);ctx.font='10px Arial';ctx.fillStyle='#809c9c';ctx.fillText('km/h',719,695);ctx.font='bold 20px Arial';ctx.fillStyle='#f3efe0';ctx.fillText(gear==='P'||gear==='R'?gear:'D'+gear,719,720);
 ctx.font='bold 10px Arial';ctx.fillStyle=state.night?'#73c9e9':'#6c9398';ctx.fillText(state.night?'●  FARALAR':'●  TAYYOR',719,739);
 if(state.flash&&state.signal){ctx.save();ctx.font='bold 18px Arial';ctx.fillStyle='#74ed8a';ctx.shadowColor='#63e27b';ctx.shadowBlur=8;if(state.signal===-1||state.signal===2)ctx.fillText('◀',700,651);if(state.signal===1||state.signal===2)ctx.fillText('▶',738,651);ctx.restore()}
 ctx.save();rounded(ctx,1200,719,215,86,6);ctx.clip();ctx.fillStyle='#101d20';ctx.fillRect(1200,719,215,86);if(state.mini){ctx.drawImage(state.mini,1202,721,112,82)}ctx.fillStyle='#102329';ctx.fillRect(1311,719,104,86);ctx.textAlign='left';ctx.fillStyle='#ceeedb';ctx.font='bold 11px Arial';ctx.fillText('NO‘O‘QAT',1320,737);ctx.fillStyle='#b5c9c6';ctx.font='10px Arial';ctx.fillText(state.taxi?'TAKSI REJIMI':'NAVIGATSIYA',1320,753);ctx.font='bold 23px Arial';ctx.fillStyle='#f3f4eb';ctx.fillText(Math.round(km)+' km/h',1320,782,90);ctx.restore();
 if(this.wheel){ctx.save();ctx.translate(718,926);ctx.rotate(this.steer*.80);ctx.filter=state.night?'brightness(.52)':'none';ctx.drawImage(this.wheel,-377,-377,754,754);ctx.restore()}
 ctx.restore();
 if(portrait){ctx.save();let mw=Math.min(w*.49,190),mh=mw*.25,xx=(w-mw)*.50,yy=Math.max(92,h*.17);rounded(ctx,xx-3,yy-3,mw+6,mh+6,9);ctx.fillStyle='#151b1e';ctx.fill();rounded(ctx,xx,yy,mw,mh,5);ctx.clip();ctx.drawImage(this.mirror,xx,yy,mw,mh);ctx.restore();}
 }
}
