// A transition is a visual description, never a modification of chess state.
export const MOVE_MS=350, CAPTURE_MS=570;
const xy=i=>({x:i%8-3.5,z:(i>>3)-3.5});
export function transitionFor(entry,start){
  if(!entry)return null;
  const {m,before,captured}=entry;
  const paths=[{from:m.from,to:m.to,piece:before.board[m.from]}];
  if(m.castle)paths.push({from:m.castle[0],to:m.castle[1],piece:before.board[m.castle[0]]});
  return {start,duration:captured?CAPTURE_MS:MOVE_MS,paths,capture:captured?{square:m.enPassant??m.to,piece:captured}:null};
}
export function frameFor(transition,now){
  if(!transition)return null;
  const elapsed=Math.max(0,now-transition.start),t=Math.min(1,elapsed/MOVE_MS),ease=t*t*(3-2*t);
  if(elapsed>=transition.duration)return null;
  const poses=new Map(transition.paths.map(path=>{
    const a=xy(path.from),b=xy(path.to),distance=Math.hypot(b.x-a.x,b.z-a.z);
    return [path.to,{x:a.x+(b.x-a.x)*ease,z:a.z+(b.z-a.z)*ease,y:Math.sin(t*Math.PI)*Math.min(.40,.11+distance*.09),piece:t<.90?path.piece:null}];
  }));
  let capture=null;if(transition.capture){const p=Math.max(0,Math.min(1,(elapsed-MOVE_MS*.52)/(CAPTURE_MS-MOVE_MS*.52)));capture={...xy(transition.capture.square),piece:transition.capture.piece,progress:p};}
  return {poses,capture,elapsed};
}
