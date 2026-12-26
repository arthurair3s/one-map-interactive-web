import { describe, expect, it } from "vitest";
import { splitName } from "./labelTexture";

describe("splitName", () => {
  it("puts the original name in parentheses on its own line", () => {
    expect(splitName("Cidade das Conchas (Shells Town)")).toEqual(["Cidade das Conchas", "(Shells Town)"]);
  });

  it("leaves any other name alone", () => {
    expect(splitName("Mt. Colubo")).toEqual(["Mt. Colubo"]);
    expect(splitName("(Birka)")).toEqual(["(Birka)"]);
  });
});
