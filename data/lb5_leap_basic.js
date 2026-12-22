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
        1301,
        "flow",
        "流れる",
        "Rivers [flow] into the sea.",
        "川は海に流れ込む。"
      ],
      [
        1302,
        "melt",
        "溶ける",
        "The snow will [melt] in spring.",
        "春になると雪は溶ける。"
      ],
      [
        1303,
        "float",
        "浮かぶ",
        "Wood can [float] on water.",
        "木は水に浮かぶことができる。"
      ],
      [
        1304,
        "sink",
        "沈む",
        "A stone will [sink] in water.",
        "石は水に沈む。"
      ],
      [
        1305,
        "chemical",
        "化学物質",
        "This [chemical] is dangerous to humans.",
        "この化学物質は人間にとって危険だ。"
      ],
      [
        1306,
        "fuel",
        "燃料",
        "The plane ran out of [fuel].",
        "飛行機は燃料が切れた。"
      ],
      [
        1307,
        "ray",
        "光線",
        "A [ray] of light came through the window.",
        "一筋の光線が窓から差し込んだ。"
      ],
      [
        1308,
        "oxygen",
        "酸素",
        "We cannot live without [oxygen].",
        "私たちは酸素なしでは生きられない。"
      ],
      [
        1309,
        "cell",
        "細胞",
        "A [cell] is the basic unit of life.",
        "細胞は生命の基本単位だ。"
      ],
      [
        1310,
        "gene",
        "遺伝子",
        "Eye color is decided by a [gene].",
        "目の色は遺伝子によって決まる。"
      ],
      [
        1311,
        "molecule",
        "分子",
        "A water [molecule] has two hydrogen atoms.",
        "水の分子には水素原子が2つある。"
      ],
      [
        1312,
        "compound",
        "化合物",
        "Water is a [compound] of hydrogen and oxygen.",
        "水は水素と酸素の化合物だ。"
      ],
      [
        1313,
        "phenomenon",
        "現象",
        "A rainbow is a natural [phenomenon].",
        "虹は自然現象だ。"
      ],
      [
        1314,
        "laboratory",
        "研究室",
        "The students are working in the [laboratory].",
        "学生たちは研究室で作業をしている。"
      ],
      [
        1315,
        "analysis",
        "分析",
        "We need a careful [analysis] of the data.",
        "そのデータの注意深い分析が必要だ。"
      ],
      [
        1316,
        "launch",
        "～を打ち上げる",
        "They will [launch] a rocket next week.",
        "彼らは来週ロケットを打ち上げる。"
      ],
      [
        1317,
        "nuclear",
        "原子力の",
        "They built a [nuclear] power plant.",
        "彼らは原子力発電所を建設した。"
      ],
      [
        1318,
        "solid",
        "固体の",
        "Ice is water in a [solid] state.",
        "氷は固体の状態の水だ。"
      ],
      [
        1319,
        "symptom",
        "症状",
        "A fever is a common [symptom] of the flu.",
        "熱はインフルエンザによくある症状だ。"
      ],
      [
        1320,
        "cure",
        "～を治療する",
        "This medicine can [cure] the disease.",
        "この薬はその病気を治療できる。"
      ],
      [
        1321,
        "strain",
        "負担",
        "Heavy bags put a [strain] on your back.",
        "重いかばんは背中に負担をかける。"
      ],
      [
        1322,
        "chest",
        "胸",
        "He felt a pain in his [chest].",
        "彼は胸に痛みを感じた。"
      ],
      [
        1323,
        "tongue",
        "舌",
        "I burned my [tongue] on the hot soup.",
        "熱いスープで舌をやけどした。"
      ],
      [
        1324,
        "cancer",
        "がん",
        "Smoking can cause lung [cancer].",
        "喫煙は肺がんを引き起こすことがある。"
      ],
      [
        1325,
        "surgery",
        "手術",
        "She had [surgery] on her knee.",
        "彼女はひざの手術を受けた。"
      ],
      [
        1326,
        "pale",
        "青白い",
        "You look [pale]. Are you all right?",
        "顔色が青白いよ。大丈夫？"
      ],
      [
        1327,
        "recover",
        "回復する",
        "I hope you [recover] soon.",
        "早く回復するといいですね。"
      ],
      [
        1328,
        "nourish",
        "～に栄養を与える",
        "Good food will [nourish] your body.",
        "よい食べ物は体に栄養を与える。"
      ],
      [
        1329,
        "sore",
        "痛い",
        "I have a [sore] throat.",
        "のどが痛い。"
      ],
      [
        1330,
        "pain",
        "苦痛",
        "I have a [pain] in my stomach.",
        "おなかに痛み（苦痛）がある。"
      ],
      [
        1331,
        "wound",
        "傷",
        "The nurse cleaned the [wound].",
        "看護師は傷をきれいにした。"
      ],
      [
        1332,
        "lung",
        "肺",
        "He had an operation on his left [lung].",
        "彼は左の肺の手術を受けた。"
      ],
      [
        1333,
        "vision",
        "視力",
        "She has good [vision].",
        "彼女は視力がよい。"
      ],
      [
        1334,
        "resident",
        "住人",
        "I am a [resident] of this city.",
        "私はこの市の住人だ。"
      ],
      [
        1335,
        "routine",
        "決まりきった仕事",
        "Walking the dog is part of my daily [routine].",
        "犬の散歩は私の日課（毎日の決まりきった仕事）の一部だ。"
      ]
    ]
  },
  {
    "week": 2,
    "entries": [
      [
        1336,
        "nap",
        "昼寝",
        "I took a short [nap] after lunch.",
        "昼食後に短い昼寝をした。"
      ],
      [
        1337,
        "household",
        "所帯",
        "Every [household] has a TV.",
        "どの世帯（所帯）にもテレビがある。"
      ],
      [
        1338,
        "load",
        "荷",
        "The truck was carrying a heavy [load].",
        "そのトラックは重い荷を運んでいた。"
      ],
      [
        1339,
        "architecture",
        "建築",
        "I am interested in modern [architecture].",
        "私は近代建築に興味がある。"
      ],
      [
        1340,
        "pile",
        "積み重ね",
        "There is a [pile] of books on the desk.",
        "机の上に本の山（積み重ね）がある。"
      ],
      [
        1341,
        "structure",
        "構造",
        "We studied the [structure] of the brain.",
        "私たちは脳の構造を学んだ。"
      ],
      [
        1342,
        "edge",
        "端",
        "Don't stand near the [edge] of the cliff.",
        "がけの端の近くに立ってはいけない。"
      ],
      [
        1343,
        "element",
        "要素",
        "Trust is an important [element] of friendship.",
        "信頼は友情の重要な要素だ。"
      ],
      [
        1344,
        "function",
        "機能",
        "The [function] of the heart is to pump blood.",
        "心臓の機能は血液を送り出すことだ。"
      ],
      [
        1345,
        "internal",
        "内部の",
        "The doctor checked his [internal] organs.",
        "医者は彼の内臓（内部の器官）を調べた。"
      ],
      [
        1346,
        "connect",
        "～をつなげる",
        "This bridge will [connect] the two islands.",
        "この橋は2つの島をつなげるだろう。"
      ],
      [
        1347,
        "relate",
        "～を関連づける",
        "Try to [relate] the story to your own life.",
        "その話を自分の生活と関連づけてみなさい。"
      ],
      [
        1348,
        "associate",
        "～を関連づける",
        "Many people [associate] summer with the sea.",
        "多くの人は夏を海と関連づける（連想する）。"
      ],
      [
        1349,
        "stick",
        "～を貼り付ける",
        "Please [stick] a stamp on the envelope.",
        "封筒に切手を貼り付けてください。"
      ],
      [
        1350,
        "combine",
        "～を結びつける",
        "She wants to [combine] work with travel.",
        "彼女は仕事と旅行を結びつけたいと思っている。"
      ],
      [
        1351,
        "unite",
        "団結する",
        "We must [unite] to protect the earth.",
        "地球を守るために私たちは団結しなければならない。"
      ],
      [
        1352,
        "link",
        "関連",
        "There is a [link] between smoking and cancer.",
        "喫煙とがんの間には関連がある。"
      ],
      [
        1353,
        "bond",
        "きずな",
        "There is a strong [bond] between the two sisters.",
        "その2人の姉妹には強いきずながある。"
      ],
      [
        1354,
        "isolation",
        "孤立",
        "Old people sometimes suffer from social [isolation].",
        "高齢者は時に社会的孤立に苦しむ。"
      ],
      [
        1355,
        "string",
        "ひも",
        "I tied the box with [string].",
        "私は箱をひもで縛った。"
      ],
      [
        1356,
        "tie",
        "～を縛る",
        "Can you [tie] your shoes by yourself?",
        "自分で靴ひもを結べ（縛れ）ますか。"
      ],
      [
        1357,
        "fix",
        "～を固定する",
        "We need to [fix] the shelf to the wall.",
        "棚を壁に固定する必要がある。"
      ],
      [
        1358,
        "suspend",
        "～を吊るす",
        "They will [suspend] a lamp from the ceiling.",
        "彼らは天井からランプを吊るす。"
      ],
      [
        1359,
        "scatter",
        "～をまき散らす",
        "The farmers [scatter] seeds in the field.",
        "農民たちは畑に種をまき散らす。"
      ],
      [
        1360,
        "release",
        "～を解放する",
        "Let's [release] the fish into the river.",
        "その魚を川に放そう（解放しよう）。"
      ],
      [
        1361,
        "emit",
        "～を排出する",
        "Cars [emit] harmful gases.",
        "車は有害なガスを排出する。"
      ],
      [
        1362,
        "spectator",
        "観客",
        "A [spectator] ran onto the field.",
        "1人の観客がグラウンドに走り込んだ。"
      ]
    ]
  },
  {
    "week": 3,
    "entries": [
      [
        1363,
        "relative",
        "親戚",
        "I visited a [relative] in Hokkaido.",
        "北海道の親戚を訪ねた。"
      ],
      [
        1364,
        "citizen",
        "市民",
        "He became an American [citizen].",
        "彼はアメリカ市民になった。"
      ],
      [
        1365,
        "acquaintance",
        "知人",
        "He is not a friend but an [acquaintance].",
        "彼は友人ではなく知人だ。"
      ],
      [
        1366,
        "committee",
        "委員会",
        "She is a member of the student [committee].",
        "彼女は生徒委員会の一員だ。"
      ],
      [
        1367,
        "folk",
        "人々",
        "These songs are popular among country [folk].",
        "これらの歌は田舎の人々の間で人気がある。"
      ],
      [
        1368,
        "mayor",
        "市長",
        "The [mayor] opened the new library.",
        "市長が新しい図書館の開館を宣言した。"
      ],
      [
        1369,
        "humanity",
        "人類",
        "War is a crime against [humanity].",
        "戦争は人類に対する罪だ。"
      ],
      [
        1370,
        "individual",
        "個人",
        "Each [individual] has different needs.",
        "個人にはそれぞれ異なる必要がある。"
      ],
      [
        1371,
        "semester",
        "学期",
        "The new [semester] starts in April.",
        "新しい学期は4月に始まる。"
      ],
      [
        1372,
        "biology",
        "生物学",
        "We learn about plants and animals in [biology].",
        "私たちは生物学で動植物について学ぶ。"
      ],
      [
        1373,
        "philosophy",
        "哲学",
        "Plato is a great name in Greek [philosophy].",
        "プラトンはギリシャ哲学の偉大な人物だ。"
      ],
      [
        1374,
        "geography",
        "地理",
        "We used a world map in [geography] class.",
        "私たちは地理の授業で世界地図を使った。"
      ],
      [
        1375,
        "psychology",
        "心理学",
        "She studies child [psychology].",
        "彼女は児童心理学を研究している。"
      ],
      [
        1376,
        "logic",
        "論理",
        "I can't follow the [logic] of his argument.",
        "彼の議論の論理についていけない。"
      ],
      [
        1377,
        "instruction",
        "指示",
        "Read the [instruction]s carefully.",
        "指示を注意深く読みなさい。"
      ],
      [
        1378,
        "discipline",
        "しつけ",
        "Children need love and [discipline].",
        "子どもには愛としつけが必要だ。"
      ],
      [
        1379,
        "address",
        "～に取り組む",
        "We must [address] this problem now.",
        "私たちは今この問題に取り組まなければならない。"
      ],
      [
        1380,
        "handle",
        "～を扱う",
        "[Handle] this box with care.",
        "この箱は注意して扱いなさい。"
      ],
      [
        1381,
        "arrange",
        "～を手配する",
        "I'll [arrange] a car for you.",
        "あなたのために車を手配します。"
      ],
      [
        1382,
        "resolve",
        "～を解決する",
        "We need to [resolve] this problem peacefully.",
        "私たちはこの問題を平和的に解決する必要がある。"
      ],
      [
        1383,
        "settle",
        "～を解決する",
        "They tried to [settle] the argument.",
        "彼らはその論争を解決しようとした。"
      ],
      [
        1384,
        "cope",
        "（with ～）（～に）対処する",
        "He learned to [cope] with stress.",
        "彼はストレスに対処できるようになった。"
      ],
      [
        1385,
        "strategy",
        "戦略",
        "We need a new [strategy] to win the game.",
        "試合に勝つには新しい戦略が必要だ。"
      ],
      [
        1386,
        "approach",
        "取り組み方",
        "Let's try a different [approach] to the problem.",
        "その問題に対して別の取り組み方を試そう。"
      ],
      [
        1387,
        "attempt",
        "試み",
        "He passed the test on his first [attempt].",
        "彼は最初の試みで試験に合格した。"
      ],
      [
        1388,
        "clue",
        "手がかり",
        "The police found a [clue] to the crime.",
        "警察は犯罪の手がかりを見つけた。"
      ],
      [
        1389,
        "challenge",
        "難問",
        "Climbing the mountain was a big [challenge].",
        "その山に登ることは大きな難問（挑戦）だった。"
      ],
      [
        1390,
        "bump",
        "ぶつかる",
        "Be careful not to [bump] into the wall.",
        "壁にぶつからないように気をつけて。"
      ],
      [
        1391,
        "crash",
        "激突する",
        "I saw the car [crash] into the wall.",
        "私はその車が壁に激突するのを見た。"
      ],
      [
        1392,
        "burst",
        "破裂する",
        "The balloon will [burst] if you put in too much air.",
        "空気を入れすぎると風船は破裂する。"
      ],
      [
        1393,
        "explode",
        "爆発する",
        "The bomb could [explode] at any time.",
        "その爆弾はいつ爆発してもおかしくない。"
      ],
      [
        1394,
        "collapse",
        "崩壊する",
        "The old bridge may [collapse].",
        "その古い橋は崩壊するかもしれない。"
      ],
      [
        1395,
        "crisis",
        "危機",
        "The country is facing an economic [crisis].",
        "その国は経済危機に直面している。"
      ],
      [
        1396,
        "threat",
        "脅威",
        "Global warming is a [threat] to polar bears.",
        "地球温暖化はホッキョクグマにとって脅威だ。"
      ],
      [
        1397,
        "obstacle",
        "障害",
        "Fear is the biggest [obstacle] to success.",
        "恐れは成功への最大の障害だ。"
      ]
    ]
  },
  {
    "week": 4,
    "entries": [
      [
        1398,
        "burden",
        "重荷",
        "I don't want to be a [burden] to my family.",
        "私は家族の重荷になりたくない。"
      ],
      [
        1399,
        "poison",
        "毒",
        "Some mushrooms contain [poison].",
        "毒を含むキノコもある。"
      ],
      [
        1400,
        "harm",
        "害",
        "Too much sun can do [harm] to your skin.",
        "日光を浴びすぎると肌に害を及ぼすことがある。"
      ],
      [
        1401,
        "rob",
        "～を襲う",
        "They planned to [rob] a bank.",
        "彼らは銀行を襲う計画を立てた。"
      ],
      [
        1402,
        "deprive",
        "（A of B）（A）から（Bを）奪う",
        "War can [deprive] children of education.",
        "戦争は子どもから教育を奪うことがある。"
      ],
      [
        1403,
        "sacrifice",
        "～を犠牲にする",
        "Don't [sacrifice] your health for work.",
        "仕事のために健康を犠牲にしてはいけない。"
      ],
      [
        1404,
        "drown",
        "溺れ死ぬ",
        "You could [drown] in this deep river.",
        "この深い川では溺れ死ぬこともある。"
      ],
      [
        1405,
        "examine",
        "～を調査する",
        "The scientists will [examine] the rocks.",
        "科学者たちはその岩を調査する。"
      ],
      [
        1406,
        "investigate",
        "～を調査する",
        "The police will [investigate] the accident.",
        "警察はその事故を調査するだろう。"
      ],
      [
        1407,
        "search",
        "～を捜す",
        "They had to [search] the house for the key.",
        "彼らは鍵を求めて家の中を捜さなければならなかった。"
      ],
      [
        1408,
        "monitor",
        "～を監視する",
        "Nurses [monitor] the patient's heart rate.",
        "看護師たちは患者の心拍数を監視している。"
      ],
      [
        1409,
        "detect",
        "～を探知する",
        "Dogs can [detect] smells that we cannot.",
        "犬は私たちにわからないにおいを探知できる。"
      ],
      [
        1410,
        "inquiry",
        "調査",
        "The police began an [inquiry] into the fire.",
        "警察はその火事の調査を始めた。"
      ],
      [
        1411,
        "trace",
        "～を捜し出す",
        "They are trying to [trace] the missing boy.",
        "彼らは行方不明の男の子を捜し出そうとしている。"
      ],
      [
        1412,
        "proof",
        "証拠",
        "Do you have any [proof] that he took it?",
        "彼がそれを取ったという証拠はありますか。"
      ],
      [
        1413,
        "invade",
        "～を侵害する",
        "Don't [invade] other people's privacy.",
        "他人のプライバシーを侵害するな。"
      ],
      [
        1414,
        "arrest",
        "～を逮捕する",
        "The police came to [arrest] the man.",
        "警察はその男を逮捕しに来た。"
      ],
      [
        1415,
        "cheat",
        "ごまかす",
        "Never [cheat] on a test.",
        "テストで決してごまかしてはいけない。"
      ],
      [
        1416,
        "murder",
        "殺人",
        "The man was accused of [murder].",
        "その男は殺人の罪で訴えられた。"
      ],
      [
        1417,
        "witness",
        "目撃者",
        "She was a [witness] to the accident.",
        "彼女はその事故の目撃者だった。"
      ],
      [
        1418,
        "prison",
        "刑務所",
        "He spent ten years in [prison].",
        "彼は刑務所で10年過ごした。"
      ],
      [
        1419,
        "insult",
        "侮辱",
        "He took my words as an [insult].",
        "彼は私の言葉を侮辱と受け取った。"
      ],
      [
        1420,
        "abuse",
        "虐待",
        "We must protect children from [abuse].",
        "私たちは子どもを虐待から守らなければならない。"
      ],
      [
        1421,
        "enemy",
        "敵",
        "The snake is the frog's natural [enemy].",
        "ヘビはカエルの天敵だ。"
      ],
      [
        1422,
        "sword",
        "剣",
        "The samurai carried a [sword].",
        "その侍は剣（刀）を持っていた。"
      ],
      [
        1423,
        "victim",
        "犠牲者",
        "He was a [victim] of the war.",
        "彼はその戦争の犠牲者だった。"
      ],
      [
        1424,
        "conflict",
        "対立",
        "There was a [conflict] between the two groups.",
        "その2つの集団の間には対立があった。"
      ],
      [
        1425,
        "triumph",
        "勝利",
        "Winning the final was a great [triumph].",
        "決勝戦に勝ったことは大きな勝利だった。"
      ],
      [
        1426,
        "conquer",
        "～を征服する",
        "The king wanted to [conquer] the whole world.",
        "その王は全世界を征服したかった。"
      ],
      [
        1427,
        "dominate",
        "～を支配する",
        "A few big companies [dominate] the market.",
        "少数の大企業がその市場を支配している。"
      ],
      [
        1428,
        "compete",
        "競争する",
        "Ten teams will [compete] for the prize.",
        "10チームがその賞をかけて競争する。"
      ],
      [
        1429,
        "interfere",
        "邪魔する",
        "Don't [interfere] with my work.",
        "私の仕事を邪魔しないで。"
      ],
      [
        1430,
        "controversial",
        "論争を招く",
        "Nuclear energy is a [controversial] issue.",
        "原子力は論争を招く問題だ。"
      ],
      [
        1431,
        "generous",
        "気前のよい",
        "It was [generous] of you to pay for us.",
        "私たちの分まで払ってくれるなんて気前がよいですね。"
      ]
    ]
  },
  {
    "week": 5,
    "entries": [
      [
        1432,
        "curious",
        "好奇心が強い",
        "Children are [curious] about everything.",
        "子どもは何に対しても好奇心が強い。"
      ],
      [
        1433,
        "aggressive",
        "攻撃的な",
        "This dog becomes [aggressive] when it is scared.",
        "この犬はおびえると攻撃的になる。"
      ],
      [
        1434,
        "stupid",
        "ばかな",
        "I made a [stupid] mistake.",
        "ばかな間違いをしてしまった。"
      ],
      [
        1435,
        "jealous",
        "嫉妬した",
        "She was [jealous] of her sister.",
        "彼女は姉に嫉妬していた。"
      ],
      [
        1436,
        "modest",
        "謙虚な",
        "He is [modest] about his success.",
        "彼は自分の成功について謙虚だ。"
      ],
      [
        1437,
        "brilliant",
        "輝いている",
        "She was wearing a [brilliant] diamond ring.",
        "彼女は輝くダイヤモンドの指輪をはめていた。"
      ],
      [
        1438,
        "lively",
        "生き生きとした",
        "We had a [lively] discussion.",
        "私たちは生き生きとした議論をした。"
      ],
      [
        1439,
        "pure",
        "純粋な",
        "This sweater is made of [pure] wool.",
        "このセーターは純粋な羊毛（純毛）でできている。"
      ],
      [
        1440,
        "steady",
        "着実な",
        "You are making [steady] progress.",
        "あなたは着実な進歩をしている。"
      ],
      [
        1441,
        "stable",
        "安定した",
        "He wants a [stable] job.",
        "彼は安定した仕事を求めている。"
      ],
      [
        1442,
        "casual",
        "気楽な",
        "You can wear [casual] clothes to the party.",
        "そのパーティーには気楽な（普段の）服を着てきていい。"
      ],
      [
        1443,
        "mature",
        "成熟した",
        "She is very [mature] for her age.",
        "彼女は年齢のわりにとても成熟している。"
      ],
      [
        1444,
        "magnificent",
        "壮大な",
        "We saw a [magnificent] palace.",
        "私たちは壮大な宮殿を見た。"
      ],
      [
        1445,
        "incredible",
        "信じられない",
        "He told us an [incredible] story.",
        "彼は私たちに信じられない話をした。"
      ],
      [
        1446,
        "genuine",
        "心からの",
        "She showed [genuine] interest in my work.",
        "彼女は私の作品に心からの興味を示した。"
      ],
      [
        1447,
        "superior",
        "（be － to ～）～より優れている",
        "This new phone is [superior] to the old one.",
        "この新しい電話は古いものより優れている。"
      ],
      [
        1448,
        "luxury",
        "高級",
        "We stayed at a [luxury] hotel.",
        "私たちは高級ホテルに泊まった。"
      ],
      [
        1449,
        "negative",
        "否定的な",
        "She gave me a [negative] answer.",
        "彼女は私に否定的な答えをした。"
      ],
      [
        1450,
        "vague",
        "曖昧な",
        "He gave only a [vague] answer.",
        "彼は曖昧な答えしかしなかった。"
      ],
      [
        1451,
        "rough",
        "粗い",
        "This paper has a [rough] surface.",
        "この紙は表面が粗い。"
      ],
      [
        1452,
        "severe",
        "厳しい",
        "We had a [severe] winter last year.",
        "昨年は冬が厳しかった。"
      ],
      [
        1453,
        "passive",
        "受動的な",
        "Don't be so [passive]; say what you want.",
        "そんなに受動的にならず、望みを言いなさい。"
      ],
      [
        1454,
        "primitive",
        "原始的な",
        "People used [primitive] tools in those days.",
        "当時の人々は原始的な道具を使っていた。"
      ],
      [
        1455,
        "insane",
        "正気でない",
        "It is [insane] to drive so fast.",
        "そんなに速く運転するなんて正気でない。"
      ],
      [
        1456,
        "odd",
        "奇妙な",
        "There is something [odd] about his story.",
        "彼の話にはどこか奇妙なところがある。"
      ],
      [
        1457,
        "horrible",
        "とてもひどい",
        "I had a [horrible] dream last night.",
        "昨夜、とてもひどい夢を見た。"
      ],
      [
        1458,
        "miserable",
        "悲惨な",
        "The people lived in [miserable] conditions.",
        "人々は悲惨な状況で暮らしていた。"
      ],
      [
        1459,
        "cruel",
        "残酷な",
        "Don't be [cruel] to animals.",
        "動物に残酷なことをするな。"
      ],
      [
        1460,
        "ridiculous",
        "ばかげた",
        "That is a [ridiculous] idea.",
        "それはばかげた考えだ。"
      ],
      [
        1461,
        "nasty",
        "不快な",
        "There was a [nasty] smell in the kitchen.",
        "台所で不快なにおいがした。"
      ],
      [
        1462,
        "delicate",
        "繊細な",
        "Glass is [delicate], so be careful.",
        "ガラスは繊細だから、気をつけて。"
      ],
      [
        1463,
        "principal",
        "主要な",
        "Rice is the [principal] food in Japan.",
        "米は日本の主要な食べ物だ。"
      ],
      [
        1464,
        "primary",
        "主な",
        "Our [primary] goal is safety.",
        "私たちの主な目標は安全だ。"
      ],
      [
        1465,
        "precious",
        "貴重な",
        "Time is more [precious] than money.",
        "時間はお金より貴重だ。"
      ],
      [
        1466,
        "essential",
        "不可欠な",
        "Water is [essential] for life.",
        "水は生命に不可欠だ。"
      ],
      [
        1467,
        "critical",
        "重大な",
        "We are at a [critical] point in the project.",
        "私たちはその事業の重大な局面にいる。"
      ]
    ]
  },
  {
    "week": 6,
    "entries": [
      [
        1468,
        "crucial",
        "重大な",
        "This is a [crucial] game for our team.",
        "これは私たちのチームにとって重大な試合だ。"
      ],
      [
        1469,
        "fundamental",
        "根本的な",
        "There is a [fundamental] difference between them.",
        "それらの間には根本的な違いがある。"
      ],
      [
        1470,
        "ultimate",
        "究極の",
        "Our [ultimate] goal is world peace.",
        "私たちの究極の目標は世界平和だ。"
      ],
      [
        1471,
        "relevant",
        "関連のある",
        "His question is not [relevant] to this topic.",
        "彼の質問はこの話題と関連がない。"
      ],
      [
        1472,
        "priority",
        "優先",
        "Safety is our first [priority].",
        "安全が私たちの最優先だ。"
      ],
      [
        1473,
        "logical",
        "論理的な",
        "His explanation was clear and [logical].",
        "彼の説明は明快で論理的だった。"
      ],
      [
        1474,
        "efficient",
        "能率的な",
        "This is an [efficient] way to study.",
        "これは能率的な勉強法だ。"
      ],
      [
        1475,
        "reasonable",
        "理にかなった",
        "Your request is quite [reasonable].",
        "あなたの要望は十分に理にかなっている。"
      ],
      [
        1476,
        "rational",
        "理性的な",
        "Try to make a [rational] decision.",
        "理性的な決定をするようにしなさい。"
      ],
      [
        1477,
        "plain",
        "明白な",
        "It is [plain] that he is wrong.",
        "彼が間違っているのは明白だ。"
      ],
      [
        1478,
        "obvious",
        "明白な",
        "It is [obvious] that she is angry.",
        "彼女が怒っているのは明白だ。"
      ],
      [
        1479,
        "vivid",
        "鮮明な",
        "I have [vivid] memories of that day.",
        "私にはその日の鮮明な記憶がある。"
      ],
      [
        1480,
        "remarkable",
        "注目すべき",
        "She has made [remarkable] progress.",
        "彼女は注目すべき進歩を遂げた。"
      ],
      [
        1481,
        "outstanding",
        "傑出した",
        "He is an [outstanding] player.",
        "彼は傑出した選手だ。"
      ],
      [
        1482,
        "definite",
        "明確な",
        "I can't give you a [definite] answer now.",
        "今は明確な答えを出せない。"
      ],
      [
        1483,
        "marked",
        "際立った",
        "There was a [marked] change in his attitude.",
        "彼の態度に際立った変化があった。"
      ],
      [
        1484,
        "stuff",
        "物",
        "What is all this [stuff] on the floor?",
        "床の上にあるこの物は全部何？"
      ],
      [
        1485,
        "fragment",
        "破片",
        "I found a [fragment] of glass on the floor.",
        "床にガラスの破片を見つけた。"
      ],
      [
        1486,
        "brick",
        "れんが",
        "The house is made of [brick].",
        "その家はれんがでできている。"
      ],
      [
        1487,
        "pole",
        "棒",
        "The flag is at the top of the [pole].",
        "旗は棒（ポール）の先端にある。"
      ],
      [
        1488,
        "substance",
        "物質",
        "Salt is a white [substance].",
        "塩は白い物質だ。"
      ],
      [
        1489,
        "identify",
        "～を特定する",
        "Can you [identify] this bird?",
        "この鳥の種類を特定できますか。"
      ],
      [
        1490,
        "separate",
        "別々の",
        "They sleep in [separate] rooms.",
        "彼らは別々の部屋で寝る。"
      ],
      [
        1491,
        "respective",
        "それぞれの",
        "The students went back to their [respective] homes.",
        "生徒たちはそれぞれの家に帰った。"
      ],
      [
        1492,
        "given",
        "定められた",
        "Finish the test within the [given] time.",
        "定められた時間内にテストを終えなさい。"
      ],
      [
        1493,
        "particular",
        "ある特定の",
        "Is there any [particular] book you want?",
        "欲しい特定の本はありますか。"
      ],
      [
        1494,
        "mutual",
        "相互の",
        "Friendship is based on [mutual] trust.",
        "友情は相互の信頼に基づいている。"
      ],
      [
        1495,
        "unit",
        "単位",
        "A meter is a [unit] of length.",
        "メートルは長さの単位だ。"
      ],
      [
        1496,
        "proportion",
        "比率",
        "The [proportion] of women in the company is high.",
        "その会社では女性の比率が高い。"
      ],
      [
        1497,
        "quantity",
        "量",
        "We need a large [quantity] of water.",
        "大量の水が必要だ。"
      ],
      [
        1498,
        "volume",
        "容積",
        "What is the [volume] of this box?",
        "この箱の容積はどのくらいですか。"
      ],
      [
        1499,
        "calculate",
        "～を計算する",
        "Let's [calculate] the total cost.",
        "総費用を計算しよう。"
      ],
      [
        1500,
        "range",
        "範囲",
        "The store sells a wide [range] of goods.",
        "その店は幅広い範囲の商品を売っている。"
      ],
      [
        1501,
        "scope",
        "範囲",
        "That question is beyond the [scope] of this book.",
        "その問題はこの本の範囲を超えている。"
      ],
      [
        1502,
        "scale",
        "規模",
        "They began the project on a large [scale].",
        "彼らは大規模にその事業を始めた。"
      ]
    ]
  },
  {
    "week": 7,
    "entries": [
      [
        1503,
        "enormous",
        "莫大な",
        "He spent an [enormous] amount of money.",
        "彼は莫大なお金を使った。"
      ],
      [
        1504,
        "numerous",
        "多くの",
        "There are [numerous] stars in the sky.",
        "空には多くの星がある。"
      ],
      [
        1505,
        "broad",
        "幅広い",
        "He has a [broad] knowledge of music.",
        "彼は音楽の幅広い知識を持っている。"
      ],
      [
        1506,
        "vast",
        "広大な",
        "The Sahara is a [vast] desert.",
        "サハラは広大な砂漠だ。"
      ],
      [
        1507,
        "huge",
        "巨大な",
        "An elephant is a [huge] animal.",
        "ゾウは巨大な動物だ。"
      ],
      [
        1508,
        "tiny",
        "とても小さな",
        "The baby has [tiny] hands.",
        "その赤ちゃんはとても小さな手をしている。"
      ],
      [
        1509,
        "global",
        "世界的な",
        "English is a [global] language.",
        "英語は世界的な言語だ。"
      ],
      [
        1510,
        "universal",
        "普遍的な",
        "Music is a [universal] language.",
        "音楽は普遍的な言語だ。"
      ],
      [
        1511,
        "maximum",
        "最大限",
        "This elevator carries a [maximum] of ten people.",
        "このエレベーターは最大限10人まで運べる。"
      ],
      [
        1512,
        "sort",
        "種（類）",
        "What [sort] of music do you like?",
        "どんな種類の音楽が好きですか。"
      ],
      [
        1513,
        "content",
        "中身",
        "Show me the [content]s of your bag.",
        "かばんの中身を見せなさい。"
      ],
      [
        1514,
        "alternative",
        "代わりのもの",
        "We have no [alternative] but to wait.",
        "待つよりほかに代わりの手段がない。"
      ],
      [
        1515,
        "contrast",
        "対比",
        "The [contrast] between light and shadow is beautiful.",
        "光と影の対比が美しい。"
      ],
      [
        1516,
        "resemble",
        "～に似ている",
        "You [resemble] your mother.",
        "あなたはお母さんに似ている。"
      ],
      [
        1517,
        "abstract",
        "抽象的な",
        "Beauty is an [abstract] idea.",
        "美は抽象的な概念だ。"
      ],
      [
        1518,
        "annual",
        "年に1 度の",
        "The school's [annual] festival is in September.",
        "その学校の年に1度の祭りは9月にある。"
      ],
      [
        1519,
        "current",
        "最新の",
        "This magazine covers [current] events.",
        "この雑誌は最新の出来事を扱っている。"
      ],
      [
        1520,
        "contemporary",
        "現代の",
        "I like [contemporary] music.",
        "私は現代の音楽が好きだ。"
      ],
      [
        1521,
        "temporary",
        "一時的な",
        "This is only a [temporary] solution.",
        "これは一時的な解決策にすぎない。"
      ],
      [
        1522,
        "permanent",
        "永久的な",
        "He is looking for a [permanent] job.",
        "彼は永久的な（正規の）仕事を探している。"
      ],
      [
        1523,
        "brief",
        "手短な",
        "She gave a [brief] explanation.",
        "彼女は手短な説明をした。"
      ],
      [
        1524,
        "rapid",
        "急速な",
        "We were surprised by the [rapid] change.",
        "私たちはその急速な変化に驚いた。"
      ],
      [
        1525,
        "initial",
        "最初の",
        "My [initial] plan was to go by car.",
        "私の最初の計画は車で行くことだった。"
      ],
      [
        1526,
        "immediately",
        "すぐに",
        "Please call me [immediately].",
        "すぐに私に電話してください。"
      ],
      [
        1527,
        "meanwhile",
        "その間",
        "I'll cook. [Meanwhile], please set the table.",
        "私が料理をする。その間に食卓の準備をして。"
      ],
      [
        1528,
        "deadline",
        "締め切り",
        "The [deadline] for the report is Friday.",
        "報告書の締め切りは金曜日だ。"
      ],
      [
        1529,
        "session",
        "期間",
        "The training [session] lasts two hours.",
        "その研修の時間（期間）は2時間だ。"
      ],
      [
        1530,
        "era",
        "時代",
        "We live in the [era] of the Internet.",
        "私たちはインターネットの時代に生きている。"
      ],
      [
        1531,
        "decade",
        "10年",
        "The town has changed a lot in the last [decade].",
        "その町はこの10年で大きく変わった。"
      ],
      [
        1532,
        "former",
        "前者",
        "Of tea and coffee, I prefer the [former].",
        "紅茶とコーヒーなら、私は前者のほうが好きだ。"
      ],
      [
        1533,
        "postpone",
        "～を延期する",
        "We had to [postpone] the game because of rain.",
        "雨のため試合を延期しなければならなかった。"
      ],
      [
        1534,
        "region",
        "地域",
        "This [region] is famous for its wine.",
        "この地域はワインで有名だ。"
      ],
      [
        1535,
        "district",
        "地区",
        "He works in the business [district].",
        "彼はビジネス地区で働いている。"
      ],
      [
        1536,
        "border",
        "国境",
        "They crossed the [border] into Mexico.",
        "彼らは国境を越えてメキシコに入った。"
      ],
      [
        1537,
        "distant",
        "遠い",
        "We could hear [distant] thunder.",
        "遠い雷の音が聞こえた。"
      ]
    ]
  },
  {
    "week": 8,
    "entries": [
      [
        1538,
        "remote",
        "遠い",
        "She lives in a [remote] village.",
        "彼女は遠く離れた村に住んでいる。"
      ],
      [
        1539,
        "domestic",
        "国内の",
        "I took a [domestic] flight to Sapporo.",
        "私は札幌まで国内線に乗った。"
      ],
      [
        1540,
        "locate",
        "（be －d）～に位置している",
        "The hotel is [locate]d near the beach.",
        "そのホテルは浜辺の近くに位置している。"
      ],
      [
        1541,
        "occupy",
        "～を占める",
        "Books [occupy] most of the room.",
        "本が部屋の大部分を占めている。"
      ],
      [
        1542,
        "surround",
        "～を取り囲む",
        "High mountains [surround] the village.",
        "高い山々がその村を取り囲んでいる。"
      ],
      [
        1543,
        "occasion",
        "場合",
        "I wear this dress only on a special [occasion].",
        "このドレスは特別な場合にだけ着る。"
      ],
      [
        1544,
        "incident",
        "出来事",
        "The police are looking into the [incident].",
        "警察はその出来事を調べている。"
      ],
      [
        1545,
        "circumstance",
        "状況",
        "I will never give up under any [circumstance]s.",
        "どんな状況でも私は決してあきらめない。"
      ],
      [
        1546,
        "outcome",
        "結果",
        "No one could predict the [outcome] of the game.",
        "だれも試合の結果を予測できなかった。"
      ],
      [
        1547,
        "rare",
        "珍しい",
        "It is [rare] to see snow in this area.",
        "この地域で雪を見るのは珍しい。"
      ],
      [
        1548,
        "urgent",
        "緊急の",
        "I have an [urgent] message for you.",
        "あなたに緊急の伝言があります。"
      ],
      [
        1549,
        "inevitable",
        "避けられない",
        "Death is [inevitable].",
        "死は避けられない。"
      ],
      [
        1550,
        "accidental",
        "偶然の",
        "Our meeting was purely [accidental].",
        "私たちの出会いは全くの偶然だった。"
      ],
      [
        1551,
        "tense",
        "張り詰めた",
        "The players looked [tense] before the game.",
        "試合前、選手たちは張り詰めた様子だった。"
      ],
      [
        1552,
        "calm",
        "落ち着いた",
        "Stay [calm] and walk to the exit.",
        "落ち着いて出口まで歩きなさい。"
      ],
      [
        1553,
        "dull",
        "退屈な",
        "The movie was so [dull] that I fell asleep.",
        "その映画は退屈で、寝てしまった。"
      ],
      [
        1554,
        "awkward",
        "ぎこちない",
        "There was an [awkward] silence.",
        "ぎこちない沈黙があった。"
      ],
      [
        1555,
        "steep",
        "険しい",
        "We climbed a [steep] hill.",
        "私たちは険しい丘を登った。"
      ],
      [
        1556,
        "shallow",
        "浅い",
        "The river is [shallow] here, so we can walk across.",
        "ここは川が浅いので、歩いて渡れる。"
      ],
      [
        1557,
        "spare",
        "余分な",
        "I have a [spare] key at home.",
        "家に余分な（予備の）鍵がある。"
      ],
      [
        1558,
        "mess",
        "乱雑",
        "Your room is a [mess]!",
        "あなたの部屋は散らかっている（乱雑だ）。"
      ],
      [
        1559,
        "shortage",
        "不足",
        "There is a [shortage] of doctors in this area.",
        "この地域では医師が不足している。"
      ],
      [
        1560,
        "method",
        "方法",
        "This is a new [method] of teaching.",
        "これは新しい教育方法だ。"
      ],
      [
        1561,
        "medium",
        "手段",
        "Television is a powerful [medium].",
        "テレビは強力な（情報伝達の）手段だ。"
      ],
      [
        1562,
        "consequence",
        "結果",
        "You must think about the [consequence]s of your actions.",
        "自分の行動の結果について考えなければならない。"
      ],
      [
        1563,
        "process",
        "過程",
        "Learning a language is a long [process].",
        "言語の習得は長い過程だ。"
      ],
      [
        1564,
        "storage",
        "貯蔵",
        "This room is used for food [storage].",
        "この部屋は食料の貯蔵に使われている。"
      ],
      [
        1565,
        "equipment",
        "設備",
        "The hospital has modern [equipment].",
        "その病院には最新の設備がある。"
      ],
      [
        1566,
        "device",
        "装置",
        "This [device] can measure your heart rate.",
        "この装置は心拍数を測定できる。"
      ],
      [
        1567,
        "means",
        "手段",
        "The train is the fastest [means] of transportation here.",
        "ここでは電車が最も速い交通手段だ。"
      ],
      [
        1568,
        "intend",
        "（to do）～するつもりだ",
        "I [intend] to study law at university.",
        "私は大学で法律を学ぶつもりだ。"
      ],
      [
        1569,
        "aim",
        "狙う",
        "You should [aim] for the top.",
        "頂点を狙うべきだ。"
      ],
      [
        1570,
        "objective",
        "客観的な",
        "We need an [objective] opinion.",
        "私たちには客観的な意見が必要だ。"
      ],
      [
        1571,
        "motive",
        "動機",
        "What was the [motive] for the crime?",
        "その犯罪の動機は何だったのか。"
      ],
      [
        1572,
        "deliberately",
        "故意に",
        "He [deliberately] broke the window.",
        "彼は故意に窓を割った。"
      ],
      [
        1573,
        "nearly",
        "ほとんど",
        "I [nearly] missed the train.",
        "もう少しで（ほとんど）電車に乗り遅れるところだった。"
      ]
    ]
  },
  {
    "week": 9,
    "entries": [
      [
        1574,
        "largely",
        "大部分は",
        "The success was [largely] due to her efforts.",
        "その成功は大部分は彼女の努力のおかげだった。"
      ],
      [
        1575,
        "entire",
        "全ての",
        "He spent the [entire] day in bed.",
        "彼は丸1日（1日の全て）をベッドで過ごした。"
      ],
      [
        1576,
        "absolute",
        "絶対的な",
        "I have [absolute] trust in you.",
        "私はあなたに絶対的な信頼を置いている。"
      ],
      [
        1577,
        "faint",
        "かすかな",
        "I heard a [faint] sound from the next room.",
        "隣の部屋からかすかな音が聞こえた。"
      ],
      [
        1578,
        "subtle",
        "かすかな",
        "There is a [subtle] difference between the two colors.",
        "その2つの色にはかすかな違いがある。"
      ],
      [
        1579,
        "abundant",
        "豊富な",
        "The country has [abundant] natural resources.",
        "その国には豊富な天然資源がある。"
      ],
      [
        1580,
        "tremendous",
        "すさまじい",
        "There was a [tremendous] noise outside.",
        "外ですさまじい音がした。"
      ],
      [
        1581,
        "extraordinary",
        "並外れた",
        "She has an [extraordinary] memory.",
        "彼女は並外れた記憶力を持っている。"
      ],
      [
        1582,
        "adequate",
        "十分な",
        "We need [adequate] food and water.",
        "私たちには十分な食料と水が必要だ。"
      ],
      [
        1583,
        "sufficient",
        "十分な",
        "Do we have [sufficient] time to finish it?",
        "それを終えるのに十分な時間がありますか。"
      ],
      [
        1584,
        "barely",
        "かろうじて",
        "I could [barely] hear his voice.",
        "彼の声がかろうじて聞こえた。"
      ],
      [
        1585,
        "eventually",
        "最終的に",
        "He [eventually] found his lost key.",
        "彼は最終的になくした鍵を見つけた。"
      ],
      [
        1586,
        "approximately",
        "おおよそ",
        "The trip takes [approximately] three hours.",
        "その移動にはおおよそ3時間かかる。"
      ],
      [
        1587,
        "frequently",
        "頻繁に",
        "Buses run [frequently] in this city.",
        "この都市ではバスが頻繁に走っている。"
      ],
      [
        1588,
        "seldom",
        "めったに～ない",
        "He [seldom] eats meat.",
        "彼はめったに肉を食べない。"
      ],
      [
        1589,
        "apparently",
        "見たところでは",
        "[Apparently], they are moving to Tokyo.",
        "見たところ、彼らは東京に引っ越すようだ。"
      ],
      [
        1590,
        "indeed",
        "実際に",
        "A friend in need is a friend [indeed].",
        "困ったときの友こそ実際に（本当の）友だ。"
      ],
      [
        1591,
        "merely",
        "～にすぎない",
        "It was [merely] a joke.",
        "それは冗談にすぎなかった。"
      ],
      [
        1592,
        "altogether",
        "完全に",
        "The rain stopped [altogether] in the evening.",
        "晩には雨は完全にやんだ。"
      ],
      [
        1593,
        "nevertheless",
        "それにもかかわらず",
        "It was raining. [Nevertheless], we went out.",
        "雨が降っていた。それにもかかわらず私たちは出かけた。"
      ],
      [
        1594,
        "somehow",
        "何らかの方法で",
        "We must finish this [somehow].",
        "何らかの方法でこれを終えなければならない。"
      ],
      [
        1595,
        "thus",
        "それゆえ",
        "He didn't study and [thus] failed the exam.",
        "彼は勉強せず、それゆえ試験に落ちた。"
      ],
      [
        1596,
        "pretty",
        "まあまあ",
        "The test was [pretty] easy.",
        "そのテストはまあまあ簡単だった。"
      ],
      [
        1597,
        "regardless",
        "（of ～）（～とは）無関係に",
        "Anyone can join, [regardless] of age.",
        "年齢とは無関係に、だれでも参加できる。"
      ],
      [
        1598,
        "despite",
        "～にもかかわらず",
        "[Despite] the rain, the game continued.",
        "雨にもかかわらず、試合は続いた。"
      ],
      [
        1599,
        "via",
        "～経由で",
        "We flew to London [via] Paris.",
        "私たちはパリ経由でロンドンに飛んだ。"
      ],
      [
        1600,
        "unless",
        "～の場合を除いて",
        "You will be late [unless] you hurry.",
        "急ぐ場合を除いて（急がないと）遅れるよ。"
      ]
    ]
  }
];

registerLeapPart(HQ, {
  part: 5,
  partTitle: "Passive Vocabulary 2",
  startOrder: 282,
  weeks
});

export const units = HQ.units;
export const cards = HQ.cards;
