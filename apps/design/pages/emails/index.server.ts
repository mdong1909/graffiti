import { defineHandler } from "void";

import { EMAIL_SAMPLES } from "../../src/emails/samples.server";
import { getEmailHref } from "../../src/emails/view";

export const loader = defineHandler((c) => {
  const [first] = EMAIL_SAMPLES;

  if (!first) {
    return c.notFound();
  }

  return c.redirect(getEmailHref(first.slug, "desktop"));
});
