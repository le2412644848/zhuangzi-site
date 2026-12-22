// 引句、圈点和划词共用同一按需入口。仅缓存划词组件不会备齐其他 import() 的独立脚本。
export { default } from "./SelectionPopover";
export { watchInk } from "@/lib/ink-ranges";
export { markSource } from "@/lib/mark-source";
