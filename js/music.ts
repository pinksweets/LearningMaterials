/* js/music.ts — 探究の迷宮のBGMの音源と演奏。
   音声ファイルは使わず、楽譜（js/music-scores.ts）をFM音源風の音で、その場で鳴らす。
   state・画面に依存しない葉モジュール。AudioContext は引数で受け取るので、OfflineAudioContext でも同じ音になる。 */

export type Voice = 'brass' | 'flute' | 'reed' | 'bell' | 'harp' | 'keys' | 'strings' | 'bass' | 'pulse';
export type Drum = 'kick' | 'snare' | 'hat' | 'open' | 'tom' | 'crash';
/* 1小節は16分音符16個。chords と lead は「|」で小節を区切る。 */
export interface Section { chords: string; lead?: string; voice?: Voice; second?: Voice; bass?: string; arp?: string; arpVoice?: Voice; pad?: boolean; drums?: string; up?: number; soft?: number }
export interface Score { title: string; place: string; bpm: number; gain: number; parts: Record<string, Section>; order: string[] }
/* at・length は16分音符が単位。heat＝連続正解で盛り上がったときだけ鳴る音。 */
export interface Note { at: number; length: number; voice: Voice | Drum; midi: number; volume: number; pan: number; echo: number; heat?: boolean }
export interface Tune { notes: Note[]; steps: number; bpm: number; gain: number }

const LETTER={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export function pitch(name: string){
  const found=/^([A-G])([#b]?)(\d)$/.exec(name);
  if(!found)throw new Error('音名が正しくない: '+name);
  return LETTER[found[1] as keyof typeof LETTER]+(found[2]==='#'?1:found[2]==='b'?-1:0)+(Number(found[3])+1)*12;
}
/* コード名から構成音（0〜11、根音が先頭）。 */
export function chordTones(name: string){
  const found=/^([A-G][#b]?)(m?)(7|M7|sus4|add9)?$/.exec(name);
  if(!found)throw new Error('コードが正しくない: '+name);
  const root=(pitch(found[1]+'0')+12)%12, minor=!!found[2], tail=found[3];
  const shape=tail==='sus4'?[0,5,7]:[0,minor?3:4,7];
  if(tail==='7')shape.push(10);else if(tail==='M7')shape.push(11);else if(tail==='add9')shape.push(14);
  return shape.map(step=>(root+step)%12);
}
export function parseLead(text: string){
  return text.split('|').map(bar=>bar.trim().split(/\s+/).map(token=>{
    const [name,length]=token.split('.');
    return {midi:name==='r'?0:pitch(name),length:Number(length)};
  }));
}
/* 低い側から数えて floor 以上の、いちばん低いその音。 */
function above(tone: number,floor: number){return floor+((tone-floor)%12+12)%12;}
/* 旋律の3度〜6度下にあるコードの音。二重奏のもう1本に使う。 */
function under(midi: number,tones: number[]){
  for(let note=midi-3;note>midi-12;note--)if(tones.includes((note%12+12)%12))return note;
  return midi-12;
}

/* 低音の動き。数字は根音からの高さ、「.」は休み、「-」は前の音をのばす。 */
const BASSES: Record<string, (number | '.' | '-')[]>={
  drive:[0,'.',0,0,12,'.',0,'.',0,'.',0,0,12,'.',7,'.'],
  gallop:[0,'.',0,0,0,'.',0,0,12,'.',0,0,7,'.',10,12],
  push:[0,'-','-',0,'-','-',12,'-',0,'-',7,'-',12,'-',7,'-'],
  walk:[0,'-','-','-',7,'-','-','-',12,'-','-','-',7,'-','-','-'],
  stroll:[0,'-','-','.',12,'-',7,'-',0,'-','-','.',7,'-',12,'-'],
  long:[0,'-','-','-','-','-','-','-','-','-','-','-',7,'-','-','-'],
  march:[0,'-','.',0,12,'-','.','.',0,'-','.',0,7,'-',10,'-']
};
/* 分散和音。数字は、下から数えたコードの音の番号。 */
const ARPS: Record<string, (number | '.')[]>={
  rush:[0,1,2,3,2,1,2,3,4,3,2,3,2,1,2,1],
  spark:[4,'.',3,2,'.',4,'.',3,2,'.',4,3,'.',2,3,'.'],
  harp:[0,'.',1,'.',2,'.',3,'.',4,'.',3,'.',2,'.',1,'.'],
  drops:[4,'.','.',2,'.','.',3,'.','.','.',1,'.',2,'.','.','.'],
  slow:[0,'.','.','.',2,'.','.','.',3,'.','.','.',2,'.','.','.'],
  stab:[2,'.','.',2,'.','.',2,'.','.','.',2,'.',2,'.','.','.']
};
/* 打楽器。小文字は弱く。k=大太鼓 s=小太鼓 h=ハイハット o=開いたハイハット t=タム */
const DRUMS: Record<string, string[]>={
  rock:['k..k..k.k..k..k.','....s.......s..s','h.h.h.h.h.h.h.o.'],
  charge:['k.k.k.k.k.k.k.k.','....s.......s.ss','hhhhhhhhhhhhhhhh'],
  half:['k.......k.k.....','........s.......','h...h...h...h.h.'],
  trot:['k.......k.......','....s.......s...','h...h.h.h...h.h.'],
  parade:['k...k...k...k...','..ss..s...ss.sss','h.......h.......'],
  shaker:['................','................','h.hhh.h.h.hhh.h.'],
  heart:['k..k............','................','................']
};
const DRUM_OF={k:'kick',s:'snare',h:'hat',o:'open',t:'tom'} as const;
const DRUM_VOLUME={kick:.52,snare:.34,hat:.1,open:.12,tom:.3,crash:.2};

/* 楽譜を、鳴らす順の音符の並びにする。 */
export function compile(score: Score): Tune {
  const notes: Note[]=[];let at=0;
  score.order.forEach(id=>{
    const part=score.parts[id], up=part.up||0, soft=part.soft||1;
    const bars=part.chords.split('|').map(bar=>bar.trim().split(/\s+/).map(name=>chordTones(name).map(tone=>(tone+up+120)%12)));
    const chordAt=(step: number)=>{const bar=bars[Math.floor(step/16)];return bar[Math.min(bar.length-1,Math.floor(step%16*bar.length/16))];};
    const add=(step: number,length: number,voice: Note['voice'],midi: number,volume: number,pan=0,echo=0,heat=false)=>notes.push({at:at+step,length,voice,midi,volume:volume*soft,pan,echo,...(heat?{heat}:{})});
    if(part.lead){
      let step=0;
      parseLead(part.lead).forEach(bar=>bar.forEach(({midi,length})=>{
        if(midi){
          const note=midi+up, tones=chordAt(step);
          add(step,length*.94,part.voice||'brass',note,.3,-.08,.34);
          if(part.second)add(step,length*.94,part.second,under(note,tones),.15,.34,.2);
        }
        step+=length;
      }));
    }
    bars.forEach((bar,b)=>{
      const base=b*16;
      if(part.bass){
        const line=BASSES[part.bass];
        line.forEach((value,i)=>{
          if(typeof value!=='number')return;
          let length=1;while(line[i+length]==='-')length++;
          const tones=chordAt(base+i), root=above(tones[0],33);
          // 短調の5度・7度は、そのコードにある音へ寄せる。
          const note=value===7?above(tones[2],root):value===10?above(tones[3]??tones[2],root):root+value;
          add(base+i,length*.86,'bass',note,.27);
        });
      }
      if(part.arp)ARPS[part.arp].forEach((value,i)=>{
        if(value==='.')return;
        const tones=chordAt(base+i), low=above(tones[0],57), ladder=[low,above(tones[1],low),above(tones[2],low),low+12,above(tones[1],low)+12];
        const voice=part.arpVoice||'harp';
        if(part.arp==='stab')[1,2,3].forEach(n=>add(base+i,1.4,voice,ladder[n],.12,.3,.1));
        else add(base+i,part.arp==='rush'?1:2.4,voice,ladder[value],part.arp==='rush'?.13:.19,i%4<2?-.42:.42,.3);
      });
      if(part.pad)bar.forEach((tones,n)=>{
        const width=16/bar.length;
        tones.slice(0,4).forEach((tone,i)=>add(base+n*width,width*.98,'strings',above(tone,55),.07,(i-1)*.4,.1));
      });
      if(part.drums)DRUMS[part.drums].forEach(line=>[...line].forEach((mark,i)=>{
        const drum=DRUM_OF[mark as keyof typeof DRUM_OF];
        // 8小節ごとの終わりは、太鼓で次へつなぐ。
        const fill=b===bars.length-1&&i>=8&&part.drums!=='heart'&&part.drums!=='shaker';
        if(drum&&!(fill&&drum!=='kick'))add(base+i,1,drum,0,DRUM_VOLUME[drum]*(i%4?.72:1),drum==='hat'||drum==='open'?.25:0,drum==='snare'?.12:0);
      }));
      if(part.drums&&b===bars.length-1&&part.drums!=='heart'&&part.drums!=='shaker')[[8,50],[10,50],[11,47],[12,45],[14,43],[15,40]].forEach(([i,note])=>add(base+i,1,'tom',note,.24,(i-11)*.08,.12));
      // 連続正解のときだけ重なる、きらめく高い分散和音。
      if(part.drums&&part.bass)[0,3,6,8,11,14].forEach((i,n)=>add(base+i,2,'bell',above(chordAt(base+i)[n%3],81),.07,n%2?-.5:.5,.4,true));
    });
    if(part.drums&&['rock','charge','parade'].includes(part.drums))add(0,1,'crash',0,DRUM_VOLUME.crash,-.2,.1);
    at+=bars.length*16;
  });
  notes.sort((a,b)=>a.at-b.at);
  return {notes,steps:at,bpm:score.bpm,gain:score.gain};
}

/* ---------- 音色（2オペレーターのFM） ----------
   ratio＝変調波の周波数比、index＝変調の深さ（始め→落ち着き）、attack/decay/release は秒。 */
interface Patch { ratio: number; index: [number, number]; bend: number; attack: number; decay: number; sustain: number; release: number; wide?: number; vibrato?: number; carrier?: number }
const PATCHES: Record<Voice, Patch>={
  brass:{ratio:1,index:[2.6,1.35],bend:.12,attack:.018,decay:.2,sustain:.72,release:.05,wide:7,vibrato:9},
  reed:{ratio:2,index:[1.5,.9],bend:.1,attack:.02,decay:.2,sustain:.75,release:.06,wide:5,vibrato:10},
  flute:{ratio:1,index:[.9,.32],bend:.09,attack:.045,decay:.3,sustain:.82,release:.09,vibrato:12},
  bell:{ratio:3.5,index:[1.5,.1],bend:.22,attack:.003,decay:.42,sustain:.001,release:.22},
  harp:{ratio:2,index:[1.7,.12],bend:.09,attack:.003,decay:.24,sustain:.001,release:.14},
  keys:{ratio:1,index:[1.3,.25],bend:.3,attack:.005,decay:.6,sustain:.12,release:.16,wide:4},
  strings:{ratio:1,index:[.7,.95],bend:.5,attack:.16,decay:.5,sustain:.85,release:.2,wide:11},
  bass:{ratio:1,index:[3.2,.8],bend:.07,attack:.004,decay:.22,sustain:.5,release:.03},
  pulse:{ratio:2,index:[1.1,.7],bend:.05,attack:.003,decay:.1,sustain:.35,release:.03}
};
/* 音量を下げる・場面を変えるための出口。 */
export interface Stage { ctx: BaseAudioContext; out: GainNode; echo: GainNode; noise: AudioBuffer; wobble: GainNode; stop: (when: number)=>void }

export function buildStage(ctx: BaseAudioContext,dest: AudioNode): Stage {
  const out=ctx.createGain(), echo=ctx.createGain(), delay=ctx.createDelay(1), back=ctx.createGain(), tone=ctx.createBiquadFilter();
  delay.delayTime.value=.29;back.gain.value=.34;tone.type='lowpass';tone.frequency.value=2600;
  echo.connect(delay);delay.connect(tone);tone.connect(back);back.connect(delay);tone.connect(out);out.connect(dest);
  const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.6),ctx.sampleRate), data=noise.getChannelData(0);
  let seed=7;for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=seed/1073741823.5-1;}
  const lfo=ctx.createOscillator(), wobble=ctx.createGain();
  lfo.frequency.value=5.4;lfo.connect(wobble);lfo.start();
  return {ctx,out,echo,noise,wobble,stop:when=>{try{lfo.stop(when);}catch{/* 停止ずみ */}}};
}
function place(stage: Stage,note: Note){
  const {ctx}=stage, gain=ctx.createGain();
  let tail: AudioNode=gain;
  if(note.pan&&ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=note.pan;gain.connect(pan);tail=pan;}
  tail.connect(stage.out);
  if(note.echo){const send=ctx.createGain();send.gain.value=note.echo;tail.connect(send);send.connect(stage.echo);}
  return gain;
}
function playVoice(stage: Stage,note: Note,start: number,seconds: number){
  const {ctx}=stage, patch=PATCHES[note.voice as Voice], freq=440*2**((note.midi-69)/12), gain=place(stage,note), end=start+Math.max(.03,seconds);
  // 高い音ほど変調を浅くして、耳にささる音を避ける。
  const soften=Math.min(1,(700/freq)**.55), depth=(index: number)=>index*freq*patch.ratio*soften;
  const mod=ctx.createOscillator(), amount=ctx.createGain();
  mod.frequency.value=freq*patch.ratio;mod.connect(amount);
  amount.gain.setValueAtTime(depth(patch.index[0]),start);amount.gain.setTargetAtTime(depth(patch.index[1]),start,patch.bend);
  const off=end+patch.release*6, voices=patch.wide?[-patch.wide/2,patch.wide/2]:[0];
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(note.volume/Math.sqrt(voices.length),start+patch.attack);
  gain.gain.setTargetAtTime(note.volume/Math.sqrt(voices.length)*patch.sustain,start+patch.attack,patch.decay);
  gain.gain.setTargetAtTime(0,Math.max(end,start+patch.attack),patch.release);
  let shake: GainNode | null=null;
  if(patch.vibrato&&seconds>.3){
    shake=ctx.createGain();shake.gain.setValueAtTime(0,start+.16);shake.gain.linearRampToValueAtTime(patch.vibrato,start+.42);
    stage.wobble.connect(shake);
  }
  const wave=voices.map(detune=>{
    const osc=ctx.createOscillator();
    osc.frequency.value=freq;osc.detune.value=detune;amount.connect(osc.frequency);shake?.connect(osc.detune);
    osc.connect(gain);osc.start(start);osc.stop(off);return osc;
  });
  mod.start(start);mod.stop(off);
  // ゆれの元はずっと鳴っているので、音が終わったら必ず外す。
  if(shake)wave[0].onended=()=>{try{stage.wobble.disconnect(shake);}catch{/* 片づけずみ */}};
}
function playDrum(stage: Stage,note: Note,start: number){
  const {ctx}=stage, gain=place(stage,note), kind=note.voice as Drum;
  const body=(from: number,to: number,length: number,volume: number)=>{
    const osc=ctx.createOscillator(), env=ctx.createGain();
    osc.frequency.setValueAtTime(from,start);osc.frequency.exponentialRampToValueAtTime(to,start+length*.6);
    env.gain.setValueAtTime(volume,start);env.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(env);env.connect(gain);osc.start(start);osc.stop(start+length+.02);
  };
  const hiss=(type: BiquadFilterType,cut: number,length: number,volume: number)=>{
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), env=ctx.createGain();
    source.buffer=stage.noise;source.loop=true;filter.type=type;filter.frequency.value=cut;
    env.gain.setValueAtTime(volume,start);env.gain.exponentialRampToValueAtTime(.0001,start+length);
    source.connect(filter);filter.connect(env);env.connect(gain);source.start(start);source.stop(start+length+.02);
  };
  gain.gain.value=note.volume;
  if(kind==='kick')body(150,46,.2,1);
  else if(kind==='snare'){body(240,160,.1,.45);hiss('bandpass',2400,.15,1.1);}
  else if(kind==='tom')body(440*2**((note.midi-57)/12),440*2**((note.midi-69)/12),.24,1);
  else if(kind==='hat')hiss('highpass',7200,.045,1);
  else if(kind==='open')hiss('highpass',6400,.2,1);
  else hiss('highpass',4200,1,1);
}
export function playNote(stage: Stage,tune: Tune,note: Note,start: number){
  const seconds=note.length*15/tune.bpm;
  if(note.voice in PATCHES)playVoice(stage,note,start,seconds);else playDrum(stage,note,start);
}
