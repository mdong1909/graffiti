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
