import { base64UrlToText, textToBase64Url } from "@graffiti/server/buffer.ts";

/** What an AI app asks for when it sends a person here. Everything else in the address is dropped. */
const REQUEST_KEYS = [
  "response_type",
  "client_id",
  "redirect_uri",
  "scope",
  "state",
  "code_challenge",
  "code_challenge_method",
  "resource",
] as const;

/**
 * Where to send someone who has to sign in before they can allow an app, and where they go on from there. `/signin`
 * decodes the address it returns to once more, which would break an app's own `state`, so it travels as one plain word.
 */
export const getConnectStep = (url: URL, isSignedIn: boolean) => {
  const packed = url.searchParams.get("request");
  const request = pickRequest(
    packed === null ? url.searchParams : new URLSearchParams(base64UrlToText(packed)),
  );

  if (isSignedIn) {
    return `/api/auth/oauth2/authorize?${request.toString()}`;
  }

  return `/signin?returnTo=${encodeURIComponent(`/connect/sign-in?request=${textToBase64Url(request.toString())}`)}`;
};

const pickRequest = (params: URLSearchParams) =>
  new URLSearchParams(
    REQUEST_KEYS.flatMap((key) => params.getAll(key).map((value) => [key, value])),
  );
