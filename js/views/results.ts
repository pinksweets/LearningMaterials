import { el, app, toast, escapeHtml, escapeAttr } from "../utils.js";
import { stopTimer } from "../timer.js";
import { stopBossTension, stopSpeech, playBossResultSound } from "../audio.js";
import { PASS_PCT, REVIEW_SIZE, state, save, dueList, evalTitle, masteredCount, starCount, studyMaterialStatus } from "../state.js";
import { QUESTIONS, STAGE_ORDER, isWordTestStage, CARDS, MATH1_PREP_SUBJECT, displaySubjectForStage, studyUnitForStage } from "../content.js";
import { renderHome } from "./home.js";
import { renderStageHome } from "./subject.js";
import { mathChapterForStage } from './math.js';
import { startStage, startReview, startBoss } from "./quiz.js";
import { renderSeptember15Home, startSeptember15Review } from "./september15.js";
import { renderSeptemberHome, startSeptemberReview } from "./september.js";
import { syncScreenHash } from '../utils.js';
import { sessionHash } from '../session.js';
import { reportCompletion, appendReportingStatus } from './reporting.js';
import { nextStageAfter, stepBack, stepReturn } from './start.js';
import { mathADiagram } from '../ma26-display.js';
import { isMockExam, examTotal, examBreakdown, examAnswer } from '../mock-exam.js';

/* ============================================================
   追加機能：ボス戦の勝敗画面
============================================================ */
export function renderBossDefeat(){
  stopTimer();
  stopBossTension();
  stopSpeech();
  playBossResultSound(false);
  const c=state.cur;
  c.result='defeat';
  reportCompletion(c);
  syncScreenHash(sessionHash(c),true);
  save();
  app().innerHTML="";
  app().appendChild(el(`<div class="card center">
    <div class="bossResult">💀</div>
    <div style="font-size:1.3rem;font-weight:800">ボスにやられた…</div>
    <div class="muted">${c.bossName}　｜　与えたダメージ ${c.bossMaxHP-c.bossHP}/${c.bossMaxHP}</div>
    <div class="muted">弱点攻撃 ${c.weakHits||0}回　｜　フィーバー ${c.feverCount||0}回</div>
    <div style="margin:10px 0;font-weight:700">大丈夫、復習してから再挑戦しよう！</div>
    <div class="row" style="margin-top:16px">
      <button class="btn secondary" id="retryBtn">もう一度挑む</button>
      <button class="btn" id="homeBtn">${escapeHtml(resultHomeLabel(c))}</button>
    </div>
  </div>`));
  // 追加機能（教科選択ファースト化）：ボス戦は必ず特定教科のステージなので、直前の教科ホームへ戻る
  appendReportingStatus(c);
  document.getElementById('homeBtn').addEventListener('click',()=>renderStageHome(c.sid));
  document.getElementById('retryBtn').addEventListener('click',()=>startBoss(c.sid));
}
export function renderBossVictory(){
  stopTimer();
  stopBossTension();
  stopSpeech();
  playBossResultSound(true);
  const c=state.cur;
  c.result='victory';
  reportCompletion(c);
  syncScreenHash(sessionHash(c),true);
  if(!c.resultApplied)state.totalScore += c.score;
  c.resultApplied=true;
  state.bossCleared[c.sid]=true;
  const badgeName = QUESTIONS[c.sid].title+' 討伐';
  const newBadges=[];
  const addBadge=(name)=>{if(!state.badges.has(name)){state.badges.add(name);newBadges.push(name);}};
  addBadge(badgeName);
  evalTitle();
  save();

  const badgeHtml = newBadges.length
    ? `<div class="badges">${newBadges.map(b=>`<div class="badge">🏅 ${b} GET!</div>`).join("")}</div>` : "";

  app().innerHTML="";
  app().appendChild(el(`<div class="card center">
    <div class="bossResult">🏆</div>
    <div style="font-size:1.3rem;font-weight:800">ボス討伐！</div>
    <div class="muted">${c.bossName}　｜　残りライフ ${'❤'.repeat(c.lives)}　｜　獲得 ${c.score}点</div>
    <div class="muted">弱点攻撃 ${c.weakHits||0}回　｜　フィーバー ${c.feverCount||0}回</div>
    ${badgeHtml}
    <div style="margin:10px 0;font-weight:700">おめでとう！このステージの理解はもう完璧だね！</div>
    <div class="row" style="margin-top:16px">
      <button class="btn secondary" id="retryBtn">もう一度挑む</button>
      <button class="btn" id="homeBtn">${escapeHtml(resultHomeLabel(c))}</button>
    </div>
  </div>`));
  // 追加機能（教科選択ファースト化）：ボス戦は必ず特定教科のステージなので、直前の教科ホームへ戻る
  appendReportingStatus(c);
  document.getElementById('homeBtn').addEventListener('click',()=>renderStageHome(c.sid));
  document.getElementById('retryBtn').addEventListener('click',()=>startBoss(c.sid));
  setTimeout(()=>toast('🎉🏆 '+badgeName+'！おめでとう！'),400);
}

/* ============================================================
   結果画面
============================================================ */
export function renderResult(){
  stopTimer(); // 結果画面到達時にタイマーが残っていないことを保証（防御的）
  stopBossTension();
  stopSpeech();
  const c=state.cur;
  c.result='normal';
  reportCompletion(c);
  syncScreenHash(sessionHash(c),true);
  const total=c.list.length-(c.startIndex||0);
  const mock=isMockExam(c);
  const maxPoints=mock?examTotal(c):0;
  const pctRaw=mock?c.score/maxPoints*100:c.correct/total*100;
  const pct=Math.round(pctRaw);
  let rank,msg;
  if(pct>=90){rank="S";msg="かんぺき！この調子なら赤点なんて心配なし！";}
  else if(pct>=75){rank="A";msg="よくできました！合格ラインは十分こえてるよ。";}
  else if(pct>=60){rank="B";msg="いい感じ！あと少しで安心圏。復習でつめよう。";}
  else{rank="";msg="まちがえたところが、次にのびるところ。解説を読んだら、今日はここまででもOK。";}
  const review=c.mode==='review' && !c.september15Review && !c.septemberReview;
  if(review)msg=c.wrongThisRun.length?'まちがえた問題は、また何日かしたら出てくるよ。':'全部、覚えていたね。次はもう少しあとに出てくるよ。';
  if(mock)msg=pct>=80?'目標の80点相当を達成！間違えた分野を確認して仕上げよう。':'分野別の得点を見て、苦手なステージを復習してから再挑戦しよう。';

  // ステージクリア＆ベスト更新（復習はSRSで管理するのでプール操作は不要）
  let newlyCleared=false;
  if(c.mode==='stage' && !c.partial){
    if(!state.stageCleared[c.sid]){state.stageCleared[c.sid]=true;newlyCleared=true;}
    if(pct>state.stageBest[c.sid])state.stageBest[c.sid]=pct;
    if(!c.resultApplied)state.totalScore += c.score;
  } else {
    if(!c.resultApplied)state.totalScore += c.score;
  }
  c.resultApplied=true;

  // バッジ判定
  const newBadges=[];
  const addBadge=(name)=>{if(!state.badges.has(name)){state.badges.add(name);newBadges.push(name);}};
  if(pct===100 && c.mode!=='practice' && !c.partial)addBadge(c.title+' 全問正解');
  if(c.maxCombo>=5)addBadge('5コンボ達成');
  if(c.maxCombo>=10)addBadge('10コンボ達成');
  if(newlyCleared)addBadge(c.title+' クリア');
  if(STAGE_ORDER.every(sid=>isWordTestStage(sid) || state.stageCleared[sid]))addBadge('全ステージ制覇');
  // 継続・習熟・収集のバッジ
  [7,30,100].forEach(days=>{if(starCount()>=days)addBadge(days+'日ぶんの星');});
  if(masteredCount()>=50)addBadge('50問マスター');
  if(state.cards.size===CARDS.length)addBadge('図鑑コンプリート');
  // 称号の再評価（昇格時はevalTitle内でトースト）
  evalTitle();

  const badgeHtml = newBadges.length
    ? `<div class="badges">${newBadges.map(b=>`<div class="badge">🏅 ${b} GET!</div>`).join("")}</div>` : "";

  const wrongList = c.wrongThisRun.length
    ? `<div class="muted" style="margin-top:14px">まちがえた${c.wrongThisRun.length}問は、ちょうどよいころに「復習」で出てくるよ。</div>`
    : `<div class="muted" style="margin-top:14px">まちがい0問！すばらしい！</div>`;
  // 点が低いときや復習では、アルファベットや％より先に、できた数を見せる。
  const plain=!mock && (review || !rank), more=review?Math.min(REVIEW_SIZE,dueList().length):0;

  save();
  // 点が低いときは、前にもどる単元を1つだけすすめる。土台ができたら、前にむずかしかった単元へ帰る道を先に見せる。
  const staged=c.mode==='stage' && !mock, back=staged && total>=5 && pct<PASS_PCT?stepBack(c.sid):null, step=back || (staged && pct>=PASS_PCT?stepReturn(c.sid):null);
  if(back)msg='大丈夫。先に土台を1つ確かめると、ぐっと楽になるよ。';
  // 一覧へ戻らなくても、そのまま次のステージへ進める。正答率が低いときは「もう一度」を目立たせる。
  const next=staged && !c.partial && !step?nextStageAfter(c.sid):null;

  app().innerHTML="";
  app().appendChild(el(`<div class="card center">
    <div class="muted">${c.title}　${c.mode==='practice'?'共有された1問の結果':c.partial?'途中から練習した問題の結果':'結果'}</div>
    ${plain?`<div class="rankbig plain">${c.correct}<small>問できた</small></div>`:`${mock && !rank?'':`<div class="rankbig">${rank}</div>`}
    <div style="font-size:1.3rem;font-weight:800">${mock?`得点 ${c.score} / ${maxPoints}点`:`正答率 ${pct}%`}</div>`}
    <div class="muted">${c.correct} / ${total} 問正解${mock?'　｜　配点どおりに採点（ボーナスなし）':`　｜　最大コンボ ${c.maxCombo}　｜　獲得 ${c.score}点`}</div>
    ${mock || !c.feverCount?'':`<div class="muted">フィーバー ${c.feverCount}回</div>`}
    <div style="margin:10px 0;font-weight:700">${msg}</div>
    ${badgeHtml}
    ${wrongList}
    ${mock?examResultHtml(c):''}
    ${step?`<section class="stepCard"><small>${back?'つまずきのもとは、ここかも':'土台ができたね。前にむずかしかった単元も、今なら解けるかも'}</small><b>${escapeHtml(step.title)}</b>${back?`<p>土台になるのは、${escapeHtml(back.gives)}。</p>`:''}
      <a class="btn" id="stepBtn" href="${escapeAttr(step.href)}">${back?'この単元を先にやってみる':'もう一度ちょうせんする'} →</a></section>`:''}
    ${next?`<a class="btn${pct<60?' secondary':''} nextStageBtn" id="nextStageBtn" href="${escapeAttr(next.href)}">${next.sameUnit?'次のステージへ':'次のおすすめへ'}：${escapeHtml(next.title)} →</a>`:''}
    <div class="row" style="margin-top:${next?8:16}px">
      ${review?more?`<button class="btn secondary" id="retryBtn">もう${more}問だけ</button>`:'':`<button class="btn${next && pct<60?'':' secondary'}" id="retryBtn">もう一度</button>`}
      <button class="btn${next || step?' secondary':''}" id="homeBtn">${escapeHtml(resultHomeLabel(c))}</button>
    </div>
  </div>`));

  // 追加機能（教科選択ファースト化）：stageモードは直前の教科ホームへ、reviewモード（教科横断）は教科選択へ戻る
  appendReportingStatus(c);
  document.getElementById('homeBtn').addEventListener('click',()=>{
    if(c.september15Review){renderSeptember15Home(true);return;}
    if(c.septemberReview){renderSeptemberHome(true);return;}
    if(c.mode==='review') renderHome();
    else renderStageHome(c.sid);
  });
  document.getElementById('retryBtn')?.addEventListener('click',()=>{
    if(c.september15Review){startSeptember15Review();return;}
    if(c.septemberReview){startSeptemberReview();return;}
    if(c.mode==='review')startReview();
    else if(c.mode==='practice')startStage(c.sid,Number(c.list[0]._key.split('-')[1]),true);
    else startStage(c.sid);
  });

  if(newlyCleared) setTimeout(()=>toast('🎉 ステージクリア！おつかれさま！'),400);
}

export function resultHomeLabel(c){
  if(c.september15Review || c.septemberReview)return 'テスト対策へ →';
  if(c.mode==='review')return 'ホームへ →';
  const unit=studyUnitForStage(c.sid);
  if(unit && state.studyMaterials?.[unit.id]==='studying'){
    if(studyMaterialStatus(unit.id)==='completed')return 'ホームへ →';
    return unit.title+'の単元一覧へ →';
  }
  const chapter=mathChapterForStage(c.sid);
  if(chapter)return chapter.title+'の単元一覧へ →';
  if(displaySubjectForStage(c.sid)===MATH1_PREP_SUBJECT)return 'テスト対策の単元一覧へ →';
  return 'ホームへ →';
}

export function examResultHtml(c){
  const wrong=new Set(c.wrongThisRun.map(q=>q._key));
  return `<section style="text-align:left"><h2>分野別の得点と復習</h2>
    <ul>${examBreakdown(c).map(g=>`<li>${escapeHtml(g.title)}：${g.earned} / ${g.total}点${g.earned<g.total&&QUESTIONS[g.sourceStage]?`　<a href="#/stage/${encodeURIComponent(g.sourceStage)}/1">この分野を復習</a>`:''}</li>`).join('')}</ul>
    <h2>正解と解説</h2>${c.list.slice(c.startIndex||0).map((q,i)=>`<details><summary>問${i+1}　${wrong.has(q._key)?'×':'○'}　${wrong.has(q._key)?0:q.points} / ${q.points}点　${escapeHtml(q.q)}</summary>${mathADiagram(q.maDiagram)}<p>正解：${escapeHtml(examAnswer(q))}</p><p>${escapeHtml(q.exp)}</p></details>`).join('')}</section>`;
}
