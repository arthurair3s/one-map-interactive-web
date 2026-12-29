import { expect, it } from "vitest";
import { modalAt } from "./modalRoute";

it("tells which screen an address opens", () => {
  expect(modalAt("/pt")).toBeNull();
  expect(modalAt("/pt/islands")).toBeNull();
  expect(modalAt("/pt/islands/loguetown")).toEqual({ island: "loguetown", characters: false, character: undefined });
  expect(modalAt("/en/islands/loguetown/characters/")).toEqual({ island: "loguetown", characters: true, character: undefined });
  expect(modalAt("/en/islands/loguetown/characters/zoro")).toEqual({ island: "loguetown", characters: true, character: "zoro" });
});
