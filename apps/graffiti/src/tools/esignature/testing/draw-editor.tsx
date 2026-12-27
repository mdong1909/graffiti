import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import type { ComponentProps } from "react";
import { expect, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SessionProvider } from "~/client/auth/session";
import { TeamProvider } from "~/client/team/team-provider";

import { EnvelopeEditor } from "../editor/envelope-editor";
import { EnvelopeEditorProvider } from "../editor/envelope-editor-provider";
import type { EnvelopeEditorTransport } from "../editor/envelope-editor-provider";
import { EnvelopeEditorRenderProviderWrapper } from "../editor/envelope-editor-renderer-provider-wrapper";
import { PageWithoutServer, loadExamplePdf } from "./browser-page";
import { makeRecipient } from "./make-recipient";
import { waitForPage } from "./page-canvas";

/** The whole editor, on an envelope kept in the test's memory. */
export const drawEditor = async (
  envelopeOverrides: Partial<TEditorEnvelope> = {},
  transportOverrides: (
    transport: EnvelopeEditorTransport,
  ) => Partial<EnvelopeEditorTransport> = () => ({}),
  /** Answers what the editor asks of the server itself, such as sending the document. */
  fate?: ComponentProps<typeof PageWithoutServer>["fate"],
  loadPdf = loadExamplePdf,
) => {
  let saved = makeEnvelope(envelopeOverrides);
  let nextRecipientId = 100;

  const transport: EnvelopeEditorTransport = {
    saveEnvelope: async ({ data, meta }) => {
      saved = {
        ...saved,
        title: data?.title ?? saved.title,
        documentMeta: {
          ...saved.documentMeta,
          signingOrder: meta?.signingOrder ?? saved.documentMeta.signingOrder,
        },
      };

      return saved;
    },
    setRecipients: async ({ recipients }) => {
      const stored = recipients.map(({ id, clientId, ...recipient }) => ({
        ...makeRecipient({ id: id ?? nextRecipientId++, ...recipient }),
        clientId,
      }));

      saved = {
        ...saved,
        recipients: stored,
        fields: saved.fields.filter(({ recipientId }) =>
          stored.some(({ id }) => id === recipientId),
        ),
      };

      return stored;
    },
    setFields: async ({ fields }) => {
      saved = {
        ...saved,
        fields: fields.map((field) => ({
          ...makeField({ id: field.id, type: field.type, recipientId: field.recipientId }),
          page: field.page,
          positionX: String(field.positionX),
          positionY: String(field.positionY),
          width: String(field.width),
          height: String(field.height),
          fieldMeta: field.fieldMeta ?? null,
        })),
      };

      return saved.fields;
    },
    renameEnvelopeItem: async ({ title = "" }) => {
      saved = {
        ...saved,
        envelopeItems: saved.envelopeItems.map((item) => ({ ...item, title })),
      };
    },
    loadEnvelope: async () => saved,
  };

  const pdf = await loadPdf();

  vi.stubGlobal("fetch", async () => new Response(pdf));

  renderInBrowser(
    <PageWithoutServer fate={fate}>
      <SessionProvider
        initialSession={SESSION}
        loadSession={async () => SESSION}
        loadTeam={async () => TEAM}
        pathname="/"
      >
        <TeamProvider team={TEAM}>
          <EnvelopeEditorProvider
            initialEnvelope={saved}
            transport={{ ...transport, ...transportOverrides(transport) }}
          >
            <EnvelopeEditorRenderProviderWrapper>
              <EnvelopeEditor fileId="file_1" />
            </EnvelopeEditorRenderProviderWrapper>
          </EnvelopeEditorProvider>
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );

  await waitForPage();

  return {
    /** What was saved, once every change waiting to be sent has been, as when the tab closes. */
    readSaved: async () => {
      window.dispatchEvent(new Event("beforeunload"));
      await expect
        .poll(() => page.getByTestId("envelope-editor").element().getAttribute("aria-busy"))
        .toBe("false");

      return saved;
    },
  };
};

const ENVELOPE_ID = "envelope_1";
const LONG_AGO = new Date("2026-01-01T00:00:00Z");

export const makeEnvelope = (overrides: Partial<TEditorEnvelope> = {}): TEditorEnvelope => ({
  id: ENVELOPE_ID,
  status: DocumentStatus.DRAFT,
  title: "Lease",
  completedAt: null,
  deletedAt: null,
  authOptions: null,
  userId: SESSION.user.id,
  estateId: TEAM.id,
  documentMeta: {
    id: "meta_1",
    signingOrder: DocumentSigningOrder.PARALLEL,
    distributionMethod: DocumentDistributionMethod.EMAIL,
    message: null,
    timezone: "Etc/UTC",
    dateFormat: "yyyy-MM-dd",
  },
  recipients: [makeRecipient({ id: 1, name: "Ann", email: "ann@example.com" })],
  fields: [],
  envelopeItems: [
    { id: "item_1", envelopeId: ENVELOPE_ID, title: "Lease", documentDataId: "data_1" },
  ],
  team: { id: TEAM.id },
  user: { id: SESSION.user.id, name: SESSION.user.name, email: SESSION.user.email },
  ...overrides,
});

export type EditorField = TEditorEnvelope["fields"][number];

export const makeField = ({
  id = "field_1",
  ...field
}: Pick<EditorField, "type"> & Partial<EditorField>): EditorField => ({
  id,
  envelopeId: ENVELOPE_ID,
  envelopeItemId: "item_1",
  recipientId: 1,
  page: 1,
  positionX: "10",
  positionY: "10",
  width: "20",
  height: "5",
  customText: "",
  inserted: false,
  fieldMeta: null,
  ...field,
});

export const TEAM = {
  id: 1,
  name: "Estate",
  createdAt: LONG_AGO,
  updatedAt: LONG_AGO,
  avatarImageId: null,
  ownerUserId: 1,
  access: { role: EstateMemberRole.AGENT, isAdmin: false },
  teamEmail: null,
  hasMap: true,
};

export const SESSION = {
  session: { id: 1, expiresAt: LONG_AGO },
  user: {
    id: 1,
    name: "Me",
    email: "me@example.com",
    emailVerified: true,
    avatarImageId: null,
    twoFactorEnabled: false,
    signature: null,
    whatsappNumber: null,
    banned: false,
  },
  team: TEAM,
};
