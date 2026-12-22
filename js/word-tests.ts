/* js/word-tests.ts — 英単語の小テスト対策。LEAP Basic の見出番号の範囲と試験日だけで、その範囲の迷宮を用意する。
   問題は LEAP の3コースから範囲分を借りた「写し」で、新しい問題は作らない。
   元の教科の問題番号は学習履歴のキーなので動かさず、写しには sourceKey（元の問題のキー）を持たせる。
   写しの単元には exam を付けるので、テスト対策・迷宮・7日前からの特訓はほかの教材と同じ仕組みで動く。
   テストの日を過ぎると写しは消え、正誤の記録は元の LEAP の問題に残る。 */
import { QUESTIONS, STAGE_ORDER, isWordTestStage } from './content.js';
import { WORD_TEST_SUBJECT } from './leap-study.js';
import { addDays, todayStr } from './utils.js';

export interface WordTest { from: number; to: number; date: string }

/* 学校から番号と日付を聞いたら、ここに1行足す。端末での設定はいらない。例：{from:266,to:286,date:'2027-01-12'} */
export const WORD_TESTS: WordTest[] = [];
export const WORD_TEST_MAX = 100;
const COURSES=[{id:1,mark:'a',label:'① 意味'},{id:2,mark:'b',label:'② 例文'},{id:3,mark:'c',label:'③ つづり'}];

/* 見出番号 → Course 1 の問題の場所。3コースは同じ並びなので、c1 を c2・c3 に変えれば同じ語になる。 */
const PLACES=new Map<number, { sid: string; index: number }>();
STAGE_ORDER.filter(sid=>/^lbp\dc1w\d+$/.test(sid)).forEach(sid=>QUESTIONS[sid].data.forEach((q,index)=>{
  const number=Number(/見出番号 (\d+)/.exec(q.q)?.[1]);
  if(number)PLACES.set(number,{sid,index});
}));
export const WORD_NUMBER_MAX=Math.max(0,...PLACES.keys());

function isDate(value: unknown): value is string {
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value,0)===value;
}
/* 入力の確かめ。使えるときは空文字、使えないときは画面に出す理由を返す。 */
export function wordTestError(test: Partial<WordTest>,today=todayStr()): string {
  const {from,to,date}=test;
  if(!Number.isInteger(from) || !Number.isInteger(to))return '最初と最後の番号を入れてね。';
  if(from<1 || to>WORD_NUMBER_MAX)return `番号は1〜${WORD_NUMBER_MAX}で入れてね。`;
  if(from>to)return '最後の番号は、最初の番号より大きくしてね。';
  if(to-from+1>WORD_TEST_MAX)return `一度に入れられるのは${WORD_TEST_MAX}語までだよ。`;
  if(!isDate(date))return 'テストの日を入れてね。';
  if(date<today)return 'テストの日は、今日からあとの日にしてね。';
  if(date>addDays(today,366))return 'テストの日は、1年以内の日にしてね。';
  return '';
}
/* 保存データの検証。同じ範囲は、あとから入れた日付を使う。 */
export function normalizeWordTests(raw: unknown,today=todayStr()): WordTest[] {
  if(!Array.isArray(raw))return [];
  const out=new Map<string, WordTest>();
  raw.forEach(item=>{
    if(!item || typeof item!=='object')return;
    const {from,to,date}=item as WordTest;
    if(!wordTestError({from,to,date},today))out.set(from+'-'+to,{from,to,date});
  });
  return [...out.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.from-b.from);
}
/* 10問前後ずつに分ける。最後だけ数問になる分け方はしない。 */
function chunks(from: number,to: number){
  const total=to-from+1, count=Math.max(1,Math.round(total/10));
  return Array.from({length:count},(_,i)=>[from+Math.floor(total*i/count),from+Math.floor(total*(i+1)/count)-1]);
}
/* テストの範囲を単元として登録する。何度呼んでも、渡した一覧とリポジトリの一覧だけが残る。 */
export function syncWordTests(saved: WordTest[],today=todayStr()): WordTest[] {
  for(let i=STAGE_ORDER.length-1;i>=0;i--)if(isWordTestStage(STAGE_ORDER[i])){delete QUESTIONS[STAGE_ORDER[i]];STAGE_ORDER.splice(i,1);}
  const live=normalizeWordTests([...WORD_TESTS,...saved],today);
  live.forEach(({from,to,date})=>{
    const day=date.slice(5).split('-').map(Number).join('/'), range=`No.${from}〜${to}`;
    COURSES.forEach(course=>chunks(from,to).forEach(([first,last],part)=>{
      const sid=`wq${from}x${to}${course.mark}${part+1}`;
      const data=Array.from({length:last-first+1},(_,i)=>{
        const place=PLACES.get(first+i), source=place.sid.replace('c1w',`c${course.id}w`);
        return {...QUESTIONS[source].data[place.index],sourceKey:source+'-'+place.index};
      });
      QUESTIONS[sid]={title:`${course.label}｜No.${first}〜${last}`,desc:`小テストの範囲だけの練習（${data.length}問）`,data,
        subject:WORD_TEST_SUBJECT,group:`${day} 小テスト｜${range}`,page:undefined,
        exam:{title:`${day} 英単語の小テスト`,date,range:`LEAP Basic ${range}の${to-from+1}語｜意味・例文・つづり`}};
      STAGE_ORDER.push(sid);
    }));
  });
  return live;
}
/* いま小テスト対策に出している、元の LEAP の問題。復習で同じ語を二重に出さないために使う。 */
export function wordTestSources(): Set<string> {
  return new Set(STAGE_ORDER.filter(isWordTestStage).flatMap(sid=>QUESTIONS[sid].data.map(q=>q.sourceKey)));
}
