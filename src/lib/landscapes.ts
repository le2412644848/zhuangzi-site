export const LANDSCAPE_KEY = "zhuangzi-landscape";

export const landscapes = {
  spring: {
    label: "春", title: "游春图", author: "传展子虔", period: "隋", museum: "故宫博物院",
    catalog: "https://www.dpm.org.cn/vr/stone-moat/wyd_3.html",
    medium: "绢本设色", file: "展子虔-游春图.jpg", width: 1365, height: 699,
    alt: "青绿山间有一座小桥。行人沿岸踏青，湖上有一艘游船。",
  },
  summer: {
    label: "夏", title: "夏山图", author: "传屈鼎", period: "北宋", museum: "大都会艺术博物馆",
    catalog: "https://www.metmuseum.org/art/collection/search/39915",
    medium: "绢本设色", file: "Summer_Mountains.jpg", width: 2240, height: 883,
    alt: "水岸渐远，层峦叠起，山道上的行人走向林中的寺院。",
  },
  autumn: {
    label: "秋", title: "鹊华秋色图", author: "赵孟頫", period: "元", museum: "台北故宫博物院",
    catalog: "https://digitalarchive.npm.gov.tw/Collection/Detail/909?dep=P",
    medium: "纸本设色", file: "Autumn_Colors_on_the_Qiao_and_Hua_Mountains_(cropped).jpg", width: 2240, height: 682,
    alt: "左边是浑圆的鹊山，右边是尖耸的华不注山，村舍散落在水泽与秋林之间。",
  },
  winter: {
    label: "冬", title: "渔村小雪图", author: "王诜", period: "北宋", museum: "故宫博物院",
    catalog: "https://www.dpm.org.cn/collection/paint/234606.html",
    medium: "绢本设色", file: "王诜渔村小雪图卷.png", width: 3650, height: 740,
    alt: "雪后层岩露白，松枝探出山崖，溪岸间可见渔舟与行人。",
  },
  xishan: {
    label: "原景", title: "溪山清远图", author: "夏珪", period: "南宋", museum: "台北故宫博物院",
    catalog: "https://digitalarchive.npm.gov.tw/Painting/Content?pid=30&Dept=P",
    medium: "纸本水墨", file: "溪山清远图.jpg", width: 14400, height: 749,
    alt: "江岸松林与峭壁相接，舟帆、村舍、小桥隐现于烟岚之间。",
  },
} as const;

export type Landscape = keyof typeof landscapes;
export type LandscapeChoice = Landscape | "auto";
export const landscapeIds = Object.keys(landscapes) as Landscape[];

// 按读者所在地的公历月份，不取地理位置，也不把构建机器的日期写进静态页。
const calendar: Landscape[] = [
  "winter", "winter", "spring", "spring", "spring", "summer",
  "summer", "summer", "autumn", "autumn", "autumn", "winter",
];

export function landscapeChoice(value: string | null): LandscapeChoice {
  return landscapeIds.find((id) => id === value) ?? "auto";
}

export function currentLandscape(choice: LandscapeChoice, date: Date): Landscape {
  return choice === "auto" ? calendar[date.getMonth()]! : choice;
}

// 仅首页直出，先于画面节点执行。避免等到水合才换图，下载两次首屏山水。
export function buildLandscapeScript() {
  return `(function(){var p;try{p=localStorage.getItem(${JSON.stringify(LANDSCAPE_KEY)})}catch{}document.documentElement.dataset.landscape=${JSON.stringify(landscapeIds)}.includes(p)?p:${JSON.stringify(calendar)}[new Date().getMonth()]})()`;
}
