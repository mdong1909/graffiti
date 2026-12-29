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

const Field = ({
  start = "",
  issues = ISSUES,
  maxLength,
}: {
  start?: string;
  issues?: typeof ISSUES;
  maxLength?: number;
}) => {
  const [value, setValue] = useState(start);

  return (
    <>
      <MentionTextarea
        aria-label="Words"
        people={PEOPLE}
        issues={issues}
        maxLength={maxLength}
        value={value}
        onChange={setValue}
      />
      <output>{value}</output>
      <button type="button" onClick={() => setValue("")}>
        Clear
      </button>
    </>
  );
};

const field = page.getByRole("textbox", { name: "Words" });
/** What it would save. */
const readSaved = () => document.querySelector("output")?.textContent;

// Written with ~ for the spaces that don't break.
const LOBBY = "#7~Paint~the~lobby".replaceAll("~", "\u00A0");
const PUMP = "#42~Replace~the~pump".replaceAll("~", "\u00A0");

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

  await expect.element(field).toHaveValue(`Like ${LOBBY} and ${PUMP} at #12-03\n`);
  expect(readSaved()).toBe("Like #7 and #42 at #12-03\n");
});

it("offers issues later in a sentence that tags someone", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("Ask @Words about #lob{Enter}");

  await expect.element(field).toHaveValue(`Ask @Words about ${LOBBY} `);
});

const copy = async (text: string) => {
  // Copied from a field of its own, so the paste is the browser's.
  const source = document.createElement("textarea");
  source.value = text;
  document.body.append(source);
  source.select();
  await userEvent.copy();
  source.remove();
};

it("turns a pasted link to an issue into its chip, which undo takes back", async () => {
  renderInBrowser(<Field start="Like" />);
  await copy(`${window.location.origin}/issues?issue=42`);
  await field.click();
  document.querySelector("textarea")?.setSelectionRange(4, 4);
  await userEvent.paste();
  await expect.element(field).toHaveValue(`Like ${PUMP} `);
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.element(field).toHaveValue("Like");
  await userEvent.paste();
  await userEvent.keyboard("again");

  await expect.element(field).toHaveValue(`Like ${PUMP} again`);
  expect(readSaved()).toBe("Like #42 again");
});

it("pastes any other link as it is", async () => {
  renderInBrowser(<Field />);
  await copy("https://example.com/issues?issue=42");
  await field.click();
  await userEvent.paste();

  await expect.element(field).toHaveValue("https://example.com/issues?issue=42");
});

it("takes a chip as one thing to go past or delete, and draws one once its number is typed", async () => {
  renderInBrowser(<Field start="See #7" />);
  await field.click();
  await userEvent.keyboard("{End}{ArrowLeft}x {ArrowRight}y");
  await expect.element(field).toHaveValue(`See x ${LOBBY} y`);
  await userEvent.keyboard("{Backspace}{Backspace}{Backspace}#42 ok");
  await expect.element(field).toHaveValue(`See x ${PUMP} ok`);

  expect(readSaved()).toBe("See x #42 ok");
});

it("keeps what's typed over a selected chip", async () => {
  renderInBrowser(<Field start="#42" />);
  await field.click();
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}#lob");
  await expect.element(field).toHaveValue("#lob");
  await expect.element(options).toHaveTextContent("Paint the lobby#7");
});

it("offers nothing for a # or @ in a chip's own title", async () => {
  const issues = [
    { number: 42, title: "Same as #7", href: "/issues?issue=42" },
    { number: 8, title: "Ask @Casey", href: "/issues?issue=8" },
    ISSUES[1]!,
  ];

  renderInBrowser(<Field start="#8 and #42 " issues={issues} />);
  await field.click();
  await userEvent.keyboard("{End}{Backspace}{Enter}");
  await expect.poll(readSaved).toBe("#8 and #42\n");
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}#8 {Backspace}{Enter}");
  await expect.poll(readSaved).toBe("#8\n");
});

it("leaves a unit's number alone when it starts with an issue's", async () => {
  renderInBrowser(<Field />);
  await field.click();
  await userEvent.keyboard("At #7-03 ");
  await expect.element(field).toHaveValue("At #7-03 ");
});

it("counts only the number towards the longest it can be", async () => {
  renderInBrowser(<Field start="#42" maxLength={6} />);
  await field.click();
  await userEvent.keyboard("{End} abcdef");
  await expect.poll(readSaved).toBe("#42 ab");
});

it("cuts what's pasted over a chip to the longest it can be", async () => {
  renderInBrowser(<Field start="#42" maxLength={6} />);
  await copy("abcdefgh");
  await field.click();
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}");
  await userEvent.paste();
  await expect.element(field).toHaveValue("abcdef");
  expect(readSaved()).toBe("abcdef");
});

it("keeps a chip a link when the space after it is deleted", async () => {
  renderInBrowser(<Field start="#42 again" />);
  await field.click();
  await userEvent.keyboard("{Home}{ArrowRight}{Delete}");
  await expect.element(field).toHaveValue(`${PUMP} again`);
  expect(readSaved()).toBe("#42 again");
});

it("is empty once it's cleared from outside, and takes a new title", async () => {
  const { rerender } = renderInBrowser(<Field start="#7" />);

  rerender(<Field start="#7" issues={[{ ...ISSUES[1]!, title: "Tile the lobby" }]} />);
  await expect.element(field).toHaveValue("#7 Tile the lobby".replaceAll(" ", "\u00A0"));
  await page.getByRole("button", { name: "Clear" }).click();
  await expect.element(field).toHaveValue("");
});

it("tints exactly the words of each chip, on every line and once it scrolls", async () => {
  renderInBrowser(
    <div style={{ width: 220 }}>
      <Field start={"Same cause as #42 and\nthen #7 again ".repeat(8)} />
    </div>,
  );

  const area = document.querySelector("textarea")!;

  area.style.maxHeight = "90px";
  area.style.overflowY = "auto";
  area.scrollTop = 40;

  const tints = document.querySelector<HTMLElement>("[data-chip]")!.parentElement!;

  await expect.poll(() => tints.style.transform).toBe("translateY(-40px)");
  // Both wrap the same words at the same places, so they are as tall as each other.
  const style = getComputedStyle(area);
  const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);

  expect(Math.abs(tints.offsetHeight + padding - area.scrollHeight)).toBeLessThanOrEqual(1);
});
