import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { renderEmail } from "../../src/emails/render-email.server";
import { EMAIL_SAMPLES } from "../../src/emails/samples.server";
import { parseEmailView } from "../../src/emails/view";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const sample = EMAIL_SAMPLES.find(({ slug }) => slug === c.req.param("email"));

  if (!sample) {
    return c.notFound();
  }

  const { slug, title, subject, to, when, template, sentFrom } = sample;

  return {
    emails: EMAIL_SAMPLES.map((email) => ({
      slug: email.slug,
      title: email.title,
      group: email.group,
    })),
    email: {
      slug,
      title,
      subject,
      to,
      when,
      template,
      sentFrom,
      ...(await renderEmail(sample)),
    },
    view: parseEmailView(c.req.query("view")),
  };
});

export const head = defineHead<Props>((_c, props) => ({ title: props.email.title }));
