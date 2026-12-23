/* js/dungeon.ts — 探究の迷宮（ローグライク）のルール。
   DOM・state・問題データに依存しない葉モジュール。乱数は引数で受け取り、node:test でそのまま検証できる。
   「正解＝攻撃」「灯り＝正解で補充」「封印＝敵を倒す（学ぶ）と解ける」が基本ルール。 */

export type Rng = () => number;
export type Phase = 'map' | 'battle' | 'aid' | 'read' | 'boon' | 'dead';
export type MobRole = 'theme' | 'review' | 'revenge' | 'elite' | 'boss';
export interface Mob { id: number; x: number; y: number; role: MobRole; name: string; sprite: string; hp: number; maxHp: number; dmg: number; awake: boolean; key: string | null; fixedKey?: string; tough?: number }
export interface MapObject { x: number; y: number; type: 'chest' | 'spring' | 'tablet' }
export interface Theme { sid: string; title: string; subject: string; hall?: string; exam?: { title: string; days: number } | null }
export interface FloorMap { w: number; h: number; tiles: string; seen: string; mobs: Mob[]; objs: MapObject[]; stairs: { x: number; y: number }; need: number; kills: number; boss: boolean; theme: Theme }
export interface Aid { key: string; step: 'read' | 'easy' | 'retry'; easyKey: string | null; misses: number; reads: number; revive: boolean }
export interface Run {
  base?: number;
  given?: number;
  feat?: { sid: string; shards: number; whole: boolean } | null;
  floor: number; x: number; y: number; hp: number; maxHp: number; atk: number; def: number; light: number; maxLight: number;
  combo: number; missStreak: number; phase: Phase; map: FloorMap; mobId: number | null; aid: Aid | null;
  boons: Record<string, number>; boonChoices: string[]; boonQueue: number; items: Record<string, number>;
  recent: string[]; revenge: { key: string; floor: number }[]; miss: Record<string, number>; stageMiss: Record<string, number>;
  guardUsed: boolean; revived: boolean; log: string;
  stats: { answered: number; correct: number; understood: number; shards: number; kills: number };
  floorStats: { answered: number; correct: number; shards: number };
}
export interface Meta { shards: number; hp: number; atk: number; light: number; sage: number; best: number; checkpoint: number; runs: number; understood: number; chestDate: string }
/* 教材ごとの迷宮の進み具合。run は、ほかの迷宮へ移っているあいだ預かる途中の冒険。 */
export interface Hall { best: number; checkpoint: number; sid: string; run: Run | null }
/* at＝いま入っている迷宮の id。run はその迷宮の冒険。かけらと永続強化（meta）は全部の迷宮で共通。 */
export interface DungeonSave { meta: Meta; run: Run | null; at: string; halls: Record<string, Hall> }

export const MAP_W=25, MAP_H=20;
export const SIGHT=7;
export const BOSS_EVERY=5;
export const LIGHT_PER_CORRECT=9;
export const BOON_PICKS=3;
// 画面側で使う一時的な値（歩行タイマーなど）。セーブには含めない。
export const DUNGEON_UI={walk:[] as { x: number; y: number }[],save:null as unknown,iris:false,scene:null as unknown,keys:false};

export const BOONS: Record<string, { name: string; icon: string; desc: string }>={
  sword:{name:'するどい筆',icon:'pen',desc:'こうげき力 +3'},
  heart:{name:'元気のおにぎり',icon:'onigiri',desc:'最大HP +8、HPも8回復'},
  shield:{name:'ノートの盾',icon:'shield',desc:'受けるダメージ −1'},
  combo:{name:'集中のハチマキ',icon:'band',desc:'連続正解ボーナスのダメージがさらに +25%'},
  drain:{name:'ひらめきの葉',icon:'leaf',desc:'正解するたびにHPが1回復'},
  lamp:{name:'大きなランプ',icon:'lamp',desc:'灯りの最大値 +30、灯り全回復'},
  eye:{name:'見通しのメガネ',icon:'glasses',desc:'次の階から、宝・階段の場所が最初から見える'},
  bag:{name:'かけら集めの袋',icon:'pouch',desc:'正解でもらえる「知識のかけら」+1'},
  calm:{name:'深呼吸のお守り',icon:'charm',desc:'各階で最初のまちがいはダメージなし'}
};
export const ITEMS: Record<string, { name: string; icon: string; desc: string }>={
  potion:{name:'回復ドリンク',icon:'potion',desc:'HPを15回復'},
  torch:{name:'たいまつ',icon:'torch',desc:'灯りを60回復'},
  compass:{name:'羅針盤',icon:'compass',desc:'この階の地図が全部見える'}
};
export const UPGRADES: Record<'hp' | 'atk' | 'light' | 'sage', { name: string; icon: string; desc: string; base: number }>={
  hp:{name:'体力づくり',icon:'heart',desc:'最大HP +4',base:20},
  atk:{name:'筆の手入れ',icon:'pen',desc:'こうげき力 +1',base:25},
  light:{name:'ランプの手入れ',icon:'lamp',desc:'灯りの最大値 +10',base:15},
  sage:{name:'賢者との絆',icon:'book',desc:'賢者の書庫で理解したときの回復 +3',base:20}
};
export const UPGRADE_MAX=10;
export const BIOMES=['石の回廊','青い洞窟','森の遺跡','炎の炉','星の塔'];
/* 階層ごとの敵。sprite は js/dungeon-art.ts の絵の名前。各階層の STURDY だけは、たおすのに3問かかる。 */
const MOBS=[
  [['goblin','あわてんぼゴブリン'],['tinyzombie','ねぼけゾンビ'],['skelet','カラカラどくろ']],
  [['ice','こおりのうたたね'],['muddy','どろんこもどき'],['goblin','みずたまゴブリン']],
  [['mask','ひっかけ仮面'],['swampy','ぬまのうっかり'],['zombie','はっぱきりかぶ']],
  [['imp','いたずらインプ'],['chort','いじわるチョルト'],['wogol','せっかちウォゴル']],
  [['necro','ささやく影ぼうし'],['shaman','まじない仮面'],['angel','まよえる天使']]
];
const STURDY=['skelet','ice','zombie','chort','shaman'];
const BOSSES=[['ogre','門番オーガ'],['jelly','青の大くらげ'],['golem','森のぬし'],['demon','炎の魔神'],['guardian','星の守護者']];

export function floorName(floor: number){return '地下'+floor+'階';}
/* base＝教材ごとに変える、最初の5階の景色。 */
export function biomeIndex(floor: number,base=0){return (Math.floor((floor-1)/BOSS_EVERY)+base)%BIOMES.length;}
export function isBossFloor(floor: number){return floor%BOSS_EVERY===0;}

/* ---------- セーブデータ ---------- */
export function emptyMeta(): Meta {return {shards:0,hp:0,atk:0,light:0,sage:0,best:0,checkpoint:0,runs:0,understood:0,chestDate:''};}
/* 旧データ・壊れたデータは初期値で補う。冒険の途中経過は形が合わなければ捨て、成長（meta）は残す。 */
export function normalizeDungeon(raw: unknown): DungeonSave {
  const source=(raw && typeof raw==='object'?raw:{}) as { meta?: Record<string, unknown>; run?: Run; at?: unknown; halls?: Record<string, Partial<Hall>> };
  const meta=emptyMeta();
  if(source.meta && typeof source.meta==='object')Object.keys(meta).forEach(key=>{
    const value=source.meta[key];
    if(key==='chestDate'){if(typeof value==='string')meta.chestDate=value;}
    else if(typeof value==='number' && Number.isFinite(value) && value>=0)meta[key]=Math.floor(value);
  });
  const count=(value: unknown)=>typeof value==='number' && Number.isFinite(value) && value>=0?Math.floor(value):0;
  const halls: Record<string, Hall>={};
  if(source.halls && typeof source.halls==='object')Object.entries(source.halls).forEach(([id,hall])=>{
    if(!hall || typeof hall!=='object')return;
    halls[id]={best:count(hall.best),checkpoint:count(hall.checkpoint),sid:typeof hall.sid==='string'?hall.sid:'',run:validRun(hall.run)?refreshRun(hall.run):null};
  });
  return {meta,run:validRun(source.run)?refreshRun(source.run):null,at:typeof source.at==='string'?source.at:'',halls};
}
export function hallState(save: DungeonSave,id: string){return save.halls[id] ||= {best:0,checkpoint:0,sid:'',run:null};}
/* 別の教材の迷宮へ移る。いまの冒険は、その迷宮に預けておく。 */
export function moveToHall(save: DungeonSave,id: string){
  if(save.at===id)return;
  if(save.at)hallState(save,save.at).run=save.run;
  const next=hallState(save,id);
  save.at=id;save.run=next.run;next.run=null;
}
/* 以前の版の途中経過に、いまの敵の姿と丈夫さをわりあてる。階・HP・持ち物・出題はそのまま続ける。 */
function refreshRun(run: Run){
  const old=run.map.mobs.filter(mob=>typeof mob.sprite!=='string');
  const biome=biomeIndex(run.floor,run.base), special: Partial<Record<MobRole,string[]>>={boss:BOSSES[biome],review:['ghost','わすれんぼう'],revenge:['shadow','リベンジの影'],elite:['armor','まよいのよろい']};
  old.forEach(mob=>{[mob.sprite,mob.name]=special[mob.role]||MOBS[biome][mob.id%MOBS[biome].length];delete (mob as Mob & { icon?: string }).icon;});
  // 手ごたえの決まりがない版の敵は、減っている割合を保って、いまの丈夫さにそろえる。
  run.map.mobs.filter(mob=>!(mob.tough>0)).forEach(mob=>{
    const stats=mobStats(run.floor,mob.role,mob.sprite), left=mob.maxHp>0?Math.min(1,mob.hp/mob.maxHp):1;
    mob.hp=Math.max(1,Math.round(stats.hp*left));mob.maxHp=stats.hp;mob.tough=stats.tough;mob.dmg=stats.dmg;
  });
  return run;
}
function validRun(run: Run | null | undefined){
  if(!run || typeof run!=='object' || !run.map)return false;
  const map=run.map, cells=map.w*map.h;
  const numbers=[run.floor,run.x,run.y,run.hp,run.maxHp,run.atk,run.def,run.light,run.maxLight,run.combo,run.missStreak,run.boonQueue,map.need,map.kills];
  return numbers.every(Number.isFinite) && ['map','battle','aid','read','boon','dead'].includes(run.phase)
    && typeof map.tiles==='string' && map.tiles.length===cells && typeof map.seen==='string' && map.seen.length===cells
    && Array.isArray(map.mobs) && Array.isArray(map.objs) && !!map.stairs && !!map.theme
    && Array.isArray(run.recent) && Array.isArray(run.revenge) && Array.isArray(run.boonChoices)
    && [run.boons,run.items,run.miss,run.stageMiss,run.stats,run.floorStats].every(value=>value && typeof value==='object')
    && (run.phase!=='aid' || !!run.aid) && (run.phase!=='battle' || !!currentMob(run));
}

/* ---------- 地図 ---------- */
export function tileAt(map: FloorMap,x: number,y: number){return x<0||y<0||x>=map.w||y>=map.h?'#':map.tiles[y*map.w+x];}
/* '.'＝床、'#'＝壁、'~'＝水面・溶岩・星空（見通せるが歩けない）。 */
export function walkable(map: FloorMap,x: number,y: number){return tileAt(map,x,y)==='.';}
export function isSeen(map: FloorMap,x: number,y: number){return map.seen[y*map.w+x]==='1';}
export function mobAt(map: FloorMap,x: number,y: number){return map.mobs.find(mob=>mob.x===x&&mob.y===y);}
export function objectAt(map: FloorMap,x: number,y: number){return map.objs.find(obj=>obj.x===x&&obj.y===y);}
export function currentMob(run: Run){return run.map.mobs.find(mob=>mob.id===run.mobId) || null;}
function pick<T>(list: readonly T[],rng: Rng){return list[Math.min(list.length-1,Math.floor(rng()*list.length))];}
export function shuffled<T>(list: readonly T[],rng: Rng){
  const out=list.slice();
  for(let i=out.length-1;i>0;i--){const j=Math.min(i,Math.floor(rng()*(i+1)));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
type Room = { x: number; y: number; w: number; h: number; cx: number; cy: number; hall: boolean };
const SECTOR_W=8, SECTOR_H=6;
/* 3×3の区画に大きさの違う部屋を置き、曲がった通路でつなぐ。必ず全部屋に歩いて行ける。 */
export function carveMap(rng: Rng,arena=-1){
  const grid=Array.from({length:MAP_H},()=>Array<string>(MAP_W).fill('#')), between=(a: number,b: number)=>a+Math.min(b-a,Math.floor(rng()*(b-a+1)));
  // 小部屋にする区画。通路の分かれ道だけになり、地図の形に変化が出る。
  const halls=new Set(shuffled([0,1,2,3,4,5,6,7,8].filter(i=>i!==arena),rng).slice(0,between(0,1)));
  const rooms: Room[]=[];
  for(let i=0;i<9;i++){
    const left=1+i%3*SECTOR_W, top=2+Math.floor(i/3)*SECTOR_H, hall=halls.has(i);
    const w=i===arena?7:hall?1:between(4,7), h=i===arena?5:hall?1:between(3,5);
    const x=left+between(hall?1:0,Math.max(0,SECTOR_W-1-w-(hall?1:0))), y=top+between(hall?1:0,Math.max(0,SECTOR_H-1-h-(hall?1:0)));
    rooms.push({x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2),hall});
    for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++)grid[py][px]='.';
  }
  const dig=(x: number,y: number)=>{grid[y][x]='.';};
  const link=(a: number,b: number)=>{
    const from=rooms[a], to=rooms[b], across=b===a+1;
    // 向かい合う位置があればまっすぐ、なければ間の壁の中で1回曲がる。
    const low=across?Math.max(from.y,to.y):Math.max(from.x,to.x), high=across?Math.min(from.y+from.h,to.y+to.h)-1:Math.min(from.x+from.w,to.x+to.w)-1;
    const shared=low<=high?between(low,high):-1;
    if(across){
      const y1=shared>=0?shared:from.cy, y2=shared>=0?shared:to.cy, bend=between(from.x+from.w,to.x-1);
      for(let x=from.x+from.w;x<=bend;x++)dig(x,y1);
      for(let y=Math.min(y1,y2);y<=Math.max(y1,y2);y++)dig(bend,y);
      for(let x=bend;x<to.x;x++)dig(x,y2);
    }else{
      const x1=shared>=0?shared:from.cx, x2=shared>=0?shared:to.cx, bend=between(from.y+from.h,to.y-1);
      for(let y=from.y+from.h;y<=bend;y++)dig(x1,y);
      for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x++)dig(x,bend);
      for(let y=bend;y<to.y;y++)dig(x2,y);
    }
  };
  const edges: number[][]=[];
  for(let i=0;i<9;i++){if(i%3<2)edges.push([i,i+1]);if(i<6)edges.push([i,i+3]);}
  const group=rooms.map((_,i)=>i), root=(i: number): number=>group[i]===i?i:root(group[i]);
  shuffled(edges,rng).forEach(([a,b])=>{
    if(root(a)!==root(b)){group[root(a)]=root(b);link(a,b);}
    else if(rng()<.3)link(a,b);
  });
  // 広い部屋には、まわりを歩ける池か柱を置く。
  rooms.forEach((room,i)=>{
    if(i===arena){[[1,1],[5,1],[1,3],[5,3]].forEach(([dx,dy])=>{grid[room.y+dy][room.x+dx]='#';});return;}
    if(room.w>=5&&room.h>=4){
      if(rng()<.55){for(let y=room.y+1;y<room.y+room.h-1;y++)for(let x=room.x+(room.w>5?2:1);x<room.x+room.w-(room.w>5?2:1);x++)grid[y][x]='~';}
      else if(room.h===5){grid[room.y+2][room.x+1]='#';grid[room.y+2][room.x+room.w-2]='#';}
    }
  });
  // 壁の奥にのぞく池。床の形は変えないので、道はふさがらない。
  for(let n=0;n<7;n++){
    const x=between(2,MAP_W-5), y=between(2,MAP_H-4), w=between(2,3), h=2;
    let clear=true, shore=false;
    for(let py=y-1;py<=y+h;py++)for(let px=x-1;px<=x+w;px++){
      const inside=py>=y&&py<y+h&&px>=x&&px<x+w;
      if(inside&&grid[py][px]!=='#')clear=false;
      if(!inside&&grid[py][px]==='.')shore=true;
    }
    if(clear&&shore)for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++)grid[py][px]='~';
  }
  return {tiles:grid.map(row=>row.join('')).join(''),rooms};
}
/* 主人公から見通せるマス。壁の向こうは見えない。灯りがないときは足もとだけ。 */
export function visibleCells(run: Run){
  const {map}=run, out=new Uint8Array(map.w*map.h), range=run.light>0?SIGHT:1.5;
  const clear=(x0: number,y0: number,x1: number,y1: number)=>{
    const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
    for(let i=1;i<n;i++)if(tileAt(map,Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n))==='#')return false;
    return true;
  };
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
    if(tileAt(map,x,y)==='#' || Math.hypot(x-run.x,y-run.y)>range)continue;
    // 角ごしの見落としで床に穴があかないよう、少しずらした線も試す。
    if([[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35]].some(([dx,dy])=>clear(run.x+dx,run.y+dy,x,y)||clear(x+dx,y+dy,run.x,run.y)))out[y*map.w+x]=1;
  }
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
    if(tileAt(map,x,y)!=='#')continue;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(tileAt(map,x+dx,y+dy)!=='#'&&out[(y+dy)*map.w+x+dx]===1)out[y*map.w+x]=2;
  }
  return out;
}
/* いま見えているマスを、地図に書きこむ。 */
export function reveal(run: Run){
  const seen=run.map.seen.split('');
  visibleCells(run).forEach((value,index)=>{if(value)seen[index]='1';});
  run.map.seen=seen.join('');
}
export function revealAll(run: Run){run.map.seen='1'.repeat(run.map.w*run.map.h);}

/* tough＝どれだけ強くなっても、たおすのに必要な正解の数。HPは tough 等分した目もりで、1回の攻撃では1目もりまでしか減らない。
   目もりは深い階ほど大きいので、こうげき力が足りないと、その分だけ多くの正解がいる。 */
/* 1体と長く向き合うので、反撃は軽めにして、1階を進むあいだに受ける量をそろえる。 */
export function mobStats(floor: number,role: MobRole,sprite=''){
  const tough=role==='boss'?5+Math.min(3,Math.floor(floor/BOSS_EVERY)):role==='elite'?4:STURDY.includes(sprite)?3:2;
  const strong=role==='boss'||role==='elite', notch=Math.round((9.3+floor*.7)*(strong?1.15:1)), dmg=Math.round(4+floor*1.1)+(strong?1:0);
  return {hp:notch*tough,dmg,tough};
}
/* 1回の攻撃。rest＝目もりをこえて余った力があったかどうか。 */
export function strikeMob(mob: Mob,power: number){
  const notch=Math.ceil(mob.maxHp/(mob.tough||1));
  return {damage:Math.min(power,notch,mob.hp),rest:power>notch};
}
export function strikePower(run: Run,combo: number){return Math.round(run.atk*comboRate(run,combo));}
/* このまま正解しつづけたとき、あと何問でたおせるか。 */
export function hitsLeft(run: Run){
  const mob=currentMob(run);
  if(!mob)return 0;
  let hits=0;
  for(let hp=mob.hp;hp>0;hits++)hp-=strikeMob({...mob,hp},Math.max(1,strikePower(run,run.combo+hits+1))).damage;
  return hits;
}
export function createFloor(floor: number,theme: Theme,rng: Rng,options: { revenge?: string[]; tablet?: boolean; review?: boolean | number; base?: number }={}){
  const boss=isBossFloor(floor), biome=biomeIndex(floor,options.base), arena=boss?pick([0,1,2,6,7,8],rng):-1;
  const {tiles,rooms}=carveMap(rng,arena);
  const order=shuffled(rooms.map((_,i)=>i).filter(i=>!rooms[i].hall),rng), startIndex=order.find(i=>i!==arena);
  // 階段は、スタートからいちばん遠い部屋に置く。
  const distance=(i: number)=>Math.abs(i%3-startIndex%3)+Math.abs(Math.floor(i/3)-Math.floor(startIndex/3));
  const far=boss?arena:order.filter(i=>i!==startIndex).sort((a,b)=>distance(b)-distance(a))[0];
  const start=rooms[startIndex], end=rooms[far], floorCell=(room: Room)=>nearestFloor(tiles,room.cx,room.cy);
  const from=floorCell(start), goal=floorCell(end);
  const map: FloorMap={w:MAP_W,h:MAP_H,tiles,seen:'0'.repeat(MAP_W*MAP_H),mobs:[],objs:[],stairs:goal,need:0,kills:0,boss,theme};
  const rest=order.filter(i=>i!==startIndex&&i!==far), used=new Set([from.x+','+from.y,goal.x+','+goal.y]);
  const place=(room: Room)=>{
    const cells: { x: number; y: number }[]=[];
    for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)if(!used.has(x+','+y)&&tiles[y*MAP_W+x]==='.')cells.push({x,y});
    if(!cells.length)return null;
    const cell=pick(cells,rng);used.add(cell.x+','+cell.y);return cell;
  };
  const addMob=(room: Room,role: MobRole,fixedKey?: string)=>{
    const cell=place(room);if(!cell)return;
    const [sprite,name]=role==='boss'?BOSSES[biome]:role==='review'?['ghost','わすれんぼう']:role==='revenge'?['shadow','リベンジの影']:role==='elite'?['armor','まよいのよろい']:pick(MOBS[biome],rng);
    const stats=mobStats(floor,role,sprite);
    map.mobs.push({id:map.mobs.length+1,x:cell.x,y:cell.y,role,name,sprite,hp:stats.hp,maxHp:stats.hp,dmg:stats.dmg,tough:stats.tough,awake:false,key:null,...(fixedKey?{fixedKey}:{})});
  };
  const roles: [MobRole,string?][]=(options.revenge||[]).slice(0,2).map(key=>['revenge',key]);
  const total=boss?2:4+(floor>6?1:0);
  if(!boss && floor>=3 && rng()<.55)roles.push(['elite']);
  for(let n=Math.min(2,Number(options.review||0));n>0 && roles.length<total;n--)roles.push(['review']);
  while(roles.length<total)roles.push(['theme']);
  roles.slice(0,total).forEach(([role,key],i)=>addMob(rooms[rest[i%rest.length]],role,key));
  if(boss)addMob(end,'boss');
  map.need=boss?1:Math.min(3,map.mobs.length);
  const objectRooms=shuffled(rest,rng), addObject=(type: MapObject['type'],room: Room)=>{const cell=place(room);if(cell)map.objs.push({...cell,type});};
  if(options.tablet)addObject('tablet',start);
  addObject('chest',rooms[objectRooms[0]]);
  if(rng()<.5)addObject('chest',rooms[objectRooms[1%objectRooms.length]]);
  if(boss || rng()<.45)addObject('spring',rooms[objectRooms[2%objectRooms.length]]);
  return {map,x:from.x,y:from.y};
}
/* 部屋の中央に柱や池があるときは、いちばん近い床を使う。 */
function nearestFloor(tiles: string,cx: number,cy: number){
  let best={x:cx,y:cy}, gap=Infinity;
  for(let i=0;i<tiles.length;i++){
    const x=i%MAP_W, y=Math.floor(i/MAP_W), d=Math.abs(x-cx)+Math.abs(y-cy);
    if(tiles[i]==='.'&&d<gap){gap=d;best={x,y};}
  }
  return best;
}
export function enterFloor(run: Run,floor: number,theme: Theme,rng: Rng,options: Parameters<typeof createFloor>[3]={}){
  const made=createFloor(floor,theme,rng,{...options,base:run.base||0});
  Object.assign(run,{floor,map:made.map,x:made.x,y:made.y,phase:'map',mobId:null,aid:null,guardUsed:false,stageMiss:{},floorStats:{answered:0,correct:0,shards:0}});
  run.log=made.map.boss?'強い気配がする…。ボスをたおすと、次の階層への道がひらくよ。':'敵を'+made.map.need+'体たおすと、階段の封印がとけるよ。';
  if(run.boons.eye){
    const seen=run.map.seen.split('');
    [run.map.stairs,...run.map.objs].forEach(({x,y})=>{seen[y*run.map.w+x]='1';});
    run.map.seen=seen.join('');
  }
  reveal(run);
  return run;
}
export function createRun(meta: Meta,from: number,streak: number,theme: Theme,rng: Rng,options: Parameters<typeof createFloor>[3]={}): Run {
  const maxHp=30+meta.hp*4+Math.min(10,Math.max(0,streak-1)), maxLight=160+meta.light*10;
  const run={floor:from,x:0,y:0,hp:maxHp,maxHp,atk:10+meta.atk,def:0,light:maxLight,maxLight,combo:0,missStreak:0,phase:'map',map:null,mobId:null,aid:null,
    boons:{},boonChoices:[],boonQueue:0,items:{potion:1},recent:[],revenge:[],miss:{},stageMiss:{},guardUsed:false,revived:false,log:'',
    stats:{answered:0,correct:0,understood:0,shards:0,kills:0},floorStats:{answered:0,correct:0,shards:0}} as Run;
  run.base=options.base||0;
  enterFloor(run,from,theme,rng,options);
  // 途中の階から始めるときは、そこまでの分の強化を受け取る。選ぶのは最後の3つだけにして、すぐ出発できるようにする。
  if(from>1){
    run.given=Math.max(0,from-1-BOON_PICKS);
    for(let i=0;i<run.given;i++){offerBoons(run,1,rng);takeBoon(run,run.boonChoices[0],rng);}
    offerBoons(run,Math.min(BOON_PICKS,from-1),rng);
  }
  return run;
}

/* ---------- 移動 ---------- */
export function findPath(run: Run,tx: number,ty: number){
  const {map}=run, start=run.y*map.w+run.x, goal=ty*map.w+tx;
  if(start===goal || !walkable(map,tx,ty) || !isSeen(map,tx,ty))return [];
  const previous=new Map<number, number>([[start,-1]]), queue=[start];
  while(queue.length){
    const cell=queue.shift(), x=cell%map.w, y=Math.floor(cell/map.w);
    if(cell===goal)break;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx, ny=y+dy, next=ny*map.w+nx;
      if(!walkable(map,nx,ny) || !isSeen(map,nx,ny) || previous.has(next) || (next!==goal && mobAt(map,nx,ny)))continue;
      previous.set(next,cell);queue.push(next);
    }
  }
  if(!previous.has(goal))return [];
  const path: { x: number; y: number }[]=[];
  for(let cell=goal;cell!==start;cell=previous.get(cell))path.unshift({x:cell%map.w,y:Math.floor(cell/map.w)});
  return path;
}
/* 歩いて行ける、見えている床をすべて調べる。 */
function reachable(run: Run){
  const {map}=run, distance=new Map<number, number>([[run.y*map.w+run.x,0]]), queue=[run.y*map.w+run.x];
  for(let i=0;i<queue.length;i++){
    const cell=queue[i], x=cell%map.w, y=Math.floor(cell/map.w);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next=(y+dy)*map.w+x+dx;
      if(walkable(map,x+dx,y+dy)&&isSeen(map,x+dx,y+dy)&&!distance.has(next)&&!mobAt(map,x+dx,y+dy)){distance.set(next,distance.get(cell)+1);queue.push(next);}
    }
  }
  return distance;
}
/* 壁や見えない場所をタップしたときは、そこにいちばん近い床まで歩く。 */
export function approach(run: Run,tx: number,ty: number){
  const direct=findPath(run,tx,ty);
  if(direct.length || (tx===run.x&&ty===run.y))return direct;
  let best=-1, score=Infinity;
  reachable(run).forEach((steps,cell)=>{
    const value=Math.hypot(cell%run.map.w-tx,Math.floor(cell/run.map.w)-ty)*100+steps;
    if(value<score){score=value;best=cell;}
  });
  return best<0?[]:findPath(run,best%run.map.w,Math.floor(best/run.map.w));
}
/* 「おまかせ」：ひらいた階段、見えている宝、敵、まだ見ていない場所の順に、次の行き先を決める。 */
export function nextGoal(run: Run){
  const {map}=run, distance=reachable(run), steps=(x: number,y: number)=>{const path=findPath(run,x,y);return path.length||Infinity;};
  const nearest=<T extends { x: number; y: number }>(list: T[])=>list.map(item=>({item,n:steps(item.x,item.y)})).filter(entry=>entry.n<Infinity).sort((a,b)=>a.n-b.n)[0]?.item||null;
  const open=stairsOpen(run), seen=(item: { x: number; y: number })=>isSeen(map,item.x,item.y);
  // 目の前まで追ってきた敵は、よけて行き来をくり返さず、先に相手をする。
  const chaser=open?null:map.mobs.find(mob=>mob.awake&&mob.role!=='boss'&&steps(mob.x,mob.y)<=2);
  if(chaser)return chaser;
  const prize=nearest(map.objs.filter(obj=>seen(obj)&&(obj.type!=='spring'||run.hp<run.maxHp*.7)));
  if(prize)return prize;
  if(open&&seen(map.stairs)&&steps(map.stairs.x,map.stairs.y)<Infinity)return map.stairs;
  if(!open){const foe=nearest(map.mobs.filter(mob=>seen(mob)&&(mob.role!=='boss'||map.mobs.length===1||map.boss)));if(foe)return foe;}
  let frontier: { x: number; y: number } | null=null, best=Infinity;
  distance.forEach((n,cell)=>{
    const x=cell%map.w, y=Math.floor(cell/map.w);
    if(n&&n<best&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!isSeen(map,x+dx,y+dy))){best=n;frontier={x,y};}
  });
  return frontier||nearest(map.mobs.filter(seen));
}
/* 1歩進む。敵にふれたら戦闘へ。戻り値は、続けて歩くのを止める理由（なければ空文字）。 */
export function step(run: Run,x: number,y: number,rng: Rng): '' | 'wall' | 'battle' | 'object' | 'stairs' | 'spotted' | 'dead' {
  if(run.phase!=='map' || Math.abs(x-run.x)+Math.abs(y-run.y)!==1 || !walkable(run.map,x,y))return 'wall';
  const {map}=run, target=mobAt(map,x,y);
  if(target){startBattle(run,target);return 'battle';}
  run.x=x;run.y=y;
  if(run.light>0){run.light--;if(run.light===0)run.log='灯りが消えた！ 正解するか、たいまつを使うとまた明るくなるよ。';}
  else{
    run.hp--;run.log='暗やみで体力がけずられる…。敵に正解すると灯りがともるよ。';
    if(run.hp<=0){run.hp=0;run.phase='dead';return 'dead';}
  }
  const known=new Set(map.mobs.filter(mob=>isSeen(map,mob.x,mob.y)).map(mob=>mob.id));
  reveal(run);
  const spotted=map.mobs.some(mob=>isSeen(map,mob.x,mob.y)&&!known.has(mob.id));
  for(const mob of map.mobs){
    const gap=Math.abs(mob.x-run.x)+Math.abs(mob.y-run.y);
    if(gap<=2)mob.awake=true;
    if(mob.role==='boss' || !mob.awake || gap>5 || rng()>.5)continue;
    const moves=[[Math.sign(run.x-mob.x),0],[0,Math.sign(run.y-mob.y)]].filter(([dx,dy])=>(dx||dy)&&walkable(map,mob.x+dx,mob.y+dy));
    for(const [dx,dy] of moves){
      const nx=mob.x+dx, ny=mob.y+dy;
      if(nx===run.x&&ny===run.y){startBattle(run,mob);run.log=mob.name+'が飛びかかってきた！';return 'battle';}
      if(mobAt(map,nx,ny)||objectAt(map,nx,ny)||(map.stairs.x===nx&&map.stairs.y===ny))continue;
      mob.x=nx;mob.y=ny;break;
    }
  }
  if(objectAt(map,x,y))return 'object';
  if(map.stairs.x===x&&map.stairs.y===y)return 'stairs';
  return spotted?'spotted':'';
}
export function startBattle(run: Run,mob: Mob){run.mobId=mob.id;run.phase='battle';}
export function leaveBattle(run: Run){run.mobId=null;run.phase='map';run.combo=0;run.log='いったん距離をとった。敵は同じ問題をかまえて待っているよ。';}
export function stairsOpen(run: Run){return run.map.boss?!run.map.mobs.some(mob=>mob.role==='boss'):run.map.kills>=run.map.need;}
export function sealLeft(run: Run){return stairsOpen(run)?0:run.map.boss?1:run.map.need-run.map.kills;}

/* 足元のものを使う。石板は読む画面へ移る。 */
export function useObject(run: Run,rng: Rng){
  const obj=objectAt(run.map,run.x,run.y);
  if(!obj)return '';
  if(obj.type==='tablet'){run.phase='read';return '';}
  run.map.objs=run.map.objs.filter(item=>item!==obj);
  if(obj.type==='spring'){
    const heal=Math.ceil(run.maxHp*.4);run.hp=Math.min(run.maxHp,run.hp+heal);
    return run.log='回復の泉だ！ HPが'+heal+'回復した。';
  }
  if(rng()<.3){gainShards(run,6);return run.log='宝箱から知識のかけらを6こ見つけた！';}
  const id=pick(Object.keys(ITEMS),rng);
  run.items[id]=(run.items[id]||0)+1;
  return run.log=ITEMS[id].name+'を手に入れた！';
}
export function finishTablet(run: Run){
  run.map.objs=run.map.objs.filter(obj=>obj.type!=='tablet');
  run.phase='map';run.light=Math.min(run.maxLight,run.light+30);gainShards(run,3);
  run.log='石板を読んだ！ 灯り+30、かけら+3。';
}
export function useItem(run: Run,id: string){
  if(!ITEMS[id] || !(run.items[id]>0) || run.phase!=='map')return false;
  if(id==='potion'){if(run.hp>=run.maxHp)return false;run.hp=Math.min(run.maxHp,run.hp+15);}
  if(id==='torch'){if(run.light>=run.maxLight)return false;run.light=Math.min(run.maxLight,run.light+60);reveal(run);}
  if(id==='compass')revealAll(run);
  run.items[id]--;
  run.log=ITEMS[id].name+'を使った。';
  return true;
}
export function gainShards(run: Run,n: number){run.stats.shards+=n;run.floorStats.shards+=n;return n;}

/* ---------- 戦闘（正解＝攻撃） ---------- */
export interface Outcome { correct: boolean; damage: number; taken: number; killed: boolean; shards: number; aid: boolean; dead: boolean; combo: number; guarded: boolean; mobName: string; rest: number }
export function comboRate(run: Run,combo=run.combo){return combo>=3?1.5+(run.boons.combo||0)*.25:1;}
export function resolveBattle(run: Run,key: string,correct: boolean,rng: Rng): Outcome {
  const mob=currentMob(run), sid=key.split('-')[0];
  const out: Outcome={correct,damage:0,taken:0,killed:false,shards:0,aid:false,dead:false,combo:0,guarded:false,mobName:mob.name,rest:0};
  count(run,correct);remember(run,key);
  if(correct){
    run.combo++;run.missStreak=0;out.combo=run.combo;
    if(mob.fixedKey===key){delete run.miss[key];run.revenge=run.revenge.filter(item=>item.key!==key);}
    const strike=strikeMob(mob,strikePower(run,run.combo));
    out.damage=strike.damage;
    // 目もりをこえた分の力は、体力にまわる。強くなるほど、長く戦える。
    out.rest=strike.rest&&run.hp<run.maxHp?1:0;
    out.shards=gainShards(run,1+(run.boons.bag||0)+(mob.fixedKey===key?2:0));
    run.light=Math.min(run.maxLight,run.light+LIGHT_PER_CORRECT);
    run.hp=Math.min(run.maxHp,run.hp+out.rest+(run.boons.drain||0));
    out.killed=hitMob(run,mob,out.damage,rng);
    return out;
  }
  run.combo=0;run.missStreak++;
  run.miss[key]=(run.miss[key]||0)+1;run.stageMiss[sid]=(run.stageMiss[sid]||0)+1;
  if(run.boons.calm && !run.guardUsed){run.guardUsed=true;out.guarded=true;}
  else{out.taken=Math.max(1,mob.dmg-run.def);run.hp=Math.max(0,run.hp-out.taken);}
  if(run.hp<=0){
    // 冒険につき1度だけ、つまずいた問題を理解し直せば立ち上がれる。
    if(run.revived){out.dead=true;run.phase='dead';return out;}
    run.revived=true;out.aid=true;startAid(run,key,true);return out;
  }
  if(needsAid(run,key)){out.aid=true;startAid(run,key);return out;}
  addRevenge(run,key);mob.key=null;delete mob.fixedKey;
  return out;
}
/* 学習の補助に入る条件：同じ問題を2回まちがえた／2問続けてまちがえた／同じ単元で3回つまずいた。 */
export function needsAid(run: Run,key: string){return run.miss[key]>=2 || run.missStreak>=2 || run.stageMiss[key.split('-')[0]]>=3;}
function count(run: Run,correct: boolean){
  run.stats.answered++;run.floorStats.answered++;
  if(correct){run.stats.correct++;run.floorStats.correct++;}
}
function remember(run: Run,key: string){run.recent=[...run.recent.filter(item=>item!==key),key].slice(-40);}
function addRevenge(run: Run,key: string){
  run.revenge=[...run.revenge.filter(item=>item.key!==key),{key,floor:run.floor+1}].slice(-20);
}
function hitMob(run: Run,mob: Mob,damage: number,rng: Rng){
  mob.hp=Math.max(0,mob.hp-damage);mob.key=null;
  if(mob.fixedKey && !run.revenge.some(item=>item.key===mob.fixedKey && item.floor<=run.floor))delete mob.fixedKey;
  if(mob.hp>0){run.phase='battle';return false;}
  run.map.mobs=run.map.mobs.filter(item=>item!==mob);
  run.map.kills++;run.stats.kills++;run.mobId=null;run.phase='map';
  if(mob.role==='boss'){gainShards(run,15);run.log=mob.name+'をたおした！ 階段がひらいた！';}
  else if(mob.role==='elite'){gainShards(run,4);run.items.potion=(run.items.potion||0)+1;run.log='強敵をたおした！ 回復ドリンクとかけら4こを手に入れた。';}
  else{
    const left=sealLeft(run);
    run.log=mob.name+'をたおした！ '+(left?'封印まであと'+left+'体。':'階段の封印がとけている！');
    if(rng()<.12){run.items.torch=(run.items.torch||0)+1;run.log+=' たいまつを落とした。';}
  }
  return true;
}

/* ---------- 賢者の書庫（学習の補助） ----------
   読む → 同じ単元のやさしい問題 → もとの問題、の順。ここではダメージを受けず、何度でもやり直せる。 */
export function startAid(run: Run,key: string,revive=false){run.aid={key,step:'read',easyKey:null,misses:0,reads:0,revive};run.phase='aid';}
/* 「わからない」：ダメージなしで補助へ。 */
export function askSage(run: Run,key: string){
  count(run,false);remember(run,key);run.combo=0;run.miss[key]=(run.miss[key]||0)+1;
  startAid(run,key);
}
export function finishReading(run: Run,easyKey: string | null){
  const aid=run.aid;aid.reads++;
  if(aid.reads===1 && easyKey){aid.step='easy';aid.easyKey=easyKey;}else aid.step='retry';
}
export interface AidOutcome { correct: boolean; done: boolean; heal: number; damage: number; killed: boolean; revive: boolean }
export function resolveAid(run: Run,correct: boolean,sage: number,nextEasy: string | null,rng: Rng): AidOutcome {
  const aid=run.aid, out={correct,done:false,heal:0,damage:0,killed:false,revive:aid.revive};
  count(run,correct);
  if(aid.step==='easy'){
    if(correct){aid.step='retry';aid.misses=0;}
    // 1回目は別の問題でもう一度。2回目からは、解説を読んだ同じ問題を選択肢をしぼって解き直す。
    else{aid.misses++;if(aid.misses===1 && nextEasy)aid.easyKey=nextEasy;}
    return out;
  }
  if(!correct){aid.misses++;aid.step='read';return out;}
  out.done=true;
  const before=run.hp;
  run.hp=aid.revive?Math.ceil(run.maxHp*.5):Math.min(run.maxHp,run.hp+6+sage*3);
  out.heal=run.hp-before;
  run.light=Math.min(run.maxLight,run.light+LIGHT_PER_CORRECT*2);
  run.stats.understood++;run.missStreak=0;delete run.miss[aid.key];run.stageMiss[aid.key.split('-')[0]]=0;
  gainShards(run,3);addRevenge(run,aid.key);run.aid=null;
  const mob=currentMob(run);
  if(mob){delete mob.fixedKey;out.damage=strikeMob(mob,run.atk).damage;out.killed=hitMob(run,mob,out.damage,rng);}
  else run.phase='map';
  return out;
}

/* ---------- 階段・強化 ---------- */
export function offerBoons(run: Run,count_: number,rng: Rng){
  run.boonQueue=count_;run.phase='boon';
  run.boonChoices=shuffled(Object.keys(BOONS).filter(id=>!(['eye','calm'].includes(id)&&run.boons[id])),rng).slice(0,3);
}
/* 階段をおりる。戻り値は、ボスを倒して新しい出発点を得たかどうか。 */
export function clearFloor(run: Run,meta: Meta,rng: Rng,hall: Pick<Hall,'best' | 'checkpoint'>=meta){
  meta.best=Math.max(meta.best,run.floor);hall.best=Math.max(hall.best,run.floor);
  const checkpoint=run.map.boss && run.floor>hall.checkpoint;
  if(checkpoint)hall.checkpoint=run.floor;
  run.hp=Math.min(run.maxHp,run.hp+Math.ceil(run.maxHp*.1));
  offerBoons(run,run.map.boss?2:1,rng);
  return checkpoint;
}
/* 単元の攻略。かけらを受け取り、階を抜けたところで祝う。whole＝その教材を全部攻略した。 */
export function honorStage(run: Run,sid: string,whole: boolean){
  const shards=whole?50:10;
  run.floorStats.shards+=shards;run.stats.shards+=shards;
  run.feat={sid,shards,whole:whole || !!run.feat?.whole};
  return shards;
}
/* 強化を1つ受け取る。残りがあれば次の3択を出し、なければ true（次へ進める）。 */
export function takeBoon(run: Run,id: string,rng: Rng){
  if(run.phase!=='boon' || !run.boonChoices.includes(id))return false;
  run.boons[id]=(run.boons[id]||0)+1;
  if(id==='sword')run.atk+=3;
  if(id==='heart'){run.maxHp+=8;run.hp+=8;}
  if(id==='shield')run.def++;
  if(id==='lamp'){run.maxLight+=30;run.light=run.maxLight;}
  const left=run.boonQueue-1;
  if(left>0){offerBoons(run,left,rng);return false;}
  run.boonQueue=0;run.boonChoices=[];
  return true;
}
export function upgradeCost(meta: Meta,id: keyof typeof UPGRADES){return UPGRADES[id].base*(meta[id]+1);}
export function buyUpgrade(meta: Meta,id: keyof typeof UPGRADES){
  if(!UPGRADES[id] || meta[id]>=UPGRADE_MAX || meta.shards<upgradeCost(meta,id))return false;
  meta.shards-=upgradeCost(meta,id);meta[id]++;return true;
}
