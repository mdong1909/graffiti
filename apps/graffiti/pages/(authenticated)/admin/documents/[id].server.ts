import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { unsafeGetEntireEnvelope } from "~/server/admin/get-entire-document";

import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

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
