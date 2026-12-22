import { fables } from "@/data/fables.json";
import { searchKey } from "@/lib/reading-text";

// 典故别称供题名索引和证文检索共用，不进入字面统计。
export const allusions = new Map(fables.map((f) => [searchKey(f.name), f]));
for (const [alias, id] of Object.entries({
  梦蝶: "f009", 庄生梦蝶: "f009", 鲲鹏展翅: "f001", 井底之蛙: "f026",
  鱼之乐: "f028", 濠梁观鱼: "f028", 混沌之死: "f020", 得鱼忘筌: "f039",
  痀偻承蜩: "f033", 木与雁: "f036",
})) {
  allusions.set(searchKey(alias), fables.find((f) => f.id === id)!);
}
