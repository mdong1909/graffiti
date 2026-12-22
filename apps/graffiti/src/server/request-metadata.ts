import { extractRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";

export type RequestInfo = {
  requestMetadata: RequestMetadata;
  requestId: string;
};

export const readRequestInfo = (headers: Headers, createId: () => string): RequestInfo => ({
  requestMetadata: extractRequestMetadata(headers),
  requestId: headers.get("cf-ray") ?? createId(),
});
