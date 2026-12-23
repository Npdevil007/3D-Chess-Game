// Original dependency-free chess rules. Squares are indexed a8=0 ... h1=63.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const color = p => p ? (p === p.toUpperCase() ? 'w' : 'b') : null;
export const enemy = side => side === 'w' ? 'b' : 'w';
export const square = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export const index = s => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0]);
export const kind = p => p?.toLowerCase();
const R = [[1,0],[-1,0],[0,1],[0,-1]], B = [[1,1],[1,-1],[-1,1],[-1,-1]];
const K = [...R,...B], N = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
const inside = (r,c) => r>=0 && r<8 && c>=0 && c<8;
export function parse(fen = START) {
  const [placement,turn,rights,ep,half,full] = fen.split(' ');
  const board = [...placement.replaceAll('/','')].flatMap(p => /[1-8]/.test(p) ? Array(Number(p)).fill(null) : [p]);
  if(board.length !== 64 || !['w','b'].includes(turn) || board.filter(p=>p==='K').length!==1 || board.filter(p=>p==='k').length!==1) throw Error('Invalid position');
  return {board,turn,rights:rights==='-'?'':rights,ep:ep==='-'?-1:index(ep),half:Number(half),full:Number(full)};
}
export function fen(s) {
  let rows=[];
  for(let r=0;r<8;r++){let row='',empties=0;for(let c=0;c<8;c++){const p=s.board[r*8+c];if(!p)empties++;else {if(empties)row+=empties;empties=0;row+=p;}}if(empties)row+=empties;rows.push(row);}
  return [rows.join('/'),s.turn,s.rights||'-',s.ep<0?'-':square(s.ep),s.half,s.full].join(' ');
}
export function attacked(s,i,by) {
  const b=s.board,r=i>>3,c=i%8;
  for(const dc of [-1,1]){let rr=r+(by==='w'?1:-1),cc=c+dc;if(inside(rr,cc)&&b[rr*8+cc]===(by==='w'?'P':'p'))return true;}
  for(const [dr,dc] of N){let rr=r+dr,cc=c+dc;if(inside(rr,cc)&&b[rr*8+cc]===(by==='w'?'N':'n'))return true;}
  for(const [dr,dc] of K){for(let d=1;d<8;d++){let rr=r+dr*d,cc=c+dc*d;if(!inside(rr,cc))break;let p=b[rr*8+cc];if(!p)continue;
      if(color(p)===by){const t=kind(p);if(t==='q'||(t==='k'&&d===1)||(dr*dc===0?t==='r':t==='b'))return true;}break;}}
  return false;
}
export function inCheck(s,side=s.turn){let i=s.board.indexOf(side==='w'?'K':'k');return i<0||attacked(s,i,enemy(side));}
function pseudo(s) {
  const b=s.board,side=s.turn,dir=side==='w'?-1:1, home=side==='w'?6:1, last=side==='w'?0:7, out=[];
  function add(from,to,extra={}){if(kind(b[to])==='k')return;if(kind(b[from])==='p'&&(to>>3)===last){for(const promotion of ['q','r','b','n'])out.push({from,to,promotion,...extra});}else out.push({from,to,...extra});}
  for(let i=0;i<64;i++){
    let p=b[i];if(color(p)!==side)continue;let r=i>>3,c=i%8,t=kind(p);
    if(t==='p'){
      let rr=r+dir;if(!inside(rr,c))continue;
      if(!b[rr*8+c]){add(i,rr*8+c);if(r===home&&!b[(r+2*dir)*8+c])add(i,(r+2*dir)*8+c,{double:true});}
      for(let dc of [-1,1]){let cc=c+dc;if(!inside(rr,cc))continue;let j=rr*8+cc;if(color(b[j])===enemy(side))add(i,j);else if(j===s.ep&&!b[j]&&b[r*8+cc]===(side==='w'?'p':'P'))add(i,j,{enPassant:r*8+cc});}
    } else {
      let dirs=t==='n'?N:t==='b'?B:t==='r'?R:K;
      for(const [dr,dc] of dirs){for(let d=1;d<=(t==='n'||t==='k'?1:7);d++){
        let rr=r+dr*d,cc=c+dc*d;if(!inside(rr,cc))break;let j=rr*8+cc;if(color(b[j])===side)break;add(i,j);if(b[j])break;
      }}
      if(t==='k'&&i===(side==='w'?60:4)&&!inCheck(s)){
        const rook=side==='w'?'R':'r', opp=enemy(side);
        if(s.rights.includes(side==='w'?'K':'k')&&b[i+3]===rook&&!b[i+1]&&!b[i+2]&&!attacked(s,i+1,opp)&&!attacked(s,i+2,opp))add(i,i+2,{castle:[i+3,i+1]});
        if(s.rights.includes(side==='w'?'Q':'q')&&b[i-4]===rook&&!b[i-1]&&!b[i-2]&&!b[i-3]&&!attacked(s,i-1,opp)&&!attacked(s,i-2,opp))add(i,i-2,{castle:[i-4,i-1]});
      }
    }
  }return out;
}
export function apply(s,m){
  const b=s.board.slice(),p=b[m.from],victim=b[m.to],t=kind(p),side=s.turn; let rights=s.rights;
  b[m.from]=null;b[m.to]=m.promotion?(side==='w'?m.promotion.toUpperCase():m.promotion):p;
  if(m.enPassant!==undefined)b[m.enPassant]=null;
  if(m.castle){const [a,z]=m.castle;b[z]=b[a];b[a]=null;}
  if(t==='k')rights=rights.replace(side==='w'?/[KQ]/g:/[kq]/g,'');
  for(const [pos,right] of [[63,'K'],[56,'Q'],[7,'k'],[0,'q']])if(m.from===pos||m.to===pos)rights=rights.replace(right,'');
  return {board:b,turn:enemy(side),rights,ep:m.double?(m.from+m.to)/2:-1,half:t==='p'||victim||m.enPassant!==undefined?0:s.half+1,full:s.full+(side==='b'?1:0)};
}
export function legal(s){return pseudo(s).filter(m=>!inCheck(apply(s,m),s.turn));}
export function positionKey(s){
  const parts=fen(s).split(' ').slice(0,4);
  if(s.ep!==-1&&!legal(s).some(m=>m.enPassant!==undefined))parts[3]='-';
  return parts.join(' ');
}
export function insufficient(s){
  const pieces=s.board.map((p,i)=>({p:kind(p),i})).filter(x=>x.p&&x.p!=='k');
  if(!pieces.length)return true;
  if(pieces.length===1&&['b','n'].includes(pieces[0].p))return true;
  return pieces.every(x=>x.p==='b')&&new Set(pieces.map(x=>((x.i>>3)+x.i%8)%2)).size===1;
}
export function status(s,repetitions=1){
  if(!legal(s).length)return inCheck(s)?{over:true,winner:enemy(s.turn),reason:'Checkmate'}:{over:true,reason:'Stalemate'};
  if(insufficient(s))return {over:true,reason:'Insufficient material'};
  if(s.half>=100)return {over:true,reason:'50-move rule'};
  if(repetitions>=3)return {over:true,reason:'Threefold repetition'};
  return {over:false,check:inCheck(s)};
}
export function notation(s,m,next=apply(s,m)){
  let san;const t=kind(s.board[m.from]),capture=!!s.board[m.to]||m.enPassant!==undefined;
  if(m.castle)san=m.to>m.from?'O-O':'O-O-O';
  else{
    let prefix=t==='p'?(capture?square(m.from)[0]:''):t.toUpperCase();
    if(t!=='p'){let others=legal(s).filter(x=>x.to===m.to&&x.from!==m.from&&kind(s.board[x.from])===t);
      if(others.length){let [file,rank]=square(m.from);prefix+=others.every(x=>square(x.from)[0]!==file)?file:others.every(x=>square(x.from)[1]!==rank)?rank:file+rank;}}
    san=prefix+(capture?'x':'')+square(m.to)+(m.promotion?'='+m.promotion.toUpperCase():'');
  }
  if(inCheck(next))san+=legal(next).length?'+':'#';return san;
}
export class Game {
  constructor(start=START){this.state=parse(start);this.history=[];this.counts=new Map([[positionKey(this.state),1]]);}
  moves(){return this.result().over?[]:legal(this.state);}
  result(){return status(this.state,this.counts.get(positionKey(this.state))||1);}
  move(from,to,promotion='q'){
    const m=this.moves().find(m=>m.from===from&&m.to===to&&(!m.promotion||m.promotion===promotion));if(!m)return false;
    const before=this.state,after=apply(before,m),san=notation(before,m,after);
    this.history.push({before,m,san,captured:m.enPassant!==undefined?before.board[m.enPassant]:before.board[to]});this.state=after;
    const key=positionKey(after);this.counts.set(key,(this.counts.get(key)||0)+1);return true;
  }
  undo(){if(!this.history.length)return false;const key=positionKey(this.state);this.counts.set(key,this.counts.get(key)-1);this.state=this.history.pop().before;return true;}
}
