/* js/views/daily.ts — 「今日の3問」。ホームのいちばん上に1問目をそのまま出し、選んだ瞬間から始まる。
   出題の規則は js/daily.ts、問題の描画と採点は js/views/quiz.ts、場面は迷宮の拠点（たき火）を共用する。
   残りの数・休んだ日数・たまった復習の数は、どこにも出さない。 */
import { DAILY_COUNT, DAILY_LANES, DAILY_UI, arrangeDaily, canAskDaily, dayNumber, effort, isDate, isTapQuestion, needsGentle, normalizeDaily, takeKey, whyOrder } from '../daily.js';
import { DUNGEON_UI } from '../dungeon.js';
import { icon } from '../dungeon-art.js';
import { RIVER_NAME, starPlace } from '../stars.js';
import { NEEDS, QUESTIONS, displaySubjectForStage } from '../content.js';
import { SRS_INTERVAL, state, save, evalTitle, getStudyDay, isSolid, isStruggling, markStageStudied, stageLastStudied, starCount } from '../state.js';
import { questionFromKey, restoreSession, snapshotSession } from '../session.js';
import { addDays, app, el, escapeAttr, escapeHtml, shuffle, syncScreenHash, toast, todayStr } from '../utils.js';
import { stopTimer } from '../timer.js';
import { afterFigureHtml, solutionHtml, stepsHtml } from '../feedback.js';
import { playDungeonSound, stopBossTension, stopSpeech } from '../audio.js';
import { queueReport } from '../reporting.js';
import { bindCarry, carryTipHtml } from './carry.js';
import { activeExams, currentStage, hallById, syncStageClear } from './dungeon-study.js';
import { answerText, bindDungeonKeys, chestReady, claimChest, dungeonSave, enterDungeon, leaveDungeonQuestion, leaveStage, plainSubject, questionText, revealAnswer, showStage, stageHtml } from './dungeon.js';
import { questionBodyHtml, renderQuestion } from './quiz.js';
import type { DailyItem, DailyPool, DailySave } from '../daily.js';
import type { StageScene } from '../dungeon-stage.js';
import type { ActiveQuestion, QuestionStats, Session } from '../types.js';

/* ---------- 3問をえらぶ ---------- */
/* もう一度たしかめる日。一度もまちがえていない問題は、1週間はあける。すぐに戻すと、同じ問題ばかりに見える。 */
export function checkDay(stat: QuestionStats){
  if(stat.seen>stat.correct || !isDate(stat.due))return stat.due;
  const week=addDays(stat.due,7-(SRS_INTERVAL[stat.box]||0));
  return week>stat.due?week:stat.due;
}
/* 一度でも答えた問題の記録。on＝最後に答えた日（復習の間隔から逆算する）。 */
export function triedStats(sid: string){
  return QUESTIONS[sid].data.map((_,index)=>state.qStats[sid+'-'+index]).filter(stat=>stat?.seen>0 && isDate(stat.due))
    .map(stat=>({box:stat.box,on:addDays(stat.due,-(SRS_INTERVAL[stat.box]||0))}));
}
/* 続けてむずかしい単元で、最後にまちがえた日。むずかしくない単元と、まちがえたままの問題がない単元は、空文字。 */
export function stuckSince(sid: string){return sid && isStruggling(sid)?triedStats(sid).filter(stat=>!stat.box).map(stat=>stat.on).sort().pop() || '':'';}
/* いまの単元が続けてむずかしいときに、先に出す土台の単元。土台もむずかしければ、さらにその土台。なければ空文字。
   土台の問題が3つできたら、いちど元の単元にもどる。そこでまたまちがえたら、土台のつづきに進む。 */
export function groundOf(sid: string): string {
  // まだ固まっていなくて、出せる問題が残っている土台をさがす。
  const unfinished=(id: string)=>!isSolid(id) && QUESTIONS[id].data.some((q,index)=>canAskDaily(q) && !(state.qStats[id+'-'+index]?.box>0));
  const since=stuckSince(sid), needs=NEEDS[sid]||[], base=since && needs.find(unfinished);
  if(!base || needs.flatMap(triedStats).filter(stat=>stat.box && stat.on>since).length>=3)return '';
  return groundOf(base) || base;
}
/* その範囲から出せる問題を、理由ごとに分けて集める。at＝いま進めている単元、ground＝先に出す土台の単元。
   2つめは、先の単元の新しい問題。いまの範囲に出せるものがないときだけ使う。 */
export function dailyPools(sids: string[],today=todayStr(),gentle=false,at='',ground=''): DailyPool[] {
  const isTap=(key: string)=>isTapQuestion(questionFromKey(key));
  // 休み明けや、うまくいっていないときは、選ぶだけの問題を先にする。
  const light=(keys: string[])=>gentle?[...keys.filter(isTap),...keys.filter(key=>!isTap(key))]:keys;
  const ask=(sid: string,seen: boolean)=>QUESTIONS[sid].data.flatMap((q,index)=>canAskDaily(q) && seen===state.qStats[sid+'-'+index]?.seen>0?[sid+'-'+index]:[]);
  const tried=(list: string[])=>list.flatMap(sid=>ask(sid,true)).map(key=>{const stat=state.qStats[key];return {key,box:stat.box,due:checkDay(stat),miss:stat.seen-stat.correct};});
  const byDue=(a: { due: string },b: { due: string })=>a.due<b.due?-1:a.due>b.due?1:0, seen=tried(sids);
  const keys=(list: typeof seen)=>light(list.map(item=>item.key));
  // その日にまちがえた問題は、間をあけるために翌日以降に回す。まちがえた回数の少ないものから。
  const missed=(list: typeof seen)=>keys(list.filter(item=>item.box===0 && item.due<today).sort((a,b)=>a.miss-b.miss || byDue(b,a)));
  // 新しい問題は、いまの単元から並び順に。使えない形の問題しか残っていない単元は通りすぎる。
  // 「この1問をかえる」を何度押しても別の問題が出るように、選ぶだけの問題が30問たまるまで集める。
  const from=Math.max(0,sids.indexOf(at)), next: string[]=[], ahead: string[]=[];
  let taps=0;
  for(const sid of [...sids.slice(from),...sids.slice(0,from)]){
    if(taps>=30)break;
    const fresh=ask(sid,false);
    (next.length?ahead:next).push(...light(fresh));
    taps+=fresh.filter(isTap).length;
  }
  return [{
    again:missed(seen),
    review:keys(seen.filter(item=>item.box>0 && item.due<=today).sort((a,b)=>(gentle?b.box-a.box:a.box-b.box) || byDue(a,b))),
    base:ground?[...light(ask(ground,false)),...missed(tried([ground]))]:[],
    next,
    spare:keys(seen.filter(item=>item.box>0 && item.due>today).sort(byDue))
  },{again:[],review:[],base:[],next:ahead,spare:[]}];
}
/* 教科ごとの候補。英語は、単語（LEAP）を使っている人だけ、文法と1日おきに入れかえる。 */
export function lanePools(id: string,turn: number,today=todayStr(),gentle=false): DailyPool[] {
  const lane=DAILY_LANES.find(item=>item.id===id);
  const halls=(lane?.halls||[]).map(hall=>hallById(hall,today)).filter((hall,index)=>hall && (!index || hall.sids.some(sid=>stageLastStudied(sid)>0)));
  if(turn%2)halls.reverse();
  return halls.flatMap(hall=>{
    // ステージを最後まで解くと、点が低くても次の単元へ進む。土台は、最後に取り組んだ単元でも見る。
    const at=currentStage(hall,dungeonSave().halls[hall.id]?.sid), last=hall.sids.reduce((best,sid)=>stageLastStudied(sid)>stageLastStudied(best)?sid:best);
    return dailyPools(hall.sids,today,gentle,at,groundOf(last) || groundOf(at));
  });
}
/* 選ぶだけで答えられる問題だけにしぼる。1問目と「この1問をかえる」で使う。 */
export function tapPool(pool: DailyPool): DailyPool {
  const only=(keys: string[])=>keys.filter(key=>isTapQuestion(questionFromKey(key)));
  return {again:only(pool.again),review:only(pool.review),base:only(pool.base),next:only(pool.next),spare:only(pool.spare)};
}
export function studyDays(){return Object.entries(state.studyLog||{}).map(([date,day])=>({date,answered:day.answered,correct:day.correct}));}
export function buildDaily(today=todayStr(),round=0,lane='',before: { asked?: string[]; skipped?: string[] }={}): DailySave {
  const gentle=needsGentle(today,studyDays()), turn=dayNumber(today)+round, used=new Set(before.asked||[]), skipped=before.skipped||[], picked: DailyItem[]=[];
  const add=(pools: DailyPool[],id: string,at: number)=>{
    // 1問目は選ぶだけの問題にしたいので、最後の1つになってもまだなければ、その中から先に探す。
    const tapFirst=picked.length===DAILY_COUNT-1 && !picked.some(item=>isTapQuestion(questionFromKey(item.key)));
    for(const pool of tapFirst?[...pools.map(tapPool),...pools]:pools){
      const found=picked.length<DAILY_COUNT && takeKey(pool,whyOrder(turn+at,gentle,picked.map(item=>item.why)),used,skipped);
      if(found){used.add(found.key);picked.push({...found,lane:id});return true;}
    }
    return false;
  };
  // テストの7日前からは、その範囲だけにする。教科を自分でしぼったときは、そちらを優先する。
  const exam=lane?null:activeExams(today)[0];
  if(exam){const pools=dailyPools(exam.sids,today,gentle);for(let i=0;i<DAILY_COUNT;i++)add(pools,'test',i);}
  else if(lane){const pools=lanePools(lane,turn,today,gentle);for(let i=0;i<DAILY_COUNT;i++)add(pools,lane,i);}
  // 出せる問題が足りないときは、3教科のどれかでおぎなう。
  for(let pass=0;pass<DAILY_COUNT && picked.length<DAILY_COUNT;pass++)DAILY_LANES.forEach((_,step)=>{
    const index=(turn+step)%DAILY_LANES.length, {id}=DAILY_LANES[index];
    add(lanePools(id,turn+pass,today,gentle),id,index+pass);
  });
  const items=arrangeDaily(picked.map(item=>{
    const q=questionFromKey(item.key), [sid,index]=item.key.split('-');
    // 続けてむずかしい単元の問題は、できるだけ1問目にしない。
    return {...item,effort:effort(q,state.qStats[item.key],Number(index))+(isStruggling(sid)?1.5:0),tap:isTapQuestion(q)};
  })).map(({key,lane:id,why})=>({key,lane:id,why}));
  return {date:today,round,lane,items,session:snapshotSession(dailySession(items)),closed:false,sent:{answered:0,correct:0},asked:[...(before.asked||[]),...items.map(item=>item.key)],skipped,redone:[]};
}
export function choiceOrderFor(q: ActiveQuestion){return q?.choices?shuffle(q.choices.map((_,index)=>index)):null;}
export function dailySession(items: Pick<DailyItem,'key'>[],drill=false): Session {
  const list=items.map(item=>questionFromKey(item.key));
  return {sid:'daily',mode:'daily',title:'今日の3問',list,i:0,correct:0,combo:0,maxCombo:0,score:0,wrongThisRun:[],feverGauge:0,feverLeft:0,feverCount:0,weakHits:0,_forceChoice:true,choiceOrder:choiceOrderFor(list[0]),...(drill?{drill:true}:{})};
}

/* ---------- 保存データ ---------- */
/* いまのセット。日付が変わっていても、解いている途中ならそのまま続ける。 */
export function currentDaily(){
  if(!state.daily || DAILY_UI.save!==state.daily){DAILY_UI.save=normalizeDaily(state.daily);state.daily=DAILY_UI.save;}
  return state.daily as DailySave | null;
}
/* 今日のセット。なければ選んで保存する。 */
export function todaysDaily(today=todayStr()): DailySave {
  const save_=currentDaily();
  if(save_?.date===today && restoreSession(save_.session))return save_;
  // 前の日に送りきれなかった学習実績があれば、先に送る。
  if(save_)reportDaily(save_);
  const next=buildDaily(today,0,'',{skipped:save_?.skipped});
  state.daily=next;DAILY_UI.save=next;save();
  return next;
}
export function dailyAnswered(c: Session){return c.i+(c.answer?1:0);}
/* 1問は答えていて、まだ終えていないか。このあいだは、日付が変わってもそのまま続けられる。 */
export function dailyUnderway(){
  const save_=currentDaily(), c=restoreSession(save_?.session);
  return !!c && !save_.closed && dailyAnswered(c)>0;
}
/* 今日の星は、もうともっているか。 */
export function isLitToday(today=todayStr()){return getStudyDay(today).answered>0 || (state.leapDailySessions?.[today]||0)>0;}
/* 解説を読んだところで離れていたら、つぎの問題に進めておく。 */
export function advanceDaily(c: Session){
  if(!c.answer || c.i>=c.list.length-1)return;
  c.i++;
  delete c.answer;delete c.draft;delete c._timeLeft;delete c._timeLimit;delete c._nenpyoOrder;delete c.win;delete c.dungeonMessage;
  c._locked=false;c._forceChoice=true;c.choiceOrder=choiceOrderFor(c.list[c.i]);
}
export function keepDaily(c: Session){
  const save_=currentDaily();
  if(save_ && !c.drill)save_.session=snapshotSession(c);
  save();
}
/* 学習実績。受信側が受け付ける「review」として送る。1問で終えた日も送り、続きを解いたら増えた分だけを送る。 */
export function reportDaily(save_=currentDaily()){
  const c=restoreSession(save_?.session);
  if(!c || c.drill)return false;
  const answered=c.correct+c.wrongThisRun.length-save_.sent.answered, correct=c.correct-save_.sent.correct;
  if(answered<=0)return false;
  const names=[...new Set(save_.items.slice(save_.sent.answered,dailyAnswered(c)).map(item=>laneName(item)))].join('・');
  if(!queueReport({},{mode:'review',stage:'daily',title:'今日の3問（'+names+'）',subject:'教科横断',outcome:'normal',partial:dailyAnswered(c)<c.list.length,answered,correct,score:correct*10,learned:null,elapsedSeconds:null}))return false;
  save_.sent={answered:save_.sent.answered+answered,correct:save_.sent.correct+correct};
  save();
  return true;
}

/* ---------- 言葉 ---------- */
export function laneName(item: Pick<DailyItem,'key' | 'lane'>){
  return DAILY_LANES.find(lane=>lane.id===item.lane)?.name || plainSubject(displaySubjectForStage(item.key.split('-')[0]));
}
export function shortDate(date: string){const [,m,d]=date.split('-').map(Number);return m+'月'+d+'日';}
/* なぜこの問題が出ているのか。答える前に出すので、身がまえさせない言い方にする。 */
export function whyLabel(item: DailyItem){
  if(item.why==='again')return '前に考えた問題を、もう一度';
  if(item.why==='review' || item.why==='spare')return '前にできた問題';
  if(item.lane==='test')return 'テストの範囲から';
  if(item.why==='base')return '土台をたしかめる問題';
  return item.key.endsWith('-0')?'新しい単元の、はじめの1問':'つぎの問題';
}
export function winText(from: string){return from?shortDate(from)+'にまちがえた問題。今日はできた。':'前にまちがえた問題。今日はできた。';}
/* いまの星が、どの星座の何番めか。 */
export function starLine(total=starCount()){
  if(!total)return '';
  const {item,index,complete}=starPlace(total);
  if(!item)return RIVER_NAME+'の、'+(index+1)+'個めの星。';
  return complete?`「${item.name}」が、できあがった。`:`「${item.name}」の、${index+1}つめの星。`;
}
/* 今日の3問の外で、今日最初の1問に答えたときのお知らせ。lit＝答える前から、もうともっていたか。 */
export function announceStar(lit: boolean){if(!lit && isLitToday())toast('★ 今日の星がともったよ。'+starLine());}
/* 最後に勉強した日から何日あいたか。はじめてなら -1。 */
export function restDays(today=todayStr()){
  const last=studyDays().filter(day=>day.answered>0 && day.date<today).map(day=>day.date).sort().pop();
  return last?dayNumber(today)-dayNumber(last)-1:-1;
}
export function dailyGreeting(today=todayStr(),answered=0){
  if(isLitToday(today))return [answered?'つづきは、ここから':'今日の3問','今日の星は、もうともっているよ。'];
  const rest=restDays(today);
  if(rest<0)return ['1問、えらんでみて','それだけで、今日の星がともるよ。'];
  if(rest>=3)return ['おかえり。火は残してあるよ','1問だけでも、今日の星がともるよ。'];
  return ['今日の3問','1問だけでも、今日の星がともるよ。'];
}

/* ---------- ホームの札 ---------- */
export function dailyDotsHtml(c: Session){
  const answered=dailyAnswered(c);
  return `<span class="dailyDots" role="img" aria-label="${c.list.length}問のうち${answered}問答えた">${c.list.map((q,index)=>`<i class="${index<answered?'on':index===answered?'now':''}"></i>`).join('')}</span>`;
}
export function dailyCardHtml(today=todayStr()){
  const save_=todaysDaily(today), c=restoreSession(save_.session);
  // 「今日はここまで」を選んだ日は、つぎの問題を見せずに、おしまいの札にする。
  const rest=c.list.length-dailyAnswered(c), over=save_.closed || !rest;
  if(!over){advanceDaily(c);save_.session=snapshotSession(c);}
  const [head,lead]=over?['今日のぶんは、できた',starLine()+' つづきは、また気が向いたときに。']:dailyGreeting(today,dailyAnswered(c)), item=save_.items[c.i], q=c.list[c.i];
  const text=(value: string)=>questionText(q,value);
  const choices=q.type==='maru'?`<div class="dailyMaru"><button class="opt" type="button" data-daily-mx="true">○</button><button class="opt" type="button" data-daily-mx="false">×</button></div>`
    :isTapQuestion(q)?c.choiceOrder.map((index,pos)=>`<button class="opt" type="button" data-daily-pick="${pos}">${text(q.choices[index])}</button>`).join('')
    :`<a class="btn dailyOpen" href="#/today">数字で答える →</a>`;
  return `<section class="daily dailyCard" aria-labelledby="dailyTitle">
    <div class="dailyScene"><canvas id="dgStage" aria-hidden="true"></canvas><div class="dailyHello"><h2 id="dailyTitle">${head}</h2><p>${lead}</p></div></div>
    ${over?`<div class="dailyBody dailyOver">${rest?`<button class="btn secondary" id="dailyRest" type="button">つづきの${rest}問</button>`:'<button class="btn secondary" id="dailyMore" type="button">もう3問だけ</button>'}<a class="btn secondary" href="#/today">今日のまとめ</a></div>`:`<div class="dailyBody">
      <p class="dailyWhy"><b>${escapeHtml(laneName(item))}</b><span>${whyLabel(item)}</span>${dailyDotsHtml(c)}</p>
      <div class="dailyAsk">${questionBodyHtml(q,text)}</div>
      <div class="dailyChoices${q.choices?.some(choice=>choice.length>14)?'':' pair'}">${choices}</div>
      <button class="dailyUnknown" id="dailyUnknown" type="button">わからない。考え方を見る</button>
      ${dailyOptionsHtml(save_)}</div>`}
  </section>`;
}
/* 問題をかえる・教科をしぼるのは、したい人だけが開く場所に置く。 */
export function dailyOptionsHtml(save_: DailySave){
  return `<details class="dailyOptions"><summary>べつの問題にする</summary><div><button type="button" id="dailySwap">この1問をかえる</button>${DAILY_LANES.map(lane=>`<button type="button" data-daily-lane="${lane.id}" aria-pressed="${save_.lane===lane.id}">${lane.name}だけ</button>`).join('')}${save_.lane?'<button type="button" data-daily-lane="">3教科を1問ずつ</button>':''}</div></details>`;
}
export function bindDailyCard(repaint: ()=>void){
  const shown=currentDaily();
  const pick=(selector: string)=>{
    // 出したまま日付が変わっていたら、新しい日の問題を見せるだけにする。見ていない問題に答えたことにはしない。
    if(todaysDaily()!==shown){repaint();return;}
    openDaily();document.querySelector<HTMLElement>('.dgAsk '+selector)?.click();
  };
  document.querySelectorAll<HTMLElement>('[data-daily-pick]').forEach(button=>button.addEventListener('click',()=>pick(`[data-i="${button.dataset.dailyPick}"]`)));
  document.querySelectorAll<HTMLElement>('[data-daily-mx]').forEach(button=>button.addEventListener('click',()=>pick(`[data-mx="${button.dataset.dailyMx}"]`)));
  document.getElementById('dailyUnknown')?.addEventListener('click',()=>pick('#examUnknown'));
  document.getElementById('dailyMore')?.addEventListener('click',()=>{moreDaily();openDaily();});
  document.getElementById('dailyRest')?.addEventListener('click',restDaily);
  document.getElementById('dailySwap')?.addEventListener('click',()=>{if(swapDaily())repaint();});
  document.querySelectorAll<HTMLElement>('[data-daily-lane]').forEach(button=>button.addEventListener('click',()=>{moreDaily(button.dataset.dailyLane);repaint();}));
  showDailyScene();
}
/* 場面。今日の星がまだなら、最後の1つはともさずに待つ。 */
export function showDailyScene(options: { chest?: 'closed' | 'ready' | 'open' }={}){
  const lit=isLitToday(), quiet=!DUNGEON_UI.iris;
  DUNGEON_UI.iris=false;
  showStage({kind:'camp',biome:0,quiet,chest:options.chest || (chestReady()?'ready':'closed'),stars:starCount()+(lit?0:1),hold:!lit});
}

/* ---------- 問題の画面（#/today） ---------- */
export function renderDaily(){
  const save_=todaysDaily();
  if(save_.closed){renderDailyEnd();return;}
  openDaily();
}
export function openDaily(){
  const save_=todaysDaily(), c=restoreSession(save_.session);
  save_.closed=false;
  bindDungeonKeys();
  syncScreenHash('#/today');
  state.cur=c;
  renderQuestion();
  window.scrollTo?.(0,0);
}
/* 途中でおしまいにした日の、残りの問題。 */
export function restDaily(){
  const save_=todaysDaily(), c=restoreSession(save_.session);
  advanceDaily(c);save_.session=snapshotSession(c);save();
  openDaily();
}
/* つぎのセット。教科をしぼるとき、まだ1問も答えていなければ、いまのセットと入れかえる。 */
export function moreDaily(lane?: string){
  const save_=todaysDaily(), c=restoreSession(save_.session), fresh=dailyAnswered(c)===0;
  reportDaily(save_);
  const next=buildDaily(save_.date,save_.round+(fresh?0:1),lane ?? save_.lane,{asked:fresh?save_.asked.slice(0,-save_.items.length):save_.asked,skipped:save_.skipped});
  state.daily=next;DAILY_UI.save=next;save();
}
/* いまの1問だけ、同じ教科のほかの問題にかえる。 */
export function swapDaily(){
  const save_=todaysDaily(), c=restoreSession(save_.session), item=save_.items[c.i], today=save_.date;
  if(!item || c.answer)return false;
  const exam=item.lane==='test'?activeExams(today)[0]:null, pools=exam?dailyPools(exam.sids,today,true):lanePools(item.lane,dayNumber(today),today,true);
  const skipped=[...save_.skipped,item.key].slice(-24), used=new Set([...save_.asked,item.key]);
  // 選ぶだけの問題がもうなければ、先の単元へとびこさずに、いまの範囲の数字で答える問題にする。
  const found=pools.flatMap(pool=>[tapPool(pool),pool]).map(pool=>takeKey(pool,['review','base','next','again','spare'],used,skipped)).find(Boolean);
  if(!found){toast('ほかに出せる問題が、いまはなかったよ。');return false;}
  save_.items[c.i]={...found,lane:item.lane};save_.asked.push(found.key);save_.skipped=skipped;
  c.list[c.i]=questionFromKey(found.key);c.draft=[];c.choiceOrder=choiceOrderFor(c.list[c.i]);
  save_.session=snapshotSession(c);save();
  return true;
}
export function dailyItem(c: Session){return currentDaily()?.items.find(item=>item.key===c.list[c.i]._key) || {key:c.list[c.i]._key,lane:'',why:'spare' as const};}
export function dailyHudHtml(c: Session){
  const item=dailyItem(c);
  return stageHtml('camp dailyStage',`<div class="dailyHello"><h1>${c.drill?'もう一度だけ':'今日の3問'}</h1>${c.drill?'<p>練習なので、記録には入らないよ。</p>':`${dailyDotsHtml(c)}<p>${whyLabel(item)}</p>`}</div>`);
}
/* 問題の上の見出し。教科と単元だけを出す。 */
export function dailyTagsHtml(c: Session){
  const item=dailyItem(c), sid=item.key.split('-')[0];
  return `<div class="qtypebar"><span class="tag lv">${escapeHtml(laneName(item))}</span><span class="tag">${escapeHtml(QUESTIONS[sid].title)}</span></div>`;
}
/* 採点の直後に呼ばれる（正誤の集計より前）。 */
export function answerDaily(correct: boolean,q: ActiveQuestion){
  const c=state.cur, first=!c.drill && !isLitToday();
  if(correct)c.correct++;else c.wrongThisRun.push(q);
  if(c.drill)return '';
  if(correct){c.score+=10;state.totalScore+=10;}
  // 新しい問題のときだけ、教材の「つづき」の位置を進める。土台の問題では動かさないので、土台ができたら元の単元にもどる。
  if(dailyItem(c).why==='next')markStageStudied(q._key.split('-')[0]);
  const scene=DUNGEON_UI.scene as StageScene | null;
  if(first)scene?.shine?.(()=>playDungeonSound('boon'));else if(correct)scene?.bless?.();
  return first?`<p class="dgResult good">${icon('star')}<b>今日の星が、ともった。</b> ${starLine(starCount()+1)}</p>`:'';
}
export function bindDailyNext(wrap: HTMLElement,q: ActiveQuestion){
  const c=state.cur;
  if(c.drill){
    const back=el(`<button class="btn" id="nextBtn" type="button">${c.answer.correct?'できた。もどる':'もどる'}</button>`);
    wrap.appendChild(back);
    back.addEventListener('click',()=>{const save_=currentDaily();if(c.answer.correct && save_ && !save_.redone.includes(q._key))save_.redone.push(q._key);save();renderDailyEnd();});
  }else{
    const dots=document.querySelector('.dailyStage .dailyDots');
    if(dots)dots.outerHTML=dailyDotsHtml(c);
    const last=c.i>=c.list.length-1, next=el(`<button class="btn" id="nextBtn" type="button">${last?'今日のまとめへ →':'つぎの問題へ →'}</button>`);
    wrap.appendChild(next);
    next.addEventListener('click',()=>{
      stopTimer();
      if(last){closeDaily();return;}
      advanceDaily(c);keepDaily(c);renderQuestion();window.scrollTo?.(0,0);
    });
    if(!last){
      const stop=el('<button class="btn secondary" id="dailyStop" type="button">今日はここまでにする</button>');
      wrap.appendChild(stop);
      stop.addEventListener('click',closeDaily);
    }
    if(c.answer.correct)syncStageClear(q._key.split('-')[0]);
    evalTitle();save();
  }
  revealAnswer(wrap);
}
export function closeDaily(){
  const save_=currentDaily(), c=state.cur;
  if(c?.mode==='daily' && !c.drill)save_.session=snapshotSession(c);
  save_.closed=true;
  reportDaily(save_);
  save();
  leaveStage(renderDailyEnd);
}

/* ---------- 締めの画面 ---------- */
export function dailyResults(save_: DailySave){
  const c=restoreSession(save_.session), missed=new Set(c.wrongThisRun.map(q=>q._key));
  return save_.items.slice(0,dailyAnswered(c)).map(item=>({item,q:questionFromKey(item.key),right:!missed.has(item.key),redone:save_.redone.includes(item.key),win:state.wins.find(win=>win.key===item.key && win.at===save_.date) || null}));
}
export function resultNote({item,right,redone,win}: ReturnType<typeof dailyResults>[number]){
  if(right)return win?winText(win.from):item.why==='next'?'新しい問題が、1つできた。':item.why==='base'?'土台の問題が、1つできた。':'ちゃんと覚えていた。';
  return redone?'もう一度やって、できた。':'考え方を見た。何日かしたら、また出てくるよ。';
}
/* 問題・答え・解説のひとまとまり。締めの画面と「星の記録」で同じものを見せる。 */
export function reviewHtml(q: ActiveQuestion){
  const text=(value: string)=>questionText(q,value);
  return `${questionBodyHtml(q,text)}<p class="dgAnswer">こたえ：<b>${text(answerText(q))}</b></p>${solutionHtml(q)?stepsHtml(q):`<p>${text(q.exp)}</p>`}${afterFigureHtml(q)}`;
}
/* 1問ぶんの結果。押すと、問題と答えが開く。 */
export function dailyResultHtml(result: ReturnType<typeof dailyResults>[number]){
  const {item,q}=result, done=result.right || result.redone;
  return `<li class="${done?'good':''}"><details><summary>${icon(done?'star':'book',1.5)}<span><strong>${escapeHtml(laneName(item))}<small>${escapeHtml(QUESTIONS[item.key.split('-')[0]].title)}</small></strong><span>${escapeHtml(resultNote(result))}</span></span></summary>
    ${reviewHtml(q)}</details>
    ${done?'':`<button class="dgKey" type="button" data-daily-drill="${escapeAttr(item.key)}">いま、もう一度やってみる</button>`}</li>`;
}
export function renderDailyEnd(){
  const save_=currentDaily() || todaysDaily(), results=dailyResults(save_), today=todayStr();
  leaveDungeonQuestion();stopTimer();stopBossTension();stopSpeech();
  save_.closed=true;
  if(!results.length){window.location.hash='#home';return;}
  const chest=chestReady(today)?claimChest():0, rest=save_.items.length-results.length, right=results.filter(result=>result.right || result.redone).length;
  save();
  syncScreenHash('#/today',window.location?.hash==='#/today');
  app().innerHTML='';
  app().appendChild(el(`<div class="dungeonScreen dgCenter dailyEnd">${stageHtml('camp dailyStage')}
    <div class="dailyEndBody"><div class="card"><h1>今日は、ここまででOK</h1><p class="dailyStar">${icon('star')}${starLine()}</p>
      <ul class="dailyList">${results.map(dailyResultHtml).join('')}</ul>
      ${chest?`<p class="dailyChest">${icon('gem')}今日の宝箱から、かけら +${chest}</p>`:''}
      <p class="muted">${right===results.length?'このまま閉じて大丈夫。記録は残っているよ。':'まちがえたところが見つかるのも、進んだ証拠。このまま閉じて大丈夫。'}</p>
      <a class="btn" id="dailyHome" href="#home">おしまい</a>
      <div class="dailyMoreRow">${rest?`<button class="dgKey" id="dailyRest" type="button">つづきの${rest}問</button>`:'<button class="dgKey" id="dailyAgain" type="button">もう3問だけ</button>'}<button class="dgKey" id="dailyDungeon" type="button">迷宮へ</button><a class="dgKey" href="#/sky">星の記録</a></div>
    </div>${carryTipHtml()}</div></div>`));
  bindCarry(renderDailyEnd);
  showDailyScene({chest:chest?'ready':dungeonSave().meta.chestDate===today?'open':'closed'});
  if(chest)setTimeout(()=>{(DUNGEON_UI.scene as StageScene | null)?.openChest?.();playDungeonSound('chest');},500);
  document.getElementById('dailyRest')?.addEventListener('click',restDaily);
  document.getElementById('dailyAgain')?.addEventListener('click',()=>{moreDaily();openDaily();});
  document.getElementById('dailyDungeon')?.addEventListener('click',()=>leaveStage(enterDungeon));
  document.querySelectorAll<HTMLElement>('[data-daily-drill]').forEach(button=>button.addEventListener('click',()=>drillDaily(button.dataset.dailyDrill)));
  window.scrollTo?.(0,0);
}
/* まちがえた問題を、その場でもう一度。選ぶ問題は選択肢を2つにしぼる。 */
export function drillDaily(key: string){
  const c=dailySession([{key}],true), q=c.list[0];
  if(q.choices && isTapQuestion(q))c.choiceOrder=shuffle([q.a as number,shuffle(q.choices.map((_,index)=>index).filter(index=>index!==q.a))[0]]);
  state.cur=c;
  renderQuestion();
  window.scrollTo?.(0,0);
}
