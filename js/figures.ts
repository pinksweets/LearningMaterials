/* js/figures.ts — 問題と「まなぶ」に付ける、考えるための図。
   数えあげの樹形図・さいころの表・ベン図・箱・表・方眼の上のグラフ・数直線・箱ひげ図・帯と、長さや角度を書きこんだ図形を描く。
   描くのは data/ に書かれた内容だけで、答えの計算はしない。DOM・state に依存しない。 */
import { escapeHtml } from './utils.js';
import { richText } from './rich-text.js';

type Point = [number, number];
type Cell = [number, number];
export type TreeNode = [string, TreeNode[]?];
export interface GeoSpec {
  kind: 'geo';
  alt: string;
  pts?: Record<string, Point>;
  /* 名前を出さない点（線を引くためだけに使う）。 */
  mute?: string[];
  /* 線分。3つ目に 'dash'（点線）や 'bold'（注目する線）を書ける。 */
  lines?: [string, string, ('dash' | 'bold')?][];
  /* 線分の長さなどの文字。4つ目を -1 にすると反対側に書く。 */
  labels?: [string, string, string, number?][];
  /* 角。[腕, 頂点, 腕, 文字, 弧の半径]。 */
  angles?: [string, string, string, string?, number?][];
  rights?: [string, string, string][];
  ticks?: [string, string, number][];
  /* half は上半分だけの半円。 */
  circles?: { c: Point; r: number; dash?: boolean; half?: boolean }[];
  fills?: string[][];
  texts?: [number, number, string][];
  offset?: Record<string, Point>;
  note?: string;
}
/* 方眼の上のグラフ。x・y は見せる範囲（整数）。 */
export interface GraphSpec {
  kind: 'graph';
  alt: string;
  x: Cell;
  y: Cell;
  /* y＝ax²＋bx＋c。a を省けば直線。from〜to を書くと、その区間だけを描く。 */
  curves?: { a?: number; b?: number; c?: number; from?: number; to?: number; dash?: boolean; bold?: boolean }[];
  /* 点。[x, y, 文字, 文字の右へのずれ, 下へのずれ, 'open'（白丸）]。 */
  points?: [number, number, string?, number?, number?, 'open'?][];
  /* 点から両方の軸へ下ろす点線。 */
  drops?: Point[];
  /* たての点線（放物線の軸など）。 */
  axis?: number[];
  /* x軸の上で色をつける範囲。[左, 右, 左をふくむか, 右をふくむか]。null は、どこまでも続くという意味。 */
  spans?: [number | null, number | null, boolean?, boolean?][];
  texts?: [number, number, string][];
  note?: string;
}
/* 数直線。rows は [名前, 範囲の並び, 'answer'?] で上から順に重ねる。範囲は [左はし, 右はし, 左を含む, 右を含む]（null は「どこまでも」）。
   'answer' の行は、上の行がすべて重なった所として強く見せる。ticks は目もりに書く数（[位置, 文字] なら好きな文字）。 */
export interface RangesSpec {
  kind: 'ranges';
  alt: string;
  x: [number, number];
  ticks?: (number | [number, string])[];
  rows: [string, [number | null, number | null, boolean?, boolean?][], 'answer'?][];
  note?: string;
}
/* 箱ひげ図。values は 最小値・Q1・中央値・Q3・最大値。mark は色をつける範囲（値の組）。 */
export interface BoxSpec {
  kind: 'box';
  alt: string;
  values: [number, number, number, number, number];
  names?: boolean;
  mark?: [number, number];
  note?: string;
}
/* 数直線の上を歩く図。start から moves の分だけ、右（＋）・左（−）へ順に進む。 */
export interface WalkSpec {
  kind: 'walk';
  alt: string;
  x: [number, number];
  start: number;
  moves: number[];
  note?: string;
}
/* 長さをくらべる帯。rows は [名前, 区切りの並び]。区切りは [長さ, 文字, 'on'?]（'on' は色をつける）。 */
export interface BarsSpec {
  kind: 'bars';
  alt: string;
  rows: [string, [number, string?, 'on'?][]][];
  note?: string;
}
/* 時の線。今を0、左を過去、右を未来として−4〜4で書く。dots は「その時にすること」、span は「続いていること」、
   off は「もうしていない所」。at は [場所, 文字] の目印、label は形の上に出す言葉。 */
export interface TimeSpec {
  kind: 'time';
  alt: string;
  dots?: number[];
  span?: [number, number];
  off?: number[];
  at?: [number, string][];
  label?: string;
  note?: string;
}
export type FigureSpec = GeoSpec | GraphSpec | RangesSpec | BoxSpec | WalkSpec | BarsSpec | TimeSpec
  | { kind: 'tree'; alt: string; nodes: TreeNode[]; heads?: string[]; mark?: string[]; note?: string }
  | { kind: 'dice'; alt: string; value?: 'sum' | 'diff' | 'product'; mark?: Cell[]; note?: string }
  | { kind: 'venn'; alt: string; a: string; b: string; left?: string; both?: string; right?: string; out?: string; total?: string; shade?: ('left' | 'both' | 'right' | 'out')[]; note?: string }
  | { kind: 'slots'; alt: string; items: [string, string, string?][]; op?: string; note?: string }
  | { kind: 'table'; alt: string; head?: string[]; rows: string[][]; mark?: Cell[]; note?: string };

const INK='#243650', LINE='#344968', SOFT='#7287a6', MARK='#c2410c', FILL='#dbe7fb', PAPER='#f4f7fc';
const isPoint=(value: unknown): value is Point=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite);
const n=(value: number)=>String(Math.round(value*10)/10);
const text=(x: number,y: number,value: string,options: { size?: number; color?: string; weight?: number; anchor?: string }={})=>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="${options.anchor||'middle'}" font-size="${options.size||19}" fill="${options.color||INK}"${options.weight?` font-weight="${options.weight}"`:''} stroke="${PAPER}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${escapeHtml(value)}</text>`;
const svg=(width: number,height: number,alt: string,body: string,left=0,top=0)=>
  `<svg viewBox="${n(left)} ${n(top)} ${n(width)} ${n(height)}" style="max-width:${Math.round(width*.92)}px" role="img" aria-label="${escapeHtml(alt)}">${body}</svg>`;

/* 文字の幅の半分（およそ）。 */
const wide=(value: string,size: number)=>[...value].reduce((sum,char)=>sum+(/[\x20-\x7e°]/.test(char)?.56:1),0)*size/2;

function geo(spec: GeoSpec){
  const pts=new Map(Object.entries(spec.pts||{}).filter((entry): entry is [string, Point]=>isPoint(entry[1])));
  if(!pts.size && !spec.circles?.length)return '';
  const all=[...pts.values(),...(spec.circles||[]).map(circle=>circle.c)];
  const center: Point=[all.reduce((sum,p)=>sum+p[0],0)/all.length,all.reduce((sum,p)=>sum+p[1],0)/all.length];
  const at=(name: string)=>pts.get(name);
  const unit=(from: Point,to: Point): Point=>{const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy)||1;return [dx/length,dy/length];};
  let out='', left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
  // 描いた範囲に合わせて、まわりの余白を切りつめる。
  const cover=(x0: number,y0: number,x1: number,y1: number)=>{left=Math.min(left,x0);top=Math.min(top,y0);right=Math.max(right,x1);bottom=Math.max(bottom,y1);};
  const put=(x: number,y: number,value: string,options: Parameters<typeof text>[3]={})=>{
    const size=options.size||19,half=wide(value,size);
    cover(x-half,y-size*.85,x+half,y+size*.25);
    out+=text(x,y,value,options);
  };
  pts.forEach(p=>cover(p[0],p[1],p[0],p[1]));
  (spec.fills||[]).forEach(names=>{const list=names.map(at);if(list.every(Boolean))out+=`<path d="M${list.map(p=>p.map(n).join(' ')).join(' L')} Z" fill="${FILL}"/>`;});
  (spec.circles||[]).forEach(circle=>{
    const shape=circle.half?`path d="M${n(circle.c[0]-circle.r)} ${n(circle.c[1])} A${n(circle.r)} ${n(circle.r)} 0 0 1 ${n(circle.c[0]+circle.r)} ${n(circle.c[1])}"`:`circle cx="${n(circle.c[0])}" cy="${n(circle.c[1])}" r="${n(circle.r)}"`;
    cover(circle.c[0]-circle.r,circle.c[1]-circle.r,circle.c[0]+circle.r,circle.c[1]+(circle.half?0:circle.r));
    out+=`<${shape} fill="none" stroke="${SOFT}" stroke-width="2.2"${circle.dash?' stroke-dasharray="6 5"':''}/>`;
  });
  (spec.lines||[]).forEach(([a,b,style])=>{
    const p=at(a),q=at(b);
    if(p&&q)out+=`<path d="M${p.map(n).join(' ')} L${q.map(n).join(' ')}" fill="none" stroke="${style==='bold'?MARK:style==='dash'?SOFT:LINE}" stroke-width="${style==='bold'?4:2.5}"${style==='dash'?' stroke-dasharray="6 5"':''} stroke-linecap="round"/>`;
  });
  (spec.ticks||[]).forEach(([a,b,count])=>{
    const p=at(a),q=at(b);
    if(!p||!q)return;
    const u=unit(p,q),mid: Point=[(p[0]+q[0])/2,(p[1]+q[1])/2];
    for(let i=0;i<count;i++){
      const shift=(i-(count-1)/2)*6,cx=mid[0]+u[0]*shift,cy=mid[1]+u[1]*shift;
      out+=`<path d="M${n(cx-u[1]*7)} ${n(cy+u[0]*7)} L${n(cx+u[1]*7)} ${n(cy-u[0]*7)}" stroke="${MARK}" stroke-width="2.4"/>`;
    }
  });
  (spec.rights||[]).forEach(([a,v,b])=>{
    const p=at(a),q=at(v),r=at(b);
    if(!p||!q||!r)return;
    const u=unit(q,p),w=unit(q,r),s=13;
    out+=`<path d="M${n(q[0]+u[0]*s)} ${n(q[1]+u[1]*s)} L${n(q[0]+(u[0]+w[0])*s)} ${n(q[1]+(u[1]+w[1])*s)} L${n(q[0]+w[0]*s)} ${n(q[1]+w[1]*s)}" fill="none" stroke="${MARK}" stroke-width="2"/>`;
  });
  (spec.angles||[]).forEach(([a,v,b,label,radius])=>{
    const p=at(a),q=at(v),r=at(b);
    if(!p||!q||!r)return;
    const u=unit(q,p),w=unit(q,r),size=radius||26;
    const cross=u[0]*w[1]-u[1]*w[0];
    out+=`<path d="M${n(q[0]+u[0]*size)} ${n(q[1]+u[1]*size)} A${size} ${size} 0 0 ${cross>0?1:0} ${n(q[0]+w[0]*size)} ${n(q[1]+w[1]*size)}" fill="none" stroke="${MARK}" stroke-width="2.2"/>`;
    if(label){
      const middle=unit([0,0],[u[0]+w[0],u[1]+w[1]]),angle=Math.acos(Math.max(-1,Math.min(1,u[0]*w[0]+u[1]*w[1])));
      const away=size+(angle<.6?26:17);
      put(q[0]+middle[0]*away,q[1]+middle[1]*away+6,label,{size:16,color:MARK,weight:700});
    }
  });
  (spec.labels||[]).forEach(([a,b,label,side])=>{
    const p=at(a),q=at(b);
    if(!p||!q)return;
    const u=unit(p,q),mid: Point=[(p[0]+q[0])/2,(p[1]+q[1])/2];
    let normal: Point=[-u[1],u[0]];
    if((mid[0]-center[0])*normal[0]+(mid[1]-center[1])*normal[1]<0)normal=[-normal[0],-normal[1]];
    // 横に長い文字は、線にかからないところまで離す。
    const gap=(side===-1?-1:1)*Math.max(17,Math.abs(normal[0])*(wide(label,18)+7));
    put(mid[0]+normal[0]*gap,mid[1]+normal[1]*gap+6,label,{size:18,weight:700});
  });
  pts.forEach((p,name)=>{
    if(spec.mute?.includes(name))return;
    const direction=unit(center,p),offset=spec.offset?.[name]||[direction[0]*17,direction[1]*17];
    out+=`<circle cx="${n(p[0])}" cy="${n(p[1])}" r="3.2" fill="${INK}"/>`;
    put(p[0]+offset[0],p[1]+offset[1]+6,name);
  });
  (spec.texts||[]).forEach(([x,y,value])=>put(x,y,value,{size:17,color:MARK,weight:700}));
  return svg(right-left+20,bottom-top+20,spec.alt,out,left-10,top-10);
}

function tree(spec: Extract<FigureSpec, { kind: 'tree' }>){
  const depthOf=(nodes: TreeNode[]): number=>1+Math.max(0,...nodes.map(node=>node[1]?.length?depthOf(node[1]):0));
  const depth=depthOf(spec.nodes),step=Math.min(140,430/depth),rowHeight=27,top=spec.heads?40:16;
  const marks=new Set(spec.mark||[]);
  let row=0,out='';
  // 葉から順に高さを決め、枝は子のまん中に置く。
  const walk=(nodes: TreeNode[],level: number,path: string): number[]=>nodes.map(([label,children])=>{
    const here=path?path+'-'+label:label,x=34+level*step;
    const inner=children?.length?walk(children,level+1,here):[];
    const y=inner.length?(inner[0]+inner[inner.length-1])/2:top+rowHeight*(row++)+rowHeight/2;
    inner.forEach((childY,index)=>{
      const on=marks.has(here+'-'+children[index][0]) || [...marks].some(mark=>mark.startsWith(here+'-'+children[index][0]+'-'));
      out+=`<path d="M${n(x+17)} ${n(y)} L${n(x+step-17)} ${n(childY)}" stroke="${on?MARK:SOFT}" stroke-width="${on?2.6:1.6}" fill="none"/>`;
    });
    const hit=marks.has(here);
    out+=text(x,y+6,label,{size:18,weight:hit?800:500,color:hit?MARK:INK})+(hit&&!inner.length?text(x+26,y+6,'○',{size:17,color:MARK,weight:700}):'');
    return y;
  });
  walk(spec.nodes,0,'');
  (spec.heads||[]).forEach((head,index)=>{out+=text(34+index*step,22,head,{size:14,color:SOFT});});
  return svg(34+(depth-1)*step+60,top+rowHeight*row+10,spec.alt,out);
}

function dice(spec: Extract<FigureSpec, { kind: 'dice' }>){
  const marks=new Set((spec.mark||[]).map(cell=>cell.join('-'))),size=40,left=62,top=48;
  const value=(a: number,b: number)=>spec.value==='sum'?a+b:spec.value==='diff'?Math.abs(a-b):spec.value==='product'?a*b:'';
  let out=text(left+size*3,18,'2個目の目',{size:14,color:SOFT})+text(2,top-9,'1個目',{size:13,color:SOFT,anchor:'start'});
  for(let a=1;a<=6;a++){
    out+=text(left-13,top+size*(a-.5)+6,String(a),{size:17,weight:700})+text(left+size*(a-.5),top-9,String(a),{size:17,weight:700});
    for(let b=1;b<=6;b++){
      const hit=marks.has(a+'-'+b),x=left+size*(b-1),y=top+size*(a-1);
      out+=`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${hit?'#ffd9b8':'#fff'}" stroke="${SOFT}" stroke-width="1"/>`;
      const label=spec.value?String(value(a,b)):hit?'○':'';
      if(label)out+=`<text x="${x+size/2}" y="${y+size/2+6}" text-anchor="middle" font-size="16" fill="${hit?MARK:INK}"${hit?' font-weight="800"':''}>${label}</text>`;
    }
  }
  return svg(left+size*6+14,top+size*6+12,spec.alt,out);
}

function venn(spec: Extract<FigureSpec, { kind: 'venn' }>){
  const shade=new Set(spec.shade||[]),left='M250 74 A95 95 0 1 0 250 226 A95 95 0 0 1 250 74 Z',right='M250 74 A95 95 0 1 1 250 226 A95 95 0 0 0 250 74 Z',both='M250 74 A95 95 0 0 1 250 226 A95 95 0 0 1 250 74 Z';
  const region=(on: boolean,path: string)=>`<path d="${path}" fill="${on?'#ffd9b8':'#fff'}"/>`;
  return svg(500,290,spec.alt,`<rect x="14" y="14" width="472" height="262" rx="12" fill="${shade.has('out')?'#ffd9b8':'#fff'}" stroke="${SOFT}" stroke-width="2"/>`+
    region(shade.has('left'),left)+region(shade.has('right'),right)+region(shade.has('both'),both)+
    `<circle cx="193" cy="150" r="95" fill="none" stroke="${LINE}" stroke-width="2.5"/><circle cx="307" cy="150" r="95" fill="none" stroke="${LINE}" stroke-width="2.5"/>`+
    text(130,46,spec.a,{size:17,weight:700})+text(370,46,spec.b,{size:17,weight:700})+
    text(150,158,spec.left||'',{size:22})+text(250,158,spec.both||'',{size:22})+text(350,158,spec.right||'',{size:22})+
    text(452,262,spec.out||'',{size:20,anchor:'end'})+text(28,262,spec.total||'',{size:16,anchor:'start',color:SOFT}));
}

function slots(spec: Extract<FigureSpec, { kind: 'slots' }>){
  // 1けたや1語だけの箱は、画面がせまくても横1列のまま並べる（折り返すと順番が読みにくい）。
  const tight=spec.items.every(([top,main,under])=>[top,main,under||''].every(value=>value.length<=5));
  return `<div class="figSlots${tight?' tight':''}" role="img" aria-label="${escapeHtml(spec.alt)}">${spec.items.map(([top,main,under],index)=>
    (index&&spec.op?`<i>${escapeHtml(spec.op)}</i>`:'')+`<span><small>${escapeHtml(top)}</small><b>${escapeHtml(main)}</b>${under?`<small>${escapeHtml(under)}</small>`:''}</span>`).join('')}</div>`;
}

function table(spec: Extract<FigureSpec, { kind: 'table' }>){
  const marks=new Set((spec.mark||[]).map(cell=>cell.join('-')));
  return `<table class="figTable" aria-label="${escapeHtml(spec.alt)}">${spec.head?`<thead><tr>${spec.head.map(cell=>`<th scope="col">${richText(cell)}</th>`).join('')}</tr></thead>`:''}<tbody>${spec.rows.map((row,r)=>
    `<tr>${row.map((cell,c)=>c===0&&spec.head?`<th scope="row">${richText(cell)}</th>`:`<td${marks.has(r+'-'+c)?' class="on"':''}>${richText(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function graph(spec: GraphSpec){
  const [x0,x1]=spec.x,[y0,y1]=spec.y,unit=Math.min(38,360/(x1-x0),300/(y1-y0));
  // ふつうは縦横を同じ目もりで描く。たてに長い放物線だけは、縦をちぢめて見やすくする。
  const ux=Math.max(unit,Math.min(38,240/(x1-x0))),uy=unit,X=(x: number)=>(x-x0)*ux,Y=(y: number)=>(y1-y)*uy;
  const every=(size: number)=>[1,2,5,10,20,50].find(step=>step*size>=24)||100,stepX=every(ux),stepY=every(uy);
  const width=X(x1),height=Y(y0),inX=(x: number)=>x>=x0&&x<=x1,inY=(y: number)=>y>=y0&&y<=y1,label=(value: number)=>String(value).replace('-','−');
  let out='',names='';
  for(let x=Math.ceil(x0/stepX)*stepX;x<=x1;x+=stepX)out+=`<path d="M${n(X(x))} 0V${n(height)}" stroke="#d3dcea" stroke-width="1"/>`;
  for(let y=Math.ceil(y0/stepY)*stepY;y<=y1;y+=stepY)out+=`<path d="M0 ${n(Y(y))}H${n(width)}" stroke="#d3dcea" stroke-width="1"/>`;
  const originX=inX(0)?X(0):0,originY=inY(0)?Y(0):height;
  out+=`<path d="M-4 ${n(originY)}H${n(width+8)}M${n(originX)} ${n(height+4)}V-8" stroke="${SOFT}" stroke-width="2" fill="none"/>`;
  // 目もりの数は、線にかくれないように最後に重ねる。
  names+=text(width+17,originY+6,'x',{size:16,color:SOFT})+text(originX,-13,'y',{size:16,color:SOFT});
  for(let x=Math.ceil(x0/stepX)*stepX;x<=x1;x+=stepX)if(x)names+=text(X(x),originY+17,label(x),{size:13,color:SOFT});
  for(let y=Math.ceil(y0/stepY)*stepY;y<=y1;y+=stepY)if(y)names+=text(originX-7,Y(y)+5,label(y),{size:13,color:SOFT,anchor:'end'});
  if(inX(0)&&inY(0))names+=text(originX-7,originY+17,'0',{size:13,color:SOFT,anchor:'end'});
  (spec.axis||[]).forEach(x=>{out+=`<path d="M${n(X(x))} 0V${n(height)}" stroke="${MARK}" stroke-width="2" stroke-dasharray="6 5"/>`;});
  (spec.drops||[]).forEach(([x,y])=>{out+=`<path d="M${n(X(x))} ${n(originY)}V${n(Y(y))}H${n(originX)}" fill="none" stroke="${MARK}" stroke-width="1.8" stroke-dasharray="4 4"/>`;});
  (spec.spans||[]).forEach(([from,to,left,right])=>{
    const a=from===null?0:X(from),b=to===null?width:X(to);
    out+=`<path d="M${n(a)} ${n(originY)}H${n(b)}" stroke="#f59e0b" stroke-width="7" stroke-linecap="${from===null||to===null?'butt':'round'}" opacity=".75"/>`;
    [[from,left],[to,right]].forEach(([value,closed])=>{if(value!==null)out+=`<circle cx="${n(X(Number(value)))}" cy="${n(originY)}" r="6" fill="${closed?MARK:'#fff'}" stroke="${MARK}" stroke-width="2.4"/>`;});
  });
  (spec.curves||[]).forEach(({a=0,b=0,c=0,from=x0,to=x1,dash,bold})=>{
    const f=(x: number)=>a*x*x+b*x+c,count=a?160:1;
    let path='',pen=false;
    // 枠からはみ出す所は、枠のふちで切る。
    for(let i=0;i<count;i++){
      const p=from+(to-from)*i/count,q=from+(to-from)*(i+1)/count,s=f(p),t=f(q);
      const at=(edge: number)=>p+(q-p)*(edge-s)/(t-s),cuts=[p,q,...(s!==t?[at(y0),at(y1)]:[])].filter(x=>x>=p&&x<=q).sort((m,k)=>m-k);
      const inside=cuts.slice(1).map((end,index): Point=>[cuts[index],end]).filter(([m,k])=>k>m&&inY((s+(t-s)*((m+k)/2-p)/(q-p))));
      if(!inside.length){pen=false;continue;}
      inside.forEach(([m,k])=>{const at2=(x: number)=>s+(t-s)*(x-p)/(q-p);path+=(pen&&m===p?'':`M${n(X(m))} ${n(Y(at2(m)))}`)+`L${n(X(k))} ${n(Y(at2(k)))}`;pen=k===q;});
    }
    if(path)out+=`<path d="${path}" fill="none" stroke="${dash?SOFT:bold?MARK:'#1f6fd1'}" stroke-width="${bold?4:3}"${dash?' stroke-dasharray="6 5"':''} stroke-linejoin="round"/>`;
  });
  (spec.points||[]).forEach(([x,y,name,dx=10,dy=-10,open])=>{
    out+=`<circle cx="${n(X(x))}" cy="${n(Y(y))}" r="5" fill="${open?'#fff':MARK}" stroke="${MARK}" stroke-width="2.4"/>`;
    if(name)names+=text(X(x)+dx,Y(y)+dy+5,name,{size:15,weight:700,color:MARK,anchor:dx<0?'end':dx===0?'middle':'start'});
  });
  (spec.texts||[]).forEach(([x,y,value])=>{names+=text(X(x),Y(y)+5,value,{size:15,weight:700});});
  return svg(width+70,height+58,spec.alt,out+names,-40,-30);
}

function ranges(spec: RangesSpec){
  const left=74,width=390,row=46,[x0,x1]=spec.x,X=(x: number)=>left+(x-x0)/(x1-x0)*width,base=spec.rows.length*row+14;
  const ticks=(spec.ticks||[]).map((tick): [number, string]=>Array.isArray(tick)?tick:[tick,String(tick).replace('-','−')]);
  let out=`<path d="M${left-12} ${base}H${left+width+12}" stroke="${SOFT}" stroke-width="2"/>`+
    ticks.map(([x,label])=>`<path d="M${n(X(x))} 8V${base+5}" stroke="${SOFT}" stroke-width="1" stroke-dasharray="3 4"/>`+text(X(x),base+22,label,{size:15,color:INK})).join('');
  spec.rows.forEach(([name,spans,kind],index)=>{
    const y=index*row+34,strong=kind==='answer',color=strong?MARK:'#1f6fd1';
    out+=text(4,y+5,name,{size:15,weight:700,color,anchor:'start'});
    if(!spans.length)out+=text(left+width/2,y+5,'重なる所はない',{size:15,weight:700,color});
    spans.forEach(([from,to,closedLeft,closedRight])=>{
      const a=from===null?left-12:X(from),b=to===null?left+width+12:X(to);
      if(from!==to)out+=`<path d="M${n(a)} ${y}H${n(b)}" stroke="${color}" stroke-width="${strong?8:5}"/>`;
      // 「どこまでも続く」側は、矢印で見せる。
      if(from===null)out+=`<path d="M${left-22} ${y}l12 -8v16z" fill="${color}"/>`;
      if(to===null)out+=`<path d="M${left+width+22} ${y}l-12 -8v16z" fill="${color}"/>`;
      [[from,closedLeft],[to,closedRight]].forEach(([value,closed])=>{if(value!==null)out+=`<circle cx="${n(X(Number(value)))}" cy="${y}" r="6.5" fill="${closed?color:'#fff'}" stroke="${color}" stroke-width="2.6"/>`;});
    });
  });
  return svg(500,base+32,spec.alt,out);
}

function box(spec: BoxSpec){
  const [min,q1,q2,q3,max]=spec.values,X=(value: number)=>60+(value-min)/(max-min||1)*380,y=72,tall=26;
  let out='';
  if(spec.mark)out+=`<path d="M${n(X(spec.mark[0]))} ${y+tall+13}H${n(X(spec.mark[1]))}" stroke="#f59e0b" stroke-width="7"/>`;
  out+=`<path d="M${n(X(min))} ${y}H${n(X(q1))}M${n(X(q3))} ${y}H${n(X(max))}M${n(X(min))} ${y-13}V${y+13}M${n(X(max))} ${y-13}V${y+13}" stroke="${LINE}" stroke-width="2.6" fill="none"/>`+
    `<rect x="${n(X(q1))}" y="${y-tall}" width="${n(X(q3)-X(q1))}" height="${tall*2}" fill="${FILL}" stroke="${LINE}" stroke-width="2.6"/><path d="M${n(X(q2))} ${y-tall}V${y+tall}" stroke="${MARK}" stroke-width="4"/>`;
  // となりの文字と重ならないように、名前は上、値は下に書く。
  ['最小値','Q1','中央値','Q3','最大値'].forEach((name,index)=>{
    const x=X(spec.values[index]),color=index===2?MARK:INK;
    if(spec.names!==false)out+=text(x,index%2?y-tall-9:y-tall-(index===2?28:9),name,{size:14,color,weight:700});
    out+=text(x,y+tall+38,String(spec.values[index]).replace('-','−'),{size:16,color,weight:700});
  });
  return svg(500,150,spec.alt,out);
}

function walk(spec: WalkSpec){
  const [x0,x1]=spec.x,step=Math.min(34,440/(x1-x0)),X=(value: number)=>30+(value-x0)*step,base=36+spec.moves.length*34;
  const width=60+(x1-x0)*step,every=step>=22?1:5;
  let out=`<path d="M10 ${base}H${n(width-10)}" stroke="${SOFT}" stroke-width="2"/>`,at=spec.start,names='';
  for(let x=x0;x<=x1;x++)out+=`<path d="M${n(X(x))} ${base-(x===0?9:5)}V${base+(x===0?9:5)}" stroke="${x===0?LINE:SOFT}" stroke-width="${x===0?2.6:1.4}"/>`+(x%every?'':text(X(x),base+25,String(x).replace('-','−'),{size:14,color:x===0?INK:SOFT,weight:x===0?800:500}));
  spec.moves.forEach((move,index)=>{
    const from=X(at),to=X(at+move),top=base-34*(index+1),color=move<0?MARK:'#1f6fd1',side=move<0?1:-1;
    out+=`<path d="M${n(from)} ${base-(index?34*index:6)}V${top}H${n(to)}V${base-14}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/><path d="M${n(to)} ${base-5}l-6 -11h12z" fill="${color}"/>`;
    names+=text((from+to)/2,top-7,(move<0?'−':'＋')+Math.abs(move),{size:16,weight:800,color})+`<path d="M${n((from+to)/2-side*6)} ${top}l${side*11} -6v12z" fill="${color}"/>`;
    at+=move;
  });
  names+=`<circle cx="${n(X(spec.start))}" cy="${base}" r="6" fill="#fff" stroke="${LINE}" stroke-width="2.6"/><circle cx="${n(X(at))}" cy="${base}" r="6.5" fill="${MARK}"/>`;
  return svg(width,base+34,spec.alt,out+names);
}

function bars(spec: BarsSpec){
  const total=Math.max(...spec.rows.map(([,cells])=>cells.reduce((sum,cell)=>sum+cell[0],0))),left=Math.max(20,...spec.rows.map(([name])=>wide(name,15)*2+16)),unit=(480-left)/total;
  let out='';
  spec.rows.forEach(([name,cells],row)=>{
    const y=12+row*50;
    let x=left;
    out+=text(4,y+24,name,{size:15,weight:700,anchor:'start'});
    cells.forEach(([length,label='',on])=>{
      out+=`<rect x="${n(x)}" y="${y}" width="${n(length*unit)}" height="36" fill="${on?'#ffd9b8':'#fff'}" stroke="${on?MARK:LINE}" stroke-width="1.8"/>`+(label?`<text x="${n(x+length*unit/2)}" y="${y+24}" text-anchor="middle" font-size="16" font-weight="700" fill="${on?MARK:INK}">${escapeHtml(label)}</text>`:'');
      x+=length*unit;
    });
  });
  return svg(500,spec.rows.length*50+10,spec.alt,out);
}

function time(spec: TimeSpec){
  const y=64,X=(value: number)=>250+value*55,marks=spec.at||[],shape=[...(spec.dots||[]),...(spec.span||[])];
  let out=`<path d="M16 ${y}H476" stroke="${SOFT}" stroke-width="2.4"/><path d="M488 ${y}l-13 -7v14z" fill="${SOFT}"/>`+
    `<path d="M250 ${y-17}V${y+17}" stroke="${LINE}" stroke-width="2.6"/>`+text(250,y+38,'今',{size:18,weight:800})+text(34,y+38,'過去',{size:15,color:SOFT})+text(466,y+38,'未来',{size:15,color:SOFT});
  if(spec.span)out+=`<rect x="${n(X(spec.span[0]))}" y="${y-8}" width="${n(X(spec.span[1])-X(spec.span[0]))}" height="16" rx="8" fill="#ffd9b8" stroke="${MARK}" stroke-width="2.4"/>`;
  marks.forEach(([value,name])=>{out+=`<path d="M${n(X(value))} ${y-11}V${y+15}" stroke="${INK}" stroke-width="2"/>`+text(X(value),y+38,name,{size:16,weight:700});});
  (spec.dots||[]).forEach(value=>{out+=`<circle cx="${n(X(value))}" cy="${y}" r="8" fill="${MARK}"/>`;});
  (spec.off||[]).forEach(value=>{out+=`<path d="M${n(X(value)-9)} ${y-9}l18 18m0 -18l-18 18" stroke="${INK}" stroke-width="3.4"/>`;});
  if(spec.label)out+=text(shape.length?(X(Math.min(...shape))+X(Math.max(...shape)))/2:250,y-26,spec.label,{size:17,weight:800,color:MARK});
  return svg(500,112,spec.alt,out);
}

const KINDS={geo,graph,ranges,box,walk,bars,time,tree,dice,venn,slots,table};
export function isFigure(spec: unknown): spec is FigureSpec {
  return !!spec && typeof spec==='object' && Object.hasOwn(KINDS,(spec as FigureSpec).kind);
}
export function figureHtml(spec: unknown){
  if(!isFigure(spec))return '';
  const body=(KINDS[spec.kind] as (value: FigureSpec)=>string)(spec);
  return body?`<figure class="studyFigure" data-figure="${spec.kind}">${body}${spec.note?`<figcaption>${escapeHtml(spec.note)}</figcaption>`:''}</figure>`:'';
}
