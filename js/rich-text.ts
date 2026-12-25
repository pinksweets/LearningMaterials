/* js/rich-text.ts — 一行ずつの解き方を持つ問題と、その「まなぶ」で使う文の表示。
   分数は「1/6」「(5×4)/(2×1)」「2√3/3」「BD/DC」と書けば上下に積んで見せ、**ここ** は太字、改行はそのまま改行にする。
   それ以外の文字はすべて文字として扱う（HTMLとしては読まない）。 */
import { escapeHtml, mfrac } from './utils.js';

const ATOM='\\((?:[^()]*)\\)|√?\\d+(?:\\.\\d+)?[²³⁴]?|[A-Z]{1,3}|[a-z][²³⁴]?';
/* 上には 2√13 も書ける。5r のような「数と文字」は、下が数のときだけ（4m/s は速さの単位なので、そのまま）。 */
const TOP=`${ATOM}|\\d+√\\d+|\\d+[a-z](?=/\\d)`;
/* 前後が英字や数字の続き（km/h など）のときは、分数とみなさない。 */
const FRACTION=new RegExp(`(^|[^A-Za-z0-9.√)])(${TOP})/(${ATOM})(?![A-Za-z0-9/])`,'g');
const POWER={'²':'2','³':'3','⁴':'4'};

function mathRow(source: string){
  const inner=source.startsWith('(')?source.slice(1,-1):source;
  return (inner.match(/√?(?:\d+(?:\.\d+)?|[A-Za-z])[²³⁴]?|[ぁ-ヿ一-鿿]+|\S/g)||[]).map(token=>{
    const parts=/^(√?)(\d+(?:\.\d+)?|[A-Za-z])([²³⁴]?)$/.exec(token);
    if(!parts)return /^[ぁ-ヿ一-鿿]/.test(token)?`<mtext>${token}</mtext>`:`<mo>${escapeHtml(token)}</mo>`;
    const tag=/\d/.test(parts[2])?'mn':'mi', base=`<${tag}>${parts[2]}</${tag}>`, body=parts[3]?`<msup>${base}<mn>${POWER[parts[3]]}</mn></msup>`:base;
    return parts[1]?`<msqrt>${body}</msqrt>`:body;
  }).join('');
}
export function fractionMarkup(top: string,bottom: string){
  return `<math>${mfrac(`<mrow>${mathRow(top)}</mrow>`,`<mrow>${mathRow(bottom)}</mrow>`)}</math>`;
}
export function richText(value: unknown){
  const fractions: string[]=[];
  // 先に分数を印に置きかえ、残りを文字としてエスケープしてから戻す。
  const marked=String(value??'').replace(/[\uE000\uE001]/g,'').replace(FRACTION,(_,before,top,bottom)=>before+'\uE000'+(fractions.push(fractionMarkup(top,bottom))-1)+'\uE001');
  return escapeHtml(marked)
    .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
    .replace(/\n/g,'<br>')
    .replace(/\uE000(\d+)\uE001/g,(_,index)=>fractions[Number(index)]);
}
