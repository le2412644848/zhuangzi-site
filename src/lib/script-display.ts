import { SIMP_MAP, TRAD_MAP } from "@/data/trad-map";

// 仅用于问读、书斋、随文笺的本站题签和串讲，不据此反推底本原字。
const inquiryCopy = {
  ...TRAD_MAP,
  与: "與", 后: "後", 么: "麼", 无: "無", 处: "處", 号: "號",
  当: "當", 别: "別", 签: "籤", 余: "餘", 并: "並", 种: "種", 确: "確",
  礼: "禮", 丑: "醜", 摆: "擺", 证: "證", 气: "氣", 愿: "願", 适: "適", 叹: "嘆",
  众: "眾", 儿: "兒", 准: "準", 劝: "勸", 厨: "廚", 响: "響", 团: "團", 寻: "尋",
  尽: "盡", 总: "總", 恶: "惡", 据: "據", 桢: "楨", 欤: "歟", 盘: "盤", 笺: "箋",
  笼: "籠", 纹: "紋", 络: "絡", 绰: "綽", 缘: "緣", 缚: "縛", 缝: "縫", 职: "職",
  脉: "脈", 蕲: "蘄", 蝉: "蟬", 觅: "覓", 触: "觸", 踌: "躊", 轩: "軒", 难: "難", 龄: "齡",
  尔: "爾", 残: "殘", 闲: "閒", 屡: "屢", 韩: "韓", 悦: "悅", 奋: "奮", 铭: "銘", 烛: "燭", 烧: "燒", 拟: "擬",
  万: "萬", 胜: "勝", 鉴: "鑑", 宁: "寧", 迹: "跡", 叶: "葉", 啮: "齧", 毁: "毀",
};

const inkMap = { ...SIMP_MAP, 隻: "只", 裡: "里", 複: "复", 臟: "脏", 鐘: "钟", 註: "注", 捨: "舍" };

function convert(text: string, map: Readonly<Record<string, string>>) {
  return Array.from(text, (char) => map[char] ?? char).join("");
}

export function traditionalDisplay(text: string, inquiry = false) {
  // 只认题名中的固定搭配，不对正文里的「鉴」「游」逐字猜改。
  const titles = text.replace(/年鉴/g, "年鑑").replace(/游春图/g, "遊春圖");
  if (!inquiry) return convert(titles, TRAD_MAP);
  const copy = titles
    // 路程的「里」、倚靠的「几」和风声的「于」都不是简化字。
    .replace(/[一二三四五六七八九十百千万萬两\d]里|里[数程]|里/g, (s) => s === "里" ? "裡" : s)
    .replace(/几(?=乎|何|[千仞金个句字组列段篇节次条处年日月种人])/g, "幾")
    .replace(/于于|『于』|于、喁|于/g, (s) => s === "于" ? "於" : s)
    .replace(/日历/g, "日曆")
    .replace(/历史|[经亲]历/g, (s) => s.replace("历", "歷"))
    .replace(/批注/g, "批註")
    .replace(/复制/g, "複製")
    .replace(/重复|复[述姓]/g, (s) => s.replace("复", "複"))
    .replace(/[恢往又而]复/g, (s) => s.replace("复", "復"))
    .replace(/制笺/g, "製箋")
    .replace(/配制/g, "配製")
    .replace(/汇(?=[聚集])/g, "匯")
    .replace(/冲(?=[入向口])/g, "衝")
    .replace(/征(?=[兆验])/g, "徵")
    .replace(/取舍|舍下/g, (s) => s.replace("舍", "捨"))
    .replace(/林云铭/g, "林雲銘")
    .replace(/云(?=[雾天气])|(?<=[的片])云/g, "雲")
    .replace(/悬系/g, "懸繫")
    .replace(/系缚/g, "繫縛")
    .replace(/有系、无系/g, "有繫、無繫")
    .replace(/关系/g, "關係")
    .replace(/([一两])只|[这那]只(?=[兽脚猫鸟蝶雁大胡葫])/g, (s) => s.replace("只", "隻"))
    .replace(/(逍遥|知北|南|出)游/g, "$1遊")
    .replace(/游(?=[刃走心说学於])/g, "遊")
    .replace(/([头毛])发/g, "$1髮")
    .replace(/发髻/g, "髮髻")
    .replace(/发(?=[声问出作言粮生难怒动觉热芽愁])|(?<=[出征其即新])发/g, "發")
    .replace(/干(?=[涸粮])|(?<=水|已经)干了/g, (s) => s.replace("干", "乾"))
    .replace(/([树躯])干/g, "$1幹")
    .replace(/[五六内]脏|脏器/g, (s) => s.replace("脏", "臟"))
    .replace(/钟鼓/g, "鐘鼓")
    .replace(/钟米/g, "鍾米")
    .replace(/堪坏|坏/g, (s) => s === "坏" ? "壞" : s)
    .replace(/吊([唁丧])/g, "弔$1");
  return convert(copy, inquiryCopy);
}

export function simplifiedDisplay(text: string) {
  return convert(text, inkMap);
}
