/**
 * 从人工核过的简繁字对生成显示用字表，
 * 剔除「一简对多繁」的歧义字与恒等项，输出 src/data/trad-map.ts。
 *
 * 为什么必须剔除：
 * 逐字 1:1 映射无法正确做简→繁转换。原表把「千」映射为「韆」——
 * 而「韆」只用于「鞦韆」，于是《逍遥游》的「不知其几千里也」会变成
 * 「几韆里」。同类错误还有 面→麵（面目→麵目）、只→隻、发→發、
 * 历→曆、后→後、于→於 等。这些字在语料中出现 176~2076 次，
 * 属实质性的古籍文本讹误，而非样式问题。
 *
 * 运行：node scripts/gen-trad-map.mjs
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// 每项依次为简、繁。底本的阅读字形表不可反推原字；增补时单独核对。
const pairs = `
门門 们們 义義 个個 为為 书書 乐樂 关關 兴興 养養 农農 冯馮 决決 动動 劳勞 势勢
华華 卫衛 压壓 县縣 变變 吓嚇 听聽 启啟 员員 问問 呜嗚 园園 围圍 国國 图圖 圣聖
场場 备備 头頭 实實 宝寶 对對 导導 将將 尘塵 尝嘗 岁歲 岂豈 师師 帐帳 帮幫 广廣
庄莊 庆慶 库庫 应應 庙廟 废廢 开開 异異 弃棄 张張 弹彈 归歸 录錄 彻徹 忆憶 忧憂
怀懷 态態 恼惱 悬懸 惊驚 惩懲 戏戲 战戰 执執 扩擴 扰擾 时時 显顯 会會 机機 杀殺
杂雜 权權 来來 杨楊 极極 构構 树樹 样樣 欢歡 汉漢 汤湯 沟溝 洁潔 润潤 涨漲 滩灘
灭滅 灯燈 灵靈 点點 热熱 爱愛 爷爺 犹猶 独獨 狱獄 兽獸 现現 环環 电電 画畫 毕畢
疗療 疯瘋 盖蓋 睁睜 碍礙 穷窮 窃竊 笔筆 节節 类類 粮糧 终終 经經 结結 给給 绝絕
统統 续續 网網 罢罷 罗羅 罚罰 习習 联聯 聪聰 胀脹 胶膠 举舉 旧舊 舰艦 艰艱 艺藝
药藥 虫蟲 补補 装裝 见見 观觀 规規 觉覺 认認 记記 讲講 论論 设設 识識 诉訴 词詞
译譯 试試 诗詩 诚誠 话話 该該 详詳 语語 误誤 说說 请請 诸諸 读讀 课課 谁誰 调調
谈談 谋謀 谢謝 评評 诊診 丰豐 贝貝 负負 贡貢 财財 责責 贤賢 货貨 质質 贩販 贪貪
贫貧 购購 贮貯 贯貫 贱賤 贴貼 贵貴 贷貸 贸貿 费費 贺賀 资資 贾賈 赏賞 赐賜 赔賠
赖賴 赚賺 赛賽 赞贊 赠贈 赵趙 赶趕 趋趨 转轉 轮輪 软軟 轰轟 轻輕 载載 较較 辅輔
辆輛 辉輝 辈輩 达達 迁遷 运運 还還 这這 进進 远遠 违違 连連 迟遲 选選 逊遜 递遞
遥遙 邮郵 邹鄒 邓鄧 郑鄭 邻鄰 队隊 阳陽 阴陰 阵陣 阶階 际際 陆陸 陈陳 险險 随隨
隐隱 隶隸 雾霧 静靜 韦韋 页頁 顶頂 项項 顺順 顾顧 顿頓 预預 领領 颈頸 频頻 题題
颜顏 额額 风風 飞飛 饥飢 饭飯 饮飲 饱飽 饿餓 馆館 马馬 驱驅 驶駛 驾駕 骂罵 骑騎
骗騙 鱼魚 鲁魯 鲜鮮 鸟鳥 鸡雞 鸣鳴 鸭鴨 鸽鴿 鹅鵝 鹤鶴 鹂鸝 丽麗 麦麥 黄黃 齐齊
齿齒 龙龍 龟龜 专專 业業 丛叢 东東 丝絲 两兩 严嚴 临臨 乌烏 乔喬 乡鄉 买買 乱亂
争爭 亏虧 亚亞 产產 亩畝 亲親 亿億 仅僅 从從 仑侖 仓倉 仪儀 优優 传傳 伤傷 伦倫
伪偽 体體 侠俠 侣侶 侥僥 侦偵 侧側 侨僑 侩儈 俪儷 俩倆 俭儉 倾傾 储儲 仆僕

梦夢 间間 斋齋 声聲 吗嗎 过過 却卻 边邊 写寫 没沒 桥橋 条條 暂暫 脚腳 阅閱 线線
标標 维維 编編 绘繪 长長 换換 许許 栎櫟 刚剛 芦蘆 双雙 脸臉 让讓 车車 辙轍 数數
辩辯 凭憑 断斷 炉爐 属屬 剑劍 浅淺 户戶 遗遺 唤喚 带帶 拨撥 错錯 凑湊 钻鑽 报報
挥揮 档檔 讨討 锋鋒 验驗 丢丟 硕碩 椁槨 紧緊 铸鑄 坚堅 监監 税稅 离離 层層 辞辭
学學 鹏鵬 鲲鯤 颦顰 释釋 览覽 简簡 够夠 纳納 鲋鮒 驳駁 纲綱 审審 闭閉 视視 绍紹
骈駢 箧篋 缮繕 则則 盗盜 渔漁 谓謂
闻聞 尧堯 渊淵 泽澤 窍竅 虚虛 舆輿 凿鑿 虽雖 嚣囂 髅髏 虑慮 营營 屦屨 贻貽 丧喪
块塊 籁籟 骀駘 孙孫 厉厲 凫鳧 胫脛 践踐 匮匱 脱脫 击擊 纵縱 贼賊 积積 纯純 钓釣
鹓鵷 惧懼 偻僂 赋賦 敛斂 垒壘 恒恆 畅暢 蜗蝸 宪憲 卧臥 牵牽 择擇 绥綏 满滿 谬謬
内內 况況 务務 区區 协協 单單 参參 叙敘 叠疊 圆圓 宫宮 宽寬 岚嵐 峦巒 护護 术術
检檢 横橫 浏瀏 浑渾 渐漸 滚滾 烟煙 献獻 码碼 称稱 竖豎 级級 纸紙 细細 绢絹 绿綠
缩縮 耸聳 计計 订訂 训訓 议議 诂詁 诜詵 谦謙 谨謹 谱譜 辑輯 钥鑰 链鏈 键鍵 鹊鵲

颐頤 办辦 壶壺 镜鏡 湿濕 厌厭 强強 约約 寿壽 弯彎 损損 猪豬 祸禍 谐諧 卖賣 状狀 颗顆 纷紛 担擔
绳繩 宾賓 阔闊 缓緩 鳅鰍 猎獵 稳穩 绕繞 灾災 凉涼 摇搖 搁擱 皲皸 驰馳 轴軸 绪緒 泪淚 径徑 脐臍 胆膽 禀稟
挡擋 鸠鳩 吴吳 旷曠 拦攔 抢搶 组組 枢樞 医醫 诵誦 锤錘 荣榮 壳殼 冻凍 猫貓 扬揚 茎莖 潜潛 晓曉 夹夾
篱籬 溃潰 栋棟 凤鳳 纪紀 撄攖 伟偉 饰飾 洼窪 肤膚 聋聾 怅悵 浆漿 肿腫 辽遼 夺奪 军軍 绵綿 缠纏 缄緘 愤憤
腾騰 惫憊 晋晉 诡詭 鳞鱗 减減 饲飼 诺諾 莹瑩 纣紂 抚撫 荤葷 迈邁 灶竈 阖闔 婴嬰 粪糞 烂爛 渗滲 嘘噓 净淨
禅禪 槛檻 恋戀 惭慚 誉譽 瓮甕 继繼 访訪 搅攪 咙嚨 昼晝 聂聶 讴謳 赘贅 疮瘡 堕墮 测測 颓頹 跃躍 驭馭 浇澆
鹪鷦 鹩鷯 银銀 败敗 窜竄 抟摶 厅廳 枪槍 苍蒼 贬貶 飘飄 缀綴 纠糾 滞滯 钉釘 惯慣 锯鋸 竞競 脍膾 鸱鴟 鸦鴉
嫱嬙 挟挾 蕴蘊 箫簫 钧鈞 栖棲 骊驪 浓濃 骤驟 壮壯 轧軋 衔銜 挤擠 驻駐 纽紐 诋詆 奖獎 恳懇 诈詐 闹鬧
颠顛 扑撲 辕轅 剥剝 驷駟 荆荊 桩樁 斩斬 翘翹 胁脅 诏詔 诲誨 谪謫 葱蔥 拢攏 阕闋 谅諒 诟詬 涤滌 账賬 摄攝
徕徠 镣鐐 铐銬 禄祿 钱錢 闵閔 瘿癭 咏詠 输輸 躯軀 诫誡 钝鈍 闷悶 兑兌 揽攬 赢贏 颛顓 顼頊 蹒蹣 镆鏌 铘鋣
脓膿 颡顙 敌敵 挛攣 蚕蠶 疖癤 卢盧 筹籌 颁頒 拥擁 绩績 鲵鯢 浊濁
`.trim().split(/\s+/u).map((pair) => {
  const chars = [...pair];
  if (chars.length !== 2) throw new Error(`简繁字对格式错误：${pair}`);
  return chars;
});

/**
 * 「一简对多繁」字表：这些简体字对应多个繁体字，正确形式取决于词义/语境，
 * 逐字替换必然在部分语境下出错，故一律不转换（保持原字）。
 * 参考通行的简繁一对多字表，并针对先秦文献补入 于/后/与/万 等。
 */
const AMBIGUOUS = new Set([
  // 经典一简对多繁
  "干", "发", "复", "历", "只", "台", "云", "后", "系", "余",
  "谷", "划", "尽", "荐", "卷", "蒙", "面", "苏", "团", "叶",
  "佣", "摆", "别", "卜", "布", "采", "冲", "丑", "出", "厨",
  "当", "党", "淀", "吊", "迭", "斗", "恶", "范", "坊", "分",
  "峰", "柜", "汇", "伙", "获", "几", "家", "价", "克", "困",
  "腊", "累", "厘", "里", "帘", "了", "霉", "弥", "蔑", "千",
  "秋", "曲", "舍", "折", "征", "志", "制", "钟", "朱", "注",
  "郁", "借", "尸", "松", "咸", "纤", "须", "凶", "痒", "签",
  "胜", "种", "重", "难", "确", "并", "摊", "泄", "扎", "占",
  "证", "杆", "谚", "哄", "咨", "刨",
  // 先秦文献中本就并存、不应合并的字
  "于",  // 于/於 在传世文本中并存且有别，且语料出现 2000+ 次
  "与",  // 与/與：「与」亦为古字
  "万",  // 万/萬：「万」为古已有之的异体
  "尔",  // 尔/爾
  "无",  // 无/無：《庄子》两形并见
  "气",  // 气/氣
  "众",  // 众/眾
  "处",  // 处/處
  "号",  // 号/號
  "礼",  // 礼/禮
]);

const kept = [];
const droppedIdentity = [];
const droppedAmbiguous = [];
const seen = new Set();

for (const [simp, trad] of pairs) {
  if (seen.has(simp)) throw new Error(`重复的简体字：${simp}`);
  seen.add(simp);
  if (simp === trad) {
    droppedIdentity.push(simp);
  } else if (AMBIGUOUS.has(simp)) {
    droppedAmbiguous.push(`${simp}→${trad}`);
  } else {
    kept.push([simp, trad]);
  }
}

// 反向唯一性检查：若两个简体字映射到同一繁体字，繁→简回转会产生歧义
const byTrad = new Map();
for (const [s, t] of kept) {
  if (!byTrad.has(t)) byTrad.set(t, []);
  byTrad.get(t).push(s);
}
const collisions = [...byTrad.entries()].filter(([, v]) => v.length > 1);
if (collisions.length) {
  throw new Error(`繁体字不能唯一还原：${collisions.map(([t]) => t).join("、")}`);
}

const lines = [];
lines.push("/**");
lines.push(" * 简 → 繁 字符映射（安全子集）。");
lines.push(" *");
lines.push(" * 由 scripts/gen-trad-map.mjs 生成，请勿手改；改规则请改生成器。");
lines.push(" *");
lines.push(" * ⚠️ 只收录**一简对一繁**的无歧义字。");
lines.push(" * 「一简对多繁」的字（如 千/韆、面/麵、只/隻、发/發、历/曆、后/後、于/於）");
lines.push(" * 一律不转换 —— 逐字替换会在部分语境下产生讹字，例如");
lines.push(" * 「不知其几千里也」曾被转成「几韆里」。古籍站的文本正确性优先于覆盖率。");
lines.push(" *");
lines.push(` * 收录 ${kept.length} 组；剔除歧义字 ${droppedAmbiguous.length} 组、恒等项 ${droppedIdentity.length} 组。`);
lines.push(" */");
lines.push("export const TRAD_MAP: Readonly<Record<string, string>> = Object.freeze({");
for (let i = 0; i < kept.length; i += 8) {
  const chunk = kept.slice(i, i + 8).map(([s, t]) => `"${s}": "${t}",`).join(" ");
  lines.push("  " + chunk);
}
lines.push("});");
lines.push("");
lines.push("/** 繁 → 简 反向映射（由上表唯一反转而来） */");
lines.push("export const SIMP_MAP: Readonly<Record<string, string>> = Object.freeze(");
lines.push("  Object.fromEntries(Object.entries(TRAD_MAP).map(([s, t]) => [t, s]))");
lines.push(");");
lines.push("");
lines.push("/** 不做转换的一简对多繁字（供测试断言与文档引用） */");
lines.push("export const AMBIGUOUS_EXCLUDED: readonly string[] = Object.freeze([");
lines.push("  " + [...AMBIGUOUS].map((c) => `"${c}"`).join(", "));
lines.push("]);");
lines.push("");

writeFileSync(join(ROOT, "src", "data", "trad-map.ts"), lines.join("\n"), "utf8");

console.log(`原表 ${pairs.length} 组（去重后 ${seen.size}）`);
console.log(`  保留         : ${kept.length}`);
console.log(`  剔除·歧义字  : ${droppedAmbiguous.length}`);
console.log(`     ${droppedAmbiguous.slice(0, 24).join("  ")}${droppedAmbiguous.length > 24 ? " …" : ""}`);
console.log(`  剔除·恒等项  : ${droppedIdentity.length}  (${droppedIdentity.slice(0, 20).join("")}${droppedIdentity.length > 20 ? "…" : ""})`);
console.log(`\n已写出 src/data/trad-map.ts`);
