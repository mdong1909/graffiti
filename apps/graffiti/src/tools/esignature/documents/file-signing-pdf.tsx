import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { nodes, toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import { Notice } from "@graffiti/ui/Notice";
import { Suspense, useMemo } from "react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { FilePdfReader } from "../../files/pdf-reader";
import { DocumentRendererView, documentRendererRequest } from "../editor/views";
import { EnvelopeGenericPageRenderer } from "../viewer/envelope-generic-page-renderer";
import {
  EnvelopeRenderProvider,
  useCurrentEnvelopeRender,
} from "../viewer/envelope-render-provider";

type FileSigningPdfProps = {
  /** The version of the file people see, which is what they download. */
  pdfId: string;
  /** The address of a picture of its first page, to show until the PDF is there. */
  picture?: string;
  /** Its request for signatures, a draft or out for signing. */
  envelopeId: string;
};

/** A file's PDF with the fields its signers fill in, and the signatures there are so far. */
export const FileSigningPdf = (props: FileSigningPdfProps) => (
  <Suspense
    key={props.envelopeId}
    // Not the plain PDF, which would be fetched only to be replaced by signing's copy.
    fallback={<FilePdfReader pdfId={props.pdfId} picture={props.picture} data={null} />}
  >
    <FileSigningPdfContent {...props} />
  </Suspense>
);

const FileSigningPdfContent = ({ pdfId, picture, envelopeId }: FileSigningPdfProps) => {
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
    return <FilePdfReader pdfId={pdfId} picture={picture} />;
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
      <PdfWithFields pdfId={pdfId} picture={picture} />
    </EnvelopeRenderProvider>
  );
};

const PdfWithFields = ({ pdfId, picture }: Pick<FileSigningPdfProps, "pdfId" | "picture">) => {
  const { currentEnvelopeItem, renderError } = useCurrentEnvelopeRender();

  if (renderError) {
    return (
      <Notice tone="danger" title={PDF_VIEWER_ERROR_MESSAGES.preview.title}>
        {PDF_VIEWER_ERROR_MESSAGES.preview.description}
      </Notice>
    );
  }

  return (
    <FilePdfReader
      key={currentEnvelopeItem?.id}
      pdfId={pdfId}
      picture={picture}
      // The fields were placed on signing's own copy, which a draft can replace.
      data={currentEnvelopeItem?.data}
      pageRenderer={EnvelopeGenericPageRenderer}
    />
  );
};
