import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentByAccessToken } from "~/tools/esignature/documents/get-document-by-access-token.server";

export type Props = InferProps<typeof loader>;

/** Where the QR code on a signed document's certificate leads. */
export const loader = defineHandler(async (c) => {
  const token = c.req.param("slug");

  if (!token) {
    return c.notFound();
  }

  const document = token.startsWith("qr_") ? await getDocumentByAccessToken({ token }) : null;

  if (!document) {
    return c.redirect("/");
  }

  return {
    document,
    token,
  };
});
