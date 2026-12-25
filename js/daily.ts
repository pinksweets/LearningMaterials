/* js/daily.ts — 「今日の3問」の規則。DOM・state に依存しない。
   開いてすぐ1問に答えられて、3問でおしまいにできることを優先する。
   学習記録から候補を集めるのは js/views/daily.ts。 */
import { canUseKeypad } from './keypad.js';
import type { Question, QuestionStats } from './types.js';
import type { SessionSnapshot } from './session.js';

export const DAILY_COUNT=3;
/* 検証ずみの保存データ。state.daily と同じものを指しているあいだは、検証をくり返さない。 */
export const DAILY_UI={save:null as DailySave | null};
/* 毎日さわる3教科。1日に1問ずつ出す。 */
export const DAILY_LANES=[
  {id:'math1',name:'数学Ⅰ',halls:['subject:📐 数学Ⅰ']},
  {id:'mathA',name:'数学A',halls:['subject:📐 数学A']},
  {id:'english',name:'英語',halls:['subject:🇬🇧 総合英語 Harmony','subject:📘 LEAP Basic 必携英単語']}
];
/* 出す理由。again＝前の日までにまちがえた／review＝復習の日が来た／base＝いまの単元がむずかしいときの、土台の単元／next＝つぎの新しい問題／spare＝もう一度の確かめ。 */
export type DailyWhy='again' | 'review' | 'base' | 'next' | 'spare';
export type DailyPool=Record<DailyWhy, string[]>;
export interface DailyItem { key: string; lane: string; why: DailyWhy }
export interface DailySave {
  date: string;
  /* その日の何セットめか（0が最初）。 */
  round: number;
  /* しぼった教科。空なら3教科を1問ずつ。 */
  lane: string;
  items: DailyItem[];
  session: SessionSnapshot | null;
  /* 「今日はここまで」を選んだ。 */
  closed: boolean;
  /* 学習実績として送った分。続きを解いたら、増えた分だけを送る。 */
  sent: { answered: number; correct: number };
  /* その日にもう出した問題と、「べつの問題にする」で外した問題。 */
  asked: string[];
  skipped: string[];
  /* 終わったあとの「もう一度」で、できた問題。 */
  redone: string[];
}

export function isDate(value: unknown): value is string {return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value);}
/* 日付を通し番号にする。端末の時差に左右されない。 */
export function dayNumber(date: string){const [y,m,d]=date.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/86400000);}

/* 選ぶだけで答えられる問題。1問目は、必ずこの中から出す。 */
export function isTapQuestion(q: Question){return q.type==='yon' || q.type==='maru' || (q.type==='ana' && !q.forceInput);}
/* 今日の3問に出せる問題。文章を打つ・全部を並べかえる問題と、配点つきの模試は出さない。 */
export function canAskDaily(q: Question){return !q.points && (isTapQuestion(q) || canUseKeypad(q));}

/* 小さいほど取りかかりやすい。1問目と最後を、できる見こみの高い問題にするために使う。 */
export function effort(q: Question,stat: QuestionStats | undefined,index: number){
  const level=({'基礎':0,'計算・式':1,'標準':1.5,'文章題':2,'応用':3} as Record<string, number>)[q.lv] ?? 1;
  const form={maru:0,yon:.3,ana:.5,suji:1.5,fill:2.2,kumi:3,junban:3,nenpyo:3}[q.type];
  const known=!stat?.seen?index*.08:stat.box?-1.2-stat.box*.3:1;
  return level+form+known+Math.min(1,q.q.length/160);
}
/* やさしい → いちばん重い → 2番めにやさしい、の順。最後はできた感じで終わる。 */
export function arrangeDaily<T extends { effort: number; tap: boolean }>(items: T[]): T[] {
  const sorted=items.slice().sort((a,b)=>a.effort-b.effort), first=sorted.find(item=>item.tap) || sorted[0], rest=sorted.filter(item=>item!==first);
  return first?[first,...rest.reverse()]:[];
}
/* どの種類から先に探すか。教科ごと・日ごとにずらすので、まちがえた問題には3日ほど間をあけてもう一度会う。
   復習ばかりだと進んだ感じがしないので、出すものがなければ新しい問題へ進む（4〜6割が新しい問題になる）。
   base（いまの単元が続けてむずかしいときだけある）は、その単元のつづきや、まちがえた問題より先にする。
   gentle＝休み明けや、うまくいっていないとき。前にできた問題 → まちがえた問題 → 新しい問題を、1問ずつにする。
   picked＝その日の3問に、もう選んだ種類。 */
export function whyOrder(turn: number,gentle=false,picked: DailyWhy[]=[]): DailyWhy[] {
  if(gentle){
    if(!picked.some(why=>why==='review' || why==='spare'))return ['review','spare','base','next','again'];
    return picked.includes('again')?['base','next','review','again','spare']:['base','again','next','review','spare'];
  }
  return ([['base','again','next','review','spare'],['base','next','review','again','spare'],['review','base','next','again','spare']] as DailyWhy[][])[((turn%3)+3)%3];
}
/* 4日以上あいたとき、はじめてのとき、最近の正解が半分に届かないときは、やさしめにする。 */
export function needsGentle(today: string,days: { date: string; answered: number; correct: number }[]){
  const before=days.filter(day=>day.date<today && day.answered>0).sort((a,b)=>a.date<b.date?1:-1);
  if(!before.length || dayNumber(today)-dayNumber(before[0].date)>=4)return true;
  const last=before.slice(0,2), answered=last.reduce((sum,day)=>sum+day.answered,0), correct=last.reduce((sum,day)=>sum+day.correct,0);
  return answered>=3 && correct/answered<.5;
}
/* 候補から1問。まだ出していないもの → 外したもの、の順にさがす。 */
export function takeKey(pool: DailyPool,order: DailyWhy[],used: Set<string>,skipped: string[]=[]): { key: string; why: DailyWhy } | null {
  for(const pass of [new Set(skipped),new Set<string>()])for(const why of order){
    const key=pool[why].find(item=>!used.has(item) && !pass.has(item));
    if(key)return {key,why};
  }
  return null;
}

/* 保存データの検証。形が合わなければ null を返し、その日の3問を選びなおす。 */
export function normalizeDaily(raw: unknown): DailySave | null {
  const d=raw as Partial<DailySave> | null, keys=(list: unknown)=>Array.isArray(list)?list.filter(key=>typeof key==='string').slice(-60) as string[]:[];
  if(!d || typeof d!=='object' || !isDate(d.date) || !Array.isArray(d.items) || !d.items.length || d.items.length>DAILY_COUNT)return null;
  if(d.items.some(item=>typeof item?.key!=='string' || !['again','review','base','next','spare'].includes(item.why)))return null;
  const count=(value: unknown)=>Number.isInteger(value) && (value as number)>0?value as number:0;
  return {date:d.date,round:count(d.round),lane:DAILY_LANES.some(lane=>lane.id===d.lane)?d.lane:'',items:d.items.map(item=>({key:item.key,lane:String(item.lane||''),why:item.why})),
    session:d.session && typeof d.session==='object'?d.session:null,closed:d.closed===true,sent:{answered:count(d.sent?.answered),correct:count(d.sent?.correct)},
    asked:keys(d.asked),skipped:keys(d.skipped),redone:keys(d.redone)};
}
