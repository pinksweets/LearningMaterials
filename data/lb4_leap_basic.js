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
        1001,
        "refer",
        "言及する",
        "Please [refer] to page 20 for details.",
        "詳しくは20ページを参照して（に言及して）ください。"
      ],
      [
        1002,
        "mention",
        "～について述べる",
        "Did he [mention] my name?",
        "彼は私の名前について述べましたか。"
      ],
      [
        1003,
        "whisper",
        "ささやく",
        "Please [whisper] in the library.",
        "図書館ではささやき声で話してください。"
      ],
      [
        1004,
        "remark",
        "発言",
        "His [remark] made her angry.",
        "彼の発言は彼女を怒らせた。"
      ],
      [
        1005,
        "yell",
        "叫ぶ",
        "You don't have to [yell]. I can hear you.",
        "叫ばなくてもいいよ。聞こえているから。"
      ],
      [
        1006,
        "react",
        "反応する",
        "How did she [react] to the news?",
        "彼女はその知らせにどう反応しましたか。"
      ],
      [
        1007,
        "reply",
        "返事をする",
        "Please [reply] to this e-mail by Friday.",
        "金曜日までにこのメールに返事をしてください。"
      ],
      [
        1008,
        "respond",
        "返答する",
        "He didn't [respond] to my question.",
        "彼は私の質問に返答しなかった。"
      ],
      [
        1009,
        "propose",
        "～を提案する",
        "I'd like to [propose] a new plan.",
        "新しい計画を提案したいと思います。"
      ],
      [
        1010,
        "submit",
        "～を提出する",
        "You must [submit] your report by Monday.",
        "月曜日までに報告書を提出しなければならない。"
      ],
      [
        1011,
        "adopt",
        "～を採用する",
        "The school will [adopt] a new system.",
        "学校は新しい制度を採用する予定だ。"
      ],
      [
        1012,
        "negotiate",
        "交渉する",
        "The two countries agreed to [negotiate].",
        "両国は交渉することに同意した。"
      ],
      [
        1013,
        "convey",
        "～を伝える",
        "Words cannot [convey] how happy I am.",
        "どんなにうれしいか、言葉では伝えられない。"
      ],
      [
        1014,
        "broadcast",
        "～を放送する",
        "They will [broadcast] the game live.",
        "その試合は生放送される（彼らが放送する）。"
      ],
      [
        1015,
        "consult",
        "～に相談する",
        "You should [consult] a doctor.",
        "あなたは医者に相談すべきだ。"
      ],
      [
        1016,
        "participate",
        "参加する",
        "I want to [participate] in the contest.",
        "私はそのコンテストに参加したい。"
      ],
      [
        1017,
        "encounter",
        "～に偶然出会う",
        "You may [encounter] a bear on this mountain.",
        "この山ではクマに出会うかもしれない。"
      ],
      [
        1018,
        "interaction",
        "交流",
        "We need more [interaction] with foreign students.",
        "私たちには留学生との交流がもっと必要だ。"
      ],
      [
        1019,
        "tip",
        "助言",
        "Let me give you a [tip] for studying English.",
        "英語の勉強について助言をしましょう。"
      ],
      [
        1020,
        "envelope",
        "封筒",
        "Put the letter in this [envelope].",
        "手紙をこの封筒に入れなさい。"
      ],
      [
        1021,
        "insist",
        "言い張る",
        "He [insist]s that he is right.",
        "彼は自分が正しいと言い張っている。"
      ],
      [
        1022,
        "accuse",
        "～を非難する",
        "Don't [accuse] him of lying without proof.",
        "証拠もなく、うそをついたと彼を非難してはいけない。"
      ],
      [
        1023,
        "scold",
        "～を𠮟る",
        "My mother will [scold] me if I'm late.",
        "遅くなると母が私を叱るだろう。"
      ],
      [
        1024,
        "object",
        "反対する",
        "Many people [object] to the plan.",
        "多くの人がその計画に反対している。"
      ],
      [
        1025,
        "resist",
        "～を我慢する",
        "I couldn't [resist] eating another piece of cake.",
        "ケーキをもう1つ食べるのを我慢できなかった。"
      ],
      [
        1026,
        "tolerate",
        "～を大目に見る",
        "I cannot [tolerate] his rude behavior.",
        "彼の無礼な振る舞いを大目に見ることはできない。"
      ],
      [
        1027,
        "protest",
        "抗議する",
        "They gathered to [protest] against the war.",
        "彼らは戦争に抗議するために集まった。"
      ],
      [
        1028,
        "confirm",
        "～を確認する",
        "I'd like to [confirm] my reservation.",
        "予約を確認したいのですが。"
      ],
      [
        1029,
        "approve",
        "認める",
        "My parents don't [approve] of my plan.",
        "両親は私の計画を認めてくれない。"
      ],
      [
        1030,
        "confess",
        "白状する",
        "He decided to [confess] to the crime.",
        "彼はその罪を白状することに決めた。"
      ],
      [
        1031,
        "permit",
        "～を許可する",
        "The school does not [permit] students to use phones in class.",
        "学校は授業中の電話の使用を許可していない。"
      ],
      [
        1032,
        "acknowledge",
        "～を認める",
        "He refused to [acknowledge] his mistake.",
        "彼は自分の間違いを認めようとしなかった。"
      ],
      [
        1033,
        "assure",
        "～に保証する",
        "I [assure] you that everything will be fine.",
        "すべてうまくいくとあなたに保証します。"
      ],
      [
        1034,
        "ensure",
        "～を確実にする",
        "Please [ensure] that all the doors are locked.",
        "全てのドアに鍵がかかっていることを確実にしてください。"
      ],
      [
        1035,
        "guarantee",
        "保証",
        "This watch has a two-year [guarantee].",
        "この時計には2年間の保証がついている。"
      ]
    ]
  },
  {
    "week": 2,
    "entries": [
      [
        1036,
        "suppose",
        "（be －d to do）～することになっている",
        "You are [suppose]d to be here by eight.",
        "あなたは8時までにここに来ることになっている。"
      ],
      [
        1037,
        "assume",
        "～と思い込む",
        "Don't [assume] that everyone knows the rule.",
        "みんなが規則を知っていると思い込んではいけない。"
      ],
      [
        1038,
        "suspect",
        "～ではないかと思う",
        "I [suspect] that he is lying.",
        "彼はうそをついているのではないかと思う。"
      ],
      [
        1039,
        "comprehend",
        "～を理解している",
        "It is hard to [comprehend] the size of the universe.",
        "宇宙の大きさを理解するのは難しい。"
      ],
      [
        1040,
        "notice",
        "～に気がついている",
        "Did you [notice] anything strange?",
        "何か変なことに気がつきましたか。"
      ],
      [
        1041,
        "perceive",
        "～を認識する",
        "Bees can [perceive] colors that we cannot see.",
        "ハチは私たちに見えない色を認識できる。"
      ],
      [
        1042,
        "evaluate",
        "～を評価する",
        "Teachers [evaluate] students in many ways.",
        "教師は様々な方法で生徒を評価する。"
      ],
      [
        1043,
        "recall",
        "～を思い出す",
        "I can't [recall] where I met him.",
        "彼にどこで会ったか思い出せない。"
      ],
      [
        1044,
        "anticipate",
        "～を予想する",
        "We don't [anticipate] any problems.",
        "私たちは何の問題も予想していない。"
      ],
      [
        1045,
        "conscious",
        "意識している",
        "She is [conscious] of her health.",
        "彼女は健康を意識している。"
      ],
      [
        1046,
        "review",
        "再検討",
        "The plan is under [review].",
        "その計画は再検討中だ。"
      ],
      [
        1047,
        "notion",
        "考え",
        "He has a strange [notion] about food.",
        "彼は食べ物について変わった考えを持っている。"
      ],
      [
        1048,
        "concept",
        "概念",
        "The [concept] of time is hard to explain.",
        "時間の概念は説明するのが難しい。"
      ],
      [
        1049,
        "insight",
        "洞察",
        "The book gives us an [insight] into Japanese culture.",
        "その本は日本文化への洞察を与えてくれる。"
      ],
      [
        1050,
        "perspective",
        "視点",
        "Try to see the problem from a different [perspective].",
        "違う視点から問題を見るようにしなさい。"
      ],
      [
        1051,
        "conclude",
        "～と結論を下す",
        "What can we [conclude] from these facts?",
        "これらの事実からどのような結論を下せますか。"
      ],
      [
        1052,
        "distinguish",
        "～を区別する",
        "Can you [distinguish] real pearls from fake ones?",
        "本物の真珠を偽物と区別できますか。"
      ],
      [
        1053,
        "classify",
        "～を分類する",
        "We [classify] books by subject.",
        "私たちは本を主題別に分類する。"
      ],
      [
        1054,
        "deserve",
        "～に値する",
        "You [deserve] a rest after all that work.",
        "あれだけ働いたのだから、休んで当然だ（休みに値する）。"
      ],
      [
        1055,
        "option",
        "選択肢",
        "We have no other [option].",
        "私たちにはほかに選択肢がない。"
      ],
      [
        1056,
        "questionnaire",
        "アンケート",
        "Please fill in this [questionnaire].",
        "このアンケートに記入してください。"
      ],
      [
        1057,
        "commit",
        "（oneself to ～）～に専念する",
        "I will [commit] myself to this project.",
        "私はこの企画に専念するつもりだ。"
      ],
      [
        1058,
        "engage",
        "従事する",
        "Many people here [engage] in farming.",
        "ここでは多くの人が農業に従事している。"
      ],
      [
        1059,
        "accomplish",
        "～をやり遂げる",
        "We can [accomplish] the task together.",
        "力を合わせればその仕事をやり遂げられる。"
      ],
      [
        1060,
        "fulfill",
        "～を果たす",
        "He worked hard to [fulfill] his promise.",
        "彼は約束を果たすために懸命に働いた。"
      ],
      [
        1061,
        "overcome",
        "～を克服する",
        "She tried to [overcome] her fear of water.",
        "彼女は水への恐怖を克服しようとした。"
      ],
      [
        1062,
        "undertake",
        "～を引き受ける",
        "He agreed to [undertake] the difficult job.",
        "彼はその難しい仕事を引き受けることに同意した。"
      ],
      [
        1063,
        "resume",
        "～を再開する",
        "We will [resume] the meeting at two.",
        "2時に会議を再開します。"
      ],
      [
        1064,
        "undergo",
        "～を経験する",
        "She has to [undergo] an operation next week.",
        "彼女は来週手術を受け（経験し）なければならない。"
      ],
      [
        1065,
        "struggle",
        "苦闘する",
        "Many families [struggle] to pay for food.",
        "多くの家庭が食費を払うのに苦闘している。"
      ],
      [
        1066,
        "capable",
        "力がある",
        "She is [capable] of doing the job alone.",
        "彼女にはその仕事を一人でやる力がある。"
      ],
      [
        1067,
        "potential",
        "潜在的な",
        "We must think about the [potential] risks.",
        "私たちは潜在的な危険について考えなければならない。"
      ],
      [
        1068,
        "capacity",
        "能力",
        "He has the [capacity] to learn languages quickly.",
        "彼には言語をすばやく習得する能力がある。"
      ],
      [
        1069,
        "seek",
        "～を求める",
        "You should [seek] advice from your teacher.",
        "先生に助言を求めるべきだ。"
      ],
      [
        1070,
        "desire",
        "願望",
        "She has a strong [desire] to study abroad.",
        "彼女には留学したいという強い願望がある。"
      ]
    ]
  },
  {
    "week": 3,
    "entries": [
      [
        1071,
        "reveal",
        "～を明らかにする",
        "I won't [reveal] your secret to anyone.",
        "あなたの秘密をだれにも明かさない。"
      ],
      [
        1072,
        "illustrate",
        "～を説明する",
        "Let me [illustrate] my point with an example.",
        "例を挙げて私の言いたいことを説明させてください。"
      ],
      [
        1073,
        "announce",
        "～を発表する",
        "They will [announce] the winner tomorrow.",
        "明日、優勝者が発表される（彼らが発表する）。"
      ],
      [
        1074,
        "declare",
        "～を宣言する",
        "The two countries may [declare] war.",
        "両国は戦争を宣言するかもしれない。"
      ],
      [
        1075,
        "display",
        "～を展示する",
        "We [display] our pictures at the school festival.",
        "私たちは文化祭で絵を展示する。"
      ],
      [
        1076,
        "exhibit",
        "～を展示する",
        "The museum will [exhibit] works by Picasso.",
        "その美術館はピカソの作品を展示する。"
      ],
      [
        1077,
        "demonstrate",
        "～を示す",
        "Studies [demonstrate] that exercise is good for the brain.",
        "運動が脳によいことを研究が示している。"
      ],
      [
        1078,
        "imply",
        "～をほのめかす",
        "His silence may [imply] that he disagrees.",
        "彼の沈黙は反対だとほのめかしているのかもしれない。"
      ],
      [
        1079,
        "instance",
        "例",
        "This is an [instance] of good teamwork.",
        "これはよいチームワークの一例だ。"
      ],
      [
        1080,
        "head",
        "向かう",
        "Let's [head] for the station.",
        "駅へ向かおう。"
      ],
      [
        1081,
        "accompany",
        "～と一緒に行く",
        "I'll [accompany] you to the hospital.",
        "病院まで一緒に行きますよ。"
      ],
      [
        1082,
        "withdraw",
        "～を引っ込める",
        "He decided to [withdraw] his offer.",
        "彼は申し出を引っ込めることにした。"
      ],
      [
        1083,
        "transfer",
        "乗り換える",
        "You need to [transfer] to another train at Shinjuku.",
        "新宿で別の電車に乗り換える必要がある。"
      ],
      [
        1084,
        "commute",
        "通勤",
        "My [commute] takes about an hour.",
        "私の通勤は約1時間かかる。"
      ],
      [
        1085,
        "descend",
        "降下する",
        "The plane began to [descend].",
        "飛行機は降下し始めた。"
      ],
      [
        1086,
        "chase",
        "～を追いかける",
        "My dog likes to [chase] cats.",
        "私の犬はネコを追いかけるのが好きだ。"
      ],
      [
        1087,
        "departure",
        "出発",
        "The snow delayed our [departure].",
        "雪で私たちの出発が遅れた。"
      ],
      [
        1088,
        "destination",
        "目的地",
        "We reached our [destination] before dark.",
        "私たちは暗くなる前に目的地に着いた。"
      ],
      [
        1089,
        "vehicle",
        "車両",
        "A truck is a large [vehicle].",
        "トラックは大きな車両だ。"
      ],
      [
        1090,
        "transform",
        "～を変える",
        "The Internet will [transform] our way of life.",
        "インターネットは私たちの生活様式を変えるだろう。"
      ],
      [
        1091,
        "split",
        "～を割る",
        "[Split] the wood with an ax.",
        "おので木を割りなさい。"
      ],
      [
        1092,
        "expand",
        "拡大する",
        "Metals [expand] when they are heated.",
        "金属は熱せられると膨張（拡大）する。"
      ],
      [
        1093,
        "extend",
        "～を延長する",
        "Can I [extend] my stay for two more days?",
        "滞在をあと2日延長できますか。"
      ],
      [
        1094,
        "multiply",
        "～を増やす",
        "This plan will [multiply] our chances of success.",
        "この計画は私たちの成功の可能性を何倍にも増やすだろう。"
      ],
      [
        1095,
        "adapt",
        "適応する",
        "Animals [adapt] to their environment.",
        "動物は環境に適応する。"
      ],
      [
        1096,
        "fade",
        "薄れる",
        "The colors will [fade] in the sun.",
        "日に当たると色はあせる（薄れる）。"
      ],
      [
        1097,
        "spread",
        "～を広げる",
        "Please don't [spread] false information.",
        "誤った情報を広げないでください。"
      ],
      [
        1098,
        "decline",
        "減る",
        "The number of children will [decline].",
        "子どもの数は減るだろう。"
      ],
      [
        1099,
        "reverse",
        "～を逆転する",
        "The court may [reverse] its decision.",
        "裁判所は決定を逆転する（覆す）かもしれない。"
      ],
      [
        1100,
        "alter",
        "～を変える",
        "We had to [alter] our plans because of the rain.",
        "雨のため、私たちは計画を変えなければならなかった。"
      ],
      [
        1101,
        "revolution",
        "革命",
        "The French [Revolution] began in 1789.",
        "フランス革命は1789年に始まった。"
      ],
      [
        1102,
        "reform",
        "改革",
        "The country needs educational [reform].",
        "その国には教育の改革が必要だ。"
      ],
      [
        1103,
        "stare",
        "じっと見つめる",
        "It is rude to [stare] at people.",
        "人をじっと見つめるのは失礼だ。"
      ],
      [
        1104,
        "glance",
        "ちらりと見る",
        "I saw him [glance] at his watch.",
        "彼が腕時計をちらりと見るのが見えた。"
      ],
      [
        1105,
        "drag",
        "～を引きずる",
        "Don't [drag] the chair across the floor.",
        "床の上でいすを引きずらないで。"
      ]
    ]
  },
  {
    "week": 4,
    "entries": [
      [
        1106,
        "bend",
        "身をかがめる",
        "[Bend] down and touch your toes.",
        "身をかがめてつま先に触りなさい。"
      ],
      [
        1107,
        "twist",
        "～を（ねじ）曲げる",
        "[Twist] the wire to make a ring.",
        "針金をねじ曲げて輪を作りなさい。"
      ],
      [
        1108,
        "lean",
        "寄りかかる",
        "Don't [lean] against the wall.",
        "壁に寄りかからないで。"
      ],
      [
        1109,
        "stretch",
        "～を伸ばす",
        "[Stretch] your arms above your head.",
        "腕を頭の上に伸ばしなさい。"
      ],
      [
        1110,
        "press",
        "～を押す",
        "[Press] the red button to stop.",
        "止めるには赤いボタンを押しなさい。"
      ],
      [
        1111,
        "grab",
        "～をつかむ",
        "[Grab] my hand!",
        "私の手をつかんで。"
      ],
      [
        1112,
        "capture",
        "～を捕らえる",
        "The police tried to [capture] the lion.",
        "警察はそのライオンを捕らえようとした。"
      ],
      [
        1113,
        "seize",
        "～をつかむ",
        "You should [seize] this chance.",
        "この機会をつかむべきだ。"
      ],
      [
        1114,
        "strike",
        "～を打つ",
        "Lightning can [strike] tall trees.",
        "雷は高い木を打つ（に落ちる）ことがある。"
      ],
      [
        1115,
        "beat",
        "～を打つ",
        "He likes to [beat] the drum.",
        "彼は太鼓を打つのが好きだ。"
      ],
      [
        1116,
        "cast",
        "～を投げる",
        "The fishermen [cast] their nets into the sea.",
        "漁師たちは海に網を投げる。"
      ],
      [
        1117,
        "bury",
        "～を埋める",
        "Dogs often [bury] bones in the ground.",
        "犬はよく地面に骨を埋める。"
      ],
      [
        1118,
        "stir",
        "～を混ぜる",
        "[Stir] the soup with a spoon.",
        "スプーンでスープを混ぜなさい。"
      ],
      [
        1119,
        "wipe",
        "～を拭く",
        "[Wipe] the table with a wet cloth.",
        "ぬれた布でテーブルを拭きなさい。"
      ],
      [
        1120,
        "rub",
        "～をこする",
        "Don't [rub] your eyes with dirty hands.",
        "汚れた手で目をこすってはいけない。"
      ],
      [
        1121,
        "tremble",
        "震える",
        "His hands began to [tremble].",
        "彼の手は震え始めた。"
      ],
      [
        1122,
        "scream",
        "悲鳴を上げる",
        "I heard a woman [scream].",
        "女性が悲鳴を上げるのが聞こえた。"
      ],
      [
        1123,
        "nod",
        "うなずく",
        "Just [nod] if you understand.",
        "わかったら、うなずいてください。"
      ],
      [
        1124,
        "defend",
        "～を守る",
        "They fought to [defend] their country.",
        "彼らは国を守るために戦った。"
      ],
      [
        1125,
        "retain",
        "～を保持する",
        "This cup can [retain] heat for hours.",
        "このカップは何時間も熱を保持できる。"
      ],
      [
        1126,
        "sustain",
        "～を維持する",
        "It is hard to [sustain] this speed.",
        "この速度を維持するのは難しい。"
      ],
      [
        1127,
        "restore",
        "～を回復する",
        "Good sleep will [restore] your energy.",
        "よい睡眠は元気を回復してくれる。"
      ],
      [
        1128,
        "escape",
        "逃れる",
        "The bird tried to [escape] from the cage.",
        "その鳥はかごから逃れようとした。"
      ],
      [
        1129,
        "acquire",
        "～を習得する",
        "Children [acquire] language quickly.",
        "子どもは言語をすばやく習得する。"
      ],
      [
        1130,
        "secure",
        "～を確保する",
        "We need to [secure] enough food for everyone.",
        "全員に十分な食料を確保する必要がある。"
      ],
      [
        1131,
        "possess",
        "～を所有している",
        "They [possess] a lot of land.",
        "彼らは多くの土地を所有している。"
      ],
      [
        1132,
        "distribute",
        "～を分配する",
        "Volunteers [distribute] food to people in need.",
        "ボランティアは困っている人々に食べ物を分配する。"
      ],
      [
        1133,
        "abandon",
        "～を捨てる",
        "Never [abandon] your pets.",
        "決してペットを捨ててはいけない。"
      ],
      [
        1134,
        "eliminate",
        "～を排除する",
        "We must [eliminate] poverty.",
        "私たちは貧困をなくさ（排除し）なければならない。"
      ],
      [
        1135,
        "dismiss",
        "～を退ける",
        "Don't [dismiss] her idea so quickly.",
        "彼女の考えをそんなにすぐに退けないで。"
      ],
      [
        1136,
        "generate",
        "～を生み出す",
        "Wind can [generate] electricity.",
        "風は電気を生み出すことができる。"
      ],
      [
        1137,
        "found",
        "～を創立する",
        "He plans to [found] a school in Africa.",
        "彼はアフリカに学校を創立する計画だ。"
      ],
      [
        1138,
        "manufacture",
        "～を製造する",
        "They [manufacture] car parts here.",
        "ここでは自動車の部品を製造している。"
      ],
      [
        1139,
        "yield",
        "～を産出する",
        "These trees [yield] a lot of fruit.",
        "これらの木は多くの実をつける（産出する）。"
      ],
      [
        1140,
        "emerge",
        "現れる",
        "The sun will [emerge] from behind the clouds.",
        "雲の後ろから太陽が現れるだろう。"
      ],
      [
        1141,
        "derive",
        "由来する",
        "Many English words [derive] from Latin.",
        "多くの英単語はラテン語に由来する。"
      ]
    ]
  },
  {
    "week": 5,
    "entries": [
      [
        1142,
        "persist",
        "持続する",
        "If the pain [persist]s, see a doctor.",
        "痛みが持続するなら、医者に診てもらいなさい。"
      ],
      [
        1143,
        "vanish",
        "消える",
        "Some species may [vanish] from the earth.",
        "地球から消えてしまう種もあるかもしれない。"
      ],
      [
        1144,
        "origin",
        "起源",
        "No one knows the [origin] of this custom.",
        "この習慣の起源はだれも知らない。"
      ],
      [
        1145,
        "convince",
        "～に確信させる",
        "How can I [convince] you that it is true?",
        "それが本当だと、どうすればあなたを納得（確信）させられるだろう。"
      ],
      [
        1146,
        "inspire",
        "（（人） to do）（人）を奮起させて～させる",
        "Good teachers [inspire] students to learn.",
        "よい教師は生徒を奮起させて学ばせる。"
      ],
      [
        1147,
        "promote",
        "～を促進する",
        "This event will [promote] international exchange.",
        "この行事は国際交流を促進するだろう。"
      ],
      [
        1148,
        "discourage",
        "（（人） from doing）（人）が～するのをやめさせる",
        "His parents tried to [discourage] him from quitting school.",
        "両親は彼が学校をやめるのをやめさせようとした。"
      ],
      [
        1149,
        "warn",
        "～に警告する",
        "I must [warn] you about the danger.",
        "その危険についてあなたに警告しなければならない。"
      ],
      [
        1150,
        "prohibit",
        "～を禁じる",
        "Many countries [prohibit] smoking in public places.",
        "多くの国が公共の場での喫煙を禁じている。"
      ],
      [
        1151,
        "forbid",
        "～を禁じる",
        "My parents [forbid] me to go out at night.",
        "両親は私が夜に外出するのを禁じている。"
      ],
      [
        1152,
        "force",
        "～に強いる",
        "Don't [force] me to eat it.",
        "それを食べるように私に強いるな。"
      ],
      [
        1153,
        "restrict",
        "～を制限する",
        "We should [restrict] the use of plastic.",
        "私たちはプラスチックの使用を制限すべきだ。"
      ],
      [
        1154,
        "interrupt",
        "～を中断する",
        "Please don't [interrupt] me while I am speaking.",
        "私が話している間、中断させ（口をはさま）ないでください。"
      ],
      [
        1155,
        "regulate",
        "～を規制する",
        "The government should [regulate] the price of gas.",
        "政府はガソリンの価格を規制すべきだ。"
      ],
      [
        1156,
        "impose",
        "～を課す",
        "The city will [impose] a new tax on hotels.",
        "市はホテルに新しい税を課す予定だ。"
      ],
      [
        1157,
        "urge",
        "～をせき立てる",
        "I [urge] you to see a doctor right away.",
        "すぐに医者に診てもらうよう強く勧めます（せき立てます）。"
      ],
      [
        1158,
        "stimulate",
        "～を刺激する",
        "Puzzles [stimulate] the brain.",
        "パズルは脳を刺激する。"
      ],
      [
        1159,
        "distract",
        "～をそらす",
        "The noise may [distract] the students.",
        "その騒音は生徒の気をそらすかもしれない。"
      ],
      [
        1160,
        "scare",
        "～をおびえさせる",
        "That movie will [scare] children.",
        "その映画は子どもをおびえさせるだろう。"
      ],
      [
        1161,
        "alarm",
        "～をぎょっとさせる",
        "I don't want to [alarm] you, but there is a snake.",
        "ぎょっとさせたくはないけれど、ヘビがいるよ。"
      ],
      [
        1162,
        "disappoint",
        "～を失望させる",
        "I don't want to [disappoint] my parents.",
        "両親を失望させたくない。"
      ],
      [
        1163,
        "entertain",
        "～を楽しませる",
        "He sang songs to [entertain] the guests.",
        "彼は客を楽しませるために歌を歌った。"
      ],
      [
        1164,
        "fascinate",
        "～を魅了する",
        "Her stories always [fascinate] the children.",
        "彼女の話はいつも子どもたちを魅了する。"
      ],
      [
        1165,
        "tempt",
        "～を誘惑する",
        "Don't [tempt] me with that cake.",
        "そのケーキで私を誘惑しないで。"
      ],
      [
        1166,
        "offend",
        "～を怒らせる",
        "I'm sorry. I didn't mean to [offend] you.",
        "ごめんなさい。あなたを怒らせるつもりはなかった。"
      ],
      [
        1167,
        "frustrate",
        "～を欲求不満にさせる",
        "Slow computers [frustrate] me.",
        "遅いコンピューターにはいらいら（欲求不満に）させられる。"
      ],
      [
        1168,
        "enhance",
        "～を向上させる",
        "Reading will [enhance] your writing skills.",
        "読書は書く力を向上させるだろう。"
      ]
    ]
  },
  {
    "week": 6,
    "entries": [
      [
        1169,
        "honor",
        "名誉",
        "It is an [honor] to meet you.",
        "お会いできて名誉です（光栄です）。"
      ],
      [
        1170,
        "enthusiasm",
        "情熱",
        "She talked about her work with great [enthusiasm].",
        "彼女は自分の仕事について大変な情熱を込めて話した。"
      ],
      [
        1171,
        "passion",
        "情熱",
        "He has a [passion] for music.",
        "彼は音楽に情熱を持っている。"
      ],
      [
        1172,
        "affection",
        "愛情",
        "She has a deep [affection] for her grandmother.",
        "彼女は祖母に深い愛情を抱いている。"
      ],
      [
        1173,
        "sorrow",
        "悲しみ",
        "He felt great [sorrow] at the death of his friend.",
        "彼は友人の死に大きな悲しみを感じた。"
      ],
      [
        1174,
        "fuss",
        "大騒ぎ",
        "Don't make a [fuss] about such a small thing.",
        "そんな小さなことで大騒ぎするな。"
      ],
      [
        1175,
        "emotion",
        "感情",
        "Love is a strong [emotion].",
        "愛は強い感情だ。"
      ],
      [
        1176,
        "sympathy",
        "同情",
        "I feel [sympathy] for the victims.",
        "私は被害者に同情している。"
      ],
      [
        1177,
        "delight",
        "～を喜ばせる",
        "This gift will [delight] the children.",
        "この贈り物は子どもたちを喜ばせるだろう。"
      ],
      [
        1178,
        "charm",
        "魅力",
        "This old town has its own [charm].",
        "この古い町には独自の魅力がある。"
      ],
      [
        1179,
        "virtue",
        "美徳",
        "Patience is a [virtue].",
        "忍耐は美徳だ。"
      ],
      [
        1180,
        "reluctant",
        "気が進まない",
        "He was [reluctant] to talk about it.",
        "彼はそれについて話すのに気が進まなかった。"
      ],
      [
        1181,
        "willing",
        "（be － to do）嫌がらずに～する",
        "I am [willing] to help you.",
        "喜んで（嫌がらずに）お手伝いします。"
      ],
      [
        1182,
        "policy",
        "政策",
        "The government changed its foreign [policy].",
        "政府は外交政策を変えた。"
      ],
      [
        1183,
        "affair",
        "情勢",
        "He writes about world [affair]s.",
        "彼は世界情勢について書いている。"
      ],
      [
        1184,
        "republic",
        "共和国",
        "France is a [republic].",
        "フランスは共和国だ。"
      ],
      [
        1185,
        "empire",
        "帝国",
        "The Roman [Empire] was very large.",
        "ローマ帝国はとても大きかった。"
      ],
      [
        1186,
        "council",
        "議会",
        "The city [council] made a new rule.",
        "市議会は新しい規則を作った。"
      ],
      [
        1187,
        "minister",
        "大臣",
        "The prime [minister] gave a speech.",
        "総理大臣が演説をした。"
      ],
      [
        1188,
        "candidate",
        "候補",
        "She is a [candidate] for mayor.",
        "彼女は市長候補だ。"
      ],
      [
        1189,
        "military",
        "軍事的な",
        "The country has great [military] power.",
        "その国は大きな軍事力を持っている。"
      ],
      [
        1190,
        "conservative",
        "保守的な",
        "My grandfather has [conservative] views.",
        "祖父は保守的な考えを持っている。"
      ],
      [
        1191,
        "elect",
        "～を選ぶ",
        "We will [elect] a new leader tomorrow.",
        "明日、新しいリーダーを選ぶ。"
      ],
      [
        1192,
        "fortune",
        "財産",
        "He made a [fortune] in business.",
        "彼は事業で財産を築いた。"
      ],
      [
        1193,
        "credit",
        "（－ card）クレジットカード",
        "Can I pay by [credit] card?",
        "クレジットカードで支払えますか。"
      ],
      [
        1194,
        "income",
        "収入",
        "Her family lives on a small [income].",
        "彼女の家族は少ない収入で暮らしている。"
      ],
      [
        1195,
        "property",
        "財産",
        "This land is his [property].",
        "この土地は彼の財産だ。"
      ],
      [
        1196,
        "fund",
        "資金",
        "We started a [fund] to help sick children.",
        "私たちは病気の子どもを助ける資金を集め始めた。"
      ],
      [
        1197,
        "profit",
        "利益",
        "The company made a big [profit] last year.",
        "その会社は昨年大きな利益を上げた。"
      ],
      [
        1198,
        "tax",
        "税金",
        "We pay a ten percent [tax] on this item.",
        "この品物には10パーセントの税金を払う。"
      ],
      [
        1199,
        "expense",
        "費用",
        "We cannot afford the [expense] of a new car.",
        "私たちには新車の費用を払う余裕がない。"
      ],
      [
        1200,
        "debt",
        "借金",
        "He worked hard to pay off his [debt].",
        "彼は借金を返すために懸命に働いた。"
      ],
      [
        1201,
        "deposit",
        "預金",
        "She has a large [deposit] in the bank.",
        "彼女は銀行に多額の預金がある。"
      ],
      [
        1202,
        "insurance",
        "保険",
        "You should buy travel [insurance].",
        "旅行保険に入るべきだ。"
      ],
      [
        1203,
        "merchant",
        "商人",
        "He was a rich [merchant] in Osaka.",
        "彼は大阪の裕福な商人だった。"
      ],
      [
        1204,
        "purchase",
        "～を購入する",
        "You can [purchase] tickets online.",
        "チケットはオンラインで購入できます。"
      ]
    ]
  },
  {
    "week": 7,
    "entries": [
      [
        1205,
        "invest",
        "～を投資する",
        "He wants to [invest] his money in the company.",
        "彼はその会社にお金を投資したいと思っている。"
      ],
      [
        1206,
        "import",
        "～を輸入する",
        "We [import] a lot of food from abroad.",
        "私たちは海外から多くの食料を輸入している。"
      ],
      [
        1207,
        "financial",
        "財政的な",
        "The company has [financial] problems.",
        "その会社は財政的な問題を抱えている。"
      ],
      [
        1208,
        "industry",
        "工業",
        "The car [industry] is important to Japan.",
        "自動車工業は日本にとって重要だ。"
      ],
      [
        1209,
        "agriculture",
        "農業",
        "Many people in this area work in [agriculture].",
        "この地域では多くの人が農業に携わっている。"
      ],
      [
        1210,
        "prosperity",
        "繁栄",
        "The country enjoyed peace and [prosperity].",
        "その国は平和と繁栄を享受した。"
      ],
      [
        1211,
        "hire",
        "～を雇う",
        "The company will [hire] ten new workers.",
        "その会社は新しく10人の労働者を雇う。"
      ],
      [
        1212,
        "employ",
        "～を雇う",
        "The factories [employ] many local people.",
        "その工場は多くの地元の人を雇っている。"
      ],
      [
        1213,
        "resign",
        "辞職する",
        "He decided to [resign] from his job.",
        "彼は仕事を辞職することに決めた。"
      ],
      [
        1214,
        "assign",
        "～を割り当てる",
        "The teacher will [assign] a task to each group.",
        "先生は各班に課題を割り当てる。"
      ],
      [
        1215,
        "labor",
        "労働",
        "Building the road took a lot of [labor].",
        "その道路を造るには多くの労働が必要だった。"
      ],
      [
        1216,
        "service",
        "事業",
        "The bus [service] in this town is very good.",
        "この町のバス事業（の便）はとてもよい。"
      ],
      [
        1217,
        "venture",
        "事業",
        "His new [venture] was a success.",
        "彼の新しい事業は成功だった。"
      ],
      [
        1218,
        "administration",
        "経営",
        "She studied business [administration] at college.",
        "彼女は大学で企業経営を学んだ。"
      ],
      [
        1219,
        "occupation",
        "職業",
        "Please write your name and [occupation].",
        "氏名と職業を書いてください。"
      ],
      [
        1220,
        "career",
        "職業",
        "She wants a [career] in medicine.",
        "彼女は医療の職業に就きたいと思っている。"
      ],
      [
        1221,
        "profession",
        "職業",
        "Teaching is a respected [profession].",
        "教職は尊敬される職業だ。"
      ],
      [
        1222,
        "unemployment",
        "失業",
        "[Unemployment] is a big problem in the country.",
        "失業はその国の大きな問題だ。"
      ],
      [
        1223,
        "firm",
        "会社",
        "She works for a law [firm].",
        "彼女は法律事務所（会社）で働いている。"
      ],
      [
        1224,
        "corporation",
        "企業",
        "He works for a large [corporation].",
        "彼は大企業で働いている。"
      ],
      [
        1225,
        "branch",
        "支店",
        "The bank has a [branch] in our town.",
        "その銀行は私たちの町に支店がある。"
      ],
      [
        1226,
        "agency",
        "機関",
        "She works for a travel [agency].",
        "彼女は旅行代理店（旅行の機関）で働いている。"
      ],
      [
        1227,
        "reunion",
        "同窓会",
        "I met my old friends at the class [reunion].",
        "同窓会で昔の友人に会った。"
      ],
      [
        1228,
        "grocery",
        "食料雑貨店",
        "I bought some eggs at the [grocery] store.",
        "食料雑貨店で卵を買った。"
      ],
      [
        1229,
        "editor",
        "編集長",
        "The [editor] of the magazine liked my story.",
        "その雑誌の編集長は私の話を気に入った。"
      ],
      [
        1230,
        "secretary",
        "秘書",
        "The [secretary] answered the phone.",
        "秘書が電話に出た。"
      ],
      [
        1231,
        "colleague",
        "同僚",
        "He went to lunch with a [colleague].",
        "彼は同僚と昼食に行った。"
      ]
    ]
  },
  {
    "week": 8,
    "entries": [
      [
        1232,
        "client",
        "依頼人",
        "The lawyer is meeting a [client].",
        "その弁護士は依頼人と会っている。"
      ],
      [
        1233,
        "conference",
        "会議",
        "She attended an international [conference].",
        "彼女は国際会議に出席した。"
      ],
      [
        1234,
        "code",
        "規定",
        "Our school has a dress [code].",
        "私たちの学校には服装規定がある。"
      ],
      [
        1235,
        "kingdom",
        "～界",
        "The lion is the king of the animal [kingdom].",
        "ライオンは動物界の王だ。"
      ],
      [
        1236,
        "slave",
        "奴隷",
        "He was born a [slave] but later became free.",
        "彼は奴隷として生まれたが、後に自由になった。"
      ],
      [
        1237,
        "principle",
        "原理",
        "This machine works on a simple [principle].",
        "この機械は単純な原理で動く。"
      ],
      [
        1238,
        "prejudice",
        "偏見",
        "We should get rid of [prejudice] against others.",
        "私たちは他人への偏見をなくすべきだ。"
      ],
      [
        1239,
        "conduct",
        "～を行う",
        "They will [conduct] a survey next month.",
        "彼らは来月調査を行う。"
      ],
      [
        1240,
        "gender",
        "性",
        "Everyone should be treated equally, regardless of [gender].",
        "性にかかわらず、だれもが平等に扱われるべきだ。"
      ],
      [
        1241,
        "authority",
        "権威",
        "The teacher has [authority] over the students.",
        "その先生は生徒に対して権威がある。"
      ],
      [
        1242,
        "trend",
        "風潮",
        "There is a [trend] toward smaller families.",
        "家族が小さくなる風潮がある。"
      ],
      [
        1243,
        "duty",
        "義務",
        "It is your [duty] to vote.",
        "投票するのはあなたの義務だ。"
      ],
      [
        1244,
        "access",
        "利用する権利",
        "All students have [access] to the library.",
        "全ての生徒に図書館を利用する権利がある。"
      ],
      [
        1245,
        "obligation",
        "責務",
        "You have no [obligation] to buy anything.",
        "何かを買う責務はありません。"
      ],
      [
        1246,
        "institution",
        "機関",
        "A university is an educational [institution].",
        "大学は教育機関だ。"
      ],
      [
        1247,
        "poverty",
        "貧困",
        "Many children in the world live in [poverty].",
        "世界の多くの子どもが貧困の中で暮らしている。"
      ],
      [
        1248,
        "immigrant",
        "移民",
        "His grandfather was an [immigrant] from Italy.",
        "彼の祖父はイタリアからの移民だった。"
      ],
      [
        1249,
        "divorce",
        "離婚する",
        "They decided to [divorce] after ten years.",
        "2人は10年後に離婚することに決めた。"
      ],
      [
        1250,
        "racial",
        "人種の",
        "[Racial] discrimination is wrong.",
        "人種差別は間違っている。"
      ],
      [
        1251,
        "ethnic",
        "民族の",
        "Many [ethnic] groups live in this country.",
        "この国には多くの民族集団が暮らしている。"
      ],
      [
        1252,
        "donate",
        "～を寄付する",
        "I [donate] money to the hospital every year.",
        "私は毎年その病院にお金を寄付する。"
      ],
      [
        1253,
        "liberty",
        "自由",
        "They fought for [liberty].",
        "彼らは自由のために戦った。"
      ],
      [
        1254,
        "justice",
        "正義",
        "People want peace and [justice].",
        "人々は平和と正義を求めている。"
      ],
      [
        1255,
        "welfare",
        "福祉",
        "The government spends a lot of money on [welfare].",
        "政府は福祉に多くのお金を使う。"
      ],
      [
        1256,
        "security",
        "安全",
        "There are many guards for the [security] of the building.",
        "その建物の安全のために多くの警備員がいる。"
      ],
      [
        1257,
        "aid",
        "援助",
        "The country needs food [aid].",
        "その国は食糧援助を必要としている。"
      ],
      [
        1258,
        "religion",
        "宗教",
        "Buddhism is a [religion] that began in India.",
        "仏教はインドで始まった宗教だ。"
      ],
      [
        1259,
        "myth",
        "神話",
        "I like the Greek [myth] about the sun.",
        "私は太陽についてのギリシャ神話が好きだ。"
      ],
      [
        1260,
        "funeral",
        "葬式",
        "Many people came to his [funeral].",
        "多くの人が彼の葬式に来た。"
      ],
      [
        1261,
        "heaven",
        "天国",
        "She believes her grandfather is in [heaven].",
        "彼女は祖父が天国にいると信じている。"
      ],
      [
        1262,
        "faith",
        "信仰",
        "His [faith] in God is strong.",
        "彼の神への信仰は厚い。"
      ],
      [
        1263,
        "sacred",
        "神聖な",
        "This mountain is a [sacred] place.",
        "この山は神聖な場所だ。"
      ],
      [
        1264,
        "fate",
        "運命",
        "No one can escape their [fate].",
        "だれも自分の運命から逃れられない。"
      ],
      [
        1265,
        "destiny",
        "運命",
        "He believed it was his [destiny] to be king.",
        "彼は王になるのが自分の運命だと信じていた。"
      ],
      [
        1266,
        "rumor",
        "うわさ",
        "I heard a [rumor] that she is leaving.",
        "彼女が辞めるといううわさを聞いた。"
      ],
      [
        1267,
        "context",
        "文脈",
        "Guess the meaning of the word from the [context].",
        "文脈から単語の意味を推測しなさい。"
      ]
    ]
  },
  {
    "week": 9,
    "entries": [
      [
        1268,
        "usage",
        "語法",
        "This book explains English [usage].",
        "この本は英語の語法を説明している。"
      ],
      [
        1269,
        "biography",
        "伝記",
        "I read a [biography] of Helen Keller.",
        "私はヘレン・ケラーの伝記を読んだ。"
      ],
      [
        1270,
        "tragedy",
        "悲劇",
        "Romeo and Juliet is a famous [tragedy].",
        "ロミオとジュリエットは有名な悲劇だ。"
      ],
      [
        1271,
        "superstition",
        "迷信",
        "It is only a [superstition] that black cats bring bad luck.",
        "黒猫が不運をもたらすというのは迷信にすぎない。"
      ],
      [
        1272,
        "document",
        "書類",
        "Please sign this [document].",
        "この書類に署名してください。"
      ],
      [
        1273,
        "command",
        "言語を操る力",
        "She has a good [command] of English.",
        "彼女は英語を自由に操る力がある。"
      ],
      [
        1274,
        "fluent",
        "流暢な",
        "He is [fluent] in three languages.",
        "彼は3か国語が流暢だ。"
      ],
      [
        1275,
        "cartoon",
        "漫画",
        "I drew a [cartoon] for the school newspaper.",
        "私は学校新聞に漫画をかいた。"
      ],
      [
        1276,
        "statue",
        "像",
        "There is a [statue] of a dog in front of the station.",
        "駅前に犬の像がある。"
      ],
      [
        1277,
        "tune",
        "曲",
        "He played a popular [tune] on the piano.",
        "彼はピアノで人気の曲を弾いた。"
      ],
      [
        1278,
        "souvenir",
        "土産",
        "I bought this cup as a [souvenir] of Kyoto.",
        "京都の土産としてこのカップを買った。"
      ],
      [
        1279,
        "craft",
        "工芸",
        "She teaches the traditional [craft] of making paper.",
        "彼女は紙すきという伝統工芸を教えている。"
      ],
      [
        1280,
        "ape",
        "類人猿",
        "A gorilla is a large [ape].",
        "ゴリラは大きな類人猿だ。"
      ],
      [
        1281,
        "cattle",
        "ウシ",
        "The farmer keeps fifty [cattle].",
        "その農場主はウシを50頭飼っている。"
      ],
      [
        1282,
        "ecology",
        "生態",
        "She studies the [ecology] of the forest.",
        "彼女は森の生態を研究している。"
      ],
      [
        1283,
        "species",
        "種",
        "This [species] of bird lives only in Okinawa.",
        "この種の鳥は沖縄だけに生息している。"
      ],
      [
        1284,
        "instinct",
        "本能",
        "Birds build nests by [instinct].",
        "鳥は本能で巣を作る。"
      ],
      [
        1285,
        "feed",
        "～に食べ物を与える",
        "Please don't [feed] the pigeons.",
        "ハトに食べ物を与えないでください。"
      ],
      [
        1286,
        "breed",
        "繁殖する",
        "These birds [breed] in spring.",
        "これらの鳥は春に繁殖する。"
      ],
      [
        1287,
        "reproduce",
        "繁殖する",
        "Most fish [reproduce] by laying eggs.",
        "ほとんどの魚は卵を産んで繁殖する。"
      ],
      [
        1288,
        "inhabit",
        "～に生息している",
        "Many rare animals [inhabit] this island.",
        "多くの珍しい動物がこの島に生息している。"
      ],
      [
        1289,
        "shade",
        "日陰",
        "Let's sit in the [shade] of that tree.",
        "あの木の日陰に座ろう。"
      ],
      [
        1290,
        "desert",
        "砂漠",
        "It hardly rains in the [desert].",
        "砂漠ではほとんど雨が降らない。"
      ],
      [
        1291,
        "path",
        "道",
        "This [path] leads to the lake.",
        "この道は湖に通じている。"
      ],
      [
        1292,
        "trail",
        "山道",
        "We walked along a mountain [trail].",
        "私たちは山道を歩いた。"
      ],
      [
        1293,
        "stream",
        "小川",
        "A small [stream] runs through the village.",
        "小さな小川が村を流れている。"
      ],
      [
        1294,
        "canal",
        "運河",
        "The ship passed through the Suez [Canal].",
        "その船はスエズ運河を通った。"
      ],
      [
        1295,
        "volcano",
        "火山",
        "Mt. Fuji is a [volcano].",
        "富士山は火山だ。"
      ],
      [
        1296,
        "layer",
        "層",
        "A thick [layer] of snow covered the ground.",
        "厚い雪の層が地面を覆っていた。"
      ],
      [
        1297,
        "atmosphere",
        "大気",
        "Gases in the [atmosphere] keep the earth warm.",
        "大気中の気体が地球を暖かく保っている。"
      ],
      [
        1298,
        "horizon",
        "水平線",
        "The sun sank below the [horizon].",
        "太陽が水平線の下に沈んだ。"
      ],
      [
        1299,
        "satellite",
        "衛星",
        "The moon is a [satellite] of the earth.",
        "月は地球の衛星だ。"
      ],
      [
        1300,
        "rural",
        "田舎の",
        "He grew up in a [rural] area.",
        "彼は田舎の地域で育った。"
      ]
    ]
  }
];

registerLeapPart(HQ, {
  part: 4,
  partTitle: "Passive Vocabulary 1",
  startOrder: 255,
  weeks
});

export const units = HQ.units;
export const cards = HQ.cards;
