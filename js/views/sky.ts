/* js/views/sky.ts — 「星の記録」。勉強した日を星座に、あとでできるようになった問題を一覧にして残す。
   見せるのは、増えていくものだけ。続いた日数・残りの数・正答率は出さない。 */
import { CONSTELLATIONS, RIVER_NAME, plotStars, skyOf } from '../stars.js';
import { DAILY_LANES } from '../daily.js';
import { icon } from '../dungeon-art.js';
import { CARDS, QUESTIONS, isWordTestStage } from '../content.js';
import { state, evalTitle, getStudyDay, starCount, studyVolumeLevel, weeklyStudySummary } from '../state.js';
import { questionFromKey } from '../session.js';
import { addDays, app, el, escapeAttr, escapeHtml, syncScreenHash, todayStr } from '../utils.js';
import { stopTimer } from '../timer.js';
import { stopBossTension, stopSpeech } from '../audio.js';
import { currentStage, hallById } from './dungeon-study.js';
import { answerText, dungeonSave, leaveDungeonQuestion, questionText } from './dungeon.js';
import { isLitToday, laneName, shortDate } from './daily.js';
import { questionBodyHtml } from './quiz.js';
import { bindCarry, carryTipHtml } from './carry.js';
import type { Constellation } from '../stars.js';
import type { Win } from '../types.js';

/* ---------- 星座 ---------- */
/* 星座の絵。場面のドット絵と粗さをそろえるため、整数の位置に置いた四角だけで描く。lit＝ともっている星の数。 */
export function constellationSvg(item: Constellation,lit=item.stars.length,w=64,h=48){
  const points=plotStars(item,w,h,6).map(point=>({x:Math.round(point.x),y:Math.round(point.y),size:point.size}));
  const box=(x: number,y: number,wide=1,tall=1)=>`M${x} ${y}h${wide}v${tall}h-${wide}z`;
  const lines=item.lines.map(([from,to])=>{
    const a=points[from], b=points[to], steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    let d='';
    for(let i=3;i<=steps-3;i+=2)d+=box(Math.round(a.x+(b.x-a.x)*i/steps),Math.round(a.y+(b.y-a.y)*i/steps));
    return d?`<path class="skyLine${from<lit && to<lit?' on':''}" d="${d}"/>`:'';
  }).join('');
  const stars=points.map(({x,y,size},index)=>{
    const on=index<lit, shape=!on?box(x,y):size===1?box(x,y,2,2):size===2?box(x-1,y,3,1)+box(x,y-1,1,3):box(x-1,y-1,3,3)+box(x-2,y,5,1)+box(x,y-2,1,5);
    return `<path class="skyStar${on?' on':''}" d="${shape}"/>`;
  }).join('');
  return `<svg class="skyFigure" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" role="img" aria-label="${escapeAttr(item.name+'。'+item.stars.length+'この星のうち'+lit+'こが、ともっている')}">${lines}${stars}</svg>`;
}
export function skyNowHtml(total=starCount()){
  const {done,now,lit,river}=skyOf(total);
  if(!now)return `<section class="card skyNow"><div><h2>${RIVER_NAME}</h2><p>${CONSTELLATIONS.length}の星座が、全部できあがった。いまは${RIVER_NAME}に、${river}この星。</p></div></section>`;
  const lead=lit?`${lit}つめの星まで、ともった。`:done.length?'つぎは、この星座。':isLitToday()?'':'最初の星は、今日の1問でともるよ。';
  return `<section class="card skyNow">${constellationSvg(now,lit,120,76)}<div><h2>${escapeHtml(now.name)}</h2>${lead?`<p class="skyLead">${lead}</p>`:''}<p>${escapeHtml(now.note)}</p></div></section>`;
}
export function skyDoneHtml(total=starCount()){
  const {done}=skyOf(total);
  if(!done.length)return '';
  return `<section class="card"><h2>できあがった星座<small>${done.length}</small></h2><div class="skyGrid">${done.slice().reverse().map(item=>`<figure>${constellationSvg(item)}<figcaption><b>${escapeHtml(item.name)}</b>${escapeHtml(item.note)}</figcaption></figure>`).join('')}</div></section>`;
}

/* ---------- できるようになったこと ---------- */
/* 1回でも正解した問題の数。まちがえても減らない。 */
export function solvedCounts(){
  const counts: Record<string, number>={};
  Object.entries(state.qStats||{}).forEach(([key,stat])=>{const sid=key.split('-')[0];if(stat?.correct>0 && !isWordTestStage(sid))counts[sid]=(counts[sid]||0)+1;});
  return counts;
}
export function solvedHtml(today=todayStr()){
  const counts=solvedCounts(), total=Object.values(counts).reduce((sum,n)=>sum+n,0);
  if(!total)return '';
  const lanes=DAILY_LANES.map(lane=>{
    const halls=lane.halls.map(id=>hallById(id,today)).filter(Boolean), sid=halls[0]?currentStage(halls[0],dungeonSave().halls[halls[0].id]?.sid):'';
    return {name:lane.name,count:halls.flatMap(hall=>hall.sids).reduce((sum,id)=>sum+(counts[id]||0),0),next:sid?QUESTIONS[sid].title:''};
  });
  return `<section class="card skySolved"><h2>解けたことのある問題<small>${total}</small></h2><ul>${lanes.map(lane=>`<li><b>${lane.name}</b><strong>${lane.count}</strong>${lane.next?`<span>いま　${escapeHtml(lane.next)}</span>`:''}</li>`).join('')}</ul></section>`;
}
export function winHtml(win: Win){
  const q=questionFromKey(win.key), text=(value: string)=>questionText(q,value);
  return `<li><details><summary><span class="winWhen">${icon('star')}${win.from?shortDate(win.from)+'にまちがえて、':''}${shortDate(win.at)}にできた<small>${escapeHtml(laneName({key:win.key,lane:''}))}　${escapeHtml(QUESTIONS[win.key.split('-')[0]].title)}</small></span><span class="winAsk">${text(q.q)}</span></summary>
    ${questionBodyHtml(q,text)}<p class="dgAnswer">こたえ：<b>${text(answerText(q))}</b></p><p>${text(q.exp)}</p></details></li>`;
}
/* 前の日までにまちがえていて、別の日にできた問題。新しい順。 */
export function winsHtml(show=5){
  const wins=state.wins.filter(win=>questionFromKey(win.key)).reverse();
  const list=(items: Win[])=>`<ul class="winList">${items.map(winHtml).join('')}</ul>`;
  return `<section class="card"><h2>できるようになった問題${wins.length?`<small>${wins.length}</small>`:''}</h2>${wins.length?list(wins.slice(0,show))+(wins.length>show?`<details class="winOlder"><summary>これより前の記録</summary>${list(wins.slice(show))}</details>`:'')
    :'<p class="muted">まちがえた問題は、何日かあけてもう一度出てくる。そのとき解けたら、ここに残っていくよ。</p>'}</section>`;
}

/* ---------- 勉強した日のカレンダー ---------- */
export function dateParts(dateStr: string){return dateStr.split('-').map(Number);}
export function dayOfWeek(dateStr: string){const [y,m,d]=dateParts(dateStr);return new Date(y,m-1,d).getDay();}
export function studyDetailHtml(date: string,day=getStudyDay(date)){
  const subjects=Object.entries((day.subjects||{}) as Record<string, number>).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name,count])=>name+' '+count+'問').join('、');
  return `<b>${shortDate(date)}</b>　${day.answered?`${day.answered}問に答えて、${day.correct}問正解${subjects?`<br>${escapeHtml(subjects)}`:''}`:'お休み'}`;
}
export function studyGrassHtml(today=todayStr(),weeks=14){
  const start=addDays(today,-((weeks-1)*7+dayOfWeek(today)));
  return `<div class="grassWrap"><div class="grassGrid" role="group" aria-label="直近${weeks}週間のカレンダー">${Array.from({length:weeks*7},(_,index)=>{
    const date=addDays(start,index), future=date>today, answered=future?0:getStudyDay(date).answered, label=shortDate(date)+(future?'':'　'+(answered?answered+'問':'お休み'));
    return `<button class="grassDay l${studyVolumeLevel(answered)}${date===today?' today selected':''}${future?' future':''}" type="button" data-study-date="${date}" aria-label="${label}"${future?' disabled':''}></button>`;
  }).join('')}</div></div>`;
}
export function studyPanelHtml(today=todayStr()){
  const week=weeklyStudySummary(today);
  return `<details class="card studyPanel"><summary>${icon('calendar')}勉強した日のカレンダー</summary>${studyGrassHtml(today)}
    <p class="studyDetail" id="studyLogDetail" role="status">${studyDetailHtml(today)}</p>${week.answered?`<p class="muted">この7日間は、${week.activeDays}日で${week.answered}問。</p>`:''}</details>`;
}

/* ---------- 画面 ---------- */
export function renderSky(){
  leaveDungeonQuestion();stopTimer();stopBossTension();stopSpeech();
  if(!state.title)evalTitle();
  syncScreenHash('#/sky');
  const total=starCount(), today=todayStr();
  app().innerHTML='';
  app().appendChild(el(`<div class="dungeonScreen skyScreen">
    <nav class="quizBreadcrumb" aria-label="現在地"><a href="#home">ホーム</a><span>› 星の記録</span></nav>
    <header class="skyHead"><h1>星の記録</h1><p>${icon('star',2)}<b>${total}</b>勉強した日の数だけ、星がともる。休んでも、へらないよ。</p></header>
    ${carryTipHtml()}${skyNowHtml(total)}${winsHtml()}${solvedHtml(today)}${skyDoneHtml(total)}${studyPanelHtml(today)}
    <details class="card skyMore"><summary>${icon('trophy')}称号・バッジ・図鑑</summary>
      <p>称号　<b>${escapeHtml(state.title)}</b>　｜　合計スコア　<b>${state.totalScore}</b></p>
      ${state.badges.size?`<ul class="skyBadges">${[...state.badges].map(badge=>`<li>${escapeHtml(badge)}</li>`).join('')}</ul>`:''}
      <a class="dgKey" id="collBtn" href="#/collection">${icon('book')}学習図鑑（${state.cards.size}/${CARDS.length}）</a></details>
    <details class="card skyMore"><summary>${icon('spark')}星から生まれた英単語</summary>
      <dl><dt>disaster　災害</dt><dd>dis は「悪い」、astro は「星」。わざわいは星のめぐりが悪いせいだ、と考えられていたころの言葉。</dd><dt>consider　よく考える</dt><dd>ラテン語の sidus（星）から来ていて、もとは「星をじっと見る」ことだった、という説がある。</dd></dl></details>
  </div>`));
  bindCarry(renderSky);
  document.querySelectorAll<HTMLElement>('[data-study-date]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('.grassDay.selected').forEach(node=>node.classList.remove('selected'));
    button.classList.add('selected');
    document.getElementById('studyLogDetail').innerHTML=studyDetailHtml(button.dataset.studyDate);
  }));
}
