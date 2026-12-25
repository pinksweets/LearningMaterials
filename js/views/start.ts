/* js/views/start.js — 選ばなくても始められるようにするための、おすすめの単元の決め方。
   ホームの迷宮（js/views/dungeon.ts）と、結果画面の「次へ」が使う。
   候補は「近いテスト → 学習中に指定した単元・最近取り組んだ単元 → まだの教科の最初の単元」の順。 */
import { escapeAttr, escapeHtml, todayStr } from '../utils.js';
import { REVIEW_SIZE, state, stageLastStudied, isLessonSeen, studyMaterialStatus, isSolid, isStruggling } from '../state.js';
import { BASES, MATH1_LATER_IDS, NEEDS, QUESTIONS, studyUnitForStage } from '../content.js';
import { hasLesson } from '../lesson.js';
import { sessionHash, restoreSession } from '../session.js';
import { materialCatalog } from './materials.js';
import { testPrepCategories } from './home.js';

/* 単元内の学習順。「必要なときの復習」は、一覧では先頭に見せて、進む順では最後に回す。 */
export function unitLearningOrder(unit){
  const later=sid=>MATH1_LATER_IDS.includes(sid);
  return [...unit.sids.filter(sid=>!later(sid)),...unit.sids.filter(later)];
}
/* 次に取り組むステージ。最後に取り組んだステージが途中ならそこから、クリア済みならその先の未クリアへ進む。 */
export function unitNextStage(unit){
  const order=unitLearningOrder(unit);
  const latest=order.reduce((best,sid,index)=>stageLastStudied(sid)>stageLastStudied(order[best])?index:best,0);
  return [...order.slice(latest),...order.slice(0,latest)].find(sid=>!state.stageCleared[sid]);
}
export function unitLastStudied(unit){
  return unit.sids.reduce((latest,sid)=>Math.max(latest,stageLastStudied(sid)),0);
}
/* まだ取り組める単元か（完了の指定・全ステージクリアは対象外）。 */
export function unitIsOpen(unit){
  return state.studyMaterials?.[unit.id]!=='completed' && unit.sids.some(sid=>!state.stageCleared[sid]);
}
/* 1タップで始めるリンク。レッスン付きで未読なら、従来どおり「まなぶ」から入る。 */
export function stageStartHash(sid){
  const stage=QUESTIONS[sid];
  return hasLesson(stage) && !isLessonSeen(sid)?'#/lesson/'+encodeURIComponent(sid):'#/stage/'+encodeURIComponent(sid)+'/1';
}
export function daysAgoLabel(at,today=todayStr()){
  if(!at)return '';
  const [y,m,d]=today.split('-').map(Number);
  const then=new Date(at);
  const days=Math.round((new Date(y,m-1,d).getTime()-new Date(then.getFullYear(),then.getMonth(),then.getDate()).getTime())/86400000);
  if(days<=0)return '今日';
  if(days===1)return 'きのう';
  if(days<7)return days+'日前';
  if(days<35)return Math.floor(days/7)+'週間前';
  return 'しばらく前';
}

/* 途中のステージ・復習。完了にした単元のものはホームでは出さない（教科の画面では再開できる）。 */
export function resumableSession(){
  const c=state.cur?.mode==='practice'?restoreSession(state.resumeSession):state.cur;
  if(!c || !Array.isArray(c.list) || c.result)return null;
  if(c.mode!=='review' && studyMaterialStatus(studyUnitForStage(c.sid)?.id)==='completed')return null;
  return c;
}

/* 選ばなくても始められる候補。先頭がホームの大きなボタンになる。 */
export function startCandidates(today=todayStr(),limit=4){
  const categories=testPrepCategories(today);
  const category=new Map(categories.map(item=>[item.subject,item]));
  const isPastTest=subject=>{const item=category.get(subject);return !!item && item.past && !item.keepSubject;};
  const catalog=materialCatalog(today).map(item=>({...item,lastAt:unitLastStudied(item),open:unitIsOpen(item)}));
  const out=[], used=new Set(), usedSubjects=new Set();
  const add=(item,reason,test?: (typeof categories)[number])=>{
    if(!item || !item.open || used.has(item.id))return;
    const sid=unitNextStage(item);
    if(!sid)return;
    used.add(item.id);usedSubjects.add(item.subject);
    out.push({id:item.id,sid,reason,test:test||null,href:stageStartHash(sid),listHref:item.href,
      title:QUESTIONS[sid].title,subjectTitle:item.subjectTitle,unitTitle:item.title,lastAt:item.lastAt,
      cleared:item.sids.filter(id=>state.stageCleared[id]).length,total:item.sids.length,
      lesson:hasLesson(QUESTIONS[sid]) && !isLessonSeen(sid)});
  };
  const byRecent=(a,b)=>b.lastAt-a.lastAt;

  // 1) これから・期間中のテスト対策（近い順）。取り組み中の単元があればその続き。
  categories.filter(item=>!item.hidden && !item.evergreen && !item.past)
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:b.added-a.added)
    .forEach(item=>{
      const units=catalog.filter(unit=>unit.subject===item.subject && (!item.unitId || unit.id===item.unitId) && unit.open);
      const started=units.filter(unit=>unit.lastAt>0).sort(byRecent)[0];
      add(started || units.find(unit=>/テスト/.test(unit.group+unit.title)) || units[0],'test',item);
    });

  // 2) 「学習中にする」で指定した単元と、最近取り組んだ単元（新しい順）。
  const subjects=[...new Set(catalog.map(item=>item.subject))].filter(subject=>!isPastTest(subject)).map(subject=>{
    const units=catalog.filter(item=>item.subject===subject);
    return {units,lastAt:units.reduce((latest,unit)=>Math.max(latest,unit.lastAt),0)};
  });
  const pinned=catalog.filter(item=>state.studyMaterials?.[item.id]==='studying');
  const recent=[];
  subjects.filter(subject=>subject.lastAt>0).forEach(({units})=>{
    const started=units.filter(unit=>unit.open && unit.lastAt>0).sort(byRecent).slice(0,2);
    if(started.length){recent.push(...started);return;}
    // 直前の単元を終えていたら、その教科の次の単元へ進む。
    const latest=units.reduce((best,unit,index)=>unit.lastAt>units[best].lastAt?index:best,0);
    const next=units.slice(latest+1).find(unit=>unit.open) || units.find(unit=>unit.open);
    if(next)recent.push({...next,lastAt:units[latest].lastAt,followUp:true});
  });
  [...pinned.map(item=>({...item,pinned:true})),...recent].sort(byRecent)
    .forEach(item=>add(item,item.pinned?'pinned':item.followUp?'next':'recent'));

  // 3) 候補が少ないときは、まだ候補に出ていない教科の最初の単元で埋める。
  subjects.forEach(({units})=>{
    if(out.length<limit && !usedSubjects.has(units[0].subject))add(units.find(unit=>unit.open),'new');
  });
  return out.slice(0,limit);
}

/* 通常の問題や復習を途中でやめていたときの「続きから」と、復習。
   たまった数は出さない。1回5問だけなので、何日休んでも量は変わらない。 */
export function startPanelHtml(dueCount=0){
  const session=resumableSession();
  const main=session
    ? `<a class="startMain" data-start="resume" href="${escapeAttr(sessionHash(session))}">
        <span class="startKicker">途中の問題の続きから</span><strong>${escapeHtml(session.title)}</strong>
        <span class="startMeta">${session.i+1}問目から再開</span></a>`:'';
  const review=dueCount?`<button class="startReview" id="reviewBtn" type="button"><strong>復習を${Math.min(REVIEW_SIZE,dueCount)}問だけ</strong><span>前にできた問題から出るよ</span></button>`:'';
  return main||review?`<section class="startPanel" aria-label="続きと復習">${main}${review}</section>`:'';
}

/* 結果画面の「次へ」。同じ単元の未クリアのステージ、なければ次のおすすめ。 */
export function nextStageAfter(sid,today=todayStr()){
  const unit=studyUnitForStage(sid);
  if(unit){
    const order=unitLearningOrder(unit), index=order.indexOf(sid);
    const next=[...order.slice(index+1),...order.slice(0,index)].find(id=>!state.stageCleared[id]);
    if(next)return {sid:next,href:stageStartHash(next),title:QUESTIONS[next].title,sameUnit:true};
  }
  const candidate=startCandidates(today).find(item=>item.sid!==sid);
  return candidate?{sid:candidate.sid,href:candidate.href,title:candidate.title,sameUnit:false}:null;
}

/* ---------- できなかったときに、もどる単元（data/prerequisites.js の地図） ---------- */
/* 先に確かめるとよい単元を、1つだけ。その土台も前にむずかしかったなら、さらに前へもどる。
   土台がもう固まっていれば null（その単元を、もう一度やるのがいちばん早い）。 */
export function stepBack(sid: string): { sid: string; title: string; gives: string; href: string } | null {
  const base=(NEEDS[sid] || []).find(id=>!isSolid(id));
  if(!base)return null;
  return (isStruggling(base) && stepBack(base)) || {sid:base,title:QUESTIONS[base].title,gives:BASES[base],href:stageStartHash(base)};
}
/* 土台ができたあとに帰る、前にむずかしかった単元。いちばん最近のものを1つだけ。 */
export function stepReturn(sid: string){
  const from=Object.keys(NEEDS).filter(id=>NEEDS[id].includes(sid) && isStruggling(id)).sort((a,b)=>stageLastStudied(b)-stageLastStudied(a))[0];
  return from?{sid:from,title:QUESTIONS[from].title,href:stageStartHash(from)}:null;
}
