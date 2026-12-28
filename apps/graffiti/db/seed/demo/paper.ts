import { PDF, rgb } from "@libpdf/core";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

import { repoPath } from "../repo-path";

/** Points, as a PDF measures an A4 page. */
const PAGE = { width: 595, height: 842 };
const MARGIN = 64;
const TITLE_SIZE = 20;
const TEXT_SIZE = 11;
const LINE_HEIGHT = 17;
const LINE_LENGTH = 84;
const LINES_PER_PAGE = 36;

/** Pixels to a point, which makes the picture as wide as the app keeps one. */
const PREVIEW_SCALE = 1.6;

const FONT = "Demo Inter";
const BOLD_FONT = "Demo Inter Bold";

export type Paper = {
  title: string;
  paragraphs: ReadonlyArray<string>;
  /** Whose it is. A contract without one gets the vendor's signer as its vendor once it is sealed. */
  vendor?: string;
};

/** Where the signing fields go, as percentages of the page, on every contract's last page. */
export const SIGNATURE_LINES = [58, 70, 82];

/** A PDF of `paper` with a picture of its first page and its words, as the browser sends them with an upload. */
export const printPaper = async (paper: Paper) => {
  const pages = layOut(paper);

  return {
    bytes: await toPdf(paper, pages),
    preview: await toPreview(paper, pages[0]),
    text: [paper.title, ...paper.paragraphs].join("\n"),
    pageCount: pages.length,
  };
};

const layOut = ({ paragraphs }: Paper) => {
  const lines = paragraphs.flatMap((paragraph) => [...wrap(paragraph), ""]);

  return Array.from({ length: Math.ceil(lines.length / LINES_PER_PAGE) }, (_, index) =>
    lines.slice(index * LINES_PER_PAGE, (index + 1) * LINES_PER_PAGE),
  );
};

const wrap = (paragraph: string) => {
  const lines: Array<string> = [];
  let line = "";

  for (const word of paragraph.split(" ")) {
    if (line !== "" && line.length + word.length >= LINE_LENGTH) {
      lines.push(line);
      line = "";
    }

    line = line === "" ? word : `${line} ${word}`;
  }

  return [...lines, line];
};

const getLineTop = (index: number) => MARGIN + 60 + index * LINE_HEIGHT;

const toPdf = async ({ title }: Paper, pages: Array<Array<string>>) => {
  const pdf = PDF.create();

  for (const [number, lines] of pages.entries()) {
    const page = pdf.addPage({ width: PAGE.width, height: PAGE.height });

    if (number === 0) {
      page.drawText(title, {
        x: MARGIN,
        y: PAGE.height - MARGIN - TITLE_SIZE,
        size: TITLE_SIZE,
        font: "Helvetica-Bold",
        color: rgb(0.1, 0.1, 0.12),
      });
    }

    for (const [index, line] of lines.entries()) {
      if (line !== "") {
        page.drawText(line, {
          x: MARGIN,
          y: PAGE.height - getLineTop(index),
          size: TEXT_SIZE,
          font: "Helvetica",
          color: rgb(0.2, 0.2, 0.23),
        });
      }
    }
  }

  return await pdf.save();
};

const toPreview = async ({ title }: Paper, lines: Array<string>) => {
  GlobalFonts.registerFromPath(repoPath("apps/graffiti/public/fonts/inter-regular.ttf"), FONT);
  GlobalFonts.registerFromPath(repoPath("apps/graffiti/public/fonts/inter-bold.ttf"), BOLD_FONT);

  const canvas = createCanvas(PAGE.width * PREVIEW_SCALE, PAGE.height * PREVIEW_SCALE);
  const context = canvas.getContext("2d");

  context.scale(PREVIEW_SCALE, PREVIEW_SCALE);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PAGE.width, PAGE.height);

  context.fillStyle = "#1a1a1f";
  context.font = `${TITLE_SIZE}px "${BOLD_FONT}"`;
  context.fillText(title, MARGIN, MARGIN + TITLE_SIZE);

  context.fillStyle = "#33333b";
  context.font = `${TEXT_SIZE}px "${FONT}"`;

  for (const [index, line] of lines.entries()) {
    context.fillText(line, MARGIN, getLineTop(index), PAGE.width - 2 * MARGIN);
  }

  return await canvas.encode("webp", 85);
};
