/* js/feedback.ts — 答えたあとの説明。
   まちがえたときは「どこでつまずいたか」を先に見せ、そのあとに一行ずつの解き方を出す。
   ひとことの元は、問題の miss（選んだ答え・入れた数ごとの説明）か、今ある問題につける data/stumbles_*.js。
   どちらもないときも、穴うめ・並べかえ・符号のちがいは、答えの形から分かる範囲で伝える。 */
import { escapeHtml } from './utils.js';
import { answerNumber, isAnswerMatch, normalizeAnswer, sameSentence, showMinus } from './answers.js';
import { QUESTIONS, STUMBLES } from './content.js';
import { figureHtml } from './figures.js';
import { richText } from './rich-text.js';
import type { ActiveQuestion, Answer, StudyNote } from './types.js';

/* 新しい形の問題（一行ずつの解き方つき）は、分数や太字を使った表示にする。 */
export function isRich(q: ActiveQuestion){return Array.isArray(q.sol);}
/* つまずきの説明を用意した単元は、じっくり考えて解くもの。ふつうの学習では時間を計らない。 */
const THINKING=new Set(Object.keys(STUMBLES).map(key=>key.split('-')[0]));
export function isUntimed(q: ActiveQuestion){return !!q.examPractice || THINKING.has(String(q._key).split('-')[0]);}
/* 一行ずつの解き方を用意した単元か（数学Ⅰ・数学A・総合英語の文法）。問題は、やさしい順に並べてある。 */
export function isGuided(sid: string){return THINKING.has(sid) || !!QUESTIONS[sid]?.data.some(q=>q.sol);}
/* 問題そのものの説明と、あとから足した説明（data/stumbles_*.js）をまとめる。4択の理由は、選択肢の並びにそろえる。
   いつも入力で答える問題（forceInput）の理由は、入れた語や文ごとのまま使う。 */
export function noteOf(q: ActiveQuestion): StudyNote {
  const extra=STUMBLES[q._key] || {}, miss=q.miss ?? extra.miss;
  const byChoice=q.choices && !q.forceInput && miss && typeof miss==='object' && !Array.isArray(miss)?q.choices.map(choice=>miss[choice] ?? null):miss;
  return {miss:byChoice,sol:q.sol ?? extra.sol,hint:extra.hint ?? q.hint,exp:extra.exp,after:q.after ?? extra.after,lead:extra.lead,also:extra.also};
}
/* ヒントの文。あとから足したヒントと、新しい形の問題のヒントは、分数や太字を使った表示にする。 */
export function hintLineHtml(q: ActiveQuestion){return (isRich(q) || STUMBLES[q._key]?.hint?richText:escapeHtml)(noteOf(q).hint || '');}
/* まとめのひとこと。あとから足した問題は、そちらのまとめを使う。 */
function summaryHtml(q: ActiveQuestion){
  const {exp}=noteOf(q);
  return `<div class="exp">${exp!==undefined?richText(exp):isRich(q)?richText(q.exp):q.exp}</div>`;
}
const quote=(value: string)=>'「'+value+'」';
/* 穴うめの欄と、そこに入る数。「① 全部で何回進む？」のように番号のある欄は、番号だけで示す。 */
const inBlank=(label: string,value: string)=>/^[①-⑳]/.test(label)?`${label[0]} ${value}`:`${label}＝${value}`;
export function fillAnswer(q: ActiveQuestion): string {return q.blanks.length>1?q.blanks.map((label,index)=>inBlank(label,q.a[index])).join('、'):q.a[0];}
const showAnswer=(q: ActiveQuestion)=>(value: unknown)=>(isRich(q)?richText:escapeHtml)(showMinus(value));
const words=(value: string)=>value.replace(/[‘’´｀`＇]/g,"'").replace(/[^A-Za-z0-9' -]/g,' ').split(/\s+/).filter(Boolean);

/* 入力した数から分かる、よくあるずれ。 */
function numberSlip(input: string,answers: (string | number)[]){
  const value=answerNumber(input);
  if(value===null)return '';
  const all=answers.map(answerNumber).filter(answer=>answer!==null);
  const same=(a: number,b: number)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b));
  if(all.some(answer=>answer!==0 && same(value,-answer)))return '数の大きさは合っているよ。ちがうのは符号（＋と−）だけ。マイナスが出てくる行を見直そう。';
  if(all.some(answer=>answer!==0 && value!==0 && !same(answer*answer,1) && same(value*answer,1)))return '分子と分母が逆になっているみたい。「何を何で割るか」を見直そう。';
  return '';
}
/* 語句を並べて英文を作る問題で、どこまで合っていたか。 */
function orderSlip(input: string,answers: string[]){
  const mine=words(input);
  const best=answers.map(answer=>{
    const list=words(answer);
    let same=0;
    while(same<mine.length && same<list.length && mine[same].toLowerCase()===list[same].toLowerCase())same++;
    return {list,same};
  }).sort((a,b)=>b.same-a.same)[0];
  if(!best || best.same>=best.list.length)return '';
  const next=best.list[best.same];
  return best.same?`${quote(best.list.slice(0,best.same).join(' '))}までは合っているよ。その次に来るのは${quote(next)}。`:`最初の1語は${quote(next)}。英語の文は「だれが（何が）」から始めることが多いよ。`;
}
/* 英単語の入力で、つづりが1文字だけちがうとき。 */
function spellSlip(input: string,answers: string[]){
  const typed=input.trim().toLowerCase();
  if(!/^[a-z']{4,}$/.test(typed))return '';
  const near=answers.map(answer=>answer.toLowerCase()).some(answer=>{
    let at=0;
    while(at<typed.length && at<answer.length && typed[at]===answer[at])at++;
    const mine=typed.slice(at),right=answer.slice(at);
    return mine!==right && (mine.slice(1)===right.slice(1) || mine.slice(1)===right || mine===right.slice(1) || mine[0]===right[1] && mine[1]===right[0] && mine.slice(2)===right.slice(2));
  });
  return near?'おしい！ ちがうのは1か所だけ。正解と見くらべて、どの文字がちがうか見つけよう。':'';
}
/* まちがえた答えから、つまずいた場所をひとことで伝える。分からないときは空文字。 */
export function stumbleText(q: ActiveQuestion,answer: Answer | null | undefined,inputs: string[]=[],order: number[] | null=null){
  if(!answer || answer.correct || answer.timeUp || answer.unknown)return '';
  const {miss,also}=noteOf(q), listed=Array.isArray(miss)?miss:null, keyed=miss && !listed && typeof miss==='object'?miss as Record<string, string>:null;
  if(q.type==='yon' || q.type==='ana'){
    if(Number.isInteger(answer.picked))return listed?.[answer.picked] || '';
    const typed=inputs[0] || '';
    if(!typed)return '';
    const own=keyed && Object.keys(keyed).find(value=>sameSentence(typed,value));
    if(own)return keyed[own];
    const same=q.choices.findIndex(choice=>normalizeAnswer(choice)===normalizeAnswer(typed));
    if(same>=0 && listed?.[same])return listed[same];
    if(!q.forceInput)return '';
    const right=[q.choices[q.a],...(q.accept||[]),...(also||[])];
    return /［[^］]+ \/ [^］]+］/.test(q.q)?orderSlip(typed,right):spellSlip(typed,right);
  }
  if(q.type==='maru')return typeof miss==='string' && Number.isInteger(answer.picked)?miss:'';
  if(q.type==='suji'){
    const typed=inputs[0] || '';
    if(!typed)return '';
    const key=keyed && Object.keys(keyed).find(value=>isAnswerMatch(typed,value));
    return key?keyed[key]:numberSlip(typed,q.a);
  }
  if(q.type==='fill'){
    const wrong=q.blanks.findIndex((_,index)=>!isAnswerMatch(inputs[index],q.a[index]));
    if(wrong<0 || !inputs.length)return '';
    const own=keyed && (Object.keys(keyed).filter(key=>key.startsWith(wrong+':')).find(key=>isAnswerMatch(inputs[wrong],key.slice(key.indexOf(':')+1))) || (keyed[wrong]?String(wrong):''));
    const place=wrong?`${quote(q.blanks[wrong-1])}までは合っているよ。ずれたのは${quote(q.blanks[wrong])}から。`:`最初の${quote(q.blanks[0])}から見直そう。`;
    return place+(own?keyed[own]:numberSlip(inputs[wrong],[q.a[wrong]]));
  }
  if(q.type==='junban' && order){
    const wrong=q.a.findIndex((value,index)=>order[index]!==value);
    return wrong<0?'':(wrong?`${wrong}番目までは合っているよ。`:'')+`${wrong+1}番目に来るのは${quote(q.steps[q.a[wrong]])}。`;
  }
  return '';
}
export function missHtml(q: ActiveQuestion,answer: Answer | null | undefined,inputs: string[]=[],order: number[] | null=null){
  const message=stumbleText(q,answer,inputs,order);
  if(!message)return '';
  const picked=Number.isInteger(answer.picked) && q.choices?q.choices[answer.picked]:inputs.length===1?inputs[0]:'';
  const show=showAnswer(q);
  return `<section class="fbMiss" data-stumble><b>つまずいたのは、ここかも</b>${picked?`<small>あなたの答え：${show(picked)}</small>`:''}<p>${richText(message)}</p></section>`;
}
/* 一行ずつの解き方。 */
export function solutionHtml(q: ActiveQuestion){
  const {sol}=noteOf(q);
  return sol?.length?`<ol class="solSteps">${sol.map(line=>`<li>${richText(line)}</li>`).join('')}</ol>`:'';
}
/* 答えたあとに見せる図。 */
export function afterFigureHtml(q: ActiveQuestion){return figureHtml(noteOf(q).after);}
/* 賢者の書庫で使う、まちがえやすい答えとその理由。 */
export function pitfallsHtml(q: ActiveQuestion){
  const {miss}=noteOf(q), show=showAnswer(q);
  if(!miss)return '';
  const rows: [string, string][]=typeof miss==='string'?[['',miss]]
    :Array.isArray(miss)?miss.map((message,index): [string, string]=>[q.choices?.[index] || '',message || '']).filter(([,message],index)=>message && index!==q.a)
    :Object.entries(miss).filter(([key])=>q.type!=='fill' || key.includes(':')).map(([key,message]): [string, string]=>{
      const value=key.slice(key.indexOf(':')+1);
      return [q.type==='fill' && q.blanks.length>1?inBlank(q.blanks[parseInt(key,10)],value):value,message];
    });
  return rows.length?`<ul class="pitfalls">${rows.map(([value,message])=>`<li>${value?`<b>${show(value)}</b>`:''}<span>${richText(message)}</span></li>`).join('')}</ul>`:'';
}
/* 一行ずつの解き方と、まとめ。もとの解説が解き方と同じ内容になる問題では、解き方だけを見せる。 */
export function stepsHtml(q: ActiveQuestion){
  const steps=solutionHtml(q);
  return steps+(!steps || isRich(q) || noteOf(q).exp!==undefined?summaryHtml(q):'');
}
/* 約分できる分数のまま正解したときの、ひとこと。数としては正しいが、テストでは約分まで求められることが多い。 */
function reduceTip(q: ActiveQuestion,inputs: string[]){
  if(q.type!=='suji' && q.type!=='fill')return '';
  const common=(a: number,b: number): number=>b?common(b,a%b):a;
  const index=inputs.findIndex(input=>{const found=/^\D?(\d+)\/(\d+)$/.exec(input.normalize('NFKC').replace(/\s/g,''));return !!found && common(Number(found[1]),Number(found[2]))>1;});
  const right=index<0?'':String(q.type==='fill'?q.a[index]:q.a[0]);
  return /^-?\d+(\/\d+)?$/.test(right)?`<p class="fbTip">約分すると ${richText(showMinus(right))} だよ。テストでは、約分した形で書こう。</p>`:'';
}
/* 答え合わせの説明ひとまとまり。まちがえたときは、つまずき → 解き方 → まとめ → 正解 の順。 */
export function explainHtml(q: ActiveQuestion,answer: Answer,inputs: string[]=[],order: number[] | null=null){
  const steps=solutionHtml(q);
  if(answer.correct)return summaryHtml(q)+reduceTip(q,inputs)+(steps?`<details class="fbSteps"><summary>解き方を一行ずつ見る</summary>${steps}</details>`:'')+afterFigureHtml(q);
  const show=showAnswer(q);
  const right=q.type==='junban'?steps?'':`<p class="fbAnswer">正しい順</p><ol class="solSteps">${q.a.map(index=>`<li>${show(q.steps[index])}</li>`).join('')}</ol>`
    :answer.correctText?`<p class="fbAnswer">正解：${show(q.type==='fill'?fillAnswer(q):answer.correctText)}</p>`:'';
  return missHtml(q,answer,inputs,order)+(steps?'<h3 class="fbHead">解き方</h3>':'')+stepsHtml(q)+right+afterFigureHtml(q);
}
