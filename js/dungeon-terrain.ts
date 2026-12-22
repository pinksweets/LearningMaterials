/* js/dungeon-terrain.ts — 探究の迷宮の地形を1ドットずつ描く。
   床・壁・縁・影を座標から計算するので、同じ模様のくり返しが目立たず、部屋の形も自由に変えられる。
   DOM は canvas の生成だけに使い、ゲームの状態は読まない。 */

export interface Light { x: number; y: number; r: number; color: string; power: number; flicker: number }
export interface Prop { sprite: string; frame: number; x: number; y: number; glow?: string }
export interface Terrain { back: HTMLCanvasElement; front: HTMLCanvasElement; pools: { x: number; y: number }[]; shore: Uint8Array; lights: Light[]; torches: { x: number; y: number }[]; props: Prop[] }
type Face = 'brick' | 'rock' | 'mossy' | 'iron' | 'marble';
type Floor = 'slab' | 'cave' | 'earth' | 'plate' | 'star';
export interface Look {
  face: Face; floor: Floor; line: number; wall: number[]; cap: number[]; ground: number[]; void: number; pool: number[]; ambient: string; lamp: string; glow: string; torch: boolean; mote: string;
}
/* 色は暗い順。wall=壁面、cap=壁の上面のふち、ground=床、pool=水・溶岩・星空。 */
export const LOOKS: Look[]=[
  {face:'brick',floor:'slab',line:0x1b1822,wall:[0x332b36,0x4a3f47,0x63545a,0x7b6a69],cap:[0x7a6763,0xa8927f,0xd6c2a6],ground:[0x443b46,0x5a4f58,0x655960,0x74676a],void:0,
    pool:[0x16283a,0x1e3a4f,0x2f5b6e,0x6fa3a8],ambient:'#474a6e',lamp:'#ffd9a0',glow:'#ff9a45',torch:true,mote:'#ffdfae'},
  {face:'rock',floor:'cave',line:0x0d1526,wall:[0x1b2f49,0x29455f,0x3a627c,0x57879c],cap:[0x3f6a83,0x6496ac,0x9bcad2],ground:[0x24405a,0x31566c,0x3b6578,0x4c7a8a],void:0,
    pool:[0x0f3558,0x17557c,0x2a86a5,0x9fe6e2],ambient:'#35568a',lamp:'#ffe3b8',glow:'#58d8e8',torch:false,mote:'#9fe9f0'},
  {face:'mossy',floor:'earth',line:0x121a17,wall:[0x27332b,0x3a4a38,0x54643f,0x748250],cap:[0x4f6a3a,0x7a9a49,0xb3cc68],ground:[0x40392f,0x504736,0x584f3b,0x655b44],void:0,
    pool:[0x173f3b,0x23594b,0x3d8062,0xa9d98f],ambient:'#46695c',lamp:'#ffe7b0',glow:'#b8f06a',torch:true,mote:'#d8ff8a'},
  {face:'iron',floor:'plate',line:0x140b10,wall:[0x2b1920,0x42272b,0x5f3634,0x864c3e],cap:[0x5e3b39,0x8e5b49,0xcf8f5e],ground:[0x35212a,0x4a2f35,0x57383b,0x6b4744],void:0,
    pool:[0x4a1a1c,0x9c3322,0xd4622a,0xffc452],ambient:'#6a3d4c',lamp:'#ffd29a',glow:'#ff6a2a',torch:true,mote:'#ffb35a'},
  {face:'marble',floor:'star',line:0x14122b,wall:[0x25244f,0x38386f,0x50508f,0x7374b4],cap:[0x8d8acb,0xc6c3ea,0xfdf4e0],ground:[0x54549a,0x6d6db4,0x7b7bc2,0x9a9ada],void:-1,
    pool:[0x0d0b24,0x15123a,0x2a2360,0xffffff],ambient:'#6a66b4',lamp:'#fff0cf',glow:'#b9b4ff',torch:false,mote:'#e6e2ff'}
];
export const GOLD=[0x8a5a24,0xd9a13a,0xffe08a];

/* ---------- ノイズ ---------- */
export function hash(x: number,y: number,seed=0){
  let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(seed|0,2147483647-1274126177);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function smooth(x: number,y: number,seed=0){
  const x0=Math.floor(x), y0=Math.floor(y), u=x-x0, v=y-y0, a=u*u*(3-2*u), b=v*v*(3-2*v);
  const top=hash(x0,y0,seed)*(1-a)+hash(x0+1,y0,seed)*a, low=hash(x0,y0+1,seed)*(1-a)+hash(x0+1,y0+1,seed)*a;
  return top*(1-b)+low*b;
}
/* いちばん近い点を探す（岩の割れ目用）。戻り値は [点の番号, 境目までの近さ]。 */
function cellAt(px: number,py: number,size: number,seed: number,flat=1){
  const cx=Math.floor(px/size), cy=Math.floor(py*flat/size);
  let near=9e9, next=9e9, id=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const gx=cx+i, gy=cy+j, dx=(gx+.15+hash(gx,gy,seed)*.7)*size-px, dy=((gy+.15+hash(gx,gy,seed+1)*.7)*size-py*flat)*1.1, d=Math.hypot(dx,dy);
    if(d<near){next=near;near=d;id=hash(gx,gy,seed+2);}else if(d<next)next=d;
  }
  return [id,next-near];
}
export function shade(color: number,rate: number){
  const f=(n: number)=>Math.max(0,Math.min(255,Math.round(n*rate)));
  return f(color>>16)<<16|f(color>>8&255)<<8|f(color&255);
}

/* ---------- 壁面 ---------- */
/* fromTop=上端からの距離、height=壁の高さ（どちらもドット）。 */
export function facePixel(look: Look,px: number,py: number,fromTop: number,height: number,seed: number){
  const [dark,base,light,high]=look.wall, up=height-1-fromTop;
  let color=base;
  if(look.face==='rock'){
    const [id,gap]=cellAt(px,py,7,seed,1.25), above=cellAt(px,py-1,7,seed,1.25)[0], left=cellAt(px-1,py,7,seed,1.25)[0];
    color=gap<.75?dark:above!==id?(id>.5?high:light):left!==id&&id>.35?light:id>.72?light:id<.22?shade(base,.86):base;
  }else if(look.face==='marble'){
    // 大きな石積みと、上下をしめる金の帯。
    const course=Math.floor(fromTop/8), wide=16, x=px+(course%2?8:0), y=fromTop%8, bx=((x%wide)+wide)%wide, tone=hash(Math.floor(x/wide),course,seed);
    color=y===7||bx===15?dark:y===0||bx===0?high:tone>.7?light:base;
    if(y>0&&y<7&&Math.abs(smooth(px*.16+py*.1,py*.22,seed+4)-.5)<.025)color=light;
    if(up===3)color=GOLD[1];else if(up===4)color=GOLD[2];else if(up===2)color=GOLD[0];
  }else{
    // 0.5段ずつずらしたレンガ。幅と欠けを1つずつ変える。
    const tall=look.face==='iron'?5:4, course=Math.floor(py/tall), y=((py%tall)+tall)%tall;
    let x=px+Math.floor(hash(0,course,seed)*9), wide=9, block=Math.floor(x/18), inside=((x%18)+18)%18;
    const cut=6+Math.floor(hash(block,course,seed+1)*6);
    if(inside>=cut){wide=18-cut;inside-=cut;block=block*2+1;}else{wide=cut;block*=2;}
    const tone=hash(block,course,seed+2), edge=inside===wide-1;
    color=y===tall-1||edge?dark:y===0?(tone>.25?light:base):tone>.86?light:tone<.14?shade(base,.85):base;
    if(y===0&&inside===0&&tone>.5)color=base;
    if(y>0&&y<tall-1&&hash(px,py,seed+3)>.965)color=dark;
    if(look.face==='iron'){
      if(y===2&&(inside===1||inside===wide-3)&&tone>.4)color=high;
      if(tone>.975&&y>0&&!edge&&y<tall-1)color=[0xd2452a,0xf08a2c,0xd2452a][(inside+y)%3];
    }
    if(look.face==='mossy'){
      const moss=smooth(px*.13,py*.16,seed+5)+(up<4?.22:0)+(fromTop<4?.26:0)-(1-hash(px,py,seed+6))*.16;
      if(moss>.7)color=moss>.86&&y===0?0x8fb44f:y===tall-1?0x2f4a2c:0x557a3c;
    }
  }
  // 上は庇の影、下は床からの照り返しが届かない影。
  if(fromTop<2)color=shade(color,.62);else if(fromTop<4)color=shade(color,.82);
  if(up===0)color=look.line;else if(up<3&&look.face!=='marble')color=shade(color,.86);
  return color;
}

/* ---------- 床 ---------- */
export function floorPixel(look: Look,px: number,py: number,seed: number){
  const [dark,base,light,high]=look.ground, noise=hash(px,py,seed+9);
  if(look.floor==='slab'||look.floor==='plate'){
    // 2×2マスごとに石の敷き方を変える。
    const X=Math.floor(px/32), Y=Math.floor(py/32), kind=hash(X,Y,seed), u=((px%32)+32)%32, v=((py%32)+32)%32;
    let w=16, h=16, ox=0;
    if(kind<.3){h=16;w=v<16?16:32;ox=0;}else if(kind<.55){h=8;w=16;ox=Math.floor(v/8)%2?8:0;}else if(kind<.7){w=32;h=16;}else if(kind<.85){w=8;h=16;}
    const x=(u+ox)%w, y=v%h, ix=Math.floor((px+ox)/w), iy=Math.floor(py/h), tone=hash(ix,iy,seed+1+w);
    let color=tone>.78?light:tone<.2?shade(base,.93):base;
    if(x===w-1||y===h-1)color=dark;
    else if((y===0||x===0)&&hash(px>>1,py>>1,seed+2)>.22)color=look.floor==='plate'?light:tone>.5?high:light;
    // ひびは、ところどころの石にだけ入れる。
    if(hash(ix,iy,seed+3)>.8&&x>1&&y>1&&x<w-2&&y<h-2){
      const crack=smooth(px*.3,py*.3,seed+4)-smooth(px*.12+9,py*.12,seed+5);
      if(Math.abs(crack)<.035)color=dark;
    }
    if(look.floor==='plate'){
      if((x===2||x===w-4)&&(y===2||y===h-4)&&w>8&&h>8)color=high;
      const heat=smooth(px*.09,py*.09,seed+6);
      if(heat>.66&&(x===w-1||y===h-1))color=heat>.76?0xf08a2c:0xb23a26;
    }else if(noise>.985)color=dark;
    return color;
  }
  if(look.floor==='star'){
    const X=Math.floor(px/16), Y=Math.floor(py/16), u=((px%16)+16)%16, v=((py%16)+16)%16, odd=((X+Y)%2+2)%2;
    let color=odd?base:shade(base,.88);
    if(u===15||v===15)color=dark;else if(u===0||v===0)color=odd?light:base;
    const dx=Math.abs(u-7.5), dy=Math.abs(v-7.5);
    if(!odd&&hash(X,Y,seed)>.78){if(dx+dy<4.2&&Math.min(dx,dy)<1.1)color=dx+dy<1.6?GOLD[2]:GOLD[1];else if(Math.abs(dx+dy-6)<.6)color=light;}
    else if(noise>.985)color=light;
    return color;
  }
  if(look.floor==='cave'){
    const [id,gap]=cellAt(px,py,11,seed+3,1.35), above=cellAt(px,py-1,11,seed+3,1.35)[0];
    let color=id>.7?light:id<.25?shade(base,.92):base;
    if(gap<.6&&hash(px>>1,py>>1,seed)>.3)color=dark;else if(above!==id&&noise>.35)color=id>.4?high:light;
    if(noise>.98)color=dark;
    return color;
  }
  // 土の道に、敷石の名残と草がのぞく。
  const grass=smooth(px*.1,py*.12,seed+1)*.75+smooth(px*.3,py*.34,seed+2)*.25+(noise-.5)*.1;
  if(grass>.6){
    const blade=hash(px,py>>1,seed+4);
    return grass<.63?0x33482c:blade>.9?0x6d8f45:blade>.6?0x4b6c38:0x406032;
  }
  const [id,gap]=cellAt(px,py,9,seed+5,1.3), stone=id>.62;
  if(stone&&gap>1.1)return cellAt(px,py-1,9,seed+5,1.3)[1]<=1.1?0x79735f:id>.82?0x696451:0x625d4c;
  if(stone&&gap>.3)return dark;
  return noise>.93?high:noise<.07?dark:smooth(px*.22,py*.22,seed+7)>.55?light:base;
}

/* ---------- 地図全体 ---------- */
const CAP=5; // 壁の上面が、奥の床へはみ出すドット数
export function canvasOf(w: number,h: number){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;}
export function bakeTerrain(w: number,h: number,at: (x: number,y: number)=>string,look: Look,seed: number,busy: Set<string>=new Set()): Terrain {
  const W=w*16, H=h*16, back=canvasOf(W,H), front=canvasOf(W,H);
  const backContext=back.getContext('2d'), frontContext=front.getContext('2d'), image=backContext.createImageData(W,H), over=frontContext.createImageData(W,H);
  const wall=(x: number,y: number)=>at(x,y)==='#', facing=(x: number,y: number)=>wall(x,y)&&!wall(x,y+1);
  const rough=look.face==='rock'?1.7:look.face==='mossy'?1:0;
  // 壁の上面かどうか。岩場では縁をでこぼこにする。
  const top=(px: number,py: number)=>{
    if(rough){px+=Math.round((smooth(px*.23,py*.23,seed+21)-.5)*2*rough);py+=Math.round((smooth(px*.23+40,py*.23,seed+22)-.5)*1.4*rough);}
    const x=Math.floor(px/16), y=Math.floor((py+CAP)/16);
    return wall(x,y)&&(!facing(x,y)||(((py+CAP)%16)+16)%16<CAP);
  };
  const put=(target: ImageData,px: number,py: number,color: number,alpha=255)=>{const i=(py*W+px)*4;target.data[i]=color>>16;target.data[i+1]=color>>8&255;target.data[i+2]=color&255;target.data[i+3]=alpha;};
  const topMap=new Uint8Array((W+12)*(H+12)), M=W+12, isTop=(px: number,py: number)=>topMap[(py+6)*M+px+6]===1;
  for(let py=-6;py<H+6;py++)for(let px=-6;px<W+6;px++)topMap[(py+6)*M+px+6]=top(px,py)?1:0;
  for(let py=0;py<H;py++)for(let px=0;px<W;px++){
    const x=px>>4, y=py>>4, kind=at(x,y), v=py&15, u=px&15;
    if(isTop(px,py)){
      // ふちまでの距離で、輪郭・石のふち・内側の闇を描き分ける。
      let ring=9, side='';
      for(let d=1;d<=5&&ring===9;d++){
        if(!isTop(px,py+d)){ring=d;side='s';}else if(!isTop(px,py-d)){ring=d;side='n';}
        else if(!isTop(px-d,py)){ring=d;side='w';}else if(!isTop(px+d,py)){ring=d;side='e';}
        else if(!isTop(px-d,py-d)||!isTop(px+d,py-d)||!isTop(px-d,py+d)||!isTop(px+d,py+d)){ring=d;side='c';}
      }
      let color=look.void;
      if(ring<=5){
        const along=side==='n'||side==='s'||side==='c'?px:py, size=side==='w'||side==='e'?8:9, joint=((along+Math.floor(hash(Math.floor(along/size),side.charCodeAt(0),seed)*3))%size+size)%size===0;
        color=ring===1||ring===5?look.line:ring===2?(side==='s'?look.cap[2]:side==='n'?look.cap[1]:look.cap[1]):ring===3?look.cap[1]:look.cap[0];
        if(ring>1&&ring<5&&joint&&look.face!=='rock')color=ring===4?look.line:look.cap[0];
        if(look.face==='rock'&&ring>1&&ring<5&&hash(px>>1,py>>1,seed+31)>.8)color=look.cap[ring===2?1:0];
        if(look.face==='mossy'&&ring>1&&ring<5&&smooth(px*.2,py*.2,seed+32)<.38)color=[0x5b5a4c,0x7d7a66,0xa39d82][4-ring];
        if(look.face==='marble'&&ring===3)color=GOLD[side==='s'?2:1];
      }
      // 星の塔の壁は、外側へ厚みを見せながら夜空に消える。
      if(color<0){
        let gap=9;for(let d=6;d<=9&&gap===9;d++)if(!isTop(px,py-d)||!isTop(px-d,py)||!isTop(px+d,py)||!isTop(px,py+d))gap=d;
        if(gap<9&&(gap-5)/4<=BAYER[(py&3)*4+(px&3)]/16+.2)color=shade(look.wall[0],1.05-(gap-5)*.16);
      }
      if(color>=0){put(image,px,py,color);if(kind!=='#')put(over,px,py,color);}
      continue;
    }
    if(kind==='#'){
      // 壁面。縁がへこんだ岩場では、上のマスの分もここで埋める。
      const front_=facing(x,y);
      put(image,px,py,front_?facePixel(look,px,py,v,16,seed):facePixel(look,px,py,Math.min(15,v+8),16,seed));
      continue;
    }
    if(kind==='~'){
      // 岸の断面。水面そのものは、毎フレーム動かすので別に描く。
      // 岩場と森では、岸をまるく、でこぼこにする。
      if(look.floor!=='star'){
        const edge=(dx: number,dy: number)=>at(x+dx,y+dy)==='.', wave=rough?1.4+smooth(px*.27,py*.27,seed+41)*3.6:Math.max(0,smooth(px*.31,py*.31,seed+41)*4.4-1.7), round=rough?6.5:3.5;
        const sides=[edge(-1,0)?u:99,edge(1,0)?15-u:99,edge(0,-1)?v:99,edge(0,1)?15-v:99], gap=Math.min(...sides);
        const near=[[0,2,0],[1,2,1],[0,3,2],[1,3,3]].map(([a,b])=>sides[a]<round&&sides[b]<round?round-Math.hypot(Math.max(0,round-sides[a]),Math.max(0,round-sides[b])):99);
        const bank=Math.min(gap,...near);
        if(bank<wave){put(image,px,py,floorPixel(look,px,py,seed));continue;}
        if(bank<wave+1){put(image,px,py,look.ground[3]);continue;}
        if(edge(0,-1)&&v<wave+4){put(image,px,py,v>=wave+3?look.line:shade(look.ground[0],.8));continue;}
        continue;
      }
      // 星の塔では、床の厚みが下の闇へ溶けていく。
      if(at(x,y-1)==='.'&&v<11&&(v<6||(v-6)/6<BAYER[(py&3)*4+(px&3)]/16))put(image,px,py,v===0?look.ground[3]:shade(facePixel(look,px,py+3,v+4,99,seed),1-v*.075));
      continue;
    }
    let color=floorPixel(look,px,py,seed), dim=1;
    // 壁ぎわの影。奥の壁からは長く、左右の壁からは短く落とす。
    if(wall(x,y-1)&&v<6)dim*=[.5,.6,.7,.8,.88,.95][v];
    if(wall(x-1,y)&&u<4)dim*=[.66,.76,.87,.95][u];
    if(wall(x+1,y)&&u>12)dim*=[.93,.85,.74][u-13];
    if(wall(x-1,y-1)&&!wall(x,y-1)&&!wall(x-1,y)&&u+v<5)dim*=.8;
    if(look.floor==='star'&&at(x,y+1)==='~'&&v>13)color=v===15?look.ground[3]:look.ground[2];
    if(look.floor==='star'&&(at(x-1,y)==='~'&&u===0||at(x+1,y)==='~'&&u===15))color=look.ground[3];
    put(image,px,py,shade(color,dim));
  }
  // 水面の各ドットから岸までの近さ。1〜3=岸ぎわ、+8=奥の岸の影の中。
  const shore=new Uint8Array(W*H), dry=(px: number,py: number)=>px<0||py<0||px>=W||py>=H||image.data[(py*W+px)*4+3]>0;
  for(let py=0;py<H;py++)for(let px=0;px<W;px++)if(at(px>>4,py>>4)==='~'&&!dry(px,py)){
    let near=0;
    for(let d=1;d<=3&&!near;d++)if(dry(px-d,py)||dry(px+d,py)||dry(px,py+d)||dry(px,py-d)||dry(px-d,py-d)||dry(px+d,py-d)||dry(px-d,py+d)||dry(px+d,py+d))near=d;
    shore[py*W+px]=near+(dry(px,py-1)||dry(px,py-2)||dry(px,py-3)||dry(px,py-4)?8:0);
  }
  backContext.putImageData(image,0,0);frontContext.putImageData(over,0,0);

  const out: Terrain={back,front,shore,pools:[],lights:[],torches:[],props:[]};
  let last=-9;
  for(let y=0;y<h;y++){
    last=-9;
    for(let x=0;x<w;x++){
      const kind=at(x,y), roll=hash(x,y,seed+50), free=!busy.has(x+','+y);
      if(kind==='~'){
        out.pools.push({x,y});
        if(look.floor!=='slab'&&look.floor!=='star'&&(x+y)%2===0)out.lights.push({x:x*16+8,y:y*16+8,r:look.floor==='plate'?46:30,color:look.glow,power:look.floor==='plate'?.55:.28,flicker:.06});
        continue;
      }
      if(facing(x,y)&&at(x,y+1)==='.'){
        const wide=wall(x-1,y)&&wall(x+1,y);
        if(look.torch&&wide&&x-last>=4&&roll>.3){last=x;out.torches.push({x:x*16+8,y:y*16+12});out.lights.push({x:x*16+8,y:y*16+12,r:58,color:look.floor==='plate'?look.glow:'#ff9a45',power:.8,flicker:.1});}
        else if(wide&&roll<.2&&look.floor==='slab')out.props.push({sprite:roll<.1?'shelf':'banner',frame:Math.floor(roll*400)%3,x:x*16+8,y:roll<.1?y*16+16:y*16+15});
        else if(wide&&roll<.12&&look.floor==='star')out.props.push({sprite:'shelf',frame:Math.floor(roll*400)%3,x:x*16+8,y:y*16+16});
      }
      if(kind!=='.'||!free)continue;
      const corner=wall(x,y-1)&&(wall(x-1,y)||wall(x+1,y)), beside=wall(x,y-1)||wall(x-1,y)||wall(x+1,y);
      const add=(sprite: string,frame: number,glow?: string,dx=0,dy=0)=>{out.props.push({sprite,frame,x:x*16+8+dx,y:y*16+14+dy,glow});if(glow)out.lights.push({x:x*16+8+dx,y:y*16+8+dy,r:34,color:glow,power:.5,flicker:.03});};
      if(look.floor==='cave'){if(corner&&roll<.6)add('crystal',roll<.3?0:1,'#5fe0ee');else if(roll>.93)add('pebble',roll>.965?0:1,undefined,0,-2);}
      else if(look.floor==='earth'){if(corner&&roll<.5)add('shroom',roll<.3?0:1,roll<.3?'#66e6d6':undefined);else if(roll>.72)add('grass',Math.floor(roll*100)%3,undefined,Math.round((roll-.86)*40),-1);}
      else if(look.floor==='slab'){if(corner&&roll<.28)add(roll<.16?'crate':'books',0);else if(roll>.95)add(roll>.975?'bone':'pebble',0,undefined,2,-3);}
      else if(look.floor==='plate'){if(roll>.94)add('pebble',roll>.97?0:1,undefined,0,-2);else if(corner&&roll<.2)add('bone',0,undefined,0,-2);}
      else if(beside&&corner&&roll<.4)add('candle',0,'#ffd98a');
    }
  }
  return out;
}

/* ---------- 横から見た広間（戦闘・拠点などの場面） ---------- */
export function bakeHall(w: number,h: number,ground: number,look: Look,seed: number){
  const canvas=canvasOf(w,h), context=canvas.getContext('2d'), image=context.createImageData(w,h);
  for(let py=0;py<h;py++)for(let px=0;px<w;px++){
    let color: number;
    if(py<ground){
      color=facePixel(look,px,py,Math.max(5,py+5),ground+5,seed);
      // 天井に向かって暗くし、奥行きを出す。
      color=shade(color,.42+.5*Math.min(1,py/(ground*.75)));
    }else{
      const depth=py-ground;
      color=floorPixel(look,px,Math.round(depth*1.35),seed);
      if(color===GOLD[1]||color===GOLD[2])color=look.ground[1]; // 床の星は、横からの場面では切れて見えるので描かない
      color=shade(color,depth<7?.55+depth*.065:1);
    }
    const i=(py*w+px)*4;image.data[i]=color>>16;image.data[i+1]=color>>8&255;image.data[i+2]=color&255;image.data[i+3]=255;
  }
  context.putImageData(image,0,0);
  return canvas;
}

/* ---------- 水面・溶岩・星空（1マスぶんを、地図全体で続く模様として描く） ---------- */
export function poolPixel(look: Look,px: number,py: number,time: number,seed: number,shore=0){
  const [deep,mid,light,high]=look.pool;
  if(look.floor==='star'){
    const star=hash(px,py,seed+70);
    if(star>.991){const beat=Math.sin(time*(1+star*40%2)+star*900);return beat>.2?high:0x8d86d8;}
    const cloud=smooth(px*.05+time*.02,py*.06,seed+71)*.6+smooth(px*.12,py*.13+time*.015,seed+72)*.4;
    return cloud>.6?light:cloud>.48?mid:deep;
  }
  if(look.floor==='plate'){
    // 溶岩：黒い皮がゆっくり流れ、割れ目だけが明るい。
    const a=smooth(px*.12+time*.12,py*.18+time*.05,seed+61), b=smooth(px*.14-time*.1,py*.2+time*.04,seed+62), ridge=Math.abs(a-b), crust=smooth(px*.1+time*.05,py*.15,seed+63);
    // 岸ぎわは冷えて黒く固まり、ところどころだけ赤く光る。
    if((shore&7)===1)return a>.62?mid:shade(deep,.7);
    return ridge<.022?high:ridge<.075?light:crust>.47&&ridge>.13?deep:mid;
  }
  // 水：静かな面に、横へのびる照り返しがともっては消える。
  const bayer=(BAYER[(py&3)*4+(px&3)]+.5)/16-.5, body=smooth(px*.045+time*.05,py*.08,seed+61)+bayer*.16;
  const edge=shore&7, shadow=shore&8;
  let color=body>.56?mid:deep;
  if(shadow)return body>.7?deep:shade(deep,.72);
  // 岸に寄せる波。明るい線が、ところどころで切れながら行き来する。
  const lap=smooth(px*.16+time*.35,py*.16-time*.22,seed+66);
  if(edge===1&&lap>.4)return light;
  if(edge===2&&lap>.66)return light;
  const row=Math.floor(py/3), shift=Math.floor(hash(0,row,seed+64)*22), cell=Math.floor((px+shift)/22), pick=hash(cell,row,seed+65);
  if(py%3===1&&pick>.45&&edge!==1){
    const wave=Math.sin(time*(.7+pick*.6)+pick*60), half=wave*(2+pick*5), from=Math.abs(((px+shift)%22)-11+Math.sin(time*.5+pick*30)*2);
    if(from<half)color=from<half-3&&wave>.8?high:light;
  }
  return color;
}
/* 4×4の網点。なめらかな変化を、ドットの粗さのまま段階に置きかえる。 */
export const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
