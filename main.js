import {boardSound} from './sound.js';
import {color,kind,square} from './engine.js';
import {Board3D} from './renderer.js?v=7';
import {chooseMove} from './ai.js';
import {Match,DEFAULT_SETTINGS,formatClock,restoreMatch,replayPosition,KEYS,loadSaved,writeSaved} from './match.js?v=8';
import {THEMES,themeFor} from './themes.js';
import {MOVE_MS,CAPTURE_MS} from './animation.js';

const $=id=>document.getElementById(id);
const icons={p:'♟',r:'♜',n:'♞',b:'♝',q:'♛',k:'♚',P:'♙',R:'♖',N:'♘',B:'♗',Q:'♕',K:'♔'};
const names={p:'pawn',r:'rook',n:'knight',b:'bishop',q:'queen',k:'king'};
const sideName=s=>s==='w'?'White':'Black',levelName={easy:'Beginner',medium:'Intermediate',hard:'Pro'};
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false;
let storage;try{storage=window.localStorage;}catch{storage=null;}
const appearance=$('appearance');
function setAppearance(mode){
  const light=mode==='light';
  document.documentElement.dataset.mode=light?'light':'dark';
  document.querySelector('meta[name="theme-color"]').content=light?'#f6f5f0':'#131716';
  appearance.title='Switch to '+(light?'dark':'light')+' mode';
  appearance.setAttribute('aria-label',appearance.title);
}
setAppearance(loadSaved(storage,'chess.appearance',matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));
appearance.onclick=()=>{
  const mode=document.documentElement.dataset.mode==='light'?'dark':'light';
  setAppearance(mode);
  writeSaved(storage,'chess.appearance',mode);
};
const playSound=boardSound($('sound'),loadSaved(storage,'chess.sound',true),on=>writeSaved(storage,'chess.sound',on));
let locked=loadSaved(storage,'chess.cameraLocked',false);
function updateControls(){
  const lock=$('lockBoard');
  lock.hidden=flat;
  lock.title=locked?'Unlock camera':'Lock camera';
  lock.setAttribute('aria-pressed',String(locked));
  if(renderer)renderer.setLocked(locked);
  for(const id of ['rotate','topView','zoomOut','zoomIn','resetView']){
    $(id).disabled=flat?id!=='rotate':locked;
  }
}
$('lockBoard').onclick=()=>{
  locked=!locked;
  writeSaved(storage,'chess.cameraLocked',locked);
  updateControls();
  render();
};
let saved=loadSaved(storage,KEYS.archive,[]);saved=Array.isArray(saved)?saved.filter(x=>x&&x.version===1&&Array.isArray(x.moves)).slice(0,30):[];
let match=new Match(DEFAULT_SETTINGS),review=null,selected=-1,renderer=null,flat=false,flipped=false,pending=null,worker=null,thinking=false,token=0,aiDelay=null,toastTimer,inputLockedUntil=0,replayTimer=null;
let themeId=loadSaved(storage,KEYS.theme,'classic');if(!Object.hasOwn(THEMES,themeId))themeId='classic';
const setup=$('setupDialog'),promotion=$('promotionDialog'),flatBoard=$('flatBoard'),archive=$('archiveDialog');
let hasGame=false;
let dismissedGame=null;
const historyKey='chess.completed';
let completed=loadSaved(storage,historyKey,[]);
if(!Array.isArray(completed))completed=[];
completed=completed.filter(r=>r?.version===1).slice(0,30);
try{const record=loadSaved(storage,KEYS.active,null);if(record){match=restoreMatch(record);hasGame=true;}else match.start();}catch{match=new Match();match.start();}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2900);}
function liveGame(){return match.game;}
function displayedGame(){return review?review.position.game:match.game;}
function displayedSettings(){return review?review.full.settings:match.settings;}
function displayedResult(){return review?review.position.result:match.result();}
function timeSummary(settings){return settings.minutes?settings.minutes+' min + '+settings.increment+' sec':'Untimed';}
function turnIsHuman(){return match.settings.mode==='local'||match.game.state.turn===match.settings.human;}
function persistActive(finished=false){
  if(!hasGame)return;
  const record=match.record();
  if(finished&&match.result().over&&!completed.some(r=>r.created===record.created)){
    completed=[{...record,name:match.result().reason},...completed].slice(0,30);
    writeSaved(storage,historyKey,completed);
  }
  return writeSaved(storage,KEYS.active,record);
}
function safeStop(){token++;thinking=false;clearTimeout(aiDelay);aiDelay=null;worker?.terminate();worker=null;}
function cancelVisuals(){renderer?.cancelAnimation();inputLockedUntil=0;}
function closePromotion(){pending=null;if(promotion.open)promotion.close();}
function expire(){safeStop();closePromotion();selected=-1;cancelVisuals();persistActive(true);render();}
function tick(){
  if(review){renderClocks();return;}
  match.tick();if(match.flag&&(thinking||pending||$('gameResult').textContent!=='Game over')){expire();return;}
  renderClocks();
}
function renderClocks(){
  const s=displayedSettings(),g=displayedGame(),result=displayedResult(),times=review?review.position.clock:match.clock.snapshot();
  for(const side of ['w','b']){
    const el=$(side==='w'?'whiteClock':'blackClock'),timed=s.minutes>0,active=timed&&!review&&!match.paused&&!result.over&&match.clock.running===side;
    el.textContent=timed?formatClock(times[side]):'∞';el.classList.toggle('running',active);el.classList.toggle('low',timed&&times[side]<=30000);el.classList.toggle('untimed',!timed);
    el.setAttribute('aria-label',sideName(side)+(timed?' time '+formatClock(times[side]):' untimed'));
  }
}
function selectSquare(i){
  if(review||match.paused||match.result().over||!turnIsHuman()||thinking||pending||performance.now()<inputLockedUntil)return;
  if(match.tick()){expire();return;}
  const g=liveGame(),p=g.state.board[i];
  if(selected===i){selected=-1;render();return;}
  if(color(p)===g.state.turn){selected=i;render();return;}
  if(selected>=0){const options=g.moves().filter(m=>m.from===selected&&m.to===i);
    if(options.length){if(options[0].promotion){pending={from:selected,to:i};openPromotion();}else commit(selected,i);return;}
  }
  selected=-1;render();
}
function commit(from,to,choice='q'){
  if(match.move(from,to,choice)){afterMove();return true;}
  if(match.flag)expire();return false;
}
function afterMove(){
  const entry=liveGame().history.at(-1);selected=-1;pending=null;
  inputLockedUntil=reduced()?0:performance.now()+MOVE_MS;
  persistActive(true);
  scheduleAI(false,reduced()?0:(entry.captured?CAPTURE_MS:MOVE_MS));
  render(entry);
}
function renderResult(game,result){
  const panel=$('mateDialog');
  if(!result.over)dismissedGame=null;
  panel.hidden=!result.over||dismissedGame===game;
  const title=result.abandoned?'Game ended':result.winner?sideName(result.winner)+' wins':'Draw';
  $('boardStatus').textContent=result.over?title+' · '+result.reason:'THE BOARD';
  if(panel.hidden)return;
  $('mateTitle').textContent=title;
  $('mateWinner').textContent=result.reason;
  $('mateActions').hidden=!!review;
  $('mateReplay').hidden=!game.history.length;
}
function askFinish(action){
  if(review||match.result().over)return;
  const side=match.settings.mode==='computer'?match.settings.human:match.game.state.turn;
  const label=action==='forfeit'?'Forfeit':'End game';
  $('finishTitle').textContent=label+'?';
  $('finishNote').textContent=action==='forfeit'
    ? sideName(side)+' forfeits and '+sideName(side==='w'?'b':'w')+' wins. This cannot be undone.'
    : 'Stop this match without a winner or a draw. You can replay the moves, but cannot resume play.';
  $('confirmFinish').textContent=label;
  $('confirmFinish').onclick=()=>{
    $('finishDialog').close();
    if(!match.finish(action)){if(match.flag)expire();return;}
    safeStop();
    cancelVisuals();
    selected=-1;
    persistActive(true);
    render();

  };
  $('finishDialog').showModal();
}
$('forfeit').onclick=()=>askFinish('forfeit');
$('endGame').onclick=()=>askFinish('end');
$('cancelFinish').onclick=()=>$('finishDialog').close();
function openPromotion(){
  const isWhite=liveGame().state.turn==='w';$('promotionChoices').replaceChildren();
  for(let k of ['q','r','b','n']){const b=document.createElement('button');b.textContent=icons[isWhite?k.toUpperCase():k];b.setAttribute('aria-label','Promote to '+names[k]);b.onclick=()=>{if(!pending)return;let {from,to}=pending;closePromotion();commit(from,to,k);};$('promotionChoices').append(b);}promotion.showModal();
}
promotion.addEventListener('cancel',()=>{pending=null;render();});
function scheduleAI(update=true,delay=0){
  if(review||match.paused||turnIsHuman()||match.result().over||thinking)return;
  thinking=true;const id=++token,state=liveGame().state,level=match.settings.level;
  if(update)render();
  const finish=move=>{
    if(id!==token)return;thinking=false;worker?.terminate();worker=null;
    if(move&&commit(move.from,move.to,move.promotion||'q'))return;
    if(!match.result().over){render();toast('The computer could not move. Try undo or a new game.');}
  };
  const fallback=()=>{if(id!==token)return;worker?.terminate();worker=null;setTimeout(()=>{if(id===token)try{finish(chooseMove(state,level==='hard'?'medium':level,250));}catch{finish(null);}},30);};
  aiDelay=setTimeout(()=>{
    if(id!==token||review||match.paused)return;
    if(match.tick()){expire();return;}
    try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});worker.onmessage=e=>{if(e.data.id!==id)return;if(e.data.error)fallback();else finish(e.data.move);};worker.onerror=fallback;worker.postMessage({state,level,id});}catch{fallback();}
  },delay);
}
function render(entry=null){
  const g=displayedGame(),s=g.state,result=displayedResult(),settings=displayedSettings(),targets=!review&&!match.paused&&!result.over&&selected>=0?[...new Set(g.moves().filter(m=>m.from===selected).map(m=>m.to))]:[],lastMove=g.history.at(-1)?.m,last=lastMove?[lastMove.from,lastMove.to]:[],check=result.check||result.reason==='Checkmate'?s.board.indexOf(s.turn==='w'?'K':'k'):-1;
  renderResult(g,result);
  $('boardHint').textContent=result.over
    ? (review?'Final position. Step back to review the moves.':'Game over. Review the moves or start a new game.')
    : flat?'Choose a piece, then a highlighted square. Use Tab and Enter to play with a keyboard.':locked?'Camera locked. Select a piece and a highlighted square to move.':'Select a piece, then a highlighted square. Drag the board to orbit; use the scroll wheel or +/− to zoom.';
  renderer?.update({board:s.board,selected:review?-1:selected,targets,last,check});
  if(entry)playSound(!!entry.captured,reduced()?0:MOVE_MS-(entry.captured?115:35));
  if(entry&&!flat&&!reduced())renderer?.animate(entry);
  if(flat)renderFlat(g,targets,last,check,entry);
  for(let side of ['w','b']){
    const player=$(side==='w'?'whitePlayer':'blackPlayer'),mine=settings.mode==='computer'&&settings.human===side,computer=settings.mode==='computer'&&!mine;
    $(side==='w'?'whiteName':'blackName').textContent=mine?'You':computer?'Computer':sideName(side)+' player';
    $(side==='w'?'whiteSubtitle':'blackSubtitle').textContent=sideName(side)+(computer?' · '+levelName[settings.level]:'');
    player.classList.toggle('active',s.turn===side&&!result.over);
    const captures=g.history.filter(h=>h.before.turn===side&&h.captured).map(h=>icons[h.captured]).join('');
    $(side==='w'?'whiteCaptured':'blackCaptured').textContent=captures;
  }
  $('gameMode').textContent=review?'MATCH REPLAY':settings.mode==='computer'?'VERSUS COMPUTER':'LOCAL MULTIPLAYER';
  $('turnTitle').textContent=result.over?(result.abandoned?'Game ended':result.winner?sideName(result.winner)+' wins':'Draw'):review?sideName(s.turn)+' to move':match.paused?'Match paused':thinking?'Computer thinking…':sideName(s.turn)+' to move';
  $('turnDetail').textContent=result.over?result.reason:review?'Review recorded moves. Live play is paused.':match.paused?'Resume when you are ready.':thinking?'The computer is choosing a move.':result.check?'Check! Protect your king.':selected>=0?'Select a highlighted destination.':g.history.length?'Select a piece to continue.':'Make your opening move.';
  $('moveNumber').textContent=s.full;$('gameResult').textContent=result.over?'Game over':review?'Replay':match.paused?'Paused':result.check?'Check':'In progress';
  $('resumeClock').hidden=!!review||!match.paused||result.over;
  $('modeSummary').textContent=settings.mode==='computer'?'Computer':'Local multiplayer';$('levelSummary').textContent=settings.mode==='computer'?levelName[settings.level]:'Not applicable';$('sideSummary').textContent=settings.mode==='computer'?sideName(settings.human):'Both colors';$('timeSummary').textContent=timeSummary(settings);
  $('finishActions').hidden=!!review||result.over;
  if(result.over&&$('finishDialog').open)$('finishDialog').close();
  $('undo').disabled=!!review||!!match.ending||(settings.mode==='computer'?!g.history.some(h=>h.before.turn===settings.human):!g.history.length);
  $('copy').disabled=!(review?review.record.moves.length:g.history.length);$('reviewCurrent').disabled=!!review||!match.game.history.length;
  $('saveMatch').disabled=!!review;$('saveForm').hidden=!!review;$('settings').disabled=!!review;$('newGame').disabled=!!review;
  $('savedCount').textContent=saved.length+' saved';
  renderClocks();renderHistory();
  $('replayPanel').hidden=!review;
  if(review)updatePlaybackUI();
}
function renderHistory(){
  const g=review?review.full.game:liveGame(),list=$('history');$('plyCount').textContent=g.history.length+' '+(g.history.length===1?'move':'moves');
  list.replaceChildren();if(!g.history.length){const el=document.createElement('div');el.className='empty';el.textContent='Your moves will appear here.';list.append(el);}
  for(let i=0;i<g.history.length;i+=2){
    let row=document.createElement('div');row.className='move-row';let n=document.createElement('span');n.textContent=String(i/2+1)+'.';row.append(n);
    for(let j=i;j<i+2;j++){
      let entry=g.history[j],el=document.createElement(review&&entry?'button':'span');el.textContent=entry?.san||'';
      if(review&&entry){el.type='button';el.classList.toggle('current',review.ply===j+1);el.setAttribute('aria-label','Go to move '+(j+1)+', '+entry.san);el.onclick=()=>{stopReplay();seek(j+1);};}
      row.append(el);
    }list.append(row);
  }
  if(review){const active=list.querySelector('.current');if(active){const a=active.getBoundingClientRect(),b=list.getBoundingClientRect();if(a.top<b.top)list.scrollTop-=b.top-a.top;else if(a.bottom>b.bottom)list.scrollTop+=a.bottom-b.bottom;}}else list.scrollTop=list.scrollHeight;
}
function renderFlat(g,targets,last,check,entry){
  const board=$('squares'),focus=document.activeElement?.dataset?.square;board.replaceChildren();
  for(let d=0;d<64;d++){
    let i=flipped?63-d:d,p=g.state.board[i],b=document.createElement('button');b.type='button';b.dataset.square=i;b.className='square'+(((i%8)+(i>>3))%2?' dark':'')+(p?(color(p)==='w'?' white-piece':' black-piece')+' has-piece':'')+(!review&&selected===i?' selected':'')+(targets.includes(i)?' target':'')+(last.includes(i)?' last':'')+(check===i?' check':'');
    if(p){const symbol=document.createElement('span');symbol.className='piece-glyph';symbol.textContent=icons[p];b.append(symbol);}
    b.setAttribute('aria-label',square(i)+(p?', '+sideName(color(p)).toLowerCase()+' '+names[kind(p)]:', empty')+(targets.includes(i)?', legal destination':''));b.setAttribute('aria-pressed',String(!review&&selected===i));b.onclick=()=>selectSquare(i);
    if(d%8===7||d>=56){let coord=document.createElement('span');coord.className='coord';coord.textContent=square(i);coord.setAttribute('aria-hidden','true');b.append(coord);}board.append(b);
  }
  if(focus!==undefined)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
  if(entry&&!reduced())animateFlat(entry,board);
}
function animateFlat(entry,board){
  const {m,captured}=entry,get=i=>board.querySelector('[data-square="'+i+'"]');
  for(const [from,to] of [[m.from,m.to],...(m.castle?[m.castle]:[])]){
    const a=get(from)?.getBoundingClientRect(),b=get(to)?.getBoundingClientRect(),symbol=get(to)?.querySelector('.piece-glyph');
    if(a&&b&&symbol?.animate)symbol.animate([{transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale(1.08)'},{transform:'translate(0,0) scale(1)'}],{duration:MOVE_MS,easing:'cubic-bezier(.2,.8,.25,1)'});
  }
  if(captured){
    const cell=get(m.enPassant??m.to),rect=cell?.getBoundingClientRect(),base=board.getBoundingClientRect();if(!rect)return;
    const ghost=document.createElement('span');ghost.className='flat-ghost';ghost.textContent=icons[captured];ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{left:rect.left-base.left-board.clientLeft+'px',top:rect.top-base.top-board.clientTop+'px',width:rect.width+'px',height:rect.height+'px',fontSize:getComputedStyle(cell).fontSize,color:'var(--piece-'+(color(captured)==='w'?'white':'black')+')'});
    board.append(ghost);if(ghost.animate){const anim=ghost.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'translateY(-18px) scale(.12)'}],{duration:CAPTURE_MS-150,delay:150,fill:'both'});anim.finished.then(()=>ghost.remove()).catch(()=>ghost.remove());}else ghost.remove();
    const ring=document.createElement('span');ring.className='flat-capture-ring';ring.setAttribute('aria-hidden','true');cell.append(ring);
    if(ring.animate){const a=ring.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,offset:.25},{opacity:0,transform:'scale(1.25)'}],{duration:CAPTURE_MS-120,delay:120,fill:'both'});a.finished.then(()=>ring.remove()).catch(()=>ring.remove());}else ring.remove();
  }
}
function setFlat(value){
  flat=value;flatBoard.hidden=!flat;$('boardCanvas').hidden=flat;$('labels').hidden=flat;$('viewToggle').textContent=flat?'3D view':'2D view';$('viewToggle').setAttribute('aria-pressed',String(flat));
  updateControls();
  cancelVisuals();render();if(!flat)renderer?.request();
}
function orient(wantFlip,reset=false){
  if(wantFlip!==flipped){flipped=wantFlip;renderer?.flip();}
  const top=$(flipped?'whitePlayer':'blackPlayer'),bottom=$(flipped?'blackPlayer':'whitePlayer');$('stage').before(top);$('stage').after(bottom);if(reset)renderer?.reset();
}
function setTheme(id,save=true){
  themeId=Object.hasOwn(THEMES,id)?id:'classic';const theme=themeFor(themeId),style=document.documentElement.style,vars={'tile-light':theme.light,'tile-dark':theme.dark,'board-frame':theme.frame,'tile-selected':theme.selected,'tile-highlight':theme.accent,'piece-white':theme.white,'piece-black':theme.black,'stage-tint':theme.stage};
  for(const [key,value] of Object.entries(vars))style.setProperty('--'+key,'#'+value);
  renderer?.setTheme(themeId);
  for(const el of $('themes').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.theme===themeId));
  if(save)writeSaved(storage,KEYS.theme,themeId);
}
for(const [id,theme] of Object.entries(THEMES)){
  const button=document.createElement('button');button.className='theme-option';button.type='button';button.dataset.theme=id;const swatch=document.createElement('span');swatch.className='swatch';swatch.setAttribute('aria-hidden','true');swatch.style.setProperty('--swatch-light','#'+theme.light);swatch.style.setProperty('--swatch-dark','#'+theme.dark);
  for(let i=0;i<4;i++)swatch.append(document.createElement('i'));const title=document.createElement('span');title.textContent=theme.label;button.append(swatch,title);button.onclick=()=>setTheme(id);$('themes').append(button);
}
try{renderer=new Board3D($('boardCanvas'),$('labels'),selectSquare);}catch(e){console.warn(e);renderer=null;setFlat(true);$('viewToggle').disabled=true;$('viewToggle').textContent='2D only';toast('3D is unavailable. Playing in 2D.');}
$('boardCanvas').addEventListener('webglcontextlost',e=>{e.preventDefault();setFlat(true);$('viewToggle').disabled=true;$('viewToggle').textContent='2D only';toast('Graphics context lost. Playing in 2D.');});
$('viewToggle').onclick=()=>setFlat(!flat);
$('rotate').onclick=()=>{cancelVisuals();orient(!flipped);render();};$('topView').onclick=()=>renderer?.top();$('zoomOut').onclick=()=>renderer?.zoom(1.3);$('zoomIn').onclick=()=>renderer?.zoom(-1.3);$('resetView').onclick=()=>renderer?.reset();
updateControls();setTheme(themeId,false);orient(match.settings.mode==='computer'&&match.settings.human==='b',true);
function updateTimeInputs(){
  const v=$('timeControl').value,custom=v==='custom',timed=v!=='0';$('timeInputs').hidden=!timed;$('customTime').hidden=!custom;$('customMinutes').disabled=!custom;$('increment').disabled=!timed;
}
function openSetup(){
  const settings=match.settings;$('mode').value=settings.mode;$('difficulty').value=settings.level;$('humanSide').value=settings.human;$('computerConfig').hidden=settings.mode==='local';
  $('timeControl').value=[0,1,3,5,10,15,30].includes(settings.minutes)?String(settings.minutes):'custom';$('customMinutes').value=settings.minutes||10;$('increment').value=settings.increment;updateTimeInputs();setup.showModal();
}
$('newGame').onclick=openSetup;$('settings').onclick=openSetup;$('closeSetup').onclick=()=>setup.close();$('mode').onchange=()=>{$('computerConfig').hidden=$('mode').value==='local';};$('timeControl').onchange=updateTimeInputs;
$('setupForm').onsubmit=e=>{
  e.preventDefault();safeStop();cancelVisuals();closePromotion();
  const choice=$('timeControl').value,minutes=choice==='custom'?Number($('customMinutes').value):Number(choice),human=$('humanSide').value;
  showBoard();hasGame=true;
  match=new Match({mode:$('mode').value,level:$('difficulty').value,human:human==='random'?(Math.random()<.5?'w':'b'):human,minutes,increment:minutes?Number($('increment').value):0});
  selected=-1;match.start();orient(match.settings.mode==='computer'&&match.settings.human==='b',true);setup.close();persistActive();scheduleAI(false);render();
};
$('resumeClock').onclick=()=>{match.start();persistActive();scheduleAI(false);render();};
$('undo').onclick=()=>{
  if(review)return;safeStop();cancelVisuals();closePromotion();let wasPaused=match.paused;
  if(liveGame().history.length){match.undo();if(match.settings.mode==='computer'&&!turnIsHuman()&&liveGame().history.length)match.undo();}
  if(!wasPaused)match.start();selected=-1;persistActive();scheduleAI(false);render();
};

// The saved library stores independent snapshots and the active match separately.
function describeRecord(record,loaded){const result=loaded.result(),setting=loaded.settings,date=new Date(record.updated);return (setting.mode==='computer'?'Computer · '+levelName[setting.level]:'Local multiplayer')+' · '+timeSummary(setting)+' · '+record.moves.length+' moves · '+(result.over?(result.abandoned?'Game ended':result.winner?sideName(result.winner)+' won':'Draw'):'In progress')+' · '+(Number.isNaN(date.getTime())?'Saved':date.toLocaleDateString());}
function archiveList(){
  const list=$('savedMatches');list.replaceChildren();$('savedCount').textContent=saved.length+' saved';
  if(!saved.length&&!completed.length){const p=document.createElement('div');p.className='archive-empty';p.textContent='Finish or save a game to see it here.';list.append(p);return;}
  for(const record of [...completed,...saved]){
    const automatic=completed.includes(record);
    let loaded;try{loaded=restoreMatch(record);}catch{loaded=null;}
    const card=document.createElement('article');card.className='saved-match';const title=document.createElement('strong');title.textContent=record.name||'Saved match';card.append(title);
    const detail=document.createElement('p');detail.className='details';detail.textContent=loaded?describeRecord(record,loaded):'This saved record is damaged.';card.append(detail);
    const actions=document.createElement('div');actions.className='saved-match-actions';
    const button=(label,fn,disabled=false)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.disabled=disabled;b.onclick=fn;actions.append(b);return b;};
    if(!automatic)button('Open match',()=>{if(!loaded)return;if(!confirm('Replace the current match with this saved snapshot?'))return;closeReplay(false);safeStop();cancelVisuals();closePromotion();showBoard();hasGame=true;match=loaded;selected=-1;orient(match.settings.mode==='computer'&&match.settings.human==='b',true);archive.close();persistActive();render();},!loaded||!!review);
    button('Replay',()=>{
      if(!loaded)return;
      const fromHome=!home.hidden;
      archive.close();
      showBoard();
      beginReplay(record);
      review.fromHome=fromHome;
      toggleReplay();
    },!loaded||!record.moves?.length);
    const remove=button('Remove',()=>{if(!confirm('Remove this saved match from this device?'))return;const next=(automatic?completed:saved).filter(r=>r!==record);
      if(writeSaved(storage,automatic?historyKey:KEYS.archive,next)){
        if(automatic){completed=next;}
        else saved=next;
        archiveList();
      }else toast('Cannot update browser storage.');});remove.classList.add('remove');
    card.append(actions);list.append(card);
  }
}
function openArchive(focusSave=false){archiveList();$('saveForm').hidden=!!review;$('matchName').value='Match '+(saved.length+1);archive.showModal();if(focusSave)$('matchName').focus();}
$('saveMatch').onclick=()=>openArchive(true);$('openArchive').onclick=()=>openArchive();$('closeArchive').onclick=()=>archive.close();
$('saveForm').onsubmit=e=>{
  e.preventDefault();if(review)return;if(saved.length>=30){toast('Match library is full. Remove a saved match first.');return;}
  if(match.tick())expire();const name=$('matchName').value.trim();if(!name)return;
  const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2,8),record=match.record(name,id),next=[record,...saved];
  if(writeSaved(storage,KEYS.archive,next)){saved=next;archiveList();$('matchName').value='Match '+(saved.length+1);persistActive();render();toast('Match saved on this device.');}else toast('Browser storage is unavailable or full.');
};

// Replay is isolated from the live game, and the live clock pauses while reviewing.
function beginReplay(record){
  let full;try{full=restoreMatch(record);}catch{toast('This match cannot be replayed.');return;}
  const wasPaused=review?review.wasPaused:match.paused,oldFlip=review?review.oldFlip:flipped;
  if(review)closeReplay(false);safeStop();closePromotion();match.pause();selected=-1;cancelVisuals();persistActive();
  review={record,full,ply:0,position:replayPosition(record,0),wasPaused,oldFlip};orient(full.settings.mode==='computer'&&full.settings.human==='b',true);render();
}
function stopReplay(){clearInterval(replayTimer);replayTimer=null;if(review)updatePlaybackUI();}
function seek(ply,animate=false){
  if(!review)return;const n=Math.max(0,Math.min(review.record.moves.length,Number(ply)));if(!Number.isInteger(n))return;
  const forward=n===review.ply+1;cancelVisuals();review.ply=n;review.position=replayPosition(review.record,n);render(animate&&forward?review.position.game.history.at(-1):null);
  if(n===review.record.moves.length)stopReplay();
}
function updatePlaybackUI(){
  const {record,ply}=review,max=record.moves.length;$('replayTitle').textContent=record.name||'Current match';
  $('replayPosition').textContent=ply+' / '+max;$('replaySlider').max=max;$('replaySlider').value=ply;$('replaySlider').disabled=!max;
  $('replayFirst').disabled=$('replayPrev').disabled=ply===0;$('replayNext').disabled=$('replayLast').disabled=ply===max;$('replayPlay').disabled=!max;$('replayPlay').textContent=replayTimer?'Ⅱ Pause':'▶ Play';$('replayPlay').setAttribute('aria-label',replayTimer?'Pause replay':'Play replay');
}
function closeReplay(continueLive=true){
  if(!review)return;stopReplay();const wasPaused=review.wasPaused,oldFlip=review.oldFlip;review=null;cancelVisuals();selected=-1;orient(oldFlip,true);
  if(continueLive){if(!wasPaused)match.start();persistActive();scheduleAI(false);render();}
}
$('reviewCurrent').onclick=()=>{if(match.game.history.length)beginReplay(match.record('Current match'));};
$('exitReplay').onclick=()=>review?.fromHome?goHome():closeReplay();$('replayFirst').onclick=()=>{stopReplay();seek(0);};$('replayPrev').onclick=()=>{stopReplay();seek(review.ply-1);};$('replayNext').onclick=()=>{stopReplay();seek(review.ply+1,true);};$('replayLast').onclick=()=>{stopReplay();seek(review.record.moves.length);};
$('replaySlider').oninput=e=>{stopReplay();seek(Number(e.target.value));};
$('mateClose').onclick=()=>{
  dismissedGame=displayedGame();
  $('mateDialog').hidden=true;
  $('viewToggle').focus({preventScroll:true});
};
$('mateExit').onclick=goHome;
$('mateNew').onclick=openSetup;
$('mateReplay').onclick=()=>{
  beginReplay(match.record('Current match'));
  if(review){toggleReplay();$('replayPlay').focus({preventScroll:true});}
};
$('replayPlay').onclick=toggleReplay;
function toggleReplay(){
  if(!review)return;if(replayTimer){stopReplay();return;}if(review.ply===review.record.moves.length)seek(0);
  replayTimer=setInterval(()=>seek(review.ply+1,true),850);updatePlaybackUI();
};
function pgn(){
  const g=review?review.full.game:liveGame(),result=review?review.full.result():match.result(),settings=displayedSettings(),end=result.over&&!result.abandoned?(result.winner==='w'?'1-0':result.winner==='b'?'0-1':'1/2-1/2'):'*',moves=[];
  for(let i=0;i<g.history.length;i++){if(i%2===0)moves.push((i/2+1)+'.');moves.push(g.history[i].san);}
  return '[Event "3D Chess"]\n[Site "Browser"]\n[Date "'+new Date(review?review.full.created:match.created).toISOString().slice(0,10).replaceAll('-','.')+'"]\n[Round "1"]\n[White "'+(settings.mode==='computer'&&settings.human==='b'?'Computer':'Player')+'"]\n[Black "'+(settings.mode==='computer'&&settings.human==='w'?'Computer':'Player')+'"]\n[Result "'+end+'"]\n\n'+moves.join(' ')+' '+end;
}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(pgn());toast('PGN copied.');}catch{const t=document.createElement('textarea');t.value=pgn();document.body.append(t);t.select();let ok=document.execCommand('copy');t.remove();toast(ok?'PGN copied.':'Clipboard unavailable.');}};
setInterval(tick,200);
window.addEventListener('pagehide',()=>persistActive());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistActive();else tick();});
const home=$('home'),levels=$('levels');
let preferred=loadSaved(storage,'chess.level','medium');
if(!Object.hasOwn(levelName,preferred))preferred='medium';
function updateLevel(){
  $('changeLevel').textContent=levelName[preferred]+' ▾';
  $('levelSummaryHome').textContent='Single player';
  for(const button of levels.querySelectorAll('[data-level]')){
    button.setAttribute('aria-pressed',String(button.dataset.level===preferred));
    button.onclick=()=>{
      preferred=button.dataset.level;
      writeSaved(storage,'chess.level',preferred);
      updateLevel();
      levels.close();
    };
  }
}
function showBoard(){
  home.hidden=true;
  $('boardNav').hidden=$('play').hidden=false;
  window.scrollTo(0,0);
  renderer?.request();
}
function goHome(){
  if(review)closeReplay(false);
  safeStop();
  cancelVisuals();
  selected=-1;
  match.pause();
  if(hasGame)persistActive(!!match.flag&&!home.hidden);
  $('boardNav').hidden=$('play').hidden=true;
  home.hidden=false;
  $('continueGame').hidden=!hasGame||match.result().over;
  updateLevel();
  window.scrollTo(0,0);
}
$('goHome').onclick=goHome;
$('continueGame').onclick=()=>{showBoard();$('resumeClock').onclick();};
$('changeLevel').onclick=()=>levels.showModal();
function chooseOpponent(mode){
  openSetup();
  $('mode').value=mode;
  $('mode').onchange();
  $('difficulty').value=preferred;
}
$('computerGame').onclick=()=>chooseOpponent('computer');
$('partnerGame').onclick=()=>chooseOpponent('local');
$('historyGame').onclick=()=>{
  openArchive();
  $('saveForm').hidden=!hasGame;
};
const lessons=[
  ['Your first move','♙ → e4','White moves first. Tap the pawn in front of your king on e2, then tap the highlighted e4 square. Black moves next. Use 2D view for a straight overhead board.'],
  ['Pawns and captures','♙ ♟','A pawn moves forward one empty square, or two from its starting square if both are clear. It captures one square diagonally forward. Reach the far end to promote it.'],
  ['Straight and diagonal','♖ ♗ ♕','Rooks travel along rows and columns. Bishops travel diagonally. Queens do both. Stop before a friendly piece or land on an opponent’s piece to capture it.'],
  ['Jump with a knight','♘','Move two squares in one direction and one to the side. Knights can jump over pieces. After e4 and …e5, try moving the knight from g1 to f3 to attack Black’s pawn.'],
  ['Protect your king','♔ ♚','Kings move one square in any direction, never into danger. In check, move the king, capture the attacker or block the attack. Checkmate means no legal escape. With no legal move and no check, the game is a draw.'],
  ['Try a game','♟ ♞ ♝','Start with a center pawn, bring out your knights and bishops, and look for threats before each move. Try an untimed game as White against the Beginner computer.']
];
let step=0;
function teach(){
  const [title,symbol,text]=lessons[step];
  $('step').textContent='LESSON '+(step+1)+' / '+lessons.length;
  $('lessonTitle').textContent=title;
  $('diagram').textContent=symbol;
  $('instruction').textContent=text;
  $('backStep').disabled=step===0;
  $('nextStep').textContent=step===lessons.length-1?'Practice':'Next';
}
$('learn').onclick=()=>{step=0;teach();$('lesson').showModal();};
$('leaveLesson').onclick=()=>$('lesson').close();
$('backStep').onclick=()=>{step--;teach();};
$('nextStep').onclick=()=>{
  if(step<lessons.length-1){step++;teach();return;}
  $('lesson').close();
  chooseOpponent('computer');
  $('difficulty').value='easy';
  $('humanSide').value='w';
  $('timeControl').value='0';
  updateTimeInputs();
};
goHome();
levels.showModal();
