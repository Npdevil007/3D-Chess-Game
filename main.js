import {Game,color,kind,square} from './engine.js';
import {Board3D} from './renderer.js';
import {chooseMove} from './ai.js';
const $=id=>document.getElementById(id);
const icons={p:'♟',r:'♜',n:'♞',b:'♝',q:'♛',k:'♚',P:'♙',R:'♖',N:'♘',B:'♗',Q:'♕',K:'♔'};
const names={p:'pawn',r:'rook',n:'knight',b:'bishop',q:'queen',k:'king'};
const sideName=s=>s==='w'?'White':'Black';
const levelName={easy:'Beginner',medium:'Medium',hard:'Hard'};
let game=new Game(),settings={mode:'computer',level:'medium',human:'w'},selected=-1,renderer=null,flat=false,flipped=false,pending=null,worker=null,thinking=false,token=0,toastTimer;
const setup=$('setupDialog'),promotion=$('promotionDialog'),flatBoard=$('flatBoard');
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2500);}
function turnIsHuman(){return settings.mode==='local'||game.state.turn===settings.human;}
function safeStop(){token++;thinking=false;worker?.terminate();worker=null;}
function selectSquare(i){
  if(game.result().over||!turnIsHuman()||thinking||pending)return;
  const p=game.state.board[i];
  if(selected===i){selected=-1;render();return;}
  if(color(p)===game.state.turn){selected=i;render();return;}
  if(selected>=0){const options=game.moves().filter(m=>m.from===selected&&m.to===i);
    if(options.length){if(options[0].promotion){pending={from:selected,to:i};openPromotion();}else commit(selected,i);return;}
  }
  selected=-1;render();
}
function commit(from,to,choice='q'){if(game.move(from,to,choice)){selected=-1;pending=null;render();scheduleAI();}}
function openPromotion(){const isWhite=game.state.turn==='w';$('promotionChoices').replaceChildren();for(let k of ['q','r','b','n']){const b=document.createElement('button');b.textContent=icons[isWhite?k.toUpperCase():k];b.setAttribute('aria-label','Promote to '+names[k]);b.onclick=()=>{let {from,to}=pending;promotion.close();commit(from,to,k);};$('promotionChoices').append(b);}promotion.showModal();}
promotion.addEventListener('cancel',()=>{pending=null;render();});
function scheduleAI(){
  if(turnIsHuman()||game.result().over||thinking)return;
  thinking=true;render();const id=++token,state=game.state,level=settings.level;
  const finish=move=>{if(id!==token)return;thinking=false;worker?.terminate();worker=null;if(move&&game.move(move.from,move.to,move.promotion||'q')){selected=-1;render();}else{render();toast('The computer could not move. Try undo or a new game.');}};
  const fallback=()=>{if(id!==token)return;worker?.terminate();worker=null;setTimeout(()=>{if(id===token)try{finish(chooseMove(state,level==='hard'?'medium':level,250));}catch{finish(null);}},30);};
  try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});worker.onmessage=e=>{if(e.data.id!==id)return;if(e.data.error)fallback();else finish(e.data.move);};worker.onerror=fallback;worker.postMessage({state,level,id});}catch{fallback();}
}
function render(){
  const s=game.state,result=game.result(),targets=selected>=0?[...new Set(game.moves().filter(m=>m.from===selected).map(m=>m.to))]:[],lastMove=game.history.at(-1)?.m,last=lastMove?[lastMove.from,lastMove.to]:[],check=result.check||result.reason==='Checkmate'?s.board.indexOf(s.turn==='w'?'K':'k'):-1;
  renderer?.update({board:s.board,selected,targets,last,check});
  if(flat)renderFlat(targets,last,check);
  for(let side of ['w','b']){
    const player=$(side==='w'?'whitePlayer':'blackPlayer'),mine=settings.mode==='computer'&&settings.human===side,computer=settings.mode==='computer'&&!mine;
    $(side==='w'?'whiteName':'blackName').textContent=mine?'You':computer?'Computer':sideName(side)+' player';
    $(side==='w'?'whiteSubtitle':'blackSubtitle').textContent=sideName(side)+(computer?' · '+levelName[settings.level]:'');
    player.classList.toggle('active',s.turn===side&&!result.over);
    const captures=game.history.filter(h=>h.before.turn===side&&h.captured).map(h=>icons[h.captured]).join('');
    $(side==='w'?'whiteCaptured':'blackCaptured').textContent=captures;
  }
  $('gameMode').textContent=settings.mode==='computer'?'VERSUS COMPUTER':'LOCAL MULTIPLAYER';
  $('turnTitle').textContent=result.over?(result.winner?sideName(result.winner)+' wins':'Draw'):thinking?'Computer thinking…':sideName(s.turn)+' to move';
  $('turnDetail').textContent=result.over?result.reason:result.check?'Check! Protect your king.':thinking?'The computer is choosing a move.':selected>=0?'Select a highlighted destination.':game.history.length?'Select a piece to continue.':'Make your opening move.';
  $('moveNumber').textContent=s.full;
  $('gameResult').textContent=result.over?'Game over':result.check?'Check':'In progress';
  $('plyCount').textContent=game.history.length+' '+(game.history.length===1?'move':'moves');
  const list=$('history');list.replaceChildren();if(!game.history.length){const el=document.createElement('div');el.className='empty';el.textContent='Your moves will appear here.';list.append(el);}
  for(let i=0;i<game.history.length;i+=2){let row=document.createElement('div');row.className='move-row';for(let value of [String(i/2+1)+'.',game.history[i].san,game.history[i+1]?.san||'']){let span=document.createElement('span');span.textContent=value;row.append(span);}list.append(row);}list.scrollTop=list.scrollHeight;
  $('undo').disabled=settings.mode==='computer'?!game.history.some(h=>h.before.turn===settings.human):!game.history.length;$('copy').disabled=!game.history.length;$('modeSummary').textContent=settings.mode==='computer'?'Computer':'Local multiplayer';$('levelSummary').textContent=settings.mode==='computer'?levelName[settings.level]:'Not applicable';$('sideSummary').textContent=settings.mode==='computer'?sideName(settings.human):'Both colors';
}
function renderFlat(targets,last,check){
  const board=$('squares'),focus=document.activeElement?.dataset?.square;board.replaceChildren();
  for(let d=0;d<64;d++){let i=flipped?63-d:d,p=game.state.board[i],b=document.createElement('button');b.type='button';b.dataset.square=i;b.className='square'+(((i%8)+(i>>3))%2?' dark':'')+(p?(color(p)==='w'?' white-piece':' black-piece')+' has-piece':'')+(selected===i?' selected':'')+(targets.includes(i)?' target':'')+(last.includes(i)?' last':'')+(check===i?' check':'');
    b.textContent=p?icons[p]:'';b.setAttribute('aria-label',square(i)+(p?', '+sideName(color(p)).toLowerCase()+' '+names[kind(p)]:', empty')+(targets.includes(i)?', legal destination':''));b.setAttribute('aria-pressed',selected===i?'true':'false');b.onclick=()=>selectSquare(i);
    if(d%8===7||d>=56){let coord=document.createElement('span');coord.className='coord';coord.textContent=square(i);coord.setAttribute('aria-hidden','true');b.append(coord);}board.append(b);
  }if(focus!==undefined)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
}
function setFlat(value){flat=value;flatBoard.hidden=!flat;$('boardCanvas').hidden=flat;$('labels').hidden=flat;$('viewToggle').textContent=flat?'3D view':'2D view';$('viewToggle').setAttribute('aria-pressed',String(flat));for(let key of ['topView','zoomOut','zoomIn','resetView'])$(key).disabled=flat;$('boardHint').textContent=flat?'Choose a piece, then a highlighted square. Use Tab and Enter to play with a keyboard.':'Select a piece, then a highlighted square. Drag the board to orbit; use the scroll wheel or +/− to zoom.';render();if(!flat)renderer?.request();}
try{renderer=new Board3D($('boardCanvas'),$('labels'),selectSquare);if(renderer.software)toast('Software 3D mode. Switch to 2D for lower graphics load.');}catch(e){console.warn(e);setFlat(true);$('viewToggle').disabled=true;$('viewToggle').textContent='2D only';toast('3D is unavailable. Playing in 2D.');}
$('boardCanvas').addEventListener('webglcontextlost',e=>{e.preventDefault();setFlat(true);$('viewToggle').disabled=true;$('viewToggle').textContent='2D only';toast('Graphics context lost. Playing in 2D.');});
$('viewToggle').onclick=()=>setFlat(!flat);
$('rotate').onclick=()=>{flipped=!flipped;renderer?.flip();render();};
$('topView').onclick=()=>renderer?.top();$('zoomOut').onclick=()=>renderer?.zoom(1.3);$('zoomIn').onclick=()=>renderer?.zoom(-1.3);$('resetView').onclick=()=>renderer?.reset();
function openSetup(){$('mode').value=settings.mode;$('difficulty').value=settings.level;$('humanSide').value=settings.human;$('computerConfig').hidden=settings.mode==='local';setup.showModal();}
$('newGame').onclick=openSetup;$('settings').onclick=openSetup;$('closeSetup').onclick=()=>setup.close();$('mode').onchange=()=>{$('computerConfig').hidden=$('mode').value==='local';};
$('setupForm').onsubmit=e=>{e.preventDefault();safeStop();settings={mode:$('mode').value,level:$('difficulty').value,human:$('humanSide').value};if(settings.human==='random')settings.human=Math.random()<.5?'w':'b';game=new Game();selected=-1;pending=null;const wantFlip=settings.mode==='computer'&&settings.human==='b';if(wantFlip!==flipped){flipped=wantFlip;renderer?.flip();}renderer?.reset();setup.close();render();scheduleAI();};
$('undo').onclick=()=>{safeStop();if(game.history.length){game.undo();if(settings.mode==='computer'&&!turnIsHuman()&&game.history.length)game.undo();}selected=-1;pending=null;render();scheduleAI();};
function pgn(){let result=game.result(),end=result.over?(result.winner==='w'?'1-0':result.winner==='b'?'0-1':'1/2-1/2'):'*',moves=[];for(let i=0;i<game.history.length;i++){if(i%2===0)moves.push((i/2+1)+'.');moves.push(game.history[i].san);}return '[Event "Ivory & Obsidian"]\n[Site "Browser"]\n[Date "'+new Date().toISOString().slice(0,10).replaceAll('-','.')+'"]\n[Round "1"]\n[White "'+(settings.mode==='computer'&&settings.human==='b'?'Computer':'Player')+'"]\n[Black "'+(settings.mode==='computer'&&settings.human==='w'?'Computer':'Player')+'"]\n[Result "'+end+'"]\n\n'+moves.join(' ')+' '+end;}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(pgn());toast('PGN copied.');}catch{const t=document.createElement('textarea');t.value=pgn();document.body.append(t);t.select();let ok=document.execCommand('copy');t.remove();toast(ok?'PGN copied.':'Clipboard unavailable.');}};
render();
