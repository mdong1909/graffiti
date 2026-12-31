import { UserAuthMethod } from "@graffiti/shared/types/user-auth-method.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { aiAccessRequest } from "../../../src/client/ai-access/views";
import { ownSettingsPageRequests } from "../../../src/client/team/views";
import { readEmailChange } from "../../../src/server/auth/email-change";
import { loadFatePage } from "../../../src/server/fate/page-reads";
import { requireSession } from "../../../src/server/require-session";
import { hasActivePermission } from "../../../src/server/team/get-active-team";
import { getPasswordChangedAt } from "../../../src/server/user/get-password-changed-at";
import { getUserAuthMethods } from "../../../src/server/user/get-user-auth-methods";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({
  title: "Your settings",
}));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const token = c.req.query("emailChange");
  const canConnectAi = await hasActivePermission(user.id, "ai.connect");
  const [page, authMethods, passwordChangedAt, emailChange] = await Promise.all([
    loadFatePage(c, (fate) =>
      Promise.all([
        ownSettingsPageRequests.load(fate),
        canConnectAi ? fate.request(aiAccessRequest()) : null,
      ]),
    ),
    getUserAuthMethods({ userId: user.id }),
    getPasswordChangedAt(user.id),
    token === undefined ? undefined : readEmailChange(user.id, token),
  ]);

  return {
    ...page,
    emailChange,
    userId: user.id,
    hasPassword: authMethods.includes(UserAuthMethod.PASSWORD),
    passwordChangedAt,
  };
});
