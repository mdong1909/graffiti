import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { loadFractionalPdf, makeGate } from "../../testing/browser-page";
import { drawEditor } from "../../testing/draw-editor";
import { makeRecipient } from "../../testing/make-recipient";
import { chooseSigner, closeManageSigners, openManageSigners } from "../../testing/manage-signers";
import {
  clickAt,
  clickPage,
  countFields,
  countSelected,
  drag,
  getHandle,
  getPageBox,
  getSelectionBox,
  onPage,
  readDrawnBoxes,
  shiftClickPage,
} from "../../testing/page-canvas";

describe("the editor's canvas", () => {
  it("adds and takes fields out of the selection with shift", async () => {
    const { readSaved } = await drawEditor();

    await placeField("Signature", { x: 150, y: 120 });
    await placeField("Text", { x: 150, y: 260 });
    await placeField("Name", { x: 150, y: 400 });

    await clickPage({ x: 150, y: 120 });
    await expect.poll(countSelected).toBe(1);

    await shiftClickPage({ x: 150, y: 260 });
    await expect.poll(countSelected).toBe(2);

    await shiftClickPage({ x: 150, y: 120 });
    await expect.poll(countSelected).toBe(1);

    await shiftClickPage({ x: 150, y: 120 });
    await expect.poll(countSelected).toBe(2);

    await page.getByTitle("Remove").click();
    await expect.poll(countFields).toBe(1);

    const { fields } = await readSaved();
    expect(fields.map(({ type }) => type)).toEqual([FieldType.NAME]);
  });

  // A click on a shape that is replaced before the button is let go is lost.
  it("leaves the fields as drawn when the check for overlaps finds nothing new", async () => {
    await drawEditor();
    await placeField("Signature", { x: 150, y: 120 });
    await placeField("Text", { x: 150, y: 260 });
    await wait(100);

    const drawn = readDrawnBoxes();

    // The check runs 300 ms after a field last changed.
    await wait(400);
    expect(readDrawnBoxes()).toEqual(drawn);
  });

  it("puts a field on the page for the signer it was picked for, and takes it off with them", async () => {
    const { readSaved } = await drawEditor({
      recipients: [
        makeRecipient({ id: 1, name: "Ann", email: "ann@example.com" }),
        makeRecipient({ id: 2, name: "Bo", email: "bo@example.com" }),
      ],
    });

    await placeField("Signature", { x: 150, y: 140 });
    await chooseSigner("Bo");
    await placeField("Text", { x: 220, y: 240 });

    expect((await readSaved()).fields.map(({ type, recipientId }) => [type, recipientId])).toEqual([
      [FieldType.SIGNATURE, 1],
      [FieldType.TEXT, 2],
    ]);

    await openManageSigners();
    await page.getByRole("button", { name: "Remove signer 2" }).click();
    await closeManageSigners();

    await expect.poll(countFields).toBe(1);
    expect((await readSaved()).fields.map(({ type }) => type)).toEqual([FieldType.SIGNATURE]);
  });

  it("copies a field and removes one", async () => {
    const { readSaved } = await drawEditor();

    await placeField("Signature", { x: 150, y: 150 });

    await page.getByTitle("Duplicate").click();
    await expect.poll(countFields).toBe(2);
    expect((await readSaved()).fields).toHaveLength(2);

    await page.getByTitle("Remove").click();
    await expect.poll(countFields).toBe(1);
    expect((await readSaved()).fields.map(({ type }) => type)).toEqual([FieldType.SIGNATURE]);
  });

  it("changes the type of one field, or of all the selected ones", async () => {
    const { readSaved } = await drawEditor();

    await placeField("Signature", { x: 150, y: 150 });
    await placeField("Name", { x: 150, y: 250 });

    await clickPage({ x: 150, y: 150 });
    await changeType("Text");

    expect(readTypes(await readSaved())).toEqual([
      [FieldType.TEXT, "text"],
      [FieldType.NAME, "name"],
    ]);

    await drag(onPage({ x: 30, y: 90 }), onPage({ x: 300, y: 300 }));
    await expect.poll(countSelected).toBe(2);
    await changeType("Date signed Auto");

    expect(readTypes(await readSaved())).toEqual([
      [FieldType.DATE, "date"],
      [FieldType.DATE, "date"],
    ]);
  });

  // Konva moves its shapes in place, so the bar has to follow the canvas rather than React state.
  it("keeps the action bar under a field as it's resized and moved", async () => {
    await drawEditor();
    await placeField("Signature", { x: 200, y: 200 });
    await expect.poll(getBarOffset).toEqual({ below: 5, fromCentre: 0 });

    const handle = getHandle("bottom-right");
    const before = getSelectionBox();

    await dragPastBar(handle, { x: handle.x + 120, y: handle.y + 150 });
    await expect.poll(() => getSelectionBox().height).toBeGreaterThan(before.height + 50);
    await expect.poll(getBarOffset).toEqual({ below: 5, fromCentre: 0 });

    const start = onPage({ x: 200, y: 200 });

    await dragPastBar(start, { x: start.x + 60, y: start.y + 180 });
    await expect.poll(() => getSelectionBox().top).toBeGreaterThan(before.top + 100);
    await expect.poll(getBarOffset).toEqual({ below: 5, fromCentre: 0 });
  });

  it("stops a field resized past the page's edge at the edge", async () => {
    await drawEditor();
    await placeField("Signature", { x: 200, y: 200 });

    const handle = getHandle("middle-right");

    await drag(handle, { x: getPageBox().right + 40, y: handle.y });

    await expect
      .poll(() => Math.abs(getHandle("middle-right").x - getPageBox().right))
      .toBeLessThan(2);
  });

  // The handles reach a little into the field. Pressing one without dragging once counted as a click on the empty page.
  it("keeps a field selected when its handle is clicked", async () => {
    await drawEditor();
    await placeField("Signature", { x: 160, y: 160 });

    const handle = getHandle("bottom-center");

    // No move between press and release: that would start a resize, which hides the click.
    await pastBar(async () => await clickAt({ x: handle.x + 10, y: handle.y - 5 }));
    await nextDraw();
    expect(countSelected()).toBe(1);

    await clickPage({ x: 400, y: 700 });
    await expect.poll(countSelected).toBe(0);
  });

  it("selects by dragging in a browser without TouchEvent, like Safari on a Mac", async () => {
    const { TouchEvent } = window;

    onTestFinished(() => {
      window.TouchEvent = TouchEvent;
    });
    Reflect.deleteProperty(window, "TouchEvent");

    await drawEditor();
    await placeField("Signature", { x: 200, y: 200 });

    await clickPage({ x: 500, y: 400 });
    await expect.poll(countSelected).toBe(0);

    await drag(onPage({ x: 80, y: 120 }), onPage({ x: 320, y: 280 }));
    await expect.poll(countSelected).toBe(1);
  });

  // Zooming draws the page again, so the selection has to move to the new shapes.
  it("keeps a field selected through a zoom", async () => {
    await drawEditor();
    await placeField("Signature", { x: 160, y: 160 });
    await expect.poll(getBarOffset).toEqual({ below: 5, fromCentre: 0 });

    const { width } = getPageBox();

    await page.getByTitle("Zoom in").click();
    await expect.poll(() => getPageBox().width).toBeGreaterThan(width);

    await expect.poll(countSelected).toBe(1);
    await expect.poll(getBarOffset).toEqual({ below: 5, fromCentre: 0 });
  });
});

describe("placing a field", () => {
  it("drops one dragged from the panel on the page, and none beside it", async () => {
    const { readSaved } = await drawEditor();
    const button = getCentre(fieldButton("Signature").element());

    await drag(button, onPage({ x: 200, y: 200 }));
    await expect.poll(countFields).toBe(1);
    await expect.poll(countSelected).toBe(1);

    await drag(button, { x: button.x, y: button.y + 200 });

    expect((await readSaved()).fields).toHaveLength(1);
    expect(countFields()).toBe(1);
  });

  it("puts one on the page from the keyboard, and Escape puts a picked one back", async () => {
    await drawEditor();

    fieldButton("Text").element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(countFields).toBe(1);

    await fieldButton("Signature").click();
    await userEvent.keyboard("{Escape}");
    await clickPage({ x: 400, y: 120 });
    await nextDraw();

    expect(countFields()).toBe(1);
  });

  it("keeps one placed while a removed signer is being saved", async () => {
    const save = makeGate();
    const onSave = vi.fn();

    const { readSaved } = await drawEditor(
      {
        recipients: [
          makeRecipient({ id: 1, name: "Stays", email: "stays@example.com" }),
          makeRecipient({ id: 2, name: "Leaves", email: "leaves@example.com" }),
        ],
      },
      ({ setRecipients }) => ({
        setRecipients: async (request) => {
          onSave();
          await save.opened;

          return await setRecipients(request);
        },
      }),
    );

    await openManageSigners();
    await page.getByRole("button", { name: "Remove signer 2" }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => onSave.mock.calls.length).toBe(1);

    await placeField("Signature", { x: 200, y: 200 });
    save.open();

    expect((await readSaved()).fields.map(({ recipientId }) => recipientId)).toEqual([1]);
    expect(countFields()).toBe(1);
  });
});

describe("undo and redo", () => {
  it("take back a placed field and put it back, from the toolbar and the keyboard", async () => {
    const { readSaved } = await drawEditor();

    await expect.element(undoButton()).toBeDisabled();
    await expect.element(redoButton()).toBeDisabled();

    await placeField("Signature", { x: 150, y: 150 });
    const [placed] = (await readSaved()).fields;

    await undoButton().click();
    await expect.poll(countFields).toBe(0);
    expect((await readSaved()).fields).toEqual([]);
    await expect.element(undoButton()).toBeDisabled();

    await userEvent.keyboard(REDO_KEYS);
    await expect.poll(countFields).toBe(1);
    expect((await readSaved()).fields).toEqual([placed]);

    await userEvent.keyboard(UNDO_KEYS);
    await expect.poll(countFields).toBe(0);

    // A new change leaves nothing to redo.
    await placeField("Text", { x: 150, y: 260 });
    await expect.element(redoButton()).toBeDisabled();
  });

  it("put a field back where it was, at its size, and as the type it was", async () => {
    const { readSaved } = await drawEditor();

    await placeField("Signature", { x: 200, y: 200 });
    const placed = (await readSaved()).fields;
    const placedBox = getSelectionBox();

    const start = onPage({ x: 200, y: 200 });
    await drag(start, { x: start.x + 60, y: start.y + 180 });

    const handle = getHandle("bottom-right");
    await dragPastBar(handle, { x: handle.x + 90, y: handle.y + 60 });
    await expect.poll(() => getSelectionBox().height).toBeGreaterThan(placedBox.height + 20);

    await changeType("Text");
    const changed = (await readSaved()).fields;
    expect(changed.map(({ type }) => type)).toEqual([FieldType.TEXT]);

    await userEvent.keyboard(UNDO_KEYS);
    await userEvent.keyboard(UNDO_KEYS);
    await userEvent.keyboard(UNDO_KEYS);

    expect((await readSaved()).fields).toEqual(placed);
    await expect.poll(() => Math.abs(getSelectionBox().top - placedBox.top)).toBeLessThan(1);
    await expect.poll(() => Math.abs(getSelectionBox().height - placedBox.height)).toBeLessThan(1);

    await userEvent.keyboard(REDO_KEYS);
    await userEvent.keyboard(REDO_KEYS);
    await userEvent.keyboard(REDO_KEYS);

    expect((await readSaved()).fields).toEqual(changed);
  });

  it("move several fields back in one step", async () => {
    const { readSaved } = await drawEditor();

    await placeField("Signature", { x: 150, y: 150 });
    await placeField("Name", { x: 150, y: 250 });
    const placed = (await readSaved()).fields;

    await drag(onPage({ x: 30, y: 90 }), onPage({ x: 300, y: 300 }));
    await expect.poll(countSelected).toBe(2);
    await drag(onPage({ x: 150, y: 150 }), onPage({ x: 250, y: 350 }));

    const moved = (await readSaved()).fields;
    expect(moved[0].positionY).not.toBe(placed[0].positionY);
    expect(moved[1].positionY).not.toBe(placed[1].positionY);

    await undoButton().click();
    expect((await readSaved()).fields).toEqual(placed);
  });

  it("count a click on a field's handle as no change", async () => {
    await drawEditor();
    await placeField("Signature", { x: 160, y: 160 });

    await pastBar(async () => await clickAt(getHandle("bottom-right")));
    await nextDraw();

    await undoButton().click();
    await expect.poll(countFields).toBe(0);
  });

  it("count a click on a handle as no change on a page of a fractional size", async () => {
    await drawEditor({}, undefined, undefined, loadFractionalPdf);
    await placeField("Signature", { x: 160, y: 160 });

    await pastBar(async () => await clickAt(getHandle("bottom-right")));
    await nextDraw();

    await undoButton().click();
    await expect.poll(countFields).toBe(0);
  });

  // The server refuses a field whose signer is gone, and every save after it.
  it("don't bring back the fields of a signer who was removed", async () => {
    const { readSaved } = await drawEditor({
      recipients: [
        makeRecipient({ id: 1, name: "Ann", email: "ann@example.com" }),
        makeRecipient({ id: 2, name: "Bo", email: "bo@example.com" }),
      ],
    });

    await placeField("Signature", { x: 150, y: 140 });
    await chooseSigner("Bo");
    await placeField("Text", { x: 220, y: 240 });
    await page.getByTitle("Remove").click();
    await expect.poll(countFields).toBe(1);

    await openManageSigners();
    await page.getByRole("button", { name: "Remove signer 2" }).click();
    await closeManageSigners();

    // Only placing Ann's field is left to undo.
    await undoButton().click();
    await expect.poll(countFields).toBe(0);
    await expect.element(undoButton()).toBeDisabled();

    await redoButton().click();
    await expect.poll(countFields).toBe(1);
    await expect.element(redoButton()).toBeDisabled();
    expect((await readSaved()).fields.map(({ recipientId }) => recipientId)).toEqual([1]);
  });

  it("leave the keys to a text field being typed in", async () => {
    await drawEditor();
    await placeField("Signature", { x: 150, y: 150 });

    await page.getByRole("button", { name: "Rename" }).click();
    await userEvent.keyboard(UNDO_KEYS);
    await nextDraw();

    expect(countFields()).toBe(1);
  });
});

const undoButton = () => page.getByRole("button", { name: "Undo" });
const redoButton = () => page.getByRole("button", { name: "Redo" });

const MOD = /Mac/.test(navigator.platform) ? "Meta" : "Control";
const UNDO_KEYS = `{${MOD}>}z{/${MOD}}`;
const REDO_KEYS = `{${MOD}>}y{/${MOD}}`;

const fieldButton = (name: string) => page.getByRole("button", { name, exact: true });

const wait = async (ms: number) =>
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const placeField = async (name: string, point: { x: number; y: number }) => {
  const before = countFields();

  await fieldButton(name).click();
  await clickPage(point);
  await expect.poll(countFields).toBe(before + 1);
  await expect.poll(countSelected).toBe(1);
};

const changeType = async (name: string) => {
  await page.getByTitle("Change Field Type").click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
};

const readTypes = ({ fields }: TEditorEnvelope) =>
  fields.map(({ type, fieldMeta }) => [type, fieldMeta?.type]);

const getCentre = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();

  return { x: x + width / 2, y: y + height / 2 };
};

const getBar = () => page.getByTestId("envelope-canvas-action-bar").element();

/** How far the action bar is below the selection, and off its centre. */
const getBarOffset = () => {
  const bar = getBar().getBoundingClientRect();
  const selection = getSelectionBox();

  return {
    below: Math.round(bar.top - selection.bottom),
    // Adding 0 turns -0 into 0, which `toEqual` tells apart.
    fromCentre: Math.round(getCentre(getBar()).x - (selection.left + selection.width / 2)) + 0,
  };
};

/** The bar hangs just below the field, over the handles there. */
const pastBar = async (act: () => Promise<void>) => {
  const bar = getBar();

  bar.style.pointerEvents = "none";
  await act();
  bar.style.pointerEvents = "";
};

const dragPastBar = async (...points: Parameters<typeof drag>) =>
  await pastBar(async () => await drag(...points));

const nextDraw = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
