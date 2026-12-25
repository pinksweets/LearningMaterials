import { units, sharedCards, stumbles, bases, needs } from "../data/index.js";
import { STAGE_MERGES, STAGE_MOVES, ELECTRIC_SUBJECT, ELECTRIC_ZERO_SUBJECT } from './stage-merge.js';
import type { Card, StudyNote, Unit } from './types.js';

type Stage = Omit<Unit, 'id' | 'order' | 'cards' | 'questions'> & { data: Unit['questions'] };
type StudyUnit = { id: string; subject: string; title: string; group: string; sids: string[] };

const HQ = { units, cards: sharedCards };

/* ============================================================
   歴史総合クエスト｜エンジン本体
   HQ.units（各 data/*.js が registerUnit で登録した単元）から
   QUESTIONS / STAGE_ORDER / CARDS / CARD_BY_ID を動的に構築する。
   単元やカードを追加しても、この下のロジックは変更不要。
============================================================ */

/* 今ある問題につける、つまずきの説明と解き方（キーは "単元ID-番号"）。問題データは変えずに、答えたあとの説明だけを足す。 */
export const STUMBLES: Record<string, StudyNote> = stumbles;
/* 単元ごとの土台（先に確かめてほしい順）と、その土台で身につくこと。 */
export const NEEDS: Record<string, string[]> = needs;
export const BASES: Record<string, string> = bases;

/* ---------- HQ.units から QUESTIONS / STAGE_ORDER を構築 ---------- */
export const QUESTIONS: Record<string, Stage> = {};
HQ.units.forEach(u => {
  QUESTIONS[u.id] = { title: u.title, desc: u.desc, data: u.questions, subject: u.subject, group: u.group, page: u.page,
    lesson: u.lesson, lessonMath: u.lessonMath, focus: u.focus, exam: u.exam }; // lesson/lessonMath/focus は「まなぶ→とく」機能と重点バッジ（省略可）
});
// 同じ内容の教材は、問題番号を保ったまま1つの単元につなぐ（js/stage-merge.ts）。
STAGE_MERGES.forEach(({from,into})=>{
  const extra=QUESTIONS[from], main=QUESTIONS[into];
  main.data=[...main.data,...extra.data];
  if(!main.lesson)Object.assign(main,{lesson:extra.lesson,lessonMath:extra.lessonMath});
  delete QUESTIONS[from];
});
Object.entries(STAGE_MOVES).forEach(([sid,{subject,group}])=>Object.assign(QUESTIONS[sid],{subject,group,focus:false}));
/* 言葉当てが中心だった、教科書順の数学A（ma1s1〜46）。「きほんから」（mak1〜30）に置きかえたので、一覧・迷宮・復習には出さない。
   問題データと学習記録は残し、途中だった問題や、前に保存したリンクからは、今までどおり開ける。 */
export function isRetiredStage(sid: string){return /^ma1s\d+$/.test(sid);}
/* 置きかえる前の単元の指定（「学習中にする」）を、新しい単元に読みかえる。 */
export const REPLACED_UNITS: Record<string, string> = {
  'group:ma1s1':'group:mak1','group:ma1s2':'group:mak1','group:ma1s8':'group:mak8',
  'group:ma1s15':'group:mak13','group:ma1s28':'group:mak13','group:ma1s33':'group:mak24'
};
const stageOrder=(unit: Unit)=>STAGE_MOVES[unit.id]?.order ?? unit.order;
// order 昇順で並べたステージID一覧（ホーム表示・ボス戦・弱点マップ・SRSの対象範囲を決める）
export const STAGE_ORDER = HQ.units.filter(u => QUESTIONS[u.id] && !isRetiredStage(u.id)).sort((a, b) => stageOrder(a) - stageOrder(b)).map(u => u.id);

/* 英単語の小テスト対策（js/word-tests.ts）が期間中だけ足す単元。LEAPの問題の写しなので、全体の問題数や称号には数えない。 */
export function isWordTestStage(sid: string){return sid.startsWith('wq');}

/* 数学Ⅰの表示上の教材構成。元の教科名・単元ID・問題順は保存互換のため変更しない。 */
export const MATH1_SUBJECT = '📐 数学Ⅰ';
export const MATH1_ZERO_SUBJECT = '🐣 ２次関数 ゼロから';
export const MATH1_PREP_SUBJECT = '📐 数学Ⅰ テスト対策';
export const MATH1_CHAPTERS = [
  {id:'expressions', title:'数と式', desc:'整式の計算から一次不等式まで、式の扱い方を順に確かめよう。', sections:[
    {title:'中学のあなうめ（わかる所は飛ばしてOK）', sids:['mz1','mz2','mz3','mz4','mz5']},
    {title:'計算の立て直し', sids:['mr1','mr2']},
    {title:'基礎から順に', sids:['m1s1','m1s2','m1s3','m1s4','m1s5','m1s6']},
    {title:'テストで差がつく計算', sids:['mr3','mr4','mr5','mr6','mr7','mr8']}
  ]},
  {id:'logic', title:'集合と命題', desc:'集合の関係と、命題が正しいかを判断する考え方を学ぼう。', sections:[
    {title:'基礎から順に', sids:['m2s1','m2s2','m2s3','m2z1','m2s4']},
    {title:'証明の考え方', sids:['mr9']}
  ]},
  {id:'quadratics', title:'二次関数', desc:'関数と座標から、平方完成・最大最小・2次不等式とその応用へ進もう。', sections:[
    {title:'中学のあなうめ（わかる所は飛ばしてOK）', sids:['mz6']},
    {title:'1 関数と座標', sids:['njz1','m3s1','njz2']},
    {title:'2 放物線・軸・頂点', sids:['njz3','njz4','njz5','njz6']},
    {title:'3 平方完成と作図', sids:['njz7','m3s2','m3s3']},
    {title:'4 移動と対称', sids:['njz8','m3s4','njz9']},
    {title:'5 最大・最小', sids:['m3s5','mr12']},
    {title:'6 二次関数の確認', sids:['njz10']},
    {title:'7 関数の決定と2次方程式', sids:['mr11','mr10']},
    {title:'8 2次不等式の基礎', sids:['qi1','qi2','qi3','qi4','qi5']},
    {title:'9 2次不等式の応用', sids:['qi6','qi7','qi8','qi9','qi10']}
  ]},
  {id:'trigonometry', title:'図形と計量', desc:'坂道の意味がわかっている人は②から。θの位置と辺の対応を確かめ、特殊角・定理・面積へ進もう。', sections:[
    {title:'必要なときの復習（わかる所は飛ばしてOK）', later:true, sids:['mz7','mz8','tr1']},
    {title:'ここから開始：角度を基準に考える', sids:['tr2','tr3']},
    {title:'角度と辺の長さをつなぐ', sids:['tr4','tr5','tr6']},
    {title:'鈍角と一般の三角形へ', sids:['tr7','tr8','tr9']}
  ]},
  {id:'data', title:'データの分析', desc:'平均や中央値から、箱ひげ図・標準偏差・相関係数まで、データの読み方を学ぼう。', sections:[
    {title:'基礎から順に', sids:['md1','md2','md3','md4','md5']}
  ]}
];
/* 「必要なときの復習」の単元。章の中で次に進む単元を選ぶときは、最後に回す。 */
export const MATH1_LATER_IDS = MATH1_CHAPTERS.flatMap(chapter=>chapter.sections.filter(section=>section.later).flatMap(section=>section.sids));
const MATH1_NORMAL_STAGE_IDS = MATH1_CHAPTERS.flatMap(chapter=>chapter.sections.flatMap(section=>section.sids));
const MATH1_PREP_STAGE_IDS = ['mqs1','mqs2','mqs3','mqs4','mqs5','mqs6','mqs7','mqs8','mqs9','mqmock1'];

export function canonicalSubject(subject: string) {
  if(subject===ELECTRIC_ZERO_SUBJECT)return ELECTRIC_SUBJECT;
  return subject===MATH1_ZERO_SUBJECT ? MATH1_SUBJECT : subject;
}
export function displaySubjectForStage(sid: string) {
  if(MATH1_PREP_STAGE_IDS.includes(sid))return MATH1_PREP_SUBJECT;
  return canonicalSubject(QUESTIONS[sid]?.subject || 'その他');
}
export function displayStagesOfSubject(subject: string) {
  const displaySubject=canonicalSubject(subject);
  if(displaySubject===MATH1_SUBJECT)return MATH1_NORMAL_STAGE_IDS.slice();
  if(displaySubject===MATH1_PREP_SUBJECT)return MATH1_PREP_STAGE_IDS.slice();
  return STAGE_ORDER.filter(sid=>(QUESTIONS[sid].subject || 'その他')===displaySubject);
}

/* メニューで指定する学習単元。問題のIDや順番は変えず、表示上だけまとめる。 */
export function studyUnitList(subject?: string): StudyUnit[] {
  const subjects=subject===undefined
    ? [...new Set(STAGE_ORDER.map(displaySubjectForStage))]
    : [canonicalSubject(subject)];
  const out: StudyUnit[]=[];
  subjects.forEach(name=>{
    if(name===MATH1_SUBJECT){
      MATH1_CHAPTERS.forEach(chapter=>out.push({
        id:'math1:'+chapter.id,subject:name,title:chapter.title,group:'',
        sids:chapter.sections.flatMap(section=>section.sids)
      }));
      return;
    }
    const grouped=new Map<string, StudyUnit>();
    displayStagesOfSubject(name).forEach(sid=>{
      const stage=QUESTIONS[sid];
      const group=stage.group || '';
      // LEAPは同じPart/Course内でもWeekごとに指定できる。
      if(name==='📘 LEAP Basic 必携英単語' || !group){
        out.push({id:'stage:'+sid,subject:name,title:stage.title,group,sids:[sid]});
      }else if(grouped.has(group)){
        grouped.get(group).sids.push(sid);
      }else{
        const unit={id:'group:'+sid,subject:name,title:group,group,sids:[sid]};
        grouped.set(group,unit);
        out.push(unit);
      }
    });
  });
  return out;
}
export function studyUnitForStage(sid: string) {
  if(!QUESTIONS[sid] || !STAGE_ORDER.includes(sid))return undefined;
  return studyUnitList(displaySubjectForStage(sid)).find(unit=>unit.sids.includes(sid));
}
export function studyUnitById(id: unknown) {
  if(typeof id!=='string')return undefined;
  if(id.startsWith('math1:'))return studyUnitList(MATH1_SUBJECT).find(unit=>unit.id===id);
  const match=/^(?:stage|group):(.+)$/.exec(id);
  const unit=match?studyUnitForStage(match[1]):undefined;
  return unit?.id===id?unit:undefined;
}

/* ---------- HQ.units[].cards + HQ.cards から CARDS / CARD_BY_ID を構築 ---------- */
export const CARDS: Card[] = [];
HQ.units.forEach(u => { if (u.cards) CARDS.push.apply(CARDS, u.cards); });
if (HQ.cards) CARDS.push.apply(CARDS, HQ.cards);
export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

/* ---------- 全問題数（称号の母数などに使う。単元・問題を追加しても自動追従） ---------- */
export function totalQuestionCount() {
  return STAGE_ORDER.filter(sid=>!isWordTestStage(sid)).reduce((n, sid) => n + QUESTIONS[sid].data.length, 0);
}
