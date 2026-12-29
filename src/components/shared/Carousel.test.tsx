import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { __setEmblaSlideCount } from "@/test/mockEmblaCarousel";
import { Carousel } from "./Carousel";

// See mockEmblaCarousel.ts: jsdom can't run Embla's real layout math, this fake tracks a
// plain index instead.
vi.mock("embla-carousel-react", () => import("@/test/mockEmblaCarousel"));

const t = getDictionary("en");
const items = ["Alpha", "Bravo", "Charlie"];

function renderCarousel(startIndex?: number) {
  __setEmblaSlideCount(items.length);
  return render(
    <Carousel
      items={items}
      getKey={(item) => item}
      startIndex={startIndex}
      ariaLabel="Test carousel"
      t={t}
      renderItem={(item, isFocused) => (
        <div data-testid={`item-${item}`}>
          {item} — {isFocused ? "focused" : "unfocused"}
        </div>
      )}
    />,
  );
}

describe("Carousel", () => {
  beforeEach(() => __setEmblaSlideCount(items.length));

  it("renders every item, not just the focused one", () => {
    renderCarousel();

    for (const item of items) {
      expect(screen.getByTestId(`item-${item}`)).toBeInTheDocument();
    }
  });

  it("focuses startIndex initially, defaulting to the first item", () => {
    renderCarousel(1);

    expect(screen.getByTestId("item-Bravo")).toHaveTextContent("focused");
    expect(screen.getByTestId("item-Alpha")).toHaveTextContent("unfocused");
    expect(screen.getByTestId("item-Charlie")).toHaveTextContent("unfocused");
  });

  it("moves focus with next/previous, neither ever disabled with 2+ items", async () => {
    const user = userEvent.setup();
    renderCarousel(0);

    expect(screen.getByLabelText(t.carousel.previous)).not.toBeDisabled();
    expect(screen.getByLabelText(t.carousel.next)).not.toBeDisabled();

    await user.click(screen.getByLabelText(t.carousel.next));
    expect(screen.getByTestId("item-Bravo")).toHaveTextContent("focused");

    await user.click(screen.getByLabelText(t.carousel.next));
    expect(screen.getByTestId("item-Charlie")).toHaveTextContent("focused");
    expect(screen.getByLabelText(t.carousel.next)).not.toBeDisabled();

    await user.click(screen.getByLabelText(t.carousel.previous));
    expect(screen.getByTestId("item-Bravo")).toHaveTextContent("focused");
  });

  it("loops: next from the last item wraps to the first, previous from the first wraps to the last", async () => {
    const user = userEvent.setup();
    renderCarousel(0);

    await user.click(screen.getByLabelText(t.carousel.previous));
    expect(screen.getByTestId("item-Charlie")).toHaveTextContent("focused");

    await user.click(screen.getByLabelText(t.carousel.next));
    expect(screen.getByTestId("item-Alpha")).toHaveTextContent("focused");
  });

  it.each([2, 3, 5])("goes around with %i items, whether or not Embla can loop them", async (count) => {
    const user = userEvent.setup();
    const some = ["A", "B", "C", "D", "E"].slice(0, count);
    __setEmblaSlideCount(count);
    render(
      <Carousel
        items={some}
        getKey={(item) => item}
        ariaLabel="Test carousel"
        t={t}
        renderItem={(item, isFocused) => <div data-testid={`item-${item}`}>{isFocused ? "focused" : "aside"}</div>}
      />,
    );

    for (const item of [...some.slice(1), some[0]]) {
      await user.click(screen.getByLabelText(t.carousel.next));
      expect(screen.getByTestId(`item-${item}`)).toHaveTextContent("focused");
    }
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByTestId(`item-${some[count - 1]}`)).toHaveTextContent("focused");
  });

  it("clicking a non-focused item brings it into focus", async () => {
    const user = userEvent.setup();
    renderCarousel(0);

    await user.click(screen.getByTestId("item-Charlie"));

    expect(screen.getByTestId("item-Charlie")).toHaveTextContent("focused");
    expect(screen.getByTestId("item-Alpha")).toHaveTextContent("unfocused");
  });

  it("doesn't take letting go of a drag for a click on the card dragged away", () => {
    renderCarousel(0);
    const charlie = screen.getByTestId("item-Charlie");

    fireEvent.pointerDown(charlie, { clientX: 300 });
    fireEvent.click(charlie, { clientX: 120, detail: 1 });
    expect(charlie).toHaveTextContent("unfocused");

    fireEvent.pointerDown(charlie, { clientX: 300 });
    fireEvent.click(charlie, { clientX: 304, detail: 1 });
    expect(charlie).toHaveTextContent("Charlie — focused");
  });

  it("the arrow keys move it, except while typing: there they belong to the text", async () => {
    const user = userEvent.setup();
    renderCarousel(0);
    render(<input aria-label="search" defaultValue="zoro" />);

    await user.click(screen.getByLabelText("search"));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByTestId("item-Alpha")).toHaveTextContent("— focused");

    await user.click(document.body);
    await user.keyboard("{ArrowRight}");
    expect(screen.getByTestId("item-Bravo")).toHaveTextContent("— focused");
  });

  it("recomposes when the item list changes (e.g. a search filter), resetting to the first item", () => {
    const { rerender } = renderCarousel(2); // starts focused on Charlie
    expect(screen.getByTestId("item-Charlie")).toHaveTextContent("focused");

    // Simulates a search filter above this component narrowing the list — Embla measures
    // its slide DOM once on init and won't notice a shorter list on its own without the
    // reInit this exercises (Carousel.tsx's itemsKey effect).
    __setEmblaSlideCount(1);
    rerender(
      <Carousel
        items={["Bravo"]}
        getKey={(item) => item}
        ariaLabel="Test carousel"
        t={t}
        renderItem={(item, isFocused) => (
          <div data-testid={`item-${item}`}>
            {item} — {isFocused ? "focused" : "unfocused"}
          </div>
        )}
      />,
    );

    expect(screen.getByTestId("item-Bravo")).toHaveTextContent("focused");
    expect(screen.queryByTestId("item-Charlie")).not.toBeInTheDocument();
  });

  it("with a single item, both buttons stay disabled", () => {
    __setEmblaSlideCount(1);
    render(
      <Carousel
        items={["Solo"]}
        getKey={(item) => item}
        ariaLabel="Test carousel"
        t={t}
        renderItem={(item, isFocused) => <div>{item}: {String(isFocused)}</div>}
      />,
    );

    expect(screen.getByLabelText(t.carousel.previous)).toBeDisabled();
    expect(screen.getByLabelText(t.carousel.next)).toBeDisabled();
  });
});
