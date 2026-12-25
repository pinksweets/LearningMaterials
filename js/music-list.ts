/* js/music-list.ts — 探究の迷宮のBGMの一覧。葉モジュール（何もimportしない）。
   曲はすべてこの教材のためのオリジナル。書き出したMP3を music/ に置く。
   時刻はすべてMP3の先頭からの秒数。intro までが前奏で、end まで来たら start へ戻る。cues はフレーズの頭。
   end の前後と start の前後は同じ演奏なので、どこで戻っても継ぎ目は聞こえない。
   MP3を差し替えるときは、ファイル名の番号を上げる（端末には古い曲が残っているため）。 */
export interface Tune { title: string; place: string; file: string; intro: number; start: number; end: number; cues: number[] }
export const TUNES: Record<string, Tune>={
  camp:{title:'たき火のそばで',place:'拠点',file:'music/camp-1.mp3',intro:7.94609,start:11.85914,end:90.60671,cues:[7.946,15.772,23.598,31.424,39.25,47.077,54.903,62.759,70.615,78.654]},
  trail:{title:'まだ見ぬ扉へ',place:'探索（石の回廊・森の遺跡）',file:'music/trail-1.mp3',intro:8.12,start:12.12,end:112.12,cues:[8.12,16.12,24.12,32.12,40.12,48.12,56.12,64.12,72.12,80.12,84.12,92.12,100.12]},
  cavern:{title:'水鏡の回廊',place:'探索（青い洞窟・星の塔）',file:'music/cavern-1.mp3',intro:11.02909,start:16.48363,end:125.57454,cues:[11.029,21.938,32.847,43.756,54.665,65.575,76.484,87.393,98.302,109.211]},
  forge:{title:'火の国の行進',place:'探索（炎の炉）',file:'music/forge-1.mp3',intro:7.73905,start:11.54857,end:102.97714,cues:[7.739,15.358,22.977,30.596,38.215,45.834,53.453,61.072,68.691,76.31,83.93,91.549]},
  battle:{title:'ひらめきの剣',place:'戦闘（奇数の階）',file:'music/battle-1.mp3',intro:6.27385,start:9.35077,end:89.35077,cues:[6.274,12.428,18.582,24.735,30.889,37.043,43.197,49.351,55.505,61.658,67.812,73.966,80.12]},
  clash:{title:'風を切って',place:'戦闘（偶数の階・強敵）',file:'music/clash-1.mp3',intro:6.78667,start:10.12,end:90.12,cues:[6.787,13.453,20.12,26.787,33.453,40.12,46.787,53.453,60.12,66.787,73.453,80.12]},
  boss:{title:'番人の間',place:'ボス戦',file:'music/boss-1.mp3',intro:11.82732,start:14.75415,end:90.8517,cues:[11.827,17.681,23.535,29.388,35.242,41.096,46.949,52.803,58.657,64.51,70.364,76.218,82.071]},
  sage:{title:'ページをめくる音',place:'賢者の書庫・石板',file:'music/sage-1.mp3',intro:7.54424,start:14.81696,end:132.46449,cues:[7.544,22.25,36.956,51.662,66.368,81.074,95.78,110.486]},
};
/* 前に止めた時刻から、流し直す時刻を決める。フレーズの頭まで戻し、途中では始めない。 */
export function resumePoint(tune: Tune,at: number){
  const inside=at>=tune.end?tune.start+(at-tune.start)%(tune.end-tune.start):at;
  return tune.cues.filter(cue=>cue<=inside+.01).at(-1) ?? 0;
}
