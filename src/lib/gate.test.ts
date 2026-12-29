import { expect, it } from "vitest";

// On purpose, and only for a few minutes: to see that a commit that fails its tests doesn't go online.
it("fails", () => {
  expect("this version").toBe("held back");
});
