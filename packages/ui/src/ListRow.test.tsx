// @vitest-environment happy-dom
import { MantineProvider } from "@mantine/core";
import { CopyIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Badge } from "./Badge.tsx";
import { ListRow } from "./ListRow.tsx";
import { RowPlaceContext } from "./rowPlace.ts";
import { render, screen } from "./testing-library.ts";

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
