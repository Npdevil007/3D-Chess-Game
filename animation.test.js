import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,index} from './engine.js';
import {transitionFor,frameFor,MOVE_MS,CAPTURE_MS} from './animation.js';
import {THEMES,themeFor} from './themes.js';
const move=(g,s)=>{assert.ok(g.move(index(s.slice(0,2)),index(s.slice(2,4)),s[4]));return g.history.at(-1);};
test('moving piece uses interpolated coordinates without mutating board',()=>{
  const g=new Game(),entry=move(g,'e2e4'),t=transitionFor(entry,0),mid=frameFor(t,175).poses.get(index('e4'));
  assert.equal(mid.x,.5);assert.equal(mid.z,1.5);assert.ok(mid.y>0);assert.equal(g.state.board[index('e4')],'P');assert.equal(frameFor(t,MOVE_MS),null);
});
test('captures and castling animate correct squares, including en passant',()=>{
  const g=new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'),castle=transitionFor(move(g,'e1g1'),0);
  assert.equal(castle.paths.length,2);assert.equal(castle.paths[1].to,index('f1'));
  const ep=new Game();for(const m of ['e2e4','a7a6','e4e5','d7d5'])move(ep,m);const t=transitionFor(move(ep,'e5d6'),0);
  assert.equal(t.capture.square,index('d5'));assert.equal(t.capture.piece,'p');assert.ok(frameFor(t,400).capture.progress>0);assert.equal(frameFor(t,CAPTURE_MS),null);
});
test('all board themes have complete colour keys',()=>{
  const keys=Object.keys(THEMES.classic);for(const [id,t] of Object.entries(THEMES)){assert.deepEqual(Object.keys(t),keys);for(const k of keys.filter(k=>!['label','grain'].includes(k)))assert.match(t[k],/^[0-9a-f]{6}$/);assert.equal(themeFor(id),t);}assert.equal(themeFor('invalid'),THEMES.classic);
});
