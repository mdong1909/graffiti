import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import { callAuth, cookieOf, getTestAuth } from "../auth/call-auth";
import { answerMcp } from "../mcp/answer-mcp";
import { getConnectStep } from "./sign-in-request";

const ORIGIN = "http://localhost";
const RESOURCE = `${ORIGIN}/api/mcp`;
const REDIRECT_URI = "https://ai.example/callback";

const ZRegistered = z.object({ client_id: z.string() });
const ZRedirect = z.object({ url: z.string() });
const ZTokens = z.object({ access_token: z.string(), refresh_token: z.string() });

export type TestAiApp = {
  clientId: string;
  accessToken: string;
  refreshToken: string;
};

/** Signs someone in with the password seeded for everyone. */
export const signInForAi = async (email: string) =>
  cookieOf(await callAuth("/sign-in/email", { body: { email, password: "password" } }));

/** Registers an app and has it ask for access, up to the Allow screen, whose address it answers with. */
export const askForAiAccess = async (cookie: string, clientId?: string) => {
  const id = clientId ?? (await registerApp());
  const verifier = randomBytes(32).toString("base64url");
  const request = new URLSearchParams({
    response_type: "code",
    client_id: id,
    redirect_uri: REDIRECT_URI,
    scope: "graffiti:read offline_access",
    state: "kept",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    resource: RESOURCE,
  });
  const step = getConnectStep(new URL(`${ORIGIN}/connect/sign-in?${request.toString()}`), true);
  const next = await redirectOf(await callAuth(step.replace("/api/auth", ""), { cookie }));

  return { clientId: id, verifier, next };
};

/** Answers the Allow screen as its page does. */
export const answerAllowScreen = async (cookie: string, screen: string, accept = true) =>
  await callAuth("/oauth2/consent", {
    cookie,
    body: { accept, oauth_query: new URL(screen, ORIGIN).search.slice(1) },
  });

/** Connects an app as someone, all the way to its keys. For tests, with `createTestDb()`. */
export const connectAiApp = async (email: string): Promise<TestAiApp> => {
  const cookie = await signInForAi(email);
  const { clientId, verifier, next } = await askForAiAccess(cookie);
  const back = await redirectOf(await answerAllowScreen(cookie, next));
  const tokens = ZTokens.parse(
    await (
      await requestTokens({
        grant_type: "authorization_code",
        client_id: clientId,
        code: new URL(back).searchParams.get("code") ?? "",
        redirect_uri: REDIRECT_URI,
        code_verifier: verifier,
      })
    ).json(),
  );

  return { clientId, accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
};

export const refreshAiApp = async ({ clientId, refreshToken }: TestAiApp) =>
  await requestTokens({
    grant_type: "refresh_token",
    client_id: clientId,
    refresh_token: refreshToken,
  });

/** Sends one request to the address AI apps connect to. */
export const askGraffiti = async (
  headers: Record<string, string>,
  method: string,
  params: ToolCall | Record<string, never> = {},
) =>
  await answerMcp(
    getTestAuth(),
    new Request(RESOURCE, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    RESOURCE,
  );

type ToolCall = {
  name: string;
  arguments: Record<string, string | number | boolean | null>;
};

const registerApp = async () => {
  const response = await callAuth("/oauth2/register", {
    body: {
      client_name: "Test app",
      redirect_uris: [REDIRECT_URI],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
  });

  return ZRegistered.parse(await response.json()).client_id;
};

const requestTokens = async (fields: Record<string, string>) =>
  await getTestAuth().handler(
    new Request(`${ORIGIN}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ ...fields, resource: RESOURCE }),
    }),
  );

const redirectOf = async (response: Response) =>
  response.headers.get("location") ?? ZRedirect.parse(await response.json()).url;
