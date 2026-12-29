import { useState } from "react";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { MentionTextarea } from "./MentionTextarea.tsx";

const PEOPLE = ["Casey Example", "Namey McFakerson", "Testy Placeholder"].map((name, index) => ({
  id: String(index),
  name,
  face: null,
}));

const ISSUES = [
  { number: 42, title: "Replace the pump", href: "/issues?issue=42" },
  { number: 7, title: "Paint the lobby", href: "/issues?issue=7" },
];

const Field = ({ start = "" }: { start?: string }) => {
  const [value, setValue] = useState(start);

  return (
    <MentionTextarea
      aria-label="Words"
      people={PEOPLE}
      issues={ISSUES}
      value={value}
      onChange={setValue}
    />
  );
};

const field = page.getByRole("textbox", { name: "Words" });
const options = page.getByRole("option");

it("writes the picked name where it was typed, and goes on from there", async () => {
  renderInBrowser(<Field start="Ask  about it" />);
  await field.click();
  document.querySelector("textarea")?.setSelectionRange(4, 4);
  await userEvent.keyboard("@");
  await expect.poll(() => options.elements().length).toBe(3);
  await userEvent.keyboard("{ArrowDown}{Enter}now ");

  await expect.element(field).toHaveValue("Ask @Namey McFakerson now about it");
  await expect.poll(() => options.elements().length).toBe(0);
});

it("narrows to what's typed, and picks with a press", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("@test");
  await expect.poll(() => options.elements().length).toBe(1);
  await options.click();

  await expect.element(field).toHaveValue("@Testy Placeholder ");
  await expect.element(field).toHaveFocus();
});

it("leaves Enter to the text once Esc closes the list, or when nobody matches", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("@ca");
  await expect.poll(() => options.elements().length).toBe(1);
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => options.elements().length).toBe(0);
  await userEvent.keyboard("{Enter}@5pm{Enter}");

  await expect.element(field).toHaveValue("@ca\n@5pm\n");
});

it("offers issues after a #, by title or number, and leaves a unit's number alone", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("Like #lob");
  await expect.element(options).toHaveTextContent("Paint the lobby#7");
  await userEvent.keyboard("{Enter}and #4");
  await expect.element(options).toHaveTextContent("Replace the pump#42");
  await userEvent.keyboard("{Enter}at #12-03{Enter}");

  await expect.element(field).toHaveValue("Like #7 and #42 at #12-03\n");
});

it("offers issues later in a sentence that tags someone", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("Ask @Words about #lob{Enter}");

  await expect.element(field).toHaveValue("Ask @Words about #7 ");
});
