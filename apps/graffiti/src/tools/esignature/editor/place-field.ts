import type { PercentageBox, Rect } from "@graffiti/shared/utils/geometry.ts";
import { toPercentageBox } from "@graffiti/shared/utils/geometry.ts";

const FULL_PAGE_WIDTH = 800;
const FULL_SIZE = { width: 90, height: 30 };
/** On a phone's narrow page, still big enough to read and to touch. */
const SMALLEST_SIZE = { width: 64, height: 22 };

/** How big a new field is on screen, keeping its share of the page when that's zoomed. */
export const getNewFieldSize = (pageWidth: number) => {
  const scale = pageWidth / FULL_PAGE_WIDTH;

  return {
    width: Math.max(FULL_SIZE.width * scale, SMALLEST_SIZE.width),
    height: Math.max(FULL_SIZE.height * scale, SMALLEST_SIZE.height),
  };
};

/** Where a field goes on its page when it's put down around a point on screen. */
export const getNewFieldBox = (page: Rect, point: { x: number; y: number }): PercentageBox => {
  const size = getNewFieldSize(page.width);

  return toPercentageBox(
    {
      x: point.x - page.x - size.width / 2,
      y: point.y - page.y - size.height / 2,
      ...size,
    },
    page,
  );
};

/**
 * Where a field goes when no pointer says: the middle of the page nearest `y` across, and as near `y` as the page
 * allows. The middle of the window can be below a short page, or between two.
 */
export const findPlaceNear = (pages: ReadonlyArray<Rect>, y: number) => {
  const places = pages.map((page, pageIndex) => {
    const inset = getNewFieldSize(page.width).height / 2;

    return {
      pageIndex,
      point: {
        x: page.x + page.width / 2,
        y: Math.min(Math.max(y, page.y + inset), page.y + page.height - inset),
      },
    };
  });

  return places.toSorted((a, b) => Math.abs(a.point.y - y) - Math.abs(b.point.y - y))[0] ?? null;
};
