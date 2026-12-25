/* js/figures.ts — 問題と「まなぶ」に付ける、考えるための図。
   数えあげの樹形図・さいころの表・ベン図・箱・表と、長さや角度を書きこんだ図形を描く。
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
export type FigureSpec = GeoSpec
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
    const size=options.size||19,half=[...value].reduce((sum,char)=>sum+(/[\x20-\x7e°]/.test(char)?.56:1),0)*size/2;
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
    const gap=(side===-1?-1:1)*17;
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

const KINDS={geo,tree,dice,venn,slots,table};
export function isFigure(spec: unknown): spec is FigureSpec {
  return !!spec && typeof spec==='object' && Object.hasOwn(KINDS,(spec as FigureSpec).kind);
}
export function figureHtml(spec: unknown){
  if(!isFigure(spec))return '';
  const body=(KINDS[spec.kind] as (value: FigureSpec)=>string)(spec);
  return body?`<figure class="studyFigure" data-figure="${spec.kind}">${body}${spec.note?`<figcaption>${escapeHtml(spec.note)}</figcaption>`:''}</figure>`:'';
}
