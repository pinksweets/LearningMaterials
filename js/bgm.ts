/* js/bgm.ts — 探究の迷宮のBGMを、画面の場面に合わせて流す。
   音源は js/music.ts、楽譜は js/music-scores.ts。効果音・読み上げとは別に、音量を選べる。 */
import { state, save } from './state.js';
import { AUDIO, BGM, openAudio } from './audio.js';
import { buildStage, compile, playNote, type Stage, type Tune } from './music.js';
import { SCORES } from './music-scores.js';

/* 設定の値。0＝なし、1＝小さめ、2＝ふつう。 */
export const MUSIC_LABELS=['なし','小さめ','ふつう'];
const LOUDNESS=[0,.08,.16], AHEAD=.7, TICK=120;
interface Player { name: string; tune: Tune; stage: Stage; start: number; index: number; loop: number }
const MUSIC={player:null as Player | null,wanted:'',timer:0 as unknown as ReturnType<typeof setInterval>,bus:null as GainNode | null,guard:null as DynamicsCompressorNode | null,heat:false,speaking:false,tunes:{} as Record<string, Tune>,left:{} as Record<string, number>,bound:false};

export function musicLevel(){const level=Number(state.settings?.music??2);return level===0||level===1?level:2;}
function busLevel(){return LOUDNESS[musicLevel()]*(MUSIC.speaking?.3:1);}
function tuneOf(name: string){return MUSIC.tunes[name] ||= compile(SCORES[name]);}
/* 迷宮の画面にいるあいだだけ鳴らす。ほかの画面へ移ったら、自分で気づいて止まる。 */
function inDungeon(){return !!window.location?.hash?.startsWith('#/dungeon');}

/* その場面の曲にする。同じ曲ならそのまま続け、前に流れた曲は続きの小節から始める。 */
export function playMusic(name: string){
  if(typeof window==='undefined' || !SCORES[name])return;
  MUSIC.wanted=name;
  // 聞き取りの邪魔をしないよう、YouTube のBGMを流しているときは鳴らさない。
  if(!musicLevel() || BGM.playing){halt();return;}
  bindMusic();
  if(MUSIC.player?.name===name)return;
  begin(name);
}
/* 拠点の「BGMを聴く」。選んだ曲を最初から流す。 */
export function sampleMusic(name: string){
  if(!musicLevel()){state.settings.music=2;save();}
  halt();delete MUSIC.left[name];playMusic(name);
}
export function musicPlaying(){return MUSIC.player?.name||'';}
export function stopMusic(){MUSIC.wanted='';halt();}
/* 連続正解で、曲にきらめきが加わる。 */
export function heatMusic(on: boolean){MUSIC.heat=on;}
export function cycleMusic(){
  state.settings.music=(musicLevel()+2)%3;save();
  if(!musicLevel())halt();
  else if(MUSIC.player)level(.1);
  else if(MUSIC.wanted)playMusic(MUSIC.wanted);
  return musicLevel();
}
function level(speed: number){
  const ctx=AUDIO.ctx;
  if(!ctx || !MUSIC.bus)return;
  MUSIC.bus.gain.cancelScheduledValues(ctx.currentTime);
  MUSIC.bus.gain.setTargetAtTime(busLevel(),ctx.currentTime,speed);
}
function begin(name: string){
  const ctx=openAudio();
  if(!ctx)return;
  halt();
  if(!MUSIC.bus){
    MUSIC.bus=ctx.createGain();
    const guard=ctx.createDynamicsCompressor();
    guard.threshold.value=-16;guard.ratio.value=3;guard.attack.value=.01;guard.release.value=.2;
    MUSIC.bus.gain.value=busLevel();
    guard.connect(MUSIC.bus);MUSIC.bus.connect(ctx.destination);
    MUSIC.guard=guard;
  }
  level(.05);
  const tune=tuneOf(name), stage=buildStage(ctx,MUSIC.guard);
  // 4小節の区切りから再開する。戦うたびに同じ出だしをくり返さない。
  const from=MUSIC.left[name]||0, start=ctx.currentTime+.12;
  stage.out.gain.setValueAtTime(0,ctx.currentTime);stage.out.gain.linearRampToValueAtTime(tune.gain,start+.25);
  MUSIC.player={name,tune,stage,start:start-from*15/tune.bpm,index:Math.max(0,tune.notes.findIndex(note=>note.at>=from)),loop:0};
  clearInterval(MUSIC.timer);MUSIC.timer=setInterval(tick,TICK);tick();
}
function halt(){
  const player=MUSIC.player, ctx=AUDIO.ctx;
  clearInterval(MUSIC.timer);MUSIC.player=null;
  if(!player || !ctx)return;
  const {stage,tune}=player, now=ctx.currentTime, step=Math.max(0,(now-player.start)*tune.bpm/15)%tune.steps;
  MUSIC.left[player.name]=Math.floor(step/64)*64;
  stage.out.gain.cancelScheduledValues(now);stage.out.gain.setTargetAtTime(0,now,.12);stage.stop(now+1);
  setTimeout(()=>stage.out.disconnect(),1200);
}
/* 少し先の音まで予約しておく。画面の描画が重くても、音は途切れない。 */
function tick(){
  const player=MUSIC.player, ctx=AUDIO.ctx;
  if(!player || !ctx)return;
  if(!inDungeon()){stopMusic();return;}
  if(BGM.playing){halt();return;}
  if(ctx.state!=='running')return;
  const {tune}=player, unit=15/tune.bpm;
  for(let guard=0;guard<600;guard++){
    const note=tune.notes[player.index], when=player.start+(player.loop*tune.steps+note.at)*unit;
    if(when>ctx.currentTime+AHEAD)break;
    // 端末が止まっていたあいだの音は、まとめて鳴らさずに飛ばす。
    if(when>=ctx.currentTime-.03 && (!note.heat || MUSIC.heat))playNote(player.stage,tune,note,Math.max(when,ctx.currentTime));
    if(++player.index>=tune.notes.length){player.index=0;player.loop++;}
  }
}
/* iPad などは、画面にさわるまで音を出せず、画面を離れると音が止まる。さわったときと戻ったときに鳴らし直す。 */
function bindMusic(){
  if(MUSIC.bound || typeof document==='undefined' || !document.addEventListener)return;
  MUSIC.bound=true;
  const wake=()=>{
    const ctx=AUDIO.ctx;
    if(!MUSIC.player || !ctx || document.hidden || ctx.state==='running')return;
    ctx.resume().then(tick).catch(()=>{});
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
