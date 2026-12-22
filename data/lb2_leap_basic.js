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
        401,
        "make",
        "Oに～をやらせる",
        "My parents [make] me clean my room every week.",
        "両親は毎週、私に部屋の掃除をさせる。"
      ],
      [
        402,
        "have",
        "Oに～してもらう",
        "I'll [have] my brother carry this bag.",
        "兄にこのかばんを運んでもらおう。"
      ],
      [
        403,
        "let",
        "Oが～するのを許す",
        "Please [let] me use your phone.",
        "あなたの電話を使わせてください。"
      ],
      [
        404,
        "explain",
        "～を説明する",
        "Can you [explain] this rule to me?",
        "この規則を私に説明してもらえますか。"
      ],
      [
        405,
        "describe",
        "～を説明する",
        "Please [describe] the man you saw.",
        "あなたが見た男性について（特徴を）説明してください。"
      ],
      [
        406,
        "communicate",
        "意思の疎通をはかる",
        "We [communicate] with each other by e-mail.",
        "私たちはメールで意思の疎通をはかっている。"
      ],
      [
        407,
        "express",
        "～を表現する",
        "It is hard to [express] my feelings in English.",
        "自分の気持ちを英語で表現するのは難しい。"
      ],
      [
        408,
        "greet",
        "～に挨拶する",
        "We [greet] our teacher every morning.",
        "私たちは毎朝先生に挨拶する。"
      ],
      [
        409,
        "bow",
        "おじぎする",
        "Japanese people often [bow] when they meet.",
        "日本人は会ったときによくおじぎをする。"
      ],
      [
        410,
        "agree",
        "賛成する",
        "I [agree] with your idea.",
        "私はあなたの考えに賛成だ。"
      ],
      [
        411,
        "disagree",
        "反対である",
        "I'm sorry, but I [disagree] with you.",
        "申し訳ないが、あなたの意見には反対だ。"
      ],
      [
        412,
        "against",
        "に反対で",
        "Are you for or [against] the plan?",
        "その計画に賛成ですか、反対ですか。"
      ],
      [
        413,
        "be opposed to ～",
        "～に反対である",
        "Many people seem to [be opposed to] the new law.",
        "多くの人が新しい法律に反対しているようだ。"
      ],
      [
        414,
        "argue",
        "～と主張する",
        "Some people [argue] that homework is not necessary.",
        "宿題は必要ないと主張する人もいる。"
      ],
      [
        415,
        "claim",
        "～と主張する",
        "They [claim] that the story is true.",
        "彼らはその話が本当だと主張している。"
      ],
      [
        416,
        "emphasize",
        "～を強調する",
        "I want to [emphasize] the importance of sleep.",
        "私は睡眠の大切さを強調したい。"
      ],
      [
        417,
        "complain",
        "文句を言う",
        "He often [complain]s about the food.",
        "彼はよく食べ物について文句を言う。"
      ],
      [
        418,
        "criticize",
        "～を批判する",
        "Don't [criticize] others without a good reason.",
        "きちんとした理由もなく他人を批判してはいけない。"
      ],
      [
        419,
        "discuss",
        "～について話し合う",
        "Let's [discuss] the problem tomorrow.",
        "明日その問題について話し合おう。"
      ],
      [
        420,
        "debate",
        "討論",
        "We had a [debate] about school uniforms.",
        "私たちは制服について討論をした。"
      ],
      [
        421,
        "aloud",
        "声を出して",
        "Please read the sentence [aloud].",
        "その文を声に出して読んでください。"
      ],
      [
        422,
        "thank",
        "～にお礼を言う",
        "I want to [thank] you for your help.",
        "手伝ってくれたことにお礼を言いたいです。"
      ],
      [
        423,
        "owe",
        "（A to B）（A）は（B の）おかげだ",
        "I [owe] my success to my parents.",
        "私の成功は両親のおかげだ。"
      ],
      [
        424,
        "grateful",
        "感謝している",
        "I am [grateful] for your advice.",
        "あなたの助言に感謝しています。"
      ],
      [
        425,
        "excuse",
        "言い訳",
        "That is not a good [excuse] for being late.",
        "それは遅刻のよい言い訳にはならない。"
      ],
      [
        426,
        "forgive",
        "～を許す",
        "Please [forgive] me for my mistake.",
        "私の間違いを許してください。"
      ],
      [
        427,
        "apologize",
        "謝る",
        "You should [apologize] to her.",
        "彼女に謝るべきだ。"
      ],
      [
        428,
        "celebrate",
        "～を祝う",
        "We [celebrate] his birthday every year.",
        "私たちは毎年彼の誕生日を祝う。"
      ],
      [
        429,
        "congratulate",
        "～を祝う",
        "Let me [congratulate] you on your success.",
        "あなたの成功を祝わせてください。"
      ],
      [
        430,
        "impress",
        "～に印象を与える",
        "His speech will [impress] many people.",
        "彼のスピーチは多くの人に感銘（印象）を与えるだろう。"
      ],
      [
        431,
        "admire",
        "～を称賛する",
        "I [admire] her courage.",
        "私は彼女の勇気を称賛する。"
      ],
      [
        432,
        "respect",
        "～を尊敬する",
        "We should [respect] other people's opinions.",
        "他人の意見を尊重（尊敬）すべきだ。"
      ],
      [
        433,
        "praise",
        "～を褒める",
        "Teachers should [praise] students for their efforts.",
        "教師は生徒の努力を褒めるべきだ。"
      ],
      [
        434,
        "award",
        "賞",
        "The movie won an [award] for best music.",
        "その映画は最優秀音楽賞を受賞した。"
      ],
      [
        435,
        "prize",
        "賞",
        "She won first [prize] in the speech contest.",
        "彼女はスピーチコンテストで1等賞を取った。"
      ],
      [
        436,
        "reward",
        "報酬",
        "He got a [reward] for finding the lost dog.",
        "彼は迷子の犬を見つけて報酬をもらった。"
      ],
      [
        437,
        "reputation",
        "評判",
        "The restaurant has a good [reputation].",
        "そのレストランは評判がよい。"
      ],
      [
        438,
        "cheer",
        "～に声援を送る",
        "Let's [cheer] our team.",
        "私たちのチームに声援を送ろう。"
      ],
      [
        439,
        "support",
        "～を支持する",
        "I [support] your decision.",
        "私はあなたの決定を支持します。"
      ],
      [
        440,
        "recommend",
        "～を推薦する",
        "Can you [recommend] a good book?",
        "よい本を推薦してもらえますか。"
      ]
    ]
  },
  {
    "week": 2,
    "entries": [
      [
        441,
        "attend",
        "～に出席する",
        "I have to [attend] a meeting this afternoon.",
        "今日の午後、会議に出席しなければならない。"
      ],
      [
        442,
        "represent",
        "～を代表する",
        "She will [represent] Japan at the Olympics.",
        "彼女はオリンピックで日本を代表する。"
      ],
      [
        443,
        "belong",
        "所属している",
        "I [belong] to the tennis club.",
        "私はテニス部に所属している。"
      ],
      [
        444,
        "independent",
        "独立した",
        "She wants to be [independent] of her parents.",
        "彼女は両親から独立したいと思っている。"
      ],
      [
        445,
        "act",
        "行動する",
        "Think carefully before you [act].",
        "行動する前によく考えなさい。"
      ],
      [
        446,
        "pretend",
        "ふりをする",
        "Don't [pretend] to be asleep.",
        "寝ているふりをするな。"
      ],
      [
        447,
        "behave",
        "振る舞う",
        "Please [behave] yourself in the museum.",
        "美術館では行儀よく振る舞ってください。"
      ],
      [
        448,
        "tend",
        "～する傾向にある",
        "People [tend] to eat more in winter.",
        "人は冬にたくさん食べる傾向にある。"
      ],
      [
        449,
        "bear",
        "～に耐える",
        "I can't [bear] this heat.",
        "この暑さには耐えられない。"
      ],
      [
        450,
        "obey",
        "～に従う",
        "You must [obey] the rules.",
        "規則に従わなければならない。"
      ],
      [
        451,
        "imitate",
        "～をまねる",
        "Children often [imitate] their parents.",
        "子どもはよく親のまねをする。"
      ],
      [
        452,
        "attitude",
        "態度",
        "She has a positive [attitude] toward her studies.",
        "彼女は勉強に対して前向きな態度をとっている。"
      ],
      [
        453,
        "manner",
        "方法",
        "He spoke to me in a friendly [manner].",
        "彼は親しげな方法で（親しげに）私に話しかけた。"
      ],
      [
        454,
        "allow",
        "～を許可する",
        "My parents don't [allow] me to go out at night.",
        "両親は私が夜に外出するのを許可しない。"
      ],
      [
        455,
        "admit",
        "～を認める",
        "He didn't [admit] his mistake.",
        "彼は自分の間違いを認めなかった。"
      ],
      [
        456,
        "accept",
        "～を受け入れる",
        "I'm happy to [accept] your invitation.",
        "喜んであなたの招待を受け入れます。"
      ],
      [
        457,
        "take ～ for granted",
        "～を当然のことと思う",
        "Don't [take] your health [for granted].",
        "健康を当然のことと思ってはいけない。"
      ],
      [
        458,
        "natural",
        "当然の",
        "It is [natural] for parents to worry about their children.",
        "親が子どもの心配をするのは当然だ。"
      ],
      [
        459,
        "seem",
        "～のように思われる",
        "You [seem] tired today.",
        "今日は疲れているようですね。"
      ],
      [
        460,
        "consider",
        "～をよく考える",
        "Please [consider] my idea.",
        "私の考えをよく検討（考慮）してください。"
      ],
      [
        461,
        "regard",
        "（A as B）（A）を（Bと）みなす",
        "We [regard] him as a great leader.",
        "私たちは彼を偉大な指導者とみなしている。"
      ],
      [
        462,
        "interpret",
        "～を解釈する",
        "How do you [interpret] this poem?",
        "この詩をどう解釈しますか。"
      ],
      [
        463,
        "imagine",
        "～を想像する",
        "Can you [imagine] life without the Internet?",
        "インターネットのない生活を想像できますか。"
      ],
      [
        464,
        "guess",
        "～を推測する",
        "Can you [guess] my age?",
        "私の年齢を推測できますか。"
      ],
      [
        465,
        "expect",
        "～を予期する",
        "I [expect] him to arrive soon.",
        "彼はもうすぐ着くだろうと予期している。"
      ],
      [
        466,
        "predict",
        "～を予測する",
        "No one can [predict] the future.",
        "だれも未来を予測できない。"
      ],
      [
        467,
        "estimate",
        "～を推定する",
        "Experts [estimate] the cost at one million yen.",
        "専門家は費用を100万円と推定している。"
      ],
      [
        468,
        "recognize",
        "～が誰だか分かる",
        "I didn't [recognize] her with her new haircut.",
        "髪型が変わっていて、彼女だと分からなかった。"
      ],
      [
        469,
        "realize",
        "～を理解する",
        "I didn't [realize] that it was so late.",
        "そんなに遅い時間だとは気づいて（理解して）いなかった。"
      ],
      [
        470,
        "appreciate",
        "～を理解する",
        "You will [appreciate] the value of friends someday.",
        "いつか友人の価値がよくわかる（理解する）だろう。"
      ],
      [
        471,
        "aware",
        "気づいている",
        "He was not [aware] of the danger.",
        "彼はその危険に気づいていなかった。"
      ],
      [
        472,
        "concerned",
        "関心を持っている",
        "Many people are [concerned] about the environment.",
        "多くの人が環境に関心を持っている。"
      ],
      [
        473,
        "wonder",
        "～かなと思う",
        "I [wonder] why he is absent today.",
        "彼は今日どうして休みなのかなと思う。"
      ],
      [
        474,
        "doubt",
        "～を疑う",
        "I [doubt] his story.",
        "私は彼の話を疑っている。"
      ],
      [
        475,
        "judge",
        "～を判断する",
        "Don't [judge] people by their clothes.",
        "服装で人を判断してはいけない。"
      ],
      [
        476,
        "compare",
        "～を比較する",
        "Let's [compare] these two pictures.",
        "この2枚の写真を比較してみよう。"
      ],
      [
        477,
        "determine",
        "～を決める",
        "Your choice will [determine] your future.",
        "あなたの選択が将来を決めるだろう。"
      ],
      [
        478,
        "attention",
        "注意",
        "Pay [attention] to the teacher.",
        "先生に注意を払いなさい。"
      ],
      [
        479,
        "concentrate",
        "集中する",
        "I can't [concentrate] on my studies here.",
        "ここでは勉強に集中できない。"
      ],
      [
        480,
        "focus",
        "焦点を当てる",
        "Let's [focus] on this problem.",
        "この問題に焦点を当てよう。"
      ]
    ]
  },
  {
    "week": 3,
    "entries": [
      [
        481,
        "absorb",
        "（be -ed in ～）～に没頭する",
        "He was [absorb]ed in the video game.",
        "彼はテレビゲームに没頭していた。"
      ],
      [
        482,
        "devote",
        "～をささげる",
        "She decided to [devote] her life to helping others.",
        "彼女は人助けに人生をささげると決めた。"
      ],
      [
        483,
        "pray",
        "祈る",
        "We [pray] for peace.",
        "私たちは平和を祈る。"
      ],
      [
        484,
        "wish",
        "～ならいいのに",
        "I [wish] I could speak French.",
        "フランス語を話せたらいいのに。"
      ],
      [
        485,
        "hope",
        "～と望む",
        "I [hope] that you will like this present.",
        "この贈り物を気に入ってくれるといいなと思う。"
      ],
      [
        486,
        "envy",
        "～を羨ましく思う",
        "I [envy] you your long vacation.",
        "長い休暇があって羨ましい。"
      ],
      [
        487,
        "ambition",
        "願望",
        "Her [ambition] is to become a doctor.",
        "彼女の願望は医者になることだ。"
      ],
      [
        488,
        "need",
        "～が必要である",
        "Plants [need] light and water.",
        "植物には光と水が必要だ。"
      ],
      [
        489,
        "require",
        "～を必要とする",
        "This job will [require] a lot of patience.",
        "この仕事には多くの忍耐が必要になるだろう。"
      ],
      [
        490,
        "trust",
        "～を信頼する",
        "You can [trust] him. He never tells a lie.",
        "彼は信頼できる。決してうそをつかない。"
      ],
      [
        491,
        "depend",
        "次第である",
        "Our plans [depend] on the weather.",
        "私たちの計画は天気次第だ。"
      ],
      [
        492,
        "rely",
        "頼る",
        "You can [rely] on me.",
        "私に頼っていいですよ。"
      ],
      [
        493,
        "indicate",
        "～を示す",
        "These numbers [indicate] a big change.",
        "これらの数字は大きな変化を示している。"
      ],
      [
        494,
        "suggest",
        "～を示唆する",
        "The results [suggest] that sleep is important.",
        "その結果は睡眠が重要であることを示唆している。"
      ],
      [
        495,
        "prove",
        "～を証明する",
        "Can you [prove] that you are right?",
        "自分が正しいと証明できますか。"
      ],
      [
        496,
        "publish",
        "～を出版する",
        "They will [publish] her new book next month.",
        "彼らは来月、彼女の新しい本を出版する。"
      ],
      [
        497,
        "advertise",
        "～を宣伝する",
        "They [advertise] their products on TV.",
        "彼らはテレビで製品を宣伝している。"
      ],
      [
        498,
        "sign",
        "兆候",
        "Dark clouds are a [sign] of rain.",
        "黒い雲は雨の兆候だ。"
      ],
      [
        499,
        "hurry",
        "急ぐ",
        "[Hurry] up, or you'll miss the bus.",
        "急がないとバスに乗り遅れるよ。"
      ],
      [
        500,
        "wander",
        "歩き回る",
        "I like to [wander] around the old town.",
        "私は古い町を歩き回るのが好きだ。"
      ],
      [
        501,
        "follow",
        "～の後について行く",
        "Please [follow] me. I'll show you the way.",
        "私の後についてきてください。道を案内します。"
      ],
      [
        502,
        "pass",
        "～を通り過ぎる",
        "You will [pass] a post office on your left.",
        "左手に郵便局を通り過ぎるでしょう。"
      ],
      [
        503,
        "lead",
        "至る",
        "All roads [lead] to Rome.",
        "すべての道はローマに通じる（至る）。"
      ],
      [
        504,
        "rise",
        "上がる",
        "The river may [rise] after heavy rain.",
        "大雨のあとは川の水位が上がるかもしれない。"
      ],
      [
        505,
        "raise",
        "～を上げる",
        "[Raise] your hand if you know the answer.",
        "答えがわかったら手を上げなさい。"
      ],
      [
        506,
        "traffic",
        "交通",
        "There is a lot of [traffic] on this road.",
        "この道路は交通量が多い。"
      ],
      [
        507,
        "jam",
        "渋滞",
        "We were late because of a traffic [jam].",
        "交通渋滞のために私たちは遅れた。"
      ],
      [
        508,
        "transportation",
        "交通機関",
        "Buses are an important means of [transportation].",
        "バスは重要な交通機関だ。"
      ],
      [
        509,
        "fare",
        "運賃",
        "How much is the bus [fare] to the airport?",
        "空港までのバスの運賃はいくらですか。"
      ],
      [
        510,
        "mail",
        "郵便",
        "I got a package in the [mail] today.",
        "今日、郵便で小包が届いた。"
      ],
      [
        511,
        "deliver",
        "～を配達する",
        "They [deliver] pizza to your house.",
        "家までピザを配達してくれる。"
      ],
      [
        512,
        "breathe",
        "呼吸する",
        "It is hard to [breathe] on high mountains.",
        "高い山では呼吸するのが難しい。"
      ],
      [
        513,
        "cough",
        "咳をする",
        "Cover your mouth when you [cough].",
        "咳をするときは口をおおいなさい。"
      ],
      [
        514,
        "sigh",
        "ため息をつく",
        "I heard her [sigh] deeply.",
        "彼女が深くため息をつくのが聞こえた。"
      ],
      [
        515,
        "lie",
        "横たわる",
        "I want to [lie] on the grass.",
        "芝生の上に横たわりたい。"
      ],
      [
        516,
        "lay",
        "～を横たえる",
        "[Lay] the baby on the bed gently.",
        "赤ちゃんをそっとベッドに寝かせて（横たえて）。"
      ],
      [
        517,
        "wake",
        "目が覚める",
        "I usually [wake] up before my alarm.",
        "私はたいてい目覚ましが鳴る前に目が覚める。"
      ],
      [
        518,
        "awake",
        "目を覚まして",
        "I was [awake] all night.",
        "私は一晩中目を覚ましていた。"
      ],
      [
        519,
        "thirsty",
        "のどが渇いた",
        "I'm [thirsty]. Can I have some water?",
        "のどが渇いた。水をもらえますか。"
      ],
      [
        520,
        "scratch",
        "ひっかき傷",
        "There is a [scratch] on my new phone.",
        "新しい電話にひっかき傷がある。"
      ]
    ]
  },
  {
    "week": 4,
    "entries": [
      [
        521,
        "skill",
        "技術",
        "Reading is an important [skill].",
        "読むことは大切な技術だ。"
      ],
      [
        522,
        "ability",
        "能力",
        "She has the [ability] to learn quickly.",
        "彼女にはすばやく学ぶ能力がある。"
      ],
      [
        523,
        "talent",
        "才能",
        "He has a [talent] for music.",
        "彼には音楽の才能がある。"
      ],
      [
        524,
        "effort",
        "努力",
        "Success comes from [effort].",
        "成功は努力から生まれる。"
      ],
      [
        525,
        "practice",
        "練習",
        "You need more [practice] to play well.",
        "上手に演奏するにはもっと練習が必要だ。"
      ],
      [
        526,
        "exercise",
        "運動",
        "Swimming is good [exercise].",
        "水泳はよい運動だ。"
      ],
      [
        527,
        "competition",
        "コンテスト",
        "She won the piano [competition].",
        "彼女はピアノのコンテストで優勝した。"
      ],
      [
        528,
        "defeat",
        "～を打ち負かす",
        "We hope to [defeat] the strongest team.",
        "私たちは最強のチームを打ち負かしたい。"
      ],
      [
        529,
        "succeed",
        "成功する",
        "Work hard, and you will [succeed].",
        "一生懸命やれば成功するだろう。"
      ],
      [
        530,
        "fail",
        "失敗する",
        "Don't be afraid to [fail].",
        "失敗することを恐れるな。"
      ],
      [
        531,
        "miss",
        "～を逃す",
        "Don't [miss] this chance.",
        "この機会を逃してはいけない。"
      ],
      [
        532,
        "mistake",
        "間違い",
        "Everyone makes a [mistake] sometimes.",
        "だれでも時には間違いをする。"
      ],
      [
        533,
        "pursue",
        "～を追求する",
        "She left home to [pursue] her dream.",
        "彼女は夢を追求するために家を出た。"
      ],
      [
        534,
        "achieve",
        "～を達成する",
        "You can [achieve] your goal if you try.",
        "やってみれば目標を達成できる。"
      ],
      [
        535,
        "manage",
        "何とかして～する",
        "I'll [manage] to finish it by tomorrow.",
        "何とかして明日までに終わらせます。"
      ],
      [
        536,
        "repair",
        "～を修理する",
        "Can you [repair] this bike?",
        "この自転車を修理できますか。"
      ],
      [
        537,
        "improve",
        "～を改善する",
        "I want to [improve] my English.",
        "私は英語力を改善したい。"
      ],
      [
        538,
        "develop",
        "発達する",
        "Children [develop] through play.",
        "子どもは遊びを通じて発達する。"
      ],
      [
        539,
        "progress",
        "進歩",
        "You have made great [progress] in English.",
        "あなたは英語が大きく進歩した。"
      ],
      [
        540,
        "advance",
        "進歩",
        "There has been a great [advance] in medicine.",
        "医学には大きな進歩があった。"
      ],
      [
        541,
        "collect",
        "～を集める",
        "I [collect] old coins as a hobby.",
        "私は趣味で古いコインを集めている。"
      ],
      [
        542,
        "gather",
        "～を集める",
        "We need to [gather] more information.",
        "もっと情報を集める必要がある。"
      ],
      [
        543,
        "gain",
        "～を得る",
        "You can [gain] a lot from this experience.",
        "この経験から多くを得られるよ。"
      ],
      [
        544,
        "obtain",
        "～を得る",
        "Where did you [obtain] this information?",
        "この情報をどこで得たのですか。"
      ],
      [
        545,
        "available",
        "手に入る",
        "This book is [available] at any bookstore.",
        "この本はどの書店でも手に入る。"
      ],
      [
        546,
        "last",
        "続く",
        "How long will this rain [last]?",
        "この雨はどのくらい続くだろうか。"
      ],
      [
        547,
        "remain",
        "～のままでいる",
        "Please [remain] silent during the test.",
        "テスト中は静かなままでいてください。"
      ],
      [
        548,
        "exist",
        "存在する",
        "Does life [exist] on other planets?",
        "ほかの惑星に生命は存在するのだろうか。"
      ],
      [
        549,
        "survive",
        "生き残る",
        "No one can [survive] without water.",
        "だれも水なしでは生き残れない。"
      ],
      [
        550,
        "maintain",
        "～を維持する",
        "We must [maintain] peace in the world.",
        "私たちは世界の平和を維持しなければならない。"
      ],
      [
        551,
        "borrow",
        "～を借りる",
        "May I [borrow] your pen?",
        "ペンを借りてもいいですか。"
      ],
      [
        552,
        "lend",
        "～を貸す",
        "Can you [lend] me your pen?",
        "ペンを貸してくれる？"
      ],
      [
        553,
        "rent",
        "～を借りる",
        "We want to [rent] a house near the sea.",
        "海の近くに家を借りたい。"
      ],
      [
        554,
        "share",
        "～を共有する",
        "I [share] a room with my sister.",
        "私は姉と部屋を共有している。"
      ],
      [
        555,
        "provide",
        "～を供給する",
        "The school will [provide] lunch for the students.",
        "学校が生徒に昼食を提供（供給）する。"
      ],
      [
        556,
        "offer",
        "～を申し出る",
        "They [offer] free help to new students.",
        "彼らは新入生に無料の手助けを申し出ている。"
      ],
      [
        557,
        "contribute",
        "貢献する",
        "I want to [contribute] to society.",
        "私は社会に貢献したい。"
      ],
      [
        558,
        "replace",
        "～に取って代わる",
        "Robots may [replace] some workers.",
        "ロボットが一部の労働者に取って代わるかもしれない。"
      ],
      [
        559,
        "exchange",
        "～を交換する",
        "Can I [exchange] this shirt for a larger one?",
        "このシャツをもっと大きいものと交換できますか。"
      ],
      [
        560,
        "produce",
        "～を生産する",
        "They [produce] cars in this factory.",
        "この工場では車を生産している。"
      ]
    ]
  },
  {
    "week": 5,
    "entries": [
      [
        561,
        "create",
        "～を創造する",
        "She wants to [create] a new game.",
        "彼女は新しいゲームを作り出したい（創造したい）と思っている。"
      ],
      [
        562,
        "establish",
        "～を確立する",
        "They plan to [establish] a new school.",
        "彼らは新しい学校を設立（確立）する計画だ。"
      ],
      [
        563,
        "arise",
        "生じる",
        "Problems may [arise] at any time.",
        "問題はいつ生じるかわからない。"
      ],
      [
        564,
        "occur",
        "生じる",
        "Mistakes [occur] when people are tired.",
        "人が疲れていると間違いが生じる。"
      ],
      [
        565,
        "throw",
        "～を投げる",
        "Don't [throw] stones at the birds.",
        "鳥に石を投げてはいけない。"
      ],
      [
        566,
        "pack",
        "～を詰める",
        "I have to [pack] my bag for the trip.",
        "旅行のために荷物をかばんに詰めなければならない。"
      ],
      [
        567,
        "pull",
        "～を引っ張る",
        "[Pull] the door to open it.",
        "ドアは引っ張って開けなさい。"
      ],
      [
        568,
        "fold",
        "～を折る",
        "[Fold] the paper in half.",
        "紙を半分に折りなさい。"
      ],
      [
        569,
        "hang",
        "～を掛ける",
        "You can [hang] your coat here.",
        "ここにコートを掛けていいですよ。"
      ],
      [
        570,
        "shake",
        "～を振る",
        "[Shake] the bottle before you drink it.",
        "飲む前にびんを振りなさい。"
      ],
      [
        571,
        "draw",
        "～を描く",
        "Can you [draw] a map for me?",
        "地図をかいてくれますか。"
      ],
      [
        572,
        "install",
        "～を設置する",
        "They will [install] a new air conditioner.",
        "彼らは新しいエアコンを設置する。"
      ],
      [
        573,
        "satisfy",
        "～を満足させる",
        "This meal will [satisfy] everyone.",
        "この食事はみんなを満足させるだろう。"
      ],
      [
        574,
        "encourage",
        "に促す",
        "My teachers [encourage] me to study abroad.",
        "先生方は私に留学するよう促して（励まして）くれる。"
      ],
      [
        575,
        "enable",
        "～に可能にする",
        "The scholarship will [enable] her to go to college.",
        "その奨学金のおかげで彼女は大学に行けるようになる。"
      ],
      [
        576,
        "persuade",
        "を説得して～させる",
        "I'll try to [persuade] him to come.",
        "彼を説得して来させてみるよ。"
      ],
      [
        577,
        "attract",
        "～を引きつける",
        "The festival will [attract] many visitors.",
        "その祭りは多くの観光客を引きつけるだろう。"
      ],
      [
        578,
        "remind",
        "～に思い出させる",
        "Please [remind] me to call him.",
        "彼に電話するよう私に思い出させてください。"
      ],
      [
        579,
        "annoy",
        "～を苛立たせる",
        "His loud voice will [annoy] the neighbors.",
        "彼の大声は近所の人を苛立たせるだろう。"
      ],
      [
        580,
        "bother",
        "～に面倒をかける",
        "Don't [bother] your father while he is working.",
        "お父さんが仕事をしている間、面倒をかけてはいけない。"
      ],
      [
        581,
        "disturb",
        "～に迷惑をかける",
        "I'm sorry to [disturb] you, but may I ask a question?",
        "お邪魔して（迷惑をかけて）すみませんが、質問してもいいですか。"
      ],
      [
        582,
        "confuse",
        "～を混乱させる",
        "Too much information will [confuse] people.",
        "情報が多すぎると人を混乱させる。"
      ],
      [
        583,
        "frighten",
        "～を怯えさせる",
        "Loud noises [frighten] my dog.",
        "大きな音は私の犬を怯えさせる。"
      ],
      [
        584,
        "irritate",
        "～をいらいらさせる",
        "His questions sometimes [irritate] me.",
        "彼の質問は時々私をいらいらさせる。"
      ],
      [
        585,
        "bore",
        "～をうんざりさせる",
        "Long speeches [bore] me.",
        "長いスピーチにはうんざりする。"
      ],
      [
        586,
        "prefer",
        "～を好む",
        "I [prefer] tea to coffee.",
        "私はコーヒーより紅茶を好む。"
      ],
      [
        587,
        "be fond of ～",
        "～が好きだ",
        "My children seem to [be fond of] animals.",
        "私の子どもたちは動物が好きなようだ。"
      ],
      [
        588,
        "favor",
        "願い",
        "Can I ask you a [favor]?",
        "お願いがあるのですが。"
      ],
      [
        589,
        "hate",
        "～を嫌う",
        "I [hate] getting up early.",
        "私は早起きするのが嫌いだ。"
      ],
      [
        590,
        "hesitate",
        "ためらう",
        "Don't [hesitate] to ask questions.",
        "ためらわずに質問してください。"
      ],
      [
        591,
        "mind",
        "気にする",
        "I don't [mind] waiting.",
        "待つのは気にしません。"
      ],
      [
        592,
        "joy",
        "喜び",
        "She cried with [joy].",
        "彼女は喜びのあまり泣いた。"
      ],
      [
        593,
        "amusement",
        "楽しみ",
        "There are many kinds of [amusement] in the city.",
        "都会にはいろいろな楽しみがある。"
      ],
      [
        594,
        "pity",
        "残念なこと",
        "It is a [pity] that you can't come.",
        "あなたが来られないのは残念なことだ。"
      ],
      [
        595,
        "fear",
        "恐怖",
        "He has a [fear] of high places.",
        "彼は高い所に恐怖を感じる。"
      ],
      [
        596,
        "despair",
        "絶望",
        "He gave up the search in [despair].",
        "彼は絶望して捜すのをやめた。"
      ],
      [
        597,
        "lonely",
        "孤独な",
        "She felt [lonely] in the big city.",
        "彼女は大都会で孤独を感じた。"
      ],
      [
        598,
        "anxious",
        "心配して",
        "I am [anxious] about the test results.",
        "テストの結果が心配だ。"
      ],
      [
        599,
        "uneasy",
        "不安な",
        "I feel [uneasy] when I am alone at night.",
        "夜に一人でいると不安になる。"
      ],
      [
        600,
        "upset",
        "動揺して",
        "She was [upset] by the bad news.",
        "彼女はその悪い知らせに動揺していた。"
      ]
    ]
  },
  {
    "week": 6,
    "entries": [
      [
        601,
        "regret",
        "～を後悔する",
        "You will [regret] it if you don't try.",
        "やってみないと後悔するよ。"
      ],
      [
        602,
        "embarrass",
        "～に恥ずかしい思いをさせる",
        "Please don't [embarrass] me in front of my friends.",
        "友達の前で私に恥ずかしい思いをさせないで。"
      ],
      [
        603,
        "ashamed",
        "恥ずかしい",
        "He was [ashamed] of his behavior.",
        "彼は自分の振る舞いを恥ずかしく思った。"
      ],
      [
        604,
        "shame",
        "残念なこと",
        "What a [shame] that the picnic was canceled!",
        "ピクニックが中止になったのは残念だ。"
      ],
      [
        605,
        "government",
        "政府",
        "The [government] will build a new hospital.",
        "政府は新しい病院を建てる予定だ。"
      ],
      [
        606,
        "nation",
        "国家",
        "Japan is an island [nation].",
        "日本は島国（島の国家）だ。"
      ],
      [
        607,
        "capital",
        "首都",
        "Paris is the [capital] of France.",
        "パリはフランスの首都だ。"
      ],
      [
        608,
        "state",
        "州",
        "Texas is a large [state] in the south.",
        "テキサスは南部にある大きな州だ。"
      ],
      [
        609,
        "vote",
        "投票",
        "Let's take a [vote] on the plan.",
        "その計画について投票をしよう。"
      ],
      [
        610,
        "law",
        "法律",
        "Driving without a license is against the [law].",
        "無免許運転は法律に違反する。"
      ],
      [
        611,
        "official",
        "役人",
        "A city [official] explained the plan.",
        "市の役人が計画を説明した。"
      ],
      [
        612,
        "legal",
        "合法の",
        "Is it [legal] to park here?",
        "ここに駐車するのは合法ですか。"
      ],
      [
        613,
        "political",
        "政治的な",
        "He is interested in [political] problems.",
        "彼は政治的な問題に興味がある。"
      ],
      [
        614,
        "trade",
        "貿易",
        "Japan has a lot of [trade] with other countries.",
        "日本は他国と多くの貿易を行っている。"
      ],
      [
        615,
        "economy",
        "経済",
        "The [economy] of the country is growing.",
        "その国の経済は成長している。"
      ],
      [
        616,
        "order",
        "注文",
        "May I take your [order]?",
        "ご注文をうかがってもよろしいですか。"
      ],
      [
        617,
        "cost",
        "（費用）がかかる",
        "How much does it [cost] to go there?",
        "そこへ行くのにいくらかかりますか。"
      ],
      [
        618,
        "consume",
        "～を消費する",
        "Large cars [consume] a lot of gas.",
        "大きな車は多くのガソリンを消費する。"
      ],
      [
        619,
        "afford",
        "～する余裕がある",
        "I can't [afford] a new computer.",
        "私には新しいコンピューターを買う余裕がない。"
      ],
      [
        620,
        "supply",
        "～を供給する",
        "These farms [supply] the city with vegetables.",
        "これらの農場は都市に野菜を供給している。"
      ],
      [
        621,
        "demand",
        "～を要求する",
        "The workers [demand] higher pay.",
        "労働者たちは賃上げを要求している。"
      ],
      [
        622,
        "task",
        "仕事",
        "This is not an easy [task].",
        "これは簡単な仕事ではない。"
      ],
      [
        623,
        "company",
        "会社",
        "My mother works for a food [company].",
        "母は食品会社で働いている。"
      ],
      [
        624,
        "department",
        "部門",
        "She works in the sales [department].",
        "彼女は販売部門で働いている。"
      ],
      [
        625,
        "earn",
        "～を稼ぐ",
        "He works hard to [earn] money for his family.",
        "彼は家族のためにお金を稼ごうと懸命に働く。"
      ],
      [
        626,
        "price",
        "価格",
        "The [price] of eggs has gone up.",
        "卵の価格が上がった。"
      ],
      [
        627,
        "sum",
        "金額",
        "He paid a large [sum] of money for the car.",
        "彼はその車に多額のお金を払った。"
      ],
      [
        628,
        "fee",
        "料金",
        "The entrance [fee] is 500 yen.",
        "入場料は500円だ。"
      ],
      [
        629,
        "charge",
        "料金",
        "You can use this service free of [charge].",
        "このサービスは無料で利用できます。"
      ],
      [
        630,
        "bill",
        "勘定",
        "Can I have the [bill], please?",
        "お勘定をお願いします。"
      ],
      [
        631,
        "budget",
        "予算",
        "We have a small [budget] for the trip.",
        "旅行の予算は少ない。"
      ],
      [
        632,
        "local",
        "その土地の",
        "We enjoyed the [local] food.",
        "私たちはその土地の料理を楽しんだ。"
      ],
      [
        633,
        "native",
        "母国の",
        "Her [native] language is Spanish.",
        "彼女の母国語はスペイン語だ。"
      ],
      [
        634,
        "population",
        "人口",
        "The [population] of this city is growing.",
        "この都市の人口は増えている。"
      ],
      [
        635,
        "community",
        "社会",
        "She works for the local [community].",
        "彼女は地域社会のために働いている。"
      ],
      [
        636,
        "society",
        "社会",
        "We live in an aging [society].",
        "私たちは高齢化社会に生きている。"
      ],
      [
        637,
        "public",
        "大衆",
        "The museum is open to the [public].",
        "その博物館は一般の人々（大衆）に公開されている。"
      ],
      [
        638,
        "fashion",
        "流行",
        "Long skirts are in [fashion] this year.",
        "今年は長いスカートが流行している。"
      ],
      [
        639,
        "role",
        "役割",
        "He plays an important [role] in the team.",
        "彼はチームで重要な役割を果たしている。"
      ],
      [
        640,
        "relationship",
        "関係",
        "She has a good [relationship] with her mother.",
        "彼女は母親とよい関係にある。"
      ]
    ]
  },
  {
    "week": 7,
    "entries": [
      [
        641,
        "volunteer",
        "ボランティア",
        "I work as a [volunteer] at the hospital.",
        "私は病院でボランティアとして働いている。"
      ],
      [
        642,
        "discrimination",
        "差別",
        "We must fight against racial [discrimination].",
        "私たちは人種差別と闘わなければならない。"
      ],
      [
        643,
        "habit",
        "習慣",
        "Eating too fast is a bad [habit].",
        "早食いは悪い習慣だ。"
      ],
      [
        644,
        "custom",
        "習慣",
        "It is a Japanese [custom] to take off your shoes at home.",
        "家で靴を脱ぐのは日本の習慣だ。"
      ],
      [
        645,
        "tradition",
        "伝統",
        "It is a [tradition] to eat this food at New Year.",
        "正月にこの料理を食べるのは伝統だ。"
      ],
      [
        646,
        "culture",
        "文化",
        "I am interested in Japanese [culture].",
        "私は日本の文化に興味がある。"
      ],
      [
        647,
        "art",
        "芸術",
        "She studies modern [art] in Paris.",
        "彼女はパリで近代芸術を学んでいる。"
      ],
      [
        648,
        "novel",
        "小説",
        "He wrote a [novel] about his childhood.",
        "彼は子ども時代についての小説を書いた。"
      ],
      [
        649,
        "fiction",
        "小説",
        "I like to read science [fiction].",
        "私は空想科学小説（SF）を読むのが好きだ。"
      ],
      [
        650,
        "literature",
        "文学",
        "She teaches English [literature] at a university.",
        "彼女は大学で英文学を教えている。"
      ],
      [
        651,
        "proverb",
        "ことわざ",
        "My grandmother taught me an old [proverb].",
        "祖母は私に古いことわざを教えてくれた。"
      ],
      [
        652,
        "instrument",
        "楽器",
        "Can you play a musical [instrument]?",
        "楽器を演奏できますか。"
      ],
      [
        653,
        "civilization",
        "文明",
        "We learned about an ancient [civilization].",
        "私たちは古代文明について学んだ。"
      ],
      [
        654,
        "heritage",
        "遺産",
        "This temple is a World [Heritage] site.",
        "この寺は世界遺産だ。"
      ],
      [
        655,
        "value",
        "価値",
        "People often forget the [value] of time.",
        "人は時間の価値を忘れがちだ。"
      ],
      [
        656,
        "wealth",
        "富",
        "Health is more important than [wealth].",
        "健康は富より大切だ。"
      ],
      [
        657,
        "treasure",
        "財宝",
        "They found [treasure] on the island.",
        "彼らは島で財宝を見つけた。"
      ],
      [
        658,
        "resource",
        "資源",
        "Water is an important natural [resource].",
        "水は重要な天然資源だ。"
      ],
      [
        659,
        "benefit",
        "恩恵",
        "One [benefit] of walking is better health.",
        "歩くことの恩恵の1つは、より健康になることだ。"
      ],
      [
        660,
        "worth",
        "～の価値がある",
        "This movie is [worth] watching.",
        "この映画は見る価値がある。"
      ],
      [
        661,
        "glasses",
        "眼鏡",
        "I need [glasses] to read small letters.",
        "小さな字を読むには眼鏡が必要だ。"
      ],
      [
        662,
        "furniture",
        "家具",
        "We bought some new [furniture] for our room.",
        "部屋に新しい家具を買った。"
      ],
      [
        663,
        "refrigerator",
        "冷蔵庫",
        "Put the milk in the [refrigerator].",
        "牛乳を冷蔵庫に入れなさい。"
      ],
      [
        664,
        "garbage",
        "ごみ",
        "Please take out the [garbage].",
        "ごみを出してください。"
      ],
      [
        665,
        "note",
        "メモ",
        "She left a [note] on the desk.",
        "彼女は机の上にメモを残した。"
      ],
      [
        666,
        "item",
        "品物",
        "This is the most popular [item] in the shop.",
        "これは店で一番人気のある品物だ。"
      ],
      [
        667,
        "meal",
        "食事",
        "Breakfast is an important [meal].",
        "朝食は大切な食事だ。"
      ],
      [
        668,
        "diet",
        "食事",
        "A healthy [diet] includes many vegetables.",
        "健康的な食事には多くの野菜が含まれる。"
      ],
      [
        669,
        "cafeteria",
        "食堂",
        "We have lunch in the school [cafeteria].",
        "私たちは学校の食堂で昼食をとる。"
      ],
      [
        670,
        "serve",
        "（飲食物）を出す",
        "They [serve] good coffee at this café.",
        "このカフェではおいしいコーヒーを出す。"
      ],
      [
        671,
        "pour",
        "～を注ぐ",
        "Could you [pour] me some tea?",
        "お茶を注いでもらえますか。"
      ],
      [
        672,
        "spill",
        "～をこぼす",
        "Be careful not to [spill] the soup.",
        "スープをこぼさないように気をつけて。"
      ],
      [
        673,
        "fry",
        "～を揚げる",
        "[Fry] the chicken in hot oil.",
        "熱い油で鶏肉を揚げなさい。"
      ],
      [
        674,
        "customer",
        "客",
        "The shop has a new [customer].",
        "その店に新しい客が来た。"
      ],
      [
        675,
        "passenger",
        "乗客",
        "Every [passenger] must wear a seat belt.",
        "全ての乗客はシートベルトを締めなければならない。"
      ],
      [
        676,
        "audience",
        "聴衆",
        "The [audience] clapped for a long time.",
        "聴衆は長い間拍手をした。"
      ],
      [
        677,
        "crowd",
        "群衆",
        "There was a large [crowd] in front of the station.",
        "駅前に大勢の群衆がいた。"
      ],
      [
        678,
        "author",
        "著者",
        "Who is the [author] of this book?",
        "この本の著者はだれですか。"
      ],
      [
        679,
        "staff",
        "職員",
        "The hotel [staff] were very kind.",
        "ホテルの職員はとても親切だった。"
      ],
      [
        680,
        "clerk",
        "店員",
        "I asked the [clerk] for a larger size.",
        "私は店員にもっと大きいサイズを頼んだ。"
      ]
    ]
  },
  {
    "week": 8,
    "entries": [
      [
        681,
        "ancestor",
        "祖先",
        "My [ancestor]s came from this village.",
        "私の祖先はこの村の出身だ。"
      ],
      [
        682,
        "elderly",
        "年配の",
        "Please give your seat to [elderly] people.",
        "年配の人々に席を譲ってください。"
      ],
      [
        683,
        "female",
        "女性の",
        "The number of [female] doctors is increasing.",
        "女性の医師の数が増えている。"
      ],
      [
        684,
        "education",
        "教育",
        "Every child has the right to receive an [education].",
        "どの子どもにも教育を受ける権利がある。"
      ],
      [
        685,
        "knowledge",
        "知識",
        "He has a wide [knowledge] of history.",
        "彼は歴史の幅広い知識を持っている。"
      ],
      [
        686,
        "grade",
        "学年",
        "My brother is in the sixth [grade].",
        "弟は6年生だ（第6学年にいる）。"
      ],
      [
        687,
        "subject",
        "科目",
        "What is your favorite [subject]?",
        "好きな科目は何ですか。"
      ],
      [
        688,
        "senior",
        "最上級生",
        "My sister is a [senior] in high school.",
        "姉は高校の最上級生だ。"
      ],
      [
        689,
        "uniform",
        "制服",
        "We wear a school [uniform].",
        "私たちは学校の制服を着ている。"
      ],
      [
        690,
        "scholarship",
        "奨学金",
        "He won a [scholarship] to a university.",
        "彼は大学の奨学金を得た。"
      ],
      [
        691,
        "graduate",
        "卒業する",
        "I will [graduate] from high school next year.",
        "私は来年高校を卒業する。"
      ],
      [
        692,
        "article",
        "記事",
        "I read an interesting [article] in the newspaper.",
        "新聞でおもしろい記事を読んだ。"
      ],
      [
        693,
        "text",
        "本文",
        "Read the [text] and answer the questions.",
        "本文を読んで質問に答えなさい。"
      ],
      [
        694,
        "passage",
        "一節",
        "He read a [passage] from the Bible.",
        "彼は聖書の一節を読んだ。"
      ],
      [
        695,
        "vocabulary",
        "語彙",
        "Reading helps you build your [vocabulary].",
        "読書は語彙を増やすのに役立つ。"
      ],
      [
        696,
        "term",
        "用語",
        "This is a medical [term].",
        "これは医学用語だ。"
      ],
      [
        697,
        "pronounce",
        "～を発音する",
        "How do you [pronounce] this word?",
        "この単語はどう発音しますか。"
      ],
      [
        698,
        "translate",
        "～を翻訳する",
        "Please [translate] this letter into Japanese.",
        "この手紙を日本語に翻訳してください。"
      ],
      [
        699,
        "define",
        "～を定義する",
        "It is hard to [define] happiness.",
        "幸せを定義するのは難しい。"
      ],
      [
        700,
        "literally",
        "文字どおりに",
        "Don't take his words too [literally].",
        "彼の言葉をあまり文字どおりに受け取らないで。"
      ]
    ]
  }
];

registerLeapPart(HQ, {
  part: 2,
  partTitle: "Active Vocabulary 1",
  startOrder: 207,
  weeks
});

export const units = HQ.units;
export const cards = HQ.cards;
