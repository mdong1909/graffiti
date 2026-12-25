import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { FeedList } from "./feed-list";
import type { FeedEventRow } from "./views";

describe("FeedList", () => {
  it("loads earlier events as it's scrolled, and counts a day once all of it is in", async () => {
    let loads = 0;

    // Two pages of recent events that each get a row, then a day that takes three pages.
    const events = [
      ...Array.from({ length: 40 }, (_, index) =>
        makeEvent({ id: index, kind: "files.deleted", at: NOW - (index + 1) * HOUR }),
      ),
      ...Array.from({ length: 60 }, (_, index) =>
        makeEvent({
          id: 100 + index,
          kind: "files.uploaded",
          title: `Report ${60 - index}`,
          at: NOW - 30 * 24 * HOUR - index,
        }),
      ),
    ];

    const Feed = () => {
      const [count, setCount] = useState(PAGE_SIZE);

      return (
        <FeedList
          events={events.slice(0, count)}
          loadMore={
            count < events.length
              ? async () => {
                  loads += 1;
                  setCount(count + PAGE_SIZE);
                }
              : null
          }
        />
      );
    };

    renderInBrowser(<Feed />);

    const longDay = page.getByRole("button", { name: "60 files uploaded" });

    expect(page.getByRole("button", { name: /files uploaded/ }).query()).toBeNull();

    await expect
      .poll(() => {
        window.scrollBy(0, 2000);

        return longDay.query() !== null;
      })
      .toBe(true);
    expect(loads).toBe(4);

    await longDay.click();
    await expect.poll(() => page.getByText(/^Report \d+$/).elements().length).toBe(60);
    expect(page.getByText("Report 1", { exact: true }).elements()).toHaveLength(1);
  });
});

const PAGE_SIZE = 20;
const HOUR = 60 * 60 * 1000;
const NOW = Date.now();

const makeEvent = (
  event: Pick<FeedEventRow, "kind" | "at"> & { id: number; title?: string },
): FeedEventRow => ({
  actorName: "Ann",
  title: `Lease ${event.id}`,
  sentence: "{actor} added {target}",
  detail: null,
  href: null,
  ...event,
});
