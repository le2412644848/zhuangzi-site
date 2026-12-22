"use client";

import Link from "next/link";

import { setDesk, useDesk } from "@/lib/use-desk";

export default function DeskPick({ passageId, reader = false, range }: {
  passageId: string; reader?: boolean; range?: [number, number] | null;
}) {
  const { ids, ranges } = useDesk();
  const picked = ids.includes(passageId);
  if (!picked && ids.length === 3) {
    return <Link className="desk-pick" href="/desk/" prefetch={false}>案满 · 换段</Link>;
  }
  return (
    <>
      <button type="button" className="desk-pick" aria-pressed={picked}
        title={picked ? "从对读台移去这一段" : "把这一段放上对读台"}
        onClick={() => setDesk(picked ? ids.filter((id) => id !== passageId) : [...ids, passageId],
          range ? { ...ranges, [passageId]: range } : ranges)}>
        {picked ? "移出对读" : "加入对读"}
      </button>
      {reader && picked && <Link href="/desk/" prefetch={false}>对读台 · {ids.length}</Link>}
    </>
  );
}

export function DeskTray() {
  const { ids } = useDesk();
  if (!ids.length) return null;
  return (
    <div className="desk-tray">
      <span role="status">已选 {ids.length} / 3 段{ids.length === 1 ? " · 再选一段" : ""}</span>
      <Link href="/desk/" prefetch={false}>打开对读台 →</Link>
    </div>
  );
}
