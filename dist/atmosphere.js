// Economical screen-space falling rain, independent of expensive 3D draw calls.
export class RainField{
 constructor(canvas){this.cv=canvas;this.ctx=canvas.getContext('2d');this.active=false;this.w=1;this.h=1;this.elapsed=0;this.seed=7079;this.drops=[]}
 random(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296}
 resize(w,h){this.w=w;this.h=h;this.cv.width=w;this.cv.height=h;this.drops=[];for(let i=0;i<Math.min(170,Math.round(w*h/8500));i++)this.drops.push(this.drop(true))}
 drop(initial=false){return {x:this.random()*this.w,y:initial?this.random()*this.h:-this.random()*80,len:14+this.random()*24,speed:440+this.random()*550,alpha:.12+this.random()*.23}}
 set(active){this.active=active;this.cv.hidden=!active;this.ctx.clearRect(0,0,this.w,this.h)}
 draw(dt,speed,night,cabin){
  if(!this.active)return;dt=Math.min(dt,.05);const c=this.ctx,W=this.w,H=this.h;
  c.clearRect(0,0,W,H);
  // Soft overcast color treatment applied only to the outside world.
  c.fillStyle=night?'rgba(23,41,57,.15)':'rgba(51,69,84,.18)';c.fillRect(0,0,W,H);
  let wind=95+Math.min(100,Math.abs(speed)*3);
  for(let i=0;i<this.drops.length;i++){let d=this.drops[i];d.x-=wind*dt;d.y+=d.speed*dt;
   if(d.y>H+50||d.x< -50){this.drops[i]=this.drop();continue}
   const a=d.alpha*(cabin?.62:1);c.strokeStyle='rgba(225,239,246,'+a+')';c.lineWidth=d.alpha>.30?1.2:.65;
   c.beginPath();c.moveTo(d.x,d.y);c.lineTo(d.x+wind*d.len/d.speed,d.y-d.len);c.stroke();
  }
 }
}
