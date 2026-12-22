/* js/dungeon-scene.ts — 探究の迷宮の描画エンジン。
   canvas に、地形 → 人物 → 灯り → 光る粒 → 目印 の順で重ねる。ゲームの進行はここでは決めない。
   画面から canvas が外れると、描画の繰り返しも自動で止まる。 */
import { ART, drawArt, frameOf, loadArt } from './dungeon-art.js';
import { BAYER, LOOKS, bakeTerrain, canvasOf, hash, poolPixel, smooth } from './dungeon-terrain.js';
import { biomeIndex, isSeen, stairsOpen, tileAt, visibleCells } from './dungeon.js';
import type { Look, Terrain } from './dungeon-terrain.js';
import type { Run } from './dungeon.js';

export interface Scene { draw(context: CanvasRenderingContext2D,width: number,height: number,time: number,step: number,dpr: number): void }
export interface Particle { x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; size: number; color: string; glow?: boolean; sway?: number }
export const STAGE={canvas:null as HTMLCanvasElement | null,scene:null as Scene | null,frame:0,last:0,time:0};
export function reducedMotion(){return typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;}

/* ---------- 繰り返し ---------- */
export function mountScene(canvas: HTMLCanvasElement | null,scene: Scene){
  if(!canvas || typeof canvas.getContext!=='function' || typeof requestAnimationFrame!=='function')return false;
  const context=canvas.getContext('2d');
  if(!context)return false;
  STAGE.canvas=canvas;STAGE.scene=scene;STAGE.last=0;
  if(STAGE.frame)cancelAnimationFrame(STAGE.frame);
  STAGE.frame=0;
  const tick=(now: number)=>{
    STAGE.frame=0;
    if(!canvas.isConnected || STAGE.canvas!==canvas)return;
    const step=STAGE.last?Math.min(.05,(now-STAGE.last)/1000):0;
    STAGE.last=now;STAGE.time+=step;
    const dpr=Math.min(3,window.devicePixelRatio||1), width=Math.round(canvas.clientWidth*dpr), height=Math.round(canvas.clientHeight*dpr);
    if(width&&height){
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      context.setTransform(1,0,0,1,0,0);context.globalAlpha=1;context.globalCompositeOperation='source-over';context.imageSmoothingEnabled=false;
      STAGE.scene.draw(context,width,height,STAGE.time,step,dpr);
    }
    STAGE.frame=requestAnimationFrame(tick);
  };
  loadArt(()=>{if(STAGE.canvas===canvas&&!STAGE.frame)STAGE.frame=requestAnimationFrame(tick);});
  return true;
}

/* ---------- 部品 ---------- */
export const GLOWS=new Map<string, HTMLCanvasElement>();
/* 中心から外へ弱まる光。色ごとに一度だけ作る。 */
export function glow(color: string){
  if(!GLOWS.has(color)){
    const canvas=canvasOf(128,128), context=canvas.getContext('2d'), fade=context.createRadialGradient(64,64,0,64,64,64);
    [[0,1],[.18,.88],[.4,.56],[.62,.27],[.82,.08],[1,0]].forEach(([at,alpha])=>fade.addColorStop(at,color+Math.round(alpha*255).toString(16).padStart(2,'0')));
    context.fillStyle=fade;context.fillRect(0,0,128,128);
    GLOWS.set(color,canvas);
  }
  return GLOWS.get(color);
}
export function drawGlow(context: CanvasRenderingContext2D,color: string,x: number,y: number,radius: number,alpha: number){
  if(alpha<=0)return;
  context.globalAlpha=Math.min(1,alpha);context.drawImage(glow(color),x-radius,y-radius,radius*2,radius*2);context.globalAlpha=1;
}
/* 目に見える光の輪。ぼかさず、5段の明るさと網点で描いてドットの粗さをそろえる。 */
const HALOS=new Map<string, HTMLCanvasElement>();
export function drawHalo(context: CanvasRenderingContext2D,color: string,x: number,y: number,radius: number,alpha: number){
  const r=Math.max(3,Math.round(radius/2)*2), key=color+r;
  if(alpha<=0)return;
  if(!HALOS.has(key)){
    const canvas=canvasOf(r*2,r*2), ink=canvas.getContext('2d'), image=ink.createImageData(r*2,r*2), tone=parseInt(color.slice(1,7),16);
    for(let py=0;py<r*2;py++)for(let px=0;px<r*2;px++){
      const rate=1-Math.hypot(px+.5-r,py+.5-r)/r, level=Math.floor(rate*rate*5+(BAYER[(py&3)*4+(px&3)]+.5)/16*.8), i=(py*r*2+px)*4;
      if(rate<=0||level<=0)continue;
      image.data[i]=tone>>16;image.data[i+1]=tone>>8&255;image.data[i+2]=tone&255;image.data[i+3]=Math.min(5,level)*51;
    }
    ink.putImageData(image,0,0);HALOS.set(key,canvas);
  }
  context.globalAlpha=Math.min(1,alpha);context.drawImage(HALOS.get(key),Math.round(x)-r,Math.round(y)-r);context.globalAlpha=1;
}
/* なめらかに計算した灯りを、段階と網点に置きかえる。from は半分の粗さ、to は1ドット単位。 */
const LEVELS=11;
export function stepLight(from: CanvasRenderingContext2D,to: CanvasRenderingContext2D,image: ImageData,x0: number,y0: number,x1: number,y1: number){
  const W=image.width, H=image.height;
  x0=Math.max(0,x0&~1);y0=Math.max(0,y0&~1);x1=Math.min(W,x1);y1=Math.min(H,y1);
  if(x1<=x0||y1<=y0)return;
  const hx=x0>>1, hy=y0>>1, hw=Math.ceil((x1-x0)/2), hh=Math.ceil((y1-y0)/2), soft=from.getImageData(hx,hy,hw,hh).data, out=image.data;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(((y>>1)-hy)*hw+(x>>1)-hx)*4, o=(y*W+x)*4, r=soft[i], g=soft[i+1], b=soft[i+2], top=r>g?r>b?r:b:g>b?g:b;
    const level=Math.floor(top/255*LEVELS+.2+(BAYER[(y&3)*4+(x&3)]+.5)/16*.6), gain=top?level*255/LEVELS/top:0;
    out[o]=r*gain;out[o+1]=g*gain;out[o+2]=b*gain;out[o+3]=255;
  }
  to.putImageData(image,0,0,x0,y0,x1-x0,y1-y0);
}
/* 足もとの影。ドットの粗さをそろえるため、四角を3段重ねる。 */
export function drawShadow(context: CanvasRenderingContext2D,x: number,y: number,w: number,alpha=.38){
  context.fillStyle=`rgba(6,5,14,${alpha})`;
  context.fillRect(x-w/2+1,y-2,w-2,1);context.fillRect(x-w/2,y-1,w,1);context.fillRect(x-w/2+1,y,w-2,1);
}
export function drawParticles(context: CanvasRenderingContext2D,list: Particle[],step: number,glowing: boolean){
  for(const p of list){
    if(!!p.glow!==glowing)continue;
    p.age+=step;p.vy+=p.g*step;p.x+=(p.vx+(p.sway?Math.sin(p.age*2.4+p.sway)*4:0))*step;p.y+=p.vy*step;
    const rate=p.age/p.life;
    if(rate>=1)continue;
    context.globalAlpha=Math.max(0,p.sway?Math.sin(rate*Math.PI)*.8:1-rate*rate);
    context.fillStyle=p.color;
    const size=Math.max(1,Math.round(p.size*(p.sway?1:1-rate*.6)));
    context.fillRect(Math.round(p.x-size/2),Math.round(p.y-size/2),size,size);
  }
  context.globalAlpha=1;
}
export function prune(list: Particle[]){let n=0;for(const p of list)if(p.age<p.life)list[n++]=p;list.length=n;}
export function burst(list: Particle[],x: number,y: number,colors: string[],count: number,speed: number,options: Partial<Particle>={}){
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2, power=speed*(.35+Math.random()*.65);
    list.push({x,y,vx:Math.cos(angle)*power,vy:Math.sin(angle)*power*.8-speed*.25,g:90,life:.35+Math.random()*.4,age:0,size:1+Math.round(Math.random()*2),color:colors[i%colors.length],glow:true,...options});
  }
}
export const ease={out:(t: number)=>1-(1-t)**3,inOut:(t: number)=>t<.5?4*t**3:1-(-2*t+2)**3/2,back:(t: number)=>1+2.7*(t-1)**3+1.7*(t-1)**2};
export function clamp01(t: number){return Math.max(0,Math.min(1,t));}
/* 場面の切り替え：粗い四角の輪が閉じて、ひらく。 */
export function drawIris(context: CanvasRenderingContext2D,width: number,height: number,x: number,y: number,open: number,cell: number){
  if(open>=1)return;
  const radius=Math.hypot(Math.max(x,width-x),Math.max(y,height-y))*open, columns=Math.ceil(width/cell);
  context.fillStyle='#07060c';
  for(let row=0;row*cell<height;row++){
    const dy=(row+.5)*cell-y, half=radius>Math.abs(dy)?Math.sqrt(radius*radius-dy*dy):0;
    const left=Math.max(0,Math.round((x-half)/cell)), right=Math.min(columns,Math.round((x+half)/cell));
    if(half<=0){context.fillRect(0,row*cell,width,cell);continue;}
    if(left>0)context.fillRect(0,row*cell,left*cell,cell);
    if(right<columns)context.fillRect(right*cell,row*cell,width-right*cell,cell);
  }
}
/* 星空。遠い雲は一度だけ描き、星だけをまたたかせる。 */
export function makeSky(w: number,h: number,look: Look,seed: number){
  const canvas=canvasOf(w,h), context=canvas.getContext('2d'), image=context.createImageData(w,h), stars: { x: number; y: number; big: boolean; phase: number; color: string }[]=[];
  const tones=[0x08071a,0x0c0a24,0x110d30,0x17113d,0x1f164b,0x291c5a], bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const band=smooth(x*.02+y*.012,y*.026-x*.008,seed)*.62+smooth(x*.06,y*.07,seed+1)*.27+smooth(x*.17,y*.17,seed+2)*.11, dither=((bayer[(y&3)*4+(x&3)]+.5)/16-.5)*.1;
    const color=tones[Math.max(0,Math.min(5,Math.floor((band+dither-.24)*10)))], i=(y*w+x)*4;
    image.data[i]=color>>16;image.data[i+1]=color>>8&255;image.data[i+2]=color&255;image.data[i+3]=255;
    const star=hash(x,y,seed+3);
    if(star>.9965)stars.push({x,y,big:star>.9994,phase:star*9999,color:star>.9988?'#fff6d8':star>.9978?'#b8c4ff':'#8f8bd8'});
  }
  context.putImageData(image,0,0);
  return {canvas,stars};
}
export function drawSky(context: CanvasRenderingContext2D,sky: ReturnType<typeof makeSky>,dx: number,dy: number,time: number){
  context.drawImage(sky.canvas,dx,dy);
  for(const star of sky.stars){
    context.globalAlpha=.55+.45*Math.sin(time*1.3+star.phase);context.fillStyle=star.color;
    context.fillRect(star.x+dx,star.y+dy,1,1);
    if(star.big){context.globalAlpha*=.6;context.fillRect(star.x+dx-1,star.y+dy,3,1);context.fillRect(star.x+dx,star.y+dy-1,1,3);}
  }
  context.globalAlpha=1;
}

/* ---------- 迷宮の地図 ---------- */
interface Walker { x: number; y: number; fromX: number; fromY: number; toX: number; toY: number; start: number; span: number; flip: boolean; moved: number; alert: number; seen: boolean }
export const STEP_TIME=.145;
export class MapScene implements Scene {
  run: Run; look: Look; terrain: Terrain; hero: Walker; mobs=new Map<number, Walker>(); particles: Particle[]=[];
  now=0; zoom=4; camera={x:0,y:0}; origin={x:0,y:0}; onArrive: (()=>void) | null=null; target: { x: number; y: number; at: number } | null=null; hover: { x: number; y: number } | null=null;
  opened=0; closing: { at: number; done: ()=>void } | null=null; openAt=-1; bounce=0; calm=reducedMotion(); inset={left:0,right:0,top:0,bottom:0};
  private lit: Float32Array; private known: Float32Array; private visible: Uint8Array;
  private mask: HTMLCanvasElement; private tint: HTMLCanvasElement; private light: HTMLCanvasElement; private lightInk: CanvasRenderingContext2D; private stepped: HTMLCanvasElement; private steppedImage: ImageData; private lightKey=''; private pools: HTMLCanvasElement; private poolAt=-1;
  private sky: ReturnType<typeof makeSky> | null=null; private skyView: HTMLCanvasElement | null=null; private shown: HTMLCanvasElement | null=null; private moteAt=0;
  constructor(run: Run){
    const {map}=run, biome=biomeIndex(run.floor,run.base), cells=map.w*map.h;
    this.run=run;this.look=LOOKS[biome];
    const seed=[...map.tiles].reduce((sum,tile,index)=>(sum*31+(tile==='.'?index:7))>>>0,run.floor)%9973;
    const busy=new Set([...map.objs,...map.mobs,map.stairs].map(item=>item.x+','+item.y));
    this.terrain=bakeTerrain(map.w,map.h,(x,y)=>tileAt(map,x,y),this.look,seed,busy);
    this.lit=new Float32Array(cells);this.known=new Float32Array(cells);this.visible=visibleCells(run);
    for(let i=0;i<cells;i++){this.known[i]=map.seen[i]==='1'?1:0;this.lit[i]=this.visible[i]?1:0;}
    this.mask=canvasOf(map.w,map.h);this.tint=canvasOf(map.w,map.h);this.light=canvasOf(map.w*8,map.h*8);this.lightInk=this.light.getContext('2d',{willReadFrequently:true});this.stepped=canvasOf(map.w*16,map.h*16);this.steppedImage=this.stepped.getContext('2d').createImageData(map.w*16,map.h*16);this.pools=canvasOf(map.w*16,map.h*16);
    if(this.look.void<0){this.sky=makeSky(480,360,this.look,seed);this.shown=canvasOf(map.w*16,map.h*16);}
    this.hero=this.walker(run.x,run.y);
    this.camera={x:this.hero.x,y:this.hero.y};
    map.mobs.forEach(mob=>this.mobs.set(mob.id,{...this.walker(mob.x,mob.y),flip:mob.x>run.x,seen:isSeen(map,mob.x,mob.y)}));
    this.opened=stairsOpen(run)?1:0;
  }
  private walker(x: number,y: number): Walker {const px=x*16+8, py=y*16+10;return {x:px,y:py,fromX:px,fromY:py,toX:px,toY:py,start:0,span:0,flip:false,moved:-9,alert:-9,seen:false};}
  private send(who: Walker,x: number,y: number){
    const px=x*16+8, py=y*16+10;
    if(px===who.toX&&py===who.toY)return false;
    who.fromX=who.x;who.fromY=who.y;who.toX=px;who.toY=py;who.start=this.now;who.span=STEP_TIME;who.moved=this.now+STEP_TIME;
    if(px!==who.fromX)who.flip=px<who.fromX;
    return true;
  }
  /* ルール側で1歩進んだあとに呼ぶ。人物は新しいマスへ歩き、見える範囲が広がる。 */
  sync(){
    const {run}=this, {map}=run;
    if(this.send(this.hero,run.x,run.y)&&!this.calm&&Math.random()<.7)this.particles.push({x:this.hero.x,y:this.hero.y+1,vx:-Math.sign(this.hero.toX-this.hero.x)*6,vy:-5,g:4,life:.4,age:0,size:2,color:'#'+this.look.ground[3].toString(16).padStart(6,'0')});
    this.visible=visibleCells(run);
    for(const [id,walker] of this.mobs){
      const mob=map.mobs.find(item=>item.id===id);
      if(!mob){this.mobs.delete(id);continue;}
      this.send(walker,mob.x,mob.y);
      if(!walker.seen&&isSeen(map,mob.x,mob.y)){walker.seen=true;walker.alert=this.now;}
      if(Math.abs(mob.x-run.x)<=4)walker.flip=mob.x>run.x;
    }
  }
  /* 敵にぶつかる動き。終わったら done。 */
  strike(x: number,y: number,done: ()=>void){
    const dx=Math.sign(x*16+8-this.hero.toX), dy=Math.sign(y*16+10-this.hero.toY);
    if(dx)this.hero.flip=dx<0;
    this.target=null;this.bounce=this.now;this.lunge={dx,dy};
    this.close(done);
  }
  /* 宝箱・泉を使ったときの光。 */
  celebrate(type: string){burst(this.particles,this.hero.toX,this.hero.toY-8,type==='chest'?['#ffd35a','#fff6d0','#7fe8f2']:['#8fe9ff','#ffffff','#5fb8e8'],this.calm?6:26,70,{life:.9});}
  private lunge={dx:0,dy:0};
  close(done: ()=>void){if(!this.closing)this.closing={at:this.now,done};}
  cellAt(clientX: number,clientY: number,canvas: HTMLCanvasElement){
    const rect=canvas.getBoundingClientRect(), dpr=canvas.width/rect.width;
    return {x:Math.floor(((clientX-rect.left)*dpr-this.origin.x)/this.zoom/16),y:Math.floor(((clientY-rect.top)*dpr-this.origin.y)/this.zoom/16)};
  }
  private place(who: Walker){
    if(who.span){
      const rate=clamp01((this.now-who.start)/who.span);
      who.x=who.fromX+(who.toX-who.fromX)*rate;who.y=who.fromY+(who.toY-who.fromY)*rate;
      if(rate>=1)who.span=0;
    }
  }
  draw(context: CanvasRenderingContext2D,width: number,height: number,time: number,step: number,dpr: number){
    const {run,look,terrain,hero}=this, {map}=run;
    if(this.openAt<0)this.openAt=time;
    this.now=time;
    const walking=hero.span>0;
    this.place(hero);
    if(walking&&!hero.span&&this.onArrive){const next=this.onArrive;this.onArrive=null;next();this.place(hero);}
    this.mobs.forEach(mob=>this.place(mob));

    /* カメラ */
    const css=Math.max(40,Math.min(76,Math.min(width,height*1.12)/dpr/13.5));
    const z=this.zoom=Math.max(2,Math.round(css*dpr/16));
    const free={x:(this.inset.left-this.inset.right)*dpr/2,y:(this.inset.top-this.inset.bottom)*dpr/2};
    const follow=step?1-Math.exp(-step*5):1, half={x:width/z/2,y:height/z/2};
    // 行き先が決まっているときは、その方向を少し広く見せる。
    const lead=(goal: number,from: number)=>Math.max(-44,Math.min(44,(goal-from)*.4)), ahead=this.target?{x:lead(this.target.x*16+8,hero.x),y:lead(this.target.y*16+8,hero.y)}:{x:0,y:0};
    const hold=(value: number,size: number,reach: number)=>{const margin=Math.min(size/2,Math.max(40,reach-56));return Math.max(margin,Math.min(size-margin,value));};
    this.camera.x+=(hold(hero.x+ahead.x,map.w*16,half.x)-this.camera.x)*follow;this.camera.y+=(hold(hero.y-6+ahead.y,map.h*16,half.y)-this.camera.y)*follow;
    const ox=this.origin.x=Math.round(width/2+free.x-this.camera.x*z), oy=this.origin.y=Math.round(height/2+free.y-this.camera.y*z);
    const snap=(n: number)=>Math.round(n*z)/z, view={x0:-ox/z,y0:-oy/z,x1:(width-ox)/z,y1:(height-oy)/z};
    const inView=(x: number,y: number,pad=24)=>x>view.x0-pad&&x<view.x1+pad&&y>view.y0-pad&&y<view.y1+pad;

    /* 見える範囲をなめらかに変える */
    const rate=step?1-Math.exp(-step*9):1;
    for(let i=0;i<this.lit.length;i++){
      const seen=map.seen[i]==='1'?1:0;
      this.lit[i]+=((this.visible[i]?1:0)-this.lit[i])*rate;
      if(this.known[i]<seen){this.known[i]=Math.min(1,this.known[i]+step*3.2+(step?0:1));if(this.shown)this.materialize(i);}
      else if(this.shown&&seen&&this.known[i]===1)this.materialize(i);
    }

    context.fillStyle='#000';context.fillRect(0,0,width,height);
    context.setTransform(z,0,0,z,ox,oy);

    /* 水面 */
    if(terrain.pools.length&&!this.sky){
      if(Math.floor(time*9)!==this.poolAt){this.poolAt=Math.floor(time*9);this.paintPools(this.calm?2:this.poolAt/9,inView);}
      context.drawImage(this.pools,0,0);
    }
    context.drawImage(this.shown||terrain.back,0,0);

    /* 階段・宝・人物を、奥から順に */
    const open=stairsOpen(run), things: { y: number; paint: ()=>void }[]=[], rings: (()=>void)[]=[], actors: (()=>void)[]=[];
    // 上下にとなり合う人物は、重なって1体に見えないよう少し離す。
    const near=map.mobs.filter(mob=>mob.x===run.x&&Math.abs(mob.y-run.y)===1&&isSeen(map,mob.x,mob.y)), part=near.length?near.reduce((sum,mob)=>sum+Math.sign(run.y-mob.y),0)*2:0;
    this.opened+=((open?1:0)-this.opened)*(step?1-Math.exp(-step*3):1);
    if(isSeen(map,map.stairs.x,map.stairs.y)){
      const x=map.stairs.x*16, y=map.stairs.y*16;
      context.drawImage(STAIRS.get(look),x,y);
      if(!open)this.paintSeal(context,x+8,y+8,time);
    }
    for(const prop of terrain.props){
      const cell=Math.floor((prop.y-2)/16)*map.w+Math.floor(prop.x/16);
      if(map.seen[cell]==='1'&&inView(prop.x,prop.y))things.push({y:prop.sprite==='grass'?prop.y-14:prop.y-1,paint:()=>{if(['crystal','shroom','crate','books'].includes(prop.sprite))drawShadow(context,prop.x,prop.y,13,.3);drawArt(context,prop.sprite,prop.frame,prop.x,prop.y);}});
    }
    for(const obj of map.objs)if(isSeen(map,obj.x,obj.y)){
      const x=obj.x*16+8, y=obj.y*16+14, near=Math.abs(obj.x-run.x)+Math.abs(obj.y-run.y)<4;
      things.push({y,paint:()=>{drawShadow(context,x,y,14);drawArt(context,obj.type,obj.type==='chest'?0:frameOf(obj.type,time,false,5),x,y-(obj.type==='chest'&&near&&!this.calm?Math.max(0,Math.round(Math.sin(time*5)*1.4)):0));}});
    }
    for(const mob of map.mobs){
      const who=this.mobs.get(mob.id);
      if(!who||!isSeen(map,mob.x,mob.y)||!inView(who.x,who.y,40))continue;
      const float=['ghost','jelly','guardian','necro','angel'].includes(mob.sprite)?Math.round(Math.sin(time*2.6+mob.id)*1.5)-2:0, w=Math.min(26,ART[mob.sprite][2]-4), away=near.includes(mob)?Math.sign(mob.y-run.y)*2:0;
      things.push({y:who.y,paint:()=>{
        const ring={boss:'#ff5a4a',elite:'#ffb23e',revenge:'#c77bff',review:'#7fe3ff'}[mob.role];
        drawShadow(context,snap(who.x),snap(who.y)+1+away,w*.75);
        if(ring)rings.push(()=>{context.globalAlpha=.5+.25*Math.sin(time*3+mob.id);context.strokeStyle=ring;context.lineWidth=1;context.beginPath();context.ellipse(snap(who.x),snap(who.y),w*.6,3.4,0,.15,Math.PI-.15);context.stroke();context.globalAlpha=1;});
        if(mob.role==='review')context.globalAlpha=.86;
        const body=()=>drawArt(context,mob.sprite,frameOf(mob.sprite,time+mob.id*.37,who.moved>time),snap(who.x),snap(who.y)+1+away+(this.calm?0:float),who.flip);
        body();if(this.lit[mob.y*map.w+mob.x]>.8)actors.push(body);
        context.globalAlpha=1;
      }});
    }
    things.push({y:hero.y,paint:()=>{
      const hit=this.bounce?Math.sin(clamp01((time-this.bounce)/.2)*Math.PI)*6:0;
      drawShadow(context,snap(hero.x),snap(hero.y)+1+part,12);
      const body=()=>drawArt(context,'hero',frameOf('hero',time,hero.span>0||hero.moved>time-.05),snap(hero.x+this.lunge.dx*hit),snap(hero.y+this.lunge.dy*hit)+1+part,hero.flip);
      body();actors.push(body);
    }});
    things.sort((a,b)=>a.y-b.y).forEach(item=>item.paint());
    drawParticles(context,this.particles,step,false);
    if(this.shown)this.maskFront(context);else context.drawImage(terrain.front,0,0);

    rings.forEach(paint=>paint());

    /* 灯り */
    this.paintLight(time,view);
    context.globalCompositeOperation='multiply';context.drawImage(this.stepped,0,0);context.globalCompositeOperation='source-over';
    // 地図の外は闇
    context.fillStyle='#000';
    context.fillRect(view.x0-1,view.y0-1,view.x1-view.x0+2,Math.max(0,-view.y0+1));context.fillRect(view.x0-1,map.h*16,view.x1-view.x0+2,Math.max(0,view.y1-map.h*16+1));
    context.fillRect(view.x0-1,-1,Math.max(0,-view.x0+1),map.h*16+2);context.fillRect(map.w*16,-1,Math.max(0,view.x1-map.w*16+1),map.h*16+2);
    if(this.sky)this.paintSky(context,view,time);
    // 人物は灯りの網点で荒れて見えないよう、元の色を少し重ねて戻す。
    for(const redo of actors){context.globalAlpha=.4;redo();}
    context.globalAlpha=1;

    /* 光るもの */
    context.globalCompositeOperation='lighter';
    const lampSize=this.lamp(time);
    drawHalo(context,'#ffb765',hero.x,hero.y-8,lampSize*.55,.1);
    for(const light of terrain.lights){
      const index=Math.floor(light.y/16)*map.w+Math.floor(light.x/16);
      if(this.known[index]>.05&&inView(light.x,light.y,light.r))drawHalo(context,light.color,light.x,light.y,light.r*.5,light.power*(.12+.26*this.lit[index])*this.flicker(light.x,time,light.flicker)*this.known[index]);
    }
    if(this.opened>.02&&isSeen(map,map.stairs.x,map.stairs.y))this.paintBeam(context,map.stairs.x*16+8,map.stairs.y*16+9,time);
    context.globalCompositeOperation='source-over';
    for(const torch of terrain.torches){
      const index=Math.floor(torch.y/16)*map.w+Math.floor(torch.x/16);
      if(this.known[index]<.5||!inView(torch.x,torch.y))continue;
      drawArt(context,'torch',this.calm?0:Math.floor(time*8+hash(torch.x,torch.y)*4)%4,torch.x,torch.y+3);
      if(!this.calm&&this.lit[index]>.5&&Math.random()<step*1.6)this.particles.push({x:torch.x+(Math.random()-.5)*4,y:torch.y-9,vx:(Math.random()-.5)*5,vy:-13,g:-6,life:.9,age:0,size:1,color:Math.random()<.5?'#ffb648':'#ff7a3a',glow:true});
    }
    this.motes(time,step,view);
    drawParticles(context,this.particles,step,true);prune(this.particles);

    /* 目印 */
    for(const mob of map.mobs){
      const who=this.mobs.get(mob.id);
      if(!who||!isSeen(map,mob.x,mob.y))continue;
      const tall=ART[mob.sprite][3], x=snap(who.x), y=snap(who.y)-Math.min(tall,mob.role==='boss'?38:tall>22?22:18);
      if(mob.hp<mob.maxHp){context.fillStyle='#0a0810';context.fillRect(x-8,y-3,16,3);context.fillStyle='#e2503f';context.fillRect(x-7,y-2,Math.max(1,Math.round(14*mob.hp/mob.maxHp)),1);}
      const age=time-who.alert;
      if(age<.9){const lift=ease.back(clamp01(age/.18))*4;context.globalAlpha=clamp01((.9-age)*5);context.fillStyle='#0a0810';context.fillRect(x-2,y-8-lift,5,9);context.fillStyle='#ffd35a';context.fillRect(x-1,y-7-lift,3,4);context.fillRect(x-1,y-2-lift,3,2);context.globalAlpha=1;}
    }
    this.paintCursor(context,time);

    context.setTransform(1,0,0,1,0,0);
    this.vignette(context,width,height,time);
    const cx=ox+hero.x*z, cy=oy+(hero.y-8)*z, opening=this.calm?1:clamp01((time-this.openAt)/.42), closing=this.closing?clamp01((time-this.closing.at-.12)/(this.calm?.05:.3)):0;
    drawIris(context,width,height,cx,cy,this.closing?1-ease.inOut(closing):ease.inOut(opening),z*4);
    if(this.closing&&closing>=1){const {done}=this.closing;this.closing=null;this.closed=true;done();}
    if(this.closed){context.fillStyle='#07060c';context.fillRect(0,0,width,height);}
  }
  private closed=false;
  /* 炎のゆらぎは1秒に8回だけ変え、網点がちらつかないようにする。 */
  private flicker(seed: number,at: number,amount: number){const time=Math.floor(at*8)/8;return this.calm?1:1+amount*(Math.sin(time*7.3+seed)*.5+Math.sin(time*13.1+seed*1.7)*.3+Math.sin(time*3.1+seed*.6)*.2);}
  private lamp(time: number){
    const {light,maxLight}=this.run, full=light/maxLight;
    return (light<=0?30:72+48*Math.min(1,full*2.2))*this.flicker(3,time,light<=0?.12:.025);
  }
  /* 灯りの地図。見えている場所にだけ灯りが届き、一度見た場所は薄暗く残る。 */
  private paintLight(time: number,view: { x0: number; y0: number; x1: number; y1: number }){
    // 灯り・立ち位置・見える範囲が変わったときだけ計算し直す。
    let moving=0;for(let i=0;i<this.lit.length;i++)moving+=this.lit[i]*(i%7+1)+this.known[i]*3;
    const key=[this.calm?0:Math.floor(time*8),Math.round(this.hero.x),Math.round(this.hero.y),Math.round(moving*20),Math.round(view.x0/8),Math.round(view.y0/8),this.run.light,this.opened.toFixed(2)].join();
    if(key===this.lightKey)return;
    this.lightKey=key;
    const {map}=this.run, {w,h}=map, ambient=parseInt(this.look.ambient.slice(1),16), channel=[ambient>>16,ambient>>8&255,ambient&255];
    const tintContext=this.tint.getContext('2d'), tint=tintContext.createImageData(w,h), maskContext=this.mask.getContext('2d'), mask=maskContext.createImageData(w,h);
    const dark=this.run.light<=0?.55:1;
    for(let i=0;i<w*h;i++){
      // 星の塔は、まだ床のない場所を星空が埋めるので、暗くしない。
      const known=this.sky?1:this.known[i], lit=this.lit[i], near=known*(.62+.38*lit)*dark, through=known*(.18+.82*lit)*255;
      for(let c=0;c<3;c++){tint.data[i*4+c]=channel[c]*near;mask.data[i*4+c]=through;}
      tint.data[i*4+3]=mask.data[i*4+3]=255;
    }
    tintContext.putImageData(tint,0,0);maskContext.putImageData(mask,0,0);
    const context=this.lightInk, W=this.light.width, H=this.light.height;
    context.setTransform(1,0,0,1,0,0);context.globalCompositeOperation='source-over';context.fillStyle='#000';context.fillRect(0,0,W,H);
    context.setTransform(.5,0,0,.5,0,0);context.globalCompositeOperation='lighter';context.imageSmoothingEnabled=true;
    const size=this.lamp(time);
    drawGlow(context,this.look.lamp,Math.round(this.hero.x),Math.round(this.hero.y)-5,size*1.25,1);drawGlow(context,this.look.lamp,Math.round(this.hero.x),Math.round(this.hero.y)-5,size*.6,.45);
    for(const light of this.terrain.lights)drawGlow(context,light.color,light.x,light.y+4,light.r*this.flicker(light.x,time,light.flicker*.5),light.power*this.flicker(light.x,time,light.flicker));
    if(this.opened>.02)drawGlow(context,'#ffe9a8',this.run.map.stairs.x*16+8,this.run.map.stairs.y*16+8,40,this.opened*.8);
    for(const obj of map.objs)if(obj.type!=='chest')drawGlow(context,obj.type==='spring'?'#6fd9f2':'#7fe8d0',obj.x*16+8,obj.y*16+6,34,.7);
    context.setTransform(1,0,0,1,0,0);
    context.globalCompositeOperation='multiply';context.drawImage(this.mask,0,0,W,H);
    context.globalCompositeOperation='lighter';context.drawImage(this.tint,0,0,W,H);
    context.globalCompositeOperation='source-over';
    stepLight(context,this.stepped.getContext('2d'),this.steppedImage,Math.floor(view.x0)-12,Math.floor(view.y0)-12,Math.ceil(view.x1)+12,Math.ceil(view.y1)+12);
  }
  private paintPools(time: number,inView: (x: number,y: number)=>boolean){
    const context=this.pools.getContext('2d');
    for(const cell of this.terrain.pools){
      if(!inView(cell.x*16+8,cell.y*16+8))continue;
      const image=context.createImageData(16,16);
      for(let y=0;y<16;y++)for(let x=0;x<16;x++){
        const color=poolPixel(this.look,cell.x*16+x,cell.y*16+y,time,5,this.terrain.shore[(cell.y*16+y)*this.pools.width+cell.x*16+x]), i=(y*16+x)*4;
        image.data[i]=color>>16;image.data[i+1]=color>>8&255;image.data[i+2]=color&255;image.data[i+3]=255;
      }
      context.putImageData(image,cell.x*16,cell.y*16);
    }
  }
  /* 星の塔：見つけた床が、星空の上に少しずつ組み上がる。 */
  private built=new Set<number>();
  private materialize(index: number){
    if(this.built.has(index))return;
    const {w}=this.run.map, x=index%w*16, y=Math.floor(index/w)*16, context=this.shown.getContext('2d'), level=this.known[index];
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)if(hash(x+i,y+j,3)<=level)context.drawImage(this.terrain.back,x+i*4,y+j*4,4,4,x+i*4,y+j*4,4,4);
    if(level>=1)this.built.add(index);
  }
  private maskFront(context: CanvasRenderingContext2D){
    const {map}=this.run;
    for(let i=0;i<this.known.length;i++)if(this.known[i]>=1){const x=i%map.w*16, y=Math.floor(i/map.w)*16;context.drawImage(this.terrain.front,x,y,16,16,x,y,16,16);}
  }
  private paintSky(context: CanvasRenderingContext2D,view: { x0: number; y0: number; x1: number; y1: number },time: number){
    const w=Math.ceil(view.x1-view.x0)+2, h=Math.ceil(view.y1-view.y0)+2, x=Math.floor(view.x0), y=Math.floor(view.y0);
    if(!this.skyView||this.skyView.width!==w||this.skyView.height!==h)this.skyView=canvasOf(w,h);
    const sky=this.skyView.getContext('2d');
    sky.globalCompositeOperation='source-over';sky.clearRect(0,0,w,h);
    const dx=-Math.round(this.camera.x*.25)-20, dy=-Math.round(this.camera.y*.25)-20;
    drawSky(sky,this.sky,dx,dy,this.calm?1:time);
    sky.globalCompositeOperation='destination-out';sky.drawImage(this.shown,-x,-y);
    context.globalCompositeOperation='lighter';context.drawImage(this.skyView,x,y);context.globalCompositeOperation='source-over';
  }
  private paintSeal(context: CanvasRenderingContext2D,x: number,y: number,time: number){
    const {need,kills,boss}=this.run.map, total=boss?1:need;
    context.fillStyle='#0b081899';context.fillRect(x-7,y-7,14,14);
    context.strokeStyle='#b58cff';context.lineWidth=1;context.globalAlpha=.75+.2*Math.sin(time*2.2);
    context.strokeRect(x-6.5,y-6.5,13,13);
    context.beginPath();context.moveTo(x-6,y-6);context.lineTo(x+6,y+6);context.moveTo(x+6,y-6);context.lineTo(x-6,y+6);context.globalAlpha*=.5;context.stroke();context.globalAlpha=1;
    // 残りの数だけ、封印の玉がともる。
    for(let i=0;i<total;i++){
      const px=Math.round(x-(total-1)*2.5+i*5), on=i>=kills;
      context.fillStyle='#120d22';context.fillRect(px-2,y-2,4,4);context.fillStyle=on?'#d9b8ff':'#4b3b66';context.fillRect(px-1,y-1,2,2);
    }
  }
  private paintBeam(context: CanvasRenderingContext2D,x: number,y: number,time: number){
    const power=this.opened*(.8+.2*Math.sin(time*2.4));
    for(let i=0;i<5;i++){context.globalAlpha=power*(.05+i*.028);context.fillStyle='#ffe39a';context.fillRect(x-7+i,y-34+i*3,14-i*2,38-i*3);}
    context.globalAlpha=1;drawHalo(context,'#ffd77a',x,y,20,power*.55);
    if(!this.calm&&Math.random()<.12)this.particles.push({x:x-6+Math.random()*12,y:y+3,vx:0,vy:-14-Math.random()*8,g:0,life:1.3,age:0,size:1,color:'#fff0b8',glow:true});
  }
  private motes(time: number,step: number,view: { x0: number; y0: number; x1: number; y1: number }){
    if(this.calm||!step)return;
    this.moteAt-=step;
    if(this.moteAt>0)return;
    this.moteAt=.16;
    const x=view.x0+Math.random()*(view.x1-view.x0), y=view.y0+Math.random()*(view.y1-view.y0), cell=Math.floor(y/16)*this.run.map.w+Math.floor(x/16);
    if(this.lit[cell]>.6&&this.run.map.tiles[cell]!=='#')this.particles.push({x,y,vx:(Math.random()-.5)*4,vy:this.look.floor==='plate'?-9:-2.5,g:0,life:2.6+Math.random()*2,age:0,size:1,color:this.look.mote,glow:true,sway:1+Math.random()*6});
  }
  private paintCursor(context: CanvasRenderingContext2D,time: number){
    const corner=(x: number,y: number,grow: number,color: string)=>{
      const a=x*16+1-grow, b=y*16+1-grow, s=14+grow*2;context.fillStyle=color;
      for(const [cx,cy,sx,sy] of [[a,b,1,1],[a+s,b,-1,1],[a,b+s,1,-1],[a+s,b+s,-1,-1]]){context.fillRect(sx>0?cx:cx-4,sy>0?cy:cy-1,4,1);context.fillRect(sx>0?cx:cx-1,sy>0?cy:cy-4,1,4);}
    };
    if(this.hover&&!this.target&&tileAt(this.run.map,this.hover.x,this.hover.y)==='.'&&isSeen(this.run.map,this.hover.x,this.hover.y))corner(this.hover.x,this.hover.y,0,'#ffffff66');
    if(this.target){const age=time-this.target.at;corner(this.target.x,this.target.y,this.calm?0:Math.round(Math.max(0,3-age*18)+Math.max(0,Math.sin(time*8))),'#ffe08a');}
  }
  private vignette(context: CanvasRenderingContext2D,width: number,height: number,time: number){
    const fade=context.createRadialGradient(width/2,height/2,Math.min(width,height)*.42,width/2,height/2,Math.hypot(width,height)*.56);
    const low=this.run.hp<=this.run.maxHp*.25;
    fade.addColorStop(0,'#00000000');fade.addColorStop(1,low?`rgba(120,14,22,${.55+.12*Math.sin(time*3)})`:'#05030ab0');
    context.fillStyle=fade;context.fillRect(0,0,width,height);
  }
}
/* 階段は、床の色に合わせて一度だけ描く。 */
const STAIRS={
  cache:new Map<Look, HTMLCanvasElement>(),
  get(look: Look){
    if(!this.cache.has(look)){
      const canvas=canvasOf(16,16), context=canvas.getContext('2d'), hex=(n: number)=>'#'+n.toString(16).padStart(6,'0');
      const fill=(color: number,x: number,y: number,w: number,h: number)=>{context.fillStyle=hex(color);context.fillRect(x,y,w,h);};
      fill(look.line,0,0,16,16);fill(look.cap[1],0,0,16,1);fill(look.cap[0],0,1,1,15);fill(look.cap[1],15,1,1,15);fill(look.cap[2],0,15,16,1);
      // 右の奥へおりていく段。下の段ほど暗い。
      [[1,3,1],[5,5,.72],[9,7,.48],[12,9,.28]].forEach(([x,y,rate],i)=>{
        const tone=(n: number)=>((n>>16)*rate|0)<<16|((n>>8&255)*rate|0)<<8|((n&255)*rate|0);
        fill(tone(look.cap[1]),x,y,i===3?3:4,2);fill(tone(look.wall[2]),x,y+2,i===3?3:4,13-y);
        fill(tone(look.wall[1]),x+(i===3?2:3),y+2,1,13-y);
      });
      this.cache.set(look,canvas);
    }
    return this.cache.get(look);
  }
};
