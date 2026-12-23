import test from 'node:test';
import assert from 'node:assert/strict';
import {Board3D} from './renderer.js';
import {parse,index} from './engine.js';
test('procedural meshes, camera projection, tile picking and rotation',()=>{
  let draws=0,buffers=0,viewWidth=800,viewHeight=620;
  const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,ARRAY_BUFFER:5,STATIC_DRAW:6,DEPTH_TEST:7,BLEND:8,SRC_ALPHA:9,ONE_MINUS_SRC_ALPHA:10,FLOAT:11,TRIANGLES:12,COLOR_BUFFER_BIT:1,DEPTH_BUFFER_BIT:2,
    createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>({}),
    bufferData(t,v){assert.ok(v.length>0);assert.ok(v.length%6===0);assert.ok(v.every(Number.isFinite));buffers++;},
    uniformMatrix4fv(l,t,v){assert.equal(v.length,16);assert.ok(v.every(Number.isFinite));},drawArrays(t,start,count){assert.ok(count>0);draws++;}};
  for(let method of ['shaderSource','compileShader','attachShader','linkProgram','useProgram','enable','blendFunc','bindBuffer','enableVertexAttribArray','vertexAttribPointer','uniform3fv','uniform1f','viewport','clearColor','clear'])gl[method]=()=>{};
  const rect=()=>({left:0,top:0,width:viewWidth,height:viewHeight});
  const canvas={getContext:()=>gl,getBoundingClientRect:rect,addEventListener(){},style:{}};
  globalThis.ResizeObserver=class{observe(){}};
  globalThis.requestAnimationFrame=()=>1;
  globalThis.devicePixelRatio=1;
  const board=new Board3D(canvas,null,()=>{});board.board=parse().board;board.render();
  assert.ok(buffers>=10);assert.ok(draws>100);
  const click=(p)=>{let [x,y]=board.project(p);return board.pick((x+1)*viewWidth/2,(1-y)*viewHeight/2);};
  assert.equal(click([.5,.7,2.5]),index('e2'));
  assert.equal(click([.5,.06,.5]),index('e4'));
  board.flip();board.render();
  assert.equal(click([.5,.06,.5]),index('e4'));
  // Top-down view has all square centers visible across a narrow display.
  viewWidth=360;viewHeight=420;board.top();board.render();
  for(let r=2;r<=5;r++)for(let c=0;c<8;c++){let p=[c-3.5,.06,r-3.5],xy=board.project(p);assert.ok(xy.every(x=>Math.abs(x)<1));assert.equal(click(p),r*8+c);}
});
test('software 3D mode renders projected triangles without WebGL',()=>{
  let count=0;
  const ctx={clearRect(){},beginPath(){},moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},closePath(){},fill(){count++;},stroke(){}};
  const canvas={getContext:t=>t==='2d'?ctx:null,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),addEventListener(){},style:{}};
  globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.devicePixelRatio=1;
  const board=new Board3D(canvas,null,()=>{});assert.equal(board.software,true);board.board=parse().board;board.render();assert.ok(count>2000);
  let [x,y]=board.project([.5,.7,2.5]);assert.equal(board.pick((x+1)*400,(1-y)*300),index('e2'));
});
