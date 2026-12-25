/* js/answers.js — 解答文字列の正規化・一致判定 */

/* ---------- 追加機能：文字列の正規化（記述モードの表記ゆらぎ吸収） ---------- */
export function normalizeAnswer(s: unknown){
  if(s==null)return "";
  let x=String(s);
  x=x.replace(/[\s　]+/g,'');                 // 全角/半角空白の除去
  x=x.replace(/[‘’´｀`＇]/g,"'");            // 端末が自動で変えるアポストロフィのゆらぎ（weren’t など）
  x=x.replace(/[＝=]/g,'=');                  // 等号ゆらぎ
  x=x.replace(/[・･]/g,'・');                 // 中黒ゆらぎ
  x=x.replace(/[（(]/g,'(').replace(/[）)]/g,')'); // 括弧ゆらぎ
  x=x.replace(/[ー－―‐]/g,'ー');              // 長音・ダッシュ類ゆらぎ
  x=x.replace(/[、,]/g,'、');
  x=x.replace(/[。.]/g,'。');
  // 追加機能（数学統合）：全角数字→半角、全角英字→半角、マイナス記号ゆらぎ統一
  x=x.replace(/[０-９]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0xFEE0));
  x=x.replace(/[Ａ-Ｚａ-ｚ]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0xFEE0));
  x=x.replace(/[−－ー―‐]/g,'-');              // マイナス記号ゆらぎ→半角ハイフンに統一（数値比較用）
  return x.toLowerCase();
}
/* 英文の入力を比べる。大文字・コンマ・文末の記号のちがいは問わない。 */
export function sameSentence(a: unknown, b: unknown){
  const plain=(value: unknown)=>normalizeAnswer(value).replace(/[、。?？!！]/g,'');
  return plain(a)===plain(b);
}
/* 答えを1つの数として読む。小数・分数は最後まで読み、「5本」「5cm」のような単位と「x＝5」の形は許す。
   数の途中までしか読めないもの（「5か6」「3×4」「√2」など）は、数とみなさない。 */
export function answerNumber(value: unknown): number | null {
  const text=normalizeAnswer(value)
    .replace(/[＋．／–—]/g,ch=>'+。/--'['＋．／–—'.indexOf(ch)]) // 全角の記号と、マイナスに見える横線
    .replace(/(\d)[。](?=\d)|^([+-]?)[。](?=\d)/g,(_,digit,sign)=>digit!==undefined?digit+'.':(sign||'')+'0.') // 小数点（句点で打ったものも）
    .replace(/(\d)、(?=\d{3}(?!\d))/g,'$1')   // 1,000 のような桁区切り
    .replace(/^[^\d=]+=(?=[+-]?\d)/,'')       // 「x＝5」「AB＝5」
    .replace(/。$/,'');
  const match=/^([+-]?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?(?![\d.])([^\d]*|[ckm]?m[23])$/.exec(text);
  if(!match || /^[/√²³^×÷*+\-!π:(=]/.test(match[3]))return null;
  const number=Number(match[1])/(match[2]===undefined?1:Number(match[2]));
  return Number.isFinite(number)?number:null;
}
export function isAnswerMatch(input: unknown, correct: unknown){
  const ni=normalizeAnswer(input), nc=normalizeAnswer(correct);
  if(ni==="")return false;
  if(ni===nc)return true;
  // 追加機能（数学統合）：書き方がちがっても、数として等しければ正解とみなす（5.0 と 5、2/8 と 1/4、5本 と 5）
  const fi=answerNumber(input), fc=answerNumber(correct);
  return fi!==null && fc!==null && Math.abs(fi-fc)<=1e-9*Math.max(1,Math.abs(fc));
}
/* 追加機能（数学統合）：複数許容解対応の判定ヘルパー（answersは配列 or 単一値） */
export function isAnyAnswerMatch(input: unknown, answers: unknown){
  const list=Array.isArray(answers)?answers:[answers];
  return list.some(a=>isAnswerMatch(input,a));
}

/* 答えを画面に見せるときの書き方。「-8」は、問題文と同じ「−8」にそろえる（採点には使わない）。 */
export function showMinus(value: unknown){
  return String(value??'').replace(/(^|[^A-Za-z0-9])-(?=\d)/g,'$1−');
}

// 化学式だけに適用。元素記号の大小文字を保ち、普通の数字と上付き・下付き数字を許容する。
export function isChemicalFormulaMatch(input: unknown, answers: readonly string[]){
  const normalize=(value: unknown)=>String(value??'').normalize('NFKC').replace(/\s/g,'').replace(/[−－]/g,'-');
  const value=normalize(input);
  return value!=='' && answers.some(answer=>value===normalize(answer));
}
