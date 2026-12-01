/* 教科書写真をもとにしたオリジナル模式図。外部画像・フォント不要。 */
import { escapeHtml } from './utils.js';

function text(x: number,y: number,value: string,size=22){return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}">${escapeHtml(value)}</text>`;}
function box(x: number,y: number,w: number,h: number,lines: string[],color='#e4f5ee'){
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${color}" stroke="#55756b" stroke-width="2"/>`+lines.map((s,i)=>text(x+w/2,y+h/2+(i-(lines.length-1)/2)*28+8,s)).join('');
}
function arrow(x1: number,y1: number,x2: number,y2: number,color='#356a94'){
  const a=Math.atan2(y2-y1,x2-x1),s=12;
  return `<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="4"/><path d="M${x2-s*Math.cos(a-.5)} ${y2-s*Math.sin(a-.5)} L${x2} ${y2} L${x2-s*Math.cos(a+.5)} ${y2-s*Math.sin(a+.5)}" fill="none" stroke="${color}" stroke-width="4"/>`;
}

export function bioDiagram(kind: string){
  let title='',desc='',drawing='',height=440;
  let alternative: string | undefined;
  switch(kind){
    case 'finalMealResponse': {
      title='食後の血糖値とインスリン濃度（模式図）';
      desc='横軸は食事からの時間。実線は血糖値、破線はインスリン濃度。縦方向はそれぞれ別の尺度での変化を示すよ。';
      alternative=desc+' Aは両方が上がった後に食前の水準へ近づく。Bは実線が上がって高く残り、破線はほぼ横ばい。Cは両方が上がり、実線は高く残る。';
      const responses = [
        ['M0 73 H82 C130 73 150 23 220 23 S310 72 410 73', 'M0 87 H82 C140 87 175 38 230 38 S333 87 410 87'],
        ['M0 69 H82 C130 69 155 17 240 17 S343 24 410 24', 'M0 89 H82 C180 89 250 87 410 89'],
        ['M0 69 H82 C130 69 155 14 240 14 S340 31 410 32', 'M0 88 H82 C148 88 172 46 240 46 S339 62 410 64'],
      ];
      const line = (d: string, color: string, insulin=false) =>
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="4"${insulin?' stroke-dasharray="9 6"':''}/>`;
      drawing = line('M76 28 H132','#225c8a') + text(179,35,'血糖値',21)
        + line('M270 28 H326','#ac4a12',true) + text(420,35,'インスリン濃度',21)
        + responses.map(([glucose, insulin], index) => `<g transform="translate(100 ${58 + index * 125})">
          ${text(-52,54,['A','B','C'][index],30)}
          ${arrow(0,98,0,4,'#64748b')}${arrow(0,98,445,98,'#64748b')}
          <path d="M82 4 V98" stroke="#64748b" stroke-width="1.5" stroke-dasharray="4 4"/>
          ${line(glucose,'#225c8a')}${line(insulin,'#ac4a12',true)}
          ${text(82,120,'食事',19)}${text(413,120,'時間',19)}
        </g>`).join('');
      height=447;
      break;
    }
    case 'homeostasis':
      title='恒常性：変化を感じて、調節する';
      desc='体内環境の変化を神経系や内分泌系が感じ、器官が調節して一定の範囲に保つ。免疫は異物を排除する。';
      drawing=box(150,20,300,65,['体内環境が変化'])+arrow(300,85,300,120)+box(90,120,420,80,['神経系・内分泌系','変化を感じ、調節を伝える'])+arrow(300,200,300,235)+box(90,235,420,80,['さまざまな器官が連携','体内環境を一定の範囲に保つ'])+box(90,350,420,65,['免疫：入り込んだ異物を排除']);
      break;
    case 'temperature':
      title='気温と体温の関係（模式図）';
      desc='横軸は気温、縦軸は体温。ネコの体温はほぼ一定、トカゲの体温は気温とともに変化する。正確な測定値ではない。';
      drawing=arrow(85,340,550,340,'#475569')+arrow(85,340,85,35,'#475569')+text(315,405,'気温 →')+text(42,185,'体温',20)+`<path d="M110 100 L520 85" fill="none" stroke="#b8394e" stroke-width="5"/><path d="M110 300 L510 145" fill="none" stroke="#278264" stroke-width="5"/>`+text(300,70,'ネコ',24)+text(345,265,'トカゲ',24)+text(310,370,'低い　　　　　　　　　高い',18);
      break;
    case 'fluid':
    case 'fluidQuestion': {
      const quiz=kind==='fluidQuestion';
      title=quiz?'A・B・Cはどの体液？':'体液の流れ：血液 ↔ 組織液 → リンパ液';
      desc=quiz?'Aは血管内、Bは細胞の周り、Cはリンパ管内の体液。AとBの間で物質を交換し、Bの一部はCとなってAへ戻る。':'血しょうの一部が組織液となり、細胞と酸素・栄養分・老廃物を交換する。組織液の大部分は毛細血管へ、一部はリンパ管を経て血液へ戻る。';
      drawing=box(40,25,240,75,[quiz?'A（血管内）':'血液（血管内）'],'#ffe3e7')+box(40,175,240,85,[quiz?'B（細胞の周り）':'組織液'],'#fff2cf')+arrow(75,100,75,175)+arrow(245,175,245,100)+text(160,133,'しみ出す ↓',20)+text(160,160,'↑ 大部分は戻る',20)+box(335,175,230,85,[quiz?'C（リンパ管内）':'リンパ液'],'#e4f5ee')+arrow(280,215,335,215)+text(310,195,'一部',18)+`<path d="M450 175 L450 65" fill="none" stroke="#356a94" stroke-width="4"/>`+arrow(450,65,280,65)+text(425,45,'血液へ戻る',20)+box(40,360,240,65,['からだの細胞'])+arrow(75,260,75,360)+arrow(245,360,245,260)+text(160,300,'酸素・栄養分 ↓',20)+text(160,335,'↑ 老廃物・CO₂',20);
      height=450;break;
    }
    case 'blood':
      title='血液：液体成分と有形成分';
      desc='血しょうは液体成分。赤血球は酸素運搬、白血球は免疫、血小板は血液凝固に関わる。';
      drawing=box(180,15,240,65,['血液'],'#ffe3e7')+arrow(240,80,155,125)+arrow(360,80,445,125)+box(35,130,240,95,['血しょう','水・栄養分・老廃物'])+box(325,130,240,65,['有形成分'],'#ffe3e7')+arrow(445,195,445,225)+box(325,225,240,55,['赤血球：酸素運搬'],'#ffe3e7')+box(325,290,240,55,['白血球：免疫'],'#ede5ff')+box(325,355,240,55,['血小板：凝固'],'#fff2cf')+text(155,270,'ヒトの成熟赤血球：核なし',17)+text(155,305,'白血球：核あり',18)+text(155,340,'血小板：細胞の断片',18);
      break;
    case 'clot':
      title='血液凝固：傷口を網でふさぐ';
      desc='血小板が傷口に集まり、凝固反応でできたフィブリンの網に血球が絡んで血ぺいとなる。血ぺいが沈んだ上澄みは血清。';
      drawing=box(105,15,390,65,['① 血小板が傷口に集まる'],'#fff2cf')+arrow(300,80,300,110)+box(105,110,390,65,['② フィブリンの網ができる'])+arrow(300,175,300,205)+box(105,205,390,65,['③ 血球が絡み、血ぺいに'],'#ffe3e7')+arrow(300,270,300,300)+box(75,300,450,75,['傷口をふさぎ、出血を止める'])+text(300,415,'凝固後の上澄み＝血清',22);
      break;
    case 'circulation':
      title='循環：右から肺へ、左から全身へ';
      desc='右心房から右心室、肺動脈、肺、肺静脈、左心房、左心室、大動脈、全身の組織、大静脈の順に巡る。赤は酸素が多い血液、青は少ない血液。';
      drawing=box(200,15,200,55,['肺'],'#e4f5ee')+box(45,145,190,70,['右心室'],'#dbeeff')+box(365,145,190,70,['左心房'],'#ffe3e7')+arrow(150,145,235,70)+text(115,100,'肺動脈',20)+arrow(365,70,460,145,'#b8394e')+text(485,100,'肺静脈',20)+box(45,285,190,70,['右心房'],'#dbeeff')+box(365,285,190,70,['左心室'],'#ffe3e7')+arrow(140,285,140,215)+arrow(460,215,460,285,'#b8394e')+box(190,410,220,65,['全身の組織'],'#fff2cf')+arrow(410,355,350,410,'#b8394e')+text(465,390,'大動脈',20)+arrow(250,410,190,355)+text(110,390,'大静脈',20)+text(300,255,'心臓',24)+text(300,525,'動脈＝心臓から出る ／ 静脈＝心臓へ戻る',20);
      height=550;break;
    case 'oxygen':
      title='ヘモグロビンは酸素の運び手';
      desc='酸素が多い肺ではヘモグロビンが酸素と結合し、酸素が少ない組織では酸素ヘモグロビンから酸素が離れる。二酸化炭素は主に血しょう中を炭酸水素イオンとして運ばれる。';
      drawing=box(60,20,480,80,['肺：酸素が多い','ヘモグロビン＋酸素 → 結合'],'#ffe3e7')+arrow(300,100,300,140,'#b8394e')+box(100,140,400,65,['赤血球で酸素を運ぶ'],'#ffe3e7')+arrow(300,205,300,245,'#b8394e')+box(60,245,480,80,['組織：酸素が少ない','酸素ヘモグロビン → 酸素が離れる'])+text(300,385,'酸素：赤血球のヘモグロビン',21)+text(300,420,'二酸化炭素：主に血しょう中のイオン',21);
      height=450;break;
    case 'liver':
      title='肝臓：蓄える・つくる・分解する';
      desc='血糖が高いとグルコースをグリコーゲンとして蓄え、低いとグリコーゲンを分解する。血しょうタンパク質を合成し、アンモニアを尿素に変える。';
      drawing=box(55,20,490,70,['消化管 → 肝門脈 → 肝臓'])+box(40,130,235,80,['血糖が高い','グルコース'],'#fff2cf')+box(325,130,235,80,['グリコーゲン','肝臓に蓄える'])+arrow(275,150,325,150)+arrow(325,195,275,195)+text(300,255,'血糖が低いと分解し、血液へ',21)+box(55,290,490,65,['血しょうタンパク質を合成'])+box(55,375,490,80,['アンモニア → 尿素','肝臓で変え、腎臓から排出'],'#ffe3e7')+text(300,505,'アルコールなど有害な物質も分解',21);
      height=530;break;
    case 'kidney':
      title='腎臓：ろ過して、必要なものを戻す';
      desc='糸球体からボーマンのうへろ過され原尿ができる。血球や大きなタンパク質は通常ほとんど通らない。細尿管などで水やグルコースを再吸収し、残りが尿になる。';
      drawing=box(55,15,490,65,['血液 → 糸球体'],'#ffe3e7')+arrow(300,80,300,120)+text(455,105,'① ろ過',20)+box(55,120,490,85,['ボーマンのう：原尿','水・グルコース・尿素など'],'#fff2cf')+arrow(300,205,300,245)+box(55,245,300,85,['細尿管・集合管','② 再吸収'])+arrow(355,270,460,270,'#b8394e')+box(400,300,165,65,['血液へ'],'#ffe3e7')+text(465,235,'必要な成分',18)+arrow(460,270,460,300,'#b8394e')+arrow(200,330,200,380)+box(55,380,490,75,['③ 尿として排出','輸尿管 → ぼうこう → 尿道'])+text(300,505,'原尿のグルコースは通常すべて再吸収',21);
      height=530;break;
    default:return '';
  }
  return `<figure class="bioFigure" data-bio-diagram="${escapeHtml(kind)}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 ${height}" role="img" aria-label="${escapeHtml(title+'。'+(alternative ?? desc))}"><rect width="600" height="${height}" rx="16" fill="#f8fbfa"/><g fill="#203c36" font-family="sans-serif">${drawing}</g></svg><figcaption><strong>${escapeHtml(title)}</strong><span>${escapeHtml(desc)}</span></figcaption></figure>`;
}
