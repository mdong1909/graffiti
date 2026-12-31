import { createHash, randomBytes } from "node:crypto";

import { seedTeam, seedTeamMember } from "@db/seed/teams";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

const CALLBACK = "https://ai.example/callback";

test("a council member connects an AI app that an admin allows, and disconnects it", async ({
  page,
  baseURL,
}) => {
  const { owner, team } = await seedTeam();
  const council = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });

  await apiSignin({ page, email: owner.email, redirectPath: "/settings/estate#ai-access" });

  const accessSwitch = page.getByRole("switch", { name: "Let people connect AI apps" });

  // The key may come before the page can answer it.
  await expect(async () => {
    if (!(await accessSwitch.isChecked())) {
      await accessSwitch.press("Space", { timeout: 1000 });
    }

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(accessSwitch).toBeChecked({ timeout: 2000 });
    await expect(accessSwitch).toBeEnabled({ timeout: 2000 });
  }).toPass();
  await apiSignout({ page });

  // Not `request`, which sends the cookies of the test setup. An AI company's server has none.
  const registered = await fetch(new URL("/api/auth/oauth2/register", baseURL), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Test app",
      redirect_uris: [CALLBACK],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  });
  const { client_id: clientId } = await registered.json();
  const verifier = randomBytes(32).toString("base64url");
  const resource = new URL("/mcp", baseURL).href;

  // An app is given only the address, and learns from its refusal how to sign in.
  const refused = await fetch(resource, { method: "POST" });
  const [, metadataUrl = ""] =
    /resource_metadata="([^"]+)"/.exec(refused.headers.get("www-authenticate") ?? "") ?? [];

  expect(refused.status).toBe(401);
  expect(await (await fetch(metadataUrl)).json()).toMatchObject({
    resource,
    authorization_servers: [new URL("/api/auth", baseURL).href],
  });

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: CALLBACK,
    scope: "graffiti:read offline_access",
    state: "kept",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    resource,
  });

  await page.route("https://ai.example/**", async (route) => await route.fulfill({ body: "Back" }));
  await apiSignin({ page, email: council.email });
  await page.goto(`/api/auth/oauth2/authorize?${params}`);
  await expect(
    page.getByRole("heading", { name: "Let Test app read Graffiti as you?" }),
  ).toBeVisible();
  await expect(page.getByText("This connects ai.example")).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "Allow", exact: true }).click({ timeout: 1000 });
    await page.waitForURL("https://ai.example/**", { timeout: 3000 });
  }).toPass();

  const back = new URL(page.url());

  expect(back.searchParams.get("state")).toBe("kept");

  const tokens = await fetch(new URL("/api/auth/oauth2/token", baseURL), {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code: back.searchParams.get("code") ?? "",
      redirect_uri: CALLBACK,
      code_verifier: verifier,
      resource,
    }),
  });
  const { access_token: key } = await tokens.json();
  const listTools = async () =>
    await fetch(resource, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
  const answer = await listTools();

  expect(answer.status).toBe(200);
  expect(await answer.text()).toContain("read_file");

  await page.goto("/settings#ai-apps");
  await expect(async () => {
    await page.getByRole("button", { name: "Disconnect Test app" }).click({ timeout: 1000 });
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
  }).toPass();
  await page.getByRole("dialog").getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByRole("button", { name: "Disconnect Test app" })).toHaveCount(0);
  expect((await listTools()).status).toBe(401);
});
