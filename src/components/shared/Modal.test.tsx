import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IslandInStory } from "@/hooks/useIslandInStory";
import { getDictionary } from "@/i18n/dictionary";
import { I18nProvider } from "@/i18n/I18nProvider";
import { getCharacterDetails } from "@/services/wikiService";
import { Modal, ModalContent, ModalTitle } from "./Modal";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const t = getDictionary("en");
const wrap = (children: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider locale="en" t={t}>{children}</I18nProvider>
    </QueryClientProvider>,
  );

describe("Modal", () => {
  beforeEach(() => replace.mockClear());

  const open = (children: React.ReactNode = <p>content</p>) =>
    wrap(
      <Modal label="Zoro" path={[{ label: "Shells Town", href: "/en/islands/shells-town?arc=1" }, { label: "Zoro" }]} closeHref="/en?arc=1">
        {children}
      </Modal>,
    );

  it("takes the focus when it opens, on the button that closes it", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Zoro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.modal.close })).toHaveFocus();
  });

  it("the path links to every screen above, and just names this one", () => {
    open();
    expect(screen.getByRole("link", { name: "Shells Town" })).toHaveAttribute("href", "/en/islands/shells-town?arc=1");
    expect(screen.queryByRole("link", { name: "Zoro" })).not.toBeInTheDocument();
  });

  it("X, Esc and a press outside all go straight to the map", async () => {
    const user = userEvent.setup();
    open();
    const scrim = screen.getByRole("dialog").parentElement!;

    await user.click(screen.getByRole("button", { name: t.modal.close }));
    await user.keyboard("{Escape}");
    fireEvent.mouseDown(scrim);

    expect(replace.mock.calls).toEqual([["/en?arc=1"], ["/en?arc=1"], ["/en?arc=1"]]);
  });

  it("a press inside closes nothing, not even if it's let go outside", () => {
    open();
    fireEvent.mouseDown(screen.getByText("content"));
    fireEvent.mouseUp(screen.getByRole("dialog").parentElement!);

    expect(replace).not.toHaveBeenCalled();
  });

  it("Esc closes an open search first, and only then the modal", async () => {
    const user = userEvent.setup();
    open(<ModalTitle search={{ value: "", onChange: () => {}, label: "Search" }}>Characters</ModalTitle>);
    await user.click(screen.getByRole("button", { name: "Search" }));

    await user.keyboard("{Escape}");
    expect(replace).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(replace).toHaveBeenCalledOnce();
  });
});

describe("ModalContent", () => {
  const place = (status: IslandInStory["status"]) => ({ status }) as IslandInStory;

  function Character({ status = "ready" }: { status?: IslandInStory["status"] }) {
    const details = useQuery({ queryKey: ["zoro"], queryFn: () => getCharacterDetails("zoro", 1, "en"), enabled: status === "ready" });
    return (
      <ModalContent place={place(status)} details={details} loading="Loading…" notFound="Nobody here.">
        {({ name }) => <p>{name}</p>}
      </ModalContent>
    );
  }

  const answer = (status: number, body: object = {}) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("shows the content when it comes", async () => {
    answer(200, { name: "Roronoa Zoro" });
    wrap(<Character />);

    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByText("Roronoa Zoro")).toBeInTheDocument();
  });

  it("says there's no such thing only when that's what the API said", async () => {
    answer(404);
    wrap(<Character />);

    expect(await screen.findByText("Nobody here.")).toBeInTheDocument();
  });

  // "Island not found", with the API down, sent the reader away from an island that exists.
  it("says so when the API is out of reach, and tries again when asked", async () => {
    answer(503);
    wrap(<Character />);
    expect(await screen.findByText(t.map.error)).toBeInTheDocument();
    expect(screen.queryByText("Nobody here.")).not.toBeInTheDocument();

    answer(200, { name: "Roronoa Zoro" });
    await userEvent.click(screen.getByRole("button", { name: t.map.retry }));
    expect(await screen.findByText("Roronoa Zoro")).toBeInTheDocument();
  });

  it.each([["missing", "Nobody here."], ["failed", t.map.error], ["loading", "Loading…"]] as const)(
    "with its island %s, the content isn't asked for, and it says why",
    (status, message) => {
      wrap(<Character status={status} />);
      expect(screen.getByText(message)).toBeInTheDocument();
    },
  );
});
