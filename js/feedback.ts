/* js/feedback.ts — 答えたあとの説明。
   まちがえたときは「どこでつまずいたか」を先に見せ、そのあとに一行ずつの解き方を出す。
   ひとことの元は、問題の miss（選んだ答え・入れた数ごとの説明）か、今ある問題につける data/stumbles_*.js。
   どちらもないときも、穴うめ・並べかえ・符号のちがいは、答えの形から分かる範囲で伝える。 */
import { escapeHtml } from './utils.js';
import { answerNumber, isAnswerMatch, normalizeAnswer } from './answers.js';
import { STUMBLES } from './content.js';
import { figureHtml } from './figures.js';
import { richText } from './rich-text.js';
import type { ActiveQuestion, Answer, StudyNote } from './types.js';

/* 新しい形の問題（一行ずつの解き方つき）は、分数や太字を使った表示にする。 */
export function isRich(q: ActiveQuestion){return Array.isArray(q.sol);}
export function noteOf(q: ActiveQuestion): StudyNote {
  const extra=STUMBLES[q._key] || {};
  return {miss:q.miss ?? extra.miss,sol:q.sol ?? extra.sol,hint:extra.hint ?? q.hint};
}
const quote=(value: string)=>'「'+value+'」';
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
  return best.same?`${quote(best.list.slice(0,best.same).join(' '))}までは合っているよ。その次に来るのは ${next} 。`:`最初の1語は ${next} 。英語の文は「だれが（何が）」から始めることが多いよ。`;
}
/* まちがえた答えから、つまずいた場所をひとことで伝える。分からないときは空文字。 */
export function stumbleText(q: ActiveQuestion,answer: Answer | null | undefined,inputs: string[]=[],order: number[] | null=null){
  if(!answer || answer.correct || answer.timeUp)return '';
  const {miss}=noteOf(q), listed=Array.isArray(miss)?miss:null, keyed=miss && !listed && typeof miss==='object'?miss as Record<string, string>:null;
  if(q.type==='yon' || q.type==='ana'){
    if(Number.isInteger(answer.picked))return listed?.[answer.picked] || '';
    const typed=inputs[0] || '';
    if(!typed)return '';
    const same=q.choices.findIndex(choice=>normalizeAnswer(choice)===normalizeAnswer(typed));
    if(same>=0 && listed?.[same])return listed[same];
    return q.forceInput && /［[^］]+ \/ [^］]+］/.test(q.q)?orderSlip(typed,[q.choices[q.a],...(q.accept||[])]):'';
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
  const show=isRich(q)?richText:escapeHtml;
  return `<section class="fbMiss" data-stumble><b>つまずいたのは、ここかも</b>${picked?`<small>あなたの答え：${show(picked)}</small>`:''}<p>${richText(message)}</p></section>`;
}
/* 一行ずつの解き方。 */
export function solutionHtml(q: ActiveQuestion){
  const {sol}=noteOf(q);
  return sol?.length?`<ol class="solSteps">${sol.map(line=>`<li>${richText(line)}</li>`).join('')}</ol>`:'';
}
/* 答えたあとに見せる図。解き方を持つ問題だけ。 */
export function afterFigureHtml(q: ActiveQuestion){return figureHtml(q.after);}
/* 賢者の書庫で使う、まちがえやすい答えとその理由。 */
export function pitfallsHtml(q: ActiveQuestion){
  const {miss}=noteOf(q), show=isRich(q)?richText:escapeHtml;
  if(!miss)return '';
  const rows: [string, string][]=typeof miss==='string'?[['',miss]]
    :Array.isArray(miss)?miss.map((message,index): [string, string]=>[q.choices?.[index] || '',message || '']).filter(([,message],index)=>message && index!==q.a)
    :Object.entries(miss).filter(([key])=>q.type!=='fill' || key.includes(':')).map(([key,message]): [string, string]=>[key.slice(key.indexOf(':')+1),message]);
  return rows.length?`<ul class="pitfalls">${rows.map(([value,message])=>`<li>${value?`<b>${show(value)}</b>`:''}<span>${richText(message)}</span></li>`).join('')}</ul>`:'';
}
/* 答え合わせの説明ひとまとまり。まちがえたときは、つまずき → 解き方 → まとめ → 正解 の順。 */
export function explainHtml(q: ActiveQuestion,answer: Answer,inputs: string[]=[],order: number[] | null=null){
  const steps=solutionHtml(q), rich=isRich(q), summary=`<div class="exp">${rich?richText(q.exp):q.exp}</div>`;
  const right=answer.correctText?`<p class="fbAnswer">正解：${rich?richText(answer.correctText):escapeHtml(answer.correctText)}</p>`:'';
  if(answer.correct)return summary+(steps?`<details class="fbSteps"><summary>解き方を一行ずつ見る</summary>${steps}</details>`:'')+afterFigureHtml(q);
  return missHtml(q,answer,inputs,order)+(steps?`<h3 class="fbHead">解き方</h3>${steps}`:'')+summary+right+afterFigureHtml(q);
}
