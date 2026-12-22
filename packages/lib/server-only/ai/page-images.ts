import { z } from "zod";

/**
 * The editor renders the pages in the browser, with the pdfjs it already loads, and uploads them
 * with the detect request. The server never opens the PDF.
 */
export const ZPageImageMetaSchema = z.object({
  envelopeItemId: z.string().min(1),
  pageNumber: z.number().int().min(1),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
});

export type TPageImageMeta = z.infer<typeof ZPageImageMetaSchema>;

export type PageImage = TPageImageMeta & {
  image: Uint8Array;
};

export const MAX_PAGE_IMAGES = 200;

export const PAGE_IMAGE_MIME_TYPE = "image/jpeg";
