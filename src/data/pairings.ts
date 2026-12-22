export const pairings = [
  {
    title: "为什么越努力，反而越累？",
    label: "庖丁、承蜩与斲轮",
    terms: ["技与道", "用力", "努力", "庖丁解牛", "游刃有余", "每至于族", "承蜩", "轮扁", "养生"],
    lines: [
      { id: "03-yangsheng-zhu-t4", quote: "每至于族，吾见其难为，怵然为戒" },
      { id: "19-dasheng-t6", quote: "虽天地之大，万物之多，而唯蜩翼之知" },
      { id: "13-tiandao-t23", quote: "不徐不疾，得之于手而应于心" },
    ],
  },
  {
    title: "同样是无用，树和雁的命运为什么不同？",
    label: "樗树、栎树与雁",
    terms: ["有用", "无用", "大用", "不材", "樗树", "栎社树", "山木与雁"],
    lines: [
      { id: "01-xiaoyao-you-t16", quote: "今子有大树，患其无用" },
      { id: "04-renjian-shi-t23", quote: "乃今得之，为予大用" },
      { id: "20-shanmu-t2", quote: "今主人之鴈，以不材，死" },
    ],
  },
  {
    title: "梦中的蝶与水里的鱼，谁能知其乐？",
    label: "梦蝶与濠梁",
    terms: ["齐物", "庄周梦蝶", "鱼之乐", "濠梁", "物化", "蝴蝶"],
    lines: [
      { id: "02-qiwu-lun-t31", quote: "周与胡蝶，则必有分矣" },
      { id: "17-qiushui-t27", quote: "子非我，安知我不知鱼之乐" },
    ],
  },
].map((pairing) => ({ ...pairing, image: `/ink/chapters/${pairing.lines[0]!.id.slice(0, 2)}.avif` }));
