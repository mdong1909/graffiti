import { requestLocal } from "void";

import type { RequestInfo } from "./request-metadata";

const requestInfo = requestLocal<RequestInfo | null>(() => null);

export const setRequestInfo = (info: RequestInfo) => {
  requestInfo.set(info);
};

/**
 * The caller's address, user agent and request id, as `middleware/00.request.ts` read them.
 */
export const getRequestInfo = (): RequestInfo => {
  const info = requestInfo.get();

  if (!info) {
    throw new Error("getRequestInfo() ran before middleware/00.request.ts");
  }

  return info;
};
