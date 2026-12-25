/* js/dungeon-stage.ts — 戦闘・賢者の書庫・拠点など、横から見た場面の描画と演出。
   勝ち負けや数値は受け取るだけで、ここでは決めない。 */
import { ART, ART_STATE, drawArt, frameOf } from './dungeon-art.js';
import { BAYER, LOOKS, bakeHall, canvasOf, floorPixel, hash, shade, smooth } from './dungeon-terrain.js';
import { burst, clamp01, drawGlow, drawHalo, drawIris, drawParticles, drawShadow, drawSky, ease, makeSky, prune, reducedMotion, stepLight } from './dungeon-scene.js';
import { plotStars, skyOf, starPlace } from './stars.js';
import type { Look } from './dungeon-terrain.js';
import type { Particle, Scene } from './dungeon-scene.js';

export type StageKind = 'battle' | 'aid' | 'tablet' | 'camp' | 'gate' | 'boon' | 'fallen';
export interface StageOptions { kind: StageKind; biome: number; foe?: { sprite: string; role: string; pack?: number } | null; combo?: number; chest?: 'closed' | 'ready' | 'open'; headroom?: number; quiet?: boolean; sage?: boolean; /* 夜空にともす星の数（勉強した日）。hold＝最後の1つは shine() までともさない。words＝空に重ねた文字の右下の位置（画面のpx）。 */ stars?: number; hold?: boolean; words?: { right: number; bottom: number } }
export interface StrikeResult { correct: boolean; damage: number; taken: number; killed: boolean; guarded: boolean; combo: number; shards: number; down: boolean; pack: number }
interface Lamp { x: number; y: number; r: number; color: string; power: number; flicker: number }
interface SkyStar { x: number; y: number; size: number; lit: boolean; seed: number }
interface SkyFigure { stars: SkyStar[]; lines: [number, number][]; past: boolean }
interface Floater { text: string; x: number; y: number; at: number; color: string; big: boolean }
const NIGHT: Look={...LOOKS[2],ground:[0x1d3029,0x2a4434,0x35553b,0x466b45],ambient:'#7480b8'};

export class StageScene implements Scene {
  options: StageOptions; look: Look; now=0; started=-1; particles: Particle[]=[]; floaters: Floater[]=[]; calm=reducedMotion();
  private back: HTMLCanvasElement | null=null; private light: HTMLCanvasElement | null=null; private lightInk: CanvasRenderingContext2D | null=null; private stepped: HTMLCanvasElement | null=null; private steppedImage: ImageData | null=null; private lightKey=''; private sky: ReturnType<typeof makeSky> | null=null; private size=''; private w=0; private h=0; private ground=0;
  private lamps: Lamp[]=[]; private props: { sprite: string; x: number; y: number; flip?: boolean; animate?: boolean; frame?: number; dark?: number }[]=[];
  private jobs: { at: number; run: ()=>void }[]=[]; private freeze=0; private shake=0; private closing: { at: number; done: ()=>void } | null=null; private closed=false;
  private heroMove={at:-9,span:0,dx:0,kind:''}; private foeMove={at:-9,span:0,dx:0,kind:''}; private flash={hero:-9,foe:-9,guard:-9}; private bolts: { at: number; span: number; lift: number; gold: boolean }[]=[];
  /* 小さな敵は群れで現れ、正解するたびに1体ずつ減る。 */
  private pack=0; private crowd=false;
  private aim=0; private struck=-1; private dying=-1;
  /* 星座。rise＝たき火から空へ昇っていく火の粉。 */
  /* 絵の1ドットが、画面の何pxか。 */
  private unit=1;
  private figures: SkyFigure[]=[]; private fresh: SkyStar | null=null; private held=false; private rise: { at: number; done: ()=>void } | null=null; private shone=-9;
  private claw=-9; private gone=-1; private down=-1; private cheer=-9; private chestAt=-9; private wasOpen=false;
  constructor(options: StageOptions){
    this.options=options;this.pack=options.foe&&ART[options.foe.sprite][3]<=20?Math.min(2,options.foe.pack||0):0;this.crowd=this.pack>0;this.look=options.kind==='camp'||options.kind==='gate'?NIGHT:LOOKS[options.biome];this.wasOpen=options.chest==='open';this.held=!!options.hold;
  }
  private get outdoors(){return this.options.kind==='camp'||this.options.kind==='gate';}
  private later(delay: number,run: ()=>void){this.jobs.push({at:this.now+delay,run});}
  close(done: ()=>void){if(!this.closing)this.closing={at:this.now,done};}
  /* 採点の結果を演じる。当たる → 光る → のけぞる → 数字、の順を守る。 */
  play(result: StrikeResult,sound: (name: string)=>void=()=>{}){
    const heroX=this.heroX(), y=this.ground-10;
    if(result.correct){
      // 群れのうち倒れる敵を先に決め、その敵をねらって撃つ。
      const falls=Math.max(0,this.pack-result.pack), member=falls&&!result.killed?PACK[this.pack-1]:null, foeX=this.foeX()+(member?member[0]:0);
      const count=result.combo>=3?3:1, travel=this.calm?.05:.26, tone=result.combo>=3?'#ffd35a':'#ffffff';
      this.aim=foeX;this.heroMove={at:this.now,span:.42,dx:5,kind:'cast'};sound('cast');
      for(let i=0;i<count;i++)this.bolts.push({at:this.now+.12+i*.05,span:travel,lift:(i-(count-1)/2)*11,gold:result.combo>=3});
      this.later(.12+travel+(count-1)*.05,()=>{
        this.struck=member?this.pack-1:-1;this.flash.foe=this.now;this.freeze=this.calm?0:.05;this.shake=result.killed||result.combo>=3?4:2.4;
        this.foeMove={at:this.now,span:.38,dx:result.killed||member?6:9,kind:'hit'};
        burst(this.particles,foeX,y,result.combo>=3?['#fff6d0','#ffd35a','#ff9f3a']:['#ffffff','#9fe9ff','#ffe9a8'],this.calm?6:18,85);
        sound(result.combo>=3?'heavy':'hit');
        this.later(.03,()=>this.floaters.push({text:String(result.damage),x:foeX,y:this.ground-(member?16:this.foeTall())-4,at:this.now,color:tone,big:true}));
        if(result.killed)this.dying=this.now;
        if(result.killed||falls)this.later(.15,()=>{
          for(let i=this.pack-1;i>=result.pack;i--)this.shatter(this.foeX()+PACK[i][0]+4,this.ground+2+PACK[i][1]);
          this.pack=result.pack;this.struck=-1;
          if(result.killed){this.gone=this.now;this.shatter(this.foeX()+5,this.ground+2);}
          sound('kill');
        });
        if(result.shards)this.later(.26,()=>this.collect(foeX,y,Math.min(8,result.shards+2)));
      });
    }else{
      const foeX=this.foeX();
      this.foeMove={at:this.now+.1,span:.62,dx:-(foeX-heroX-18),kind:'lunge'};
      // 爪あとが先に走り、わずかに遅れて体が光る。
      if(!result.guarded)this.later(.1+.62*.41,()=>{this.claw=this.now;});
      this.later(.1+.62*.45,()=>{
        this.freeze=this.calm?0:.05;
        if(result.guarded){this.flash.guard=this.now;burst(this.particles,heroX+7,y,['#bfe6ff','#ffffff','#5698cc'],14,60);this.floaters.push({text:'まもった',x:heroX+4,y:this.ground-32,at:this.now,color:'#bfe6ff',big:false});sound('guard');return;}
        this.flash.hero=this.now;this.shake=3.4;this.heroMove={at:this.now,span:.42,dx:-7,kind:'hurt'};
        burst(this.particles,heroX+5,y,['#ffffff','#fff0c0','#ffd35a'],this.calm?4:10,70,{life:.4});sound('hurt');
        this.later(.03,()=>this.floaters.push({text:String(result.taken),x:heroX,y:this.ground-32,at:this.now,color:'#ff8a78',big:true}));
        if(result.down)this.later(.34,()=>{this.down=this.now;});
      });
    }
  }
  /* 賢者の書庫で正解したとき。 */
  bless(){this.cheer=this.now;burst(this.particles,this.heroX(),this.ground-18,['#fff6d0','#ffd35a','#9fe9ff'],this.calm?6:26,60,{g:-14,life:1.1});}
  /* たき火の火の粉が空へ昇り、今日の星になる。 */
  shine(done: ()=>void=()=>{}){
    if(!this.held || this.rise)return;
    this.cheer=this.now;this.rise={at:this.now,done};
  }
  private kindle(){
    const star=this.fresh, {done}=this.rise;
    this.rise=null;this.held=false;this.shone=this.now;
    if(star){star.lit=true;burst(this.particles,star.x,star.y,['#ffffff','#fff0c0','#ffd35a'],this.calm?6:22,34,{g:0,life:.9});}
    done();
  }
  /* 勉強した日の数だけ、本物の星座の形に星を並べる。いまの星座をまん中に、できあがった星座をまわりに置く。 */
  private placeStars(w: number){
    this.figures=[];this.fresh=null;
    if(this.options.stars===undefined)return;
    const total=this.options.stars, last=starPlace(total), sky=skyOf(total), low=Math.round(this.ground*.6);
    // 空に重ねた文字をよける。文字の右と下のうち、星座を大きくかけるほうに置く。
    const {right=0,bottom=0}=this.options.words||{}, wx=Math.ceil(right/this.unit), wy=Math.ceil(bottom/this.unit);
    const beside={x:wx,y:4,w:w-wx,h:low-4}, below={x:0,y:wy+2,w,h:Math.max(18,low-wy-2)}, reach=(box: typeof beside,rate: number)=>Math.round(Math.min(46,box.h-6,box.w*rate));
    const right_=!wx || reach(beside,.5)>=reach(below,.36), area=right_?beside:below;
    // 最後の星をともす直前と、ともした日は、その星が入っている星座をまん中に見せる。
    const now=last.item&&(this.held||last.complete)?last.item:sky.now, done=sky.done.filter(item=>item!==now), lit=now&&now===last.item?last.index+1:sky.lit;
    const add=(item: NonNullable<typeof now>,x: number,y: number,bw: number,bh: number,count: number,past: boolean)=>{
      const stars=plotStars(item,bw,bh).map((point,index)=>({x:Math.round(x-bw/2+point.x),y:Math.round(y-bh/2+point.y),size:past?Math.min(2,point.size):point.size,lit:index<count,seed:hash(index,bw,past?5:9)*20}));
      this.figures.push({stars,lines:item.lines,past});return stars;
    };
    const tall=reach(area,right_&&wx?.5:.36), wide=now?Math.round(Math.min(tall*1.5,area.w-8)):0, cx=Math.round(area.x+area.w/2), high=area.h>tall+30, cy=Math.round(high?area.y+area.h-tall/2-3:area.y+area.h/2);
    if(now){
      const stars=add(now,cx,cy,wide,tall,lit,false);
      if(this.held&&last.item===now){this.fresh=stars[last.index];this.fresh.lit=false;}
    }
    // できあがった星座は、新しいものから左右に。縦に空きがあれば、上にも並べる。
    const side=Math.min(30,Math.floor((area.w-wide)/2)-7), spots: { x: number; y: number }[]=[];
    if(side>=16)for(let step=0;(step+1)*(side+9)<=(area.w-wide)/2;step++){const gap=wide/2+(step+.5)*(side+9);spots.push({x:cx-gap,y:cy+(step%2?-3:4)},{x:cx+gap,y:cy+(step%2?4:-3)});}
    if(high)[.24,.76].forEach((rate,index)=>spots.push({x:area.x+area.w*rate,y:area.y+13+index*4}));
    if(right_&&wx&&low-wy>=16)[.3,.75].forEach((rate,index)=>spots.push({x:wx*rate,y:(wy+low)/2+3-index*3}));
    done.slice(-spots.length || done.length).reverse().forEach((item,index)=>{const spot=spots[index];if(spot)add(item,Math.round(spot.x),Math.round(spot.y),side>=16?side:26,Math.min(20,area.h-6,spot.x<wx?low-wy-2:20),item.stars.length,true);});
    // 全部の星座ができたあとは、ななめに流れる天の川に星をふやす。
    if(sky.river){
      const river: SkyStar[]=[];
      for(let i=0;i<Math.min(400,sky.river);i++){const t=hash(i,3,77), off=(hash(i,5,78)+hash(i,7,79)-1)*low*.34;river.push({x:Math.round(t*w),y:Math.round(Math.max(2,Math.min(low,low*(.86-t*.62)+off))),size:1+Number(hash(i,9,80)>.82),lit:true,seed:i*1.7});}
      this.figures.push({stars:river,lines:[],past:false});
      if(this.held&&!last.item){this.fresh=river[river.length-1];this.fresh.lit=false;}
    }
  }
  private paintStars(context: CanvasRenderingContext2D,time: number){
    const now=this.now;
    for(const figure of this.figures){
      const joined=!this.calm&&now-this.shone<.7?clamp01((now-this.shone-.1)/.6):1;
      context.fillStyle=figure.past?'#5d63a8':'#8b92e0';
      for(const [from,to] of figure.lines){
        const a=figure.stars[from], b=figure.stars[to];
        if(!a.lit||!b.lit){
          // まだの所は、点線で形だけを見せる。
          const steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
          context.globalAlpha=.42;
          for(let i=4;i<=steps-4;i+=3)context.fillRect(Math.round(a.x+(b.x-a.x)*i/steps),Math.round(a.y+(b.y-a.y)*i/steps),1,1);
          continue;
        }
        // いまともった星からのびる線だけ、少しずつ引く。
        const grow=a===this.fresh||b===this.fresh?joined:1, start=b===this.fresh?b:a, end=start===a?b:a, steps=Math.max(Math.abs(end.x-start.x),Math.abs(end.y-start.y));
        context.globalAlpha=figure.past?.5:.62;
        for(let i=2;i<=steps*grow-2;i++)context.fillRect(Math.round(start.x+(end.x-start.x)*i/steps),Math.round(start.y+(end.y-start.y)*i/steps),1,1);
      }
      for(const star of figure.stars){
        const beat=this.calm?1:.82+.18*Math.sin(time*1.7+star.seed), glad=star===this.fresh&&now-this.shone<1.4&&!this.calm?1-(now-this.shone)/1.4:0;
        if(!star.lit){
          // つぎにともる星は、金色でゆっくり明滅して待っている。
          const next=star===this.fresh, {x,y}=star;
          context.globalAlpha=next?(this.calm?.9:.6+.4*Math.sin(time*2.6)):.8;context.fillStyle=next?'#ffcf6b':'#9095dc';
          context.fillRect(x-1,y,1,1);context.fillRect(x+1,y,1,1);context.fillRect(x,y-1,1,1);context.fillRect(x,y+1,1,1);
          continue;
        }
        if(!figure.past||glad){context.globalCompositeOperation='lighter';drawHalo(context,'#ffd98a',star.x,star.y,4+star.size*2+glad*12,(figure.past?.3:.5)*beat+glad*.5);context.globalCompositeOperation='source-over';}
        context.globalAlpha=figure.past?.8*beat:beat;context.fillStyle=figure.past?'#d9d3ee':'#fff6d8';
        const s=star.size;
        if(s===1)context.fillRect(star.x,star.y,1,1);
        else if(s===2){context.fillRect(star.x-1,star.y,3,1);context.fillRect(star.x,star.y-1,1,3);}
        else{context.fillRect(star.x-1,star.y-1,3,3);context.fillRect(star.x-2,star.y,5,1);context.fillRect(star.x,star.y-2,1,5);}
      }
    }
    context.globalAlpha=1;
    if(this.rise){
      const span=this.calm?.01:1.25, t=clamp01((now-this.rise.at)/span), star=this.fresh, x0=this.w>>1, y0=this.ground-8;
      if(t>=1||!star){this.kindle();return;}
      const k=ease.inOut(t), sway=Math.sin(t*Math.PI*2)*6*(1-t), x=x0+(star.x-x0)*k+sway, y=y0+(star.y-y0)*k;
      context.globalCompositeOperation='lighter';drawHalo(context,'#ffb648',x,y,9,.8);context.globalCompositeOperation='source-over';
      context.fillStyle='#fff0c0';context.fillRect(Math.round(x)-1,Math.round(y),3,1);context.fillRect(Math.round(x),Math.round(y)-1,1,3);
      if(Math.random()<.7)this.particles.push({x,y:y+1,vx:(Math.random()-.5)*8,vy:6,g:10,life:.6,age:0,size:1,color:Math.random()<.5?'#ffd35a':'#ff9a45',glow:true});
    }
  }
  openChest(){this.chestAt=this.now;this.cheer=this.now;this.later(.12,()=>burst(this.particles,this.spot('chest'),this.ground-8,['#7fe8f2','#fff6d0','#5698cc','#ffd35a'],this.calm?8:34,95,{life:1}));}
  private spot(name: string){return this.props.find(prop=>prop.sprite===name)?.x ?? this.w/2;}
  /* 入口の絵では、左に文字を置けるよう門を右へ寄せる。 */
  private get middle(){return Math.round(this.options.kind==='gate'&&this.w>130?this.w*.74:this.w/2);}
  private heroX(){return Math.round(this.options.kind==='camp'?this.w*.5-20:this.options.kind==='gate'?this.middle-40:this.options.kind==='battle'?this.w*.25:this.options.kind==='aid'||this.options.kind==='tablet'?this.w/2-20:this.w/2);}
  /* 群れのときは、右の飾りに重ならないよう少し手前へ寄る。 */
  private foeX(){return Math.round(this.w*.73)-(this.crowd?3:0);}
  private foeTall(){const {foe}=this.options;return foe?Math.min(38,ART[foe.sprite][3]):20;}
  /* 倒れた敵は、絵のドットそのものが光の粒になって散る。 */
  private shatter(x: number,foot: number){
    const {foe}=this.options;
    if(!foe||!ART_STATE.ready)return;
    const [left,top,w,h]=ART[foe.sprite], canvas=canvasOf(w,h), context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(ART_STATE.image,left,top,w,h,0,0,w,h);
    let data: Uint8ClampedArray;
    try{data=context.getImageData(0,0,w,h).data;}catch{return;}
    const x0=x-w/2, y0=foot-h;
    for(let py=0;py<h;py++)for(let px=0;px<w;px++){
      const i=(py*w+px)*4;if(!data[i+3]||hash(px,py,8)>(w>20?.45:.8))continue;
      this.particles.push({x:x0+w-px,y:y0+py,vx:(Math.random()-.3)*26+(w/2-px)*.6,vy:-12-Math.random()*34,g:-22,life:.5+Math.random()*.7+(h-py)/h*.35,age:0,size:Math.random()<.3?2:1,color:`rgb(${data[i]},${data[i+1]},${data[i+2]})`,glow:data[i]+data[i+1]+data[i+2]>330});
    }
  }
  /* かけらが主人公へ吸いこまれる。 */
  private collect(x: number,y: number,count: number){for(let i=0;i<count;i++)this.gems.push({x,y,at:this.now+i*.05,lift:14+Math.random()*22,side:(Math.random()-.5)*30});}
  private gems: { x: number; y: number; at: number; lift: number; side: number }[]=[];

  /* ---------- 背景 ---------- */
  private build(w: number,h: number){
    this.w=w;this.h=h;this.lamps=[];this.props=[];this.particles.length=0;
    const {kind,biome}=this.options, tall=h>w*.8;
    this.ground=Math.round(this.outdoors?h*(kind==='gate'?.84:.78):kind==='battle'?(tall?h*.6:h*.76):h*.78);
    // 戦闘では、人物を壁ぎわから離して床の上に立たせる。
    const ground=this.ground-(kind==='battle'?(tall?9:6):0), mid=Math.round(w/2);
    this.light=canvasOf(Math.ceil(w/2),Math.ceil(h/2));this.lightInk=this.light.getContext('2d',{willReadFrequently:true});this.lightKey='';
    this.stepped=canvasOf(w,h);this.steppedImage=this.stepped.getContext('2d').createImageData(w,h);
    if(this.outdoors){this.buildNight(w,h);this.placeStars(w);return;}
    this.back=bakeHall(w,h,ground,this.look,biome*31+7);
    const context=this.back.getContext('2d'), tower=this.look.floor==='star';
    if(tower){this.sky=makeSky(w,h,this.look,17);}
    const paintColumn=(x: number)=>{
      const [dark,base,light,high]=this.look.wall;
      for(let y=0;y<ground+2;y++)for(let i=-6;i<=6;i++){
        const foot=y>ground-6, wide=foot?6:4;if(Math.abs(i)>wide)continue;
        const tone=Math.abs(i)===wide?this.look.line:foot&&(y===ground-5||y===ground+1)?high:i<-1?light:i<2?base:dark, seam=y%13===0&&!foot;
        context.fillStyle='#'+shade(seam?this.look.line:tone,.5+.6*Math.min(1,y/(ground*.8))).toString(16).padStart(6,'0');context.fillRect(x+i,y,1,1);
      }
    };
    const paintWindow=(x: number,y: number,ww: number,hh: number)=>{
      // 外の星空が見えるアーチ窓。
      for(let j=-1;j<=hh;j++)for(let i=-1;i<=ww;i++){
        const u=(i+.5)/ww*2-1, arch=ww/2*(1-Math.sqrt(Math.max(0,1-Math.min(1,u*u)))), inside=i>=0&&i<ww&&j>=arch&&j<hh, rim=!inside&&(j>=arch-2||i<0||i>=ww);
        if(inside)context.clearRect(x+i,y+j,1,1);
        else if(rim&&j>=Math.max(-1,arch-2)){context.fillStyle=i<ww/2?'#ffe08a':'#b9842e';context.fillRect(x+i,y+j,1,1);}
      }
      context.fillStyle='#d9a13a';context.fillRect(x+Math.floor(ww/2),y,1,hh);context.fillRect(x,y+Math.floor(hh*.55),ww,1);
    };
    const torchY=Math.max(20,ground-Math.min(34,Math.round(ground*.52)));
    if(kind==='aid'){
      // 壁いっぱいの本棚と、読書用のあかり。
      const rows=Math.max(1,Math.floor((ground-4)/19));
      for(let row=0;row<Math.min(rows,3);row++)for(let x=8;x<w+8;x+=16){
        const column=Math.round((x-8)/16);if(column%6===3)continue;
        drawArt(context,'shelf',Math.floor(hash(column,row,5)*3),x,ground-row*19+(row?0:1));
      }
      const fade=context.createLinearGradient(0,0,0,ground);fade.addColorStop(0,'#0a0716e0');fade.addColorStop(.75,'#0a071630');context.fillStyle=fade;context.fillRect(0,0,w,ground);
      for(let x=8+3*16;x<w+8;x+=96){this.props.push({sprite:'torch',x,y:ground-16,animate:true});this.lamps.push({x,y:ground-26,r:46,color:'#ffb45a',power:.75,flicker:.07});}
      this.props.push({sprite:'books',x:mid+36,y:ground+4},{sprite:'candle',x:mid-38,y:ground+5});
      this.lamps.push({x:mid,y:ground-14,r:74,color:'#ffd9a0',power:.95,flicker:.02},{x:mid-38,y:ground-6,r:26,color:'#ffc768',power:.7,flicker:.08});
    }else{
      const gap=tall?w*.5:46, first=mid-Math.ceil(mid/gap)*gap-(kind==='boon'||kind==='fallen'?gap/2:0);
      for(let x=first,n=0;x<w+gap;x+=gap,n++){
        const at=Math.round(x+gap/2);
        if(tower)paintWindow(Math.round(x)-7-(tall&&this.options.foe&&ART[this.options.foe.sprite][2]>20?Math.round(w*.08):0),Math.max(6,ground-52),14,30);
        else if(this.look.face==='brick'||this.look.face==='iron'||this.look.face==='mossy'){
          if(n%2===0||tall){if(kind!=='fallen')this.props.push({sprite:'torch',x:Math.round(x),y:torchY+8,animate:true});this.lamps.push({x:Math.round(x),y:torchY-2,r:52,color:this.look.floor==='plate'?this.look.glow:'#ff9a45',power:.8,flicker:.09});}
          else if(this.look.face==='brick')drawArt(context,'banner',n%3,Math.round(x),torchY+10);
        }
        if(this.look.face!=='rock'&&!tall)paintColumn(at);
      }
      if(tall&&this.look.face!=='rock'){paintColumn(2);paintColumn(w-2);}
      const dress=(sprite: string,x: number,y: number,glow_?: string,frame=0)=>{this.props.push({sprite,x,y,frame});if(glow_)this.lamps.push({x,y:y-6,r:38,color:glow_,power:.7,flicker:.03});};
      if(this.look.face==='rock'){(tall?[[.04,0],[.97,1]]:[[.03,0],[.14,1],[.5,0],[.88,1],[.98,0]]).forEach(([rate,frame],i)=>dress('crystal',Math.round(w*rate),ground+(i%2?1:3),'#5fe0ee',frame));this.lamps.push({x:mid,y:ground-30,r:70,color:'#4a86d8',power:.55,flicker:.02});}
      if(this.look.face==='mossy'){(tall?[[.03,0],[.97,1]]:[[.05,0],[.48,1],[.95,0]]).forEach(([rate,frame])=>dress('shroom',Math.round(w*rate),ground+3,frame?undefined:'#66e6d6',frame));for(let x=4;x<w;x+=9)if(hash(x,3)>.45)dress('grass',x,ground+2+Math.floor(hash(x,4)*3),undefined,Math.floor(hash(x,5)*3));}
      if(tower)[.08,.5,.92].forEach(rate=>dress('candle',Math.round(w*rate),ground+3,'#ffd98a'));
      if(this.look.floor==='slab'){dress('crate',Math.round(w*.04),ground+3);dress('books',Math.round(w*.96),ground+3);}
      if(this.look.floor==='plate')this.lamps.push({x:mid,y:h+6,r:w*.6,color:'#ff6a2a',power:.65,flicker:.05});
      this.lamps.push({x:this.options.kind==='battle'?this.heroX():mid,y:ground-12,r:62,color:this.look.lamp,power:.95,flicker:.02});
      if(kind==='battle')this.lamps.push({x:this.foeX(),y:ground-14,r:54,color:this.options.foe?.role==='boss'?'#ffb0a0':this.look.lamp,power:.72,flicker:.02});
    }
    if(kind==='tablet'){this.props.push({sprite:'tablet',x:mid+12,y:ground+2});this.lamps.push({x:mid+12,y:ground-8,r:48,color:'#7fe8d0',power:.9,flicker:.04});}
    if(kind==='boon')this.lamps.push({x:mid,y:ground-20,r:80,color:'#ffe39a',power:.7,flicker:.03});
  }
  /* 拠点と迷宮の入口：星の出た夜の野営地。 */
  private buildNight(w: number,h: number){
    const {kind}=this.options, ground=this.ground, mid=this.middle;
    this.sky=makeSky(w,h,this.look,29);
    this.back=canvasOf(w,h);
    const context=this.back.getContext('2d'), hills=[[.34,.5,.018,0x2b2b5c],[.2,.7,.034,0x22274e],[.1,.8,.07,0x182038]];
    hills.forEach(([lift,rough,scale,color],layer)=>{
      for(let x=0;x<w;x++){
        const top=Math.round(ground-ground*lift-smooth(x*scale,layer*9,3)*ground*.3*rough+ground*.12);
        context.fillStyle='#'+color.toString(16).padStart(6,'0');context.fillRect(x,top,1,ground-top+1);
        if(layer===0){context.fillStyle='#3d3b78';context.fillRect(x,top,1,1);}
      }
      // 手前の丘には針葉樹を並べる。高さと間隔を1本ずつ変える。
      if(layer>0)for(let x=-4;x<w+4;x+=layer===1?7:11){
        const at=x+Math.round(hash(x,layer,6)*6), tall=Math.round((layer===1?9:15)+hash(x,layer,7)*(layer===1?6:11)), base=ground-(layer===1?Math.round(ground*.1):0);
        if(kind==='gate'&&layer===2&&Math.abs(at-mid)<40)continue;
        for(let y=0;y<tall;y++){
          const tier=y%5, half=Math.round((y/tall)*(tall*.3)+tier*.45);
          context.fillStyle=layer===1?'#1a2243':'#111a2e';context.fillRect(at-half,base-tall+y,half*2+1,1);
          if(layer===2&&half>1){context.fillStyle='#1c2a40';context.fillRect(at-half,base-tall+y,1,1);}
        }
        context.fillStyle='#0e1526';context.fillRect(at-1,base-1,2,3);
      }
    });
    for(let y=ground;y<h;y++)for(let x=0;x<w;x++){
      const depth=y-ground, path=Math.abs(x-mid-Math.sin(depth*.2)*3)<8+depth*.9;
      let color=floorPixel({...NIGHT,floor:'earth'},x,Math.round(depth*1.4)+80,11);
      if(!path){const blade=hash(x,y,12), patch=smooth(x*.09,y*.2,13);color=y===ground?0x3f6a48:blade>.93?0x4d7d4c:patch>.55?0x2e4f3a:blade<.2?0x223d30:0x294736;}else color=shade(color,.72);
      context.fillStyle='#'+color.toString(16).padStart(6,'0');context.fillRect(x,y,1,1);
    }
    for(let x=2;x<w;x+=6)if(hash(x,21)>.35&&Math.abs(x-mid)>14)this.props.push({sprite:'grass',x:x+Math.floor(hash(x,22)*4),y:ground+1+Math.floor(hash(x,23)*Math.max(2,(h-ground)*.7)),frame:Math.floor(hash(x,24)*3)});
    if(kind==='gate'){
      // 岩山に口をあけた迷宮の門。
      for(let y=0;y<56;y++)for(let x=-46;x<=46;x++){
        const edge=46*Math.sqrt(Math.max(0,1-((55-y)/58)**2))-3+smooth(x*.3+50,y*.25,41)*5;
        if(Math.abs(x)>edge)continue;
        const outer=Math.abs(x)>edge-1.6, top=y<3+smooth(x*.2+50,2,42)*3;
        const color=outer?0x14121f:shade(facePixelRock(x+60,y),.62+.3*(y/56)+(top?.2:0));
        context.fillStyle='#'+color.toString(16).padStart(6,'0');context.fillRect(mid+x,ground-54+y,1,1);
      }
      drawArt(context,'door',0,mid,ground+1);
      for(const side of [-1,1]){this.props.push({sprite:'torch',x:mid+side*25,y:ground-11,animate:true});this.lamps.push({x:mid+side*25,y:ground-20,r:50,color:'#ff9a45',power:.95,flicker:.09});}
      this.lamps.push({x:mid,y:ground-6,r:60,color:'#ffd0a0',power:.5,flicker:.03});
      if(w>170)this.props.push({sprite:'sage',x:mid+42,y:ground+3,flip:true,animate:true});
    }else{
      this.props.push({sprite:'tent',x:mid-52,y:ground+1},{sprite:'logs',x:mid,y:ground+7},{sprite:'chest',x:mid+48,y:ground+5},{sprite:'crate',x:mid-80,y:ground+3},{sprite:'books',x:mid+33,y:ground+2});
      this.lamps.push({x:mid,y:ground-2,r:96,color:'#ffa050',power:1,flicker:.08},{x:mid,y:ground,r:42,color:'#ffe0a0',power:.6,flicker:.1});
      this.props.push({sprite:'sage',x:mid+21,y:ground+4,flip:true,animate:true});
    }
  }

  /* ---------- 1コマ ---------- */
  draw(context: CanvasRenderingContext2D,width: number,height: number,time: number,step: number,dpr: number){
    // 星空を見せる場面では、人物を小さめにして空を広くとる。
    const {options}=this, starry=options.stars!==undefined, narrow=starry?132:this.outdoors?120:options.kind==='battle'?(options.foe&&ART[options.foe.sprite][2]>16?84:68):104;
    const z=Math.max(2,Math.floor(Math.min(width/narrow,height/(starry?90:options.kind==='gate'?58:options.kind==='fallen'||options.kind==='boon'?46:62),6*dpr))), w=Math.ceil(width/z), h=Math.ceil(height/z);
    if(this.size!==w+'x'+h){this.size=w+'x'+h;this.unit=z/dpr;this.build(w,h);}
    if(this.started<0)this.started=time;
    // 当たった瞬間だけ時間を止め、手ごたえを出す。
    if(this.freeze>0){this.freeze-=step;step=0;}else this.now+=step;
    const now=this.now;
    this.top=Math.min(this.ground-18,Math.ceil((options.headroom||0)*dpr/z)+13);
    // 実行中に次の予約が入ることがあるので、先に取り出してから動かす。
    const due=this.jobs.filter(job=>job.at<=now);
    this.jobs=this.jobs.filter(job=>job.at>now);
    due.forEach(job=>job.run());
    this.shake*=step?Math.exp(-step*11):1;
    const jolt=this.calm?0:this.shake, sx=Math.round(Math.sin(now*71)*jolt*z*.5)/1, sy=Math.round(Math.cos(now*57)*jolt*z*.35);
    context.fillStyle='#07060c';context.fillRect(0,0,width,height);
    context.setTransform(z,0,0,z,sx,sy);
    const drift=this.calm?1:time;
    if(this.sky)drawSky(context,this.sky,0,0,drift);
    context.drawImage(this.back,0,0);
    const ground=this.ground, heroX=this.heroX(), foe=options.foe;
    const back=this.props.filter(prop=>prop.y<=ground+3), frontProps=this.props.filter(prop=>prop.y>ground+3);
    const paint=(prop: typeof this.props[number])=>{
      if(prop.sprite==='torch')return;
      if(['tent','chest','crate','sage','tablet','logs','books'].includes(prop.sprite))drawShadow(context,prop.x,prop.y,ART[prop.sprite][2]*.8,.34);
      const open=prop.sprite==='chest'&&(options.chest==='open'||this.wasOpen||now-this.chestAt<99&&this.chestAt>=0);
      const age=now-this.chestAt, frame=open?(this.chestAt>=0&&age<.1?1:2):prop.animate?frameOf(prop.sprite,time+prop.x*.13,false,prop.sprite==='sage'?6:8):prop.frame||0;
      const hop=prop.sprite==='chest'&&options.chest==='ready'&&!open&&!this.calm?Math.max(0,Math.round(Math.sin(time*6)*2*Math.max(0,Math.sin(time*1.1)))):0;
      drawArt(context,prop.sprite,frame,prop.x,prop.y-hop,prop.flip);
    };
    back.forEach(paint);
    if(options.kind==='camp'){drawArt(context,'fire',this.calm?0:Math.floor(time*9)%4,this.w>>1,ground+3);}

    /* 敵 */
    if(foe&&this.gone<0){
      const move=this.pose(this.foeMove), w_=ART[foe.sprite][2], float=['ghost','jelly','guardian','necro','angel'].includes(foe.sprite)?Math.round(Math.sin(time*2.4)*2)-4:0;
      const lunge=this.foeMove.kind==='lunge', y=ground+2, hit=now-this.flash.foe<.055;
      // ボスの背には光を置き、壁の色に沈まないようにする。
      if(foe.role==='boss'&&this.dying<0){context.globalCompositeOperation='lighter';drawHalo(context,this.look.glow,this.foeX(),y-20,34,.42);context.globalCompositeOperation='source-over';}
      for(let i=this.pack-1;i>=-1;i--){
        // -1 は先頭の敵。撃たれた敵だけがのけぞり、ほかは少しひるむ。
        const [dx,dy,delay]=i<0?[0,0,0]:PACK[i], mine=lunge?i<0?1:.55-i*.2:i===this.struck?1:.2, px=Math.round(this.foeX()+dx+move*mine), py=y+dy, falling=i===this.struck&&this.dying>=0||i>=0&&i===this.struck;
        drawShadow(context,px,py,w_*.7,.42);
        this.figure(context,foe.sprite,falling?0:frameOf(foe.sprite,time+delay,lunge&&i<0&&now-this.foeMove.at<this.foeMove.span),px,py+(this.calm?0:float),true,hit&&i===this.struck?'#ffffff':'',falling&&!hit?.8:1);
      }
      if(foe.role==='review')context.globalAlpha=1;
    }
    /* 主人公 */
    const cast=now-this.heroMove.at<this.heroMove.span&&this.heroMove.at>=0, hx=Math.round(heroX+this.pose(this.heroMove)), hy=ground+(options.kind==='camp'?4:2);
    if(options.kind!=='gate'||this.w>140){
      if(this.down>=0||options.kind==='fallen'){
        // ひざをつき、帽子が目までずり落ちる。
        const sink=options.kind==='fallen'?0:Math.round((1-clamp01((now-this.down)/.16))*-4);
        drawShadow(context,hx,hy,20);this.figure(context,'down',0,hx,hy+sink,false,'');
      }else{
        const joy=now-this.cheer<1&&!this.calm?Math.round(Math.abs(Math.sin((now-this.cheer)*9))*5*(1-(now-this.cheer))):0;
        drawShadow(context,hx,hy,11);
        this.figure(context,'hero',cast?8:frameOf('hero',time,false,6),hx,hy-joy,false,now-this.flash.hero<.055?'#ff8a78':'');
      }
    }
    if(options.kind==='aid')this.figure(context,'sage',frameOf('sage',time+.4,false,6),Math.round(this.w/2)+16,ground+2,true,'');
    frontProps.forEach(paint);
    drawParticles(context,this.particles,step,false);

    this.paintLight(time);
    context.globalCompositeOperation='multiply';context.drawImage(this.stepped,0,0);
    // 灯りの色で顔色が悪く見えないよう、人物は元の色を少し戻す。
    context.globalCompositeOperation='source-over';
    if(!this.outdoors)for(const redo of this.redraw){context.globalAlpha=.38;redo();}
    context.globalAlpha=1;this.redraw.length=0;
    context.globalCompositeOperation='lighter';
    for(const lamp of this.lamps)drawHalo(context,lamp.color,lamp.x,lamp.y,lamp.r*.55,lamp.power*.2*this.flicker(lamp.x,time,lamp.flicker));
    if(options.kind==='boon')this.rays(context,this.w/2,ground,time);
    if(options.kind==='fallen')this.moonbeam(context,this.w/2,ground);
    context.globalCompositeOperation='source-over';
    for(const prop of this.props)if(prop.sprite==='torch'){drawArt(context,'torch',this.calm?0:Math.floor(time*8+prop.x)%4,prop.x,prop.y);if(!this.calm&&Math.random()<step*1.3)this.particles.push({x:prop.x+(Math.random()-.5)*4,y:prop.y-12,vx:(Math.random()-.5)*5,vy:-13,g:-6,life:.9,age:0,size:1,color:'#ffb648',glow:true});}
    if(options.kind==='camp'&&!this.calm&&Math.random()<step*7)this.particles.push({x:this.w/2+(Math.random()-.5)*8,y:ground-6,vx:(Math.random()-.5)*8,vy:-18-Math.random()*14,g:-4,life:1.3,age:0,size:1,color:Math.random()<.5?'#ffd35a':'#ff8a3a',glow:true,sway:Math.random()*6});
    if(!this.calm&&Math.random()<step*(this.outdoors?2.2:3.5))this.particles.push({x:Math.random()*this.w,y:this.outdoors?ground-Math.random()*22:Math.random()*ground,vx:(Math.random()-.5)*4,vy:options.kind==='fallen'?-7:-2,g:0,life:3+Math.random()*2,age:0,size:1,color:this.outdoors?'#d8ff8a':this.look.mote,glow:true,sway:1+Math.random()*6});
    if(starry)this.paintStars(context,time);
    this.paintBolts(context,now);
    this.paintGuard(context,heroX,now);
    this.paintClaw(context,heroX+2,now);
    this.paintGems(context,now,heroX);
    drawParticles(context,this.particles,step,true);prune(this.particles);
    this.paintFloaters(context,now);
    context.setTransform(1,0,0,1,0,0);
    const fade=context.createRadialGradient(width/2,height*.55,Math.min(width,height)*.4,width/2,height*.55,Math.hypot(width,height)*.6);
    fade.addColorStop(0,'#00000000');fade.addColorStop(1,'#05030aa8');context.fillStyle=fade;context.fillRect(0,0,width,height);
    const opening=options.quiet||this.calm?1:clamp01((time-this.started)/.4), closing=this.closing?clamp01((now-this.closing.at)/(this.calm?.05:.3)):0;
    drawIris(context,width,height,width/2,ground*z*.8,this.closing?1-ease.inOut(closing):ease.inOut(opening),z*4);
    if(this.closing&&closing>=1){const {done}=this.closing;this.closing=null;this.closed=true;done();}
    if(this.closed){context.fillStyle='#07060c';context.fillRect(0,0,width,height);}
  }
  private flicker(seed: number,at: number,amount: number){const time=Math.floor(at*8)/8;return this.calm?1:1+amount*(Math.sin(time*7.3+seed)*.5+Math.sin(time*13.1+seed*1.7)*.3+Math.sin(time*3.1+seed*.6)*.2);}
  private pose(move: { at: number; span: number; dx: number; kind: string }){
    const t=(this.now-move.at)/move.span;
    if(this.calm||!move.kind||t<0||t>=1)return 0;
    if(move.kind==='lunge'){
      // ためて、飛びかかり、戻る。
      if(t<.24)return -move.dx*.07*ease.out(t/.24);
      if(t<.45)return -move.dx*.07+move.dx*1.07*((t-.24)/.21)**2;
      return move.dx*(1-ease.inOut((t-.45)/.55));
    }
    if(move.kind==='cast')return t<.25?-3*ease.out(t/.25):t<.45?-3+(move.dx+3)*ease.out((t-.25)/.2):move.dx*(1-ease.inOut((t-.45)/.55));
    return move.dx*(t<.18?ease.out(t/.18):1-ease.inOut((t-.18)/.82));
  }
  private shades=new Map<string, HTMLCanvasElement>(); private redraw: (()=>void)[]=[];
  /* 絵のドットを塗りかえた版。lit=上からの光を受けるふち、色=目と輪郭を残した被弾の光。 */
  private shadeOf(sprite: string,frame: number,flip: boolean,tint: string){
    const key=sprite+frame+flip+tint;
    if(!this.shades.has(key)){
      const [,,w,h]=ART[sprite], canvas=canvasOf(w,h), ink=canvas.getContext('2d',{willReadFrequently:true});
      drawArt(ink,sprite,frame,w/2,h,flip);
      try{
        const image=ink.getImageData(0,0,w,h), {data}=image, tone=parseInt((tint||'#ffe9bd').slice(1),16), solid=(x: number,y: number)=>y>=0&&data[(y*w+x)*4+3]>0, keep: number[]=[];
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const i=(y*w+x)*4;if(!data[i+3])continue;
          if(tint==='#none')continue;
          if(tint?data[i]+data[i+1]+data[i+2]>200:!solid(x,y-1))keep.push(i);
        }
        if(!tint)data.fill(0);
        for(const i of keep){data[i]=tone>>16;data[i+1]=tone>>8&255;data[i+2]=tone&255;data[i+3]=255;}
        ink.putImageData(image,0,0);
      }catch{/* 画像を読めない環境では、元の絵のまま使う */}
      this.shades.set(key,canvas);
    }
    return this.shades.get(key);
  }
  private figure(context: CanvasRenderingContext2D,sprite: string,frame: number,x: number,y: number,flip: boolean,tint: string,squash=1){
    const [,,w,h]=ART[sprite], left=Math.round(x-w/2);
    if(tint){
      const flash=()=>context.drawImage(this.shadeOf(sprite,frame,flip,tint),left,y-h);
      flash();this.redraw.push(flash,flash,flash);return;
    }
    // やられた姿は、横に広がって縦につぶれる。
    const body=()=>{
      if(squash===1){drawArt(context,sprite,frame,x,y,flip);return;}
      const tall=Math.round(h*squash), wide=w+2;
      context.drawImage(this.shadeOf(sprite,frame,flip,'#none'),left-1,y-tall,wide,tall);
    };
    body();
    if(squash===1){context.globalAlpha*=.3;context.drawImage(this.shadeOf(sprite,frame,flip,''),left,y-h);context.globalAlpha=1;}
    this.redraw.push(body);
  }
  private paintLight(time: number){
    const key=(this.calm?0:Math.floor(time*8))+'|'+(this.bolts.length?this.now.toFixed(2):'');
    if(key===this.lightKey)return;
    this.lightKey=key;
    const context=this.lightInk, {width,height}=this.light;
    context.setTransform(1,0,0,1,0,0);context.globalCompositeOperation='source-over';context.fillStyle=this.options.kind==='fallen'?'#30325c':this.look.ambient;context.fillRect(0,0,width,height);
    // 室内は地の明るさを落とし、灯りの届くところとの差をつくる。
    if(!this.outdoors){context.fillStyle='#04030a';context.globalAlpha=.42;context.fillRect(0,0,width,height);context.globalAlpha=1;}
    context.setTransform(.5,0,0,.5,0,0);context.globalCompositeOperation='lighter';
    if(this.options.kind!=='fallen'){for(const lamp of this.lamps)drawGlow(context,lamp.color,lamp.x,lamp.y,lamp.r*this.flicker(lamp.x,time,lamp.flicker*.4),lamp.power*this.flicker(lamp.x,time,lamp.flicker));}
    else drawGlow(context,'#b9c4ff',this.w/2,this.ground-6,58,.9);
    for(const bolt of this.bolts){const t=(this.now-bolt.at)/bolt.span;if(t>0&&t<1)drawGlow(context,bolt.gold?'#ffd35a':'#9fe9ff',this.heroX()+(this.aim-this.heroX())*t,this.ground-14,44,.9);}
    context.setTransform(1,0,0,1,0,0);context.globalCompositeOperation='source-over';
    stepLight(context,this.stepped.getContext('2d'),this.steppedImage,0,0,this.w,this.h);
  }
  private paintBolts(context: CanvasRenderingContext2D,now: number){
    const x0=this.heroX()+9, x1=this.aim-2, y=this.ground-15;
    this.bolts=this.bolts.filter(bolt=>now<bolt.at+bolt.span);
    for(const bolt of this.bolts){
      const t=(now-bolt.at)/bolt.span;if(t<0)continue;
      const u=t*t*(1.6-.6*t), x=x0+(x1-x0)*u, py=y-bolt.lift*Math.sin(u*Math.PI)-Math.sin(u*Math.PI)*4, core=bolt.gold?'#ffd35a':'#9fe9ff';
      context.globalCompositeOperation='lighter';drawHalo(context,core,x,py,13,.6);context.globalCompositeOperation='source-over';
      // 光る十字星。
      const X=Math.round(x), Y=Math.round(py);
      context.fillStyle=core;context.fillRect(X-4,Y,9,1);context.fillRect(X,Y-4,1,9);context.fillRect(X-1,Y-1,3,3);context.fillStyle='#fff';context.fillRect(X-1,Y,3,1);context.fillRect(X,Y-1,1,3);
      if(!this.calm)for(let i=0;i<2;i++)this.particles.push({x:x-3,y:py+(Math.random()-.5)*4,vx:-18-Math.random()*18,vy:(Math.random()-.5)*12,g:0,life:.3,age:0,size:Math.random()<.4?2:1,color:i?core:'#ffffff',glow:true});
    }
  }
  /* 敵の一撃：斜めに走る3本の軌跡。 */
  private paintClaw(context: CanvasRenderingContext2D,x: number,now: number){
    const t=(now-this.claw)/.2;if(t<0||t>=1)return;
    const head=ease.out(clamp01(t*2)), tail=ease.inOut(clamp01(t*2-.8));
    for(let n=0;n<3;n++)for(let i=Math.round(tail*18);i<Math.round(head*18);i++){
      const thick=i>4&&i<14?2:1;
      context.fillStyle=n===1?'#ffffff':'#ffe3a8';context.fillRect(Math.round(x+10-i*.9+n*4-4),this.ground-24+i,thick,1);
    }
  }
  private paintGuard(context: CanvasRenderingContext2D,x: number,now: number){
    const age=now-this.flash.guard;if(age>.5||age<0)return;
    const y=this.ground-12, r=13+Math.round(ease.out(age/.5)*4);
    context.globalAlpha=1-age/.5;context.fillStyle='#bfe6ff';
    for(let i=0;i<40;i++){const angle=i/40*Math.PI*2;context.fillRect(Math.round(x+Math.cos(angle)*r),Math.round(y+Math.sin(angle)*r),1,1);}
    context.globalAlpha=1;
  }
  private paintGems(context: CanvasRenderingContext2D,now: number,heroX: number){
    this.gems=this.gems.filter(gem=>now-gem.at<.75);
    for(const gem of this.gems){
      const t=(now-gem.at)/.75;if(t<0)continue;
      const u=ease.inOut(t), x=Math.round(gem.x+(heroX-gem.x)*u+gem.side*Math.sin(t*Math.PI)), y=Math.round(gem.y-gem.lift*Math.sin(t*Math.PI)*1.2);
      context.fillStyle='#16324a';context.fillRect(x-2,y-2,5,5);context.fillStyle='#5698cc';context.fillRect(x-1,y-1,3,3);context.fillStyle='#cae6f5';context.fillRect(x-1,y-1,2,1);
    }
  }
  // 敵の名前の枠に数字が隠れないように、いちばん上の高さを決める。
  private top=16;
  private paintFloaters(context: CanvasRenderingContext2D,now: number){
    this.floaters=this.floaters.filter(item=>now-item.at<.8);
    for(const item of this.floaters){
      const age=now-item.at, y=item.y-(this.calm?4:ease.out(clamp01(age/.3))*9), hop=this.calm?0:Math.round(Math.sin(clamp01(age/.22)*Math.PI)*5);
      context.save();context.globalAlpha=clamp01((.8-age)*5);
      context.translate(Math.round(item.x),Math.round(Math.max(this.top,this.h<100?24:16,y)));context.translate(0,-hop);
      if(item.big)drawDigits(context,item.text,item.color);
      else{context.font=`8px "DungeonDot", sans-serif`;context.textAlign='center';context.textBaseline='alphabetic';
      context.fillStyle='#120d1a';for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[1,1],[-1,1],[1,-1],[-1,-1]])context.fillText(item.text,dx,dy);
      context.fillStyle=item.color;context.fillText(item.text,0,0);}
      context.restore();
    }
  }
  private rays(context: CanvasRenderingContext2D,x: number,ground: number,time: number){
    for(let i=0;i<4;i++){const half=6+i*5;context.globalAlpha=.05+.01*Math.sin(time*2+i);context.fillStyle='#ffe39a';context.fillRect(x-half,0,half*2,ground+3);}
    context.globalAlpha=1;
    if(!this.calm&&Math.random()<.2)this.particles.push({x:x-18+Math.random()*36,y:ground,vx:0,vy:-16-Math.random()*10,g:0,life:1.8,age:0,size:Math.random()<.3?2:1,color:'#fff0b8',glow:true});
  }
  private moonbeam(context: CanvasRenderingContext2D,x: number,ground: number){
    // 高い窓からまっすぐ差す月明かり。ふちを網点でほどき、床に光の輪を落とす。
    context.fillStyle='#b9c4ff';
    for(let y=0;y<ground+8;y++){
      const floor=y>ground-1, half=floor?Math.round(25*Math.sqrt(Math.max(0,1-((y-ground-3)/5)**2))):Math.round(9+y*.2);
      for(let i=-half;i<half;i++){const edge=(half-Math.abs(i+.5))/6;if(edge<1&&edge<(BAYER[(y&3)*4+((x+i)&3)]+.5)/16)continue;context.globalAlpha=floor?.2:.1;context.fillRect(Math.round(x)+i,y,1,1);}
    }
    context.globalAlpha=1;
  }
}
/* 群れの並び：[左右, 奥行き, 動きのずれ] */
const PACK=[[14,-3,.31],[-11,-4,.57]];
/* ダメージの数字。7×9ドットの太い字形を、縁取りと2色のぬり分けで描く。 */
const DIGITS=['.#####.##...####...####...####...####...####...##.#####.','...##....###...####.....##.....##.....##.....##...######','.#####.##...##.....##....##....##....##....##...#######','.#####.##...##.....##..####......##.....####...##.#####.','....##....###...####..##.##.##..##.#######....##.....##.','#######.##.....######......##.....##.....####...##.#####.','..####..##....##.....######.##...####...####...##.#####.','#######.....##....##.....##....##.....##.....##.....##..','.#####.##...####...##.#####.##...####...####...##.#####.','.#####.##...####...##.######.....##....##....##..####...'];
const DIGIT_CACHE=new Map<string, HTMLCanvasElement>();
function drawDigits(context: CanvasRenderingContext2D,text: string,color: string){
  const key=text+color;
  if(!DIGIT_CACHE.has(key)){
    const canvas=canvasOf(text.length*9+1,11), ink=canvas.getContext('2d');
    const each=(paint: (x: number,y: number)=>void)=>[...text].forEach((char,n)=>{const map=DIGITS[Number(char)];if(map)for(let i=0;i<map.length;i++)if(map[i]==='#')paint(1+n*9+i%7,1+Math.floor(i/7));});
    ink.fillStyle='#120d1a';each((x,y)=>{ink.fillRect(x-1,y,3,1);ink.fillRect(x,y-1,1,4);});
    each((x,y)=>{ink.fillStyle=y<4?'#ffffff':color;ink.fillRect(x,y,1,1);});
    DIGIT_CACHE.set(key,canvas);
  }
  const canvas=DIGIT_CACHE.get(key);
  context.drawImage(canvas,-Math.floor(canvas.width/2),-9);
}
function facePixelRock(x: number,y: number){
  const tone=smooth(x*.19,y*.26,44), chip=hash(Math.floor(x/3),Math.floor(y/2),45);
  return tone>.62?0x6f6672:tone>.45?chip>.7?0x5f5664:0x534b59:chip>.85?0x49414f:0x3b3543;
}
