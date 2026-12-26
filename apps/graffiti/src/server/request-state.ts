import { setServerNonceReader } from "@graffiti/shared/csp/requestNonce.ts";
import { requestLocal } from "void";

import type { RequestInfo } from "./request-metadata";
import { getActiveTeam } from "./team/get-active-team";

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

const activeTeams = requestLocal(() => new Map<number, ReturnType<typeof getActiveTeam>>());

/**
 * `getActiveTeam`, read once per request: a page's shared data and its loader both need it. For what opens a page, not
 * for a write, which must see the membership as it is then.
 */
export const getPageTeam = async (userId: number) => {
  const teams = activeTeams.get();
  const team = teams.get(userId) ?? getActiveTeam(userId);

  teams.set(userId, team);

  return await team;
};

const pageNonce = requestLocal<string | undefined>(() => undefined);

// Mantine and the shared components draw `<style>` tags while the page renders, and read its nonce here.
setServerNonceReader(() => pageNonce.get());

export const setPageNonce = (nonce: string | undefined) => {
  pageNonce.set(nonce);
};
