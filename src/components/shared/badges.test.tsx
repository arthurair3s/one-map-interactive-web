import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import type { CharacterStatus } from "@/types/wiki";
import { Bounty } from "./Bounty";
import { StatusBadge } from "./StatusBadge";

it("a bounty is written the way each language writes numbers", () => {
  const { rerender } = render(<Bounty value={30_000_000} locale="pt" />);
  expect(screen.getByText("฿ 30.000.000")).toBeInTheDocument();

  rerender(<Bounty value={30_000_000} locale="en" />);
  expect(screen.getByText("฿ 30,000,000")).toBeInTheDocument();
});

it("nobody without a bounty gets one, but a bounty of 0 is still a bounty", () => {
  const { container, rerender } = render(<Bounty value={null} locale="pt" />);
  expect(container).toBeEmptyDOMElement();

  rerender(<Bounty value={0} locale="pt" />);
  expect(screen.getByText("฿ 0")).toBeInTheDocument();
});

// The same badge goes on Nami and on Zoro, and nothing in the data says which word would agree.
it.each(["Alive", "Deceased", "Unknown", "Imprisoned"] as CharacterStatus[])("in Portuguese, %s suits anyone", (status) => {
  const { container } = render(<StatusBadge status={status} t={getDictionary("pt")} />);

  expect(container.textContent).not.toMatch(/^(Viv|Mort|Pres|Desconhecid)[oa]$/);
});
