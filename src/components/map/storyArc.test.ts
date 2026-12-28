import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { setArc } from "./storyArc";

function laboon() {
  const model = new THREE.Group();
  for (const name of ["twin-capes", "from7", "from23"]) {
    const piece = new THREE.Mesh();
    piece.name = name;
    model.add(piece);
  }
  const seen = () => model.children.filter((piece) => piece.visible).map((piece) => piece.name);
  return { model, seen };
}

describe("setArc", () => {
  it("holds a piece back until the arc it starts in, and keeps it from then on", () => {
    const { model, seen } = laboon();

    setArc(model, 6);
    expect(seen()).toEqual(["twin-capes"]);
    setArc(model, 7);
    expect(seen()).toEqual(["twin-capes", "from7"]);
    setArc(model, 40);
    expect(seen()).toEqual(["twin-capes", "from7", "from23"]);
  });

  it("takes it away again when the reader goes back", () => {
    const { model, seen } = laboon();

    setArc(model, 30);
    setArc(model, 1);
    expect(seen()).toEqual(["twin-capes"]);
  });
});
