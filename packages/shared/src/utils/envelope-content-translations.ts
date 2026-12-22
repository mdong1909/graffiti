import { EnvelopeContentType } from "../types/envelope-content-meta.ts";

export const FRIENDLY_CONTENT_TYPE: Record<EnvelopeContentType, string> = {
  [EnvelopeContentType.TEXT]: "Text",
  [EnvelopeContentType.LINE]: "Line",
  [EnvelopeContentType.SHAPE]: "Shape",
  [EnvelopeContentType.HIGHLIGHT]: "Highlight",
  [EnvelopeContentType.IMAGE]: "Image",
};
