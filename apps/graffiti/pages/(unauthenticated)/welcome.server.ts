import { isValidReturnTo, normalizeReturnTo } from "@graffiti/shared/utils/is-valid-return-to.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { toHref } from "~/client/url/href";
import { needsWhatsappNumber } from "~/server/user/needs-whatsapp-number";

import { requireSession } from "../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Your WhatsApp number" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const rawReturnTo = c.req.query("returnTo");
  const returnTo = (isValidReturnTo(rawReturnTo) && normalizeReturnTo(rawReturnTo)) || "/";

  if (!(await needsWhatsappNumber(user.id))) {
    return c.redirect(toHref(returnTo));
  }

  return {
    returnTo,
  };
});
