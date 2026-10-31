import { describe, expect, it } from "vitest";
import { pageHref, pageNumbers } from "./pagination";

describe("pageNumbers", () => {
  it("lists every page when there are few", () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the first, last and neighbours, with gaps between", () => {
    expect(pageNumbers(1, 129)).toEqual([1, 2, "gap", 129]);
    expect(pageNumbers(60, 129)).toEqual([1, "gap", 59, 60, 61, "gap", 129]);
    expect(pageNumbers(129, 129)).toEqual([1, "gap", 128, 129]);
  });

  it("fills a gap of one page with the page itself", () => {
    expect(pageNumbers(4, 9)).toEqual([1, 2, 3, 4, 5, "gap", 9]);
  });
});

describe("pageHref", () => {
  it("puts page 1 at the base path", () => {
    expect(pageHref("/themes/big-skies", 1)).toBe("/themes/big-skies");
    expect(pageHref("/themes/big-skies", 3)).toBe("/themes/big-skies/page/3");
  });
});
