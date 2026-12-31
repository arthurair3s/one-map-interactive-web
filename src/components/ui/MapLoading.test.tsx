import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("MapLoading", () => {
  let modelLoading: typeof import("@/components/map/modelLoading").modelLoading;
  let text: string;
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const nextFrame = () => act(() => vi.advanceTimersToNextFrame());
  const status = () => screen.getByRole("status");

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    ({ modelLoading } = await import("@/components/map/modelLoading"));
    const { MapLoading } = await import("./MapLoading");
    const { I18nProvider } = await import("@/i18n/I18nProvider");
    const t = (await import("@/i18n/dictionary")).getDictionary("en");
    text = t.map.loadingIslands;
    modelLoading.plan([{ path: "/models/here.glb", known: true, spot: null }], null);
    render(<I18nProvider locale="en" t={t}><MapLoading /></I18nProvider>);
  });
  afterEach(() => vi.useRealTimers());

  it("shows up after a moment, and leaves two frames after the first wave is over", () => {
    wait(599);
    expect(status()).toBeEmptyDOMElement();
    wait(1);
    expect(status()).toHaveTextContent(text);

    // A model that fails settles too (LayeredModel); wait two frames so WebGL finishes painting.
    act(() => modelLoading.settle("/models/here.glb"));
    expect(status()).toHaveTextContent(text);
    nextFrame();
    expect(status()).toHaveTextContent(text);
    nextFrame();
    expect(status()).toBeEmptyDOMElement();
  });

  it("never shows when the models come right away", () => {
    wait(450);
    act(() => modelLoading.settle("/models/here.glb"));
    wait(20_000);
    expect(status()).toBeEmptyDOMElement();
  });

  it("gives up after 15 seconds, for good", () => {
    wait(14_999);
    expect(status()).toHaveTextContent(text);
    wait(1);
    expect(status()).toBeEmptyDOMElement();
    wait(60_000);
    expect(status()).toBeEmptyDOMElement();
  });

  it("lets the map be dragged through it", () => {
    wait(600);
    expect(status()).toHaveClass("pointer-events-none");
  });
});
