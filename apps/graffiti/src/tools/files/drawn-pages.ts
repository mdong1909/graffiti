import { z } from "zod";

import { readResult } from "./read-pdf-result";

/** The element of `/draw-pdf/[token]` that holds the pages, once they are drawn. */
export const DRAWN_PAGES_ELEMENT_ID = "drawn-pages";

/** AI apps refuse an answer over about 1 MB. */
export const MAX_DRAWN_PAGES = 3;

const ZDrawnPagesSchema = z.object({
  pageCount: z.number().int(),
  pages: z.array(
    z.object({
      number: z.number().int(),
      /** A JPEG as base64. Null for a page that came out empty, which may be blank or in a form the browser can't draw. */
      picture: z.string().nullable(),
    }),
  ),
});

export type DrawnPages = z.infer<typeof ZDrawnPagesSchema>;

/** What the page's HTML holds, or null when it never finished. */
export const readDrawnPages = (html: string) =>
  readResult(html, DRAWN_PAGES_ELEMENT_ID, ZDrawnPagesSchema);
