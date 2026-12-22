/* js/views/dungeon-study.ts — 探究の迷宮に出す問題の選び方。
   迷宮は登録済みの単元をそのまま使う。教材を data/ に追加すれば、ここを変えなくても出題される。
   テストの7日前からは、出題をテスト範囲だけに切り替える。 */
import { QUESTIONS, STAGE_ORDER, displaySubjectForStage, studyUnitById } from '../content.js';
import { state, dueList, stagesOfSubject, isLessonSeen, stageMastery } from '../state.js';
import { questionFromKey } from '../session.js';
import { hasLesson } from '../lesson.js';
import { addDays, todayStr } from '../utils.js';
import { testPrepCategories } from './home.js';
import { startCandidates } from './start.js';
import type { Mob, Rng, Run, Theme } from '../dungeon.js';

/* 配点付きの模擬テストは、通して受けるものなので迷宮には出さない。 */
export function isPlayableStage(sid: string){
  return !!QUESTIONS[sid] && QUESTIONS[sid].data.some(q=>!q.points);
}
export function daysBetween(from: string,to: string){
  const time=(date: string)=>{const [y,m,d]=date.split('-').map(Number);return new Date(y,m-1,d).getTime();};
  return Math.round((time(to)-time(from))/86400000);
}
/* 7日以内に始まるテストと、期間中のテスト。近い順。 */
export function activeExams(today=todayStr()){
  const limit=addDays(today,7);
  return testPrepCategories(today).filter(item=>!item.evergreen && !item.past && item.date<=limit).map(item=>{
    const sids=(item.unitId?studyUnitById(item.unitId)?.sids || []:stagesOfSubject(item.subject)).filter(isPlayableStage);
    return {title:item.title,date:item.date,days:Math.max(0,daysBetween(today,item.date)),sids};
  }).filter(item=>item.sids.length).sort((a,b)=>a.days-b.days);
}
export function stageHasUnseen(sid: string){return QUESTIONS[sid].data.some((q,index)=>!q.points && !(state.qStats[sid+'-'+index]?.seen>0));}
export function weakness(sid: string){
  let wrong=0;
  QUESTIONS[sid].data.forEach((_,index)=>{const stat=state.qStats[sid+'-'+index];if(stat?.seen>0 && stat.box===0)wrong++;});
  return wrong/QUESTIONS[sid].data.length*100+100-stageMastery(sid).pct;
}
export function themeOf(sid: string,exam?: Theme['exam']): Theme {
  return {sid,title:QUESTIONS[sid].title,subject:displaySubjectForStage(sid),exam:exam||null};
}
/* 階のテーマ。テスト前は範囲内だけ：4日前までは未学習を先に、3日前からは苦手を先に。
   ふだんはホームの「すぐ始める」と同じ候補（続き・指定した単元・新しい教科）から選ぶ。 */
export function pickTheme(rng: Rng,previousSid='',today=todayStr()): Theme {
  const exams=activeExams(today);
  if(exams.length){
    const weights=exams.map(item=>1/(item.days+1)), total=weights.reduce((sum,n)=>sum+n,0);
    let roll=rng()*total, index=0;
    while(index<exams.length-1 && roll>=weights[index]){roll-=weights[index];index++;}
    const exam=exams[index], unseen=exam.days>3?exam.sids.find(stageHasUnseen):undefined;
    const weakest=exam.sids.slice().sort((a,b)=>weakness(b)-weakness(a));
    const sid=unseen || weakest.find(id=>id!==previousSid) || weakest[0];
    return themeOf(sid,{title:exam.title,days:exam.days});
  }
  const candidates=startCandidates(today,6).map(item=>item.sid).filter(isPlayableStage);
  if(candidates.length){
    // 先頭（いまの学習の続き）を厚く、ほかの教科もときどき混ぜる。
    const index=rng()<.5?0:Math.min(candidates.length-1,Math.floor(rng()*candidates.length));
    return themeOf(candidates[index]);
  }
  const all=STAGE_ORDER.filter(isPlayableStage).sort((a,b)=>stageMastery(a).pct-stageMastery(b).pct);
  return themeOf(all.find(id=>id!==previousSid) || all[0]);
}
/* テスト前に入ったら、冒険の途中でもその場で範囲を切り替える。終わったら通常に戻す。 */
export function themeIsStale(theme: Theme,today=todayStr()){
  if(!isPlayableStage(theme.sid))return true;
  const exams=activeExams(today);
  if(!exams.length)return !!theme.exam;
  const exam=exams.find(item=>item.sids.includes(theme.sid));
  return !exam || !theme.exam || theme.exam.title!==exam.title || theme.exam.days!==exam.days;
}
export function scopeSids(theme: Theme,today: string){
  return theme.exam?new Set(activeExams(today).flatMap(item=>item.sids)):null;
}
export function dueKeys(theme: Theme,today=todayStr()){
  const scope=scopeSids(theme,today);
  return dueList().filter(q=>!q.points && (!scope || scope.has(q._key.split('-')[0]))).map(q=>q._key);
}
export function floorOptions(run: Run | null,theme: Theme,floor: number,today=todayStr()){
  const scope=scopeSids(theme,today);
  const revenge=(run?.revenge||[]).filter(item=>item.floor<=floor && questionFromKey(item.key) && (!scope || scope.has(item.key.split('-')[0]))).map(item=>item.key);
  return {revenge,tablet:hasLesson(QUESTIONS[theme.sid]) && !isLessonSeen(theme.sid),review:dueKeys(theme,today).length>0};
}
/* 敵が出す問題。一度決めた問題は、解くまで変えない（引き返しても同じ問題が待つ）。 */
export function pickQuestionKey(run: Run,mob: Mob,rng: Rng,today=todayStr()): string {
  if(mob.key && questionFromKey(mob.key))return mob.key;
  if(mob.fixedKey && questionFromKey(mob.fixedKey))return mob.fixedKey;
  const theme=run.map.theme, recent=new Set(run.recent);
  const pickFrom=(keys: string[])=>{const fresh=keys.filter(key=>!recent.has(key));return fresh.length?fresh[Math.min(fresh.length-1,Math.floor(rng()*fresh.length))]:'';};
  if(mob.role==='review' || (mob.role==='boss' && rng()<.6)){
    // ボスは、この冒険でつまずいた問題と、復習の日が来た問題をまとめて問う。
    const scope=scopeSids(theme,today);
    const missed=mob.role==='boss'?run.revenge.map(item=>item.key).filter(key=>questionFromKey(key) && (!scope || scope.has(key.split('-')[0]))):[];
    const key=pickFrom(missed) || pickFrom(dueKeys(theme,today));
    if(key)return key;
  }
  const score=(key: string)=>{
    const stat=state.qStats[key], weak=stat?.seen>0 && stat.box===0;
    return (recent.has(key)?100+run.recent.indexOf(key):0)+(weak?(theme.exam?.days<=3?-3:1):stat?.seen>0?2+stat.box*2:0)+rng()*1.5;
  };
  const keys=QUESTIONS[theme.sid].data.map((q,index)=>({key:theme.sid+'-'+index,skip:!!q.points})).filter(item=>!item.skip).map(item=>item.key);
  const scored=keys.map(key=>({key,score:score(key)})).sort((a,b)=>a.score-b.score);
  return scored[0].key;
}
/* 同じ単元の、近い位置にあるやさしい問題。理解の確かめに使う。 */
export function easierKey(key: string,exclude: string[]=[]): string | null {
  const [sid,raw]=key.split('-'), index=Number(raw);
  const rate=(i: number)=>{
    const q=QUESTIONS[sid].data[i];
    return Math.abs(i-index)+(q.lv==='基礎'?0:4)+(['yon','maru','ana'].includes(q.type)&&!q.forceInput?0:6);
  };
  const list=(QUESTIONS[sid]?.data||[]).map((_,i)=>i).filter(i=>i!==index && !exclude.includes(sid+'-'+i) && !QUESTIONS[sid].data[i].points).sort((a,b)=>rate(a)-rate(b));
  return list.length?sid+'-'+list[0]:null;
}
export function relatedKeys(key: string,count=2){
  const out: string[]=[];
  while(out.length<count){const next=easierKey(key,out);if(!next)break;out.push(next);}
  return out;
}
/* 単元の全問に一度は正解したら、通常学習のステージもクリアにする（迷宮で進めた分がホームに反映される）。 */
export function syncStageClear(sid: string){
  if(state.stageCleared[sid] || !isPlayableStage(sid) || QUESTIONS[sid].data.some(q=>q.points))return false;
  if(!QUESTIONS[sid].data.every((_,index)=>state.qStats[sid+'-'+index]?.correct>0))return false;
  state.stageCleared[sid]=true;
  return true;
}
