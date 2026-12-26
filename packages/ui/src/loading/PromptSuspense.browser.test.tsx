import { use, useState } from "react";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { PromptSuspense } from "./PromptSuspense.tsx";

const Pane = ({ text }: { text: Promise<string> }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      {isOpen && (
        <PromptSuspense fallback={<p>Loading</p>}>
          <Content text={text} />
        </PromptSuspense>
      )}
    </>
  );
};

const Content = ({ text }: { text: Promise<string> }) => <p>{use(text)}</p>;

it("shows the fallback at once on a click, then the content without React's 300 ms", async () => {
  let arrive = (_text: string) => {};
  const text = new Promise<string>((resolve) => {
    arrive = resolve;
  });

  renderInBrowser(<Pane text={text} />);
  await page.getByRole("button", { name: "Open" }).click();
  await expect.element(page.getByText("Loading")).toBeVisible();

  const start = performance.now();
  arrive("History");

  while (!document.body.textContent.includes("History")) {
    await new Promise(requestAnimationFrame);
  }

  expect(performance.now() - start).toBeLessThan(150);
});
