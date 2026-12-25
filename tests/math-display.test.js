/* tests/math-display.test.js — 数式の表示（js/math-display.ts の mathText）が、書いてある式と同じ意味に見えることの確認。
   前の版では、「解の公式」の分数がくずれる・「(x−□)²」に余分な「)」が付く・「g/mol」が「g/m」の分数になる、などの誤りがあった。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { units } from '../_site/data/index.js';
import { isVisualMath, mathMarkup, mathText } from '../_site/js/math-display.js';
import { richText } from '../_site/js/rich-text.js';
import { mfrac } from '../_site/js/utils.js';

const body=source=>/<math[^>]*><mrow>(.*)<\/mrow><\/math>/.exec(mathMarkup(source))[1];
const POWERS='⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺';
const shown=html=>html.replaceAll('<msqrt>','√').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
/* 分数の線・省けるかっこ・空白をのぞいた、見える文字の並び。 */
const letters=text=>[...text].map(char=>POWERS.includes(char)?'0123456789−+'[POWERS.indexOf(char)]:char).join('').replace(/[\s/()（）]/g,'');
const count=(text,pattern)=>(text.match(pattern)||[]).length;

/* 画面で mathText を通して見せる文（「まなぶ」のカードと、数式の表示を使う問題）。 */
const TEXTS=[...new Set(units.flatMap(unit=>[
  ...(unit.lessonMath?unit.lesson||[]:[]).filter(card=>!card.rich).flatMap(card=>[card.formula,...String(card.body||'').split('\n')]),
  ...unit.questions.filter((q,index)=>!q.sol && (q.strictNumeric || isVisualMath(unit.id+'-'+index))).flatMap(q=>[q.q,q.exp,...(q.choices||[]),...(q.steps||[]),...(q.blanks||[])])
]).filter(Boolean))];

test('解の公式・軸の式は、分母の 2a までが分数の下に入る',()=>{
  const root='<msqrt><mrow><msup><mi>b</mi><mn>2</mn></msup><mo>−</mo><mn>4</mn><mi>a</mi><mi>c</mi></mrow></msqrt>';
  const formula=`<mi>x</mi><mo>＝</mo>${mfrac(`<mrow><mo>−</mo><mi>b</mi><mo>±</mo>${root}</mrow>`,'<mrow><mn>2</mn><mi>a</mi></mrow>')}`;
  assert.equal(body('x＝(−b±√(b²−4ac))/2a'),formula);
  assert.equal(body('x＝(−b±√(b²−4ac))/(2a)'),formula);
  assert.equal(body('x＝−b/2a'),'<mi>x</mi><mo>＝</mo><mo>−</mo>'+mfrac('<mi>b</mi>','<mrow><mn>2</mn><mi>a</mi></mrow>'));
});

test('□や日本語をはさむ式に、余分なかっこを足さない',()=>{
  assert.equal(body('(x−□)²＋□'),'<msup><mrow><mo>(</mo><mi>x</mi><mo>−</mo><mi>□</mi><mo>)</mo></mrow><mn>2</mn></msup><mo>＋</mo><mi>□</mi>');
  for(const text of ['x＝3 のとき y＝0（頂点）でした。','Q2（中央値）','(x＋半分)² を作る','r＝共分散/(xの標準偏差×yの標準偏差)','頂点 (p₀, q₀)'])
    assert.equal(shown(mathText(text)).replace(/\s/g,''),text.replace(/\s/g,'').replace('²','²'),text);
  assert.doesNotMatch(mathText('分母に√があるとき'),/msqrt/,'中身のない√は、文字のまま');
});

test('単位・点の名前・10の何乗は、ひとまとまりで見せる',()=>{
  assert.equal(shown(mathText('6.0 × 10²³ /mol')).replace(/\s/g,''),'6.0×1023/mol');
  assert.match(mathText('10⁻²³ g'),/<msup><mn>10<\/mn><mrow><mo>−<\/mo><mn>23<\/mn><\/mrow><\/msup>/);
  assert.doesNotMatch(mathText('モル質量は28g/mol、密度は1.25g/L'),/mfrac/);
  assert.match(mathText('DE/15＝4/10'),/<mfrac[^>]*><mi>DE<\/mi><mn>15<\/mn><\/mfrac>/);
  assert.equal(body('2AB'),'<mn>2</mn><mi>A</mi><mi>B</mi>','数のすぐ後ろは、かけ算');
});

test('数式で見せているすべての文で、文字の抜け・入れかわり・余分なかっこがない',()=>{
  assert.ok(TEXTS.length>900,String(TEXTS.length));
  for(const text of TEXTS){
    const html=mathText(text), out=shown(html);
    assert.equal(letters(out),letters(text),text);
    for(const pattern of [/[(（]/g,/[)）]/g])assert.ok(count(out,pattern)<=count(text,pattern),`${text} → ${out}`);
    assert.equal(count(text,/[(（]/g)-count(out,/[(（]/g),count(text,/[)）]/g)-count(out,/[)）]/g),`${text} → ${out}`);
    assert.doesNotMatch(html,/<msqrt><\/msqrt>|undefined|NaN/,text);
  }
});

test('解き方の文でも、2√13/13 や 5r/2 は分数で見せ、単位や英語の「/」は文字のまま',()=>{
  const fraction=(top,bottom)=>`<math>${mfrac(`<mrow>${top}</mrow>`,`<mrow>${bottom}</mrow>`)}</math>`;
  assert.equal(richText('上下に √13 をかけて 2√13/13'),'上下に √13 をかけて '+fraction('<mn>2</mn><msqrt><mn>13</mn></msqrt>','<mn>13</mn>'));
  assert.equal(richText('5r/2＋6r'),fraction('<mn>5</mn><mi>r</mi>','<mn>2</mn>')+'＋6r');
  assert.equal(richText('1/2√3'),fraction('<mn>1</mn>','<mn>2</mn>')+'√3','下は、数1つ・文字1つまで');
  for(const text of ['速さは4m/s','60km/h','go / goes','I / eat / lunch','高さ/坂道'])assert.equal(richText(text),text);
});

test('分数の線は、数式用の書体がない端末でも見えるように、太さを決めておく',()=>{
  for(const html of [mathMarkup('1/2'),mathMarkup('(−b±√D)/(2a)'),richText('確率は 3/10')])assert.match(html,/<mfrac linethickness="0\.09em">/);
});
test('分数の中の日本語は、1文字ずつに離さず、ことばのまま見せる',()=>{
  assert.match(richText('確率＝(当てはまる場合の数)/(全部の場合の数)'),/<mtext>当てはまる場合の数<\/mtext>.*<mtext>全部の場合の数<\/mtext>/);
  assert.match(richText('(AとBの両方の数)/(Aの数)'),/<mi>A<\/mi><mtext>と<\/mtext><mi>B<\/mi><mtext>の両方の数<\/mtext>/);
});
