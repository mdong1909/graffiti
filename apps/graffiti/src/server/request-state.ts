import { requestLocal } from "void";
import type { AuthUser } from "void/auth";

import type { RequestInfo } from "./request-metadata";

const requestInfo = requestLocal<RequestInfo | null>(() => null);

const currentUser = requestLocal<{ user: AuthUser | null; preferredTeamUrl: string | null }>(
  () => ({
    user: null,
    preferredTeamUrl: null,
  }),
);

export const setRequestInfo = (info: RequestInfo) => {
  requestInfo.set(info);
};

/**
 * The caller's address, user agent and request id, as `middleware/02.request-metadata.ts` read them.
 */
export const getRequestInfo = (): RequestInfo => {
  const info = requestInfo.get();

  if (!info) {
    throw new Error("getRequestInfo() ran before middleware/02.request-metadata.ts");
  }

  return info;
};

export const setCurrentUser = (value: {
  user: AuthUser | null;
  preferredTeamUrl: string | null;
}) => {
  currentUser.set(value);
};

/**
 * The signed-in user and the team URL the browser last visited, for loaders that pick a landing team.
 */
export const getCurrentUser = () => currentUser.get();
