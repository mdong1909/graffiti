import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { oauthClients } from "../../../db/schema/index";
import { getActiveMembership } from "../team/get-active-team";
import { getAiMembership, getAppName, isAiAccessOn } from "./connections";

export type ConnectRequest =
  /** The address was changed, or is too old. */
  | { state: "expired" }
  /** No admin has turned AI access on. */
  | { state: "off" }
  /** A contractor, or someone with no estate. */
  | { state: "notAllowed" }
  | { state: "ask"; appName: string; destination: string };

/** What the Allow screen says about the request in its address, which Better Auth signed. */
export const readConnectRequest = async ({
  userId,
  query,
  secret,
}: {
  userId: number;
  query: string;
  secret: string;
}): Promise<ConnectRequest> => {
  const params = new URLSearchParams(query);
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");

  if (!clientId || !redirectUri || !(await verifyOAuthQueryParams(query, secret))) {
    return { state: "expired" };
  }

  const [client] = await db
    .select({
      name: oauthClients.name,
    })
    .from(oauthClients)
    .where(eq(oauthClients.clientId, clientId));

  if (!client) {
    return { state: "expired" };
  }

  if (!(await getAiMembership(userId))) {
    const membership = await getActiveMembership(userId);
    const isOff = membership !== null && !(await isAiAccessOn(membership.estateId));

    return { state: isOff && membership.vendorId === null ? "off" : "notAllowed" };
  }

  return {
    state: "ask",
    appName: getAppName(client.name),
    destination: describeDestination(redirectUri),
  };
};

/** Where the answer goes, which is the one thing here the app can't make up. */
export const describeDestination = (redirectUri: string) => {
  const { protocol, host, hostname } = new URL(redirectUri);

  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") {
    return "an app on this computer";
  }

  return protocol === "https:" || protocol === "http:" ? host : redirectUri;
};
