import { state } from "./state.js";
import { toast, escapeAttr } from "./utils.js";

/* ---------- 追加機能：サウンド（外部音源なし・Web Audioで生成） ---------- */
type BossSound = { oscA: OscillatorNode; oscB: OscillatorNode; lfo: OscillatorNode; gain: GainNode };
export const AUDIO={ctx:null as AudioContext | null,boss:null as BossSound | null,onSpeech:null as ((speaking: boolean)=>void) | null,onEffect:null as (()=>void) | null};
export const BGM={playing:false,url:""};
export function soundEnabled(){
  return !!(state.settings&&state.settings.sound);
}
/* ---------- 英語の自動発音（効果音とは別設定・Web Speech APIのみ） ---------- */
export function speechEnabled(){
  return !!(state.settings&&state.settings.englishSpeech);
}
export function stopSpeech(){
  if(typeof window==='undefined'||!window.speechSynthesis)return;
  try{window.speechSynthesis.cancel();}catch(e){}
  AUDIO.onSpeech?.(false);
}
export function normalizeSpeechText(text){
  let value=String(text||'');
  // 語法表記のプレースホルダー（～・(人)・（程度）・［are］など）は読まない。
  value=value.replace(/[～〜]/g,' ')
    .replace(/（[^）]*）|\([^)]*\)|［[^］]*］|\[[^\]]*\]/g,' ')
    .replace(/[^A-Za-z' -]/g,' ')
    .replace(/\s+/g,' ')
    .trim();
  return /[A-Za-z]/.test(value) ? value : '';
}
export function speakEnglish(text, {manual=false}={}){
  const word=normalizeSpeechText(text);
  if(!word||(!manual&&!speechEnabled())||typeof window==='undefined'||!window.speechSynthesis)return false;
  const Utterance=window.SpeechSynthesisUtterance||globalThis.SpeechSynthesisUtterance;
  if(typeof Utterance!=='function')return false;
  try{
    stopSpeech();
    const utterance=new Utterance(word);
    utterance.lang='en-US';
    utterance.rate=.9;
    utterance.pitch=1;
    utterance.onend=utterance.onerror=()=>AUDIO.onSpeech?.(false);
    AUDIO.onSpeech?.(true);
    window.speechSynthesis.speak(utterance);
    return true;
  }catch(e){return false;}
}
export function ensureAudio(){return soundEnabled()?openAudio():null;}
/* 音の出口を用意する。効果音の設定によらないので、BGMはこちらを使う。 */
export function openAudio(){
  if(typeof window==='undefined')return null;
  const AudioCtx=window.AudioContext||(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if(!AudioCtx)return null;
  if(!AUDIO.ctx)AUDIO.ctx=new AudioCtx();
  if(AUDIO.ctx.state==='suspended'){
    AUDIO.ctx.resume().catch(()=>{});
  }
  return AUDIO.ctx;
}
export function playTone(ctx: AudioContext,freq: number,start: number,duration: number,type: OscillatorType,volume: number,dest?: AudioNode){
  const osc=ctx.createOscillator();
  const gain=ctx.createGain();
  osc.type=type||'sine';
  osc.frequency.setValueAtTime(freq,start);
  gain.gain.setValueAtTime(0.0001,start);
  gain.gain.linearRampToValueAtTime(volume,start+0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);
  osc.connect(gain);
  gain.connect(dest||ctx.destination);
  osc.start(start);
  osc.stop(start+duration+0.04);
}
export function playAnswerSound(isCorrect){
  const ctx=ensureAudio();
  if(!ctx)return;
  AUDIO.onEffect?.();
  const t=ctx.currentTime+0.01;
  if(isCorrect){
    [[523.25,0,.16],[659.25,.07,.16],[783.99,.14,.22]].forEach(n=>playTone(ctx,n[0],t+n[1],n[2],'triangle',.09));
  }else{
    playTone(ctx,220,t,.2,'sawtooth',.065);
    playTone(ctx,164.81,t+.09,.22,'square',.045);
  }
}
/* 探究の迷宮の効果音。周波数の変化と雑音だけで作る短い音。 */
export function playDungeonSound(name: string){
  const ctx=ensureAudio();
  if(!ctx)return;
  if(name!=='step')AUDIO.onEffect?.();
  const t=ctx.currentTime+.005;
  const slide=(from: number,to: number,at: number,length: number,type: OscillatorType,volume: number)=>{
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(from,t+at);osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+at+length);
    gain.gain.setValueAtTime(volume,t+at);gain.gain.exponentialRampToValueAtTime(.0001,t+at+length);
    osc.connect(gain);gain.connect(ctx.destination);osc.start(t+at);osc.stop(t+at+length+.02);
  };
  const noise=(at: number,length: number,volume: number,cut: number)=>{
    const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate), data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**2;
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=buffer;filter.type='lowpass';filter.frequency.value=cut;gain.gain.value=volume;
    source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start(t+at);
  };
  if(name==='step')noise(0,.045,.035,700);
  else if(name==='cast')slide(420,980,0,.16,'triangle',.05);
  else if(name==='hit'){noise(0,.12,.16,2600);slide(300,90,0,.14,'square',.05);}
  else if(name==='heavy'){noise(0,.22,.22,1800);slide(260,48,0,.28,'square',.07);slide(880,1320,.02,.12,'triangle',.04);}
  else if(name==='kill'){slide(620,120,0,.3,'triangle',.06);noise(.03,.32,.07,3800);[784,988,1175].forEach((freq,i)=>playTone(ctx,freq,t+.18+i*.06,.14,'triangle',.05));}
  else if(name==='hurt'){noise(0,.16,.17,900);slide(180,60,0,.2,'sawtooth',.06);}
  else if(name==='guard'){[1180,1770].forEach(freq=>playTone(ctx,freq,t,.24,'triangle',.05));}
  else if(name==='meet'){slide(150,420,0,.18,'square',.045);slide(420,220,.18,.16,'square',.04);}
  else if(name==='chest'){noise(0,.08,.09,1200);[523,659,784,1047].forEach((freq,i)=>playTone(ctx,freq,t+.08+i*.065,.18,'triangle',.06));}
  else if(name==='heal')[440,554,659].forEach((freq,i)=>playTone(ctx,freq,t+i*.09,.26,'sine',.07));
  else if(name==='open'){slide(90,180,0,.5,'triangle',.08);[659,880,1319].forEach((freq,i)=>playTone(ctx,freq,t+.2+i*.1,.34,'sine',.05));}
  else if(name==='down')[392,330,262,196].forEach((freq,i)=>playTone(ctx,freq,t+i*.1,.16,'triangle',.06));
  else if(name==='boon')[523,784,1047,1319].forEach((freq,i)=>playTone(ctx,freq,t+i*.07,.26,'triangle',.055));
}
export function playBossResultSound(victory){
  const ctx=ensureAudio();
  if(!ctx)return;
  const t=ctx.currentTime+0.02;
  if(victory){
    [[392,0,.16],[523.25,.08,.16],[659.25,.16,.18],[783.99,.27,.32]].forEach(n=>playTone(ctx,n[0],t+n[1],n[2],'triangle',.08));
  }else{
    playTone(ctx,146.83,t,.34,'sawtooth',.075);
    playTone(ctx,98,t+.12,.44,'square',.055);
  }
}
export function startBossTension(){
  const ctx=ensureAudio();
  if(!ctx||AUDIO.boss)return;
  const t=ctx.currentTime;
  const oscA=ctx.createOscillator();
  const oscB=ctx.createOscillator();
  const lfo=ctx.createOscillator();
  const lfoGain=ctx.createGain();
  const filter=ctx.createBiquadFilter();
  const gain=ctx.createGain();

  oscA.type='sawtooth';
  oscA.frequency.setValueAtTime(73.42,t);
  oscB.type='triangle';
  oscB.frequency.setValueAtTime(110,t);
  lfo.type='sine';
  lfo.frequency.setValueAtTime(5.2,t);
  lfoGain.gain.setValueAtTime(180,t);
  filter.type='lowpass';
  filter.frequency.setValueAtTime(360,t);
  filter.Q.setValueAtTime(8,t);
  gain.gain.setValueAtTime(0.0001,t);
  gain.gain.linearRampToValueAtTime(.03,t+.8);

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  [oscA,oscB,lfo].forEach(node=>node.start(t));
  AUDIO.boss={oscA,oscB,lfo,gain};
}
export function stopBossTension(){
  const boss=AUDIO.boss;
  if(!boss)return;
  const ctx=AUDIO.ctx;
  const t=ctx?ctx.currentTime:0;
  try{
    boss.gain.gain.cancelScheduledValues(t);
    boss.gain.gain.setTargetAtTime(0.0001,t,.08);
    [boss.oscA,boss.oscB,boss.lfo].forEach(node=>node.stop(t+.35));
  }catch(e){}
  AUDIO.boss=null;
}
export function syncBossTension(active){
  if(active&&soundEnabled())startBossTension();
  else stopBossTension();
}
export function cleanYouTubeParam(v){
  const m=String(v||"").match(/[A-Za-z0-9_-]+/);
  return m?m[0]:"";
}
export function cleanYouTubeVideoId(v){
  const m=String(v||"").match(/[A-Za-z0-9_-]{11}/);
  return m?m[0]:"";
}
export function parseYouTubeBgmUrl(raw){
  const text=String(raw||"").trim();
  if(!text)return null;
  if(/^[A-Za-z0-9_-]{11}$/.test(text))return {kind:"video",id:text,list:""};
  try{
    const source=/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text :
      (/^(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com)\//i.test(text) ? "https://"+text : text);
    const url=new URL(source);
    const host=url.hostname.replace(/^www\./,"").toLowerCase();
    let id="", list=cleanYouTubeParam(url.searchParams.get("list"));
    if(host==="youtu.be"){
      id=cleanYouTubeVideoId(url.pathname.split("/").filter(Boolean)[0]);
    }else if(host==="youtube.com"||host.endsWith(".youtube.com")){
      const parts=url.pathname.split("/").filter(Boolean);
      id=cleanYouTubeVideoId(url.searchParams.get("v"));
      if(!id&&(parts[0]==="embed"||parts[0]==="shorts"||parts[0]==="live")){
        id=cleanYouTubeVideoId(parts[1]);
      }
      if(!id&&parts[0]==="playlist"&&list){
        return {kind:"playlist",id:"",list};
      }
    }
    if(id)return {kind:"video",id,list};
    if(list)return {kind:"playlist",id:"",list};
  }catch(e){}
  return null;
}
export function youtubeEmbedSrc(parsed){
  const origin = (typeof location!=="undefined" && /^https?:$/.test(location.protocol))
    ? "&origin="+encodeURIComponent(location.origin)
    : "";
  if(parsed.kind==="playlist"){
    return "https://www.youtube.com/embed/videoseries?list="+encodeURIComponent(parsed.list)+"&autoplay=1&loop=1&rel=0&playsinline=1"+origin;
  }
  let q="autoplay=1&loop=1&playlist="+encodeURIComponent(parsed.id)+"&rel=0&playsinline=1";
  if(parsed.list)q+="&list="+encodeURIComponent(parsed.list);
  q+=origin;
  return "https://www.youtube.com/embed/"+encodeURIComponent(parsed.id)+"?"+q;
}
export function bgmDock(){
  if(typeof document==="undefined")return null;
  let dock=document.getElementById("bgmDock");
  if(!dock){
    dock=document.createElement("div");
    dock.id="bgmDock";
    dock.className="bgmDock";
    document.body.appendChild(dock);
  }
  return dock;
}
export function startYouTubeBgm(raw){
  const parsed=parseYouTubeBgmUrl(raw);
  if(!parsed){toast("YouTube URLを確認してね");return false;}
  if(typeof location!=="undefined" && location.protocol==="file:"){
    toast("YouTube BGMはGitHub Pagesで再生してね");
  }
  const dock=bgmDock();
  if(!dock)return false;
  const src=youtubeEmbedSrc(parsed);
  BGM.playing=true;
  BGM.url=String(raw||"").trim();
  dock.className="bgmDock show";
  dock.innerHTML=`<div class="bgmDockHead">
      <span>🎵 BGM</span>
      <button type="button" id="bgmDockStop">停止</button>
    </div>
    <iframe src="${escapeAttr(src)}" title="YouTube BGM" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const stop=document.getElementById("bgmDockStop");
  if(stop)stop.addEventListener("click",stopYouTubeBgm);
  return true;
}
export function stopYouTubeBgm(){
  const dock=bgmDock();
  if(dock){
    dock.className="bgmDock";
    dock.innerHTML="";
  }
  BGM.playing=false;
  BGM.url="";
}
