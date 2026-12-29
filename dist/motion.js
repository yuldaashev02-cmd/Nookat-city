// Presentation helpers. All animation is derived from simulation state.
export const TAU=Math.PI*2;
export const wrapAngle=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
export function gaitPose(walk,walking,angle,dx,dz){
 const len=Math.hypot(dx,dz)||1,dot=(dx*Math.sin(angle)+dz*Math.cos(angle))/len;
 const row=dot>.64?0:dot<-.64?1:2;
 const phase=((walk||0)%TAU+TAU)%TAU;
 // A passing pose is a centered stance for waiting pedestrians.
 const frame=walking?Math.floor(phase/TAU*4)%4:1;
 return {row,frame,index:row*4+frame,flip:row===2&&(dx*Math.cos(angle)-dz*Math.sin(angle)>0)};
}
export function turnIntent(edge,next,remaining){
 if(!edge||!next||remaining>18||remaining<0)return 0;
 const a=wrapAngle(next.angle-edge.angle);return Math.abs(a)<.37?0:a>0?1:-1;
}
export const blinkOn=(seconds)=>Math.floor(Math.max(0,seconds)*2.5)%2===0;
export function wiperSweep(seconds){
 // 1.65 s cycle, with a resting interval.
 const t=((seconds%1.65)+1.65)%1.65;if(t>1.24)return 0;
 return (1-Math.cos(t/1.24*TAU))*.5;
}
export const windSway=(seconds,x,z,rain=false)=>(Math.sin(seconds*(rain?2.0:1.05)+x*.147+z*.099)+.25*Math.sin(seconds*2.9+x*.31))*(rain?.024:.009);
