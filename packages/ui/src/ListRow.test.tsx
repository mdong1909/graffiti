// @vitest-environment happy-dom
import { MantineProvider } from "@mantine/core";
import { CopyIcon } from "@phosphor-icons/react";
import { act } from "react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Badge } from "./Badge.tsx";
import { ListRow } from "./ListRow.tsx";
import { RowPlaceContext } from "./rowPlace.ts";
import { ShowMoreRow } from "./ShowMoreRow.tsx";
import { fireEvent, render, screen } from "./testing-library.ts";

function anchor(href: string) {
  const markup = renderToStaticMarkup(
    <MantineProvider>
      <ul>
        <ListRow href={href} title="A row" />
      </ul>
    </MantineProvider>,
  );
  return /<a [^>]*>/.exec(markup)?.[0] ?? "";
}

describe("ListRow", () => {
  it("opens another site in a new tab because of its href, with no flag", () => {
    expect(anchor("https://example.com/a")).toContain('target="_blank"');
  });

  it("opens the app's own page in place", () => {
    expect(anchor("/people/ada")).not.toContain("target=");
  });
});

function rowMarkup(row: ReactElement) {
  return renderToStaticMarkup(
    <MantineProvider>
      <ul>{row}</ul>
    </MantineProvider>,
  );
}

describe("ListRow place", () => {
  it("carries its true place in a list that draws only some of its rows", () => {
    render(
      <ul>
        <RowPlaceContext value={{ "aria-posinset": 412, "aria-setsize": 10_000 }}>
          <ListRow title="A row" />
        </RowPlaceContext>
      </ul>,
    );
    const row = screen.getByRole("listitem");
    expect([row.getAttribute("aria-posinset"), row.getAttribute("aria-setsize")]).toEqual([
      "412",
      "10000",
    ]);
  });

  it("says nothing in any other list, where the browser counts for itself", () => {
    render(
      <ul>
        <ListRow title="A row" />
      </ul>,
    );
    expect(screen.getByRole("listitem").hasAttribute("aria-posinset")).toBe(false);
  });
});

describe("ListRow start", () => {
  it("keeps a control before the row out of its link, so using it doesn't open the row", () => {
    render(
      <ul>
        <ListRow
          href="/example"
          start={<input type="checkbox" aria-label="Select A row" />}
          title="A row"
        />
      </ul>,
    );
    expect(screen.getByRole("checkbox").closest("a")).toBeNull();
    expect(screen.getByRole("link").textContent).toBe("A row");
  });

  it("centers it on any mark, a placeholder's too", () => {
    const box = <input type="checkbox" aria-label="Select A row" />;
    expect(rowMarkup(<ListRow start={box} mark={<span />} title="A row" />)).toContain(
      'data-start="mark"',
    );
    expect(rowMarkup(<ListRow start={box} title="A row" />)).toContain('data-start=""');
  });
});

describe("ListRow with only a title", () => {
  it("is one line, so its title centers on its mark", () => {
    expect(rowMarkup(<ListRow title="A row" />)).toContain("data-one-line");
    expect(rowMarkup(<ListRow title="A row" summary="Why" />)).not.toContain("data-one-line");
    expect(rowMarkup(<ListRow title="A row" extra="A quote" />)).not.toContain("data-one-line");
  });
});

describe("ShowMoreRow", () => {
  it("says how many more there are when that's known", () => {
    let shown = 0;
    render(
      <ul>
        <ShowMoreRow count={5} onShow={() => void (shown += 1)} />
        <ShowMoreRow onShow={() => {}} />
      </ul>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show 5 more" }));
    expect(shown).toBe(1);
    expect(screen.getByRole("button", { name: "Show more" })).toBeTruthy();
  });
});

describe("ShowMoreRow while more loads", () => {
  it("says so, and asks once however often it's pressed", async () => {
    const asked: Array<() => void> = [];
    render(
      <ul>
        <ShowMoreRow
          onShow={() => {
            const { promise, resolve } = Promise.withResolvers<void>();
            asked.push(resolve);
            return promise;
          }}
        />
      </ul>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    fireEvent.click(screen.getByRole("button", { name: "Loading more…" }));
    expect(asked).toHaveLength(1);
    await act(async () => asked[0]?.());
    expect(screen.getByRole("button", { name: "Show more" })).toBeTruthy();
  });

  it("says when it didn't load, and asks again when pressed", async () => {
    let asked = 0;
    render(
      <ul>
        <ShowMoreRow
          onShow={() => {
            asked += 1;
            return Promise.reject(new Error("offline"));
          }}
        />
      </ul>,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Show more" })));
    const retry = screen.getByRole("button", { name: "Couldn’t load more. Try again." });
    await act(async () => fireEvent.click(retry));
    expect(asked).toBe(2);
  });
});

describe("ListRow status", () => {
  it("draws a kind as the shared vocabulary's badge, with its words", () => {
    const markup = rowMarkup(<ListRow title="A row" status="handed" />);
    expect(markup).toContain("Handed to you");
    expect(markup).toContain("mantine-Badge-root");
  });

  it("draws unread as a red dot, not a badge", () => {
    const markup = rowMarkup(<ListRow title="A row" status="unread" />);
    expect(markup).toContain('aria-label="Unread"');
    expect(markup).not.toContain("mantine-Badge-root");
  });

  it("draws a badge of the row's own in place of a kind", () => {
    render(
      <ul>
        <ListRow title="A row" status={<Badge>Draft</Badge>} />
      </ul>,
    );
    expect(screen.getByText("Draft").closest(".mantine-Badge-root")).not.toBeNull();
  });
});

describe("ListRow actions", () => {
  it("takes no room beside the time where the pointer can right-click", () => {
    render(
      <ul>
        <ListRow
          href="/a"
          title="A row"
          time="3h"
          label="A row"
          actions={() => [{ group: "copy", label: "Copy id", icon: CopyIcon, copy: "a" }]}
        />
      </ul>,
    );
    // Laid over the row's end rather than after the time, so the time ends where a row's without
    // actions does.
    const button = screen.getByRole("button", { name: "More for A row" });
    expect(getComputedStyle(button).position).toBe("absolute");
  });
});

it("a row you click has one button, with a badge that explains itself in it", async () => {
  let clicks = 0;

  render(
    <ul>
      <ListRow
        title="Untrusted text"
        extra={<Badge tip="Levels below can’t turn it off">Required</Badge>}
        onClick={() => {
          clicks += 1;
        }}
      />
    </ul>,
  );
  const badge = screen.getByRole("button", { name: "Required" });

  expect(document.querySelectorAll("button")).toHaveLength(1);

  await act(async () => void fireEvent.click(badge));
  expect(screen.getAllByText("Levels below can’t turn it off").length).toBeGreaterThan(1);
  expect(clicks).toBe(0);
});
