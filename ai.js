import { legal, apply, inCheck, kind, color, insufficient } from './engine.js';
const values={p:100,n:320,b:335,r:500,q:900,k:0};
function evaluate(s){
  let score=0;
  for(let i=0;i<64;i++){let p=s.board[i];if(!p)continue;let side=color(p),t=kind(p),r=i>>3,c=i%8,center=7-Math.abs(3.5-r)-Math.abs(3.5-c);
    let positional=t==='p'?(side==='w'?6-r:r-1)*8+center*3:t==='n'||t==='b'?center*8:t==='q'?center*2:0;
    score+=(side==='w'?1:-1)*(values[t]+positional);
  }return s.turn==='w'?score:-score;
}
function priority(s,m){return (s.board[m.to]?10*values[kind(s.board[m.to])]-values[kind(s.board[m.from])]:0)+(m.promotion?values[m.promotion]:0)+(m.enPassant!==undefined?100:0);}
export function chooseMove(s,level='medium',budget=1000){
  const moves=legal(s);if(!moves.length)return null;
  if(level==='easy'){let ranked=moves.map(m=>({m,v:priority(s,m)+Math.random()*500})).sort((a,b)=>b.v-a.v);return ranked[0].m;}
  const end=Date.now()+budget;let best=moves[0],nodes=0;
  function search(pos,depth,alpha,beta,ply){
    if((++nodes&63)===0&&Date.now()>end)throw Error('time');
    let options=legal(pos);
    if(!options.length)return inCheck(pos)?-100000+ply:0;
    if(pos.half>=100||insufficient(pos))return 0;
    if(depth===0)return evaluate(pos);
    options.sort((a,b)=>priority(pos,b)-priority(pos,a));
    let value=-Infinity;
    for(const m of options){const v=-search(apply(pos,m),depth-1,-beta,-alpha,ply+1);value=Math.max(value,v);alpha=Math.max(alpha,v);if(alpha>=beta)break;}return value;
  }
  let ordered=moves.sort((a,b)=>priority(s,b)-priority(s,a));
  for(let depth=1;depth<=(level==='hard'?4:2);depth++){
    try{let v=-Infinity,candidate=best;for(const m of ordered){let score=-search(apply(s,m),depth-1,-Infinity,-v,1);if(score>v){v=score;candidate=m;}}best=candidate;ordered=[best,...ordered.filter(m=>m!==best)];}catch(e){if(e.message!=='time')throw e;break;}
  }return best;
}
