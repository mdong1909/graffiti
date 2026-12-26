import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { IssueDueMenu } from "./IssueDueMenu.tsx";

const drawOnTouchScreen = (dueOn: string | null, label: string | null) => {
  const onChange = vi.fn();
  const matchMedia = window.matchMedia.bind(window);

  vi.stubGlobal("matchMedia", (query: string) =>
    matchMedia(query === "(pointer: coarse)" ? "all" : query),
  );
  renderInBrowser(
    <IssueDueMenu dueOn={dueOn} label={label} isOverdue={false} onChange={onChange} />,
  );

  return onChange;
};

it("puts the date input itself under a tap on a touch screen, and saves what it picks", async () => {
  const onChange = drawOnTouchScreen(null, null);
  const input = page.getByLabelText("Add a due date");

  await expect.element(input).toHaveAttribute("type", "date");

  const { left, top, width, height } = page
    .getByText("Add a due date")
    .element()
    .getBoundingClientRect();

  expect(document.elementFromPoint(left + width / 2, top + height / 2)).toBe(input.element());

  await input.fill("2027-01-20");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("2027-01-20");
});

it("removes the date when the device's picker is reset, which goes back to the value attribute", async () => {
  const onChange = drawOnTouchScreen("2027-01-20", "Jan 20, 2027");
  const input = page.getByLabelText("Due: Jan 20, 2027");

  await expect.element(input).toHaveValue("2027-01-20");
  expect((input.element() as HTMLInputElement).defaultValue).toBe("");

  await input.fill("");
  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
});
