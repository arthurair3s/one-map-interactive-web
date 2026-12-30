import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { Portrait } from "./Portrait";

const t = getDictionary("en");
const credit = { holder: "© Someone", sourceUrl: "https://example.com/original", license: "CC BY 4.0" };
const image = (container: HTMLElement) => container.querySelector("img");

describe("Portrait", () => {
  it("lazy-loads a resized thumbnail with its credit", () => {
    const { container } = render(<Portrait src="/zoro.webp" credit={credit} t={t} />);
    expect(image(container)).toHaveAttribute("loading", "lazy");
    expect(image(container)?.getAttribute("src")).toContain("/_next/image?url=%2Fzoro.webp");
    expect(screen.getByText("© Someone · CC BY 4.0")).toBeInTheDocument();
  });

  it("links to the source only when asked, since list cards are links themselves", () => {
    const { rerender } = render(<Portrait src="/zoro.webp" credit={credit} t={t} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    rerender(<Portrait src="/zoro.webp" credit={credit} linkSource t={t} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", credit.sourceUrl);
  });

  it.each(["http://example.com/original", "https://example.com/original"])("links to %s", (sourceUrl) => {
    render(<Portrait src="/zoro.webp" credit={{ ...credit, sourceUrl }} linkSource t={t} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", sourceUrl);
  });

  it.each(["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,hi", "//example.com/original", "/original", "not an address"])(
    "names the holder without a link for %j",
    (sourceUrl) => {
      const { container } = render(<Portrait src="/zoro.webp" credit={{ ...credit, sourceUrl }} linkSource t={t} />);
      expect(container.querySelector("a")).toBeNull();
      expect(screen.getByText("© Someone · CC BY 4.0")).toBeInTheDocument();
    },
  );

  it("shows the no-image area, without a credit, when there is no file", () => {
    const { container } = render(<Portrait src="" credit={credit} t={t} />);
    expect(image(container)).toBeNull();
    expect(screen.getByText(t.character.noImage)).toBeInTheDocument();
    expect(screen.queryByText(/Someone/)).not.toBeInTheDocument();
  });

  it("falls back when the file fails, and tries again for a different one", () => {
    const { container, rerender } = render(<Portrait src="/gone.webp" credit={null} t={t} />);
    fireEvent.error(image(container)!);
    expect(screen.getByText(t.character.noImage)).toBeInTheDocument();

    rerender(<Portrait src="/zoro.webp" credit={null} t={t} />);
    expect(image(container)).not.toBeNull();
  });
});
