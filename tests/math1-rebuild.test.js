/* 数学Ⅰの追加単元（mr・md）の正答を、問題文の数値から計算し直して確かめる。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, MATH1_CHAPTERS } from '../_site/js/content.js';
import { isAnyAnswerMatch } from '../_site/js/answers.js';

const q=key=>{const [sid,index]=key.split('-');return QUESTIONS[sid].data[index];};
/* 「2x²−3x＋1」のような式を、値を入れて計算できる形にする。 */
function compile(source){
  let s=source.replace(/[＋]/g,'+').replace(/[−]/g,'-').replace(/×/g,'*').replace(/ /g,'').replace(/\{/g,'(').replace(/\}/g,')');
  s=s.replace(/√(\d+)/g,'R($1)').replace(/²/g,'**2').replace(/³/g,'**3').replace(/⁴/g,'**4');
  s=s.replace(/([0-9a-z)])(?=[a-zR(])/g,(m,left,at)=>s[at-1]==='R'||left==='R'?m:left+'*');
  s=s.replace(/(^|[(+\-*/])-(?=[0-9a-zR(])/g,'$1(0-1)*');
  return new Function('x','y','a','b','c','R','return '+s);
}
const points=[[1.3,-.7,2.1,-1.9,.6],[-2.4,1.1,-.8,3.2,-1.5],[3.7,2.9,1.6,.4,2.2]];
const same=(one,two)=>{const f=compile(one),g=compile(two);return points.every(p=>Math.abs(f(...p,Math.sqrt)-g(...p,Math.sqrt))<1e-7*(1+Math.abs(f(...p,Math.sqrt))));};

test('式の問題：正答だけが、もとの式と同じ値になる',()=>{
  const items={
    'mr1-4':'−(x−5)','mr1-5':'3(2x−1)−2(x−4)','mr1-7':'1/2＋1/3','mr1-9':'(x＋3)/2−(x−1)/2',
    'mr3-0':'(a＋b)²','mr3-1':'(2x＋3)²','mr3-2':'(3x−2y)²','mr3-3':'(2x＋5)(2x−5)','mr3-5':'(a＋b＋c)²','mr3-7':'(x＋y＋3)(x＋y−3)',
    'mr4-0':'3x²＋7x＋2','mr4-1':'2x²＋5x＋2','mr4-2':'2x²−7x＋3','mr4-3':'3x²−x−2','mr4-5':'4x²−4x−3','mr4-7':'2x²＋5xy−3y²',
    'mr5-1':'9x²−16','mr5-2':'4x²＋12x＋9','mr5-8':'x³＋8',
    'mr6-2':'√12＋√27','mr6-3':'(√5＋√2)(√5−√2)','mr6-4':'(√3＋√2)²','mr6-5':'1/(√3−√2)','mr6-6':'4/(√5＋1)'
  };
  for(const [key,source] of Object.entries(items)){
    const item=q(key);
    assert.ok(item.q.includes(source)||key==='mr3-5',key+' の問題文に '+source+' がない');
    item.choices.forEach((choice,index)=>assert.equal(same(source,choice),index===item.a,key+'：'+choice));
  }
  // 途中で止めた式も値は等しいので、完成した形だけを正答にしている問題。
  for(const [key,source,unfinished] of [['mr5-0','2ax＋4ay',['2(ax＋2ay)','a(2x＋4y)']],['mr4-6','6x²＋9x−6',['(3x＋6)(2x−1)','3(2x²＋3x−2)']],['mr5-3','(x＋y)²＋5(x＋y)＋6',['(x＋y)(x＋y＋5)＋6']],['mr5-4','x⁴−5x²＋4',['(x²−1)(x²−4)']],['mr5-5','xy＋2x＋3y＋6',['x(y＋2)＋3(y＋2)']],['mr5-7','x²−y²＋2y−1',['(x＋y)(x−y)＋2y−1']]]){
    q(key).choices.forEach((choice,index)=>assert.equal(same(source,choice),index===q(key).a||unfinished.includes(choice),key+'：'+choice));
  }
  assert.ok(same('(3x＋1)(2x−5)','6x²−13x−5'));assert.ok(same('(x＋y＋2)²','x²＋y²＋4＋2xy＋4x＋4y'));assert.ok(same('(2x＋3)(3x−1)','6x²＋7x−3'));
  assert.ok(same('(x＋1)(x＋2)(x＋3)(x＋4)','x⁴＋10x³＋35x²＋50x＋24'));assert.ok(same('(x−1)(5x−2)','5x²−7x＋2'));assert.ok(same('(x−3)(x＋y＋1)','x²＋xy−2x−3y−3'));assert.ok(same('(x＋2)(3x−2)','3x²＋4x−4'));
});

const solve=(f,lo=-60,hi=60,step=.5)=>{const out=[];for(let x=lo;x<=hi;x+=step)if(Math.abs(f(x))<1e-9)out.push(x);return out;};
const ints=(ok,lo=-100,hi=100)=>{const out=[];for(let x=lo;x<=hi;x++)if(ok(x))out.push(x);return out;};
const extreme=(f,lo,hi,pick)=>{let best=f(lo);for(let x=lo;x<=hi+1e-9;x+=.001)best=pick(best,f(Math.min(x,hi)));return Math.round(best*1e6)/1e6;};
const mean=list=>list.reduce((sum,n)=>sum+n,0)/list.length;
const variance=list=>mean(list.map(n=>(n-mean(list))**2));
const median=list=>{const s=[...list].sort((a,b)=>a-b),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2;};
const quartiles=list=>{const s=[...list].sort((a,b)=>a-b),h=s.length>>1;return [median(s.slice(0,h)),median(s),median(s.slice(s.length%2?h+1:h))];};
const seven=[1,3,4,6,8,9,12];
const inverse=(rows,y)=>{ // 連立1次方程式（3元まで）を消去法で解く
  const m=rows.map((row,i)=>[...row,y[i]]);
  m.forEach((_,i)=>{const p=m.findIndex((row,j)=>j>=i&&Math.abs(row[i])>1e-9);[m[i],m[p]]=[m[p],m[i]];m[i]=m[i].map(v=>v/m[i][i]);m.forEach((row,j)=>{if(j!==i)m[j]=row.map((v,k)=>v-row[i]*m[i][k]);});});
  return m.map(row=>Math.round(row.at(-1)*1e9)/1e9);
};

test('数値の問題：別の方法で計算し直した答えと一致する',()=>{
  const items={
    'mr1-0':-3*-4,'mr1-1':-5+2,'mr1-2':-(4**2),'mr1-3':(-2)**3,'mr1-6':(-2)**2-3*-2,'mr1-8':4,
    'mr2-0':solve(x=>3*x-7-8),'mr2-1':solve(x=>5*x-3-2*x-9),'mr2-2':solve(x=>-2*x-6),'mr2-3':solve(x=>4*(x-2)-x-7),'mr2-4':solve(x=>x/3+1-5),'mr2-5':solve(x=>x/2-x/3-2),
    'mr2-6':inverse([[1,1],[1,-1]],[7,3]),'mr2-7':inverse([[2,1],[1,3]],[8,9]),'mr2-9':ints(x=>120*x+80*(10-x)===1000,0,10),
    'mr3-4':[6,-13,-5],'mr3-6':[4,4,4],'mr3-9':1*1+2*-1+3*1,'mr4-4':[3,1],'mr4-8':4,'mr5-9':98**2-2**2,
    'mr6-0':5,'mr6-1':Math.sqrt((-3)**2),'mr6-7':4**2-2,'mr6-8':[(Math.sqrt(3)+1)*(Math.sqrt(3)-1),(Math.sqrt(3)+1)**2+(Math.sqrt(3)-1)**2],'mr6-9':[2,(Math.sqrt(7)-2)*(Math.sqrt(7)+2)],
    'mr7-1':solve(x=>Math.abs(x-2)-5),'mr7-6':solve(x=>Math.abs(2*x-1)-7),'mr7-8':ints(x=>Math.abs(2*x+1)<=5).length,
    'mr8-6':Math.max(...ints(x=>3*x-2<x+7)),'mr8-7':Math.max(...ints(x=>150*x+50<=1000,0)),'mr8-8':Math.min(...ints(x=>10/(200+x)<=.04+1e-12,0)),
    'mr8-9':ints(x=>{const last=4*x+10-6*(x-1);return last>=1&&last<=5;},1),
    'mr10-0':solve(x=>x*x-7*x+10),'mr10-1':solve(x=>x*x-3*x),'mr10-5':9-4*2*4,'mr10-8':ints(k=>36-4*k===0),
    'mr11-2':(10-2)/(3-1)**2,'mr11-3':-12/4,'mr11-4':8/((0-1)*(0-4)),'mr11-6':inverse([[1,1],[4,1]],[3,9]),'mr11-7':inverse([[0,0,1],[1,1,1],[1,-1,1]],[1,4,0]),'mr11-9':(5+3)/4,
    'mr12-2':extreme(x=>x*(10-x),0,10,Math.max),'mr12-3':extreme(x=>x*(12-x),0,12,Math.max),'mr12-4':extreme(x=>x*x-4*x+1,0,3,Math.min),'mr12-5':extreme(x=>x*x-4*x+1,0,3,Math.max),'mr12-6':extreme(x=>x*x-4*x+1,3,5,Math.min),'mr12-7':extreme(x=>x*(16-2*x),0,8,Math.max),'mr12-8':[100*60,110*50],
    'md1-0':mean([4,7,5,9,10]),'md1-1':median([8,3,5,9,4]),'md1-2':median([2,9,4,7,6,3]),'md1-3':5,'md1-4':15,'md1-5':300,'md1-6':(70*4+80)/5,'md1-7':ints(x=>mean([6,8,x,10,7])===8),
    'md2-0':median(seven),'md2-1':quartiles(seven)[0],'md2-2':quartiles(seven)[2],'md2-3':quartiles(seven)[2]-quartiles(seven)[0],'md2-4':12-1,'md2-5':quartiles([2,4,5,7,8,10,11,15]),
    'md3-0':9-6,'md3-1':4-6,'md3-2':0,'md3-3':[mean([2,4,6]),variance([2,4,6])*3],'md3-4':variance([1,3,5,7]),'md3-5':Math.sqrt(16),'md3-6':variance([5,5,5,5]),'md3-7':[mean([2,4,4,6,9]),variance([2,4,4,6,9])],'md3-8':29-25,
    'md4-4':8/(2*5),'md4-5':-6/(Math.sqrt(9)*Math.sqrt(16)),'md4-6':[2+0+2,(4/3)/(Math.sqrt(2/3)*Math.sqrt(8/3))],
    'md5-0':18-10,'md5-1':[10-1.5*8,18+1.5*8],'md5-3':55,'md5-4':8,'md5-5':[61,12],'md5-6':5*2**2
  };
  for(const [key,expected] of Object.entries(items)){
    const item=q(key), list=[expected].flat();
    assert.ok(['suji','fill'].includes(item.type),key);
    assert.equal(item.a.length,list.length,key);
    list.forEach((value,index)=>assert.ok(Math.abs(Number(item.a[index])-value)<1e-6,key+'：'+item.a[index]+' と '+value));
    list.forEach((value,index)=>assert.ok(isAnyAnswerMatch(String(item.a[index]).replace('-','−'),item.a[index]),key+' は「−」で入力しても正解'));
  }
  // 数を入力する問題は、全部この表で確かめている。
  const typed=Object.keys(QUESTIONS).filter(sid=>/^m[rd]\d+$/.test(sid)).flatMap(sid=>QUESTIONS[sid].data.map((item,i)=>['suji','fill'].includes(item.type)?sid+'-'+i:'').filter(Boolean));
  assert.deepEqual(typed.filter(key=>!(key in items)),[]);
});

test('範囲を選ぶ問題：正答の範囲だけが、条件を満たす数と一致する',()=>{
  /* 「−3＜x＜5」「x≦−2、2≦x」を判定できる形にする。、は「または」。 */
  const range=text=>x=>text==='解なし'?false:text==='すべての数'?true:text.replaceAll('−','-').split('、').some(part=>{
    const tokens=part.match(/-?\d+(?:\.\d+)?|[xk]|[＜＞≦≧＝]/g).map(t=>/^[xk]$/.test(t)?x:/^-?\d/.test(t)?Number(t):t);
    const ok={'＜':(a,b)=>a<b,'＞':(a,b)=>a>b,'≦':(a,b)=>a<=b,'≧':(a,b)=>a>=b,'＝':(a,b)=>a===b};
    for(let i=1;i<tokens.length;i+=2)if(!ok[tokens[i]](tokens[i-1],tokens[i+1]))return false;
    return true;
  });
  const items={
    'mr7-2':x=>Math.abs(x)<3,'mr7-3':x=>Math.abs(x)>=2,'mr7-4':x=>Math.abs(x-1)<4,'mr7-5':x=>Math.abs(x+3)>2,
    'mr8-0':x=>-3*x>6,'mr8-1':x=>x>=5&&x<10,'mr8-2':x=>x>1&&x<=4,'mr8-3':x=>2*x-1>3&&x+4<=9,'mr8-4':x=>x>5&&x<2,'mr8-5':x=>x+1<3*x-5&&3*x-5<10,
    'mr10-9':k=>16-4*k>0,'mr12-1':x=>x>0&&10-x>0
  };
  const samples=Array.from({length:401},(_,i)=>-25+i/8);
  for(const [key,truth] of Object.entries(items))q(key).choices.forEach((choice,index)=>{
    const ok=range(choice);assert.equal(samples.every(x=>ok(x)===truth(x)),index===q(key).a,key+'：'+choice);
  });
  const root=(a,b,c)=>[1,-1].map(sign=>(-b+sign*Math.sqrt(b*b-4*a*c))/(2*a));
  root(1,-4,1).forEach((x,i)=>assert.ok(Math.abs(x-(2+[1,-1][i]*Math.sqrt(3)))<1e-9));
  root(1,3,1).forEach((x,i)=>assert.ok(Math.abs(x-(-3+[1,-1][i]*Math.sqrt(5))/2)<1e-9));
  assert.deepEqual(root(2,5,-3),[.5,-3]);
  const choose=(n,k)=>k?choose(n,k-1)*(n-k+1)/k:1;
  assert.equal(Math.round([16,17,18,19,20].reduce((sum,k)=>sum+choose(20,k),0)/2**20*1000)/10,.6,'20回中16回以上が表の確率');
});

test('追加した単元は10問ずつで、章の順番に入り、レッスンがある',()=>{
  const listed=MATH1_CHAPTERS.flatMap(chapter=>chapter.sections.flatMap(section=>section.sids));
  const added=[...Array.from({length:12},(_,i)=>'mr'+(i+1)),...Array.from({length:5},(_,i)=>'md'+(i+1))];
  for(const sid of added){assert.ok(listed.includes(sid),sid);assert.equal(QUESTIONS[sid].data.length,10);assert.equal(QUESTIONS[sid].lesson.length,3);assert.equal(QUESTIONS[sid].lessonMath,true);}
  for(const sid of listed)assert.equal(QUESTIONS[sid].lesson?.length,3,sid+' に「まなぶ」がない');
});
