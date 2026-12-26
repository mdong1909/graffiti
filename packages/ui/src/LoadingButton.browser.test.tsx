import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "./browser-testing.tsx";
import { LoadingButton } from "./LoadingButton.tsx";

const drawButton = (loading: boolean) => (
  <LoadingButton
    leftSection={<ArrowClockwiseIcon size={16} />}
    loading={loading}
    loadingLabel="Resending…"
    aria-label="Resend Fakey their invite"
  >
    Resend
  </LoadingButton>
);

it("keeps its words at first, then says what it's doing with the tree for its icon, then goes back", async () => {
  const { rerender } = renderInBrowser(drawButton(false));
  const button = page.getByRole("button");
  const restingWidth = button.element().getBoundingClientRect().width;

  rerender(drawButton(true));
  expect(button.element().textContent).toBe("Resend");
  expect(readIcon()).toEqual({ opacity: "1", width: 16 });
  expect(button.element().getBoundingClientRect().width).toBeCloseTo(restingWidth, 0);
  await expect.element(button).toBeDisabled();

  await expect.element(page.getByRole("button", { name: "Resending…" })).toBeVisible();
  await expect.poll(readIcon).toEqual({ opacity: "0", width: 0 });
  expect(findGapAfterTree()).toBeCloseTo(10, 0);

  rerender(drawButton(false));
  await expect
    .element(page.getByRole("button", { name: "Resend Fakey their invite" }))
    .toHaveTextContent("Resend");
  expect(readIcon()).toEqual({ opacity: "1", width: 16 });
});

it("never changes its words for an action that's done at once", async () => {
  const { rerender } = renderInBrowser(drawButton(true));

  rerender(drawButton(false));
  await new Promise((resolve) => {
    setTimeout(resolve, 400);
  });

  expect(page.getByRole("button").element().textContent).toBe("Resend");
});

const find = (selector: string) => {
  const element = document.querySelector(selector);

  if (!element) {
    throw new Error(`Nothing matches ${selector}`);
  }

  return element;
};

const readIcon = () => {
  const section = find(".mantine-Button-section");

  return {
    opacity: getComputedStyle(section).opacity,
    width: Math.round(section.getBoundingClientRect().width),
  };
};

const findGapAfterTree = () =>
  find(".mantine-Button-label").getBoundingClientRect().left -
  find(".mantine-Button-loader").getBoundingClientRect().right;
