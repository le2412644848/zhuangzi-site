import "server-only";

import { stories } from "@/app/reading-routes/stories";
import { concepts } from "@/data/concepts";
import { fables } from "@/data/fables.json";
import { quotes } from "@/data/quotes.json";
import { chapterTitles } from "@/lib/chapter-lookup";
import { validSelection } from "@/lib/desk";
import { getEdition } from "@/lib/edition";
import { inquiries } from "@/lib/inquiries";
import { locateText, readingText } from "@/lib/reading-text";

interface Course {
  quote: [id: string, question: string];
  tale: [id: string, first: number, last: number];
  prompt: string;
  word: [term: string, gloss: string];
  concept: string;
  compare: [id: string, anchor: string][];
  question: string;
}

// 每个主题按初读、再读、深研编三条线。这里只记出处和本站导读，原句在构建时取自底本。
const choices: { label: string; inquiry: string; courses: [Course, Course, Course] }[] = [
  {
    label: "寓言故事", inquiry: "mengdie", courses: [
      {
        quote: ["q017", "梦里忘了庄周，醒来就真能认清自己吗？"],
        prompt: "庖丁的刀用了十九年。读到「游刃必有余地」别急着合卷，看看这位老手何时反倒慢了下来。",
        tale: ["f012", 2, 4], word: ["每至于族", "「族」指筋骨交错盘结的地方。留意庖丁此时的眼睛和手。"],
        concept: "yangsheng", compare: [["19-dasheng-t6", "唯蜩翼之知"], ["13-tiandao-t23", "不徐不疾"]],
        question: "庖丁、捕蝉人、车轮匠，谁在用力，谁在收力？",
      },
      {
        quote: ["q019", "总数没有变，喜怒却变了。换个说法，到底改变了什么？"],
        prompt: "浑沌善待两位客人。他们想报恩，为什么七天以后，主人却死了？",
        tale: ["f020", 12, 12], word: ["七窍", "眼、耳、鼻各两窍，加上口。儵与忽想用人的样子来报答浑沌。"],
        concept: "ziran", compare: [["08-pianmu-t3", "凫胫虽短"], ["18-zhile-t11", "鸟乃眩视忧悲"]],
        question: "替浑沌开窍、给短腿的野鸭接腿、为海鸟设宴，善意错在哪里？",
      },
      {
        quote: ["q042", "说完忘言，怎么又想找人说话？"],
        prompt: "堂上的人在读书，堂下的人在造车轮。轮扁拿自己的手艺反问桓公，读圣人的书究竟能读到什么？",
        tale: ["f023", 22, 23], word: ["不徐不疾", "徐是缓，疾是急。轮扁能说出两个极端，说得出中间的分寸吗？"],
        concept: "yan", compare: [["26-waiwu-t18", "得意而忘言"], ["03-yangsheng-zhu-t3", "官知止而神欲行"]],
        question: "轮扁说不可传，庖丁却能讲给文惠君听。两人说的是同一种「知」吗？",
      },
    ],
  },
  {
    label: "哲理思辨", inquiry: "haoliang", courses: [
      {
        quote: ["q036", "庄子为什么不谈鱼，反过来问惠子？"],
        prompt: "跟着惠子走上濠梁。留心两人各说了几次「知」，最后一句又把话带回了哪里。",
        tale: ["f028", 27, 27], word: ["安知", "先读作「怎么知道」，再看庄子最后把问题带回了什么地方。"],
        concept: "le", compare: [["02-qiwu-lun-t31", "周与胡蝶"]],
        question: "一个人在桥上说鱼乐，一个人在梦里成了蝶。哪一种更接近它们的感受？",
      },
      {
        quote: ["q016", "刚才还说各有是非，怎么转眼又追问彼此是否存在？"],
        prompt: "先读众猴的一怒一喜，再倒回上一段找「劳神明为一」。这则寓言只是在笑猴子吗？",
        tale: ["f010", 12, 13], word: ["名实未亏", "亏，减损。对照早晚分配和一日总数，看看什么没变。"],
        concept: "qiwu", compare: [["17-qiushui-t9", "物无贵贱"]],
        question: "「名实未亏」与「物无贵贱」各自站在哪个位置看问题？",
      },
      {
        quote: ["q020", "一旦说出「一」，说话的人和说出的「一」还算不算一？"],
        prompt: "从篇末的捕鱼和捉兔读起。第三个比喻落在说话上，最后一个问句又把比喻翻了过来。",
        tale: ["f039", 18, 18], word: ["荃者", "这里的「荃」是捕鱼器具。把鱼与荃、兔与蹄、意与言逐一对齐。"],
        concept: "yan", compare: [["22-zhibeiyou-t20", "道不可言"], ["13-tiandao-t23", "口不能言"]],
        question: "得意以后可以忘言，与道不可言、技不可传，是否说的是同一件事？",
      },
    ],
  },
  {
    label: "山水诗意", inquiry: "xiangwang", courses: [
      {
        quote: ["q001", "从鱼背写到鸟翼，庄子用了什么来量一只鸟？"],
        prompt: "从北海读到南海，把目光从鹏背移到地上的一杯水。托住鹏的风，需要有多厚？",
        tale: ["f001", 1, 2], word: ["垂天之云", "读到这里，先想天边铺开的长云，再回头看鹏的一只翅膀。"],
        concept: "xiaoyao", compare: [["17-qiushui-t1", "东面而视，不见水端"]],
        question: "鹏从九万里高处往下看，河伯沿水走向海。两次观看各有什么变化？",
      },
      {
        quote: ["q003", "人仰看天空，大鹏俯看人间，谁看见了天的本色？"],
        prompt: "孔子在林中见老人捕蝉，轻松得像从地上拾取。读一读老人怎样从两颗小丸开始练习。",
        tale: ["f033", 6, 7], word: ["承蜩", "蜩是蝉，承蜩指捕蝉。树枝、手臂和蝉翼，在老人的眼中各占多大地方？"],
        concept: "xin", compare: [["03-yangsheng-zhu-t4", "视为止"]],
        question: "捕蝉人只知蝉翼，庖丁却说「视为止」。专注都要靠盯紧目标吗？",
      },
      {
        quote: ["q011", "子綦谈完「丧我」，为何转而请人听风声？"],
        prompt: "把风吹过山林的那一段念出声来。等风停了，回头再读子游问的那句「敢问天籁」。",
        tale: ["f008", 1, 3], word: ["天籁", "籁原指管乐器。把人吹出的声音、风过众窍的声音与子游最后的追问分开。"],
        concept: "tianlai", compare: [["22-zhibeiyou-t6", "天地有大美而不言"], ["01-xiaoyao-you-t2", "风之积也不厚"]],
        question: "万窍齐鸣与天地不言，能否同时成立？把风声与大鹏脚下的风放在一起读。",
      },
    ],
  },
  {
    label: "处世取舍", inquiry: "wuyong", courses: [
      {
        quote: ["q008", "一个葫芦既能盛水，也能让水托住它。是谁把用途想窄了？"],
        prompt: "惠子嫌葫芦太大，庄子却讲起一味护手的药。药方和葫芦，两者有什么关系？",
        tale: ["f005", 13, 14], word: ["用大", "指使用大的东西。惠子把大瓠当作盛水器，庄子却想到浮游江湖。"],
        concept: "dayong", compare: [["04-renjian-shi-t23", "为予大用"]],
        question: "葫芦另有大用，栎树却偏要无所可用。庄子在替谁问「有用」？",
      },
      {
        quote: ["q006", "举世的赞誉和非议都不能动摇宋荣子。他心里那条界线画在哪里？"],
        prompt: "从山中走到朋友家，跟着弟子问一句：要是你，愿意做那棵树，还是那只雁？",
        tale: ["f036", 1, 3], word: ["不材", "指不合人的取用标准。一棵树与一只雁，因为同一个理由走向相反的结局。"],
        concept: "wuyong", compare: [["01-xiaoyao-you-t16", "患其无用"], ["04-renjian-shi-t23", "为予大用"]],
        question: "既然无用也会招来危险，取材与不材的中间就稳妥了吗？",
      },
      {
        quote: ["q025", "句子原来是对出使的人说的。换回这层处境，再读「不得已」。"],
        prompt: "木匠一口气列了五种不合用的理由。到了梦里，树只问了一句：你拿什么来和我比？",
        tale: ["f015", 21, 24], word: ["散木", "匠石用来指不合木工取用的树。留意说话者从匠石换成树时，评价如何翻转。"],
        concept: "wuyong", compare: [["20-shanmu-t2", "今主人之鴈"], ["01-xiaoyao-you-t16", "不夭斤斧"]],
        question: "樗树与栎树都逃过斧斤，山木篇的雁却没有逃过。试从树的口吻反问木匠。",
      },
    ],
  },
  {
    label: "生死悲欢", inquiry: "gupen", courses: [
      {
        quote: ["q028", "从两条鱼转到尧和桀，前一个「忘」和后一个「忘」一样吗？"],
        prompt: "「相濡以沫」是相助，还是困境？把这四个字放回干涸的泉边，读到鱼重入江湖。",
        tale: ["f019", 7, 7], word: ["泉涸", "涸，水干了。先看鱼为何离开水，才知道它们为什么需要彼此。"],
        concept: "shengsi", compare: [["19-dasheng-t23", "忘足，屦之适也"]],
        question: "在江湖中忘了彼此，和穿上合脚的鞋忘了脚，哪一种忘更像自在？",
      },
      {
        quote: ["q037", "先听完惠子的不平，再问庄子究竟有没有悲伤过。"],
        prompt: "惠子来吊唁，看到的却是庄子在唱歌。先站在惠子这一边听，再读庄子从何时说起。",
        tale: ["f031", 6, 6], word: ["始死", "指刚去世的时候。庄子回答惠子，先说最初的感受，才说后来的变化。"],
        concept: "hua", compare: [["06-dazong-shi-t8", "善吾死"], ["03-yangsheng-zhu-t6", "秦失吊之"]],
        question: "从秦失的哭声到庄子的歌声，对死亡的理解能替代哀悼吗？",
      },
      {
        quote: ["q029", "庄子把老与死安放在生的旁边。「善吾生」为什么也要「善吾死」？"],
        prompt: "弟子想厚葬老师。庄子先列了一张陪葬清单，再请他们在乌鸢和蝼蚁之间作选择。",
        tale: ["f043", 19, 19], word: ["赍送", "指送葬的赠物。把弟子的厚葬与庄子的天地棺椁逐项对照。"],
        concept: "ziran", compare: [["18-zhile-t6", "形变而有生"], ["06-dazong-shi-t8", "载我以形"]],
        question: "从临终的戏言回望鼓盆与大块载形，庄子三次把人的身体交给了谁？",
      },
    ],
  },
];

function twoLines([id, question]: Course["quote"]) {
  const quote = quotes.find((q) => q.id === id)!;
  for (const p of getEdition(quote.chapterId).paragraphs) {
    const range = locateText(p.source, quote.text);
    if (!range) continue;
    // 名句索引可能沿用精读标点；显示与回指必须截取全本自身的字形和句读。
    const [start, end] = range;
    const from = start && p.source[start - 1] === "「" ? start - 1 : start;
    const split = end + (p.source.slice(end).match(/^[。！？；，」』]*/u)?.[0].length ?? 0);
    const first = p.source.slice(from, split);
    let next = p.source.slice(split).match(/^.+?[。！？][」』]*/u)?.[0];
    if (!next) break;
    // 从一场长对话的中间起摘，句末不单留前文的右引号。
    if (next.endsWith("」") && !(first + next).includes("「")) next = next.slice(0, -1);
    return { id: p.id, lines: [first, next].map((raw) => ({ raw, text: readingText(raw) })), question };
  }
  throw new Error(`今日读法：名句或下文无从核对 ${id}`);
}

function course({ quote, tale: [id, start, end], prompt, word: [word, gloss], compare, concept, question }: Course) {
  const fable = fables.find((f) => f.id === id)!;
  const paragraphs = getEdition(fable.chapterId).paragraphs;
  const selected = paragraphs.slice(start - 1, end);
  const focus = selected.find((p) => p.display.includes(word));
  const anchor = fable.fullAnchor ?? fable.anchor;
  if (!focus || end > paragraphs.length || !selected.some((p) => locateText(p.display, anchor)) ||
      !validSelection([focus.id, ...compare.map(([ref]) => ref)], 2)) throw new Error(`今日读法：寓言选段有误 ${id}`);
  const idea = concepts.find((c) => c.id === concept)!;
  return {
    short: twoLines(quote), tale: fable.name, prompt, start, end, size: paragraphs.length,
    word, gloss, focus: focus.id, compare, question, concept, idea: idea.name,
  };
}

/** 选读页不传篇章正文、问读长文和评注，只传短引句、路标和文字提示。 */
export function readingTopics() {
  return choices.map(({ label, inquiry, courses }) => {
    const q = inquiries.find((entry) => entry.id === inquiry)!;
    const scenes = stories[q.id]!.scenes.map((scene) => {
      const citation = scene.lines.find((line) => typeof line !== "string")!;
      const chapter = Object.keys(chapterTitles).find((id) => chapterTitles[id] === citation[0])!;
      return { slug: scene.slug, title: scene.title, id: `${chapter}-t${citation[1]}` };
    });
    return {
      label, courses: courses.map(course),
      route: { title: q.title, path: q.path, image: q.image, description: q.description, scenes },
    };
  });
}

export type Topic = ReturnType<typeof readingTopics>[number];
