import { createRegistry } from "./_registry.js";
const HQ = createRegistry();

const SUBJECT = "📘 LEAP Basic 必携英単語";

const COURSE_DEFS = [
  {
    id: 1,
    label: "Course 1｜意味・ニュアンス",
    desc: "見出語から基本の意味を思い出し、語の中心イメージをつかむ"
  },
  {
    id: 2,
    label: "Course 2｜フレーズ・例文",
    desc: "意味を復習しながら、オリジナル例文メモで使い方につなげる"
  },
  {
    id: 3,
    label: "Course 3｜語法・Tip",
    desc: "意味と用例を復習し、つづりや語のまとまりを手がかりに定着させる"
  }
];

function uniqueChoices(entries, index, valueIndex) {
  const correct = entries[index][valueIndex];
  const values = [correct];
  const offsets = [7, 13, 19, 23, 29, 31, 37, 41];
  for (const offset of offsets) {
    const candidate = entries[(index + offset) % entries.length][valueIndex];
    if (!values.includes(candidate)) values.push(candidate);
    if (values.length === 4) break;
  }
  for (let i = 1; values.length < 4 && i < entries.length; i += 1) {
    const candidate = entries[(index + i) % entries.length][valueIndex];
    if (!values.includes(candidate)) values.push(candidate);
  }
  const shift = entries[index][0] % values.length;
  const choices = values.slice(shift).concat(values.slice(0, shift));
  return { choices, answer: choices.indexOf(correct) };
}

function partRole(part) {
  if (part === 1) return "日常英語の土台になる基本語・熟語";
  if (part <= 3) return "英作文や会話で自分から使いたい発信語彙";
  return "読解やリスニングで意味をつかみたい受信語彙";
}

function nuanceFor(part, headword, meaning) {
  if (/\s/.test(headword)) {
    return `「${headword}」は複数語を一まとまりとして覚えるのがコツです。`;
  }
  if (/[、・／/]/.test(meaning)) {
    return `意味が複数あるので、まず「${meaning}」を中心に文脈で選び分けよう。`;
  }
  return `${partRole(part)}です。中心の意味「${meaning}」を最初の手がかりにしよう。`;
}

/* 例文は tools/leap-examples.txt の [ ] で囲んだ部分が見出語にあたる。問題では空所にし、解説では囲みを外す。 */
function usageExample(sentence) {
  return {
    prompt: sentence.replace(/\[[^\]]+\]/g, "（　）"),
    completed: sentence.replace(/[[\]]/g, "")
  };
}

function spellingTip(headword) {
  const lower = headword.toLowerCase();
  if (/\s/.test(headword)) return `空白で分かれる語を、意味のまとまりごと音読しよう：${headword}`;
  const suffixes = [
    ["tion", "語尾の -tion"],
    ["ment", "語尾の -ment"],
    ["ness", "語尾の -ness"],
    ["able", "語尾の -able"],
    ["ful", "語尾の -ful"],
    ["less", "語尾の -less"],
    ["ous", "語尾の -ous"],
    ["ive", "語尾の -ive"],
    ["ly", "語尾の -ly"],
    ["er", "最後の -er"],
    ["or", "最後の -or"]
  ];
  for (const [suffix, tip] of suffixes) {
    if (lower.length > suffix.length + 2 && lower.endsWith(suffix)) return `${tip}をつづりのまとまりとして確認しよう。`;
  }
  const prefixes = [
    ["un", "先頭の un-"],
    ["re", "先頭の re-"],
    ["dis", "先頭の dis-"],
    ["pre", "先頭の pre-"],
    ["inter", "先頭の inter-"]
  ];
  for (const [prefix, tip] of prefixes) {
    if (lower.length > prefix.length + 3 && lower.startsWith(prefix)) return `${tip}をつづりのまとまりとして確認しよう。`;
  }
  if (headword.length >= 10) return `長いつづりは ${headword.slice(0, Math.ceil(headword.length / 2))} / ${headword.slice(Math.ceil(headword.length / 2))} に分けて確認しよう。`;
  return `最初の文字「${headword.charAt(0)}」と最後の文字「${headword.charAt(headword.length - 1)}」を意識して、声に出しながら書こう。`;
}

function makeCourse1Question(part, entries, index) {
  const [number, headword, meaning, sentence, translation] = entries[index];
  const { choices, answer } = uniqueChoices(entries, index, 2);
  const usage = usageExample(sentence);
  return {
    type: "yon",
    lv: "基礎",
    q: `LEAP Basic 見出番号 ${number}。「${headword}」の基本的な意味に最も近いものは？`,
    choices,
    a: answer,
    time: 30,
    exp: `「${headword}」は「${meaning}」を表します。${nuanceFor(part, headword, meaning)} 例文：${usage.completed}（${translation}）`,
    hint: `例文の中で意味を考えてみよう。${usage.completed}`
  };
}

function makeCourse2Question(part, entries, index) {
  const [number, headword, meaning, sentence, translation] = entries[index];
  const { choices, answer } = uniqueChoices(entries, index, 1);
  const usage = usageExample(sentence);
  return {
    type: "yon",
    lv: "標準",
    q: `「${meaning}」を表す見出語を選び、例文を完成させよう。\n${usage.prompt}\n（${translation}）`,
    choices,
    a: answer,
    time: 30,
    exp: `完成例：${usage.completed}（${translation}） この文では「${headword}」を「${meaning}」の意味で使っています。自分の場面に置き換えた英文も1つ作ってみよう。`,
    hint: `Course 1で確認した意味から、見出語の形を思い出そう。`
  };
}

function makeCourse3Question(part, entries, index) {
  const [number, headword, meaning, sentence, translation] = entries[index];
  const { choices, answer } = uniqueChoices(entries, index, 1);
  const tip = spellingTip(headword);
  const usage = usageExample(sentence);
  return {
    type: "ana",
    lv: "発展",
    q: `見出番号 ${number}。「${meaning}」に当たる見出語は？ Tip：${tip}`,
    choices,
    a: answer,
    time: 30,
    exp: `答えは「${headword}」。使い方メモ：${usage.completed}（${translation}） この用例と語の形を一緒に覚えよう。Tip：${tip}`,
    hint: `例文メモを思い出し、つづりのまとまりから候補をしぼろう。`
  };
}

function questionsForCourse(part, courseId, entries) {
  return entries.map((_, index) => {
    if (courseId === 1) return makeCourse1Question(part, entries, index);
    if (courseId === 2) return makeCourse2Question(part, entries, index);
    return makeCourse3Question(part, entries, index);
  });
}

function registerLeapPart(HQ, config) {
  let order = config.startOrder;
  for (const course of COURSE_DEFS) {
    for (const week of config.weeks) {
      const first = week.entries[0][0];
      const last = week.entries[week.entries.length - 1][0];
      HQ.registerUnit({
        id: `lbp${config.part}c${course.id}w${week.week}`,
        subject: SUBJECT,
        group: `Part ${config.part} ${config.partTitle}｜${course.label}`,
        title: `Week ${week.week}｜見出番号 ${first}～${last}`,
        desc: `${course.desc}（${week.entries.length}語・句）`,
        order,
        questions: questionsForCourse(config.part, course.id, week.entries),
        cards: []
      });
      order += 1;
    }
  }
}

// 数研出版の許諾済み見出語一覧から生成。問題・例文メモ・Tipは独自生成。
const weeks = [
  {
    "week": 1,
    "entries": [
      [
        701,
        "fish",
        "魚",
        "We caught a big [fish] in the river.",
        "私たちは川で大きな魚を捕まえた。"
      ],
      [
        702,
        "insect",
        "昆虫",
        "An ant is a very small [insect].",
        "アリはとても小さな昆虫だ。"
      ],
      [
        703,
        "plant",
        "植物",
        "This [plant] needs a lot of water.",
        "この植物はたくさんの水を必要とする。"
      ],
      [
        704,
        "seed",
        "種",
        "The bird dropped a [seed] in our garden.",
        "鳥がうちの庭に種を落とした。"
      ],
      [
        705,
        "harvest",
        "収穫",
        "We had a good rice [harvest] this year.",
        "今年は米の収穫がよかった。"
      ],
      [
        706,
        "crop",
        "作物",
        "Rice is the main [crop] in this area.",
        "米はこの地域の主な作物だ。"
      ],
      [
        707,
        "nature",
        "自然",
        "I love walking in [nature].",
        "私は自然の中を歩くのが大好きだ。"
      ],
      [
        708,
        "environment",
        "環境",
        "We must protect the [environment].",
        "私たちは環境を守らなければならない。"
      ],
      [
        709,
        "ground",
        "地面",
        "Leaves fell to the [ground].",
        "葉が地面に落ちた。"
      ],
      [
        710,
        "wave",
        "波",
        "A big [wave] hit the boat.",
        "大きな波が船を打った。"
      ],
      [
        711,
        "earthquake",
        "地震",
        "A strong [earthquake] hit the city last night.",
        "昨夜、強い地震がその都市を襲った。"
      ],
      [
        712,
        "disaster",
        "災害",
        "The flood was a terrible [disaster].",
        "その洪水はひどい災害だった。"
      ],
      [
        713,
        "planet",
        "惑星",
        "The earth is a beautiful [planet].",
        "地球は美しい惑星だ。"
      ],
      [
        714,
        "solar",
        "太陽の",
        "This house uses [solar] energy.",
        "この家は太陽エネルギーを使っている。"
      ],
      [
        715,
        "preserve",
        "～を保護する",
        "We should [preserve] these old buildings.",
        "私たちはこれらの古い建物を保護すべきだ。"
      ],
      [
        716,
        "pollution",
        "汚染",
        "Air [pollution] is a serious problem.",
        "大気汚染は深刻な問題だ。"
      ],
      [
        717,
        "extinct",
        "絶滅した",
        "These animals may become [extinct].",
        "これらの動物は絶滅するかもしれない。"
      ],
      [
        718,
        "freeze",
        "凍る",
        "Water will [freeze] at zero degrees.",
        "水は0度で凍る。"
      ],
      [
        719,
        "burn",
        "焼ける",
        "Dry wood will [burn] easily.",
        "乾いた木は簡単に燃える（焼ける）。"
      ],
      [
        720,
        "reflect",
        "～を反射する",
        "Mirrors [reflect] light.",
        "鏡は光を反射する。"
      ],
      [
        721,
        "weather",
        "天候",
        "The [weather] is nice today.",
        "今日は天候がよい。"
      ],
      [
        722,
        "climate",
        "気候",
        "This island has a warm [climate].",
        "この島は気候が温暖だ。"
      ],
      [
        723,
        "forecast",
        "予報",
        "The weather [forecast] says it will snow.",
        "天気予報では雪が降るそうだ。"
      ],
      [
        724,
        "temperature",
        "温度",
        "The [temperature] will go up to 35 degrees.",
        "気温（温度）は35度まで上がるだろう。"
      ],
      [
        725,
        "degree",
        "度",
        "The temperature went up by one [degree].",
        "気温が1度上がった。"
      ],
      [
        726,
        "rain",
        "雨が降る",
        "It will [rain] this evening.",
        "今晩は雨が降るだろう。"
      ],
      [
        727,
        "humid",
        "湿気が多い",
        "Summer in Japan is hot and [humid].",
        "日本の夏は暑くて湿気が多い。"
      ],
      [
        728,
        "science",
        "科学",
        "She is studying computer [science].",
        "彼女はコンピューター科学を学んでいる。"
      ],
      [
        729,
        "technology",
        "技術",
        "New [technology] has changed our lives.",
        "新しい技術が私たちの生活を変えた。"
      ],
      [
        730,
        "research",
        "研究",
        "He is doing [research] on cancer.",
        "彼はがんの研究をしている。"
      ],
      [
        731,
        "theory",
        "理論",
        "Einstein is famous for his [theory] of relativity.",
        "アインシュタインは相対性理論で有名だ。"
      ],
      [
        732,
        "experiment",
        "実験",
        "We did an [experiment] in science class.",
        "私たちは理科の授業で実験をした。"
      ],
      [
        733,
        "material",
        "材料",
        "Wood is a useful building [material].",
        "木材は役に立つ建築材料だ。"
      ],
      [
        734,
        "ingredient",
        "材料",
        "Sugar is the main [ingredient] of this candy.",
        "砂糖はこのあめの主な材料だ。"
      ],
      [
        735,
        "raw",
        "生の",
        "Many Japanese people eat [raw] fish.",
        "多くの日本人は生の魚を食べる。"
      ],
      [
        736,
        "artificial",
        "人工的な",
        "These are not real flowers but [artificial] ones.",
        "これらは本物の花ではなく、人工的な花（造花）だ。"
      ],
      [
        737,
        "electric",
        "電気の",
        "She bought an [electric] car.",
        "彼女は電気自動車を買った。"
      ],
      [
        738,
        "plastic",
        "ビニールの",
        "Don't throw away [plastic] bags in the sea.",
        "海にビニール袋を捨ててはいけない。"
      ],
      [
        739,
        "invent",
        "～を発明する",
        "Who will [invent] a time machine?",
        "だれがタイムマシンを発明するのだろうか。"
      ],
      [
        740,
        "discover",
        "～を発見する",
        "Scientists hope to [discover] a new planet.",
        "科学者たちは新しい惑星を発見したいと願っている。"
      ]
    ]
  },
  {
    "week": 2,
    "entries": [
      [
        741,
        "observe",
        "～を観察する",
        "We [observe] the stars at night.",
        "私たちは夜に星を観察する。"
      ],
      [
        742,
        "disease",
        "病気",
        "Doctors are trying to cure the [disease].",
        "医者たちはその病気を治そうとしている。"
      ],
      [
        743,
        "fever",
        "熱",
        "I have a high [fever].",
        "私は高い熱がある。"
      ],
      [
        744,
        "patient",
        "患者",
        "The doctor talked to the [patient] kindly.",
        "医者は患者に優しく話しかけた。"
      ],
      [
        745,
        "medicine",
        "薬",
        "Take this [medicine] after meals.",
        "食後にこの薬を飲みなさい。"
      ],
      [
        746,
        "medical",
        "医療の",
        "He needs [medical] care.",
        "彼には医療（の手当て）が必要だ。"
      ],
      [
        747,
        "relax",
        "リラックスする",
        "I [relax] by listening to music.",
        "私は音楽を聴いてリラックスする。"
      ],
      [
        748,
        "rest",
        "休憩",
        "Let's take a [rest] for ten minutes.",
        "10分間休憩しよう。"
      ],
      [
        749,
        "suffer",
        "苦しむ",
        "Many people [suffer] from headaches.",
        "多くの人が頭痛に苦しんでいる。"
      ],
      [
        750,
        "exhaust",
        "～を疲れ果てさせる",
        "Such hard work will [exhaust] you.",
        "そんなきつい仕事をすれば疲れ果ててしまうよ。"
      ],
      [
        751,
        "stress",
        "ストレス",
        "Too much work causes [stress].",
        "働きすぎはストレスの原因になる。"
      ],
      [
        752,
        "disabled",
        "障がいのある",
        "This elevator is for [disabled] people.",
        "このエレベーターは障がいのある人のためのものだ。"
      ],
      [
        753,
        "physical",
        "身体的な",
        "You need more [physical] exercise.",
        "あなたはもっと身体的な運動が必要だ。"
      ],
      [
        754,
        "mental",
        "精神の",
        "Sleep is important for your [mental] health.",
        "睡眠は精神の健康にとって重要だ。"
      ],
      [
        755,
        "strength",
        "力",
        "He doesn't have the [strength] to lift the box.",
        "彼にはその箱を持ち上げる力がない。"
      ],
      [
        756,
        "muscle",
        "筋肉",
        "I hurt a [muscle] in my leg.",
        "私は脚の筋肉を痛めた。"
      ],
      [
        757,
        "tear",
        "涙",
        "A [tear] ran down her cheek.",
        "一筋の涙が彼女のほおを流れた。"
      ],
      [
        758,
        "sweat",
        "汗",
        "His shirt was wet with [sweat].",
        "彼のシャツは汗でぬれていた。"
      ],
      [
        759,
        "sense",
        "感覚",
        "Dogs have a good [sense] of smell.",
        "犬は嗅覚（においの感覚）が優れている。"
      ],
      [
        760,
        "smell",
        "におい",
        "I like the [smell] of fresh bread.",
        "私は焼きたてのパンのにおいが好きだ。"
      ],
      [
        761,
        "taste",
        "～の味がする",
        "These cookies [taste] sweet.",
        "このクッキーは甘い味がする。"
      ],
      [
        762,
        "form",
        "形態",
        "Ice is a [form] of water.",
        "氷は水の1つの形態だ。"
      ],
      [
        763,
        "shape",
        "形",
        "The cake was in the [shape] of a star.",
        "そのケーキは星の形をしていた。"
      ],
      [
        764,
        "surface",
        "表面",
        "The [surface] of the lake was smooth.",
        "湖の表面はなめらかだった。"
      ],
      [
        765,
        "aspect",
        "側面",
        "We should look at every [aspect] of the problem.",
        "私たちは問題のあらゆる側面を見るべきだ。"
      ],
      [
        766,
        "system",
        "制度",
        "The country has a good school [system].",
        "その国はよい学校制度を持っている。"
      ],
      [
        767,
        "detail",
        "詳細",
        "She explained the plan in [detail].",
        "彼女は計画を詳細に説明した。"
      ],
      [
        768,
        "consist",
        "構成されている",
        "Water molecules [consist] of hydrogen and oxygen.",
        "水の分子は水素と酸素で構成されている。"
      ],
      [
        769,
        "compose",
        "～を構成する",
        "These five players [compose] the team.",
        "この5人の選手がチームを構成している。"
      ],
      [
        770,
        "organize",
        "～をまとめる",
        "You should [organize] your ideas before you write.",
        "書く前に考えをまとめるべきだ。"
      ],
      [
        771,
        "include",
        "～を含む",
        "Does the price [include] tax?",
        "その価格は税金を含みますか。"
      ],
      [
        772,
        "contain",
        "～を含む",
        "Lemons [contain] a lot of vitamin C.",
        "レモンはビタミンCを多く含んでいる。"
      ],
      [
        773,
        "attach",
        "～をくっつける",
        "[Attach] this label to your bag.",
        "このラベルをかばんに付けなさい。"
      ],
      [
        774,
        "base",
        "～の基礎を置く",
        "Please [base] your opinion on facts.",
        "意見は事実に基づかせてください（事実に基礎を置いてください）。"
      ],
      [
        775,
        "face",
        "～に直面する",
        "We [face] many problems today.",
        "私たちは今日、多くの問題に直面している。"
      ],
      [
        776,
        "expose",
        "～をさらす",
        "Don't [expose] your skin to strong sunlight.",
        "肌を強い日光にさらしてはいけない。"
      ],
      [
        777,
        "avoid",
        "～を避ける",
        "You should [avoid] eating too much.",
        "食べすぎは避けるべきだ。"
      ],
      [
        778,
        "involve",
        "（be −d in ～）（～に）巻き込まれる",
        "He was [involve]d in a car accident.",
        "彼は自動車事故に巻き込まれた。"
      ],
      [
        779,
        "deal",
        "扱う",
        "This book will [deal] with world history.",
        "この本は世界史を扱う。"
      ],
      [
        780,
        "treat",
        "～を扱う",
        "Don't [treat] me like a child.",
        "私を子ども扱いしないで。"
      ]
    ]
  },
  {
    "week": 3,
    "entries": [
      [
        781,
        "difficulty",
        "困難",
        "I had [difficulty] finding the house.",
        "その家を見つけるのに困難があった（苦労した）。"
      ],
      [
        782,
        "issue",
        "問題",
        "Global warming is an important [issue].",
        "地球温暖化は重要な問題だ。"
      ],
      [
        783,
        "get rid of ～",
        "～を処分する",
        "I want to [get rid of] these old clothes.",
        "この古い服を処分したい。"
      ],
      [
        784,
        "remove",
        "～を取り除く",
        "Please [remove] your hat in the classroom.",
        "教室では帽子を取ってください（取り除いてください）。"
      ],
      [
        785,
        "relieve",
        "～を和らげる",
        "This medicine will [relieve] the pain.",
        "この薬は痛みを和らげるだろう。"
      ],
      [
        786,
        "abolish",
        "～を廃止する",
        "They want to [abolish] the old rule.",
        "彼らはその古い規則を廃止したいと思っている。"
      ],
      [
        787,
        "hide",
        "～を隠す",
        "Where did you [hide] the present?",
        "プレゼントをどこに隠したの？"
      ],
      [
        788,
        "hurt",
        "痛む",
        "My feet [hurt] after the long walk.",
        "長く歩いたあとは足が痛む。"
      ],
      [
        789,
        "injure",
        "～を痛める",
        "Be careful not to [injure] your back.",
        "背中を痛めないように気をつけて。"
      ],
      [
        790,
        "damage",
        "～に損害を与える",
        "The storm may [damage] the crops.",
        "嵐は作物に損害を与えるかもしれない。"
      ],
      [
        791,
        "destroy",
        "～を破壊する",
        "A big fire can [destroy] a whole town.",
        "大火事は町全体を破壊することもある。"
      ],
      [
        792,
        "spoil",
        "～を台無しにする",
        "Rain will [spoil] our picnic.",
        "雨は私たちのピクニックを台無しにするだろう。"
      ],
      [
        793,
        "ruin",
        "～を台無しにする",
        "One lie can [ruin] a friendship.",
        "1つのうそが友情を台無しにすることもある。"
      ],
      [
        794,
        "protect",
        "～を守る",
        "Wear a helmet to [protect] your head.",
        "頭を守るためにヘルメットをかぶりなさい。"
      ],
      [
        795,
        "quit",
        "～をやめる",
        "My father decided to [quit] smoking.",
        "父はたばこを吸うのをやめると決めた。"
      ],
      [
        796,
        "retire",
        "引退する",
        "My grandfather will [retire] next year.",
        "祖父は来年引退する。"
      ],
      [
        797,
        "prevent",
        "～を妨げる",
        "Washing your hands helps [prevent] colds.",
        "手を洗うことは風邪の予防に役立つ（風邪を妨げる）。"
      ],
      [
        798,
        "limit",
        "～を制限する",
        "You should [limit] your screen time.",
        "画面を見る時間を制限すべきだ。"
      ],
      [
        799,
        "ban",
        "禁止",
        "There is a [ban] on smoking in this park.",
        "この公園では喫煙が禁止されている。"
      ],
      [
        800,
        "refuse",
        "～するのを拒む",
        "He will probably [refuse] to help us.",
        "彼はおそらく私たちを手伝うのを拒むだろう。"
      ],
      [
        801,
        "reject",
        "～を拒絶する",
        "I had to [reject] his offer.",
        "私は彼の申し出を断ら（拒絶し）なければならなかった。"
      ],
      [
        802,
        "ignore",
        "～を無視する",
        "Don't [ignore] the traffic lights.",
        "信号を無視してはいけない。"
      ],
      [
        803,
        "deny",
        "～を否定する",
        "He didn't [deny] the rumor.",
        "彼はそのうわさを否定しなかった。"
      ],
      [
        804,
        "check",
        "～を調べる",
        "Please [check] your answers again.",
        "もう一度答えを調べてください。"
      ],
      [
        805,
        "explore",
        "～を探検する",
        "They want to [explore] the cave.",
        "彼らはその洞窟を探検したがっている。"
      ],
      [
        806,
        "survey",
        "調査",
        "We did a [survey] on students' sleeping hours.",
        "私たちは生徒の睡眠時間について調査をした。"
      ],
      [
        807,
        "statistic",
        "統計",
        "This [statistic] shows the birth rate.",
        "この統計は出生率を示している。"
      ],
      [
        808,
        "evidence",
        "証拠",
        "There is no [evidence] that he did it.",
        "彼がそれをしたという証拠はない。"
      ],
      [
        809,
        "danger",
        "危険",
        "The animals are in [danger].",
        "その動物たちは危険な状態にある。"
      ],
      [
        810,
        "crime",
        "犯罪",
        "The police are trying to stop [crime].",
        "警察は犯罪を止めようとしている。"
      ],
      [
        811,
        "trick",
        "いたずら",
        "The children played a [trick] on their teacher.",
        "子どもたちは先生にいたずらをした。"
      ],
      [
        812,
        "punish",
        "～を罰する",
        "His parents didn't [punish] him.",
        "両親は彼を罰しなかった。"
      ],
      [
        813,
        "guilty",
        "申し訳なく思う",
        "I felt [guilty] about telling a lie.",
        "うそをついたことを申し訳なく思った。"
      ],
      [
        814,
        "innocent",
        "無実の",
        "I believe that he is [innocent].",
        "私は彼が無実だと信じている。"
      ],
      [
        815,
        "smart",
        "利口な",
        "She is [smart] enough to solve the puzzle.",
        "彼女はそのパズルを解けるほど利口だ。"
      ],
      [
        816,
        "intelligent",
        "知的な",
        "Dolphins are [intelligent] animals.",
        "イルカは知的な動物だ。"
      ],
      [
        817,
        "polite",
        "礼儀正しい",
        "Be [polite] to older people.",
        "年上の人には礼儀正しくしなさい。"
      ],
      [
        818,
        "active",
        "積極的な",
        "He takes an [active] part in club activities.",
        "彼は部活動に積極的に参加している。"
      ],
      [
        819,
        "positive",
        "前向きな",
        "She always has a [positive] attitude.",
        "彼女はいつも前向きな態度をとる。"
      ],
      [
        820,
        "brave",
        "勇敢な",
        "The [brave] girl saved the boy.",
        "その勇敢な女の子は男の子を救った。"
      ]
    ]
  },
  {
    "week": 4,
    "entries": [
      [
        821,
        "energetic",
        "活発な",
        "My grandmother is [energetic] for her age.",
        "祖母は年齢のわりに活発だ。"
      ],
      [
        822,
        "eager",
        "熱心な",
        "He is [eager] to learn new things.",
        "彼は新しいことを学ぶのに熱心だ。"
      ],
      [
        823,
        "honest",
        "正直な",
        "To be [honest], I don't like this song.",
        "正直に言うと、この歌は好きではない。"
      ],
      [
        824,
        "punctual",
        "時間を守る",
        "She is always [punctual] for meetings.",
        "彼女はいつも会議の時間を守る。"
      ],
      [
        825,
        "confidence",
        "自信",
        "He has [confidence] in his English.",
        "彼は自分の英語に自信がある。"
      ],
      [
        826,
        "courage",
        "勇気",
        "It takes [courage] to tell the truth.",
        "真実を話すには勇気がいる。"
      ],
      [
        827,
        "rude",
        "無礼な",
        "It is [rude] to point at people.",
        "人を指さすのは無礼だ。"
      ],
      [
        828,
        "lazy",
        "怠惰な",
        "I feel [lazy] on hot days.",
        "暑い日は怠けたく（怠惰に）なる。"
      ],
      [
        829,
        "ugly",
        "醜い",
        "I don't think this dog is [ugly].",
        "私はこの犬が醜いとは思わない。"
      ],
      [
        830,
        "silly",
        "ばかな",
        "Don't ask such a [silly] question.",
        "そんなばかな質問をするな。"
      ],
      [
        831,
        "nervous",
        "あがって",
        "I get [nervous] before a speech.",
        "スピーチの前はあがってしまう。"
      ],
      [
        832,
        "selfish",
        "利己的な",
        "It is [selfish] to think only of yourself.",
        "自分のことだけを考えるのは利己的だ。"
      ],
      [
        833,
        "character",
        "性格",
        "The two sisters are different in [character].",
        "その2人の姉妹は性格が違う。"
      ],
      [
        834,
        "characteristic",
        "特徴",
        "Honesty is her best [characteristic].",
        "正直さが彼女のいちばんの特徴だ。"
      ],
      [
        835,
        "feature",
        "特徴",
        "The main [feature] of this phone is its camera.",
        "この電話の主な特徴はカメラだ。"
      ],
      [
        836,
        "quality",
        "質",
        "The [quality] of this cloth is very good.",
        "この布の質はとてもよい。"
      ],
      [
        837,
        "advantage",
        "利点",
        "One [advantage] of living here is the clean air.",
        "ここに住む利点の1つは空気がきれいなことだ。"
      ],
      [
        838,
        "fault",
        "欠点",
        "Everyone has at least one [fault].",
        "だれにでも少なくとも1つは欠点がある。"
      ],
      [
        839,
        "correct",
        "正確な",
        "Choose the [correct] answer.",
        "正しい（正確な）答えを選びなさい。"
      ],
      [
        840,
        "fair",
        "公正な",
        "The teacher is [fair] to all the students.",
        "その先生は全ての生徒に公正だ。"
      ],
      [
        841,
        "ideal",
        "理想的な",
        "This is an [ideal] place for a picnic.",
        "ここはピクニックに理想的な場所だ。"
      ],
      [
        842,
        "appropriate",
        "適切な",
        "Jeans are not [appropriate] for the party.",
        "ジーンズはそのパーティーに適切ではない。"
      ],
      [
        843,
        "proper",
        "適切な",
        "You need [proper] shoes for climbing.",
        "登山には適切な靴が必要だ。"
      ],
      [
        844,
        "precise",
        "正確な",
        "Please tell me the [precise] time.",
        "正確な時刻を教えてください。"
      ],
      [
        845,
        "accurate",
        "正確な",
        "This clock is very [accurate].",
        "この時計はとても正確だ。"
      ],
      [
        846,
        "exactly",
        "正確に",
        "I know [exactly] how you feel.",
        "あなたの気持ちが正確にわかります。"
      ],
      [
        847,
        "elementary",
        "初歩的な",
        "I am taking an [elementary] French course.",
        "私は初歩的なフランス語の講座を受けている。"
      ],
      [
        848,
        "major",
        "主要な",
        "Tokyo is one of the [major] cities of the world.",
        "東京は世界の主要な都市の1つだ。"
      ],
      [
        849,
        "significant",
        "重要な",
        "There is a [significant] difference between the two.",
        "その2つには重要な違いがある。"
      ],
      [
        850,
        "matter",
        "重要である",
        "Your health and happiness [matter] to us.",
        "あなたの健康と幸せは私たちにとって重要だ。"
      ],
      [
        851,
        "bright",
        "明るい",
        "The moon is very [bright] tonight.",
        "今夜は月がとても明るい。"
      ],
      [
        852,
        "comfortable",
        "快適な",
        "This sofa is very [comfortable].",
        "このソファはとても快適だ。"
      ],
      [
        853,
        "pleasant",
        "楽しい",
        "We had a [pleasant] evening together.",
        "私たちは一緒に楽しい晩を過ごした。"
      ],
      [
        854,
        "convenient",
        "都合がよい",
        "When is it [convenient] for you?",
        "いつが都合がよいですか。"
      ],
      [
        855,
        "false",
        "誤った",
        "He gave the police [false] information.",
        "彼は警察に誤った情報を与えた。"
      ],
      [
        856,
        "terrible",
        "ひどい",
        "The weather was [terrible] yesterday.",
        "昨日はひどい天気だった。"
      ],
      [
        857,
        "awful",
        "ひどい",
        "This soup tastes [awful].",
        "このスープはひどい味がする。"
      ],
      [
        858,
        "differ",
        "異なる",
        "Our opinions [differ] on this point.",
        "この点で私たちの意見は異なる。"
      ],
      [
        859,
        "vary",
        "様々だ",
        "Prices [vary] from store to store.",
        "値段は店によって様々だ。"
      ],
      [
        860,
        "various",
        "様々な",
        "People buy it for [various] reasons.",
        "人々は様々な理由でそれを買う。"
      ]
    ]
  },
  {
    "week": 5,
    "entries": [
      [
        861,
        "diverse",
        "多様な",
        "New York has a [diverse] population.",
        "ニューヨークには多様な人々が住んでいる。"
      ],
      [
        862,
        "complex",
        "複雑な",
        "The human brain is very [complex].",
        "人間の脳はとても複雑だ。"
      ],
      [
        863,
        "complicated",
        "複雑な",
        "The rules of this game are [complicated].",
        "このゲームの規則は複雑だ。"
      ],
      [
        864,
        "similar",
        "似た",
        "Your bag is [similar] to mine.",
        "あなたのかばんは私のに似ている。"
      ],
      [
        865,
        "alike",
        "似ている",
        "The two brothers look [alike].",
        "その2人の兄弟は似ている。"
      ],
      [
        866,
        "equal",
        "等しい",
        "Cut the cake into six [equal] pieces.",
        "ケーキを6つの等しい大きさに切りなさい。"
      ],
      [
        867,
        "amazing",
        "見事な",
        "The view from the top was [amazing].",
        "頂上からの眺めは見事だった。"
      ],
      [
        868,
        "useful",
        "役に立つ",
        "This dictionary is very [useful].",
        "この辞書はとても役に立つ。"
      ],
      [
        869,
        "practical",
        "現実的な",
        "She gave me some [practical] advice.",
        "彼女は私に現実的な助言をくれた。"
      ],
      [
        870,
        "flexible",
        "柔軟な",
        "My working hours are [flexible].",
        "私の勤務時間は柔軟だ。"
      ],
      [
        871,
        "thin",
        "薄い",
        "The ice is too [thin] to walk on.",
        "氷は薄すぎて上を歩けない。"
      ],
      [
        872,
        "tight",
        "引き締まった",
        "These jeans are too [tight] for me.",
        "このジーンズは私にはきつすぎる。"
      ],
      [
        873,
        "loose",
        "ゆるい",
        "I like to wear [loose] clothes at home.",
        "家ではゆるい服を着るのが好きだ。"
      ],
      [
        874,
        "empty",
        "空の",
        "The box was [empty].",
        "箱は空だった。"
      ],
      [
        875,
        "famous",
        "有名な",
        "This town is [famous] for its hot springs.",
        "この町は温泉で有名だ。"
      ],
      [
        876,
        "familiar",
        "知られた",
        "His name is [familiar] to everyone here.",
        "彼の名前はここの全員によく知られている。"
      ],
      [
        877,
        "common",
        "普及した",
        "Smartphones are now [common] among children.",
        "今やスマートフォンは子どもの間に普及している。"
      ],
      [
        878,
        "popular",
        "人気がある",
        "Soccer is [popular] all over the world.",
        "サッカーは世界中で人気がある。"
      ],
      [
        879,
        "strange",
        "変な",
        "I heard a [strange] noise last night.",
        "昨夜、変な音を聞いた。"
      ],
      [
        880,
        "unusual",
        "珍しい",
        "It is [unusual] for him to be late.",
        "彼が遅刻するのは珍しい。"
      ],
      [
        881,
        "ordinary",
        "平凡な",
        "It was just an [ordinary] day.",
        "ごく平凡な1日だった。"
      ],
      [
        882,
        "typical",
        "典型的な",
        "This is a [typical] Japanese breakfast.",
        "これは典型的な日本の朝食だ。"
      ],
      [
        883,
        "regular",
        "規則的な",
        "Eat at [regular] times every day.",
        "毎日規則的な時間に食べなさい。"
      ],
      [
        884,
        "personal",
        "個人の",
        "May I ask you a [personal] question?",
        "個人的な質問をしてもいいですか。"
      ],
      [
        885,
        "general",
        "一般的な",
        "This book is for [general] readers.",
        "この本は一般の読者向けだ。"
      ],
      [
        886,
        "original",
        "元の",
        "I read the book in the [original] English.",
        "私はその本を元の英語で読んだ。"
      ],
      [
        887,
        "single",
        "１つの",
        "He didn't say a [single] word.",
        "彼はただの1つの言葉も言わなかった。"
      ],
      [
        888,
        "specific",
        "特定の",
        "Please give me a [specific] example.",
        "特定の例（具体例）を挙げてください。"
      ],
      [
        889,
        "unique",
        "特有の",
        "This custom is [unique] to Japan.",
        "この習慣は日本に特有だ。"
      ],
      [
        890,
        "add",
        "～を加える",
        "[Add] some salt to the soup.",
        "スープに塩を加えなさい。"
      ],
      [
        891,
        "increase",
        "増える",
        "The number of tourists will [increase] next year.",
        "来年は観光客の数が増えるだろう。"
      ],
      [
        892,
        "reduce",
        "～を減らす",
        "We must [reduce] the amount of garbage.",
        "私たちはごみの量を減らさなければならない。"
      ],
      [
        893,
        "decrease",
        "減少する",
        "The population will [decrease] in the future.",
        "将来、人口は減少するだろう。"
      ],
      [
        894,
        "figure",
        "数字",
        "Look at the [figure]s in this table.",
        "この表の数字を見なさい。"
      ],
      [
        895,
        "average",
        "平均",
        "The [average] of these numbers is ten.",
        "これらの数の平均は10だ。"
      ],
      [
        896,
        "balance",
        "バランス",
        "He lost his [balance] and fell.",
        "彼はバランスを失って転んだ。"
      ],
      [
        897,
        "count",
        "～を数える",
        "[Count] the people in the room.",
        "部屋にいる人を数えなさい。"
      ],
      [
        898,
        "weigh",
        "～の重さがある",
        "How much do you [weigh]?",
        "あなたの体重はどれくらいですか（どれくらいの重さがありますか）。"
      ],
      [
        899,
        "measure",
        "～を測る",
        "Let's [measure] the length of the desk.",
        "机の長さを測ろう。"
      ],
      [
        900,
        "divide",
        "～を分割する",
        "Let's [divide] the pizza into eight pieces.",
        "ピザを8つに分割しよう。"
      ]
    ]
  },
  {
    "week": 6,
    "entries": [
      [
        901,
        "amount",
        "量",
        "A large [amount] of water is used every day.",
        "毎日大量の水が使われている。"
      ],
      [
        902,
        "rate",
        "割合",
        "The birth [rate] in Japan is low.",
        "日本の出生率は低い。"
      ],
      [
        903,
        "quarter",
        "4分の1",
        "A [quarter] of the students walk to school.",
        "生徒の4分の1は徒歩通学だ。"
      ],
      [
        904,
        "lack",
        "不足",
        "The plants died from a [lack] of water.",
        "植物は水不足で枯れた。"
      ],
      [
        905,
        "extra",
        "余分な",
        "I have an [extra] ticket for the concert.",
        "コンサートの余分なチケットがある。"
      ],
      [
        906,
        "account",
        "占める",
        "Women [account] for 60 percent of the members.",
        "女性が会員の60パーセントを占める。"
      ],
      [
        907,
        "promise",
        "約束",
        "He always keeps his [promise].",
        "彼はいつも約束を守る。"
      ],
      [
        908,
        "appointment",
        "予約",
        "I have an [appointment] with the dentist at three.",
        "3時に歯医者の予約がある。"
      ],
      [
        909,
        "reservation",
        "予約",
        "I made a [reservation] at the restaurant.",
        "そのレストランに予約をした。"
      ],
      [
        910,
        "book",
        "～を予約する",
        "I'd like to [book] a room for two nights.",
        "2泊で部屋を予約したいのですが。"
      ],
      [
        911,
        "register",
        "～を登録する",
        "You must [register] your name first.",
        "まず名前を登録しなければならない。"
      ],
      [
        912,
        "ready",
        "用意ができている",
        "Dinner is [ready].",
        "夕食の用意ができている。"
      ],
      [
        913,
        "prepare",
        "～の準備をする",
        "I have to [prepare] dinner for my family.",
        "家族の夕食の準備をしなければならない。"
      ],
      [
        914,
        "operate",
        "～を操作する",
        "Do you know how to [operate] this machine?",
        "この機械の操作の仕方を知っていますか。"
      ],
      [
        915,
        "perform",
        "～を遂行する",
        "Robots can [perform] difficult tasks.",
        "ロボットは難しい作業を遂行できる。"
      ],
      [
        916,
        "adjust",
        "慣れる",
        "It takes time to [adjust] to a new school.",
        "新しい学校に慣れるには時間がかかる。"
      ],
      [
        917,
        "apply",
        "当てはまる",
        "This rule doesn't [apply] to you.",
        "この規則はあなたには当てはまらない。"
      ],
      [
        918,
        "suit",
        "～に適している",
        "That dress will [suit] you very well.",
        "そのドレスはあなたによく似合う（適している）だろう。"
      ],
      [
        919,
        "match",
        "～と調和する",
        "Does this tie [match] my shirt?",
        "このネクタイはシャツと調和していますか（合いますか）。"
      ],
      [
        920,
        "fit",
        "～に合う",
        "These shoes don't [fit] me.",
        "この靴は私（の足）に合わない。"
      ],
      [
        921,
        "tidy",
        "きちんとした",
        "Her room is always [tidy].",
        "彼女の部屋はいつもきちんとしている。"
      ],
      [
        922,
        "history",
        "歴史",
        "I like learning about Japanese [history].",
        "私は日本の歴史について学ぶのが好きだ。"
      ],
      [
        923,
        "period",
        "時代",
        "This temple was built in the Edo [period].",
        "この寺は江戸時代に建てられた。"
      ],
      [
        924,
        "century",
        "世紀",
        "We live in the 21st [century].",
        "私たちは21世紀に生きている。"
      ],
      [
        925,
        "minute",
        "分",
        "Wait a [minute], please.",
        "1分（ちょっと）待ってください。"
      ],
      [
        926,
        "anniversary",
        "記念日",
        "Today is our school's 50th [anniversary].",
        "今日は私たちの学校の50周年記念日だ。"
      ],
      [
        927,
        "leisure",
        "余暇",
        "What do you do in your [leisure] time?",
        "余暇には何をしますか。"
      ],
      [
        928,
        "generation",
        "世代",
        "The younger [generation] uses the Internet a lot.",
        "若い世代はインターネットをよく使う。"
      ],
      [
        929,
        "save",
        "～を省く",
        "This machine will [save] you a lot of time.",
        "この機械は多くの時間を省いてくれるだろう。"
      ],
      [
        930,
        "delay",
        "～を遅らせる",
        "Heavy snow may [delay] the train.",
        "大雪は電車を遅らせるかもしれない。"
      ],
      [
        931,
        "recently",
        "最近",
        "I have been busy [recently].",
        "私は最近忙しい。"
      ],
      [
        932,
        "latest",
        "最新の",
        "Have you heard the [latest] news?",
        "最新のニュースを聞きましたか。"
      ],
      [
        933,
        "modern",
        "現代の",
        "Cars are necessary in [modern] life.",
        "現代の生活に車は必要だ。"
      ],
      [
        934,
        "ancient",
        "古代の",
        "We visited an [ancient] city in Greece.",
        "私たちはギリシャの古代都市を訪れた。"
      ],
      [
        935,
        "previous",
        "前の",
        "I met her on the [previous] day.",
        "私はその前の日に彼女に会った。"
      ],
      [
        936,
        "sight",
        "光景",
        "The sunset was a beautiful [sight].",
        "その夕日は美しい光景だった。"
      ],
      [
        937,
        "view",
        "眺め",
        "The room has a nice [view] of the sea.",
        "その部屋は海の眺めがよい。"
      ],
      [
        938,
        "landscape",
        "風景",
        "She likes to paint the mountain [landscape].",
        "彼女は山の風景を描くのが好きだ。"
      ],
      [
        939,
        "scene",
        "場面",
        "I like the last [scene] of the movie.",
        "私はその映画の最後の場面が好きだ。"
      ],
      [
        940,
        "scenery",
        "景色",
        "We stopped to enjoy the [scenery].",
        "私たちは景色を楽しむために立ち止まった。"
      ]
    ]
  },
  {
    "week": 7,
    "entries": [
      [
        941,
        "aisle",
        "通路",
        "I'd like an [aisle] seat, please.",
        "通路側の席をお願いします。"
      ],
      [
        942,
        "track",
        "足跡",
        "We followed the bear's [track]s in the snow.",
        "私たちは雪の上のクマの足跡を追った。"
      ],
      [
        943,
        "line",
        "列",
        "People are waiting in [line] for the bus.",
        "人々が列に並んでバスを待っている。"
      ],
      [
        944,
        "row",
        "列",
        "We sat in the front [row].",
        "私たちは最前列に座った。"
      ],
      [
        945,
        "narrow",
        "狭い",
        "The street is too [narrow] for cars.",
        "その通りは車には狭すぎる。"
      ],
      [
        946,
        "room",
        "部屋",
        "There are four people in the [room].",
        "その部屋には4人いる。"
      ],
      [
        947,
        "yard",
        "庭",
        "The dog is running in the [yard].",
        "犬が庭を走っている。"
      ],
      [
        948,
        "block",
        "区画",
        "The bank is one [block] from here.",
        "銀行はここから1区画先にある。"
      ],
      [
        949,
        "site",
        "用地",
        "This is the [site] of the new hospital.",
        "ここが新しい病院の用地だ。"
      ],
      [
        950,
        "facility",
        "施設",
        "This is a new sports [facility].",
        "これは新しいスポーツ施設だ。"
      ],
      [
        951,
        "construction",
        "建設",
        "The new bridge is under [construction].",
        "新しい橋は建設中だ。"
      ],
      [
        952,
        "background",
        "背景",
        "There is a mountain in the [background] of the photo.",
        "写真の背景に山がある。"
      ],
      [
        953,
        "bottom",
        "底",
        "The ship is at the [bottom] of the sea.",
        "その船は海の底にある。"
      ],
      [
        954,
        "height",
        "高さ",
        "What is the [height] of this tower?",
        "この塔の高さはどのくらいですか。"
      ],
      [
        955,
        "distance",
        "距離",
        "The [distance] from here to the station is two kilometers.",
        "ここから駅までの距離は2キロだ。"
      ],
      [
        956,
        "direction",
        "方向",
        "You are going in the wrong [direction].",
        "あなたは間違った方向に進んでいる。"
      ],
      [
        957,
        "case",
        "場合",
        "In this [case], you don't have to pay.",
        "この場合、お金を払う必要はありません。"
      ],
      [
        958,
        "event",
        "出来事",
        "The festival is a big [event] in our town.",
        "その祭りは私たちの町の大きな行事（出来事）だ。"
      ],
      [
        959,
        "chance",
        "機会",
        "Give me one more [chance].",
        "もう一度機会をください。"
      ],
      [
        960,
        "opportunity",
        "機会",
        "Studying abroad is a great [opportunity].",
        "留学はすばらしい機会だ。"
      ],
      [
        961,
        "situation",
        "状況",
        "We are in a difficult [situation].",
        "私たちは難しい状況にある。"
      ],
      [
        962,
        "condition",
        "状態",
        "The car is still in good [condition].",
        "その車はまだよい状態だ。"
      ],
      [
        963,
        "emergency",
        "緊急事態",
        "Use this door in an [emergency].",
        "緊急事態のときはこのドアを使いなさい。"
      ],
      [
        964,
        "serious",
        "深刻な",
        "Climate change is a [serious] problem.",
        "気候変動は深刻な問題だ。"
      ],
      [
        965,
        "strict",
        "厳しい",
        "Our coach is very [strict] with us.",
        "コーチは私たちにとても厳しい。"
      ],
      [
        966,
        "risky",
        "危険な",
        "It is [risky] to swim here alone.",
        "ここで一人で泳ぐのは危険だ。"
      ],
      [
        967,
        "due",
        "が原因で",
        "The accident was [due] to bad weather.",
        "その事故は悪天候が原因だった。"
      ],
      [
        968,
        "result",
        "結果",
        "He was happy with the [result] of the test.",
        "彼はテストの結果に満足した。"
      ],
      [
        969,
        "cause",
        "～を引き起こす",
        "Smoking can [cause] many diseases.",
        "喫煙は多くの病気を引き起こすことがある。"
      ],
      [
        970,
        "blame",
        "～に責任があるとする",
        "Don't [blame] me for your mistake.",
        "自分の間違いを私のせいにしないで。"
      ],
      [
        971,
        "responsible",
        "責任がある",
        "You are [responsible] for your actions.",
        "あなたは自分の行動に責任がある。"
      ],
      [
        972,
        "effect",
        "効果",
        "The medicine had a good [effect] on him.",
        "その薬は彼によい効果があった。"
      ],
      [
        973,
        "influence",
        "影響",
        "Parents have a great [influence] on their children.",
        "親は子どもに大きな影響を与える。"
      ],
      [
        974,
        "impact",
        "影響",
        "His speech had a strong [impact] on me.",
        "彼のスピーチは私に強い影響を与えた。"
      ],
      [
        975,
        "affect",
        "～に影響を与える",
        "Lack of sleep will [affect] your health.",
        "睡眠不足は健康に影響を与えるだろう。"
      ],
      [
        976,
        "purpose",
        "目的",
        "What is the [purpose] of your visit?",
        "訪問の目的は何ですか。"
      ],
      [
        977,
        "right",
        "ちょうど",
        "The bus stop is [right] in front of the school.",
        "バス停は学校のちょうど前にある。"
      ],
      [
        978,
        "partly",
        "ある程度",
        "It was [partly] my fault.",
        "それはある程度は私の責任だった。"
      ],
      [
        979,
        "extremely",
        "極度に",
        "It is [extremely] cold in Alaska.",
        "アラスカは極度に寒い。"
      ],
      [
        980,
        "complete",
        "完全な",
        "He read the [complete] works of Soseki.",
        "彼は漱石の全集（完全な作品集）を読んだ。"
      ]
    ]
  },
  {
    "week": 8,
    "entries": [
      [
        981,
        "moderate",
        "適度な",
        "[Moderate] exercise is good for you.",
        "適度な運動は体によい。"
      ],
      [
        982,
        "extent",
        "程度",
        "I agree with you to some [extent].",
        "ある程度はあなたに賛成だ。"
      ],
      [
        983,
        "likely",
        "～しそうだ",
        "It is [likely] to rain tonight.",
        "今夜は雨が降りそうだ。"
      ],
      [
        984,
        "certain",
        "確かな",
        "I am [certain] that he will come.",
        "彼が来るのは確かだと思う。"
      ],
      [
        985,
        "probably",
        "おそらく",
        "She will [probably] be late.",
        "彼女はおそらく遅れるだろう。"
      ],
      [
        986,
        "possibly",
        "ひょっとすると",
        "Could you [possibly] help me?",
        "ひょっとして手伝っていただけませんか。"
      ],
      [
        987,
        "hardly",
        "ほとんど〜ない",
        "I can [hardly] hear you.",
        "あなたの声がほとんど聞こえない。"
      ],
      [
        988,
        "actually",
        "実は",
        "He looks young, but he is [actually] fifty.",
        "彼は若く見えるが、実は50歳だ。"
      ],
      [
        989,
        "gradually",
        "徐々に",
        "The weather is [gradually] getting warmer.",
        "徐々に暖かくなってきている。"
      ],
      [
        990,
        "suddenly",
        "突然",
        "[Suddenly], the lights went out.",
        "突然、明かりが消えた。"
      ],
      [
        991,
        "therefore",
        "それゆえに",
        "He was sick and [therefore] could not come.",
        "彼は病気で、それゆえに来られなかった。"
      ],
      [
        992,
        "instead",
        "代わりに",
        "I don't want coffee. I'll have tea [instead].",
        "コーヒーはいらない。代わりに紅茶にする。"
      ],
      [
        993,
        "moreover",
        "その上",
        "The house is cheap. [Moreover], it is near the station.",
        "その家は安い。その上、駅に近い。"
      ],
      [
        994,
        "otherwise",
        "さもなければ",
        "Leave now; [otherwise], you will be late.",
        "今出なさい。さもなければ遅刻するよ。"
      ],
      [
        995,
        "besides",
        "～に加えて",
        "[Besides] English, she speaks French.",
        "英語に加えて、彼女はフランス語も話す。"
      ],
      [
        996,
        "except",
        "～を除いて",
        "The shop is open every day [except] Monday.",
        "その店は月曜日を除いて毎日開いている。"
      ],
      [
        997,
        "according to ～",
        "～によれば",
        "[According to] the news, it will snow tomorrow.",
        "ニュースによれば、明日は雪が降る。"
      ],
      [
        998,
        "though",
        "～だけれども",
        "[Though] he is young, he has a lot of experience.",
        "彼は若いけれども、経験が豊富だ。"
      ],
      [
        999,
        "although",
        "～だけれども",
        "[Although] it was raining, we went out.",
        "雨が降っていたけれども、私たちは出かけた。"
      ],
      [
        1000,
        "whether",
        "～かどうか",
        "I don't know [whether] he will come.",
        "彼が来るかどうかわからない。"
      ]
    ]
  }
];

registerLeapPart(HQ, {
  part: 3,
  partTitle: "Active Vocabulary 2",
  startOrder: 231,
  weeks
});

export const units = HQ.units;
export const cards = HQ.cards;
