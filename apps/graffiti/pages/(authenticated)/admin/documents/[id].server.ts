import { EnvelopeType } from "@graffiti/db/enums";
import { unsafeGetEntireEnvelope } from "@graffiti/lib/server-only/admin/get-entire-document";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { requireAdmin } from "../../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const id = c.req.param("id");

  if (!id || !id.startsWith("envelope_")) {
    return c.redirect("/admin/documents");
  }

  const envelope = await unsafeGetEntireEnvelope({
    id: {
      type: "envelopeId",
      id,
    },
    type: EnvelopeType.DOCUMENT,
  });

  return { envelope };
});
