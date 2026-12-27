import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { ZSignEnvelopeFieldRequestSchema } from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import type {
  TSignEnvelopeFieldRequest,
  TSignEnvelopeFieldResponse,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { extractFieldInsertionValues } from "@graffiti/shared/utils/envelope-signing.ts";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { vi } from "vite-plus/test";

import { DocumentSigningPageViewV2 } from "../signing/document-signing-page-view-v2";
import { EnvelopeSigningProvider } from "../signing/envelope-signing-provider";
import type { EnvelopeForSigningResponse } from "../signing/get-envelope-for-recipient-signing.server";
import { EnvelopeRenderProvider } from "../viewer/envelope-render-provider";
import { PageWithoutServer, loadExamplePdf } from "./browser-page";
import { makeField } from "./draw-editor";
import { waitForPage } from "./page-canvas";

type SigningPageOptions = {
  /** Runs before each save, to hold it or fail it. */
  beforeSave?: () => Promise<void>;
};

/** The page someone signs on, with what they fill in kept in the test's memory. */
export const drawSigningPage = async (
  fields: Array<Pick<Field, "id" | "type"> & Partial<Field>>,
  { beforeSave = async () => {} }: SigningPageOptions = {},
) => {
  const saved = new Map(fields.map((field) => [field.id, makeField(field)]));
  const saves: Array<TSignEnvelopeFieldRequest> = [];
  let completions = 0;

  const saveField = (request: TSignEnvelopeFieldRequest): TSignEnvelopeFieldResponse => {
    const field = saved.get(request.fieldId);

    if (!field) {
      throw new Error(`Field ${request.fieldId} isn't on the document`);
    }

    const { fieldValue } = request;
    const signedField = {
      ...field,
      ...extractFieldInsertionValues({ fieldValue, field, documentMeta: DOCUMENT_META }),
    };

    saves.push(request);
    saved.set(field.id, signedField);

    return {
      signedField: {
        ...signedField,
        signature:
          fieldValue.type === FieldType.SIGNATURE && fieldValue.value
            ? {
                id: 1,
                created: SENT_AT,
                recipientId: field.recipientId,
                fieldId: field.id,
                signatureImageAsBase64: null,
                typedSignature: fieldValue.value,
              }
            : null,
      },
    };
  };

  const pdf = await loadExamplePdf();

  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);

    if (url.endsWith("/field")) {
      const request = ZSignEnvelopeFieldRequestSchema.parse(JSON.parse(String(init?.body)));

      await beforeSave();

      return Response.json(saveField(request));
    }

    if (url.endsWith("/complete")) {
      completions += 1;

      // An answer would send the browser to the next page, and the test with it.
      return await new Promise<Response>(() => {});
    }

    return new Response(pdf);
  });

  const envelopeData = makeEnvelopeForSigning([...saved.values()]);
  const { envelope, recipient } = envelopeData;

  renderInBrowser(
    <PageWithoutServer>
      <EnvelopeSigningProvider
        envelopeData={envelopeData}
        email={recipient.email}
        fullName={recipient.name}
        confirmation={null}
      >
        <EnvelopeRenderProvider
          version="current"
          envelope={envelope}
          envelopeItems={envelope.envelopeItems}
          token={recipient.token}
        >
          <DocumentSigningPageViewV2 />
        </EnvelopeRenderProvider>
      </EnvelopeSigningProvider>
    </PageWithoutServer>,
  );

  await waitForPage();

  return {
    readSaved: (fieldId: string) => saved.get(fieldId)?.customText,
    /** Every save the page asked for, in order. */
    saves,
    countCompletions: () => completions,
  };
};

const SENT_AT = new Date("2026-01-01T00:00:00Z");

const DOCUMENT_META = {
  signingOrder: DocumentSigningOrder.PARALLEL,
  distributionMethod: DocumentDistributionMethod.EMAIL,
  timezone: "Etc/UTC",
  dateFormat: "yyyy-MM-dd",
};

const makeEnvelopeForSigning = (fields: Array<Field>): EnvelopeForSigningResponse => {
  const recipient = {
    id: 1,
    role: RecipientRole.SIGNER,
    signingStatus: SigningStatus.NOT_SIGNED,
    email: "ann@example.com",
    name: "Ann",
    documentDeletedAt: null,
    expiresAt: null,
    expirationNotifiedAt: null,
    signedAt: null,
    authOptions: null,
    signingOrder: 1,
    rejectionReason: null,
    fields,
  };

  return {
    envelope: {
      id: "envelope_1",
      status: DocumentStatus.PENDING,
      title: "Lease",
      completedAt: null,
      updatedAt: SENT_AT,
      deletedAt: null,
      authOptions: null,
      userId: 1,
      estateId: 1,
      signatureLevel: "SES",
      documentMeta: DOCUMENT_META,
      recipients: [recipient],
      envelopeItems: [
        { id: "item_1", envelopeId: "envelope_1", title: "Lease", documentDataId: "data_1" },
      ],
      team: { id: 1, name: "Estate" },
      user: { name: "Me", email: "me@example.com" },
    },
    recipient: {
      ...recipient,
      envelopeId: "envelope_1",
      readStatus: ReadStatus.OPENED,
      sendStatus: SendStatus.SENT,
      token: "token_1",
    },
    recipientSignature: null,
    isCompleted: false,
    isRejected: false,
    isExpired: false,
    isRecipientsTurn: true,
    sender: { name: "Me", email: "me@example.com" },
    settings: { includeSenderDetails: false },
  };
};
