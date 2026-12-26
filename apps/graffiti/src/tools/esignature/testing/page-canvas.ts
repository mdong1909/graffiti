import { mouse } from "@graffiti/testing/mouse";
import Konva from "konva";
import { expect } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

/**
 * Reads and clicks a drawn document's first page in a browser test. Its fields are shapes on a canvas, so they
 * have no elements to look for.
 */

type Point = { x: number; y: number };

const getStage = () => Konva.stages.find((stage) => stage.id() === "page-1");

/**
 * Waits for the page and its canvas, once the PDF has loaded. Konva draws what the pointer can hit a frame after
 * it adds a field, and a pointer that moves once before then misses it.
 */
export const waitForPage = async () => {
  await expect.poll(isPageReady, { timeout: 10_000 }).toBe(true);
};

const isPageReady = () => {
  const stage = getStage();

  if (!stage) {
    return false;
  }

  const box = stage.findOne<Konva.Rect>(".field-rect")?.getClientRect({ skipStroke: true });

  return (
    !box || stage.getIntersection({ x: box.x + box.width / 2, y: box.y + box.height / 2 }) !== null
  );
};

export const countFields = () => getStage()?.find(".field-group").length ?? 0;

/** Which boxes the fields are drawn as. A field drawn again has a new one. */
export const readDrawnBoxes = () =>
  (getStage()?.find<Konva.Rect>(".field-rect") ?? [])
    .map(({ _id }) => _id)
    .toSorted((a, b) => a - b);

const getTransformer = () => getStage()?.findOne<Konva.Transformer>("Transformer");

export const countSelected = () => getTransformer()?.nodes().length ?? 0;

/** Where a point on the page is in the window. */
export const onPage = ({ x, y }: Point): Point => {
  const box = getPageBox();

  return { x: box.x + x, y: box.y + y };
};

export const getPageBox = () => {
  const stage = getStage();

  if (!stage) {
    throw new Error("The page isn't drawn");
  }

  return stage.container().getBoundingClientRect();
};

/** Clicks a point in the window. */
export const clickAt = async ({ x, y }: Point) => {
  await mouse.move(x, y);
  await mouse.down();
  await mouse.up();
};

export const clickPage = async (point: Point) => await clickAt(onPage(point));

export const shiftClickPage = async (point: Point) => {
  await userEvent.keyboard("{Shift>}");
  await clickPage(point);
  await userEvent.keyboard("{/Shift}");
};

/** Drags between two points in the window. */
export const drag = async (from: Point, to: Point) => {
  await mouse.move(from.x, from.y);
  await mouse.down();
  await mouse.move(to.x, to.y, { steps: 5 });
  await mouse.up();
};

/** Where one of the selection's handles is in the window, such as `bottom-right`. */
export const getHandle = (name: string): Point => {
  const handle = getStage()?.findOne(`.${name}`);

  if (!handle) {
    throw new Error(`The selection has no ${name} handle`);
  }

  const rect = handle.getClientRect();

  return onPage({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
};

const getField = (fieldId: string) => {
  const field = getStage()?.findOne<Konva.Group>(`#${fieldId}`);

  if (!field) {
    throw new Error(`Field ${fieldId} isn't drawn`);
  }

  return field;
};

const toCentre = ({ x, y, width, height }: DOMRectInit) =>
  onPage({ x: (x ?? 0) + (width ?? 0) / 2, y: (y ?? 0) + (height ?? 0) / 2 });

/** The middle of a field's box, in the window. */
export const getFieldCentre = (fieldId: string) =>
  toCentre(getFieldRect(fieldId).getClientRect({ skipStroke: true }));

/** The middle of every field's box, in the window. The editor names a field's shape by an id of its own. */
export const getFieldCentres = () =>
  (getStage()?.find<Konva.Rect>(".field-rect") ?? []).map((rect) =>
    toCentre(rect.getClientRect({ skipStroke: true })),
  );

export const clickField = async (fieldId: string) => await clickAt(getFieldCentre(fieldId));

/** The text a field shows: what was filled in, else its label. */
export const readFieldText = (fieldId: string) =>
  getStage()?.findOne<Konva.Text>(`#${fieldId}-text`)?.text() ?? null;

const getFieldRect = (fieldId: string) => {
  const rect = getField(fieldId).findOne<Konva.Rect>(".field-rect");

  if (!rect) {
    throw new Error(`Field ${fieldId} has no box`);
  }

  return rect;
};

/** How a field's box is drawn. A field drawn again has a new box, with another `drawnAs`. */
export const readFieldBox = (fieldId: string) => {
  const rect = getFieldRect(fieldId);

  return {
    drawnAs: rect._id,
    fill: rect.fill(),
    stroke: rect.stroke(),
    isVisible: rect.visible(),
    hoverListeners: getField(fieldId).eventListeners.mouseenter?.length ?? 0,
  };
};

/** The square of one of a checkbox field's options, in the window. */
export const getCheckbox = (fieldId: string, option: number) => {
  const square = getField(fieldId).findOne(`#checkbox-square-${option}`);

  if (!square) {
    throw new Error(`Field ${fieldId} has no option ${option}`);
  }

  const { x, y, width, height } = square.getClientRect({ skipStroke: true });
  const start = onPage({ x, y });

  return new DOMRect(start.x, start.y, width, height);
};

export const tick = async (fieldId: string, option: number) => {
  const { x, y, width, height } = getCheckbox(fieldId, option);

  await clickAt({ x: x + width / 2, y: y + height / 2 });
};

export const isTicked = (fieldId: string, option: number) =>
  getField(fieldId).findOne(`#checkbox-checkmark-${option}`)?.visible() ?? false;

/** The box around the selected fields, in the window. */
export const getSelectionBox = () => {
  const rects = (getTransformer()?.nodes() ?? []).map((node) =>
    node.getClientRect({ skipStroke: true, skipShadow: true }),
  );

  const start = onPage({
    x: Math.min(...rects.map(({ x }) => x)),
    y: Math.min(...rects.map(({ y }) => y)),
  });
  const end = onPage({
    x: Math.max(...rects.map(({ x, width }) => x + width)),
    y: Math.max(...rects.map(({ y, height }) => y + height)),
  });

  return new DOMRect(start.x, start.y, end.x - start.x, end.y - start.y);
};
