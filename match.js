// Match orchestration and persistence are independent of the UI and renderer.
import { Game, enemy, color } from './engine.js';
export const DEFAULT_SETTINGS = Object.freeze({mode:'computer',level:'medium',human:'w',minutes:0,increment:0});
export function normalizeSettings(s={}){
  function int(v,low,high,fallback){const n=Number(v);return Number.isInteger(n)&&n>=low&&n<=high?n:fallback;}
  return {mode:s.mode==='local'?'local':'computer',level:['easy','medium','hard'].includes(s.level)?s.level:'medium',human:s.human==='b'?'b':'w',minutes:int(s.minutes,0,180,0),increment:int(s.increment,0,60,0)};
}
export class Clock {
  constructor(settings=DEFAULT_SETTINGS,now=Date.now){
    this.now=now;this.timed=settings.minutes>0;this.increment=settings.increment*1000;
    this.remaining={w:settings.minutes*60000,b:settings.minutes*60000};this.running=null;this.anchor=now();
  }
  sync(now=this.now()){
    if(!this.timed||!this.running)return null;
    const side=this.running,at=Math.max(this.anchor,now);
    this.remaining[side]=Math.max(0,this.remaining[side]-(at-this.anchor));this.anchor=at;
    if(this.remaining[side]===0){this.running=null;return side;}
    return null;
  }
  start(side,now=this.now()){if(this.timed&&this.remaining[side]>0){this.running=side;this.anchor=now;}}
  pause(now=this.now()){const flag=this.sync(now);this.running=null;return flag;}
  advance(side,next,now=this.now()){
    if(!this.timed)return;
    this.remaining[side]+=this.increment;this.start(next,now);
  }
  snapshot(){return {w:this.remaining.w,b:this.remaining.b};}
  restore(times){this.running=null;this.remaining={w:times.w,b:times.b};this.anchor=this.now();}
}
export function formatClock(ms){
  const seconds=Math.ceil(Math.max(0,ms)/1000),m=Math.floor(seconds/60),s=seconds%60;
  return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
export function timeResult(state,flag){
  const opponent=enemy(flag);
  // A bare king can never deliver mate, regardless of the other player's pieces.
  const canMate=state.board.some(p=>color(p)===opponent&&p.toLowerCase()!=='k');
  return {over:true,winner:canMate?opponent:undefined,reason:canMate?((flag==='w'?'White':'Black')+' ran out of time'):'Time expired; no mating material'};
}
function manualResult(action,settings,turn){
  if(action==='end')return {over:true,reason:'Ended without a result',abandoned:true};
  const loser=settings.mode==='computer'?settings.human:turn;
  return {over:true,winner:enemy(loser),reason:(loser==='w'?'White':'Black')+' forfeited'};
}

export class Match {
  constructor(settings=DEFAULT_SETTINGS,now=Date.now){
    this.settings=normalizeSettings(settings);this.game=new Game();this.clock=new Clock(this.settings,now);
    this.snapshots=[this.clock.snapshot()];this.flag=null;this.paused=false;this.created=now();
  }
  finish(action){
    if(!['forfeit','end'].includes(action)||this.result().over)return false;
    this.pause();
    if(this.flag)return false;
    this.ending=action;
    return true;
  }
  result(){
    if(this.ending)return manualResult(this.ending,this.settings,this.game.state.turn);
    return this.flag?timeResult(this.game.state,this.flag):this.game.result();}
  tick(){
    if(this.ending||this.flag||this.paused||this.game.result().over)return false;
    const flag=this.clock.sync();if(flag){this.flag=flag;return true;}return false;
  }
  start(){
    this.paused=false;if(!this.result().over)this.clock.start(this.game.state.turn);
  }
  pause(){this.tick();const flag=this.clock.pause();if(flag&&!this.flag&&!this.game.result().over)this.flag=flag;this.paused=true;}
  move(from,to,promotion='q'){
    this.tick();if(this.paused||this.result().over)return false;
    const side=this.game.state.turn;
    // Use one timestamp for the move so elapsed time is charged exactly once.
    const at=this.clock.now(),flag=this.clock.sync(at);if(flag){this.flag=flag;return false;}
    if(!this.game.move(from,to,promotion))return false;
    this.clock.advance(side,this.game.state.turn,at);if(this.result().over)this.clock.pause(at);
    this.snapshots.push(this.clock.snapshot());return true;
  }
  undo(){
    if(this.ending||!this.game.history.length)return false;
    this.clock.pause();this.flag=null;this.game.undo();this.snapshots.pop();this.clock.restore(this.snapshots.at(-1));return true;
  }
  record(name='',id=''){
    this.tick();
    return {version:1,id,name:String(name).slice(0,60),created:this.created,updated:this.clock.now(),settings:{...this.settings},moves:this.game.history.map(h=>({from:h.m.from,to:h.m.to,promotion:h.m.promotion||undefined})),snapshots:this.snapshots.map(s=>({...s})),clock:this.clock.snapshot(),flag:this.flag,ending:this.ending};
  }
}
function validTimes(s){return s&&['w','b'].every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<=86400000*7);}
export function restoreMatch(record,now=Date.now){
  if(!record||record.version!==1||!Array.isArray(record.moves)||record.moves.length>10000||!Array.isArray(record.snapshots)||record.snapshots.length!==record.moves.length+1||!record.snapshots.every(validTimes)||!validTimes(record.clock))throw Error('Invalid saved match');
  const m=new Match(record.settings,now);
  for(const move of record.moves){
    if(!move||!Number.isInteger(move.from)||!Number.isInteger(move.to)||move.from<0||move.from>63||move.to<0||move.to>63||!m.game.move(move.from,move.to,move.promotion||'q'))throw Error('Invalid saved move');
  }
  const flag=record.flag;
  if(flag!==null&&flag!==undefined&&(!['w','b'].includes(flag)||flag!==m.game.state.turn||record.clock[flag]!==0||!m.clock.timed||m.game.result().over))throw Error('Invalid saved result');
  if(record.ending!==undefined){
    if(!['forfeit','end'].includes(record.ending)||flag||m.game.result().over)throw Error('Invalid ending');
    m.ending=record.ending;
  }
  m.snapshots=record.snapshots.map(s=>({...s}));m.clock.restore(record.clock);m.flag=flag||null;m.created=Number.isFinite(record.created)?record.created:now();m.paused=!m.result().over;return m;
}
// Replay rebuilds a position from recorded, validated moves. It never edits a live match.
export function replayPosition(record,ply){
  if(!Number.isInteger(ply)||ply<0||ply>record.moves.length)throw Error('Invalid playback position');
  const game=new Game();for(const move of record.moves.slice(0,ply))if(!game.move(move.from,move.to,move.promotion||'q'))throw Error('Invalid playback move');
  return {game,clock:ply===record.moves.length?{...record.clock}:{...record.snapshots[ply]},result:ply===record.moves.length&&record.ending?manualResult(record.ending,record.settings,game.state.turn):ply===record.moves.length&&record.flag?timeResult(game.state,record.flag):game.result()};
}
export const KEYS={archive:'ivory-chess.archive.v1',active:'ivory-chess.active.v1',theme:'ivory-chess.theme.v1'};
export function loadSaved(storage,key,fallback){try{const raw=storage.getItem(key);return raw?JSON.parse(raw):fallback;}catch{return fallback;}}
export function writeSaved(storage,key,value){try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
