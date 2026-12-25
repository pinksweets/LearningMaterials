/* js/bgm.ts — 探究の迷宮のBGMを、画面の場面に合わせて流す。
   曲の一覧は js/music-list.ts、音声は music/。効果音・読み上げとは別に、音量を選べる。 */
import { state, save } from './state.js';
import { AUDIO, BGM, openAudio } from './audio.js';
import { TUNES, resumePoint, type Tune } from './music-list.js';

/* 設定の値。0＝なし、1＝小さめ、2＝ふつう。 */
export const MUSIC_LABELS=['なし','小さめ','ふつう'];
const LOUDNESS=[0,.1,.2], WATCH=250, KEEP=2;
interface Player { name: string; tune: Tune; source: AudioBufferSourceNode; gain: GainNode; began: number; from: number }
const MUSIC={player:null as Player | null,wanted:'',timer:0 as unknown as ReturnType<typeof setInterval>,bus:null as GainNode | null,shine:null as BiquadFilterNode | null,heat:false,speaking:false,files:{} as Record<string, Promise<ArrayBuffer>>,ready:new Map<string, AudioBuffer>(),left:{} as Record<string, number>,bound:false};

export function musicLevel(){const level=Number(state.settings?.music??2);return level===0||level===1?level:2;}
function busLevel(){return LOUDNESS[musicLevel()]*(MUSIC.speaking?.3:1);}
/* 迷宮の画面にいるあいだだけ鳴らす。ほかの画面へ移ったら、自分で気づいて止まる。 */
function inDungeon(){return !!window.location?.hash?.startsWith('#/dungeon');}

/* その場面の曲にする。同じ曲ならそのまま続け、前に流れた曲は続きの小節から始める。
   鳴らせたかどうかを返す（電波がなく、まだ端末に入っていない曲は鳴らせない）。 */
export async function playMusic(name: string){
  if(typeof window==='undefined' || !TUNES[name])return false;
  MUSIC.wanted=name;
  // 聞き取りの邪魔をしないよう、YouTube のBGMを流しているときは鳴らさない。
  if(!musicLevel() || BGM.playing){halt();return false;}
  bindMusic();
  if(MUSIC.player?.name===name)return true;
  const ctx=openAudio();
  if(!ctx)return false;
  try{
    const buffer=await sound(ctx,name);
    // 読み込むあいだに場面が変わっていたら、何もしない。
    if(MUSIC.wanted!==name || !musicLevel() || BGM.playing || !inDungeon())return false;
    if(MUSIC.player?.name!==name)begin(ctx,name,buffer);
    return true;
  }catch{
    if(MUSIC.wanted===name)halt();
    return false;
  }
}
/* 次に使いそうな曲を、先に端末へ読み込んでおく。通信を節約する設定のときは、しない。 */
export function warmMusic(names: string[]){
  if(typeof window==='undefined' || !musicLevel() || BGM.playing)return;
  if((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)return;
  names.filter(name=>TUNES[name]).forEach(name=>{file(name).catch(()=>{});});
}
function file(name: string){
  return MUSIC.files[name] ||= fetch(TUNES[name].file).then(response=>{
    if(!response.ok)throw new Error('music '+response.status);
    return response.arrayBuffer();
  }).catch(error=>{delete MUSIC.files[name];throw error;});
}
/* 音に戻した曲は大きいので、新しい順に2曲だけ手元に残す。 */
async function sound(ctx: AudioContext,name: string){
  const kept=MUSIC.ready.get(name);
  // decodeAudioData は渡したデータを空にするので、写しを渡す。
  const buffer=kept || await ctx.decodeAudioData((await file(name)).slice(0));
  MUSIC.ready.delete(name);MUSIC.ready.set(name,buffer);
  for(const old of [...MUSIC.ready.keys()])if(MUSIC.ready.size>KEEP && old!==name)MUSIC.ready.delete(old);
  return buffer;
}
/* 拠点の「BGMを聴く」。選んだ曲を最初から流す。 */
export function sampleMusic(name: string){
  if(!musicLevel()){state.settings.music=2;save();}
  halt();delete MUSIC.left[name];return playMusic(name);
}
export function musicPlaying(){return MUSIC.player?.name||'';}
export function stopMusic(){MUSIC.wanted='';halt();}
/* 連続正解のあいだは、曲が少し明るく前に出る。 */
export function heatMusic(on: boolean){MUSIC.heat=on;shine(1.2);}
function shine(speed: number){
  if(AUDIO.ctx && MUSIC.shine)MUSIC.shine.gain.setTargetAtTime(MUSIC.heat?3.5:0,AUDIO.ctx.currentTime,speed);
}
export function cycleMusic(){
  state.settings.music=(musicLevel()+2)%3;save();
  if(!musicLevel())halt();
  else if(MUSIC.player)level(.1);
  else if(MUSIC.wanted)void playMusic(MUSIC.wanted);
  return musicLevel();
}
function level(speed: number){
  const ctx=AUDIO.ctx;
  if(!ctx || !MUSIC.bus)return;
  MUSIC.bus.gain.cancelScheduledValues(ctx.currentTime);
  MUSIC.bus.gain.setTargetAtTime(busLevel(),ctx.currentTime,speed);
}
function begin(ctx: AudioContext,name: string,buffer: AudioBuffer){
  halt();
  if(!MUSIC.bus){
    MUSIC.bus=ctx.createGain();MUSIC.bus.gain.value=busLevel();
    MUSIC.shine=ctx.createBiquadFilter();MUSIC.shine.type='highshelf';MUSIC.shine.frequency.value=3200;MUSIC.shine.gain.value=0;
    MUSIC.shine.connect(MUSIC.bus);MUSIC.bus.connect(ctx.destination);
  }
  level(.05);shine(.05);
  // 戦うたびに同じ出だしをくり返さないよう、4小節の区切りから再開する。
  const tune=TUNES[name], from=MUSIC.left[name]||0, now=ctx.currentTime, source=ctx.createBufferSource(), gain=ctx.createGain();
  source.buffer=buffer;source.loop=true;source.loopStart=tune.start;source.loopEnd=tune.end;
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+(from?.3:.02));
  source.connect(gain);gain.connect(MUSIC.shine);source.start(now,from);
  MUSIC.player={name,tune,source,gain,began:now,from};
  clearInterval(MUSIC.timer);MUSIC.timer=setInterval(watch,WATCH);
}
function halt(){
  const player=MUSIC.player, ctx=AUDIO.ctx;
  clearInterval(MUSIC.timer);MUSIC.player=null;
  if(!player || !ctx)return;
  const now=ctx.currentTime, {source,gain}=player;
  MUSIC.left[player.name]=resumePoint(player.tune,player.from+now-player.began);
  gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.12);source.stop(now+1);
  source.onended=()=>gain.disconnect();
}
function watch(){
  if(!inDungeon())stopMusic();
  else if(BGM.playing)halt();
}
/* iPad などは、画面にさわるまで音を出せず、画面を離れると音が止まる。さわったときと戻ったときに鳴らし直す。 */
function bindMusic(){
  if(MUSIC.bound || typeof document==='undefined' || !document.addEventListener)return;
  MUSIC.bound=true;
  const wake=()=>{
    const ctx=AUDIO.ctx;
    if(!MUSIC.player || !ctx || document.hidden || ctx.state==='running')return;
    ctx.resume().catch(()=>{});
  };
  ['pointerup','touchend','keydown'].forEach(type=>document.addEventListener(type,wake,{passive:true,capture:true}));
  document.addEventListener('visibilitychange',()=>{
    if(!MUSIC.player || !AUDIO.ctx)return;
    if(document.hidden)AUDIO.ctx.suspend().catch(()=>{});else wake();
  });
  // 英語の読み上げのあいだは、曲を小さくする。
  // 効果音の一瞬も、少しだけ曲を引っこめて聞き取りやすくする。
  AUDIO.onEffect=()=>{
    const ctx=AUDIO.ctx;
    if(!MUSIC.player || !MUSIC.bus || !ctx)return;
    const gain=MUSIC.bus.gain, now=ctx.currentTime;
    gain.cancelScheduledValues(now);gain.setTargetAtTime(busLevel()*.45,now,.03);gain.setTargetAtTime(busLevel(),now+.45,.3);
  };
  AUDIO.onSpeech=speaking=>{MUSIC.speaking=speaking;level(speaking?.06:.4);};
}
