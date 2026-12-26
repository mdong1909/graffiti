import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import type { TCheckboxFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { mouse } from "@graffiti/testing/mouse";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { makeGate } from "../testing/browser-page";
import { drawSigningPage } from "../testing/draw-signing-page";
import {
  clickField,
  drag,
  getCheckbox,
  getFieldCentre,
  getPageBox,
  isTicked,
  readFieldBox,
  readFieldText,
  tick,
} from "../testing/page-canvas";

it("offers every way of signing", async () => {
  await drawSigningPage([SIGNATURE]);
  await page.getByTestId("signature-pad-dialog-button").click();

  for (const name of ["Type", "Upload", "Draw"]) {
    await expect.element(page.getByRole("tab", { name })).toBeVisible();
  }
});

describe("ticking a checkbox field", () => {
  // Konva only counts a click whose press and release land on one shape, and a tick is drawn over its box.
  it.each([
    { name: "check mark", mark: undefined, onMark: { x: 7, y: 11 } },
    { name: "X", mark: "x" as const, onMark: { x: 8, y: 8 } },
  ])("unticks when pressed on its $name and released beside it", async ({ mark, onMark }) => {
    await drawSigningPage([checkbox("boxes", { mark })]);

    const box = getCheckbox("boxes", 0);
    const at = (point: { x: number; y: number }) => ({
      x: box.x + (point.x / 16) * box.width,
      y: box.y + (point.y / 16) * box.height,
    });

    await tick("boxes", 0);
    await expect.poll(() => isTicked("boxes", 0)).toBe(true);

    await drag(at(onMark), at({ x: 8, y: 2 }));
    await expect.poll(() => isTicked("boxes", 0)).toBe(false);
  });

  it("keeps ticks made while an earlier one is being saved", async () => {
    const save = makeGate();
    const { readSaved } = await drawSigningPage([checkbox("boxes")], {
      beforeSave: async () => await save.opened,
    });

    await tick("boxes", 0);
    await tick("boxes", 1);
    await tick("boxes", 2);
    await tick("boxes", 1);
    save.open();

    await expect.poll(() => readSaved("boxes")).toBe("[0,2]");
    await expect.poll(() => isTicked("boxes", 1)).toBe(false);
    expect(isTicked("boxes", 2)).toBe(true);
  });

  it("completes only once a tick is saved", async () => {
    const save = makeGate();
    let isHeld = false;

    const { countCompletions, readSaved, saves } = await drawSigningPage([checkbox("boxes")], {
      beforeSave: async () => {
        if (isHeld) {
          await save.opened;
        }
      },
    });

    await tick("boxes", 0);
    await expect.poll(() => saves.length).toBe(1);

    isHeld = true;
    await tick("boxes", 1);
    await complete();
    await expect
      .element(completeDialog().getByRole("button", { name: "Sign document" }))
      .toBeDisabled();
    expect(countCompletions()).toBe(0);

    save.open();
    await expect.poll(countCompletions).toBe(1);
    expect(readSaved("boxes")).toBe("[0,1]");
  });

  it("doesn't complete when a tick couldn't be saved", async () => {
    const save = makeGate();
    const { countCompletions } = await drawSigningPage([checkbox("boxes", { required: false })], {
      beforeSave: async () => {
        await save.opened;
        throw new Error("Offline");
      },
    });

    await tick("boxes", 0);
    await complete();
    save.open();

    await expect.element(page.getByText(/^Some of what you filled in wasn/)).toBeVisible();
    expect(countCompletions()).toBe(0);
  });
});

describe("the count of fields left", () => {
  it("follows each checkbox's rule, which Next Field explains", async () => {
    await drawSigningPage([
      SIGNATURE,
      checkbox("required", { validationRule: "Select at least", validationLength: 2 }),
      checkbox(
        "optional",
        { required: false, validationRule: "Select exactly", validationLength: 1 },
        { positionY: "45" },
      ),
    ]);

    // An optional one doesn't count until it's touched.
    await expectFieldsLeft("2 Fields Remaining");

    await typeSignature("Jane Signer");
    await clickField("signature");
    await expect.poll(() => readFieldText("signature")).toBe("Jane Signer");
    await expectFieldsLeft("1 Field Remaining");

    await clickField("signature");
    await expect.poll(() => readFieldText("signature")).toBe("Signature");
    await expectFieldsLeft("2 Fields Remaining");

    await clickField("signature");
    await expectFieldsLeft("1 Field Remaining");

    await tick("required", 0);
    await expect.poll(() => isTicked("required", 0)).toBe(true);
    await expectFieldsLeft("1 Field Remaining");
    expect(completeButton().query()).toBeNull();
    await goToNextField();
    await expect.element(page.getByText("Select at least 2 options")).toBeVisible();

    await tick("required", 1);
    await expectFieldsLeft("0 Fields Remaining");
    await expect.element(completeButton()).toBeVisible();

    await tick("optional", 0);
    await tick("optional", 1);
    await expectFieldsLeft("1 Field Remaining");
    await goToNextField();
    await expect.element(page.getByText("Select exactly 1 option")).toBeVisible();

    await tick("optional", 1);
    await expectFieldsLeft("0 Fields Remaining");
  });
});

describe("the tint of a field under the pointer", () => {
  it("survives the field being drawn again, which leaves the others alone", async () => {
    await drawSigningPage([SIGNATURE, checkbox("a"), checkbox("b", {}, { positionY: "45" })]);

    const resting = readFieldBox("a");

    await hoverField("a");
    await expect.poll(() => readFieldBox("a").fill).not.toBe(resting.fill);

    await tick("a", 0);
    await expect.poll(() => readFieldBox("a").drawnAs).not.toBe(resting.drawnAs);

    const drawnAgain = readFieldBox("a");

    expect(drawnAgain.fill).not.toBe(resting.fill);
    expect(drawnAgain.hoverListeners).toBe(1);

    await hoverField("b");
    await expect.poll(() => readFieldBox("a").fill).toBe(resting.fill);

    // With what's left pointed out, every field has a reason to be drawn again.
    await goToNextField();
    await expect.element(page.getByText("Click to insert field")).toBeVisible();

    const other = readFieldBox("b");

    await tick("a", 1);
    await expect.poll(() => isTicked("a", 1)).toBe(true);
    expect(readFieldBox("a").drawnAs).not.toBe(drawnAgain.drawnAs);
    expect(readFieldBox("b").drawnAs).toBe(other.drawnAs);
  });

  it("is off when the sender's CSS colours the fields", async () => {
    const style = document.createElement("style");

    style.textContent = ".field--FieldRootContainer { border: 2px solid rgb(255, 0, 0); }";
    document.head.insertAdjacentElement("beforeend", style);
    onTestFinished(() => {
      style.remove();
    });

    await drawSigningPage([SIGNATURE, checkbox("a")]);

    const resting = readFieldBox("a");

    expect(resting.stroke).toBe("rgb(255, 0, 0)");
    expect(resting.hoverListeners).toBe(0);

    await hoverField("a");
    expect(readFieldBox("a").fill).toBe(resting.fill);
  });
});

it("leaves the date to be filled in on completing, and doesn't wait for it", async () => {
  const { countCompletions, saves } = await drawSigningPage([DATE]);

  expect(readFieldText("date")).toBe("Date (auto)");
  await expectFieldsLeft("0 Fields Remaining");

  await clickField("date");
  await complete();
  await expect.poll(countCompletions).toBe(1);
  expect(saves).toEqual([]);
});

describe("filling in a text field", () => {
  it("opens on release, ready to type over what's there", async () => {
    await drawSigningPage([SIGNATURE, TEXT]);

    const centre = getFieldCentre("text");

    // The dialog would open during the press, so there is nothing to wait for.
    await drag(centre, { x: centre.x, y: centre.y + 100 });
    expect(page.getByRole("dialog").query()).toBeNull();

    await clickField("text");
    await expect.element(textInput()).toHaveFocus();
    await textInput().fill("First");
    await dialogButton("Enter").click();
    await expect.poll(() => readFieldText("text")).toBe("First");

    await clickField("text");
    await expect.element(textInput()).toHaveValue("First");
    await expect.element(textInput()).toHaveFocus();
    await userEvent.keyboard("!");
    await expect.element(textInput()).toHaveValue("!");
  });

  it("changes and removes what was filled in, and saves only what changed", async () => {
    const { readSaved, saves } = await drawSigningPage([SIGNATURE, TEXT]);

    await clickField("text");
    await textInput().fill("First");
    await dialogButton("Enter").click();
    await expect.poll(() => readFieldText("text")).toBe("First");

    await clickField("text");
    await textInput().fill("Second");
    await dialogButton("Save").click();
    await expect.poll(() => readFieldText("text")).toBe("Second");

    await clickField("text");
    await expect.element(textInput()).toHaveValue("Second");
    await dialogButton("Save").click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await clickField("text");
    await dialogButton("Remove").click();
    await expect.poll(() => readFieldText("text")).toBe("Text");

    await clickField("text");
    await expect.element(textInput()).toHaveValue("");
    await textInput().fill("Third");
    await dialogButton("Enter").click();
    await expect.poll(() => readFieldText("text")).toBe("Third");

    await clickField("text");
    await textInput().fill("");
    await dialogButton("Save").click();
    await expect.poll(() => readFieldText("text")).toBe("Text");

    expect(readSaved("text")).toBe("");
    expect(saves.map(({ fieldValue }) => fieldValue.value)).toEqual([
      "First",
      "Second",
      null,
      "Third",
      null,
    ]);
  });
});

describe("moving on once a field is filled in", () => {
  it("brings the next field into view and points at it", async () => {
    await useViewport(1000, 500);
    await drawSigningPage([
      TEXT,
      { ...SIGNATURE, positionY: "75" },
      { ...SIGNATURE, id: "last", positionY: "90" },
    ]);
    expect(readLowField().top).toBeGreaterThan(window.innerHeight);

    await clickField("text");
    await textInput().fill("First");
    await dialogButton("Enter").click();

    await expect.element(page.getByText("Click to insert field")).toBeVisible();
    await expect.poll(() => readLowField().bottom).toBeLessThan(window.innerHeight);
    expect(readLowField().top).toBeGreaterThan(documentTop());
  });

  it("stays put while a checkbox field has room for another tick", async () => {
    await useViewport(1000, 500);
    await drawSigningPage([
      checkbox("boxes", {}, { positionY: "5" }),
      { ...SIGNATURE, positionY: "75" },
    ]);

    const { top } = getPageBox();

    await tick("boxes", 0);
    await expect.poll(() => isTicked("boxes", 0)).toBe(true);
    await wait(200);
    expect(getPageBox().top).toBe(top);

    await tick("boxes", 1);
    await tick("boxes", 2);
    await expect.poll(() => readLowField().bottom).toBeLessThan(window.innerHeight);
  });
});

describe("the signing page's layout", () => {
  it("brings a field from behind a phone's bottom bar into view", async () => {
    await useViewport(390, 500);
    await drawSigningPage([{ ...SIGNATURE, positionX: "5", positionY: "75" }]);

    const bar = page.elementLocator(document.querySelector("[data-signing-viewport-overlay]")!);
    const barTop = () => bar.element().getBoundingClientRect().top;
    expect(readLowField().bottom).toBeGreaterThan(barTop());

    await bar.getByRole("button", { name: "Next Field" }).click();

    // In the middle of what the header and the bar leave visible.
    await expect
      .poll(() => {
        const { top, bottom } = readLowField();

        return Math.abs((top + bottom) / 2 - (documentTop() + barTop()) / 2);
      })
      .toBeLessThan(2);
  });

  it("keeps the zoom buttons centred on the document as the sidebar closes and opens", async () => {
    await drawSigningPage([SIGNATURE]);

    const widthWithSidebar = readCentres().width;

    expect(readCentres().toolbar).toBeCloseTo(readCentres().document, 0);

    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect.poll(() => readCentres().width).toBeGreaterThan(widthWithSidebar + 100);
    await expectCentred();

    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect.poll(() => readCentres().width).toBeLessThan(widthWithSidebar + 1);
    await expectCentred();
  });
});

const SIGNATURE = {
  id: "signature",
  type: FieldType.SIGNATURE,
  positionX: "60",
  positionY: "5",
};

const DATE = {
  id: "date",
  type: FieldType.DATE,
  positionX: "5",
  positionY: "5",
  fieldMeta: { type: "date" as const },
};

const TEXT = {
  id: "text",
  type: FieldType.TEXT,
  positionX: "5",
  positionY: "20",
  fieldMeta: { type: "text" as const },
};

const checkbox = (
  id: string,
  meta: Partial<TCheckboxFieldMeta> = {},
  field: Partial<Field> = {},
) => ({
  id,
  type: FieldType.CHECKBOX,
  positionX: "10",
  positionY: "20",
  width: "40",
  height: "15",
  fieldMeta: {
    type: "checkbox" as const,
    required: true,
    direction: "vertical" as const,
    values: ["A", "B", "C"].map((value, index) => ({ id: index + 1, value })),
    ...meta,
  },
  ...field,
});

const completeButton = () =>
  page.getByRole("button", { name: "Review and sign", exact: true }).first();
const nextFieldButton = () => page.getByRole("button", { name: "Next Field", exact: true }).first();

/** Next Field scrolls to the field 50 ms after it's pressed, and a click aimed before then would miss. */
const goToNextField = async () => {
  await nextFieldButton().click();
  await wait(100);

  let top: number | undefined;

  while (top !== getPageBox().top) {
    top = getPageBox().top;
    await wait(50);
  }
};

const wait = async (ms: number) =>
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const completeDialog = () => page.getByRole("dialog", { name: "Review and sign" });
const textInput = () => page.getByRole("dialog").getByRole("textbox");
const dialogButton = (name: string) => page.getByRole("dialog").getByRole("button", { name });

const complete = async () => {
  await completeButton().click();
  await completeDialog().getByRole("button", { name: "Sign document" }).click();
};

const typeSignature = async (signature: string) => {
  await page.getByTestId("signature-pad-dialog-button").click();
  await page.getByRole("tab", { name: "Type" }).click();
  await page.getByTestId("signature-pad-type-input").fill(signature);
  await dialogButton("Next").click();
};

const hoverField = async (fieldId: string) => {
  const { x, y } = getFieldCentre(fieldId);

  await mouse.move(x, y);
};

const expectFieldsLeft = async (text: string) => {
  await expect.element(page.getByText(text, { exact: true }).first()).toBeVisible();
};

const useViewport = async (width: number, height: number) => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(width, height);
};

const documentTop = () =>
  document.querySelector(".embed--DocumentContainer")!.getBoundingClientRect().top;

/** Where a field from 75% to 80% down the page is in the window. */
const readLowField = () => {
  const box = getPageBox();

  return { top: box.y + box.height * 0.75, bottom: box.y + box.height * 0.8 };
};

const readCentres = () => {
  const toolbar = page.getByTitle("Zoom out").element().parentElement?.getBoundingClientRect();
  const container = document.querySelector(".embed--DocumentContainer")?.getBoundingClientRect();

  if (!toolbar || !container) {
    throw new Error("The document isn't drawn");
  }

  return {
    toolbar: toolbar.left + toolbar.width / 2,
    document: container.left + container.width / 2,
    width: container.width,
  };
};

const expectCentred = async () => {
  await expect.poll(() => Math.abs(readCentres().toolbar - readCentres().document)).toBeLessThan(1);
};
