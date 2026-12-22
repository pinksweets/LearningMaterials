/* js/dungeon.ts — 探究の迷宮（ローグライク）のルール。
   DOM・state・問題データに依存しない葉モジュール。乱数は引数で受け取り、node:test でそのまま検証できる。
   「正解＝攻撃」「灯り＝正解で補充」「封印＝敵を倒す（学ぶ）と解ける」が基本ルール。 */

export type Rng = () => number;
export type Phase = 'map' | 'battle' | 'aid' | 'read' | 'boon' | 'dead';
export type MobRole = 'theme' | 'review' | 'revenge' | 'elite' | 'boss';
export interface Mob { id: number; x: number; y: number; role: MobRole; name: string; icon: string; hp: number; maxHp: number; dmg: number; awake: boolean; key: string | null; fixedKey?: string }
export interface MapObject { x: number; y: number; type: 'chest' | 'spring' | 'tablet' }
export interface Theme { sid: string; title: string; subject: string; exam?: { title: string; days: number } | null }
export interface FloorMap { w: number; h: number; tiles: string; seen: string; mobs: Mob[]; objs: MapObject[]; stairs: { x: number; y: number }; need: number; kills: number; boss: boolean; theme: Theme }
export interface Aid { key: string; step: 'read' | 'easy' | 'retry'; easyKey: string | null; misses: number; reads: number; revive: boolean }
export interface Run {
  floor: number; x: number; y: number; hp: number; maxHp: number; atk: number; def: number; light: number; maxLight: number;
  combo: number; missStreak: number; phase: Phase; map: FloorMap; mobId: number | null; aid: Aid | null;
  boons: Record<string, number>; boonChoices: string[]; boonQueue: number; items: Record<string, number>;
  recent: string[]; revenge: { key: string; floor: number }[]; miss: Record<string, number>; stageMiss: Record<string, number>;
  guardUsed: boolean; revived: boolean; log: string;
  stats: { answered: number; correct: number; understood: number; shards: number; kills: number };
  floorStats: { answered: number; correct: number; shards: number };
}
export interface Meta { shards: number; hp: number; atk: number; light: number; sage: number; best: number; checkpoint: number; runs: number; understood: number; chestDate: string }
export interface DungeonSave { meta: Meta; run: Run | null }

export const MAP_SIZE=13;
export const BOSS_EVERY=5;
export const LIGHT_PER_CORRECT=8;
// 画面側で使う一時的な値（歩行タイマーなど）。セーブには含めない。
export const DUNGEON_UI={walk:null as ReturnType<typeof setTimeout> | null,save:null as unknown};

export const BOONS: Record<string, { name: string; icon: string; desc: string }>={
  sword:{name:'するどい筆',icon:'🖋️',desc:'こうげき力 +3'},
  heart:{name:'元気のおにぎり',icon:'🍙',desc:'最大HP +8、HPも8回復'},
  shield:{name:'ノートの盾',icon:'🛡️',desc:'受けるダメージ −1'},
  combo:{name:'集中のハチマキ',icon:'🎯',desc:'連続正解ボーナスのダメージがさらに +25%'},
  drain:{name:'ひらめきの葉',icon:'🍃',desc:'正解するたびにHPが1回復'},
  lamp:{name:'大きなランプ',icon:'🏮',desc:'灯りの最大値 +30、灯り全回復'},
  eye:{name:'見通しのメガネ',icon:'👓',desc:'次の階から、宝・階段の場所が最初から見える'},
  bag:{name:'かけら集めの袋',icon:'👝',desc:'正解でもらえる「知識のかけら」+1'},
  calm:{name:'深呼吸のお守り',icon:'🧿',desc:'各階で最初のまちがいはダメージなし'}
};
export const ITEMS: Record<string, { name: string; icon: string; desc: string }>={
  potion:{name:'回復ドリンク',icon:'🧃',desc:'HPを15回復'},
  torch:{name:'たいまつ',icon:'🔥',desc:'灯りを60回復'},
  compass:{name:'羅針盤',icon:'🧭',desc:'この階の地図が全部見える'}
};
export const UPGRADES: Record<'hp' | 'atk' | 'light' | 'sage', { name: string; icon: string; desc: string; base: number }>={
  hp:{name:'体力づくり',icon:'❤️',desc:'最大HP +4',base:20},
  atk:{name:'筆の手入れ',icon:'⚔️',desc:'こうげき力 +1',base:25},
  light:{name:'ランプの手入れ',icon:'🏮',desc:'灯りの最大値 +10',base:15},
  sage:{name:'賢者との絆',icon:'🦉',desc:'賢者の書庫で理解したときの回復 +3',base:20}
};
export const UPGRADE_MAX=10;
export const BIOMES=['石の回廊','青い洞窟','森の遺跡','炎の炉','星の塔'];
const MOBS=[['🦇','やみコウモリ'],['🕷️','ひっかけグモ'],['🐀','あわてネズミ'],['🐍','まわりくどいヘビ'],['🦂','いじわるサソリ'],['🍄','うっかりキノコ']];
const BOSSES=[['👹','門番オーガ'],['🐉','青き竜'],['🦁','森の王'],['🔥','炎の魔神'],['🌌','星の守護者']];

export function floorName(floor: number){return '地下'+floor+'階';}
export function biomeIndex(floor: number){return Math.floor((floor-1)/BOSS_EVERY)%BIOMES.length;}
export function isBossFloor(floor: number){return floor%BOSS_EVERY===0;}

/* ---------- セーブデータ ---------- */
export function emptyMeta(): Meta {return {shards:0,hp:0,atk:0,light:0,sage:0,best:0,checkpoint:0,runs:0,understood:0,chestDate:''};}
/* 旧データ・壊れたデータは初期値で補う。冒険の途中経過は形が合わなければ捨て、成長（meta）は残す。 */
export function normalizeDungeon(raw: unknown): DungeonSave {
  const source=(raw && typeof raw==='object'?raw:{}) as { meta?: Record<string, unknown>; run?: Run };
  const meta=emptyMeta();
  if(source.meta && typeof source.meta==='object')Object.keys(meta).forEach(key=>{
    const value=source.meta[key];
    if(key==='chestDate'){if(typeof value==='string')meta.chestDate=value;}
    else if(typeof value==='number' && Number.isFinite(value) && value>=0)meta[key]=Math.floor(value);
  });
  return {meta,run:validRun(source.run)?source.run:null};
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
type Room = { x: number; y: number; w: number; h: number; cx: number; cy: number };
/* 3×3の区画に部屋を置き、全域木＋少しの近道でつなぐ。必ず全部屋に歩いて行ける。 */
export function carveMap(rng: Rng){
  const size=MAP_SIZE, grid=Array.from({length:size},()=>Array<string>(size).fill('#'));
  const rooms: Room[]=[];
  for(let sy=0;sy<3;sy++)for(let sx=0;sx<3;sx++){
    const left=1+sx*4, top=1+sy*4, cx=left+1, cy=top+1;
    const x0=left+(rng()<.3?1:0), x1=left+2-(rng()<.3?1:0), y0=top+(rng()<.3?1:0), y1=top+2-(rng()<.3?1:0);
    rooms.push({x:x0,y:y0,w:x1-x0+1,h:y1-y0+1,cx,cy});
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)grid[y][x]='.';
  }
  const link=(a: number,b: number)=>{
    const from=rooms[a], to=rooms[b];
    for(let x=Math.min(from.cx,to.cx);x<=Math.max(from.cx,to.cx);x++)for(let y=Math.min(from.cy,to.cy);y<=Math.max(from.cy,to.cy);y++)grid[y][x]='.';
  };
  const edges: number[][]=[];
  for(let i=0;i<9;i++){if(i%3<2)edges.push([i,i+1]);if(i<6)edges.push([i,i+3]);}
  const group=rooms.map((_,i)=>i), root=(i: number): number=>group[i]===i?i:root(group[i]);
  shuffled(edges,rng).forEach(([a,b])=>{
    if(root(a)!==root(b)){group[root(a)]=root(b);link(a,b);}
    else if(rng()<.25)link(a,b);
  });
  return {tiles:grid.map(row=>row.join('')).join(''),rooms};
}
/* 部屋の床。部屋に入ると、その部屋と壁がまとめて見える。 */
export function reveal(run: Run){
  const map=run.map, seen=map.seen.split('');
  const show=(x: number,y: number)=>{if(x>=0&&y>=0&&x<map.w&&y<map.h)seen[y*map.w+x]='1';};
  const around=(x: number,y: number)=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)show(x+dx,y+dy);};
  around(run.x,run.y);
  if(run.light>0 && run.x%4!==0 && run.y%4!==0){
    const left=Math.floor((run.x-1)/4)*4, top=Math.floor((run.y-1)/4)*4;
    for(let y=top;y<=top+4;y++)for(let x=left;x<=left+4;x++)show(x,y);
  }
  map.seen=seen.join('');
}
export function revealAll(run: Run){run.map.seen='1'.repeat(run.map.w*run.map.h);}

export function mobStats(floor: number,role: MobRole){
  const hp=Math.round(8+floor*2.4+floor*floor*.09), dmg=Math.round(5+floor*1.25);
  if(role==='boss')return {hp:Math.round(34+floor*6),dmg:dmg+1};
  if(role==='elite')return {hp:Math.round(hp*1.7),dmg:dmg+1};
  return {hp,dmg};
}
export function createFloor(floor: number,theme: Theme,rng: Rng,options: { revenge?: string[]; tablet?: boolean; review?: boolean }={}){
  const {tiles,rooms}=carveMap(rng), boss=isBossFloor(floor), size=MAP_SIZE;
  const order=shuffled(rooms.map((_,i)=>i),rng), startIndex=order[0];
  // 階段は、スタートからいちばん遠い部屋に置く。
  const distance=(i: number)=>Math.abs(i%3-startIndex%3)+Math.abs(Math.floor(i/3)-Math.floor(startIndex/3));
  const far=order.slice(1).sort((a,b)=>distance(b)-distance(a))[0];
  const start=rooms[startIndex], end=rooms[far];
  const map: FloorMap={w:size,h:size,tiles,seen:'0'.repeat(size*size),mobs:[],objs:[],stairs:{x:end.cx,y:end.cy},need:0,kills:0,boss,theme};
  const rest=order.filter(i=>i!==startIndex&&i!==far), used=new Set([start.cx+','+start.cy,end.cx+','+end.cy]);
  const place=(room: Room)=>{
    const cells: { x: number; y: number }[]=[];
    for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)if(!used.has(x+','+y))cells.push({x,y});
    if(!cells.length)return null;
    const cell=pick(cells,rng);used.add(cell.x+','+cell.y);return cell;
  };
  const addMob=(room: Room,role: MobRole,fixedKey?: string)=>{
    const cell=place(room);if(!cell)return;
    const stats=mobStats(floor,role);
    const [icon,name]=role==='boss'?BOSSES[biomeIndex(floor)]:role==='review'?['👻','わすれんぼう']:role==='revenge'?['😈','リベンジの影']:role==='elite'?['🐲','まよいの竜']:pick(MOBS,rng);
    map.mobs.push({id:map.mobs.length+1,x:cell.x,y:cell.y,role,name,icon,hp:stats.hp,maxHp:stats.hp,dmg:stats.dmg,awake:false,key:null,...(fixedKey?{fixedKey}:{})});
  };
  const roles: [MobRole,string?][]=(options.revenge||[]).slice(0,2).map(key=>['revenge',key]);
  const total=boss?2:4+(floor>6?1:0);
  if(!boss && floor>=3 && rng()<.55)roles.push(['elite']);
  if(options.review && roles.length<total)roles.push(['review']);
  while(roles.length<total)roles.push(['theme']);
  roles.slice(0,total).forEach(([role,key],i)=>addMob(rooms[rest[i%rest.length]],role,key));
  if(boss)addMob(end,'boss');
  map.need=boss?1:Math.min(3,map.mobs.length);
  const objectRooms=shuffled(rest,rng), addObject=(type: MapObject['type'],room: Room)=>{const cell=place(room);if(cell)map.objs.push({...cell,type});};
  if(options.tablet)addObject('tablet',start);
  addObject('chest',rooms[objectRooms[0]]);
  if(rng()<.5)addObject('chest',rooms[objectRooms[1]]);
  if(boss || rng()<.45)addObject('spring',rooms[objectRooms[2]]);
  return {map,x:start.cx,y:start.cy};
}
export function enterFloor(run: Run,floor: number,theme: Theme,rng: Rng,options: Parameters<typeof createFloor>[3]={}){
  const made=createFloor(floor,theme,rng,options);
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
  const maxHp=30+meta.hp*4+Math.min(10,Math.max(0,streak-1)), maxLight=110+meta.light*10;
  const run={floor:from,x:0,y:0,hp:maxHp,maxHp,atk:10+meta.atk,def:0,light:maxLight,maxLight,combo:0,missStreak:0,phase:'map',map:null,mobId:null,aid:null,
    boons:{},boonChoices:[],boonQueue:0,items:{potion:1},recent:[],revenge:[],miss:{},stageMiss:{},guardUsed:false,revived:false,log:'',
    stats:{answered:0,correct:0,understood:0,shards:0,kills:0},floorStats:{answered:0,correct:0,shards:0}} as Run;
  enterFloor(run,from,theme,rng,options);
  // 途中の階から始めるときは、そこまでに得られたはずの強化を先に選べる。
  if(from>1)offerBoons(run,from-1,rng);
  return run;
}

/* ---------- 移動 ---------- */
export function findPath(run: Run,tx: number,ty: number){
  const {map}=run, start=run.y*map.w+run.x, goal=ty*map.w+tx;
  if(start===goal || tileAt(map,tx,ty)==='#' || !isSeen(map,tx,ty))return [];
  const previous=new Map<number, number>([[start,-1]]), queue=[start];
  while(queue.length){
    const cell=queue.shift(), x=cell%map.w, y=Math.floor(cell/map.w);
    if(cell===goal)break;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx, ny=y+dy, next=ny*map.w+nx;
      if(tileAt(map,nx,ny)==='#' || !isSeen(map,nx,ny) || previous.has(next) || (next!==goal && mobAt(map,nx,ny)))continue;
      previous.set(next,cell);queue.push(next);
    }
  }
  if(!previous.has(goal))return [];
  const path: { x: number; y: number }[]=[];
  for(let cell=goal;cell!==start;cell=previous.get(cell))path.unshift({x:cell%map.w,y:Math.floor(cell/map.w)});
  return path;
}
/* 1歩進む。敵にふれたら戦闘へ。戻り値は、続けて歩くのを止める理由（なければ空文字）。 */
export function step(run: Run,x: number,y: number,rng: Rng): '' | 'wall' | 'battle' | 'object' | 'stairs' | 'spotted' | 'dead' {
  if(run.phase!=='map' || Math.abs(x-run.x)+Math.abs(y-run.y)!==1 || tileAt(run.map,x,y)==='#')return 'wall';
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
    const moves=[[Math.sign(run.x-mob.x),0],[0,Math.sign(run.y-mob.y)]].filter(([dx,dy])=>(dx||dy)&&tileAt(map,mob.x+dx,mob.y+dy)!=='#');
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
    return run.log='⛲ 回復の泉だ！ HPが'+heal+'回復した。';
  }
  if(rng()<.3){gainShards(run,6);return run.log='🎁 宝箱から知識のかけらを6こ見つけた！';}
  const id=pick(Object.keys(ITEMS),rng);
  run.items[id]=(run.items[id]||0)+1;
  return run.log='🎁 '+ITEMS[id].icon+ITEMS[id].name+'を手に入れた！';
}
export function finishTablet(run: Run){
  run.map.objs=run.map.objs.filter(obj=>obj.type!=='tablet');
  run.phase='map';run.light=Math.min(run.maxLight,run.light+30);gainShards(run,3);
  run.log='📜 石板を読んだ！ 灯り+30、かけら+3。';
}
export function useItem(run: Run,id: string){
  if(!ITEMS[id] || !(run.items[id]>0) || run.phase!=='map')return false;
  if(id==='potion'){if(run.hp>=run.maxHp)return false;run.hp=Math.min(run.maxHp,run.hp+15);}
  if(id==='torch'){if(run.light>=run.maxLight)return false;run.light=Math.min(run.maxLight,run.light+60);reveal(run);}
  if(id==='compass')revealAll(run);
  run.items[id]--;
  run.log=ITEMS[id].icon+ITEMS[id].name+'を使った。';
  return true;
}
export function gainShards(run: Run,n: number){run.stats.shards+=n;run.floorStats.shards+=n;return n;}

/* ---------- 戦闘（正解＝攻撃） ---------- */
export interface Outcome { correct: boolean; damage: number; taken: number; killed: boolean; shards: number; aid: boolean; dead: boolean; combo: number; guarded: boolean; mobName: string }
export function comboRate(run: Run){return run.combo>=3?1.5+(run.boons.combo||0)*.25:1;}
export function resolveBattle(run: Run,key: string,correct: boolean,rng: Rng): Outcome {
  const mob=currentMob(run), sid=key.split('-')[0];
  const out: Outcome={correct,damage:0,taken:0,killed:false,shards:0,aid:false,dead:false,combo:0,guarded:false,mobName:mob.name};
  count(run,correct);remember(run,key);
  if(correct){
    run.combo++;run.missStreak=0;out.combo=run.combo;
    if(mob.fixedKey===key){delete run.miss[key];run.revenge=run.revenge.filter(item=>item.key!==key);}
    out.damage=Math.round(run.atk*comboRate(run));
    out.shards=gainShards(run,1+(run.boons.bag||0)+(mob.fixedKey===key?2:0));
    run.light=Math.min(run.maxLight,run.light+LIGHT_PER_CORRECT);
    run.hp=Math.min(run.maxHp,run.hp+(run.boons.drain||0));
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
  if(mob.role==='boss'){gainShards(run,15);run.log='🏆 '+mob.name+'をたおした！ 階段がひらいた！';}
  else if(mob.role==='elite'){gainShards(run,4);run.items.potion=(run.items.potion||0)+1;run.log='🐲 強敵をたおした！ 回復ドリンクとかけら4こを手に入れた。';}
  else{
    const left=sealLeft(run);
    run.log=mob.name+'をたおした！ '+(left?'封印まであと'+left+'体。':'階段の封印がとけている！');
    if(rng()<.12){run.items.torch=(run.items.torch||0)+1;run.log+=' 🔥たいまつを落とした。';}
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
  if(mob){delete mob.fixedKey;out.damage=run.atk;out.killed=hitMob(run,mob,run.atk,rng);}
  else run.phase='map';
  return out;
}

/* ---------- 階段・強化 ---------- */
export function offerBoons(run: Run,count_: number,rng: Rng){
  run.boonQueue=count_;run.phase='boon';
  run.boonChoices=shuffled(Object.keys(BOONS).filter(id=>!(['eye','calm'].includes(id)&&run.boons[id])),rng).slice(0,3);
}
/* 階段をおりる。戻り値は、ボスを倒して新しい出発点を得たかどうか。 */
export function clearFloor(run: Run,meta: Meta,rng: Rng){
  meta.best=Math.max(meta.best,run.floor);
  const checkpoint=run.map.boss && run.floor>meta.checkpoint;
  if(checkpoint)meta.checkpoint=run.floor;
  run.hp=Math.min(run.maxHp,run.hp+Math.ceil(run.maxHp*.1));
  offerBoons(run,run.map.boss?2:1,rng);
  return checkpoint;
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
