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
        1,
        "a",
        "ある",
        "I have [a] dog and two cats.",
        "私は犬を1匹とネコを2匹飼っている。"
      ],
      [
        2,
        "the",
        "暗黙の了解を示す",
        "Please open [the] window.",
        "（その）窓を開けてください。"
      ],
      [
        3,
        "something",
        "何か",
        "I want [something] cold to drink.",
        "何か冷たい飲み物がほしい。"
      ],
      [
        4,
        "someone",
        "人",
        "[Someone] is knocking on the door.",
        "だれかがドアをノックしている。"
      ],
      [
        5,
        "oneself",
        "他動詞の目的語",
        "It is not easy to know [oneself].",
        "自分自身を知ることは簡単ではない。"
      ],
      [
        6,
        "speak",
        "話す",
        "Can you [speak] a little more slowly?",
        "もう少しゆっくり話してもらえますか。"
      ],
      [
        7,
        "talk",
        "話す",
        "Let's [talk] over lunch.",
        "昼食を食べながら話そう。"
      ],
      [
        8,
        "say",
        "～と言う",
        "Please [say] your name again.",
        "もう一度名前を言ってください。"
      ],
      [
        9,
        "tell （人） about ～",
        "（人）に～のことを話す",
        "Please [tell] me [about] your school.",
        "あなたの学校のことを話してください。"
      ],
      [
        10,
        "tell （人） （that） S V",
        "（人）に～と言う",
        "Don't [tell] her [that] I was late.",
        "私が遅刻したと彼女に言わないで。"
      ],
      [
        11,
        "look at ～",
        "～を見る",
        "[Look at] the picture on page ten.",
        "10ページの写真を見なさい。"
      ],
      [
        12,
        "see",
        "～が見える",
        "You can [see] Mt. Fuji from this room.",
        "この部屋から富士山が見える。"
      ],
      [
        13,
        "watch",
        "～を見る",
        "I usually [watch] TV after dinner.",
        "私はふだん夕食後にテレビを見る。"
      ],
      [
        14,
        "listen to ～",
        "～を聴く",
        "I [listen to] music on the bus.",
        "私はバスの中で音楽を聴く。"
      ],
      [
        15,
        "hear",
        "～が聞こえる",
        "Can you [hear] that strange sound?",
        "あの変な音が聞こえますか。"
      ],
      [
        16,
        "language",
        "言語",
        "How many [language]s can you speak?",
        "あなたは何か国語を話せますか。"
      ],
      [
        17,
        "news",
        "ニュース",
        "I was surprised at the [news].",
        "私はその知らせに驚いた。"
      ],
      [
        18,
        "movie",
        "映画",
        "Let's go to see a [movie] this weekend.",
        "今週末、映画を見に行こう。"
      ],
      [
        19,
        "information",
        "情報",
        "I found useful [information] on this website.",
        "このサイトで役に立つ情報を見つけた。"
      ],
      [
        20,
        "opinion",
        "意見",
        "In my [opinion], the plan is too expensive.",
        "私の意見では、その計画はお金がかかりすぎる。"
      ],
      [
        21,
        "answer",
        "～に答える",
        "Please [answer] my question.",
        "私の質問に答えてください。"
      ],
      [
        22,
        "write",
        "書く",
        "[Write] your name at the top of the page.",
        "ページのいちばん上に名前を書きなさい。"
      ],
      [
        23,
        "read",
        "読む",
        "I [read] a book before I go to bed.",
        "私は寝る前に本を読む。"
      ],
      [
        24,
        "take a picture",
        "写真を撮る",
        "May I [take a picture] here?",
        "ここで写真を撮ってもいいですか。"
      ],
      [
        25,
        "hear from ～",
        "～から連絡がある",
        "I hope to [hear from] you soon.",
        "すぐに連絡をもらえるとうれしいです。"
      ],
      [
        26,
        "get in touch with ～",
        "～に連絡を取る",
        "How can I [get in touch with] him?",
        "どうすれば彼に連絡を取れますか。"
      ],
      [
        27,
        "meet",
        "～と会う",
        "Let's [meet] in front of the station.",
        "駅の前で会おう。"
      ],
      [
        28,
        "introduce",
        "～を紹介する",
        "Let me [introduce] my friend Ken to you.",
        "友人のケンを紹介させてください。"
      ],
      [
        29,
        "invite",
        "～を招く",
        "I want to [invite] her to the party.",
        "私は彼女をパーティーに招きたい。"
      ],
      [
        30,
        "join",
        "～に加わる",
        "Why don't you [join] our club?",
        "私たちの部に加わりませんか。"
      ],
      [
        31,
        "take part",
        "参加する",
        "Many students [take part] in the event every year.",
        "毎年多くの生徒がその行事に参加する。"
      ],
      [
        32,
        "look like ～",
        "～のように見える",
        "You [look like] your father.",
        "あなたはお父さんに似ている（お父さんのように見える）。"
      ],
      [
        33,
        "sound like ～",
        "～のように聞こえる",
        "That may [sound like] a joke, but it is true.",
        "冗談のように聞こえるかもしれないが、本当だ。"
      ],
      [
        34,
        "A such as B",
        "BのようなA",
        "I like ball games [such as] tennis and soccer.",
        "私はテニスやサッカーのような球技が好きだ。"
      ],
      [
        35,
        "feel",
        "～と感じる",
        "I [feel] tired today.",
        "今日は疲れを感じる。"
      ],
      [
        36,
        "think （that） S V",
        "～と考える",
        "I [think that] this book is interesting.",
        "この本はおもしろいと思う。"
      ],
      [
        37,
        "think about ～",
        "～について考える",
        "Please [think about] your future.",
        "自分の将来について考えてください。"
      ],
      [
        38,
        "know （程度） about ～",
        "～について（程度）知っている",
        "I [know] a lot [about] this town.",
        "私はこの町についてたくさん知っている。"
      ],
      [
        39,
        "learn",
        "知る",
        "You will [learn] the truth someday.",
        "あなたはいつか真実を知るだろう。"
      ],
      [
        40,
        "study",
        "学ぶ",
        "I [study] English for an hour every day.",
        "私は毎日1時間英語を勉強する。"
      ]
    ]
  },
  {
    "week": 2,
    "entries": [
      [
        41,
        "find",
        "～を見つける",
        "I can't [find] my key.",
        "かぎが見つからない。"
      ],
      [
        42,
        "understand",
        "～を理解している",
        "I don't [understand] this question.",
        "私はこの問題が理解できない。"
      ],
      [
        43,
        "remember",
        "～を覚えている",
        "Do you [remember] his name?",
        "彼の名前を覚えていますか。"
      ],
      [
        44,
        "forget",
        "～を忘れる",
        "Don't [forget] your umbrella.",
        "かさを忘れないで。"
      ],
      [
        45,
        "care",
        "気にする",
        "I don't [care] what other people say.",
        "私は他の人が何と言おうと気にしない。"
      ],
      [
        46,
        "have no idea",
        "さっぱり分からない",
        "I [have no idea] where he is.",
        "彼がどこにいるのかさっぱり分からない。"
      ],
      [
        47,
        "come up with ～",
        "～を思いつく",
        "We need to [come up with] a better plan.",
        "もっとよい計画を思いつく必要がある。"
      ],
      [
        48,
        "memory",
        "記憶力",
        "My grandfather has a good [memory].",
        "祖父は記憶力がよい。"
      ],
      [
        49,
        "believe （that） S V",
        "～を信じる",
        "I [believe that] he is honest.",
        "私は彼が正直だと信じている。"
      ],
      [
        50,
        "believe in ～",
        "～を信じる",
        "Do you [believe in] ghosts?",
        "あなたは幽霊（の存在）を信じますか。"
      ],
      [
        51,
        "I am sure （that） S V",
        "～を確信している",
        "[I am sure that] she will win.",
        "彼女はきっと勝つと思う。"
      ],
      [
        52,
        "see if S V",
        "～かどうか確認する",
        "I'll [see if] the store is open.",
        "その店が開いているかどうか確認します。"
      ],
      [
        53,
        "show",
        "～を見せる",
        "Can you [show] me your new phone?",
        "新しい電話を見せてくれる？"
      ],
      [
        54,
        "mean",
        "～を意味する",
        "What does this word [mean]?",
        "この単語はどういう意味ですか。"
      ],
      [
        55,
        "run",
        "走る",
        "I [run] five kilometers every morning.",
        "私は毎朝5キロ走る。"
      ],
      [
        56,
        "sit",
        "座っている",
        "Please [sit] in this chair.",
        "このいすに座ってください。"
      ],
      [
        57,
        "stand",
        "立っている",
        "We had to [stand] all the way on the train.",
        "私たちは電車でずっと立っていなければならなかった。"
      ],
      [
        58,
        "sleep",
        "眠る",
        "I couldn't [sleep] well last night.",
        "昨夜はよく眠れなかった。"
      ],
      [
        59,
        "hold",
        "～を持つ",
        "Could you [hold] my bag for a minute?",
        "少しの間、私のかばんを持っていてもらえますか。"
      ],
      [
        60,
        "push",
        "～を押す",
        "[Push] this button to start the machine.",
        "機械を動かすにはこのボタンを押しなさい。"
      ],
      [
        61,
        "climb",
        "～に登る",
        "I want to [climb] Mt. Fuji next summer.",
        "来年の夏、富士山に登りたい。"
      ],
      [
        62,
        "go up",
        "～を上がる",
        "[Go up] the stairs and turn left.",
        "階段を上がって左に曲がってください。"
      ],
      [
        63,
        "go to ～",
        "～へ行く",
        "I [go to] the library every Saturday.",
        "私は毎週土曜日に図書館へ行く。"
      ],
      [
        64,
        "come to ～",
        "～に来る",
        "Can you [come to] my house tomorrow?",
        "明日、私の家に来られますか。"
      ],
      [
        65,
        "visit",
        "～を訪問する",
        "I will [visit] my aunt in Kyoto next week.",
        "来週、京都のおばを訪問します。"
      ],
      [
        66,
        "move",
        "動く",
        "Don't [move]. There is a bee on your shoulder.",
        "動かないで。肩にハチがいるよ。"
      ],
      [
        67,
        "return",
        "戻る",
        "What time will you [return] home?",
        "何時に家に戻りますか。"
      ],
      [
        68,
        "travel",
        "旅行する",
        "I'd like to [travel] around the world.",
        "世界中を旅行したい。"
      ],
      [
        69,
        "enter",
        "～に入る",
        "Take off your shoes before you [enter] the room.",
        "部屋に入る前に靴を脱ぎなさい。"
      ],
      [
        70,
        "toward",
        "～に向かって",
        "The boy ran [toward] his mother.",
        "その男の子は母親に向かって走った。"
      ],
      [
        71,
        "go to bed",
        "床につく",
        "I usually [go to bed] at eleven.",
        "私はふだん11時に寝る。"
      ],
      [
        72,
        "go to school",
        "学校に通う",
        "I [go to school] by bike.",
        "私は自転車で学校に通っている。"
      ],
      [
        73,
        "go to work",
        "仕事に行く",
        "My parents [go to work] by train.",
        "両親は電車で仕事に行く。"
      ],
      [
        74,
        "go shopping",
        "買い物に行く",
        "Let's [go shopping] this afternoon.",
        "今日の午後、買い物に行こう。"
      ],
      [
        75,
        "go out",
        "外出する",
        "It's raining, so I don't want to [go out].",
        "雨が降っているので外出したくない。"
      ],
      [
        76,
        "eat out",
        "外食する",
        "We [eat out] once a month.",
        "私たちは月に1度外食する。"
      ],
      [
        77,
        "leave",
        "出発する",
        "We have to [leave] at seven tomorrow.",
        "私たちは明日7時に出発しなければならない。"
      ],
      [
        78,
        "get to ～",
        "～に着く",
        "How can I [get to] the station?",
        "駅へはどうやって行けますか。"
      ],
      [
        79,
        "arrive at ～",
        "～に到着する",
        "The train will [arrive at] Tokyo Station at noon.",
        "その電車は正午に東京駅に到着する。"
      ],
      [
        80,
        "ride",
        "～に乗って行く",
        "I [ride] a bike to school.",
        "私は自転車に乗って学校へ行く。"
      ],
      [
        81,
        "get on ～",
        "～に乗る",
        "Let's [get on] the next bus.",
        "次のバスに乗ろう。"
      ]
    ]
  },
  {
    "week": 3,
    "entries": [
      [
        82,
        "get into ～",
        "～に乗る",
        "Please [get into] the car quickly.",
        "急いで車に乗ってください。"
      ],
      [
        83,
        "take the train",
        "電車を利用する",
        "I [take the train] to school every day.",
        "私は毎日電車を利用して通学する。"
      ],
      [
        84,
        "fly",
        "飛ぶ",
        "Penguins cannot [fly].",
        "ペンギンは飛べない。"
      ],
      [
        85,
        "park",
        "～を駐車する",
        "You can't [park] your car here.",
        "ここに車を駐車してはいけません。"
      ],
      [
        86,
        "take A to B",
        "AをBへ持って行く",
        "Please [take] this letter [to] the post office.",
        "この手紙を郵便局へ持って行ってください。"
      ],
      [
        87,
        "bring A to B",
        "AをBへ持ってくる",
        "Can you [bring] your guitar [to] the party?",
        "パーティーにギターを持ってきてくれる？"
      ],
      [
        88,
        "carry",
        "～を運ぶ",
        "I'll help you [carry] those boxes.",
        "その箱を運ぶのを手伝うよ。"
      ],
      [
        89,
        "pick ～ up",
        "を迎えに行く",
        "My father will [pick] me [up] at the station.",
        "父が駅に私を迎えに来てくれる。"
      ],
      [
        90,
        "get",
        "～を受け取る",
        "I hope I'll [get] a letter from her.",
        "彼女から手紙を受け取れるといいな。"
      ],
      [
        91,
        "take",
        "～を取る",
        "[Take] one card from the box.",
        "箱からカードを1枚取りなさい。"
      ],
      [
        92,
        "catch",
        "～を捕まえる",
        "Can you [catch] this ball?",
        "このボールを捕れるかな。"
      ],
      [
        93,
        "receive",
        "～を受け取る",
        "You will [receive] an e-mail tomorrow.",
        "明日、あなたはメールを受け取ります。"
      ],
      [
        94,
        "give",
        "～を与える",
        "I'll [give] you some advice.",
        "君に助言をあげよう。"
      ],
      [
        95,
        "send",
        "～を送る",
        "I will [send] you some photos later.",
        "あとで写真を送るね。"
      ],
      [
        96,
        "hand ～ in",
        "～を提出する",
        "Please [hand] your homework [in] by Friday.",
        "金曜日までに宿題を提出してください。"
      ],
      [
        97,
        "hand ～ out",
        "～を配布する",
        "Could you [hand] these papers [out]?",
        "このプリントを配ってもらえますか。"
      ],
      [
        98,
        "steal A from B",
        "BからAを盗む",
        "A man tried to [steal] a bag [from] her.",
        "ある男が彼女からかばんを盗もうとした。"
      ],
      [
        99,
        "keep",
        "～を取っておく",
        "You can [keep] this book. I don't need it.",
        "この本は取っておいていいよ。私には必要ないから。"
      ],
      [
        100,
        "own",
        "自分自身の",
        "She has her [own] room.",
        "彼女は自分自身の部屋を持っている。"
      ],
      [
        101,
        "look for ～",
        "～を探す",
        "Can you help me [look for] my glasses?",
        "めがねを探すのを手伝ってくれる？"
      ],
      [
        102,
        "look ～ up",
        "～を調べる",
        "[Look] this word [up] in your dictionary.",
        "この単語を辞書で調べなさい。"
      ],
      [
        103,
        "there is［are］ ～",
        "～が起きる",
        "[There is] an earthquake in this area almost every month.",
        "この地域ではほとんど毎月、地震が起きる。"
      ],
      [
        104,
        "happen",
        "起こる",
        "Accidents often [happen] at this corner.",
        "この角では事故がよく起こる。"
      ],
      [
        105,
        "appear",
        "現れる",
        "Stars [appear] in the sky at night.",
        "夜になると空に星が現れる。"
      ],
      [
        106,
        "show up",
        "現れる",
        "I waited for an hour, but he didn't [show up].",
        "1時間待ったが、彼は現れなかった。"
      ],
      [
        107,
        "come true",
        "実現する",
        "I hope your dream will [come true].",
        "あなたの夢が実現するといいですね。"
      ],
      [
        108,
        "break out",
        "勃発する",
        "People were afraid that a war would [break out].",
        "人々は戦争が起こるのではないかと恐れていた。"
      ],
      [
        109,
        "have an accident",
        "事故に遭う",
        "Drive slowly, or you'll [have an accident].",
        "ゆっくり運転しないと、事故に遭うよ。"
      ],
      [
        110,
        "continue",
        "～を続ける",
        "She wants to [continue] her studies.",
        "彼女は勉強を続けたいと思っている。"
      ],
      [
        111,
        "keep on doing",
        "～し続ける",
        "If you [keep on] practicing, you will get better.",
        "練習し続ければ、上達するよ。"
      ],
      [
        112,
        "stop doing",
        "～するのをやめる",
        "Please [stop] talking and listen to me.",
        "話すのをやめて、私の話を聞いてください。"
      ],
      [
        113,
        "give ～ up",
        "～をあきらめる",
        "Don't [give] your dream [up].",
        "夢をあきらめないで。"
      ],
      [
        114,
        "home",
        "家",
        "There is no place like [home].",
        "わが家にまさる所はない。"
      ],
      [
        115,
        "floor",
        "階",
        "My classroom is on the third [floor].",
        "私の教室は3階にある。"
      ],
      [
        116,
        "live",
        "暮らす",
        "My grandparents [live] in a small village.",
        "祖父母は小さな村で暮らしている。"
      ],
      [
        117,
        "stay",
        "いる",
        "I'll [stay] here until you come back.",
        "あなたが戻るまでここにいるよ。"
      ],
      [
        118,
        "stay with （人）",
        "（人）の家に泊まる",
        "You can [stay with] us during the summer.",
        "夏の間、私たちの家に泊まっていいですよ。"
      ],
      [
        119,
        "stay up",
        "起きている",
        "Don't [stay up] late before the test.",
        "テストの前に夜遅くまで起きていてはいけない。"
      ],
      [
        120,
        "take a bath",
        "お風呂に入る",
        "I [take a bath] before dinner.",
        "私は夕食の前にお風呂に入る。"
      ],
      [
        121,
        "have ～ for breakfast",
        "朝食に～を食べる",
        "I [have] rice and miso soup [for breakfast].",
        "私は朝食にご飯とみそ汁を食べる。"
      ],
      [
        122,
        "call",
        "～に電話する",
        "I'll [call] you tonight.",
        "今夜電話するね。"
      ]
    ]
  },
  {
    "week": 4,
    "entries": [
      [
        123,
        "turn ～ on",
        "～をつける",
        "Can you [turn] the light [on]?",
        "明かりをつけてくれる？"
      ],
      [
        124,
        "clean",
        "～をきれいにする",
        "We [clean] our classroom every day.",
        "私たちは毎日教室をきれいにする。"
      ],
      [
        125,
        "brush",
        "～を磨く",
        "[Brush] your teeth after you eat.",
        "食べたあとは歯を磨きなさい。"
      ],
      [
        126,
        "put ～ away",
        "～を片付ける",
        "[Put] your toys [away] before dinner.",
        "夕食の前におもちゃを片付けなさい。"
      ],
      [
        127,
        "throw ～ away",
        "～を捨てる",
        "Don't [throw] these old magazines [away].",
        "この古い雑誌を捨てないで。"
      ],
      [
        128,
        "clothes",
        "服",
        "I need some warm [clothes] for winter.",
        "冬に向けて暖かい服が必要だ。"
      ],
      [
        129,
        "wear",
        "～を身につけている",
        "We [wear] a uniform at school.",
        "私たちは学校で制服を着ている。"
      ],
      [
        130,
        "put ～ on",
        "～を身につける",
        "It's cold. [Put] your coat [on].",
        "寒いよ。コートを着なさい。"
      ],
      [
        131,
        "take ～ off",
        "～を脱ぐ",
        "Please [take] your shoes [off] here.",
        "ここで靴を脱いでください。"
      ],
      [
        132,
        "get dressed",
        "服を着る",
        "[Get dressed] quickly, or you'll be late.",
        "急いで服を着ないと遅刻するよ。"
      ],
      [
        133,
        "put",
        "～を置く",
        "[Put] the book on the desk.",
        "本を机の上に置きなさい。"
      ],
      [
        134,
        "set",
        "～を置く",
        "Please [set] the glasses on the table.",
        "グラスをテーブルの上に置いてください。"
      ],
      [
        135,
        "close",
        "～を閉める",
        "Could you [close] the door?",
        "ドアを閉めてもらえますか。"
      ],
      [
        136,
        "hit",
        "～を打つ",
        "[Hit] the ball with this bat.",
        "このバットでボールを打ちなさい。"
      ],
      [
        137,
        "turn ～ over",
        "～をひっくり返す",
        "[Turn] the card [over] and read the answer.",
        "カードをひっくり返して答えを読みなさい。"
      ],
      [
        138,
        "build",
        "～を建てる",
        "They plan to [build] a new school here.",
        "ここに新しい学校を建てる計画だ。"
      ],
      [
        139,
        "be made of ～",
        "～で作られている",
        "This table must [be made of] wood.",
        "このテーブルは木で作られているに違いない。"
      ],
      [
        140,
        "put ～ together",
        "～をまとめる",
        "Let's [put] our ideas [together].",
        "みんなの考えをまとめよう。"
      ],
      [
        141,
        "want to do",
        "～したい",
        "I [want to] be a teacher.",
        "私は先生になりたい。"
      ],
      [
        142,
        "would like to do",
        "～したい",
        "I [would like to] ask you a question.",
        "1つ質問をしたいのですが。"
      ],
      [
        143,
        "feel like doing",
        "～したい気がする",
        "I don't [feel like] eating now.",
        "今は食べる気がしない。"
      ],
      [
        144,
        "enjoy",
        "～を楽しむ",
        "I [enjoy] playing the piano.",
        "私はピアノを弾くのを楽しんでいる。"
      ],
      [
        145,
        "have fun",
        "楽しむ",
        "[Have fun] at the party!",
        "パーティーを楽しんでね。"
      ],
      [
        146,
        "be glad to do",
        "～してうれしい",
        "She will [be glad to] see you.",
        "彼女はあなたに会えて喜ぶだろう。"
      ],
      [
        147,
        "be interested in ～",
        "～に興味を持っている",
        "He seems to [be interested in] science.",
        "彼は科学に興味を持っているようだ。"
      ],
      [
        148,
        "look forward to ～",
        "～を楽しみにしている",
        "I [look forward to] seeing you again.",
        "またお会いするのを楽しみにしています。"
      ],
      [
        149,
        "laugh at ～",
        "～を笑う",
        "Don't [laugh at] his mistake.",
        "彼の間違いを笑ってはいけない。"
      ],
      [
        150,
        "favorite",
        "気に入った",
        "What is your [favorite] food?",
        "あなたの大好きな食べ物は何ですか。"
      ],
      [
        151,
        "tell （人） to do",
        "（人）に～するように言う",
        "Please [tell] him [to] call me.",
        "彼に、私に電話するように言ってください。"
      ],
      [
        152,
        "ask （人） to do",
        "（人）に～するように頼む",
        "I'll [ask] my brother [to] help us.",
        "兄に手伝ってくれるように頼むよ。"
      ],
      [
        153,
        "would like （人） to do",
        "（人）に～してほしい",
        "I [would like] you [to] read this letter.",
        "あなたにこの手紙を読んでほしいのですが。"
      ],
      [
        154,
        "advise （人） to do",
        "（人）に～するように忠告する",
        "Doctors [advise] people [to] exercise more.",
        "医者は人々にもっと運動するように忠告する。"
      ],
      [
        155,
        "happy",
        "幸せな",
        "I am [happy] to be with my family.",
        "家族と一緒にいられて幸せだ。"
      ],
      [
        156,
        "sad",
        "悲しい",
        "I felt [sad] when my cat died.",
        "ネコが死んだとき、私は悲しかった。"
      ],
      [
        157,
        "afraid",
        "恐れる",
        "My sister is [afraid] of dogs.",
        "妹は犬を怖がっている。"
      ],
      [
        158,
        "sorry",
        "すまなく思って",
        "I am [sorry] that I broke your cup.",
        "カップを割ってしまってすまなく思っています。"
      ],
      [
        159,
        "angry",
        "怒って",
        "My mother got [angry] with me.",
        "母は私に怒った。"
      ],
      [
        160,
        "cry",
        "泣く",
        "The baby began to [cry].",
        "赤ちゃんは泣き始めた。"
      ],
      [
        161,
        "worry",
        "心配をする",
        "Don't [worry] about the test.",
        "テストのことは心配しないで。"
      ],
      [
        162,
        "be surprised at ～",
        "～に驚く",
        "You will [be surprised at] the size of the tree.",
        "あなたはその木の大きさに驚くだろう。"
      ],
      [
        163,
        "be proud of ～",
        "～を誇りに思っている",
        "You should [be proud of] your work.",
        "あなたは自分の仕事を誇りに思っていい。"
      ]
    ]
  },
  {
    "week": 5,
    "entries": [
      [
        164,
        "life",
        "生活",
        "He enjoys his school [life].",
        "彼は学校生活を楽しんでいる。"
      ],
      [
        165,
        "dream",
        "夢",
        "I had a strange [dream] last night.",
        "昨夜、不思議な夢を見た。"
      ],
      [
        166,
        "get married",
        "結婚する",
        "They are going to [get married] in June.",
        "2人は6月に結婚する予定だ。"
      ],
      [
        167,
        "be born",
        "生まれる",
        "The baby will [be born] next month.",
        "赤ちゃんは来月生まれる。"
      ],
      [
        168,
        "die",
        "死ぬ",
        "Plants [die] without water.",
        "植物は水がないと枯れる（死ぬ）。"
      ],
      [
        169,
        "win",
        "～に勝つ",
        "I'm sure our team will [win] the game.",
        "私たちのチームはきっと試合に勝つ。"
      ],
      [
        170,
        "lose",
        "～を失う",
        "Be careful not to [lose] your ticket.",
        "切符をなくさないように気をつけて。"
      ],
      [
        171,
        "health",
        "健康",
        "Eating vegetables is good for your [health].",
        "野菜を食べることは健康によい。"
      ],
      [
        172,
        "get sick",
        "病気になる",
        "You'll [get sick] if you don't sleep.",
        "眠らないと病気になるよ。"
      ],
      [
        173,
        "get well",
        "健康になる",
        "I hope you [get well] soon.",
        "早く元気になるといいですね。"
      ],
      [
        174,
        "stay healthy",
        "健康を保つ",
        "I walk every day to [stay healthy].",
        "健康を保つために毎日歩いている。"
      ],
      [
        175,
        "have a cold",
        "風邪をひいている",
        "I [have a cold], so I'll stay home today.",
        "風邪をひいているので、今日は家にいます。"
      ],
      [
        176,
        "human",
        "人間",
        "The [human] body is mostly made of water.",
        "人間の体は大部分が水でできている。"
      ],
      [
        177,
        "person",
        "人",
        "She is a very kind [person].",
        "彼女はとても親切な人だ。"
      ],
      [
        178,
        "people",
        "人々",
        "Many [people] visit this temple.",
        "多くの人々がこの寺を訪れる。"
      ],
      [
        179,
        "neighbor",
        "近所の人",
        "Our [neighbor] has a big dog.",
        "近所の人は大きな犬を飼っている。"
      ],
      [
        180,
        "help",
        "～を手伝う",
        "Can you [help] me with my homework?",
        "宿題を手伝ってくれる？"
      ],
      [
        181,
        "grow",
        "成長する",
        "Children [grow] very fast.",
        "子どもはとても早く成長する。"
      ],
      [
        182,
        "bring ～ up",
        "～を育てる",
        "It is hard to [bring] a child [up].",
        "子どもを育てるのは大変だ。"
      ],
      [
        183,
        "take care of ～",
        "～の世話をする",
        "I [take care of] my little brother after school.",
        "私は放課後、弟の世話をする。"
      ],
      [
        184,
        "get along with ～",
        "～とうまくやっていく",
        "I [get along with] my classmates.",
        "私はクラスメートとうまくやっている。"
      ],
      [
        185,
        "make friends",
        "友達になる",
        "It is easy for her to [make friends].",
        "彼女にとって友達を作るのは簡単だ。"
      ],
      [
        186,
        "a friend from ～",
        "の友達",
        "I met [a friend from] junior high school.",
        "中学校時代の友達に会った。"
      ],
      [
        187,
        "break up",
        "別れる",
        "Why did they [break up]?",
        "2人はどうして別れたの？"
      ],
      [
        188,
        "pay",
        "～を支払う",
        "I'll [pay] the money tomorrow.",
        "明日お金を支払います。"
      ],
      [
        189,
        "buy",
        "～を買う",
        "I want to [buy] a new bike.",
        "新しい自転車を買いたい。"
      ],
      [
        190,
        "sell",
        "～を売る",
        "They [sell] fresh fruit at that shop.",
        "あの店では新鮮な果物を売っている。"
      ],
      [
        191,
        "expensive",
        "高価な",
        "This watch is too [expensive] for me.",
        "この時計は私には高価すぎる。"
      ],
      [
        192,
        "cheap",
        "安価な",
        "This bag was [cheap], but it is strong.",
        "このかばんは安かったが、丈夫だ。"
      ],
      [
        193,
        "on sale",
        "特売で",
        "These shoes are [on sale] today.",
        "この靴は今日、特売になっている。"
      ],
      [
        194,
        "job",
        "仕事",
        "She is looking for a new [job].",
        "彼女は新しい仕事を探している。"
      ],
      [
        195,
        "work",
        "仕事",
        "My father comes home from [work] at seven.",
        "父は7時に仕事から帰ってくる。"
      ],
      [
        196,
        "report",
        "報告書",
        "I have to write a [report] about the event.",
        "その行事について報告書を書かなければならない。"
      ],
      [
        197,
        "work for ～",
        "～で働いている",
        "I want to [work for] a bank.",
        "私は銀行で働きたい。"
      ],
      [
        198,
        "vacation",
        "休暇",
        "We went to Hawaii on [vacation].",
        "私たちは休暇でハワイに行った。"
      ],
      [
        199,
        "take （期間） off",
        "（期間）の休みを取る",
        "I'm going to [take] a week [off] in August.",
        "8月に1週間の休みを取るつもりだ。"
      ],
      [
        200,
        "on business",
        "仕事で",
        "My father went to Osaka [on business].",
        "父は仕事で大阪に行った。"
      ],
      [
        201,
        "class",
        "授業",
        "We have an English [class] today.",
        "今日は英語の授業がある。"
      ],
      [
        202,
        "homework",
        "宿題",
        "I did my [homework] before dinner.",
        "私は夕食の前に宿題をした。"
      ],
      [
        203,
        "paper",
        "レポ−ト",
        "I have to finish this [paper] by Monday.",
        "月曜日までにこのレポートを仕上げなければならない。"
      ],
      [
        204,
        "interview",
        "面接",
        "I have a job [interview] tomorrow.",
        "明日、就職の面接がある。"
      ]
    ]
  },
  {
    "week": 6,
    "entries": [
      [
        205,
        "teach",
        "～を教える",
        "My aunt [teach]es math at a high school.",
        "おばは高校で数学を教えている。"
      ],
      [
        206,
        "on my way to school",
        "学校へ行く途中で",
        "I met Ken [on my way to school].",
        "学校へ行く途中でケンに会った。"
      ],
      [
        207,
        "on a school trip",
        "学校の旅行で",
        "We visited Nara [on a school trip].",
        "私たちは修学旅行で奈良を訪れた。"
      ],
      [
        208,
        "foreign",
        "外国の",
        "I want to visit many [foreign] countries.",
        "多くの外国を訪れたい。"
      ],
      [
        209,
        "abroad",
        "海外へ",
        "My sister wants to study [abroad].",
        "姉は海外で勉強したがっている。"
      ],
      [
        210,
        "international",
        "国際的な",
        "English is an [international] language.",
        "英語は国際的な言語だ。"
      ],
      [
        211,
        "country",
        "国",
        "Which [country] do you want to visit?",
        "どの国を訪れたいですか。"
      ],
      [
        212,
        "town",
        "町",
        "There is only one hospital in this [town].",
        "この町には病院が1つしかない。"
      ],
      [
        213,
        "street",
        "通り",
        "Look both ways before you cross the [street].",
        "通りを渡る前に左右を見なさい。"
      ],
      [
        214,
        "begin",
        "～を始める",
        "Let's [begin] the meeting.",
        "会議を始めよう。"
      ],
      [
        215,
        "finish",
        "～を終える",
        "I have to [finish] this work by five.",
        "5時までにこの仕事を終えなければならない。"
      ],
      [
        216,
        "be over",
        "終わった",
        "The game will [be over] soon.",
        "試合はもうすぐ終わる。"
      ],
      [
        217,
        "be done with ～",
        "～を終えている",
        "I'll [be done with] my homework by eight.",
        "8時までには宿題を終えているよ。"
      ],
      [
        218,
        "become",
        "～になる",
        "She wants to [become] a nurse.",
        "彼女は看護師になりたいと思っている。"
      ],
      [
        219,
        "turn",
        "～に変わる",
        "The leaves [turn] red in fall.",
        "秋には葉が赤く変わる。"
      ],
      [
        220,
        "change",
        "変わる",
        "The weather can [change] quickly in the mountains.",
        "山では天気がすぐに変わることがある。"
      ],
      [
        221,
        "learn to do",
        "～できるようになる",
        "Children [learn to] swim at this school.",
        "この学校で子どもたちは泳げるようになる。"
      ],
      [
        222,
        "come to do",
        "～するようになる",
        "You will [come to] like this town.",
        "あなたはこの町が好きになるだろう。"
      ],
      [
        223,
        "get used to ～",
        "～に慣れる",
        "You will soon [get used to] the cold.",
        "すぐに寒さに慣れるよ。"
      ],
      [
        224,
        "go bad",
        "悪くなる",
        "Milk will [go bad] if you leave it out.",
        "牛乳は外に出しておくと悪くなる。"
      ],
      [
        225,
        "problem",
        "問題",
        "We have a big [problem].",
        "私たちには大きな問題がある。"
      ],
      [
        226,
        "solve",
        "～を解決する",
        "Can you [solve] this problem?",
        "この問題を解けますか。"
      ],
      [
        227,
        "do well",
        "うまくやる",
        "I hope you [do well] on the test.",
        "テストでうまくいくといいね。"
      ],
      [
        228,
        "decide",
        "～を決定する",
        "We must [decide] the date of the party.",
        "パーティーの日を決めなければならない。"
      ],
      [
        229,
        "choose",
        "～を選ぶ",
        "You can [choose] any color you like.",
        "好きな色をどれでも選べます。"
      ],
      [
        230,
        "break",
        "～を壊す",
        "Be careful not to [break] the glass.",
        "コップを割らないように気をつけて。"
      ],
      [
        231,
        "break down",
        "故障する",
        "This old car may [break down] at any time.",
        "この古い車はいつ故障してもおかしくない。"
      ],
      [
        232,
        "fall",
        "落ちる",
        "Be careful not to [fall] on the ice.",
        "氷の上で転ばないように気をつけて。"
      ],
      [
        233,
        "drop",
        "～を落とす",
        "Don't [drop] the eggs.",
        "卵を落とさないで。"
      ],
      [
        234,
        "busy",
        "忙しい",
        "I am [busy] with club activities.",
        "私は部活動で忙しい。"
      ],
      [
        235,
        "free",
        "自由の",
        "You are [free] to use this room.",
        "この部屋を自由に使っていいですよ。"
      ],
      [
        236,
        "careful",
        "注意深い",
        "Be [careful] when you cross the road.",
        "道路を渡るときは注意しなさい。"
      ],
      [
        237,
        "kind",
        "親切な",
        "It is very [kind] of you to help me.",
        "手伝ってくれるなんて、とても親切ですね。"
      ],
      [
        238,
        "poor",
        "貧しい",
        "He was born into a [poor] family.",
        "彼は貧しい家庭に生まれた。"
      ],
      [
        239,
        "shy",
        "恥ずかしがりの",
        "He is too [shy] to speak to her.",
        "彼は恥ずかしがりで、彼女に話しかけられない。"
      ],
      [
        240,
        "be good at ～",
        "～が得意だ",
        "I want to [be good at] cooking.",
        "料理が得意になりたい。"
      ],
      [
        241,
        "be able to do",
        "～する能力がある",
        "You will [be able to] swim soon.",
        "すぐに泳げるようになるよ。"
      ],
      [
        242,
        "be tired from ～",
        "～で疲れる",
        "You must [be tired from] the long walk.",
        "長く歩いて疲れているでしょう。"
      ],
      [
        243,
        "easy",
        "簡単な",
        "This question is [easy] to answer.",
        "この質問は答えるのが簡単だ。"
      ],
      [
        244,
        "difficult",
        "難しい",
        "It is [difficult] to read this book in one day.",
        "この本を1日で読むのは難しい。"
      ]
    ]
  },
  {
    "week": 7,
    "entries": [
      [
        245,
        "quiet",
        "静かな",
        "Please be [quiet] in the library.",
        "図書館では静かにしてください。"
      ],
      [
        246,
        "safe",
        "安全な",
        "It is not [safe] to swim in this river.",
        "この川で泳ぐのは安全ではない。"
      ],
      [
        247,
        "true",
        "真実で",
        "Is it [true] that he is moving to Osaka?",
        "彼が大阪に引っ越すというのは本当ですか。"
      ],
      [
        248,
        "wrong",
        "間違っている",
        "I got on the [wrong] train.",
        "私は間違った電車に乗ってしまった。"
      ],
      [
        249,
        "different",
        "異なる",
        "My opinion is [different] from yours.",
        "私の意見はあなたの意見とは異なる。"
      ],
      [
        250,
        "be covered with ～",
        "～で覆われている",
        "The mountain will [be covered with] snow in winter.",
        "その山は冬には雪で覆われる。"
      ],
      [
        251,
        "be full of ～",
        "～でいっぱいだ",
        "The bus will [be full of] students in the morning.",
        "そのバスは朝、学生でいっぱいになる。"
      ],
      [
        252,
        "important",
        "重要な",
        "It is [important] to get enough sleep.",
        "十分な睡眠をとることは重要だ。"
      ],
      [
        253,
        "necessary",
        "必要な",
        "A passport is [necessary] for foreign travel.",
        "海外旅行にはパスポートが必要だ。"
      ],
      [
        254,
        "large",
        "大きい",
        "They live in a [large] house.",
        "彼らは大きな家に住んでいる。"
      ],
      [
        255,
        "small",
        "小さい",
        "This shirt is too [small] for me.",
        "このシャツは私には小さすぎる。"
      ],
      [
        256,
        "tall",
        "高い",
        "Tokyo has many [tall] buildings.",
        "東京には高い建物がたくさんある。"
      ],
      [
        257,
        "short",
        "短い",
        "She has [short] hair.",
        "彼女は髪が短い。"
      ],
      [
        258,
        "only",
        "ただ～にすぎない",
        "He is [only] a child.",
        "彼はほんの子どもにすぎない。"
      ],
      [
        259,
        "even",
        "さえも",
        "[Even] a child can answer the question.",
        "子どもでさえその質問に答えられる。"
      ],
      [
        260,
        "each",
        "各々",
        "[Each] student has a locker.",
        "生徒は各自ロッカーを持っている。"
      ],
      [
        261,
        "other",
        "ほかの物・人",
        "I like this one better than the [other]s.",
        "私はほかの物よりこれが好きだ。"
      ],
      [
        262,
        "another",
        "ほかの1つ",
        "Would you like [another] cup of tea?",
        "お茶をもう1杯いかがですか。"
      ],
      [
        263,
        "each other",
        "お互い",
        "We help [each other].",
        "私たちはお互いに助け合っている。"
      ],
      [
        264,
        "either A or B",
        "AかBかのどちらか",
        "You can have [either] tea [or] coffee.",
        "紅茶かコーヒーのどちらかを飲めます。"
      ],
      [
        265,
        "neither A nor B",
        "AもBも～ない",
        "I speak [neither] French [nor] German.",
        "私はフランス語もドイツ語も話さない。"
      ],
      [
        266,
        "both A and B",
        "AもBも両方とも",
        "I like [both] math [and] science.",
        "私は数学も理科も両方好きだ。"
      ],
      [
        267,
        "not A but B",
        "AではなくてB",
        "He is [not] a doctor [but] a nurse.",
        "彼は医者ではなくて看護師だ。"
      ],
      [
        268,
        "not only A but （also） B",
        "AだけでなくBまでも",
        "She speaks [not only] English [but also] Chinese.",
        "彼女は英語だけでなく中国語も話す。"
      ],
      [
        269,
        "at least",
        "少なくとも",
        "You should sleep [at least] seven hours a day.",
        "1日に少なくとも7時間は眠るべきだ。"
      ],
      [
        270,
        "the same ～",
        "同じ～",
        "We go to [the same] school.",
        "私たちは同じ学校に通っている。"
      ],
      [
        271,
        "especially",
        "特に",
        "I like fruit, [especially] apples.",
        "私は果物、特にリンゴが好きだ。"
      ],
      [
        272,
        "have （程度） to do with ～",
        "～と（程度）の関係がある",
        "His job seems to [have] a lot [to do with] computers.",
        "彼の仕事はコンピューターと大いに関係があるようだ。"
      ],
      [
        273,
        "that of ～",
        "～のそれ",
        "The population of Tokyo is larger than [that of] Osaka.",
        "東京の人口は大阪の人口より多い。"
      ],
      [
        274,
        "some",
        "～もある",
        "[Some] students walk to school.",
        "歩いて登校する生徒もいる。"
      ],
      [
        275,
        "any",
        "何か",
        "Do you have [any] questions?",
        "何か質問はありますか。"
      ],
      [
        276,
        "many",
        "多くの～",
        "I have [many] friends in this class.",
        "このクラスには友達がたくさんいる。"
      ],
      [
        277,
        "much",
        "多くの～",
        "We don't have [much] time.",
        "私たちにはあまり多くの時間がない。"
      ],
      [
        278,
        "a few ～",
        "いくらかの～",
        "I have [a few] questions.",
        "いくつか質問があります。"
      ],
      [
        279,
        "a little ～",
        "少量の～",
        "Can I have [a little] water?",
        "少し水をもらえますか。"
      ],
      [
        280,
        "a lot of ～",
        "多くの～",
        "There are [a lot of] books in his room.",
        "彼の部屋には本がたくさんある。"
      ],
      [
        281,
        "a piece of ～",
        "1つの～",
        "Let me give you [a piece of] advice.",
        "1つ助言をさせてください。"
      ],
      [
        282,
        "a couple of ～",
        "2つの",
        "I'll stay here for [a couple of] days.",
        "ここに2日間滞在します。"
      ],
      [
        283,
        "thousand",
        "1000",
        "This temple is about a [thousand] years old.",
        "この寺は建てられて約1000年になる。"
      ],
      [
        284,
        "thousands of ～",
        "何千もの～",
        "[Thousands of] people came to the festival.",
        "何千もの人々がその祭りに来た。"
      ],
      [
        285,
        "（数字）percent",
        "～パーセント",
        "About sixty [percent] of the students have a smartphone.",
        "生徒の約60パーセントがスマートフォンを持っている。"
      ]
    ]
  },
  {
    "week": 8,
    "entries": [
      [
        286,
        "all",
        "全ての～",
        "[All] the students passed the test.",
        "全ての生徒がテストに合格した。"
      ],
      [
        287,
        "whole",
        "～全体",
        "I read the [whole] book in one day.",
        "私は1日で本を丸ごと1冊読んだ。"
      ],
      [
        288,
        "have a ～ time",
        "～な時間を過ごす",
        "I hope you [have a] good [time] in Kyoto.",
        "京都で楽しい時間を過ごせるといいですね。"
      ],
      [
        289,
        "spend",
        "～を費やす",
        "I [spend] two hours a day on my homework.",
        "私は宿題に1日2時間を費やす。"
      ],
      [
        290,
        "waste",
        "～を浪費する",
        "Don't [waste] your money on games.",
        "ゲームにお金を浪費してはいけない。"
      ],
      [
        291,
        "put ～ off",
        "～を延期する",
        "Let's not [put] the meeting [off] again.",
        "会議をまた延期するのはやめよう。"
      ],
      [
        292,
        "be going to do",
        "～するつもりだ",
        "I [am going to] visit my aunt tomorrow.",
        "明日、おばを訪ねるつもりだ。"
      ],
      [
        293,
        "try",
        "～を試す",
        "[Try] this cake. It's delicious.",
        "このケーキを食べてみて。おいしいよ。"
      ],
      [
        294,
        "plan",
        "～を計画する",
        "Let's [plan] a trip for the summer.",
        "夏の旅行を計画しよう。"
      ],
      [
        295,
        "carry ～ out",
        "～を実行する",
        "We need money to [carry] this plan [out].",
        "この計画を実行するにはお金が必要だ。"
      ],
      [
        296,
        "behind schedule",
        "予定より遅れて",
        "The work is two days [behind schedule].",
        "その仕事は予定より2日遅れている。"
      ],
      [
        297,
        "wait for ～",
        "～を待つ",
        "I'll [wait for] you at the gate.",
        "門のところであなたを待っているよ。"
      ],
      [
        298,
        "keep （人） waiting",
        "（人）を待たせる",
        "I'm sorry to [keep] you [waiting].",
        "お待たせしてすみません。"
      ],
      [
        299,
        "in time",
        "間に合って",
        "We were just [in time] for the last bus.",
        "私たちは最終バスにぎりぎり間に合った。"
      ],
      [
        300,
        "on time",
        "時間どおりに",
        "Our teacher always starts class [on time].",
        "先生はいつも時間どおりに授業を始める。"
      ],
      [
        301,
        "late",
        "遅れた",
        "I was [late] for school today.",
        "今日、学校に遅刻した。"
      ],
      [
        302,
        "early",
        "早く",
        "I got up [early] this morning.",
        "今朝は早く起きた。"
      ],
      [
        303,
        "quickly",
        "急いで",
        "He ate his lunch [quickly] and went out.",
        "彼は急いで昼食を食べて出かけた。"
      ],
      [
        304,
        "soon",
        "すぐに",
        "I'll be back [soon].",
        "すぐに戻ります。"
      ],
      [
        305,
        "right away",
        "すぐに",
        "Call an ambulance [right away].",
        "すぐに救急車を呼んで。"
      ],
      [
        306,
        "at once",
        "すぐに",
        "Please come here [at once].",
        "すぐにここへ来てください。"
      ],
      [
        307,
        "（期間） later",
        "（期間）後に",
        "Three days [later], he called me again.",
        "3日後、彼はまた電話をかけてきた。"
      ],
      [
        308,
        "in （期間）",
        "（期間）で",
        "I'll be ready [in] ten minutes.",
        "10分で準備ができます。"
      ],
      [
        309,
        "at first",
        "最初は",
        "[At first], I didn't like him.",
        "最初は、彼のことが好きではなかった。"
      ],
      [
        310,
        "for the first time",
        "初めて",
        "I ate sushi [for the first time] yesterday.",
        "昨日、初めてすしを食べた。"
      ],
      [
        311,
        "in the end",
        "最後には",
        "[In the end], we decided to stay home.",
        "最後には、私たちは家にいることに決めた。"
      ],
      [
        312,
        "at last",
        "とうとう",
        "[At last], the rain stopped.",
        "とうとう雨がやんだ。"
      ],
      [
        313,
        "after all",
        "結局",
        "He didn't come [after all].",
        "結局、彼は来なかった。"
      ],
      [
        314,
        "first",
        "第1の",
        "Today is the [first] day of school.",
        "今日は学校の最初の日だ。"
      ],
      [
        315,
        "second",
        "第2の",
        "February is the [second] month of the year.",
        "2月は1年の2番目の月だ。"
      ],
      [
        316,
        "finally",
        "最後に",
        "[Finally], add some salt and mix it well.",
        "最後に、塩を加えてよく混ぜなさい。"
      ],
      [
        317,
        "have been to ～",
        "～へ行ったことがある",
        "I [have been to] Okinawa twice.",
        "私は沖縄へ2回行ったことがある。"
      ],
      [
        318,
        "ever",
        "これまでに",
        "Have you [ever] seen a whale?",
        "これまでにクジラを見たことがありますか。"
      ],
      [
        319,
        "never",
        "決して～ない",
        "I will [never] forget your kindness.",
        "あなたの親切を決して忘れません。"
      ],
      [
        320,
        "experience",
        "経験",
        "Working at the shop was a good [experience].",
        "その店で働いたことはよい経験だった。"
      ],
      [
        321,
        "already",
        "すでに",
        "I have [already] finished my homework.",
        "私はすでに宿題を終えた。"
      ],
      [
        322,
        "yet",
        "まだ",
        "I haven't eaten lunch [yet].",
        "まだ昼食を食べていない。"
      ],
      [
        323,
        "still",
        "まだ",
        "It is [still] raining.",
        "まだ雨が降っている。"
      ],
      [
        324,
        "at 9 a.m.",
        "午前9時に",
        "The store opens [at 9 a.m.]",
        "その店は午前9時に開く。"
      ],
      [
        325,
        "on February 14th",
        "2月14日に",
        "We give chocolates [on February 14th].",
        "2月14日にチョコレートを贈る。"
      ],
      [
        326,
        "on weekends",
        "週末に",
        "I play tennis [on weekends].",
        "私は週末にテニスをする。"
      ]
    ]
  },
  {
    "week": 9,
    "entries": [
      [
        327,
        "every day",
        "毎日",
        "I walk my dog [every day].",
        "私は毎日犬を散歩させる。"
      ],
      [
        328,
        "one day",
        "ある日",
        "[One day], a letter came from Paris.",
        "ある日、パリから手紙が届いた。"
      ],
      [
        329,
        "these days",
        "この頃",
        "[These days], many people work at home.",
        "この頃、多くの人が家で仕事をしている。"
      ],
      [
        330,
        "the other day",
        "先日",
        "I saw your brother [the other day].",
        "先日、あなたのお兄さんを見かけた。"
      ],
      [
        331,
        "in 2020",
        "2020年に",
        "My sister was born [in 2020].",
        "妹は2020年に生まれた。"
      ],
      [
        332,
        "last year",
        "昨年",
        "We moved to this town [last year].",
        "私たちは昨年この町に引っ越してきた。"
      ],
      [
        333,
        "time",
        "時間",
        "I don't have [time] to eat breakfast.",
        "朝食を食べる時間がない。"
      ],
      [
        334,
        "age",
        "年齢",
        "She started playing the piano at the [age] of five.",
        "彼女は5歳の年齢でピアノを始めた。"
      ],
      [
        335,
        "present",
        "現在",
        "He is happy with his [present] life.",
        "彼は現在の生活に満足している。"
      ],
      [
        336,
        "past",
        "過去",
        "We can learn a lot from the [past].",
        "私たちは過去から多くを学べる。"
      ],
      [
        337,
        "future",
        "将来",
        "What do you want to be in the [future]?",
        "将来、何になりたいですか。"
      ],
      [
        338,
        "noon",
        "正午",
        "Let's meet at [noon] and have lunch.",
        "正午に会って昼食を食べよう。"
      ],
      [
        339,
        "all day",
        "一日中",
        "I stayed in bed [all day].",
        "私は一日中寝ていた。"
      ],
      [
        340,
        "all the way",
        "ずっと",
        "He walked [all the way] home.",
        "彼は家までずっと歩いて帰った。"
      ],
      [
        341,
        "by",
        "～までには",
        "Please come home [by] six.",
        "6時までには帰ってきなさい。"
      ],
      [
        342,
        "until",
        "～まで",
        "I studied [until] midnight.",
        "私は真夜中まで勉強した。"
      ],
      [
        343,
        "during",
        "～の間",
        "I visited my uncle [during] the summer vacation.",
        "夏休みの間におじを訪ねた。"
      ],
      [
        344,
        "while",
        "～している間に",
        "Someone called [while] you were out.",
        "あなたが外出している間に、だれかから電話があった。"
      ],
      [
        345,
        "since",
        "～以来",
        "I have lived here [since] 2015.",
        "私は2015年以来ここに住んでいる。"
      ],
      [
        346,
        "once",
        "かつて",
        "This area was [once] a forest.",
        "この地域はかつて森だった。"
      ],
      [
        347,
        "used to",
        "以前は～だった",
        "There [used to] be a bookstore here.",
        "以前はここに本屋があった。"
      ],
      [
        348,
        "not ～ anymore",
        "もう～ない",
        "He does [not] live here [anymore].",
        "彼はもうここに住んでいない。"
      ],
      [
        349,
        "no longer",
        "もはや～ない",
        "She is [no longer] a child.",
        "彼女はもはや子どもではない。"
      ],
      [
        350,
        "here",
        "ここに",
        "Please sign your name [here].",
        "ここに名前を書いてください。"
      ],
      [
        351,
        "there",
        "そこに",
        "Put your bag over [there].",
        "かばんをあそこに置いて。"
      ],
      [
        352,
        "outside",
        "外に",
        "Let's go [outside] and play.",
        "外に出て遊ぼう。"
      ],
      [
        353,
        "at home",
        "家で",
        "I'll be [at home] this evening.",
        "今晩は家にいます。"
      ],
      [
        354,
        "between A and B",
        "AとBの間に",
        "The bank is [between] the school [and] the park.",
        "銀行は学校と公園の間にある。"
      ],
      [
        355,
        "in front of ～",
        "～の前に",
        "A car stopped [in front of] my house.",
        "私の家の前に車が止まった。"
      ],
      [
        356,
        "behind",
        "～の後ろに",
        "The cat is hiding [behind] the curtain.",
        "ネコがカーテンの後ろに隠れている。"
      ],
      [
        357,
        "next to ～",
        "～の隣に",
        "She sat [next to] me on the bus.",
        "彼女はバスで私の隣に座った。"
      ],
      [
        358,
        "far away from ～",
        "～から遠い",
        "My school is [far away from] the station.",
        "私の学校は駅から遠い。"
      ],
      [
        359,
        "near",
        "～の近くに",
        "There is a big park [near] my house.",
        "家の近くに大きな公園がある。"
      ],
      [
        360,
        "across from ～",
        "～の向かい側に",
        "The post office is [across from] the bank.",
        "郵便局は銀行の向かい側にある。"
      ],
      [
        361,
        "all over ～",
        "～の中で",
        "This singer is famous [all over] the world.",
        "この歌手は世界中で有名だ。"
      ],
      [
        362,
        "out of ～",
        "～から",
        "She took a key [out of] her bag.",
        "彼女はかばんから鍵を取り出した。"
      ],
      [
        363,
        "together",
        "一緒に",
        "Let's have lunch [together].",
        "一緒に昼食を食べよう。"
      ],
      [
        364,
        "without",
        "～なしで",
        "I can't live [without] music.",
        "私は音楽なしでは生きられない。"
      ],
      [
        365,
        "alone",
        "一人で",
        "My grandmother lives [alone].",
        "祖母は一人で暮らしている。"
      ],
      [
        366,
        "reason",
        "理由",
        "Tell me the [reason] you were late.",
        "遅刻した理由を言いなさい。"
      ],
      [
        367,
        "because",
        "～なので",
        "I stayed home [because] I was sick.",
        "病気だったので家にいた。"
      ]
    ]
  },
  {
    "week": 10,
    "entries": [
      [
        368,
        "because of ～",
        "～のために",
        "The game was canceled [because of] the rain.",
        "雨のために試合は中止になった。"
      ],
      [
        369,
        "thanks to ～",
        "～のおかげで",
        "[Thanks to] you, I passed the exam.",
        "あなたのおかげで試験に合格しました。"
      ],
      [
        370,
        "way",
        "方法",
        "This is the best [way] to learn English.",
        "これが英語を学ぶ最もよい方法だ。"
      ],
      [
        371,
        "how to do",
        "いかに～するのか",
        "I don't know [how to] use this machine.",
        "この機械の使い方がわからない。"
      ],
      [
        372,
        "in order to do",
        "～するために",
        "I got up early [in order to] catch the first train.",
        "始発電車に乗るために早く起きた。"
      ],
      [
        373,
        "by train",
        "電車で",
        "I go to school [by train].",
        "私は電車で通学している。"
      ],
      [
        374,
        "with a pencil",
        "鉛筆で",
        "Please write your answers [with a pencil].",
        "答えは鉛筆で書いてください。"
      ],
      [
        375,
        "on YouTube",
        "ユ−チュ−ブで",
        "I watched the video [on YouTube].",
        "その動画をユーチューブで見た。"
      ],
      [
        376,
        "online",
        "オンラインで",
        "I bought this book [online].",
        "この本をオンラインで買った。"
      ],
      [
        377,
        "in English",
        "英語で",
        "Please say it [in English].",
        "それを英語で言ってください。"
      ],
      [
        378,
        "always",
        "いつも",
        "She is [always] kind to everyone.",
        "彼女はいつもみんなに親切だ。"
      ],
      [
        379,
        "not ～ always",
        "必ずしも～ない",
        "Expensive things are [not always] good.",
        "高価な物が必ずしもよいとは限らない。"
      ],
      [
        380,
        "usually",
        "普段は",
        "I [usually] get up at six.",
        "私は普段6時に起きる。"
      ],
      [
        381,
        "often",
        "しばしば",
        "He is [often] late for class.",
        "彼はしばしば授業に遅れる。"
      ],
      [
        382,
        "sometimes",
        "時々",
        "I [sometimes] cook dinner for my family.",
        "私は時々家族のために夕食を作る。"
      ],
      [
        383,
        "by chance",
        "偶然に",
        "I met my teacher [by chance] at the store.",
        "店で偶然先生に会った。"
      ],
      [
        384,
        "almost",
        "ほとんど",
        "It is [almost] ten o'clock.",
        "もうほとんど10時だ。"
      ],
      [
        385,
        "most",
        "最も",
        "This is the [most] exciting game of the year.",
        "これは今年最もわくわくする試合だ。"
      ],
      [
        386,
        "least",
        "最も～でなく",
        "This is the [least] expensive shirt in the store.",
        "これは店で最も高くない（安い）シャツだ。"
      ],
      [
        387,
        "really",
        "本当に",
        "I [really] like this song.",
        "私はこの歌が本当に好きだ。"
      ],
      [
        388,
        "enough",
        "十分な",
        "Do we have [enough] food for everyone?",
        "全員に十分な食べ物がありますか。"
      ],
      [
        389,
        "（比較級） than ～",
        "～より…",
        "My brother is taller [than] my father.",
        "兄は父より背が高い。"
      ],
      [
        390,
        "as ～ as ...",
        "…と同じくらい～",
        "I am [as] tall [as] my mother.",
        "私は母と同じくらいの身長だ。"
      ],
      [
        391,
        "as ～ as S can",
        "できるだけ～",
        "I'll come [as] soon [as I can].",
        "できるだけ早く行きます。"
      ],
      [
        392,
        "not ～ at all",
        "まったく～ない",
        "I am [not] tired [at all].",
        "私はまったく疲れていない。"
      ],
      [
        393,
        "too ～ （for A） to do",
        "あまりに～なので（Aは）…できない",
        "This tea is [too] hot [for] me [to] drink.",
        "このお茶は熱すぎて私には飲めない。"
      ],
      [
        394,
        "so",
        "これほど",
        "I didn't know you were [so] busy.",
        "あなたがこれほど忙しいとは知らなかった。"
      ],
      [
        395,
        "such",
        "そのような",
        "I have never seen [such] a beautiful sunset.",
        "そのような美しい夕日は見たことがない。"
      ],
      [
        396,
        "quite",
        "けっこう",
        "The test was [quite] difficult.",
        "そのテストはけっこう難しかった。"
      ],
      [
        397,
        "could",
        "～かもしれない",
        "He [could] be right.",
        "彼が正しいかもしれない。"
      ],
      [
        398,
        "should",
        "～すべきだ",
        "You [should] see a doctor.",
        "あなたは医者に診てもらうべきだ。"
      ],
      [
        399,
        "have to do",
        "～しなければならない",
        "I [have to] get up early tomorrow.",
        "明日は早く起きなければならない。"
      ],
      [
        400,
        "do one's best",
        "全力を尽くす",
        "I will [do my best] on the exam.",
        "試験で全力を尽くすつもりだ。"
      ]
    ]
  }
];

registerLeapPart(HQ, {
  part: 1,
  partTitle: "Basic Vocabulary & Idioms",
  startOrder: 177,
  weeks
});

export const units = HQ.units;
export const cards = HQ.cards;
