import type { FieldRenderMode } from "@graffiti/shared/field-renderer/field-renderer.ts";
import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { getRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import type { DocumentDataVersion } from "@graffiti/shared/types/document.ts";
import type { TEnvelope } from "@graffiti/shared/types/envelope.ts";
import { getDocumentDataUrl } from "@graffiti/shared/utils/envelope-download.ts";
import type React from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { clamp } from "remeda";

export const ENVELOPE_VIEWER_MIN_ZOOM = 0.5;
export const ENVELOPE_VIEWER_MAX_ZOOM = 2;
const ENVELOPE_VIEWER_ZOOM_STEP = 0.25;

type EnvelopeViewerControls = {
  zoom: number;
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;

  areFieldsVisible: boolean;
  setAreFieldsVisible: (areFieldsVisible: boolean) => void;
};

/**
 * The signature data for an inserted signature field.
 *
 * Loaded separately from the envelope to avoid bloating the envelope.get response
 * with potentially large base64 image payloads.
 */
type EnvelopeRenderFieldSignature = {
  fieldId: string;
  signatureImageAsBase64: string | null;
  typedSignature: string | null;
};

export type PageRenderData = {
  scale: number;
  pageIndex: number;
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  imageLoadingState: ImageLoadingState;
};

export type ImageLoadingState = "loading" | "loaded" | "error";

type EnvelopeRenderOverrideSettings = {
  mode?: FieldRenderMode;
  showRecipientTooltip?: boolean;
  showRecipientSigningStatus?: boolean;
};

type EnvelopeRenderItem = {
  id: string;
  title: string;
  envelopeId: string;

  /**
   * The PDF data to render.
   *
   * If it's a string we assume it's a URL to the PDF file.
   */
  data: Uint8Array | string;
};

type EnvelopeRenderProviderValue = {
  version: DocumentDataVersion;
  envelopeStatus: TEnvelope["status"];
  envelopeType: TEnvelope["type"];
  currentEnvelopeItem: EnvelopeRenderItem | null;
  fields: Array<Field>;
  signatures: Array<EnvelopeRenderFieldSignature>;
  recipients: Array<Pick<Recipient, "id" | "name" | "email" | "signingStatus">>;
  getRecipientColorKey: (recipientId: number) => TRecipientColor;

  renderError: boolean;
  setRenderError: (renderError: boolean) => void;
  overrideSettings?: EnvelopeRenderOverrideSettings;

  viewerControls: EnvelopeViewerControls;
};

interface EnvelopeRenderProviderProps {
  children: React.ReactNode;

  /**
   * The envelope item version to render.
   */
  version: DocumentDataVersion;

  envelope: Pick<TEnvelope, "id" | "status" | "type">;

  /**
   * The envelope items to render.
   *
   * If data is optional then we build the URL based of the IDs.
   */
  envelopeItems: Array<{
    id: string;
    title: string;
    envelopeId: string;
    documentDataId: string;
    data?: Uint8Array | string;
  }>;

  /**
   * Optional fields which are passed down to renderers for custom rendering needs.
   *
   * Only pass if the CustomRenderer you are passing in wants fields.
   */
  fields?: Array<Field>;

  /**
   * Optional inserted signature data for signature fields.
   *
   * Fetched separately from the envelope to keep the envelope response lean.
   * If a signature field has no entry here, the renderer will fall back to
   * showing the field type placeholder.
   */
  signatures?: Array<EnvelopeRenderFieldSignature>;

  /**
   * Optional recipient used to determine the color of the fields and hover
   * previews.
   *
   * Only required for generic page renderers.
   */
  recipients?: Array<Pick<Recipient, "id" | "name" | "email" | "signingStatus">>;

  /**
   * The token to access the envelope.
   *
   * If not provided, it will be assumed that the current user can access the document.
   */
  token: string | undefined;

  /**
   * Custom override settings for generic page renderers.
   */
  overrideSettings?: EnvelopeRenderOverrideSettings;
}

const EnvelopeRenderContext = createContext<EnvelopeRenderProviderValue | null>(null);

export const useCurrentEnvelopeRender = () => {
  const context = useContext(EnvelopeRenderContext);

  if (!context) {
    throw new Error("useCurrentEnvelopeRender must be used within a EnvelopeRenderProvider");
  }

  return context;
};

/**
 * Manages fetching the data required to render an envelope and it's items.
 */
export const EnvelopeRenderProvider = ({
  children,
  envelope,
  envelopeItems,
  fields,
  signatures,
  token,
  recipients = [],
  version,
  overrideSettings,
}: EnvelopeRenderProviderProps) => {
  const [renderError, setRenderError] = useState<boolean>(false);

  const [zoom, setZoomInternal] = useState<number>(1);
  const [areFieldsVisible, setAreFieldsVisible] = useState(true);

  const setZoom = (value: number) => {
    setZoomInternal(clamp(value, { min: ENVELOPE_VIEWER_MIN_ZOOM, max: ENVELOPE_VIEWER_MAX_ZOOM }));
  };

  const zoomIn = () => {
    setZoomInternal((prev) => Math.min(ENVELOPE_VIEWER_MAX_ZOOM, prev + ENVELOPE_VIEWER_ZOOM_STEP));
  };

  const zoomOut = () => {
    setZoomInternal((prev) => Math.max(ENVELOPE_VIEWER_MIN_ZOOM, prev - ENVELOPE_VIEWER_ZOOM_STEP));
  };

  const viewerControls: EnvelopeViewerControls = {
    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    areFieldsVisible,
    setAreFieldsVisible,
  };

  const [envelopeItem] = envelopeItems;

  const currentEnvelopeItem = useMemo<EnvelopeRenderItem | null>(
    () =>
      envelopeItem
        ? {
            ...envelopeItem,
            data:
              envelopeItem.data ||
              getDocumentDataUrl({
                envelopeId: envelope.id,
                envelopeItemId: envelopeItem.id,
                documentDataId: envelopeItem.documentDataId,
                version,
                token,
              }),
          }
        : null,
    [envelopeItem, envelope.id, token, version],
  );

  const recipientIds = recipients.map((recipient) => recipient.id).sort((a, b) => a - b);

  const getRecipientColorKey = (recipientId: number) =>
    getRecipientColor(recipientIds.indexOf(recipientId));

  return (
    <EnvelopeRenderContext.Provider
      value={{
        version,
        envelopeStatus: envelope.status,
        envelopeType: envelope.type,
        currentEnvelopeItem,
        fields: fields ?? [],
        signatures: signatures ?? [],
        recipients,
        getRecipientColorKey,
        renderError,
        setRenderError,
        overrideSettings,
        viewerControls,
      }}
    >
      {children}
    </EnvelopeRenderContext.Provider>
  );
};
