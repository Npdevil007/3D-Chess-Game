import {themeFor} from './themes.js';
import {transitionFor,frameFor} from './animation.js';
// A small WebGL renderer: procedural solid meshes, lighting and orbit camera.
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const scale=(a,s)=>a.map(x=>x*s), add=(a,b)=>a.map((x,i)=>x+b[i]);
const mul=(a,b)=>{let m=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];return m;};
function view(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function perspective(fov,aspect){let f=1/Math.tan(fov/2),near=.1,far=80;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);}
function model(x,y,z,sx,sy,sz,rot=0){let c=Math.cos(rot),s=Math.sin(rot);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1]);}
const vShader=`attribute vec3 position, normal; uniform mat4 vp, model; varying vec3 p,n; void main(){vec4 w=model*vec4(position,1.);p=w.xyz;vec3 a=model[0].xyz,b=model[1].xyz,c=model[2].xyz;n=normalize(a*normal.x/dot(a,a)+b*normal.y/dot(b,b)+c*normal.z/dot(c,c));gl_Position=vp*w;}`;
const fShader=`precision mediump float; uniform vec3 tint, eye; uniform float shine, alpha, textureType;varying vec3 p,n;void main(){vec3 N=normalize(n);vec3 L=normalize(vec3(-4.,8.,5.));vec3 V=normalize(eye-p);vec3 H=normalize(L+V);float diff=max(0.,dot(N,L));float rim=pow(1.-max(0.,dot(N,V)),3.);float spec=pow(max(0.,dot(N,H)),32.)*shine;float grain=sin(p.x*42.+sin(p.z*4.)*2.+sin(p.z*37.)*.15)*.025*textureType;vec3 col=tint*(.48+.57*diff+grain)+vec3(1.,.87,.69)*spec+vec3(.16,.24,.32)*rim*shine*.55;gl_FragColor=vec4(col,alpha);}`;
function cube(){let v=[];const faces=[[[1,0,0],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]], [[-1,0,0],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]],[[0,1,0],[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]],[[0,-1,0],[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]],[[0,0,1],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]],[[0,0,-1],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]];for(let [n,...p] of faces)for(let i of [0,1,2,0,2,3])v.push(...p[i],...n);return v;}
function lathe(profile,steps=28){let v=[];function vertex(j,a){const [r,y]=profile[j],before=profile[Math.max(0,j-1)],after=profile[Math.min(profile.length-1,j+1)];let dy=after[1]-before[1],dr=after[0]-before[0];const n=norm([dy*Math.cos(a),-dr,dy*Math.sin(a)]);return [r*Math.cos(a),y,r*Math.sin(a),...n];}
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<steps;i++){let a=i/steps*Math.PI*2,b=(i+1)/steps*Math.PI*2;let p=vertex(j,a),q=vertex(j,b),r=vertex(j+1,b),s=vertex(j+1,a);v.push(...p,...s,...r,...p,...r,...q);}return v;}
const base=[[0,0],[.28,0],[.32,.035],[.32,.09],[.29,.13],[.25,.16],[.25,.20],[.29,.225],[.27,.26],[.18,.29]];
// Revolve a stepped plinth, tapered stem and circular head profile.
const pawn=[...base,[.145,.35],[.105,.46],[.10,.54],[.185,.575],[.20,.61],[.18,.64],[.11,.66],
  ...Array.from({length:11},(_,i)=>{
    const angle=-1.05+i*(Math.PI/2+1.05)/10;
    return [.218*Math.cos(angle),.85+.218*Math.sin(angle)];
  })];
const rook=[...base,[.21,.36],[.20,.75],[.27,.80],[.28,.86],[.28,1.08],[.20,1.08],[.20,1.0],[0,1.0]];
const bishop=[...base,[.13,.42],[.10,.79],[.20,.84],[.23,.90],[.17,.96],[.16,1.02],[.21,1.10],[.20,1.16],[.11,1.28],[.04,1.34],[.075,1.38],[.05,1.43],[0,1.45]];
const queen=[...base,[.13,.45],[.10,.91],[.22,1.01],[.23,1.07],[.17,1.11],[.16,1.16],[.27,1.34],[.23,1.4],[.15,1.42],[.09,1.36],[.08,1.40],[.12,1.46],[.10,1.54],[0,1.57]];
const king=[...base,[.14,.47],[.11,.97],[.23,1.04],[.24,1.09],[.16,1.14],[.19,1.21],[.21,1.3],[.14,1.4],[.08,1.43],[0,1.43]];
const knightBase=[...base,[.20,.34],[.19,.45],[0,.45]];
function horse(){
  // Extruded, hand-designed horse silhouette. X is width, forward is local Z.
  const poly=[[-.22,.38],[.25,.38],[.25,.56],[.12,.73],[.08,.89],[.28,.97],[.31,1.08],[.24,1.14],[.05,1.31],[.03,1.47],[-.08,1.37],[-.15,1.43],[-.19,1.29],[-.30,1.11],[-.33,.91],[-.31,.67]];
  let verts=[],ids=poly.map((_,i)=>i);
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let area=poly.reduce((a,p,i)=>a+p[0]*poly[(i+1)%poly.length][1]-p[1]*poly[(i+1)%poly.length][0],0);
  if(area<0)ids.reverse();let tris=[];
  while(ids.length>3){let found=false;for(let i=0;i<ids.length;i++){let a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];if(orient(poly[a],poly[b],poly[c])<=0)continue;if(ids.some(j=>j!==a&&j!==b&&j!==c&&orient(poly[a],poly[b],poly[j])>=0&&orient(poly[b],poly[c],poly[j])>=0&&orient(poly[c],poly[a],poly[j])>=0))continue;tris.push([a,b,c]);ids.splice(i,1);found=true;break;}if(!found)break;}if(ids.length===3)tris.push(ids);
  const point=(i,x)=>[x,poly[i][1],poly[i][0]];
  for(let side of [-1,1])for(let tri of tris)for(let i of tri)verts.push(...point(i,side*.14),side,0,0);
  for(let i=0;i<poly.length;i++){let j=(i+1)%poly.length,d=sub([0,poly[j][1],poly[j][0]],[0,poly[i][1],poly[i][0]]),n=norm([0,-d[2],d[1]]);let a=point(i,-.14),b=point(j,-.14),c=point(j,.14),e=point(i,.14);for(let p of [a,b,c,a,c,e])verts.push(...p,...n);}
  return verts;
}
const rgb=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
const HEIGHT={p:1.068,r:1.24,n:1.47,b:1.45,q:1.65,k:1.72};
export class Board3D{
  constructor(canvas,labels,choose){this.canvas=canvas;this.labels=labels;this.choose=choose;this.az=0;this.elev=1.09;this.distance=14.8;this.fov=.67;this.board=[];this.selected=-1;this.targets=[];this.last=[];this.check=-1;this.hover=-1;this.flipped=false;this.theme=themeFor('classic');this.transition=null;
    const gl=canvas.getContext('webgl',{antialias:true,alpha:true,powerPreference:'low-power'});this.gl=gl;this.software=!gl;
    if(gl){
      const shader=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
      let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vShader));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fShader));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);this.prog=prog;
      this.a=Object.fromEntries(['position','normal'].map(k=>[k,gl.getAttribLocation(prog,k)]));this.u=Object.fromEntries(['vp','model','tint','eye','shine','alpha','textureType'].map(k=>[k,gl.getUniformLocation(prog,k)]));
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    }else{this.ctx=canvas.getContext('2d',{alpha:true});if(!this.ctx)throw Error('3D rendering unavailable');}
    const detail=this.software?12:28, round=this.software?18:40;
    this.meshes={};for(let [k,v] of Object.entries({box:cube(),p:lathe(pawn,detail),r:lathe(rook,detail),b:lathe(bishop,detail),q:lathe(queen,detail),k:lathe(king,detail),n:lathe(knightBase,detail),horse:horse(),disk:lathe([[0,0],[.5,0],[.5,.015],[0,.015]],round),ring:lathe([[.40,0],[.50,0],[.50,.015],[.40,.015],[.40,0]],round),ball:lathe([[0,0],[.07,.03],[.09,.09],[.07,.15],[0,.18]],this.software?8:16)})){
      if(gl){let buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);this.meshes[k]={buffer,count:v.length/6};}
      else{this.meshes[k]=new Float32Array(v);}
    }
    this.events();this.observer=new ResizeObserver(()=>this.request());this.observer.observe(canvas);this.request();
  }
  events(){let drag=null;const c=this.canvas;
    c.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,az:this.az,elev:this.elev,moved:false};c.setPointerCapture(e.pointerId);});
    c.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId){let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)drag.moved=true;if(drag.moved&&!this.locked){this.az=drag.az-dx*.008;this.elev=Math.max(.35,Math.min(1.52,drag.elev+dy*.007));c.style.cursor='grabbing';this.request();}}else if(e.pointerType==='mouse'){let i=this.pick(e.clientX,e.clientY);if(i!==this.hover){this.hover=i;this.request();}}});
    c.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){if(!drag.moved&&e.button===0){const i=this.pick(e.clientX,e.clientY);if(i>=0)this.choose(i);}drag=null;c.style.cursor=this.locked?'pointer':'grab';}});
    c.addEventListener('pointercancel',()=>{drag=null;c.style.cursor=this.locked?'pointer':'grab';});c.addEventListener('pointerleave',()=>{this.hover=-1;this.request();});
    c.addEventListener('wheel',e=>{if(this.locked)return;e.preventDefault();this.zoom(e.deltaY*.012);},{passive:false});c.addEventListener('contextmenu',e=>e.preventDefault());
  }
  setLocked(value){
    this.locked=value;
    this.canvas.style.cursor=value?'pointer':'grab';
    this.canvas.style.touchAction=value?'pan-y':'none';
  }
  zoom(delta){this.distance=Math.max(10,Math.min(22,this.distance+delta));this.request();}
  flip(){this.az+=Math.PI;this.flipped=!this.flipped;this.request();}
  reset(){this.az=this.flipped?Math.PI:0;this.elev=1.09;this.distance=14.8;this.request();}
  top(){this.elev=1.52;this.request();}
  update(data){Object.assign(this,data);this.request();}
  setTheme(id){this.theme=themeFor(id);this.request();}
  animate(entry){this.transition=transitionFor(entry,performance.now());this.request();}
  cancelAnimation(){this.transition=null;this.request();}
  request(){if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render();});}
  draw(k,x,y,z,sx,sy,sz,rot,tint,shine=0,alpha=1,grain=0){
    if(this.software){this.softwareDraw(k,x,y,z,sx,sy,sz,rot,tint,shine,alpha);return;}
    const {gl,a,u}=this,m=this.meshes[k];gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.enableVertexAttribArray(a.position);gl.enableVertexAttribArray(a.normal);gl.vertexAttribPointer(a.position,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(a.normal,3,gl.FLOAT,false,24,12);
    gl.uniformMatrix4fv(u.model,false,model(x,y,z,sx,sy,sz,rot));gl.uniform3fv(u.tint,tint);gl.uniform1f(u.shine,shine);gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.textureType,grain);gl.drawArrays(gl.TRIANGLES,0,m.count);
  }
  render(){const {canvas:c,gl}=this;const rect=c.getBoundingClientRect();if(rect.width<2||rect.height<2)return;let ratio=Math.min(devicePixelRatio||1,this.software?1.25:1.7),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}if(gl){gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.prog);}else{this.ctx.clearRect(0,0,w,h);this.triangles=[];this.layer=0;}
    const aspect=w/h,fit=Math.max(1,1.18/aspect),d=this.distance*fit;this.eye=[Math.sin(this.az)*Math.cos(this.elev)*d,Math.sin(this.elev)*d+.3,Math.cos(this.az)*Math.cos(this.elev)*d];this.target=[0,.3,0];this.forward=norm(sub(this.target,this.eye));this.right=norm(cross(this.forward,[0,1,0]));this.up=cross(this.right,this.forward);this.aspect=aspect;this.vp=mul(perspective(this.fov,aspect),view(this.eye,this.target));
    if(gl){gl.uniformMatrix4fv(this.u.vp,false,this.vp);gl.uniform3fv(this.u.eye,this.eye);}
    const theme=this.theme,frame=frameFor(this.transition,performance.now());
    if(!frame)this.transition=null;
    let box=(...a)=>this.draw('box',...a);
    box(0,-.35,0,8.8,.55,8.8,0,rgb(theme.base),.12,1,theme.grain);
    box(0,-.12,0,8.61,.12,8.61,0,rgb(theme.trim),.28,1,theme.grain);
    box(0,-.057,0,8.42,.12,8.42,0,rgb(theme.frame),.12,1,theme.grain);
    box(0,-.60,0,8.50,.13,8.50,0,rgb(theme.foot),.08);
    for(let i=0;i<64;i++){const x=i%8-3.5,z=(i>>3)-3.5,light=((i%8)+(i>>3))%2===0;let tile=light?theme.light:theme.dark;
      if(this.last.includes(i))tile=light?theme.lastLight:theme.lastDark;if(this.selected===i)tile=theme.selected;if(this.check===i)tile='b55746';if(this.hover===i&&this.selected!==i&&this.check!==i)tile=light?theme.hoverLight:theme.hoverDark;
      box(x,.013,z,.995,.085,.995,0,rgb(tile),.05,1,theme.grain);
    }
    this.layer=1;
    for(let i of this.targets){const x=i%8-3.5,z=(i>>3)-3.5;this.draw(this.board[i]?'ring':'disk',x,.061,z,this.board[i] ? .91 : .25,1,this.board[i] ? .91 : .25,0,rgb(theme.accent),.10,.86);}
    for(let i=0;i<64;i++){let p=this.board[i];if(!p)continue;const pose=frame?.poses.get(i),x=pose?.x??i%8-3.5,z=pose?.z??(i>>3)-3.5;this.draw('disk',x,.068,z,.66,1,.60,0,rgb('21180f'),0,.28);}
    if(frame?.capture&&frame.capture.progress>0){const {x,z,progress}=frame.capture,rad=.7+progress*1.4;this.draw('ring',x,.080,z,rad,1,rad,0,rgb(theme.accent),.25,(1-progress)*.85);}
    // Leave a short trail along the path, including the rook when castling.
    if(frame)for(const path of this.transition.paths){
      const pose=frame.poses.get(path.to),x=path.from%8-3.5,z=(path.from>>3)-3.5;
      for(let i=1;i<=6;i++){
        const t=i/7,r=.24*t;
        this.draw('disk',x+(pose.x-x)*t,.083,z+(pose.z-z)*t,r,1,r,0,rgb(theme.accent),.25,t*.8*(1-frame.elapsed/this.transition.duration));
      }
    }
    this.layer=2;
    for(let i=0;i<64;i++){
      let p=this.board[i];if(!p)continue;const pose=frame?.poses.get(i);this.drawPiece(pose?.piece||p,pose?.x??i%8-3.5,.07+(pose?.y||0),pose?.z??(i>>3)-3.5);
    }
    if(frame?.capture){
      const {x,z,piece,progress}=frame.capture;
      if(progress<.9)this.drawPiece(piece,x,.07+progress*.7,z,Math.max(.08,1-progress),1-progress);
      this.layer=3;
      for(let i=0;i<16&&progress>0;i++){const a=i*2.4,r=.12+progress*(.74+(i%4)*.22),size=(1-progress)*.8+.12;
        this.draw('ball',x+Math.cos(a)*r,.14+Math.sin(progress*Math.PI)*(.65+(i%3)*.24),z+Math.sin(a)*r,size,size,size,0,rgb(i%2?theme.accent:'ffdb89'),.4,1-progress);
      }
    }
    if(this.software)this.paintSoftware();
    this.drawLabels(rect.width,rect.height,ratio);if(frame)this.request();
  }
  drawPiece(p,x,y,z,size=1,alpha=1){
    const k=p.toLowerCase(),white=p===p.toUpperCase(),theme=this.theme,tint=rgb(white?theme.white:theme.black),shine=white ? .23 : .39,rot=white?Math.PI:0;
    const draw=(mesh,dx,dy,dz,sx,sy,sz,r,col=tint,gloss=shine)=>this.draw(mesh,x+dx*size,y+dy*size,z+dz*size,sx*size,sy*size,sz*size,r,col,gloss,alpha);
    draw(k,0,0,0,1,1,1,rot);
    if(k==='p'){
      const brass=rgb(white?'b48039':'e2bd74');
      draw('ring',0,.59,0,.41,2.1,.41,0,brass,.65);
      draw('ring',0,.065,0,.65,1.4,.65,0,brass,.55);
    }
    if(k==='n'){draw('horse',0,0,0,1,1,1,rot);for(let side of [-1,1])draw('ball',side*.145,1.14,white?-.10:.10,.17,.17,.17,0,rgb(white?'5d4933':'c3a56b'),.12);}
    if(k==='r')for(let j=0;j<6;j++){let a=j*Math.PI/3;draw('box',.22*Math.cos(a),1.13,.22*Math.sin(a),.13,.19,.16,-a);}
    if(k==='q')for(let j=0;j<8;j++){let a=j*Math.PI/4;draw('ball',.25*Math.cos(a),1.37,.25*Math.sin(a),.67,.65,.67,0);}
    if(k==='k'){draw('box',0,1.54,0,.095,.3,.105,0);draw('box',0,1.58,0,.32,.09,.105,0);}
  }
  // CPU path for devices where WebGL is blocked. The same 3D meshes and
  // perspective camera are projected, shaded, and depth sorted into Canvas 2D.
  softwareDraw(k,x,y,z,sx,sy,sz,rot,tint,shine,alpha){
    const verts=this.meshes[k],co=Math.cos(rot),si=Math.sin(rot),light=norm([-4,8,5]),w=this.canvas.width,h=this.canvas.height;
    for(let j=0;j<verts.length;j+=18){
      const positions=[];let nx=0,ny=0,nz=0;
      for(let a=j;a<j+18;a+=6){let vx=verts[a]*sx,vz=verts[a+2]*sz;positions.push([x+co*vx+si*vz,y+verts[a+1]*sy,z-si*vx+co*vz]);nx+=verts[a+3]/sx;ny+=verts[a+4]/sy;nz+=verts[a+5]/sz;}
      const n=norm([co*nx+si*nz,ny,-si*nx+co*nz]),center=[(positions[0][0]+positions[1][0]+positions[2][0])/3,(positions[0][1]+positions[1][1]+positions[2][1])/3,(positions[0][2]+positions[1][2]+positions[2][2])/3],v=norm(sub(this.eye,center));
      if(dot(n,v)<=.01)continue;
      let points=positions.map(p=>{const [u,v]=this.project(p);return [(u+1)*w/2,(1-v)*h/2];});
      const half=norm(add(light,v)),diff=Math.max(0,dot(n,light)),spec=Math.pow(Math.max(0,dot(n,half)),24)*shine,rim=Math.pow(1-Math.max(0,dot(n,v)),3)*shine*.13;
      const col=tint.map((c,i)=>Math.round(255*Math.max(0,Math.min(1,c*(.48+.57*diff)+spec*[1,.87,.69][i]+rim))));
      this.triangles.push({points,depth:dot(sub(center,this.eye),this.forward),layer:this.layer,color:`rgb(${col.join(',')})`,alpha});
    }
  }
  paintSoftware(){
    const ctx=this.ctx;this.triangles.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);ctx.lineJoin='round';
    for(const {points,color,alpha} of this.triangles){
      ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.lineTo(...points[2]);ctx.closePath();ctx.fill();if(alpha===1)ctx.stroke();
    }
    ctx.globalAlpha=1;this.triangles=[];
  }
  project(p){const m=this.vp,x=p[0],y=p[1],z=p[2],w=m[3]*x+m[7]*y+m[11]*z+m[15];return [(m[0]*x+m[4]*y+m[8]*z+m[12])/w,(m[1]*x+m[5]*y+m[9]*z+m[13])/w];}
  drawLabels(w,h,ratio){const canvas=this.labels;if(!canvas)return;let cw=Math.round(w*ratio),ch=Math.round(h*ratio);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}let ctx=canvas.getContext('2d');ctx.clearRect(0,0,cw,ch);ctx.font=`${Math.max(10,Math.min(14,w/45))*ratio}px system-ui`;ctx.fillStyle='#'+this.theme.labelColor;ctx.textAlign='center';ctx.textBaseline='middle';
    const write=(s,p)=>{let [x,y]=this.project(p);ctx.fillText(s,(x+1)*cw/2,(1-y)*ch/2);};
    for(let i=0;i<8;i++){write('abcdefgh'[i],[i-3.5,.057,4.17]);write('abcdefgh'[i],[i-3.5,.057,-4.17]);write(String(8-i),[-4.17,.057,i-3.5]);write(String(8-i),[4.17,.057,i-3.5]);}
  }
  pick(clientX,clientY){if(!this.eye)return -1;const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*2-1,y=1-(clientY-rect.top)/rect.height*2,t=Math.tan(this.fov/2),d=norm(add(this.forward,add(scale(this.right,x*this.aspect*t),scale(this.up,y*t))));if(d[1]>=0)return -1;
    let at=(.055-this.eye[1])/d[1],p=add(this.eye,scale(d,at)),chosen=p[0]>=-4&&p[0]<4&&p[2]>=-4&&p[2]<4?Math.floor(p[0]+4)+8*Math.floor(p[2]+4):-1;
    // A piece can extend above its square. Test its approximate cylinder.
    for(let i=0;i<64;i++){const piece=this.board[i];if(!piece)continue;const ox=this.eye[0]-(i%8-3.5),oz=this.eye[2]-((i>>3)-3.5),a=d[0]**2+d[2]**2,b=2*(ox*d[0]+oz*d[2]),cc=ox*ox+oz*oz-.32**2,disc=b*b-4*a*cc;if(disc<0||a<1e-8)continue;let enter=(-b-Math.sqrt(disc))/(2*a),exit=(-b+Math.sqrt(disc))/(2*a),top=(.07+HEIGHT[piece.toLowerCase()]-this.eye[1])/d[1],bottom=(.07-this.eye[1])/d[1];enter=Math.max(enter,top,0);exit=Math.min(exit,bottom);if(enter<=exit&&enter<at){chosen=i;at=enter;}}
    return chosen;
  }
}
