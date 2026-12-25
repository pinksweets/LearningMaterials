/* js/views/dungeon-study.ts — 探究の迷宮に出す問題の選び方。
   教材1つが迷宮1つ。登録済みの単元をそのまま使うので、教材を data/ に追加すれば迷宮も自動で増える。
   テストの7日前からは、その教材の迷宮をすすめ、出題をテスト範囲だけに切り替える。 */
import { QUESTIONS, displaySubjectForStage, studyUnitById } from '../content.js';
import { state, dueList, stagesOfSubject, stageLastStudied, subjectList, isLessonSeen, stageMastery } from '../state.js';
import { questionFromKey } from '../session.js';
import { hasLesson } from '../lesson.js';
import { isGuided } from '../feedback.js';
import { addDays, todayStr, subjectHash } from '../utils.js';
import { testPrepCategories } from './home.js';
import { startCandidates, stepReturn } from './start.js';
import type { Hall, Mob, Rng, Run, Theme } from '../dungeon.js';
import type { Question } from '../types.js';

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
/* ---------- 教材ごとの迷宮 ---------- */
export interface HallInfo { id: string; title: string; subject: string; range: string; href: string; sids: string[]; world: 'study' | 'test'; kind: 'test' | 'main' | 'past'; test: ReturnType<typeof testPrepCategories>[number] | null; base: number }
/* 教科の内容に合わせて、最初の景色（石の回廊・青い洞窟・森の遺跡・炎の炉・星の塔）を変える。 */
export function hallBase(subject: string){
  const looks: [RegExp,number][]=[[/歴史|国語/,2],[/生物/,1],[/化学|工業/,3],[/電気/,4],[/数学/,0],[/LEAP/,1],[/英/,4]];
  return looks.find(([pattern])=>pattern.test(subject))?.[1] ?? 0;
}
/* 教材の一覧。ふだんの学習（study）は教科ごとに1つ。
   範囲の決まったテスト対策は、教科から分けて「テスト対策の世界」（test）の迷宮にする。 */
export function hallList(today=todayStr()): HallInfo[] {
  const categories=testPrepCategories(today), hidden=new Set(categories.filter(item=>item.hidden).map(item=>item.subject));
  const claimed=new Set<string>(), out: HallInfo[]=[];
  const add=(info: Omit<HallInfo,'base'>)=>{const sids=info.sids.filter(isPlayableStage);if(sids.length)out.push({...info,sids,base:hallBase(info.subject)});};
  categories.filter(item=>item.unitId && !item.hidden).forEach(item=>{
    const unit=studyUnitById(item.unitId);
    if(!unit)return;
    // 終わったテストの単元は、教科の迷宮からも進めるように戻す。
    if(!item.past)unit.sids.forEach(sid=>claimed.add(sid));
    add({id:unit.id,title:item.title,subject:unit.subject,range:item.range,href:item.href,sids:unit.sids,test:item,world:'test',kind:item.evergreen?'main':item.past?'past':'test'});
  });
  subjectList().filter(subject=>!hidden.has(subject)).forEach(subject=>{
    const item=categories.find(entry=>entry.subject===subject && !entry.unitId) || null, soon=!!item && !item.evergreen && !item.past;
    // keepSubject＝教科そのものがテスト範囲。名前も世界も、ふだんの教科のままにする。
    const named=!!item && !item.keepSubject;
    add({id:'subject:'+subject,title:named?item.title:subject,subject,range:named?item.range:'',href:item?.href || subjectHash(subject),
      sids:stagesOfSubject(subject).filter(sid=>!claimed.has(sid)),test:item,world:named?'test':'study',kind:!named?'main':soon?'test':item.past?'past':'main'});
  });
  return out;
}
export function hallById(id: string,today=todayStr()){return hallList(today).find(hall=>hall.id===id);}
export function hallOf(sid: string,today=todayStr()){return hallList(today).find(hall=>hall.sids.includes(sid));}
/* その迷宮が範囲に入っている、7日以内のテスト。 */
export function hallExam(hall: HallInfo,today=todayStr()){
  const exam=activeExams(today).map(item=>({...item,sids:item.sids.filter(sid=>hall.sids.includes(sid))})).find(item=>item.sids.length);
  return exam || null;
}
export function hallProgress(hall: HallInfo){return {cleared:hall.sids.filter(sid=>state.stageCleared[sid]).length,total:hall.sids.length};}
/* 「単元を整理する」で完了にした単元。迷宮でも先に進んだものとして扱う。 */
export function finishedStages(){return new Set(Object.entries(state.studyMaterials||{}).filter(([,status])=>status==='completed').flatMap(([id])=>studyUnitById(id)?.sids || []));}
export function hallIsClosed(hall: HallInfo){const done=finishedStages();return hall.sids.every(sid=>done.has(sid));}
/* いま攻略する単元。前回の続きから順に進み、クリアしたら次の未クリアへ。全部終えたら空文字。
   土台の単元にもどって攻略したときは、前にむずかしかった単元へ帰る。 */
export function currentStage(hall: HallInfo,at=''){
  const done=finishedStages();
  const isOpen=(sid: string)=>!state.stageCleared[sid] && !done.has(sid);
  if(at && hall.sids.includes(at) && isOpen(at))return at;
  const back=at && state.stageCleared[at]?stepReturn(at):null;
  if(back && hall.sids.includes(back.sid) && isOpen(back.sid))return back.sid;
  const latest=hall.sids.reduce((best,sid,index)=>stageLastStudied(sid)>stageLastStudied(hall.sids[best])?index:best,0);
  const from=hall.sids.includes(at)?hall.sids.indexOf(at):latest;
  return [...hall.sids.slice(from),...hall.sids.slice(0,from)].find(isOpen) || '';
}
/* 選ばなくても始められるように、すすめる迷宮を1つ決める。
   テスト前はその教材、ふだんは前回の迷宮、はじめてか踏破したあとは続き・おすすめの教材。
   live＝前回の迷宮に途中の冒険がある。 */
export function suggestedHall(at='',today=todayStr(),live=false): HallInfo {
  const halls=hallList(today), exams=halls.map(hall=>({hall,exam:hallExam(hall,today)})).filter(item=>item.exam).sort((a,b)=>a.exam.days-b.exam.days);
  const now=halls.find(hall=>hall.id===at);
  if(exams.length)return (exams.find(item=>item.hall.id===at) || exams[0]).hall;
  if(now && (live || currentStage(now)))return now;
  const next=startCandidates(today,6).map(item=>halls.find(hall=>hall.sids.includes(item.sid))).find(Boolean);
  return next || now || halls.find(hall=>hall.kind==='main') || halls[0];
}
export function themeOf(sid: string,exam?: Theme['exam'],hall=''): Theme {
  return {sid,title:QUESTIONS[sid].title,subject:displaySubjectForStage(sid),hall,exam:exam||null};
}
/* 階のテーマ。迷宮の単元を順に進む。
   テスト前は範囲内だけ：4日前までは未学習を先に、3日前からは苦手を先に。全部クリアした迷宮も苦手から出す。 */
export function pickTheme(hall: HallInfo,place: Pick<Hall,'sid'>,previousSid='',today=todayStr()): Theme {
  const exam=hallExam(hall,today), pool=exam?exam.sids:hall.sids;
  const weakest=()=>{const list=pool.slice().sort((a,b)=>weakness(b)-weakness(a));return list.find(id=>id!==previousSid) || list[0];};
  if(exam)return themeOf((exam.days>3?pool.find(stageHasUnseen):undefined) || weakest(),{title:exam.title,days:exam.days},hall.id);
  const sid=currentStage(hall,place.sid);
  if(sid)place.sid=sid;
  return themeOf(sid || weakest(),null,hall.id);
}
/* テスト前に入ったら、冒険の途中でもその場で範囲を切り替える。終わったら通常に戻す。 */
export function themeIsStale(theme: Theme,today=todayStr()){
  const hall=hallById(theme.hall||'',today);
  if(!hall || !hall.sids.includes(theme.sid))return true;
  const exam=hallExam(hall,today);
  if(!exam)return !!theme.exam;
  return !exam.sids.includes(theme.sid) || theme.exam?.title!==exam.title || theme.exam.days!==exam.days;
}
/* 出題してよい単元。その教材の中だけ。テスト前はさらに試験範囲だけ。 */
export function scopeSids(theme: Theme,today: string){
  const hall=hallById(theme.hall||'',today);
  return hall?new Set((theme.exam && hallExam(hall,today)?.sids) || hall.sids):null;
}
export function dueKeys(theme: Theme,today=todayStr()){
  const scope=scopeSids(theme,today);
  return dueList().filter(q=>!q.points && (!scope || scope.has(q._key.split('-')[0]))).map(q=>q._key);
}
/* 復習がたまっているときは、「わすれんぼう」を2体にする。 */
export function reviewFoes(due: number){return due>=4?2:due?1:0;}
/* 迷宮ごとの、復習の日が来ている問題の数。 */
export function dueBySid(){
  const out: Record<string, number>={};
  dueList().forEach(q=>{if(!q.points){const sid=q._key.split('-')[0];out[sid]=(out[sid]||0)+1;}});
  return out;
}
/* 単元の中での進み具合：一度でも正解した問題の数。 */
export function stageProgress(sid: string){
  const data=QUESTIONS[sid].data;
  return {right:data.filter((_,index)=>state.qStats[sid+'-'+index]?.correct>0).length,total:data.length};
}
export function floorOptions(run: Run | null,theme: Theme,floor: number,today=todayStr()){
  const scope=scopeSids(theme,today);
  const revenge=(run?.revenge||[]).filter(item=>item.floor<=floor && questionFromKey(item.key) && (!scope || scope.has(item.key.split('-')[0]))).map(item=>item.key);
  return {revenge,tablet:hasLesson(QUESTIONS[theme.sid]) && !isLessonSeen(theme.sid),review:reviewFoes(dueKeys(theme,today).length)};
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
  // 「まなぶ」のある単元は、やさしい問題から順に並べてある。はじめて解く問題は、その順に出す。
  const inOrder=hasLesson(QUESTIONS[theme.sid]);
  const score=(key: string)=>{
    const stat=state.qStats[key], weak=stat?.seen>0 && stat.box===0, fresh=!(stat?.seen>0);
    return (recent.has(key)?100+run.recent.indexOf(key):0)+(weak?(theme.exam?.days<=3?-3:1):fresh?0:2+stat.box*2)+(fresh && inOrder?Number(key.split('-')[1])/100:rng()*1.5);
  };
  const keys=QUESTIONS[theme.sid].data.map((q,index)=>({key:theme.sid+'-'+index,skip:!!q.points})).filter(item=>!item.skip).map(item=>item.key);
  const scored=keys.map(key=>({key,score:score(key)})).sort((a,b)=>a.score-b.score);
  return scored[0].key;
}
/* 同じ単元の、近い位置にあるやさしい問題。理解の確かめに使う。
   一行ずつの解き方がある単元は、やさしい順に並んでいるので、すぐ手前の問題から選ぶ。同じ答え方の問題か、選ぶだけの問題を先にする。 */
export function easierKey(key: string,exclude: string[]=[]): string | null {
  const [sid,raw]=key.split('-'), index=Number(raw), list=QUESTIONS[sid]?.data||[], guided=isGuided(sid);
  const choosing=(q: Question)=>['yon','maru','ana'].includes(q.type)&&!q.forceInput;
  const effort=(q: Question)=>choosing(q) || q.type===list[index].type&&!q.forceInput===!list[index].forceInput?0:q.type==='suji'||q.forceInput?2:4;
  const rate=(i: number)=>guided
    ? Math.abs(i-index)+(i>index?6:0)+(list[i].lv==='基礎'?0:2)+effort(list[i])
    : Math.abs(i-index)+(list[i].lv==='基礎'?0:4)+(choosing(list[i])?0:6);
  const near=list.map((_,i)=>i).filter(i=>i!==index && !exclude.includes(sid+'-'+i) && !list[i].points).sort((a,b)=>rate(a)-rate(b) || Math.abs(a-index)-Math.abs(b-index));
  return near.length?sid+'-'+near[0]:null;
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
