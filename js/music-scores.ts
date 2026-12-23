/* js/music-scores.ts — 探究の迷宮のBGMの楽譜。すべてこの教材のために作ったオリジナル曲。
   lead は「音名＋高さ.長さ」（長さは16分音符の数、r は休み）。1小節は必ず16になる（tests/music.test.js で確かめる）。 */
import type { Score } from './music.js';

export const SCORES: Record<string, Score>={
  camp:{title:'たき火のそばで',place:'拠点',bpm:88,gain:1.25,parts:{
    a:{chords:'F|C|Dm|Bb|F|C|Bb|C',voice:'flute',bass:'walk',arp:'harp',pad:true,
      lead:'C5.4 F5.4 A5.6 G5.2|G5.4 E5.4 C5.8|F5.4 A5.4 D6.6 C6.2|Bb5.12 A5.2 Bb5.2|C6.6 A5.2 F5.8|G5.4 C6.4 E6.8|D6.6 C6.2 Bb5.4 G5.4|C6.12 r.4'},
    b:{chords:'Bb|C|Am|Dm|Gm|C|F|F7',voice:'reed',second:'flute',bass:'stroll',arp:'harp',pad:true,drums:'shaker',
      lead:'D6.6 C6.2 Bb5.8|E5.4 G5.4 C6.8|C6.4 A5.4 E5.8|F5.4 A5.4 D6.8|Bb5.4 D6.4 G6.6 F6.2|E6.8 C6.8|F6.12 C6.4|A5.12 r.4'},
    c:{chords:'Bb|Am|Gm|F|Bb|Am|Gm|C',bass:'long',arp:'drops',arpVoice:'bell',pad:true,voice:'flute',
      lead:'r.8 F5.4 D5.4|E5.12 r.4|r.8 D5.4 Bb4.4|C5.12 r.4|r.8 F5.4 Bb5.4|A5.8 E5.8|G5.4 Bb5.4 D6.8|C6.12 r.4'}
  },order:['a','b','c','a','b']},

  trail:{title:'まだ見ぬ扉へ',place:'探索（石の回廊・森の遺跡）',bpm:118,gain:1,parts:{
    a:{chords:'D|C|G|D|D|C|Em|A',voice:'reed',bass:'stroll',arp:'harp',pad:true,drums:'trot',
      lead:'A4.4 D5.4 E5.2 F#5.6|E5.6 C5.2 G4.8|B4.4 D5.4 G5.6 F#5.2|F#5.4 E5.4 D5.8|A5.6 G5.2 F#5.4 D5.4|E5.4 G5.4 C6.8|B5.6 A5.2 G5.4 E5.4|A5.12 r.4'},
    b:{chords:'Bm|G|D|A|Bm|G|Em|A',voice:'brass',second:'reed',bass:'push',arp:'spark',pad:true,drums:'trot',
      lead:'D6.6 C#6.2 B5.8|B5.4 A5.4 G5.4 B5.4|A5.6 F#5.2 D5.8|E5.4 F#5.4 A5.8|D6.6 C#6.2 D6.4 F#6.4|E6.4 D6.4 B5.8|G5.4 B5.4 E6.4 D6.4|C#6.12 r.4'},
    c:{chords:'G|A|F#m|Bm|G|A|D|D',voice:'flute',bass:'long',arp:'drops',arpVoice:'bell',pad:true,
      lead:'B5.8 D6.8|C#6.8 A5.8|A5.4 C#6.4 F#6.8|D6.12 r.4|B5.4 D6.4 G6.8|E6.8 C#6.8|D6.16|r.16'},
    d:{chords:'Bb|C|Dm|Dm|Bb|C|A|A',voice:'flute',bass:'long',arp:'slow',arpVoice:'keys',pad:true,drums:'heart',
      lead:'r.8 F5.4 D5.4|E5.8 G5.8|F5.12 r.4|r.8 A5.4 D6.4|D6.8 Bb5.8|C6.4 G5.4 E5.8|C#5.4 E5.4 A5.8|A5.12 r.4'}
  },order:['a','a','b','c','a','b','d']},

  cavern:{title:'水鏡の回廊',place:'探索（青い洞窟・星の塔）',bpm:96,gain:1.15,parts:{
    a:{chords:'Em|A|Em|A|C|D|Em|Em',voice:'flute',bass:'long',arp:'drops',arpVoice:'bell',pad:true,drums:'shaker',
      lead:'B4.8 E5.4 F#5.4|G5.4 F#5.4 E5.4 C#5.4|B4.8 E5.4 G5.4|A5.12 r.4|G5.8 E5.4 G5.4|F#5.8 D5.4 A5.4|B5.12 A5.2 G5.2|F#5.8 E5.8'},
    b:{chords:'C|G|Am|Em|C|D|G|B',voice:'reed',second:'flute',bass:'walk',arp:'harp',pad:true,drums:'half',
      lead:'E6.8 D6.4 C6.4|B5.8 D6.8|C6.4 B5.4 A5.4 E5.4|G5.12 r.4|E5.4 G5.4 C6.4 E6.4|D6.8 A5.8|B5.4 G5.4 D6.8|D#6.12 r.4'},
    c:{chords:'Am|Bm|C|D|Am|Bm|C|B',voice:'bell',bass:'long',arp:'slow',arpVoice:'keys',pad:true,drums:'heart',
      lead:'E5.4 A5.4 B5.8|F#5.4 B5.4 D6.8|E6.6 D6.2 B5.8|A5.12 r.4|C6.4 B5.4 A5.8|D6.4 B5.4 F#5.8|G5.4 C6.4 E6.8|D#6.12 r.4'}
  },order:['a','b','c','a','b']},

  forge:{title:'火の国の行進',place:'探索（炎の炉）',bpm:128,gain:.95,parts:{
    a:{chords:'Gm|Gm|Eb|F|Gm|Gm|Eb|D',voice:'brass',bass:'march',arp:'stab',arpVoice:'pulse',pad:true,drums:'parade',
      lead:'G5.3 D5.3 G5.2 A5.4 Bb5.4|A5.6 F5.2 D5.8|G5.4 Bb5.4 Eb6.4 D6.4|C6.8 A5.8|Bb5.3 A5.3 G5.2 D6.8|F6.4 D6.4 Bb5.4 G5.4|G5.4 Bb5.4 Eb6.8|D6.8 F#5.4 A5.4'},
    b:{chords:'Cm|F|Bb|Eb|Cm|D|Gm|G',voice:'reed',second:'brass',bass:'push',arp:'spark',pad:true,drums:'trot',
      lead:'Eb6.6 D6.2 C6.8|C6.4 F6.4 Eb6.4 C6.4|D6.8 Bb5.8|G5.4 Bb5.4 Eb6.8|C6.4 Eb6.4 G6.8|F#6.6 D6.6 A5.4|Bb5.4 A5.4 G5.8|B5.8 D6.8'},
    c:{chords:'Cm|Gm|Cm|D|Eb|F|Gm|D',voice:'flute',bass:'long',arp:'slow',arpVoice:'keys',pad:true,drums:'half',
      lead:'G5.4 Eb5.4 C5.8|D5.4 G5.4 Bb5.8|C6.6 Bb5.2 G5.8|A5.12 r.4|Bb5.4 G5.4 Eb6.8|C6.4 A5.4 F5.8|G5.4 Bb5.4 D6.8|C6.4 A5.4 F#5.8'}
  },order:['a','b','a','c','b']},

  battle:{title:'ひらめきの剣',place:'戦闘（奇数の階）',bpm:150,gain:.88,parts:{
    a:{chords:'Am|F|G|Em|Am|F|G|E',voice:'brass',bass:'drive',arp:'rush',arpVoice:'pulse',pad:true,drums:'rock',
      lead:'E5.6 A5.6 B5.4|C6.6 B5.2 A5.4 F5.4|G5.6 A5.2 B5.4 D6.4|B5.12 G5.2 A5.2|C6.6 B5.6 A5.4|A5.4 G5.2 F5.2 A5.4 C6.4|D6.6 C6.6 B5.4|G#5.8 B5.4 E5.4'},
    b:{chords:'F|G|Em|Am|F|G|C|E',voice:'reed',second:'brass',bass:'gallop',arp:'spark',pad:true,drums:'rock',
      lead:'A5.3 C6.3 F6.6 E6.4|D6.6 B5.6 G5.4|B5.3 E6.3 G6.6 E6.4|C6.12 B5.2 C6.2|A5.3 C6.3 F6.6 G6.4|D6.6 G6.6 F6.4|E6.8 D6.4 C6.4|B5.8 G#5.4 B5.4'},
    c:{chords:'Dm|Am|Dm|E|Dm|F|G|E',voice:'flute',bass:'push',arp:'harp',pad:true,drums:'half',soft:.92,
      lead:'F5.6 E5.2 D5.8|E5.4 A5.8 r.4|F5.4 A5.4 D6.6 C6.2|B5.12 r.4|D6.6 C6.2 A5.8|C6.4 A5.4 F5.8|G5.4 B5.4 D6.8|E6.12 r.4'},
    d:{chords:'F|G|Em|Am|F|G|C|E',voice:'brass',second:'reed',bass:'gallop',arp:'rush',arpVoice:'pulse',pad:true,drums:'rock',up:3,
      lead:'A5.3 C6.3 F6.6 E6.4|D6.6 B5.6 G5.4|B5.3 E6.3 G6.6 E6.4|C6.12 B5.2 C6.2|A5.3 C6.3 F6.6 G6.4|D6.6 G6.6 F6.4|E6.8 D6.4 C6.4|B5.8 G#5.4 B5.4'},
    e:{chords:'Am|G|F|G|Am|G|F|E',bass:'drive',arp:'spark',arpVoice:'keys',pad:true,drums:'half',soft:.9}
  },order:['a','b','c','a','d','e']},

  clash:{title:'風を切って',place:'戦闘（偶数の階・強敵）',bpm:144,gain:.9,parts:{
    a:{chords:'Dm|Dm|Bb|C|Dm|Dm|Gm|A',voice:'reed',bass:'gallop',arp:'stab',arpVoice:'pulse',pad:true,drums:'rock',
      lead:'D5.3 A5.3 D6.2 C6.4 A5.4|F5.3 G5.3 A5.10|Bb5.3 A5.3 G5.2 F5.4 G5.4|E5.6 G5.6 C6.4|D5.3 A5.3 D6.2 E6.4 F6.4|E6.3 D6.3 C6.2 A5.8|Bb5.4 A5.4 G5.4 D6.4|C#6.8 E6.4 A5.4'},
    b:{chords:'Bb|C|Am|Dm|Bb|C|D|D',voice:'brass',second:'reed',bass:'drive',arp:'rush',arpVoice:'pulse',pad:true,drums:'rock',
      lead:'F6.6 D6.2 Bb5.8|G6.6 E6.2 C6.8|E6.4 C6.4 A5.4 C6.4|D6.12 E6.2 F6.2|G6.4 F6.4 D6.4 Bb5.4|E6.6 F6.6 G6.4|F#6.12 E6.2 D6.2|A5.4 D6.4 F#6.4 A6.4'},
    c:{chords:'Gm|Dm|Eb|A|Gm|Bb|C|A',voice:'flute',bass:'push',arp:'harp',pad:true,drums:'half',soft:.92,
      lead:'G5.4 Bb5.4 D6.8|A5.4 F5.4 D5.8|G5.4 Bb5.4 Eb6.6 D6.2|C#6.12 r.4|D6.4 G6.8 F6.4|D6.4 F6.8 D6.4|E6.4 C6.4 G5.4 E6.4|A5.12 r.4'},
    e:{chords:'Dm|C|Bb|C|Dm|C|Bb|A',bass:'gallop',arp:'spark',arpVoice:'keys',pad:true,drums:'half',soft:.9}
  },order:['a','b','c','a','b','e']},

  boss:{title:'番人の間',place:'ボス戦',bpm:158,gain:.86,parts:{
    a:{chords:'Em|Em|F|Em|Em|Em|C|B',voice:'brass',bass:'drive',arp:'stab',arpVoice:'pulse',pad:true,drums:'charge',
      lead:'E5.2 B5.2 r.2 B5.2 A5.4 B5.4|G5.2 A5.2 B5.4 E6.8|F6.4 E6.2 C6.2 A5.4 C6.4|B5.12 r.4|E5.2 B5.2 r.2 B5.2 D6.4 B5.4|E6.4 F#6.4 G6.8|G6.4 E6.4 C6.4 E6.4|D#6.8 B5.4 F#5.4'},
    b:{chords:'Am|D|G|C|Am|B|Em|Em',voice:'reed',second:'brass',bass:'gallop',arp:'rush',arpVoice:'pulse',pad:true,drums:'rock',
      lead:'C6.6 B5.2 A5.4 E6.4|D6.6 C6.2 A5.4 F#5.4|B5.6 A5.2 G5.4 D6.4|C6.12 D6.2 E6.2|C6.4 E6.4 A6.8|F#6.6 D#6.6 B5.4|G6.6 F#6.2 E6.8|E6.8 r.8'},
    c:{chords:'C|D|Em|Em|C|D|G|B',voice:'brass',second:'strings',bass:'push',arp:'spark',pad:true,drums:'half',
      lead:'E6.12 D6.2 C6.2|D6.8 A5.8|B5.8 E6.4 G6.4|F#6.4 E6.12|G6.12 F#6.2 E6.2|F#6.8 D6.8|G6.4 B5.4 D6.4 G6.4|F#6.12 D#6.4'},
    e:{chords:'Em|F|Em|F|Em|D|C|B',bass:'drive',arp:'spark',arpVoice:'keys',pad:true,drums:'half',soft:.9}
  },order:['a','b','c','a','b','e']},

  sage:{title:'ページをめくる音',place:'賢者の書庫・石板',bpm:72,gain:1.15,parts:{
    a:{chords:'C|G|Am|Em|F|C|Dm|G',voice:'flute',bass:'long',arp:'slow',arpVoice:'keys',pad:true,soft:.9,
      lead:'E5.8 G5.8|D5.12 r.4|C5.4 E5.4 A5.8|G5.12 r.4|A5.8 C6.8|G5.8 E5.8|F5.4 A5.4 D5.8|G5.12 r.4'},
    b:{chords:'FM7|G|Em|Am|FM7|G|C|C',bass:'long',arp:'drops',arpVoice:'bell',pad:true,soft:.85}
  },order:['a','b']}
};
