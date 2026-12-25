// Short synthesized wooden impacts. Audio starts only after a user gesture.
export function boardSound(button,enabled,save){
  const Audio=window.AudioContext||window.webkitAudioContext;
  let context,output;
  function unlock(){
    if(!Audio||!enabled)return;
    try{
      if(!context){
        context=new Audio();
        output=context.createGain();
        output.connect(context.destination);
      }
      if(context.state==='suspended')context.resume().catch(()=>{});
    }catch{enabled=false;update();}
  }
  function update(){
    button.hidden=!Audio;
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled?'Mute sounds':'Enable sounds';
    if(output)output.gain.value=enabled?1:0;
  }
  function knock(time,pitch,level,duration){
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type='triangle';
    osc.frequency.setValueAtTime(pitch,time);
    osc.frequency.exponentialRampToValueAtTime(pitch*.48,time+.035);
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(level,time+.002);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain).connect(output);
    osc.start(time);
    osc.stop(time+duration);
  }
  function play(capture,delay=0){
    if(!enabled||!output)return;
    const t=context.currentTime+delay/1000;
    if(capture){
      knock(t,1160,.18,.085);
      knock(t+.045,485,.22,.13);
    }
    const landing=t+(capture ? .085 : 0);
    knock(landing, capture?240:330,.32,.16);
    knock(landing, 860,.10,.065);
  }
  for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,true);
  button.onclick=()=>{enabled=!enabled;unlock();update();save(enabled);play(false);};
  update();
  return play;
}
