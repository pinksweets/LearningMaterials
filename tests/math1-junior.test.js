/* tests/math1-junior.test.js — 数学Ⅰ「中学のあなうめ」（mz1〜mz8）と反例さがし（m2z1）の検算。
   ・答えは、問題データの答えを見ずに、問題文の式を計算する・方程式に数を入れて探す・図の座標から測る、のどれかで出して比べる。
   ・まちがいの選択肢は、正解と同じ値・同じ式になっていないことを確かめる。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { units } from '../_site/data/index.js';
import { MATH1_CHAPTERS } from '../_site/js/content.js';
import { figureHtml, isFigure } from '../_site/js/figures.js';
import { evaluate } from './helpers/arithmetic.js';

const UNITS=units.filter(unit=>/^(mz\d|m2z\d)$/.test(unit.id));
const byId=new Map(UNITS.map(unit=>[unit.id,unit]));
const range=(from,to)=>Array.from({length:to-from+1},(_,index)=>from+index);
const near=(a,b)=>Math.abs(a-b)<1e-9;
/* 画面では「3/4」が上下に積んだ1つの数に見えるので、計算でもひとまとまりにする。 */
const value=text=>evaluate(text.replace(/(?<![)\d])(√?\d+)\/(√?\d+)/g,'(($1)/($2))'));
const at=(text,x)=>value(text.replaceAll('x',`(${String(x).replace('-','−')})`));
const SAMPLES=[-3,-1,0,2,5];
const sameLine=(left,right)=>SAMPLES.every(x=>near(at(left,x),at(right,x)));
const asked=q=>/^(.+?) を計算しよう/.exec(q.q)[1];
const sides=text=>/([^、「」\s]+)＝([^、「」\s]+)/.exec(text).slice(1);
/* 方程式を、−100〜100 の整数を入れて解く。 */
const roots=equation=>{const [left,right]=sides(equation);return range(-100,100).filter(x=>near(at(left,x),at(right,x)));};
const root=equation=>{const found=roots(equation);assert.equal(found.length,1,equation);return found[0];};
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
/* 直角の頂点（2辺の内積が0になる点）。 */
const rightCorner=pts=>Object.keys(pts).find(name=>{const [p,q]=Object.keys(pts).filter(other=>other!==name).map(other=>[pts[other][0]-pts[name][0],pts[other][1]-pts[name][1]]);return Math.abs(p[0]*q[0]+p[1]*q[1])/(Math.hypot(...p)*Math.hypot(...q))<.01;});

/* 4択：正解だけが条件に合い、ほかの3つは合わない。 */
const onlyFirst=test=>q=>{assert.deepEqual(q.choices.map(choice=>Boolean(test(choice,q))),[true,false,false,false],q.q);};
/* 数の入力・穴うめ：計算した値と同じ。 */
const equals=make=>q=>{const list=[].concat(make(q));assert.deepEqual(q.a.map(Number),list,q.q);};
const computed=equals(q=>value(asked(q)));
/* 反例：前半に合い、後半に外れるのは正解だけ。理由の文も、どちらで外れているかと合わせる。 */
const counterexample=(read,first,second)=>q=>q.choices.forEach((choice,index)=>{
  const x=read(choice),fits=first(x),holds=second(x);
  assert.equal(fits&&!holds,index===0,`${q.q} ${choice}`);
  if(index)assert.equal(/合っていない|ではないよ。前半|入らないよ/.test(q.miss[index]),!fits,`${choice}: ${q.miss[index]}`);
});
const numberIn=choice=>Number(/＝(−?\d+)/.exec(choice)[1].replace('−','-'));
const numbersIn=text=>(text.match(/−?\d+(?:\.\d+)?/g)||[]).map(item=>Number(item.replace('−','-')));

const CHECK={
  mz1:[
    onlyFirst(choice=>value(choice)===-4+7),
    computed,computed,computed,
    onlyFirst(choice=>value(choice)===value('5−(−3)')),
    computed,
    equals(()=>[3+4,-8-2,-8+3-2+4]),
    q=>{const right=value('−4−(−6)＋1'),lines=[...q.q.matchAll(/[①②③] (.+)/g)].map(hit=>value(hit[1]));assert.equal(lines.length,3);assert.ok(lines.every(line=>line!==right) && new Set(lines).size===1);assert.equal(q.choices[0],'①の行');},
    equals(q=>{const [high,low]=numbersIn(q.q);return high-low;}),
    computed,
  ],
  mz2:[
    computed,computed,computed,
    q=>{onlyFirst(choice=>value(choice)===value('(−3)²'))(q);},
    computed,computed,computed,computed,
    equals(()=>[(-3)**2,2*(-3)**2,4*-3,value('2×(−3)²−4×(−3)')]),
    computed,
  ],
  mz3:[
    onlyFirst(choice=>near(value(choice),1/2)),
    equals(()=>[12/4,12*2/3,12/4+12*2/3]),
    onlyFirst((choice,q)=>near(value(choice),value(asked(q)))),
    onlyFirst((choice,q)=>near(value(choice),value(asked(q)))),
    computed,
    onlyFirst((choice,q)=>near(value(choice),value(asked(q)))),
    onlyFirst(choice=>sameLine(choice,'(10＋x)/5')),
    equals(()=>at('4x²＋2x',.5)),
    q=>{const [bottom,first,second,slope,rest]=q.a.map(Number);assert.equal(bottom,6);assert.deepEqual([first,second],[bottom/2,bottom/3]);SAMPLES.forEach(x=>assert.ok(near((slope*x+rest)/bottom,(x+1)/2+(x-2)/3)));},
    onlyFirst((choice,q)=>near(value(choice),value(asked(q)))),
  ],
  mz4:[
    onlyFirst(choice=>sameLine(choice,'4x＋3x')),
    onlyFirst(choice=>at(choice,0)!==0),
    q=>{const [a,b]=q.a.map(Number);SAMPLES.forEach(x=>assert.equal(a*x+b,at('7x−5−2x＋1',x)));},
    onlyFirst(choice=>sameLine(choice,'4(x−3)')),
    onlyFirst(choice=>sameLine(choice,'−2(x−5)')),
    equals(()=>at('2x²',3)),
    equals(()=>at('5−3x',-2)),
    equals(()=>[at('x²',-3),at('4x',-3),at('x²＋4x−1',-3)]),
    onlyFirst(choice=>[1,2,5].every(x=>near(at(choice.replace('（円）',''),x),Array(x).fill(120).reduce((a,b)=>a+b,0)+150))),
    onlyFirst((choice,q)=>sameLine(choice,asked(q))),
  ],
  mz5:[
    equals(q=>root(q.q)),
    onlyFirst(choice=>near(value(choice.slice(2)),root('5x＝−20'))),
    equals(q=>root(q.q)),
    onlyFirst(choice=>roots(choice).includes(root('3x−5＝10'))),
    equals(()=>[10+5,root('3x−5＝10'),3*root('3x−5＝10')-5]),
    equals(q=>root(q.q)),
    equals(q=>[7-3,8+4,root(q.q)]),
    equals(q=>root(q.q)),
    onlyFirst(choice=>SAMPLES.every(x=>near(2*x+at(choice.slice(2),x),6))),
    equals(q=>root(q.q)),
  ],
  mz6:[
    q=>{const [x,y]=q.maDiagram.points[0];onlyFirst(choice=>numbersIn(choice).join()===[x,y].join())(q);},
    equals(()=>at('3x−2',4)),
    equals(()=>at('−2x＋5',-3)),
    onlyFirst(choice=>numbersIn(choice).join()===[0,at('2x−3',0)].join()),
    q=>{const f=x=>q.maDiagram.curves[0].b*x+q.maDiagram.curves[0].c,move=f(1)-f(0);onlyFirst(choice=>choice===`${Math.abs(move)}${move<0?'下':'上'}がる`)(q);},
    equals(q=>{const {b,c}=q.maDiagram.curves[0];assert.deepEqual(q.maDiagram.points.map(([x,y])=>b*x+c===y),[true,true]);return [b,c];}),
    equals(q=>{const [,x1,y1,x2,y2]=numbersIn(q.q);return (y2-y1)/(x2-x1);}),
    equals(()=>[3*2,range(-20,20).find(b=>3*2+b===4)]),
    equals(()=>root('2x−6＝0')),
    equals(()=>{const all=range(0,300).map(step=>-2*(1+step/100)+3);return [Math.max(...all),Math.min(...all)];}),
  ],
  mz7:[
    q=>{assert.equal(value(q.choices[0]),range(1,20).find(n=>n*n===16));},
    q=>{const low=range(1,10).filter(n=>n*n<10).at(-1);assert.equal(q.choices[0],`${low}と${low+1}のあいだ`);},
    onlyFirst(choice=>near(value(choice),Math.sqrt(18))),
    q=>{const pts=q.maDiagram.pts,corner=rightCorner(pts),side=Object.keys(pts).filter(name=>name!==corner);assert.equal(q.choices[0],'辺'+side.join(''));
      const longest=['AB','BC','CA'].sort((a,b)=>distance(pts[b[0]],pts[b[1]])-distance(pts[a[0]],pts[a[1]]))[0];assert.equal(q.choices[0],'辺'+longest);},
    equals(()=>[3*3+4*4,Math.hypot(3,4)]),
    equals(()=>range(1,10).find(n=>n*n+6*6===10*10)),
    onlyFirst(choice=>near(value(choice),Math.hypot(1,2))),
    onlyFirst(choice=>near(value(choice)**2+2**2,4**2)),
    onlyFirst(choice=>near(value(choice),1/Math.sqrt(3))),
    q=>{const {A,H,B}=q.maDiagram.pts,scale=distance(A,B)/2,height=distance(A,H)/scale,base=distance(B,H)/scale;assert.deepEqual(q.a.map(Number),[Math.round(base*100)/100,Math.round(height*height*100)/100]);},
  ],
  mz8:[
    onlyFirst(choice=>near(value(choice.replace('倍','')),12/8)),
    equals(()=>20*30/100),
    onlyFirst(choice=>{const [a,b]=choice.split('：').map(Number);return near(a/b,3/4);}),
    equals(()=>range(1,50).find(x=>near(x/12,2/3))),
    onlyFirst(choice=>near(value(choice.replace('倍','')),5/12)),
    q=>{const {D,E,F,A,B,C}=q.maDiagram.pts,scale=distance(A,B)/4;[[D,E],[E,F],[F,D]].map(([p,r])=>distance(p,r)/scale).forEach((length,index)=>assert.ok(near(length,[12,Number(q.a[1]),Number(q.a[2])][index])));assert.equal(Number(q.a[0]),distance(D,E)/distance(A,B));assert.ok(near(distance(B,C)/scale,3));},
    equals(()=>range(1,100).find(h=>near(h/250,8/100))),
    equals(()=>range(1,100).find(h=>near(h/15,.8))),
    equals(()=>range(1,100).find(long=>near(6/long,.5))),
    equals(()=>[12/3,range(1,100).find(h=>near(h/12,2/3))]),
  ],
  m2z1:[
    q=>q.choices.forEach((choice,index)=>{const sunny=choice.startsWith('晴れ'),outside=choice.includes('外で');assert.equal(sunny&&!outside,index===0,choice);}),
    counterexample(numberIn,x=>x>2,x=>x>6),
    counterexample(numberIn,x=>x*x===9,x=>x===3),
    counterexample(numberIn,n=>n%3===0,n=>n%6===0),
    equals(()=>range(1,100).find(n=>n%4===0 && n%8!==0)),
    counterexample(numberIn,x=>x<2,x=>x*x<4),
    counterexample(numbersIn,([x,y])=>(x+y)%2===0,([x,y])=>x%2===0 && y%2===0),
    q=>{q.choices.forEach(choice=>assert.equal(numbersIn(choice).reduce((a,b)=>a+b,0),180,choice));counterexample(numbersIn,angles=>new Set(angles).size<3,angles=>new Set(angles).size===1)(q);},
    q=>q.choices.forEach((choice,index)=>{const pair=numbersIn(choice).slice(-2);const real=choice.startsWith('偽') && pair[0]>pair[1] && !(pair[0]**2>pair[1]**2);assert.equal(real,index===0,choice);}),
    q=>{const rules={'n が6の倍数 ならば n は3の倍数':[n=>n%6===0,n=>n%3===0],'n が3の倍数 ならば n は6の倍数':[n=>n%3===0,n=>n%6===0],'x＞1 ならば x＞3':[x=>x>1,x=>x>3],'x²＝1 ならば x＝1':[x=>x*x===1,x=>x===1]};
      onlyFirst(choice=>{const [first,second]=rules[choice];return !range(-60,60).some(x=>first(x)&&!second(x));})(q);
      q.choices.slice(1).forEach((choice,index)=>{const [first,second]=rules[choice],x=numbersIn(q.miss[index+1])[0];assert.ok(first(x)&&!second(x),`${choice} の反例 ${x}`);});},
  ],
};

test('9単元とも、まなぶ3枚と10問がそろい、章のはじめに出てくる',()=>{
  assert.deepEqual(UNITS.map(unit=>unit.id),['mz1','mz2','mz3','mz4','mz5','mz6','mz7','mz8','m2z1']);
  for(const unit of UNITS){
    assert.equal(unit.questions.length,10,unit.id);
    assert.deepEqual(unit.lesson.map(card=>card.kind),['イメージ','やり方','まちがえやすい所'],unit.id);
    assert.ok(unit.lesson.every(card=>card.checkpoint?.q && card.checkpoint.a),unit.id);
  }
  const first=id=>MATH1_CHAPTERS.find(chapter=>chapter.id===id).sections[0].sids;
  assert.deepEqual(first('expressions'),['mz1','mz2','mz3','mz4','mz5']);
  assert.deepEqual(first('quadratics'),['mz6']);
  assert.deepEqual(first('trigonometry'),['mz7','mz8','tr1']);
});

for(const unit of UNITS)test(`${unit.id} ${unit.title}：計算し直した答えと同じ`,()=>{
  assert.equal(CHECK[unit.id]?.length,10);
  unit.questions.forEach((q,index)=>CHECK[unit.id][index](q));
});

test('まちがいの選択肢・入力には、それぞれ理由があり、正解の値は入っていない',()=>{
  for(const unit of UNITS)unit.questions.forEach((q,index)=>{
    const key=`${unit.id}-${index}`;
    assert.ok(q.sol.length>=2 && q.sol.length<=5 && q.hint && q.exp,key);
    if(q.type==='yon'){
      assert.equal(q.a,0,key);assert.equal(new Set(q.choices).size,4,key);
      assert.ok(q.miss[0]===null && q.miss.slice(1).every(Boolean),key);
      assert.equal(new Set(q.miss.slice(1)).size,3,`${key} の理由が同じ文`);
    }else for(const typed of Object.keys(q.miss)){
      const [place,entered]=q.type==='fill'?[Number(typed.split(':')[0]),typed.split(':')[1]]:[0,typed];
      assert.ok(q.a[place]!==undefined && Number(entered)!==Number(q.a[place]),`${key} ${typed}`);
    }
  });
});

test('図は全部描け、書きこんだ長さは、測った長さと同じ割合になっている',()=>{
  let measured=0;
  for(const unit of UNITS)for(const [where,figure] of [...unit.questions.flatMap((q,index)=>[[`${unit.id}-${index}`,q.maDiagram],[`${unit.id}-${index}`,q.after]]),...unit.lesson.map(card=>[unit.id,card.figure])]){
    if(!figure)continue;
    assert.ok(isFigure(figure) && figure.alt,where);
    assert.doesNotMatch(figureHtml(figure),/NaN|undefined|Infinity/,where);
    if(figure.kind==='walk'){
      const line=range(...figure.x);
      let place=figure.start;assert.ok(line.includes(place),where);
      for(const move of figure.moves){place+=move;assert.ok(line.includes(place),where);}
      const stop=/(−?\d+)に着く/.exec(figure.alt);
      if(stop)assert.equal(Number(stop[1].replace('−','-')),place,where);
    }
    if(figure.kind==='graph')for(const [x,y,name] of figure.points||[]){
      if(figure.curves)assert.ok(figure.curves.some(({a=0,b=0,c=0})=>near(a*x*x+b*x+c,y)),`${where} (${x}, ${y})`);
      if(name?.startsWith('('))assert.deepEqual(numbersIn(name),[x,y],where);
    }
    if(figure.kind==='geo'){
      const scales=(figure.labels||[]).flatMap(([a,b,label])=>{const length=evaluate(label.replace('影 ',''));return length===null?[]:[distance(figure.pts[a],figure.pts[b])/length];});
      scales.forEach(scale=>assert.ok(Math.abs(scale/scales[0]-1)<.02,`${where} の長さの割合 ${scales}`));
      measured+=scales.length;
    }
  }
  assert.ok(measured>=20,`測った辺は ${measured} 本`);
});
