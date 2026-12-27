import { Text } from "@mantine/core";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import type { Locator } from "vite-plus/test/browser";

import { Badge } from "../Badge.tsx";
import { renderInBrowser } from "../browser-testing.tsx";
import { FileTile, FileTileImage, FileTiles } from "./FileTile.tsx";

const COUNT = 300;
const LAST = `File ${COUNT}`;

describe("FileTiles", () => {
  it("draws a tile far down the page only once it's scrolled to, without moving what's around it", async () => {
    drawTiles();

    const last = page.getByRole("article", { name: LAST, exact: true });
    const pageHeight = document.documentElement.scrollHeight;

    await expect
      .element(page.getByRole("button", { name: "More for File 1", exact: true }))
      .toBeInTheDocument();
    expect(last.getByRole("button", { name: `More for ${LAST}` }).query()).toBeNull();
    expect(getElement(last).offsetHeight).toBe(tileHeight("File 1"));

    last.element().scrollIntoView();

    await expect
      .element(last.getByRole("button", { name: `More for ${LAST}` }))
      .toBeInTheDocument();
    await expect.element(last.getByText("Ends Jan 9, 2027")).toBeVisible();
    expect(document.documentElement.scrollHeight).toBe(pageHeight);
  });

  it("opens a file by its name before the rest of its tile is drawn", () => {
    const opened: Array<string> = [];

    drawTiles((name) => opened.push(name));
    getElement(page.getByRole("button", { name: LAST, exact: true })).click();

    expect(opened).toEqual([LAST]);
  });
});

describe("FileTile", () => {
  it("is as tall with a long name, and a badge beside its date, as with short ones", () => {
    renderInBrowser(
      <div style={{ width: 340 }}>
        <FileTiles>
          <FileTile name="Short" about={<Text size="xs">Added</Text>} onOpen={() => {}} />
          <FileTile name="Row's end" about={<Text size="xs">Added</Text>} onOpen={() => {}} />
          <FileTile
            name={LONG_NAME}
            about={
              <>
                <Badge size="xs">1 of 2 signed</Badge>
                <Text size="xs" truncate>
                  Opens Wednesday, Jan 27, 2027
                </Text>
              </>
            }
            onOpen={() => {}}
          />
        </FileTiles>
      </div>,
    );

    expect(tileHeight(LONG_NAME)).toBe(tileHeight("Short"));
  });
});

const LONG_NAME = "Minutes of the 14th annual general meeting, with the approved budget";

const drawTiles = (onOpen: (name: string) => void = () => {}) =>
  renderInBrowser(
    <FileTiles>
      {Array.from({ length: COUNT }, (_, index) => `File ${index + 1}`).map((name) => (
        <FileTile
          key={name}
          name={name}
          about={<Text size="xs">Ends Jan 9, 2027</Text>}
          category="Lifts"
          onOpen={() => onOpen(name)}
          menu={<button type="button" aria-label={`More for ${name}`} />}
        />
      ))}
    </FileTiles>,
  );

const tileHeight = (name: string) =>
  getElement(page.getByRole("article", { name, exact: true })).offsetHeight;

const getElement = (locator: Locator) => {
  const element = locator.element();

  if (!(element instanceof HTMLElement)) {
    throw new Error("Not an HTML element");
  }

  return element;
};

describe("FileTileImage", () => {
  it("fills the preview while the image loads and keeps the tile the same height", async () => {
    const { container } = renderInBrowser(
      drawPicture(
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='40'/%3E",
      ),
    );
    const loading = container.querySelector("[data-loading-picture]");
    const height = tileHeight("Leak");

    expect(loading?.getBoundingClientRect().height).toBeGreaterThan(0);
    await expect.poll(() => container.querySelector("img")?.naturalWidth).toBe(80);
    await expect.poll(() => container.querySelector("[data-loading-picture]")).toBeNull();
    expect(tileHeight("Leak")).toBe(height);
  });

  it("replaces a failed preview with the file icon", async () => {
    const { container } = renderInBrowser(drawPicture("data:image/png,broken"));

    await expect.poll(() => container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector("[data-loading-picture]")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });
});

const drawPicture = (src: string) => (
  <FileTile
    name="Leak"
    about="Added"
    picture={<FileTileImage src={src} isPhoto />}
    onOpen={() => {}}
  />
);
