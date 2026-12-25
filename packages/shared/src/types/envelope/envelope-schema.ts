import { z } from "zod";

export const DOCUMENT_TITLE_MAX_LENGTH = 255;

export const ZDocumentTitleSchema = z
  .string()
  .trim()
  .min(1)
  .max(DOCUMENT_TITLE_MAX_LENGTH)
  .describe("The title of the document.");
