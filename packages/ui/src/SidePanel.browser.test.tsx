import { expect, it, onTestFinished } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "./browser-testing.tsx";
import { SidePanel, SidePanelReader, SidePanelTop } from "./SidePanel.tsx";

it("moves everything above a document out of sight on a phone, and back on the way up", async () => {
  const { scroller, title, bar, firstLine } = await drawReader(390);
  const barBottom = bar().bottom;

  // The document starts right under the bar, and moves only as far as it's scrolled.
  expect(firstLine().top).toBeCloseTo(barBottom + 10, 0);
  await scrollTo(scroller, 40);
  expect(bar().bottom).toBeCloseTo(barBottom - 40, 0);
  expect(firstLine().top).toBeCloseTo(barBottom - 30, 0);

  await scrollTo(scroller, 900);
  expect(title().bottom).toBeLessThanOrEqual(0);
  expect(bar().bottom).toBeCloseTo(0, 0);

  await scrollTo(scroller, 700);
  expect(bar().bottom).toBeCloseTo(barBottom, 0);
});

it("brings it back for a keyboard", async () => {
  const { scroller, bar } = await drawReader(390);
  const barBottom = bar().bottom;

  await scrollTo(scroller, 900);
  page.getByRole("button", { name: "Zoom in" }).element().focus({ preventScroll: true });
  expect(bar().bottom).toBeCloseTo(barBottom, 0);
});

it("stays put when zooming moves the document", async () => {
  const { scroller, bar, line } = await drawReader(390);
  const barBottom = bar().bottom;

  await scrollTo(scroller, 900);
  await scrollTo(scroller, 600);
  line.style.height = "6000px";
  await scrollTo(scroller, 1200);
  expect(bar().bottom).toBeCloseTo(barBottom, 0);

  await scrollTo(scroller, 1240);
  expect(bar().bottom).toBeCloseTo(barBottom - 40, 0);
});

it("keeps it in place beside the page on a wide window", async () => {
  const { scroller, bar } = await drawReader(1200);
  const barBottom = bar().bottom;

  await scrollTo(scroller, 900);
  expect(bar().bottom).toBeCloseTo(barBottom, 0);
  expect(scroller.getBoundingClientRect().top).toBeCloseTo(barBottom, 0);
});

const drawReader = async (width: number) => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  await page.viewport(width, 800);
  onTestFinished(async () => await page.viewport(before.width, before.height));

  renderInBrowser(
    <SidePanel title="Lift contract" onClose={() => {}}>
      <SidePanelTop>Tags</SidePanelTop>
      <SidePanelReader bar={<button type="button">Zoom in</button>}>
        <p style={{ height: 3000, margin: 0 }}>First line</p>
      </SidePanelReader>
    </SidePanel>,
  );

  await expect.element(page.getByText("First line")).toBeVisible();

  const line = page.getByText("First line").element();
  const scroller = line.parentElement;
  const barElement = page.getByRole("button", { name: "Zoom in" }).element().parentElement;

  if (!(line instanceof HTMLElement) || !scroller || !barElement) {
    throw new Error("The reader isn't drawn");
  }

  // The panel slides in from the side.
  await expect.poll(() => scroller.getBoundingClientRect().right).toBeLessThanOrEqual(width);

  return {
    line,
    scroller,
    title: () =>
      page.getByRole("heading", { name: "Lift contract" }).element().getBoundingClientRect(),
    bar: () => barElement.getBoundingClientRect(),
    firstLine: () => line.getBoundingClientRect(),
  };
};

const scrollTo = async (scroller: HTMLElement, top: number) => {
  const scrolled = new Promise((resolve) => {
    scroller.addEventListener("scroll", resolve, { once: true });
  });

  scroller.scrollTop = top;
  await scrolled;
};
