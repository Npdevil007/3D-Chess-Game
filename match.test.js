import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,Clock,formatClock,restoreMatch,replayPosition,loadSaved,writeSaved,DEFAULT_SETTINGS,timeResult} from './match.js';
import {index,parse,fen} from './engine.js';
const move=(m,s)=>m.move(index(s.slice(0,2)),index(s.slice(2,4)),s[4]);
test('clock charges active color, adds increment and switches',()=>{
  let now=0;const m=new Match({...DEFAULT_SETTINGS,minutes:3,increment:2},()=>now);
  m.start();now=5300;assert.ok(move(m,'e2e4'));assert.equal(m.clock.remaining.w,176700);assert.equal(m.clock.remaining.b,180000);
  now=8100;assert.ok(move(m,'e7e5'));assert.equal(m.clock.remaining.b,179200);assert.equal(m.clock.running,'w');
});
test('expiry blocks a late move, including while backgrounded',()=>{
  let now=0;const m=new Match({minutes:1},()=>now);m.start();now=60001;assert.equal(move(m,'e2e4'),false);
  assert.equal(m.result().winner,'b');assert.equal(m.clock.remaining.w,0);assert.equal(m.game.history.length,0);
});
test('pause/resume and untimed play',()=>{
  let now=0;const m=new Match({minutes:5},()=>now);m.start();now=2000;m.pause();now=9000;m.start();now=10000;m.tick();assert.equal(m.clock.remaining.w,297000);
  const u=new Match({},()=>now);u.start();now+=10000000;assert.ok(move(u,'e2e4'));assert.equal(u.flag,null);
});
test('undo restores time snapshot and turn',()=>{
  let now=0;const m=new Match({minutes:2,increment:1},()=>now);m.start();now=3000;move(m,'e2e4');now=6000;move(m,'e7e5');m.undo();
  assert.deepEqual(m.clock.snapshot(),{w:118000,b:120000});assert.equal(m.game.state.turn,'b');assert.equal(m.snapshots.length,2);
});
test('save roundtrip, resume clock and replay do not edit live state',()=>{
  let now=0;const m=new Match({minutes:5,increment:3},()=>now);m.start();now=1000;move(m,'e2e4');now=2200;move(m,'e7e5');now=3900;
  const rec=m.record('Test','id'),loaded=restoreMatch(JSON.parse(JSON.stringify(rec)),()=>now);
  assert.equal(fen(loaded.game.state),fen(m.game.state));assert.deepEqual(loaded.clock.snapshot(),rec.clock);assert.equal(loaded.paused,true);assert.equal(loaded.clock.running,null);
  const old=fen(loaded.game.state);assert.equal(replayPosition(rec,0).game.history.length,0);assert.equal(replayPosition(rec,1).game.history[0].san,'e4');assert.equal(fen(loaded.game.state),old);
  now=120000;loaded.start();now+=500;loaded.tick();assert.equal(loaded.clock.remaining.w,rec.clock.w-500);
});
test('reject corrupted records and handle storage failures',()=>{
  const m=new Match();m.start();move(m,'e2e4');const rec=m.record();rec.moves[0].to=0;assert.throws(()=>restoreMatch(rec));
  assert.equal(loadSaved({getItem(){throw Error()}},'key',[]).length,0);assert.equal(writeSaved({setItem(){throw Error()}},'key',{}),false);
});
test('clock display, bare king timeout and timeout record',()=>{
  assert.equal(formatClock(59999),'01:00');assert.equal(formatClock(1),'00:01');assert.equal(formatClock(0),'00:00');
  assert.equal(timeResult(parse('7k/8/8/8/8/8/4R3/4K3 w - - 0 1'),'w').winner,undefined);
  let now=0;const m=new Match({minutes:1},()=>now);m.start();now=60000;m.tick();
  assert.equal(restoreMatch(m.record(),()=>now).result().winner,'b');
});

for(const [winner,line] of [
  ['b','f2f3 e7e5 g2g4 d8h4'],
  ['w','e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7']
]){
  test(winner+' checkmate stops play and survives save and replay',()=>{
    const m=new Match({mode:'local',minutes:3},()=>0);
    m.start();
    for(const step of line.split(' '))assert.ok(move(m,step));
    const result={over:true,winner,reason:'Checkmate'};
    assert.deepEqual(m.result(),result);
    assert.equal(m.clock.running,null);
    assert.equal(move(m,winner==='w'?'a7a6':'a2a3'),false);
    const record=m.record();
    assert.deepEqual(restoreMatch(record).result(),result);
    assert.deepEqual(replayPosition(record,record.moves.length).result,result);
    m.undo();
    assert.equal(m.result().over,false);
  });
}

for(const action of ['forfeit','end']){
  test(action+' stops the clock, blocks play and persists through replay',()=>{
    const m=new Match({mode:'local',minutes:3},()=>0);
    m.start();
    move(m,'e2e4');
    assert.ok(m.finish(action));
    assert.equal(m.clock.running,null);
    assert.equal(m.result().winner,action==='forfeit'?'w':undefined);
    assert.equal(m.result().over,true);
    assert.equal(move(m,'e7e5'),false);
    assert.equal(m.undo(),false);
    const record=m.record();
    assert.deepEqual(restoreMatch(record).result(),m.result());
    assert.deepEqual(replayPosition(record,1).result,m.result());
    assert.equal(replayPosition(record,0).result.over,false);
  });
}
test('human can forfeit during the computer turn',()=>{
  const m=new Match({mode:'computer',human:'b'});
  m.finish('forfeit');
  assert.equal(m.result().winner,'w');
});
