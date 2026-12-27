import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { z } from "zod";

/** A PDF whose pages give less text than this is a scan, or close to one, so its first pages go as pictures too. */
const MIN_TEXT_LENGTH = 500;

// Policy schedules often put the issuer and premium below the address on the first page.
const MAX_COVER_TEXT_LENGTH = 2400;
const MAX_PAGE_TEXT_LENGTH = 300;
/** Page numbers and stamps. */
const MIN_PAGE_TEXT_LENGTH = 20;

// Clef-flash reads about 24,000 tokens, the questions included. Counted in bytes, because a Chinese character is a
// token or more and takes three.
const MAX_TEXT_BYTES = 30_000;

export const MAX_SAMPLE_PICTURES = 4;

export const MAX_SAMPLE_BYTES = megabytesToBytes(3);

/** What the AI reads of a PDF to say what it is, taken by the uploader's browser. */
export const ZFileSampleSchema = z.object({
  text: z.string().max(MAX_TEXT_BYTES + 1000),
  /** JPEGs of its first pages, as data URLs. */
  pictures: z
    .array(z.string().regex(/^data:image\/jpeg;base64,[\d+/A-Za-z]+=*$/))
    .max(MAX_SAMPLE_PICTURES),
});

export type FileSample = z.infer<typeof ZFileSampleSchema>;

/** The start of each page that has text, with less of each when there are too many to fit. */
export const buildSampleText = (pages: ReadonlyArray<string>, pageCount: number) => {
  const withText = findPagesWithText(pages);
  const heading = `A PDF with ${pageCount} pages. The start of each page that has text:`;

  if (withText.length === 0) {
    return `${heading}\nNone. The pages are scanned; the first pages are attached as pictures.`;
  }

  const build = (length: number) =>
    withText
      .map(
        ({ number, text }) =>
          `[page ${number}] ${text.slice(0, number === 1 ? MAX_COVER_TEXT_LENGTH : length)}`,
      )
      .join("\n");

  let length = MAX_PAGE_TEXT_LENGTH;
  let size = countBytes(build(length));

  while (size > MAX_TEXT_BYTES && length > 1) {
    length = Math.max(1, Math.min(length - 1, Math.floor((length * MAX_TEXT_BYTES) / size)));
    size = countBytes(build(length));
  }

  return `${heading}\n${build(length).slice(0, MAX_TEXT_BYTES)}`;
};

export const needsPictures = (pages: ReadonlyArray<string>) =>
  (pages[0]?.trim().length ?? 0) < MIN_PAGE_TEXT_LENGTH ||
  findPagesWithText(pages).reduce((total, { text }) => total + text.length, 0) < MIN_TEXT_LENGTH;

const findPagesWithText = (pages: ReadonlyArray<string>) =>
  pages.flatMap((text, index) =>
    text.length >= MIN_PAGE_TEXT_LENGTH ? [{ number: index + 1, text }] : [],
  );

const countBytes = (text: string) => new TextEncoder().encode(text).length;
