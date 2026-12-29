// Visual-only street furnishings. These never change the mapped road graph or collisions.
export function roadSurface(type,surface){
 return type==='track'||['sand','ground','unpaved','compacted','gravel','dirt','fine_gravel'].includes(surface)?'gravel':'asphalt';
}
export function sideStrips(s,trimA=0,trimB=0){
 if(s.oneway||!['trunk','secondary','tertiary'].includes(s.t)||s.w<6.5||s.l<trimA+trimB+4)return [];
 const dx=(s.b[0]-s.a[0])/s.l,dz=(s.b[1]-s.a[1])/s.l;
 const pt=(along,offset)=>[s.a[0]+dx*along-dz*offset,s.a[1]+dz*along+dx*offset];
 const result=[];
 for(const sign of [-1,1]){
  const curb=(s.w/2+.23)*sign,walk=(s.w/2+1.18)*sign;
  result.push({a:pt(trimA,walk),b:pt(s.l-trimB,walk),w:1.65,kind:'paving',y:.058});
  result.push({a:pt(trimA,curb),b:pt(s.l-trimB,curb),w:.19,kind:'curb',y:.072});
 }
 return result;
}
export function facadeStyle(count,commercial,height,hash){
 if(count>=9)return commercial?(height>5.4?2:hash%2?1:6):height>5.4?8:[0,3,4,5][hash%4];
 if(count===4)return commercial?1:height>5.8?3:hash%3===0?2:0;
 return -1;
}
