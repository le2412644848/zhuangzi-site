import "server-only";

interface Reading {
  leaf: number;
  paragraph: number;
  phrase: string;
  prompt: string;
}

// 目录只取一个落点。全本段号、精读节号和《集释》录文锚点各自独立。
export const innerReadings: Record<string, Reading> = {
  "01-xiaoyao-you": { leaf: 5783, paragraph: 13, phrase: "不龟手", prompt: "同一张药方，怎么换了用处？" },
  "02-qiwu-lun": { leaf: 5784, paragraph: 31, phrase: "此之谓物化", prompt: "既说「物化」，为什么还说「有分」？" },
  "03-yangsheng-zhu": { leaf: 5785, paragraph: 4, phrase: "每至于族", prompt: "庖丁刀下的两处「族」" },
  "04-renjian-shi": { leaf: 5786, paragraph: 9, phrase: "敢问心斋", prompt: "颜回不饮酒，为什么还要斋？" },
  "05-dechong-fu": { leaf: 5787, paragraph: 4, phrase: "鉴于止水", prompt: "一池静水，能让谁停下来？" },
  "06-dazong-shi": { leaf: 5788, paragraph: 29, phrase: "何谓坐忘", prompt: "说完坐忘，谁要拜谁为师？" },
  "07-yingdi-wang": { leaf: 5789, paragraph: 11, phrase: "用心若镜", prompt: "镜子怎样迎送来人？" },
};

export function jishiUrl(leaf: number) {
  return `https://ancient-china-books.github.io/zhuangzijishi/OEBPS/Text/${leaf}.html`;
}
