import { db } from "@graffiti/db";
import { recipients } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";
import { defineHandler } from "void";
import type { InferProps } from "void";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const token = c.req.param("token");

  if (!token) {
    return c.notFound();
  }

  // Only validate the token on GET. The report itself is performed by an explicit
  // mutation (triggered by the recipient clicking the button), so an automated email
  // link scanner / prefetcher cannot register a report simply by fetching the URL.
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
    columns: {
      id: true,
    },
  });

  if (!recipient) {
    return c.notFound();
  }

  return {
    token,
  };
});
