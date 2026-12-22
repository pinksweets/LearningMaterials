/* js/dungeon-art.ts — 探究の迷宮の絵（icons/dungeon-art.png）の位置表。
   人物・宝箱などの一部は 0x72「16x16 DungeonTileset II」（CC0）、アイコン・くらげ・守護者・石板などは自作。 */
export const ART_URL='icons/dungeon-art.png';
/* 名前 → [左, 上, 幅, 高さ, コマ数] */
export const ART: Record<string, [number, number, number, number, number]>={
  angel:[184,190,16,16,8],
  armor:[0,114,16,28,9],
  banner:[320,242,10,13,4],
  bone:[480,242,9,5,1],
  books:[360,242,16,12,1],
  candle:[376,242,10,12,1],
  chest:[312,190,16,16,3],
  chort:[144,142,16,24,8],
  column:[216,40,16,38,1],
  crate:[360,190,16,16,1],
  crystal:[256,242,16,14,2],
  demon:[232,40,32,36,8],
  door:[0,0,64,40,1],
  down:[272,142,24,22,1],
  fire:[386,242,16,12,4],
  ghost:[338,142,16,20,4],
  goblin:[376,190,16,16,8],
  golem:[0,80,32,34,8],
  grass:[0,258,7,4,3],
  guardian:[64,0,40,40,6],
  hero:[144,114,16,28,9],
  'i-band':[0,210,16,16,1],
  'i-book':[16,210,16,16,1],
  'i-calendar':[32,210,16,16,1],
  'i-camp':[48,210,16,16,1],
  'i-charm':[64,210,16,16,1],
  'i-compass':[80,210,16,16,1],
  'i-flame':[96,210,16,16,1],
  'i-gem':[112,210,16,16,1],
  'i-glasses':[128,210,16,16,1],
  'i-heart':[144,210,16,16,1],
  'i-home':[160,210,16,16,1],
  'i-key':[176,210,16,16,1],
  'i-lamp':[192,210,16,16,1],
  'i-leaf':[208,210,16,16,1],
  'i-lock':[224,210,16,16,1],
  'i-map':[240,210,16,16,1],
  'i-menu':[256,210,16,16,1],
  'i-moon':[272,210,16,16,1],
  'i-onigiri':[288,210,16,16,1],
  'i-pen':[304,210,16,16,1],
  'i-potion':[320,210,16,16,1],
  'i-pouch':[336,210,16,16,1],
  'i-shield':[352,210,16,16,1],
  'i-skull':[368,210,16,16,1],
  'i-spark':[384,210,16,16,1],
  'i-stairsicon':[400,210,16,16,1],
  'i-star':[416,210,16,16,1],
  'i-sword':[432,210,16,16,1],
  'i-target':[448,210,16,16,1],
  'i-torch':[464,210,16,16,1],
  'i-trophy':[480,210,16,16,1],
  ice:[0,226,16,16,4],
  imp:[64,226,16,16,8],
  jelly:[0,40,36,40,6],
  logs:[462,242,18,10,1],
  mask:[0,170,16,20,8],
  mimic:[192,226,16,16,3],
  muddy:[240,226,16,16,4],
  necro:[128,170,16,20,4],
  ogre:[256,80,32,32,8],
  orc:[192,170,16,20,8],
  pebble:[489,242,7,5,2],
  sage:[288,114,16,28,9],
  shadow:[0,142,16,28,9],
  shaman:[320,170,16,20,8],
  shelf:[448,170,16,20,3],
  shroom:[288,242,16,14,2],
  skelet:[304,226,16,16,8],
  skullprop:[450,242,12,12,1],
  spring:[432,226,16,16,4],
  stairs:[496,226,16,16,1],
  swampy:[0,242,16,16,4],
  tablet:[128,190,16,18,1],
  tent:[296,142,42,21,1],
  tinyzombie:[64,242,16,16,8],
  torch:[144,190,10,18,4],
  wogol:[0,190,16,20,8],
  zombie:[192,242,16,16,4]
};
/* 立ち・歩きのコマ。書いていないものは全コマをくり返す。 */
export const RUNNERS=['hero','sage','armor','shadow','tinyzombie','goblin','imp','skelet','mask','orc','shaman','wogol','chort','angel','golem','ogre','demon'];
export const ART_STATE={image:null as HTMLImageElement | null,ready:false,waiting:[] as (()=>void)[]};
export function loadArt(done: ()=>void){
  if(ART_STATE.ready){done();return;}
  ART_STATE.waiting.push(done);
  if(ART_STATE.image || typeof Image!=='function')return;
  const image=new Image();
  ART_STATE.image=image;
  image.onload=()=>{ART_STATE.ready=true;ART_STATE.waiting.splice(0).forEach(run=>run());};
  image.src=ART_URL;
}
export function frameOf(sprite: string,time: number,moving=false,rate=7){
  const count=ART[sprite][4];
  if(count===1)return 0;
  // 守護者のまばたき（6コマ目）は、数回に1度だけにする。
  if(sprite==='guardian'){const beat=Math.floor(time*6);return beat%6===5&&Math.floor(beat/6)%3?4:beat%6;}
  if(!RUNNERS.includes(sprite))return Math.floor(time*rate)%count;
  return moving?4+Math.floor(time*11)%4:Math.floor(time*rate)%4;
}
export function drawArt(context: CanvasRenderingContext2D,sprite: string,frame: number,x: number,y: number,flip=false){
  // (x, y) は足もとの中央。
  const [left,top,w,h]=ART[sprite];
  if(!ART_STATE.ready)return;
  if(flip){context.save();context.translate(x,0);context.scale(-1,1);context.drawImage(ART_STATE.image,left+frame*w,top,w,h,-w/2,y-h,w,h);context.restore();}
  else context.drawImage(ART_STATE.image,left+frame*w,top,w,h,x-w/2,y-h,w,h);
}
/* 迷宮の目印にする、番人の小さな絵。 */
export function emblem(sprite: string,size=2){
  const [x,y,w,h]=ART[sprite];
  return `<i class="dgEmblem" aria-hidden="true" style="--x:${x};--y:${y};--w:${w};--h:${h};--k:${size}"></i>`;
}
/* 文章の中に置くアイコン。背景画像として表示し、読み上げからは外す。 */
export function icon(name: string,size=1){
  const [x,y]=ART['i-'+name];
  return `<i class="dgIcon" aria-hidden="true" style="--x:${x};--y:${y};--k:${size}"></i>`;
}
