import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { RouterContext, useRouter } from "@void/react";
import { Component, use, useState, useTransition } from "react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { NAVIGATED_PAGE } from "../../shared/fate-page";
import { PageWithoutServer } from "../../tools/esignature/testing/browser-page";
import { AppFatePage } from "./app-fate-page";

type Visit = {
  title: string;
  signal: AbortSignal;
  data: Promise<string>;
};

/** A page whose data comes when the test says. */
const makeVisit = (title: string) => {
  let arrive: (() => void) | undefined;
  let fail: (() => void) | undefined;

  const data = new Promise<string>((resolve, reject) => {
    arrive = () => resolve(`${title} is here`);
    fail = () => reject(new Error(`${title} failed`));
  });

  return {
    visit: { title, signal: new AbortController().signal, data },
    arrive: () => arrive?.(),
    fail: () => fail?.(),
  };
};

/** Opens a page as Void does: in a transition, with the visit's own signal. */
const Pages = ({ visits }: { visits: ReadonlyArray<Visit> }) => {
  const [shown, setShown] = useState<Visit | null>(null);
  const [, startTransition] = useTransition();

  return (
    <>
      {visits.map((visit) => (
        <button
          key={visit.title}
          type="button"
          onClick={() => startTransition(() => setShown(visit))}
        >
          Open {visit.title}
        </button>
      ))}

      {shown ? (
        <Visited key={shown.title} signal={shown.signal}>
          <AppFatePage {...NAVIGATED_PAGE} record={shown.title}>
            {() => <Content data={shown.data} />}
          </AppFatePage>
        </Visited>
      ) : (
        <p>The page before</p>
      )}
    </>
  );
};

const Visited = ({ signal, children }: { signal: AbortSignal; children: ReactNode }) => (
  <RouterContext value={{ ...useRouter(), prefetchSignal: signal }}>{children}</RouterContext>
);

const Content = ({ data }: { data: Promise<string> }) => {
  const [isReadingMore, setIsReadingMore] = useState(false);

  return (
    <button type="button" onClick={() => setIsReadingMore(true)}>
      {use(isReadingMore ? NOT_YET : data)}
    </button>
  );
};

const NOT_YET = new Promise<string>(() => {});

class FailureNote extends Component<{ children: ReactNode }, { failure: string | null }> {
  override state = { failure: null };

  static getDerivedStateFromError(error: Error) {
    return { failure: error.message };
  }

  override render() {
    return this.state.failure ? <p>{this.state.failure}</p> : this.props.children;
  }
}

const drawPages = (...visits: ReadonlyArray<Visit>) =>
  renderInBrowser(
    <PageWithoutServer>
      <FailureNote>
        <Pages visits={visits} />
      </FailureNote>
    </PageWithoutServer>,
  );

/** What was on screen in every frame until `text` was, and how long that took. */
const watchUntil = async (text: string) => {
  const start = performance.now();
  const seen = new Set<string>();

  while (!document.body.textContent.includes(text)) {
    seen.add(getScreen());
    await new Promise(requestAnimationFrame);
  }

  return { seen: [...seen], took: performance.now() - start };
};

const getScreen = () => {
  if (document.querySelector(".mantine-Loader-root")) {
    return "spinner";
  }

  return document.body.textContent.includes("The page before") ? "page before" : "nothing";
};

const open = (title: string) => page.getByRole("button", { name: `Open ${title}` }).click();
const isSpinning = () => getScreen() === "spinner";

describe("AppFatePage", () => {
  it("keeps the page before until the new one is ready, with no spinner between", async () => {
    const files = makeVisit("Files");

    drawPages(files.visit);
    await open("Files");
    setTimeout(files.arrive, 100);

    expect((await watchUntil("Files is here")).seen).toEqual(["page before"]);
  });

  it("shows a spinner when the data takes long, then the page as soon as it arrives", async () => {
    const files = makeVisit("Files");

    drawPages(files.visit);
    await open("Files");
    await expect.poll(isSpinning, { interval: 10 }).toBe(true);
    files.arrive();

    // React would hold it back until the spinner had been up for 300 ms.
    expect((await watchUntil("Files is here")).took).toBeLessThan(150);
  });

  it("opens the last page picked while an earlier one is still on its way", async () => {
    const files = makeVisit("Files");
    const map = makeVisit("Map");

    drawPages(files.visit, map.visit);
    await open("Files");
    await open("Map");
    files.arrive();
    map.arrive();

    await watchUntil("Map is here");
    expect(document.body.textContent).not.toContain("Files is here");
  });

  it("says so when the data fails while the page before is still up", async () => {
    const files = makeVisit("Files");

    drawPages(files.visit);
    await open("Files");
    setTimeout(files.fail, 100);

    expect((await watchUntil("Files failed")).seen).toEqual(["page before"]);
  });

  it("says so when the data fails under the spinner", async () => {
    const files = makeVisit("Files");

    drawPages(files.visit);
    await open("Files");
    await expect.poll(isSpinning, { interval: 10 }).toBe(true);
    files.fail();

    await expect.element(page.getByText("Files failed")).toBeVisible();
  });

  it("shows the spinner again, not the page before, when an open page has to wait", async () => {
    const files = makeVisit("Files");

    drawPages(files.visit);
    await open("Files");
    files.arrive();
    await watchUntil("Files is here");
    await page.getByRole("button", { name: "Files is here" }).click();

    await expect.poll(isSpinning).toBe(true);
  });
});
