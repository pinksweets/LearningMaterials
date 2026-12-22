import { el, app, escapeAttr, escapeHtml, syncScreenHash } from "../utils.js";
import { stopTimer } from "../timer.js";
import { stopBossTension, stopSpeech } from "../audio.js";
import {
  state,
  stageMastery,
  isStageUnlockedForBoss,
  subjectClearedCount,
  leapSessionsOn,
  stagesOfSubject,
  isSubjectGroupCollapsed,
  studyMaterialStatus,
  setSubjectGroupCollapsed,
  setSubjectGroupsCollapsed,
  isLessonSeen
} from "../state.js";
import { QUESTIONS, canonicalSubject, displaySubjectForStage, MATH1_SUBJECT, MATH1_PREP_SUBJECT, studyUnitById, studyUnitForStage } from "../content.js";
import { renderMathHome, mathChapterForStage } from './math.js';
import { renderHome } from "./home.js";
import { startStage, startBoss, resumePanel } from "./quiz.js";
import { startLeapSpeed } from "./leap.js";
import { renderLesson } from "./lesson.js";
import { hasLesson } from "../lesson.js";
import { LEAP_BASIC_SUBJECT, LEAP_DAILY_TARGET } from "../leap-study.js";
import { renderSeptember15Home } from "./september15.js";
import { renderSeptemberHome } from "./september.js";
import { subjectHash, studyUnitHash } from '../utils.js';
import { hallLinkHtml, bindHallLink } from './dungeon.js';

/* ============================================================
   教科ホーム（新設）：指定した教科のステージ一覧のみ表示
============================================================ */
export function renderSubjectHome(subject,unitId=''){
  subject=canonicalSubject(subject);
  const requested=studyUnitById(unitId);
  const unit=requested?.subject===subject?requested:null;
  if(subject===MATH1_SUBJECT){renderMathHome(unit?.id.replace('math1:','') || '');return;}
  if(subject==='📅 9/15 英語小テスト対策'){renderSeptember15Home(true);return;}
  if(subject==='📅 9/11 小テスト対策'){renderSeptemberHome(true);return;}
  const september16=subject==='📅 9/16 実力テスト対策';
  if(unit)syncScreenHash(studyUnitHash(unit.id));
  else if(september16)syncScreenHash('#test/2026-09-16');
  else syncScreenHash(subjectHash(subject));
  stopTimer(); // 教科ホームに戻る全経路でタイマーを確実に止める（防御的）
  stopBossTension();
  stopSpeech();

  const sids = unit?unit.sids:stagesOfSubject(subject).filter(sid=>studyMaterialStatus(studyUnitForStage(sid)?.id)!=='completed');

  const sections=[];
  sids.forEach(sid=>{
    const group = QUESTIONS[sid].group || "";
    const last = sections[sections.length-1];
    if(last && last.group===group)last.sids.push(sid);
    else sections.push({group,sids:[sid]});
  });
  const groupNames=[...new Set(sections.filter(section=>section.group).map(section=>section.group))];
  const groupControlsHtml = !unit && groupNames.length
    ? `<div class="subjectTools">
        <button class="btn secondary small" id="expandAllGroups" type="button">全部開く</button>
        <button class="btn secondary small" id="collapseAllGroups" type="button">全部閉じる</button>
      </div>` : "";

  function stageHtml(sid,index){
    const s=QUESTIONS[sid];
    const best = state.stageBest[sid];
    const cleared = state.stageCleared[sid];
    const m=stageMastery(sid);
    const bossUnlocked = isStageUnlockedForBoss(sid);
    const bossDone = !!state.bossCleared[sid];
    const bossBtn = s.data[0]?.examPractice ? '' : `<button class="bossBtn ${bossUnlocked?'':'locked'}" data-boss="${escapeAttr(sid)}" type="button">${bossDone?'👑 再挑戦':(bossUnlocked?'👹 ボス戦':'🔒 ボス戦')}</button>`;
    const lessonBtn = hasLesson(s)
      ? `<button class="lessonBtn ${isLessonSeen(sid)?'':'unread'}" data-lesson="${escapeAttr(sid)}" type="button">📖 ${isLessonSeen(sid)?'まなぶ':'まず まなぶ'}</button>` : '';
    const leapBtn = subject===LEAP_BASIC_SUBJECT
      ? `<button class="leapFastBtn" data-leap-fast="${escapeAttr(sid)}" type="button">⚡ 高速</button>` : '';
    const pageHtml = s.page ? `　｜　教科書 p.${escapeHtml(s.page)}` : "";
    return `<div class="stage" data-stage="${escapeAttr(sid)}" tabindex="0" role="button" aria-label="${escapeAttr(s.title)}を通常プレイする">
      <div class="no">${index}</div>
      <div style="flex:1;min-width:0">
        <div class="t">${escapeHtml(s.title)}</div>
        <div class="d">${escapeHtml(s.desc)}　全${s.data.length}問${pageHtml}</div>
        <div class="mastery"><i style="width:${m.pct}%"></i></div>
        <div class="masteryTxt">習熟 ${m.pct}%（${m.mastered}/${m.total}問マスター）</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <div class="star">${cleared?('★ '+best+'%'):'▶'}</div>
        ${lessonBtn}${leapBtn}${bossBtn}
      </div>
    </div>`;
  }

  let stageIndex=0;
  const stagesHtml = sections.map((section,sectionIndex)=>{
    const body=section.sids.map(sid=>stageHtml(sid,++stageIndex)).join("");
    if(unit || !section.group)return body;
    const collapsed=isSubjectGroupCollapsed(subject,section.group);
    const bodyId='stageGroupBody'+sectionIndex;
    return `<section class="stageGroup ${collapsed?'collapsed':''}">
      <button class="groupToggle" type="button" data-group-toggle="${escapeAttr(section.group)}" aria-expanded="${collapsed?'false':'true'}" aria-controls="${bodyId}">
        <span>${escapeHtml(section.group)}</span>
        <span class="groupToggleState">${collapsed?'開く':'閉じる'}</span>
      </button>
      <div class="stageGroupBody" id="${bodyId}">${body}</div>
    </section>`;
  }).join("");

  const {cleared,total} = unit?{cleared:sids.filter(sid=>state.stageCleared[sid]).length,total:sids.length}:subjectClearedCount(subject);
  const weak=sids.map(sid=>({sid,pct:stageMastery(sid).pct})).sort((a,b)=>a.pct-b.pct)[0];
  const weakHtml = weak
    ? `<div class="weakspot" data-stage="${escapeAttr(weak.sid)}">📉 いま伸びしろNo.1：${escapeHtml(QUESTIONS[weak.sid].title)}（習熟 ${weak.pct}%）　タップで挑戦！</div>` : "";

  const leapIntro = subject===LEAP_BASIC_SUBJECT
    ? `<div class="leapSpeedIntro"><strong>⚡ 3分高速周回</strong><span>英単語を見て思い出す→答えを表示→わかった/あやしい。各Weekの「⚡ 高速」から始めよう。</span></div>` : '';
  const leapDailyHtml = subject===LEAP_BASIC_SUBJECT
    ? (()=>{
        const today=Math.min(leapSessionsOn(),LEAP_DAILY_TARGET);
        return `<div class="leapSubjectDaily" aria-label="LEAP Basic 今日の高速周回進捗"><strong>今日の高速周回：${today}/${LEAP_DAILY_TARGET}回</strong><span>1回＝時間切れまたは全件完了。途中終了は今日の回数に加算されません。</span></div>`;
      })() : '';

  app().innerHTML = "";
  app().appendChild(el(`<div>
    <h1>${escapeHtml(unit?unit.title:subject)}</h1>
    ${unit?`<div class="sub">${escapeHtml(subject)}${unit.group && unit.group!==unit.title?'　｜　'+escapeHtml(unit.group):''}</div>`:''}
    ${resumePanel(subject,unit?.id)}
    <button class="btn secondary small" id="subjectBackBtn" style="margin-bottom:10px">← ホームへ</button>
    ${hallLinkHtml(sids)}
    ${subject==='📅 11/24 英語小テスト対策'?`<section class="sepPlan">
      <strong>11/24に向けて｜英語を読んで、日本語の意味をつかもう</strong>
      <p>範囲は写真3枚のp.84〜89、No.245〜265の21項目。単語・熟語の意味21問と、短い英文の理解42問を練習しよう。日本語の選択肢から答える形式で、練習は時間制限なしだよ。</p>
      <ol><li>①の3ステージで、英語を見て意味を思い出そう。選択肢を見る前に、日本語で言ってみてね。</li><li>②の3ステージで、文全体の意味を確認。true・wrong・different・only・evenの意味の違い、large family、each other、eitherとneitherにも注目しよう。</li><li>仕上げに復習模擬34問・100点。目安20分を自分で計ろう。正解と解説は終了後にまとめて表示するよ。</li><li>結果の分野別リンクから苦手を練習し直そう。11/23に復習したら、11/24の朝にもう一度、間違えた英語の意味を思い出してみてね。</li></ol>
      <p>目標80点・時間・配点は学習用の目安。模擬は練習から選んだ復習用で、学校の細かな出題形式・配点は未確認だよ。</p>
      <a class="btn secondary" href="#/stage/nov24e1/1">英語→日本語の練習を始める</a>
      <a class="btn" href="#/stage/nov24mock1/1">11/24英語の100点模擬テストを始める</a>
    </section>`:''}
    ${subject==='📅 11/17 英語小テスト対策'?`<section class="sepPlan">
      <strong>11/17に向けて｜意味→つづり→例文で確かめよう</strong>
      <p>範囲は写真4枚のp.78〜85、No.225〜251の27項目。意味27問・つづり27問・語法27問を練習しよう。練習は時間制限なし。</p>
      <ol><li>①の4ステージで、意味とつづりを練習。答えを見る前に、声に出して思い出そう。</li><li>②の3ステージで、decide to、busy doing、good at doing、tired fromとtired of、different fromなどを確認。fall・break・chooseの活用も確かめてね。</li><li>仕上げに復習模擬34問・100点。目安20分を自分で計ろう。正解と解説は終了後に表示するよ。</li><li>結果の分野別リンクから苦手を練習し直そう。11/16に復習したら、11/17の朝にもう一度、間違えた語を書いてみよう。</li></ol>
      <p>目標80点・時間・配点は学習用の目安。模擬は練習から選んだ復習用で、学校の実際の出題形式・配点は未確認だよ。</p>
      <a class="btn secondary" href="#/stage/nov17e1/1">意味とつづりの練習を始める</a>
      <a class="btn" href="#/stage/nov17mock1/1">11/17英語の100点模擬テストを始める</a>
    </section>`:''}
    ${subject==='📅 11/10 英語小テスト対策'?`<section class="sepPlan">
      <strong>11/10に向けて｜20項目を思い出して、書いてみよう</strong>
      <p>範囲は写真のp.72〜77、No.205〜224。まず意味20問、次につづり20問、最後に語法20問を練習しよう。練習は時間制限なしだよ。</p>
      <ol><li>①の3ステージで、意味を確認してから英語を入力。teach・begin・become・goの活用も声に出そう。</li><li>②の2ステージで、on my way home、study abroad、finish doing、get used to doingなどを確認しよう。</li><li>仕上げに復習模擬34問・100点。目安20分を自分で計ろう。正解と解説は終了後に表示するよ。</li><li>結果の分野別リンクから苦手を練習し直そう。前日に取り組んだら、11/10の朝にも間違えた語を思い出してみてね。</li></ol>
      <p>目標80点・時間・配点は学習用の目安だよ。模擬は練習から選んだ復習用で、学校の実際の出題形式・配点を示すものではないよ。</p>
      <a class="btn secondary" href="#/stage/nov10e1/1">意味とつづりの練習を始める</a>
      <a class="btn" href="#/stage/nov10mock1/1">11/10英語の100点模擬テストを始める</a>
    </section>`:''}
    ${!unit && subject===MATH1_PREP_SUBJECT?`<a class="mathTextLink" href="${subjectHash(MATH1_SUBJECT)}">数学Ⅰの通常教材（3章）へ →</a><section class="sepPlan"><strong>二次関数を、一行ずつ理解しよう</strong>
      <p>式を整える理由を答える例題 → 10問の練習 → 紙で自力で解く、の順で進もう。練習は時間制限なしだよ。</p>
      <ol><li>展開と代入 → 平方完成 → 軸・頂点・対称な点からグラフ。</li><li>グラフの移動 → xの範囲内の最大・最小。頂点と両端の値を比べよう。</li><li>最大・最小の条件からcを求める。縦に動くcと、軸を動かすcを分けて考えよう。</li><li>9ステージ・90問の後に、34問・100点の確認模擬テスト。学習用の目安は45分・80点。時間は自分で計ろう。</li></ol>
      <p>画面の正解だけでなく、平方完成の途中式・グラフ・最大最小を選ぶ理由を、紙で説明できるか確かめてね。模試の正解・解説は終了後にまとめて見られるよ。</p>
      <a class="btn" href="#/lesson/mqs1">一行ずつの例題から始める</a>
      <a class="btn secondary" href="#/lesson/mqs2">平方完成から学び直す</a>
      <a class="btn secondary" href="#/stage/mqmock1/1">100点の確認模擬テストへ</a></section>`:''}
    ${sids.includes('itfs1')?`<section class="sepPlan"><strong>床センサーの仕組みから、プログラムの読み取りまで</strong>
      <p>2学期期末対策プリント7枚の問1〜9（第6章・p.32から第9章まで）をもとにした教材だよ。まず「まなぶ」で要点と例を確認して、各ステージの10問を解こう。</p>
      <ol><li>①〜③ 床センサーの信号、スイッチの接点、ダイオードとコンデンサの役割を整理しよう。</li>
      <li>④〜⑦ GPIOの入出力、LEDの待ち時間、whileの回数、if–elseをMicroPythonの例で練習しよう。</li>
      <li>⑧ 末尾に復習の指定があったカラーコードを、4帯抵抗の基本から確認しよう。授業の演習は手元のプリントやコードも見直してね。</li>
      <li>仕上げに模試34問・100点。目安35分は自分で計ろう。学習目標は80点。終了後は分野別得点と解説を見て、苦手なステージを練習してから翌日に解き直そう。</li></ol>
      <a class="btn" href="#/lesson/itfs1">床センサーから まなぶ</a>
      <a class="btn secondary" href="#/lesson/itfs4">GPIOとプログラムから まなぶ</a>
      <a class="btn secondary" href="#/stage/itfmock1/1">工業技術基礎の100点模試を始める</a></section>`:''}
    ${sids.includes('efs1')?`<section class="sepPlan"><strong>完了形と助動詞</strong>
      <p>写真p.20〜29の Lesson 6〜10 を、1レッスン10問ずつ練習しよう。「まなぶ」で例文を確認してから、英文選択・穴埋め・語順の問題に進めるよ。</p>
      <ol><li>Lesson 6〜8：文が今とつながるのか、過去のある時点につながるのかを確かめよう。</li>
      <li>Lesson 9〜10：同じ助動詞でも意味が変わるよ。日本語の意味や前後の文を手がかりに選ぼう。</li>
      <li>仕上げは練習から選んだ復習模試35問・100点。目安35分は自分で計ろう。学習目標は80点だよ。</li>
      <li>模試の後は解説と分野別得点を見て、苦手なレッスンを復習しよう。翌日に解き直してみてね。</li></ol>
      <a class="btn" href="#/lesson/efs1">現在完了から まなぶ</a>
      <a class="btn secondary" href="#/lesson/efs4">助動詞から まなぶ</a>
      <a class="btn secondary" href="#/stage/efmock1/1">英語の100点模試を始める</a></section>`:''}
    ${sids.includes('mifs1')?`<section class="sepPlan"><strong>2次不等式と三角比</strong>
      <p>写真p.81〜102の範囲から、各10問の8ステージ。まず「まなぶ」で例題の途中式を見てから、紙に式や図を書いて解いてみよう。</p>
      <ol><li>2次不等式：解の境界と等号 → 重解・判別式 → 連立と文章題 → 区間内の最大・最小。</li>
      <li>三角比：直角三角形と表 → 辺の長さ・相互関係 → 鈍角の符号 → 角度や残りの比を求める問題。</li>
      <li>仕上げは練習から選んだ復習模試34問・100点。目安45分は自分で計ろう。目標は80点だよ。</li>
      <li>模試の終了後に解説を読み、分野別のリンクから苦手な問題を練習して、翌日に再挑戦しよう。</li></ol>
      <a class="btn" href="#/lesson/mifs1">2次不等式から まなぶ</a>
      <a class="btn secondary" href="#/lesson/mifs5">三角比から まなぶ</a>
      <a class="btn secondary" href="#/stage/mifmock1/1">期末の100点模試を始める</a></section>`:''}
    ${subject==='📐 数学A' && (!unit || unit.sids.includes('mafs1'))?`<section class="sepPlan"><strong>期末テスト｜数学A 図形の性質</strong>
      <p>写真p.53〜61の7分野を、解き方から練習しよう。各ステージの「まなぶ」で、使う定理・例題の計算・間違えやすい点を確認できるよ。</p>
      <ol><li>内心・重心：角の二等分と、頂点側が2になる比を確認しよう。</li><li>チェバ・メネラウス：交わる3本か、一直線上の3点かを見分けよう。外側の点では、線分全体と一部分を区別してね。</li><li>辺と角・円周角・内接四角形：向かい合う辺と角、同じ弧、対角の和に注目しよう。</li><li>練習70問の後は、復習模擬34問・100点へ。結果の分野別リンクで復習し、翌日もう一度挑戦しよう。</li></ol>
      <p>模擬は練習から固定で選んだ復習用。正解と解説は終了後に表示するよ。目安45分は自分で計測、目標80点・配点は学習用の目安だよ。写真で一部しか見えない前ページの外心は、今回の対策範囲に含めていないよ。</p>
      <a class="btn" href="#/lesson/mafs1">内心の解き方から まなぶ</a>
      <a class="btn secondary" href="#/stage/mafmock1/1">期末の100点模擬テストを始める</a></section>`:''}
    ${!unit && subject==='📐 数学A'?`<section class="sepPlan"><strong>10/13〜19 中間テスト｜数学Aの学習プラン</strong>
      <p>写真p.54〜79に対応するオリジナル問題だよ。通常範囲は確率8ステージ・図形4ステージ、各10問。基礎から応用へ進もう。</p>
      <ol><li>確率：独立・反復試行 → 条件付き・乗法定理 → 期待値 → 章末問題の数え上げ・じゃんけん・玉の移動。</li><li>図形：内分・外分・平行線 → 内角・外角の二等分線 → 外心。中間テスト対策では内心・重心を含めていないよ。</li><li>通常120問を練習したら、復習模擬テスト34問・100点へ。目安50分を自分で計ろう。学習目標は80点。</li><li>終了後の分野別結果から苦手なステージへ戻り、翌日に再挑戦しよう。</li></ol>
      <p>分数は4択、整数・有限小数は数値入力。計算は途中式を紙に書いてね。練習は時間制限なし。模試の正解・解説は終了後にまとめて確認するよ。配点・時間・目標は学習用の目安だよ。</p>
      <p>原因の確率・モンティ・ホールは別枠の発展20問。通常模試には含めないよ。既存の数学A全範囲教材はそのまま使えるよ。</p>
      <a class="btn secondary" href="#/stage/ma26s1/1">確率の10問から始める</a>
      <a class="btn secondary" href="#/stage/ma26s9/1">図形の10問から始める</a>
      <a class="btn" href="#/stage/ma26mock1/1">数学Aの100点模擬テストを始める</a></section>`:''}
    ${sids.includes('bfs1')?`<section class="sepPlan"><strong>期末テスト｜自律神経・ホルモン・免疫</strong>
      <p>対策プリント2枚をもとにした6ステージ。各ステージの「まなぶ」で要点を確認し、時間制限なしで10問ずつ解こう。</p>
      <ol><li>①〜② 自律神経が各器官に起こす変化と、内分泌腺・ホルモンの組み合わせを整理しよう。</li>
      <li>③〜⑤ 血糖を上げる・下げる経路をたどり、食後のグラフと甲状腺の負のフィードバックを確認しよう。</li>
      <li>⑥ 自然免疫と獲得免疫を、働く細胞と異物への対処のしかたで比べよう。</li>
      <li>練習から選んだ復習模試34問・100点で力試し。学習の目安は35分（自分で計測）、目標は80点だよ。</li></ol>
      <p>模試が終わったら分野別の得点と解説を見て、苦手なステージを解き直そう。翌日、もう一度模試に挑戦してみてね。</p>
      <a class="btn" href="#/lesson/bfs1">自律神経から まなぶ</a>
      <a class="btn secondary" href="#/lesson/bfs4">食後のグラフから まなぶ</a>
      <a class="btn secondary" href="#/stage/bfmock1/1">生物基礎の100点模試を始める</a></section>`:''}
    ${!unit && subject==='🧬 生物基礎 visual'?`<section class="sepPlan"><strong>10/13〜19 中間テスト｜図で覚える生物基礎</strong>
      <p>範囲は教科書p.80〜89。下の「10/13〜19 中間テスト｜体内環境」の①〜⑥が今回の60問だよ。</p>
      <ol><li>「まず まなぶ」で3枚のカードを見て、図の矢印を声に出してたどろう。</li><li>1ステージ10問、時間制限なし。迷ったら「もう一度みる」で図を確認できるよ。</li><li>正解でも不正解でも、解説の図で場所・流れ・役割を結びつけよう。</li><li>10/13〜18は苦手なステージを少しずつ解き直し、10/19までに6ステージを確認しよう。</li></ol>
      <p>覚え方：赤血球は「運ぶ」、白血球は「守る」、血小板は「ふさぐ」。循環は「右から肺、左から全身」。肝臓と腎臓は「変える→運ぶ→排出」。</p>
      <a class="btn" href="#/lesson/b26s1">① 体内環境の図から まなぶ</a></section>`:''}
    ${!unit && subject==='⚡ 中間テスト電気回路'?`<section class="sepPlan"><strong>10/13〜19 中間テスト｜電気回路と計算の学習プラン</strong>
      <p>まず「まなぶ」で式と単位を確認しよう。練習は時間制限なし。数値入力は単位を書かず、問題に指定された桁まで答えてね。電卓を使って、途中では丸めず最後に四捨五入しよう。</p>
      <ol><li>電気回路：ジュールの法則10問 → 電子レンジの時間換算10問。</li><li>計算プリント：四則演算10問 → 実務計算16問 → 集計計算20問。苦手なステージからでも大丈夫。</li><li>力試し：復習模擬テスト34問・100点。目安40分を自分で計ろう。学習目標は80点。</li><li>終了後の分野別結果から復習し、翌日にもう一度挑戦しよう。</li></ol>
      <p>ZIPの6枚に対応。前回のプリントはp.48例1の数値が未記入だったため、最初の練習では教材用の数値を使っているよ。四則演算で桁指定のない問題は小数第2位、電子レンジは秒の整数に丸めるよ。下の追加学習は今回の教科書写真で確認したページに対応するよ。</p>
      <p>模擬は練習から固定で選んだ復習用。ジュール20点・電子レンジ25点・四則15点・実務20点・集計20点、1問2〜4点。正解・解説は終了後に表示するよ。時間・目標点・配点は学習用の目安だよ。</p>
      <a class="btn secondary" href="#/stage/ec26s1/1">ジュールの法則から練習する</a>
      <a class="btn secondary" href="#/stage/ec26s3/1">計算プリントから練習する</a>
      <a class="btn" href="#/stage/ec26mock1/1">電気回路の100点模擬テストを始める</a>
      <h2>追加学習｜教科書写真の6分野</h2>
      <p>p.48〜51の発熱・比熱・電力・電力量、p.60〜61の抵抗率・導電率、p.72〜76の一次電池・鉛蓄電池・二次電池と容量を各10問、計60問追加したよ。教科書にないページは補完していないよ。</p>
      <ol><li>⑧〜⑬の「まなぶ」で、式・単位・電池の違いを確認しよう。</li><li>追加60問で練習し、教科書追加範囲の模擬34問・100点へ。目安40分を自分で計ろう。</li><li>分野別結果から復習し、翌日再挑戦。目標80点・配点は学習用の目安だよ。</li></ol>
      <p>入力する単位と丸め方は問題に書いてあるよ。教科書の例の有効数字と、この教材で指定した丸め方を区別しよう。</p>
      <a class="btn secondary" href="#/stage/ec26t1/1">発熱と比熱の追加学習から始める</a>
      <a class="btn" href="#/stage/ec26mock2/1">教科書追加範囲の100点模擬テストを始める</a></section>`:''}
    ${!unit && subject==='🇬🇧 中間テスト英語'?`<section class="sepPlan"><strong>10/13〜19 中間テスト｜英語の基礎固め</strong>
      <p>まずは10問ずつ。間違えても大丈夫。日本語訳と覚えるポイントを読んで、もう一度やってみよう。</p>
      <ol><li>教科書の基礎：コンビニ・養蜂・スマート農業を各20問。重要単語10問は英語を入力するよ。</li><li>プリントを確認：出来事・日常動作・気持ち・人生の40項目を、英語→日本語で練習しよう。</li><li>力試し：復習模擬テスト34問・100点。目安30分を自分で計ろう。まずは60点を学習目標にしよう。</li><li>終了後の分野別結果から、苦手な10問へ戻って復習。翌日、もう一度挑戦しよう。</li></ol>
      <p>範囲は教科書 p.70・72・80・82・90・92 と、プリント4枚の掲載40項目だよ。練習は時間制限なし。模擬は練習から選んだ復習用で、正解・解説は終了後に表示するよ。</p>
      <p>配点は教科書70点・プリント30点、1問2〜4点。目標点・時間・配点は学習用の目安で、学校の赤点基準や実際の出題を示すものではないよ。</p>
      <a class="btn secondary" href="#/stage/e26s1/1">教科書の10問から始める</a>
      <a class="btn secondary" href="#/stage/e26s7/1">プリントの10問から始める</a>
      <a class="btn" href="#/stage/e26mock1/1">英語の100点模擬テストを始める</a></section>`:''}
    ${subject==='📜 歴史総合' && (!unit || unit.sids.includes('hfs1'))?`<section class="sepPlan"><strong>期末テスト｜第二次世界大戦と戦後の国際秩序</strong>
      <p>写真の項目40〜42（教科書 p.156〜159・162〜163）が範囲だよ。「まなぶ」で要点をつかんでから、各ステージの10問を解こう。</p>
      <ol><li>40 開戦の流れを、欧州とアジア太平洋に分けてつかもう。二つの戦争がどうつながったかも確認。</li><li>41 占領地での支配と抵抗、戦局の転換から降伏までを整理。ポツダム宣言の読み取りにも挑戦しよう。</li><li>42 国連・安保理と、IMF・IBRD・GATTの役割を比べよう。イギリスの福祉国家も確認。</li><li>練習60問の後は復習模試34問・100点。終了後に分野別得点と解説を見て、苦手な分野を復習し、翌日にもう一度解こう。</li></ol>
      <p>復習模試は練習から選んだ問題だよ。目安35分は自分で計測。目標は80点で、時間・配点は練習用だよ。</p>
      <a class="btn" href="#/lesson/hfs1">欧州での開戦から まなぶ</a>
      <a class="btn secondary" href="#/stage/hfmock1/1">歴史の期末100点模試を始める</a></section>`:''}
    ${!unit && subject==='📜 歴史総合'?`<section class="sepPlan"><strong>10/13〜19 中間テスト｜歴史の学習プラン</strong>
      <ol><li>基礎を確認：36「世界恐慌」・37「ファシズム・軍部の台頭」を各15問。</li><li>流れを整理：38「対外侵略と国際秩序」・39「日中戦争の開始」を各15問。</li><li>力試し：復習模擬テスト34問・100点。目安35分を自分で計ろう。目標は80点。</li><li>結果の分野別得点から苦手を復習し、翌日にもう一度挑戦しよう。</li></ol>
      <p>模擬は練習から選んだ復習用。各分野25点、1問2〜4点で、正解と解説は最後に出るよ。学校の実際の出題・配点ではないよ。</p>
      <p>写真の項目36〜39に対応。39は日中戦争までを収録し、写っていない国内の戦時体制は含めていないよ。</p>
      <a class="btn secondary" href="#/stage/h26s1/1">36 世界恐慌から練習する</a>
      <a class="btn" href="#/stage/h26mock1/1">歴史の100点模擬テストを始める</a></section>`:''}
    ${subject==='🧪 化学基礎' && (!unit || unit.sids.includes('chfs1'))?`<section class="sepPlan"><strong>期末テスト｜化学 物質量</strong>
      <p>写真p.96〜107の範囲だよ。「まなぶ」で解き方を確認してから、各10問の練習に進もう。</p>
      <ol><li>①〜② 相対質量・同位体の平均、化学式の添字・括弧を確認しよう。</li><li>③〜⑥ 粒子数・質量・標準状態の気体の体積をmolに直そう。気体の密度・平均分子量も練習するよ。</li><li>⑦ 単分子膜の面積やアルミニウム結晶の体積から、アボガドロ定数を見積もろう。</li><li>練習70問の後は復習模擬34問・100点。結果の分野別リンクから復習し、翌日に解き直そう。</li></ol>
      <p>数値入力では単位を省き、「□ × 10²³個」のような問題は□だけ入力しよう。丸め方の指定がないときは、計算した値をそのまま入れてね。</p>
      <p>模擬の正解・解説は終了後に表示するよ。目安45分は自分で計測。目標80点・配点は学習用の目安だよ。</p>
      <a class="btn" href="#/lesson/chfs1">相対質量の解き方から まなぶ</a>
      <a class="btn secondary" href="#/stage/chfmock1/1">化学の期末100点模擬テストを始める</a></section>`:''}
    ${!unit && subject==='🧪 化学基礎'?`<section class="sepPlan"><strong>化学式が苦手なら｜1日10分・6問から</strong>
      <p>最初は「まず まなぶ」で確認してから、説明を閉じて入力しよう。時間制限はないよ。H2OやCa(OH)2のように普通の数字で入力できるよ。</p>
      <ol><li><a href="#/stage/ch1f1/1">① 基本分子</a>：名前・式・形をセットで覚える。</li><li><a href="#/stage/ch1f2/1">② イオン式</a>：元素記号・個数・電荷を区別する。</li><li><a href="#/stage/ch1f3/1">③ 電荷を合わせる</a>：合計0になる個数を考える。</li><li><a href="#/stage/ch1f4/1">④ 括弧のある式</a>：イオンのまとまりを保って書く。</li><li><a href="#/stage/ch1f5/1">⑤ ミニテスト</a>：6問・20点満点で確認。解説は最後だよ。</li></ol>
      <p>毎日10分の目安：前日の式を見ずに書く2分 → 新しい式を学ぶ3分 → 入力して答え合わせ3分 → 間違えた式を紙に書き直す2分。</p>
      <p>翌日・3日後・1週間後を目安に同じステージへ戻ろう。「今日の復習」も使えるよ。翌日も何も見ずに書けたら一歩前進！ ミニテストで間違えた分野を復習したら、下の100点模擬テストへ進もう。</p>
      <button class="btn" data-lesson="ch1f1" type="button">基本分子4つから まなぶ</button>
      </section><section class="sepPlan"><strong>10/13〜19 中間テスト｜模擬テストカリキュラム</strong>
      <ol><li>基礎固め：第7・8節の4ステージ40問で、組成式と電子対を練習。</li><li>範囲を仕上げる：第9・11節の4ステージ40問で、分子の形と結晶の性質を確認。</li><li>力試し：模擬テスト34問・100点満点。2点×10問、3点×16問、4点×8問。目安40分を自分で計って解こう。</li><li>振り返り：結果の分野別得点から復習し、翌日もう一度挑戦。目標は80点、最後は全分野の取りこぼしをなくそう。</li></ol>
      <p>模擬テストは練習問題から選んだ復習用。正解・解説は最後にまとめて確認できるよ。学校の実際の配点・出題を予想するものではないよ。</p>
      <a class="btn" href="#/stage/ch1mock1/1">100点満点の模擬テストを始める</a></section>`:''}
    ${!unit && september16?`<div class="sepPlan"><strong>9月16日｜国語・数学・英語の実力テスト</strong>
      <p>本番はBenesseの問題。ここでは、もらった写真の学習範囲に沿うオリジナル問題を練習するよ。Benesseの公式問題・本番の予想問題ではないよ。</p>
      <p>各教科5ステージ×10問。まずは①から、苦手なところは解説を読んでもう一度。国語・英語の読解本文もここで読めるよ。</p>
      <p>9/11〜13：基礎を確認 → 9/14〜15：苦手を解き直す → 9/16：間違えた考え方を見直す。英語①は音声でも確かめよう（本番のリスニング音源ではないよ）。</p></div>`:''}
    <div class="card">
      <div class="hud">
        <span class="chip">クリア <span class="em">${cleared}/${total}</span></span>
      </div>
      ${leapDailyHtml}
      <div class="muted">好きなステージからいつでも始められるよ。通常練習は1問ごと、模擬テストは最後に解説が出るよ。</div>
      ${leapIntro}
      ${groupControlsHtml}
      ${stagesHtml}
      ${weakHtml}
    </div>
  </div>`));

  bindHallLink();
  document.getElementById('subjectBackBtn').addEventListener('click',()=>{
    renderHome();
  });
  const expandAll=document.getElementById('expandAllGroups');
  if(expandAll)expandAll.addEventListener('click',()=>{
    setSubjectGroupsCollapsed(subject,groupNames,false);
    renderSubjectHome(subject,unitId);
  });
  const collapseAll=document.getElementById('collapseAllGroups');
  if(collapseAll)collapseAll.addEventListener('click',()=>{
    setSubjectGroupsCollapsed(subject,groupNames,true);
    renderSubjectHome(subject,unitId);
  });
  document.querySelectorAll<HTMLElement>('[data-group-toggle]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const group=btn.dataset.groupToggle;
      setSubjectGroupCollapsed(subject,group,!isSubjectGroupCollapsed(subject,group));
      renderSubjectHome(subject,unitId);
    });
  });

  document.querySelectorAll<HTMLElement>('.stage').forEach(node=>{
    node.addEventListener('click',(e)=>{
      if((e.target as Element).closest('[data-boss],[data-leap-fast],[data-lesson]'))return; // 補助ボタンのクリックはステージ通常開始と混同しない
      openStage(node.dataset.stage);
    });
    node.addEventListener('keydown',(e)=>{
      if((e.target as Element).closest('button,[data-boss],[data-leap-fast],[data-lesson]'))return;
      if(e.key!=='Enter'&&e.key!==' ')return;
      e.preventDefault();
      openStage(node.dataset.stage);
    });
  });
  document.querySelectorAll<HTMLElement>('[data-boss]').forEach(btn=>{
    btn.addEventListener('click',(e)=>{
      e.stopPropagation();
      startBoss(btn.dataset.boss);
    });
  });
  document.querySelectorAll<HTMLElement>('[data-lesson]').forEach(btn=>{
    btn.addEventListener('click',(e)=>{
      e.stopPropagation();
      renderLesson(btn.dataset.lesson);
    });
  });
  document.querySelectorAll<HTMLElement>('[data-leap-fast]').forEach(btn=>{
    btn.addEventListener('click',(e)=>{
      e.stopPropagation();
      startLeapSpeed(btn.dataset.leapFast);
    });
  });
  const ws=document.querySelector<HTMLElement>('.weakspot');
  if(ws) ws.addEventListener('click',()=>openStage(ws.dataset.stage));
}

/* レッスン付き単元は、初回のみレッスン必読（まなぶ→とく）。既読なら通常どおり開始する。 */
export function openStage(sid){
  const s=QUESTIONS[sid];
  if(hasLesson(s) && !isLessonSeen(sid)){ renderLesson(sid); return; }
  startStage(sid);
}

/* 単元の表示所属へ戻る。通常数学Ⅰは、学習していた章まで戻す。 */
export function renderStageHome(sid){
  const subject=displaySubjectForStage(sid);
  const unit=studyUnitForStage(sid);
  if(unit && state.studyMaterials?.[unit.id]==='studying' && studyMaterialStatus(unit.id)==='completed'){renderHome();return;}
  if(subject===MATH1_SUBJECT){renderMathHome(mathChapterForStage(sid)?.id);return;}
  renderSubjectHome(subject,unit && studyMaterialStatus(unit.id)==='studying'?unit.id:'');
}
