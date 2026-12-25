import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { nodes, toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import { Notice } from "@graffiti/ui/Notice";
import { Suspense, useMemo } from "react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { PdfReader } from "../../files/pdf-reader";
import { DocumentRendererView, documentRendererRequest } from "../editor/views";
import { EnvelopeGenericPageRenderer } from "../viewer/envelope-generic-page-renderer";
import {
  EnvelopeRenderProvider,
  useCurrentEnvelopeRender,
} from "../viewer/envelope-render-provider";

type FileSigningPdfProps = {
  /** The version of the file people see, which is what they download. */
  pdfId: string;
  /** Its request for signatures, a draft or out for signing. */
  envelopeId: string;
};

/** A file's PDF with the fields its signers fill in, and the signatures there are so far. */
export const FileSigningPdf = (props: FileSigningPdfProps) => (
  <Suspense key={props.envelopeId} fallback={<PdfReader pdfId={props.pdfId} />}>
    <FileSigningPdfContent {...props} />
  </Suspense>
);

const FileSigningPdfContent = ({ pdfId, envelopeId }: FileSigningPdfProps) => {
  const { envelope: envelopeRef } = usePageRequest(documentRendererRequest(envelopeId));
  const record = useView(DocumentRendererView, envelopeRef);

  const rendered = useMemo(
    () =>
      record && {
        envelope: toEditorEnvelope(record),
        signatures: nodes(record.fieldSignatures).map((signature) => ({
          fieldId: signature.id,
          signatureImageAsBase64: signature.signatureImageAsBase64,
          typedSignature: signature.typedSignature,
        })),
      },
    [record],
  );

  if (!rendered) {
    return <PdfReader pdfId={pdfId} />;
  }

  const { envelope, signatures } = rendered;

  return (
    <EnvelopeRenderProvider
      version="current"
      envelope={envelope}
      envelopeItems={envelope.envelopeItems}
      token={undefined}
      fields={envelope.fields}
      signatures={envelope.status === DocumentStatus.PENDING ? signatures : undefined}
      recipients={envelope.recipients}
      overrideSettings={{
        showRecipientSigningStatus: true,
        showRecipientTooltip: true,
      }}
    >
      <PdfWithFields pdfId={pdfId} />
    </EnvelopeRenderProvider>
  );
};

const PdfWithFields = ({ pdfId }: Pick<FileSigningPdfProps, "pdfId">) => {
  const { currentEnvelopeItem, renderError } = useCurrentEnvelopeRender();

  if (renderError) {
    return (
      <Notice tone="danger" title={PDF_VIEWER_ERROR_MESSAGES.preview.title}>
        {PDF_VIEWER_ERROR_MESSAGES.preview.description}
      </Notice>
    );
  }

  return (
    <PdfReader
      key={currentEnvelopeItem?.id}
      pdfId={pdfId}
      // The fields were placed on signing's own copy, which a draft can replace.
      data={currentEnvelopeItem?.data}
      pageRenderer={EnvelopeGenericPageRenderer}
    />
  );
};
