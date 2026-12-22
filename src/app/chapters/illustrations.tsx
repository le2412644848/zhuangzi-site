import type { Chapter } from "@/lib/chapters";
import { locateText } from "@/lib/reading-text";

// 题句逐字取自本站原文；用引句找段落，避免分节调整后仍跳到旧节号。
const scenes: Record<string, [excerpt: string, description: string]> = {
  逍遥游: ["怒而飞，其翼若垂天之云", "大鹏展翼，越过云海与群峰"],
  齐物论: ["昔者庄周梦为胡蝶", "三只彩蝶翩飞于疏梅之间"],
  养生主: ["臣之所好者道也，进乎技矣", "庖丁与牛相对而立"],
  人间世: ["至于曲辕，见栎社树", "曲辕道旁，栎社树浓荫如盖"],
  德充符: ["使日夜无郤而与物为春", "春梅初绽，晴空飞鸟掠过枝头"],
  大宗师: ["不如相忘于江湖", "一青一赤两尾鱼在水草间游向远方"],
  应帝王: ["中央之帝为浑沌", "七点环列，墨圈中云山隐现"],
  骈拇: ["长者不为有余，短者不为不足", "水边一凫一鹤，长短各适其性"],
  马蹄: ["蹄可以践霜雪，毛可以御风寒", "风雪中的黑马扬蹄而奔"],
  胠箧: ["必摄缄縢、固扃鐍", "木箧缚绳上锁，朱缨垂落"],
  在宥: ["渊默而雷声", "山间雷雨，一道闪电穿过暮云"],
  天地: ["象罔得之", "赤水之上，玄珠映出涟漪"],
  天道: ["轮扁斫轮于堂下", "木轮旁斜倚木椎，地上散落木屑"],
  天运: ["日月其争于所乎", "日月并悬于远山上空"],
  刻意: ["淡然无极而众美从之", "清池双荷，一蝶临风"],
  缮性: ["四时得节，万物不伤", "时序流转，花叶随风飘落"],
  秋水: ["秋水时至，百川灌河", "红叶映江，群帆顺流入海"],
  至乐: ["庄子则方箕踞鼓盆而歌", "庄子席地而坐，击盆而歌"],
  达生: ["见痀偻者承蜩，犹掇之也", "竹竿伸向树梢的鸣蝉"],
  山木: ["庄子行于山中，见大木", "庄子置身青山密林，仰望大木"],
  田子方: ["可矣，是真画者也", "毛笔饱蘸浓墨，笔端浮现山水"],
  知北游: ["天地有大美而不言", "远行人独立于群峰之下"],
  庚桑楚: ["居三年，畏垒大壤", "畏垒山下，村舍前稻穗低垂"],
  徐无鬼: ["适遇牧马童子，问涂焉", "旷野中，牧童和两匹马"],
  则阳: ["有国于蜗之左角者", "一只蜗牛沿带露的叶片缓缓爬行"],
  外物: ["蹲乎会稽，投竿东海", "任公子投竿海上，大鱼跃出白浪"],
  寓言: ["始卒若环，莫得其伦", "墨环中，一叶小舟迎着旭日"],
  让王: ["上漏下湿，匡坐而弦歌", "雨中草庐，圆窗透出灯火"],
  盗跖: ["与麋鹿共处", "疏林薄雾，两鹿相依"],
  说剑: ["臣有三剑，唯王所用", "三剑并列，朱色剑穗临风"],
  渔父: ["待水波定，不闻拏音而后敢乘", "烟水间，渔父乘舟而去"],
  列御寇: ["以日月为连璧，星辰为珠玑", "日月如连璧，星辰洒落群山"],
  天下: ["惠施多方，其书五车", "群山前铺开一卷竹简"],
};

export function ChapterPainting({ order, alt = "", background = false }: { order: number; alt?: string; background?: boolean }) {
  // 静态块只渲染原生标签，目录和篇首复用同一张按需加载的本地图。
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="chapter-painting" width="720" height="405" alt={alt}
      fetchPriority={background ? "low" : undefined} loading={background ? "eager" : "lazy"}
      src={`/ink/chapters/${String(order).padStart(2, "0")}.avif`} />
  );
}

// 题句在两种文本中字词不同，须取各自底文，不改写正文迁就题句。
const fullScenes: Record<string, string> = {
  人间世: "至乎曲辕，见栎社树",
  天道: "轮扁斲轮于堂下",
  刻意: "澹然无极，而众美从之",
  让王: "上漏下湿，匡坐而弦",
  渔父: "待水波定，不闻挐音，而后敢乘",
};

type SceneChapter = Pick<Chapter, "title" | "order"> & { passages: { id: string; original: string }[] };

export function sceneTarget(chapter: SceneChapter, full = false) {
  const scene = scenes[chapter.title];
  if (!scene) throw new Error(`缺少篇首画：${chapter.title}`);
  const excerpt = (full && fullScenes[chapter.title]) || scene[0];
  for (const [index, passage] of chapter.passages.entries()) {
    const range = locateText(passage.original, excerpt);
    if (range) {
      return { id: passage.id, index, description: scene[1], text: passage.original.slice(...range) };
    }
  }
  throw new Error(`篇首题句未找到：${chapter.title} · ${excerpt}`);
}

export function SceneLink({ chapter, full }: { chapter: SceneChapter; full?: boolean }) {
  const { id, index, description, text } = sceneTarget(chapter, full);
  return (
    <a className="scene-link no-print" href={`#passage-${id}`}>
      <ChapterPainting order={chapter.order} alt={description} />
      <span className="scene-caption">
        <q>{text}</q>
        <span>第{index + 1}{full ? "段" : "节"} <span aria-hidden="true">↓</span></span>
      </span>
    </a>
  );
}
