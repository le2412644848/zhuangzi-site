import { join } from "node:path";
import { runInNewContext } from "node:vm";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { buildLandscapeScript, currentLandscape, LANDSCAPE_KEY, landscapeChoice, landscapeIds, landscapes } from "@/lib/landscapes";

describe("首页四时山水", () => {
  it("跨季首屏、收藏原景、无存储权限与水合后的选画一致", () => {
    const script = buildLandscapeScript();
    for (const month of [0, 2, 5, 8, 11]) {
      const date = new Date(2026, month, 1);
      for (const value of [...landscapeIds, "broken", null]) {
        const documentElement = { dataset: { landscape: "" } };
        runInNewContext(script, {
          Date: class { getMonth() { return month; } },
          document: { documentElement },
          localStorage: { getItem: (key: string) => {
            if (value === null) throw new Error("no storage");
            return key === LANDSCAPE_KEY ? value : null;
          } },
        });
        expect(documentElement.dataset.landscape).toBe(currentLandscape(landscapeChoice(value), date));
      }
    }
    expect(Array.from({ length: 12 }, (_, m) => landscapes[currentLandscape("auto", new Date(2026, m, 1))].label).join(""))
      .toBe("冬冬春春春夏夏夏秋秋秋冬");
  });

  it("昼夜两种尺寸均有实图，画心尺寸与拖动画框一致，夏珪长卷保留全幅", async () => {
    const ink = join(process.cwd(), "public", "ink");
    for (const id of landscapeIds) {
      const art = landscapes[id];
      const source = id === "xishan" ? "xishan.webp" : `seasons/${id}-scroll.avif`;
      const { width, height } = await sharp(join(ink, source)).metadata();
      expect([width, height], id).toEqual([art.width, art.height]);
      if (id === "xishan") {
        expect(width).toBe(14400);
        continue;
      }
      for (const variant of ["", "-night"]) {
        const file = join(ink, "seasons", `${id}${variant}`);
        const large = await sharp(`${file}.avif`).metadata();
        const small = await sharp(`${file}-small.avif`).metadata();
        expect(large.width).toBeGreaterThan(small.width);
        expect(small.width).toBeGreaterThanOrEqual(640);
      }
    }
  });
});
