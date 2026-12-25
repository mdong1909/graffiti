import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SessionProvider } from "../../../../client/auth/session";
import { SESSION } from "../../testing/draw-editor";
import { AccessAuth2FAForm } from "./access-auth-2fa-form";

it("lets someone with an authenticator app use it, without sending them an email", async () => {
  const session = {
    ...SESSION,
    user: {
      ...SESSION.user,
      twoFactorEnabled: true,
    },
  };
  const onSubmit = vi.fn();
  const request = vi.fn();

  vi.stubGlobal("fetch", request);

  renderInBrowser(
    <SessionProvider
      initialSession={session}
      loadSession={async () => session}
      loadTeam={async () => null}
      pathname="/sign/token_1"
    >
      <AccessAuth2FAForm token="token_1" onSubmit={onSubmit} />
    </SessionProvider>,
  );

  await expect
    .element(page.getByRole("heading", { name: "Choose verification method" }))
    .toBeVisible();
  await page.getByRole("button", { name: /Authenticator app/ }).click();
  await page.getByLabelText("2FA code").fill("123456");
  await page.getByRole("button", { name: "Verify & Complete" }).click();

  await expect
    .poll(() => onSubmit.mock.calls)
    .toEqual([[{ type: "TWO_FACTOR_AUTH", token: "123456", method: "authenticator" }]]);
  expect(request).not.toHaveBeenCalled();
});
