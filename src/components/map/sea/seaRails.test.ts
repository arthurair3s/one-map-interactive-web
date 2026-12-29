import { describe, expect, it } from "vitest";
import { CAR_GAP, seaCircuit, trainAt } from "./seaRails";

const circuit = seaCircuit();
const STEP = 0.25;
/** Over two rounds. */
const runs = Array.from({ length: 3200 }, (_, i) => trainAt(i * STEP, circuit));
/** How far it moves each step, along the line: positive is forwards. */
const moves = runs.slice(1).map(({ head }, i) => {
  const gone = head - runs[i].head;
  return gone < -circuit.length / 2 ? gone + circuit.length : gone;
});

describe("sea train", () => {
  it("never goes backwards, and never jumps", () => {
    expect(Math.min(...moves)).toBeGreaterThanOrEqual(-1e-6);
    expect(Math.max(...moves)).toBeLessThan(18 * STEP);
  });

  it("stands at every platform, with the coaches in front of it", () => {
    const { stops, length } = circuit;
    const resting = runs.filter(({ speed }) => speed === 0).map(({ head }) => (head - 2 * CAR_GAP + length) % length);

    expect(stops).toHaveLength(6);
    for (const stop of stops) expect(resting.filter((middle) => Math.abs(middle - stop) < 0.01).length * STEP).toBeGreaterThan(8);
  });

  it("only lets the ramps down while it stands still", () => {
    expect(runs.filter(({ speed, open }) => speed > 0 && open > 0)).toEqual([]);
    expect(Math.max(...runs.map(({ open }) => open))).toBe(1);
  });

  it("gains and loses speed little by little", () => {
    const changes = runs.slice(1).map(({ speed }, i) => Math.abs(speed - runs[i].speed));
    expect(Math.max(...changes)).toBeLessThan(0.05);
  });

  it("only takes curves that the coaches can follow", () => {
    const steps = Math.ceil(circuit.length / CAR_GAP);
    const headings = Array.from({ length: steps }, (_, i) => circuit.path.getTangentAt(i / steps));
    const turns = headings.map((heading, i) => heading.angleTo(headings[(i + 1) % steps]));
    expect((Math.max(...turns) * 180) / Math.PI).toBeLessThan(40);
  });
});
