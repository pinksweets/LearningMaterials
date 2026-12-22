/* js/stage-merge.ts — 同じ内容の教材を、データの保存キーを変えずに1本へまとめる。
   data/ の単元IDと問題順は学習履歴のキーなので消さない。表示と出題のときだけ、from の問題を into の末尾につなぐ。
   offset は into がもともと持つ問題数。into に問題を足すと from の番号がずれるので、足すときは別の単元にする（テストで検出する）。 */
export const ELECTRIC_SUBJECT = '⚡ 電気回路１（実教出版）';
export const ELECTRIC_ZERO_SUBJECT = '🐣 電気回路１ ゼロから';
export const STAGE_MERGES = [
  {from:'ecz1',into:'ec1s8',offset:6},
  {from:'ecz2',into:'ec1s15',offset:7},
  {from:'ecz3',into:'ec1s16',offset:7},
  {from:'ecz4',into:'ec1s17',offset:5},
  {from:'ecz5',into:'ec1s18',offset:5},
  {from:'ecz6',into:'ec1s19',offset:5}
];
/* 教科書側に同じ単元がないものは、単元のまま電気回路１の中に並べる。 */
export const STAGE_MOVES: Record<string, { order: number; subject: string; group: string }> = {
  ecz7:{order:56.5,subject:ELECTRIC_SUBJECT,group:'直流回路：電力と熱'},
  ecz8:{order:59.5,subject:ELECTRIC_SUBJECT,group:'直流回路：電力と熱'}
};

const INTO = new Map(STAGE_MERGES.map(item=>[item.from,item]));
function movedText(text: string){
  if(text===ELECTRIC_ZERO_SUBJECT)return ELECTRIC_SUBJECT;
  if(text==='subject:'+ELECTRIC_ZERO_SUBJECT)return 'subject:'+ELECTRIC_SUBJECT;
  const [sid,index]=text.split('-'), item=INTO.get(sid);
  if(!item || (index!==undefined && !/^\d+$/.test(index)))return text;
  return index===undefined?item.into:item.into+'-'+(Number(index)+item.offset);
}
type Json = unknown;
type JsonObject = Record<string, Json>;
const isObject = (value: Json): value is JsonObject => !!value && typeof value==='object' && !Array.isArray(value);
function joined(first: Json,second: Json): Json {
  if(typeof first==='number' && typeof second==='number')return first+second;
  if(isObject(first) && isObject(second) && ('checkpoint' in first || 'checkpoint' in second)){
    const top=(key: string)=>Math.max(Number(first[key])||0,Number(second[key])||0);
    return {...second,...first,best:top('best'),checkpoint:top('checkpoint'),run:first.run||second.run||null};
  }
  return first;
}
function moved(value: Json): Json {
  if(typeof value==='string')return movedText(value);
  if(Array.isArray(value))return value.map(moved);
  if(!isObject(value))return value;
  const out: JsonObject={};
  // もとの名前の記録を先に置き、名前が変わる記録をあとから合わせる。
  const entries=Object.entries(value).map(([key,item])=>({key,to:movedText(key),item})).sort((a,b)=>Number(a.key!==a.to)-Number(b.key!==b.to));
  entries.forEach(({key,to,item})=>{
    if(INTO.has(key))return; // 単元ごとのクリア・最高点は、まとめたあとの単元の記録だけを使う。
    const next=moved(item);
    out[to]=key!==to && to in out?joined(out[to],next):next;
  });
  return out;
}
/* まとめる前の保存データを、まとめたあとの番号に読みかえる。何度読んでも同じ結果になる。 */
export function migrateMergedSave<T>(saved: T): T {
  if(!isObject(saved))return saved;
  const out=moved(saved) as JsonObject, dungeon=out.dungeon;
  if(isObject(dungeon) && isObject(dungeon.halls) && typeof dungeon.at==='string'){
    const here=dungeon.halls[dungeon.at];
    // 2本とも途中だったときは、いま進めているほうを残す。
    if(isObject(here) && here.run){if(!dungeon.run)dungeon.run=here.run;here.run=null;}
  }
  return out as T;
}
