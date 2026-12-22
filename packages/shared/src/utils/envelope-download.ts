import { formatPath } from "../constants/app.ts";
import type { EnvelopeItem } from "../records/rows.ts";
import type { DocumentDataVersion } from "../types/document.ts";

// The browser fetches these, so they are paths on the page's own origin. An absolute URL from APP_URL
// breaks whenever the page is served from another host or port, such as `vp dev` on its own port.

/**
 * `pending` is only supported when there is no recipient token (team/owner-side downloads
 * via the session-authed file route). The recipient-token route does not accept `pending`.
 */
export type EnvelopeItemPdfUrlOptions =
  | {
      type: "download";
      envelopeItem: Pick<EnvelopeItem, "id" | "envelopeId">;
      token: string | undefined;
      version: "original" | "signed" | "pending";
    }
  | {
      type: "view";
      envelopeItem: Pick<EnvelopeItem, "id" | "envelopeId">;
      token: string | undefined;
    };

export const getEnvelopeItemPdfUrl = (options: EnvelopeItemPdfUrlOptions) => {
  const { envelopeItem, token, type } = options;

  const { id, envelopeId } = envelopeItem;

  if (type === "download") {
    const version = options.version;

    return token
      ? formatPath(`/api/files/token/${token}/envelopeItem/${id}/download/${version}`)
      : formatPath(`/api/files/envelope/${envelopeId}/envelopeItem/${id}/download/${version}`);
  }

  return token
    ? formatPath(`/api/files/token/${token}/envelopeItem/${id}`)
    : formatPath(`/api/files/envelope/${envelopeId}/envelopeItem/${id}`);
};

export type DocumentDataUrlOptions = {
  envelopeId: string;
  envelopeItemId: string;
  documentDataId: string;
  token: string | undefined;
  version: DocumentDataVersion;
};

/**
 * Unlike `getEnvelopeItemPdfUrl`, this names one version of the file: `documentDataId` changes when the document is
 * changed or signed.
 */
export const getDocumentDataUrl = (options: DocumentDataUrlOptions) => {
  const { envelopeId, envelopeItemId, documentDataId, token, version } = options;

  const partialUrl = `envelope/${envelopeId}/envelopeItem/${envelopeItemId}/dataId/${documentDataId}/${version}/item.pdf`;

  // Recipient token endpoint.
  if (token) {
    return formatPath(`/api/files/token/${token}/${partialUrl}`);
  }

  return formatPath(`/api/files/${partialUrl}`);
};

export type DataContentImageUrlOptions = {
  envelopeId: string;
  dataContentId: string;
  token: string | undefined;
};

/**
 * A data content is immutable: replacing an image creates a new one, with its own `dataContentId`.
 */
export const getDataContentImageUrl = (options: DataContentImageUrlOptions) => {
  const { envelopeId, dataContentId, token } = options;

  const partialUrl = `envelope/${envelopeId}/dataContent/${dataContentId}/image`;

  if (token) {
    return formatPath(`/api/files/token/${token}/${partialUrl}`);
  }

  return formatPath(`/api/files/${partialUrl}`);
};
