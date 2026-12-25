/* tests/helpers/arithmetic.js — 説明文の中の、数だけの等式・不等式を取り出して計算する道具。 */
const LETTER=/[A-Za-zα-ωθπ₀-₉₍₎|：頂点面辺上下のて％%…□①②③④]/;
/* 「9−6−1＝2」「(2×3)²＝36」のような部分を取り出す。文字式の一部だけを切り取った所と、あまりのある割り算は対象外。 */
export function numericClaims(text){
  const plain=text.replaceAll('**',''),out=[];
  for(const hit of plain.matchAll(/[0-9＋−×÷/().²³⁴⁵√!！ ＝＞＜≦≧≤≥]+/g)){
    const run=hit[0],before=plain[hit.index-1]||'',after=plain.slice(hit.index+run.length),parts=run.split(/([＝＞＜≦≧≤≥])/);
    if(!run.startsWith(' ') && LETTER.test(before))parts[0]='';
    if((!run.endsWith(' ') && LETTER.test(after[0]||'')) || /^\s*あまり/.test(after))parts[parts.length-1]='';
    for(let index=1;index<parts.length;index+=2){
      const left=parts[index-1].trim(),right=parts[index+1].trim();
      if([left,right].every(side=>side && evaluate(side)!==null))out.push({left,sign:parts[index],right,near:run.match(/ *$/)[0]+after});
    }
  }
  return out;
}
/* 数だけの式を計算する。読めない形は null。 */
export function evaluate(source){
  const s=source.replace(/\s/g,'').replaceAll('＋','+').replaceAll('−','-').replaceAll('！','!');
  let at=0;
  const expression=()=>{let value=term();while(s[at]==='+' || s[at]==='-'){const sign=s[at++],next=term();value+=sign==='+'?next:-next;}return value;};
  const term=()=>{let value=unary();for(;;){if(s[at]==='×'){at++;value*=unary();}else if(s[at]==='÷' || s[at]==='/'){at++;value/=unary();}else if(s[at]==='√' || s[at]==='(')value*=power();else return value;}};
  const unary=()=>{if(s[at]==='-'){at++;return -unary();}if(s[at]==='+'){at++;return unary();}return power();};
  const power=()=>{
    let value=atom();
    for(;;){
      const step='²³⁴⁵'.indexOf(s[at]||' ');
      if(step>=0){at++;value**=step+2;}
      else if(s[at]==='!'){at++;value=Array.from({length:value},(_,index)=>index+1).reduce((product,item)=>product*item,1);}
      else return value;
    }
  };
  const atom=()=>{
    if(s[at]==='√'){at++;return Math.sqrt(power());}
    if(s[at]==='('){at++;const value=expression();if(s[at++]!==')')throw new SyntaxError();return value;}
    const number=/^\d+(\.\d+)?/.exec(s.slice(at));
    if(!number)throw new SyntaxError();
    at+=number[0].length;
    return Number(number[0]);
  };
  try{const value=expression();return at===s.length && Number.isFinite(value)?value:null;}catch{return null;}
}
