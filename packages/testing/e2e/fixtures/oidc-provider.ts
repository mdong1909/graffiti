import { createServer } from "node:http";

import { OIDC_PROVIDER_PORT, OIDC_PROVIDER_URL } from "./dev-server.ts";

// An identity provider that says whatever the test asks: `/authorize` takes the person to sign in as from its
// `email` and `email_verified` query, or from its form when a browser opens it. It keeps nothing, because the
// profile travels in the code and the access token.
//
// `/acra` answers as ACRA's register on data.gov.sg does.

type Profile = {
  email: string;
  isVerified: boolean;
};

/** The only ones in the test's ACRA register. */
const COMPANIES: Record<string, string> = {
  "201912345K": "UPWARD LIFTS PTE. LTD.",
  "53312345X": "LEVEL BEST ELEVATORS",
};

const encodeProfile = (profile: Profile) =>
  Buffer.from(JSON.stringify(profile)).toString("base64url");

const decodeProfile = (value: string) =>
  JSON.parse(Buffer.from(value, "base64url").toString()) as Profile;

const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const readBody = async (request: AsyncIterable<Buffer>) => {
  const chunks: Array<Buffer> = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString();
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", OIDC_PROVIDER_URL);

  const sendJson = (body: unknown) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };

  const answer = async () => {
    if (url.pathname === "/.well-known/openid-configuration") {
      sendJson({
        issuer: OIDC_PROVIDER_URL,
        authorization_endpoint: `${OIDC_PROVIDER_URL}/authorize`,
        token_endpoint: `${OIDC_PROVIDER_URL}/token`,
        userinfo_endpoint: `${OIDC_PROVIDER_URL}/userinfo`,
        // Better Auth takes a provider for OIDC only when it lists these, though this one sends no ID token.
        id_token_signing_alg_values_supported: ["RS256"],
      });

      return;
    }

    if (url.pathname === "/authorize") {
      const email = url.searchParams.get("email");

      if (!email) {
        const hiddenInputs = Array.from(
          url.searchParams,
          ([name, value]) =>
            `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
        );

        response.writeHead(200, { "content-type": "text/html" });
        response.end(
          `<form>${hiddenInputs.join("")}<label>Provider account <input name="email"></label><input type="hidden" name="email_verified" value="true"><button>Continue</button></form>`,
        );

        return;
      }

      const callback = new URL(url.searchParams.get("redirect_uri") ?? "");

      callback.searchParams.set("state", url.searchParams.get("state") ?? "");
      callback.searchParams.set(
        "code",
        encodeProfile({
          email,
          isVerified: url.searchParams.get("email_verified") === "true",
        }),
      );

      response.writeHead(302, { location: callback.toString() });
      response.end();

      return;
    }

    if (url.pathname === "/token") {
      const code = new URLSearchParams(await readBody(request)).get("code") ?? "";

      sendJson({
        access_token: code,
        token_type: "Bearer",
        expires_in: 3600,
      });

      return;
    }

    if (url.pathname === "/userinfo") {
      const { email, isVerified } = decodeProfile(
        (request.headers.authorization ?? "").replace("Bearer ", ""),
      );

      sendJson({
        sub: `test-provider|${email.toLowerCase()}`,
        name: "Provider Person",
        email,
        email_verified: isVerified,
      });

      return;
    }

    if (url.pathname === "/acra") {
      const { uen } = JSON.parse(url.searchParams.get("filters") ?? "{}") as { uen?: string };
      const name = uen && COMPANIES[uen];

      sendJson({
        success: true,
        result: {
          records: name ? [{ entity_name: name, uen_status_desc: "Registered" }] : [],
        },
      });

      return;
    }

    response.writeHead(404);
    response.end();
  };

  answer().catch((error: unknown) => {
    console.error(error);
    response.writeHead(500);
    response.end();
  });
}).listen(OIDC_PROVIDER_PORT);
