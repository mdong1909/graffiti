import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vite-plus/test";

import { createPdfCanvas } from "./canvas";
import { createAssetFontSource, withFonts } from "./fonts";
import { toPdfBytes } from "./to-pdf";

const PUBLIC = path.join(import.meta.dirname, "../../../apps/graffiti/public");
const PAGE = { width: 300, height: 60 };
const SCALE = 4;

const fontSource = createAssetFontSource(
  async (assetPath) =>
    new Response(new Uint8Array(await readFile(path.join(PUBLIC, decodeURI(assetPath))))),
);

const writeLine = async (text: string, font: string) =>
  await withFonts(fontSource, async () => {
    const canvas = createPdfCanvas(PAGE.width, PAGE.height);
    const context = canvas.getContext("2d");

    context.font = font;
    context.fillText(text, 10, 40);

    return await toPdfBytes(canvas);
  });

const openPage = async (pdf: Uint8Array) => {
  const document = await pdfjs.getDocument({ data: pdf.slice() }).promise;

  return await document.getPage(1);
};

const drawPage = async (pdf: Uint8Array) => {
  const page = await openPage(pdf);
  const viewport = page.getViewport({ scale: SCALE });
  const canvas = createCanvas(viewport.width, viewport.height);
  const context = canvas.getContext("2d");

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- @napi-rs/canvas implements what pdf.js draws on, but is typed apart from the DOM canvas.
  await page.render({ canvasContext: context as never, viewport, canvas: canvas as never }).promise;

  return context.getImageData(0, 0, canvas.width, canvas.height).data;
};

/** The same line drawn by a browser canvas from the whole font file. */
const drawWithWholeFont = (text: string, file: string, size: number) => {
  GlobalFonts.registerFromPath(path.join(PUBLIC, "fonts", file), file);

  const canvas = createCanvas(PAGE.width * SCALE, PAGE.height * SCALE);
  const context = canvas.getContext("2d");

  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(SCALE, SCALE);
  context.fillStyle = "black";
  context.font = `${size}px "${file}"`;
  context.fillText(text, 10, 40);

  return context.getImageData(0, 0, canvas.width, canvas.height).data;
};

/** The share of the ink that is on one page and not the other. */
const inkApart = (drawn: Uint8ClampedArray, expected: Uint8ClampedArray) => {
  let apart = 0;
  let ink = 0;

  for (let index = 0; index < expected.length; index += 4) {
    apart += Math.abs(drawn[index] - expected[index]);
    ink += 255 - expected[index];
  }

  return apart / ink;
};

const copyText = async (pdf: Uint8Array) => {
  const { items } = await (await openPage(pdf)).getTextContent();

  return items.map((item) => ("str" in item ? item.str : "")).join("");
};

describe("toPdfBytes", () => {
  it.each([
    {
      title: "ligatures and joined letters",
      text: "Signer Waffle",
      file: "caveat-regular.ttf",
      font: "Caveat",
    },
    {
      title: "the hyphens and arrow between digits",
      text: "2026-12-26 -> (3x4)",
      file: "inter-regular.ttf",
      font: "Inter",
    },
  ])("draws $title as the whole font does", async ({ text, file, font }) => {
    const drawn = await drawPage(await writeLine(text, `32px ${font}`));

    // The two place glyphs a fraction of a pixel apart. A line with glyphs missing is over 1.
    expect(inkApart(drawn, drawWithWholeFont(text, file, 32))).toBeLessThan(0.2);
  });

  it.each(["Signer Waffle office", "2026-12-26 10:30 (3x4)", "Zoë q\u0302"])(
    "lets %s be copied as it was written",
    async (text) => {
      expect(await copyText(await writeLine(text, "20px Caveat"))).toBe(text);
      expect(await copyText(await writeLine(text, "20px Inter"))).toBe(text);
    },
  );

  it("copies a glyph drawn for several texts as the character it was made for", async () => {
    expect(await copyText(await writeLine("-> \u2192", "20px Inter"))).toBe("\u2192 \u2192");
  });

  it("doesn't copy a missing character as another", async () => {
    expect(await copyText(await writeLine("த😀", "20px Inter"))).toBe("\uFFFD\uFFFD");
  });

  it("carries only the glyphs it draws, not a 10 MB font", async () => {
    const pdf = await writeLine("张伟 山田太郎 김철수", "20px Inter");

    expect(pdf.byteLength).toBeLessThan(20_000);
    expect(await copyText(pdf)).toBe("张伟 山田太郎 김철수");
  });
});
