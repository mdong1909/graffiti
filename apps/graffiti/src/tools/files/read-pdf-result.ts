import { z } from "zod";

/** The element of `/read-pdf/[token]` that holds what was read, once it has been. */
export const READ_PDF_ELEMENT_ID = "read-pdf";

const ZReadPdfResultSchema = z.object({
  /** A JPEG as base64. Null when the first page couldn't be drawn. */
  preview: z.string().nullable(),
  /** As `ZFileSampleSchema`, in JSON. */
  sample: z.string().nullable(),
  text: z.string().nullable(),
});

export type ReadPdfResult = z.infer<typeof ZReadPdfResultSchema>;

/** JSON with every character that a browser writes differently in HTML escaped, so it comes back out of the page as it went in. */
export const writeReadPdfResult = (result: ReadPdfResult) =>
  JSON.stringify(result).replaceAll(
    /[<>&\u00A0\r]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

/** What the page's HTML holds, or null when it never finished. */
export const readReadPdfResult = (html: string): ReadPdfResult | null => {
  const start = html.indexOf(`<pre id="${READ_PDF_ELEMENT_ID}">`);
  const json = start === -1 ? "" : html.slice(html.indexOf(">", start) + 1).split("</pre>", 1)[0];

  try {
    return ZReadPdfResultSchema.parse(JSON.parse(json));
  } catch {
    return null;
  }
};
