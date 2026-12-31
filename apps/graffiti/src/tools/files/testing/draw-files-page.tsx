import {
  DocumentDistributionMethod,
  DocumentStatus,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { Box } from "@mantine/core";
import { Suspense } from "react";
import { expect, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SessionProvider } from "../../../client/auth/session";
import { createAnsweredFate, listOf } from "../../../client/fate/answer-fate";
import { TeamProvider } from "../../../client/team/team-provider";
import { useSearchParams } from "../../../client/url/use-search-params";
import type { RecipientData } from "../../esignature/documents/records";
import { loadExamplePdf, PageWithoutServer } from "../../esignature/testing/browser-page";
import type { EditorField } from "../../esignature/testing/draw-editor";
import { makeEnvelope, SESSION, TEAM } from "../../esignature/testing/draw-editor";
import { EstateUploads, EstateUploadsNotice } from "../file-upload";
import { FilesList } from "../files-list";
import { SEARCH_PARAM } from "../paths";
import { useFilesPage } from "../use-files-page";
import type { CategoryRow, FileRow } from "../views";

type NamedFile = Partial<FileRow> & Pick<FileRow, "id" | "name">;

type SignatureRequest = {
  id: string;
  fileId: string;
  status: DocumentStatus;
  /** The agent shares the links, so nobody is emailed. */
  isByLinks?: boolean;
  recipient?: Partial<RecipientData>;
  /** On the first page. */
  fields?: ReadonlyArray<EditorField>;
  /** What was typed to sign, by the field it's in. */
  typedSignatures?: Readonly<Record<string, string>>;
};

type FilesPageOptions = {
  files: ReadonlyArray<NamedFile>;
  categories?: ReadonlyArray<CategoryRow>;
  /** The vendors there are to pick from. */
  vendorNames?: Array<string>;
  /** Where files are emailed to. */
  filesEmail?: string | null;
  /** The files' requests for signatures, a file's last one last. */
  requests?: ReadonlyArray<SignatureRequest>;
  /** The words inside each file, by its id. */
  words?: Readonly<Record<string, string>>;
  /** The id of the file that an upload is a copy of, by its SHA-256. */
  copies?: Readonly<Record<string, string>>;
  role?: EstateMemberRole;
  address?: string;
};

/**
 * The Files page, with the panel a file opens in, on files kept in the test's memory. Every answer is what the server
 * would say after the writes so far; what each write does there is tested beside it.
 */
export const drawFilesPage = async ({
  files,
  categories: firstCategories = [],
  vendorNames = [],
  filesEmail = null,
  requests = [],
  words = {},
  copies = {},
  role = EstateMemberRole.AGENT,
  address = "/files",
}: FilesPageOptions) => {
  let savedFiles = files.map(makeFile);
  let savedRequests = [...requests];
  let categories = [...firstCategories];
  const resentIn = new Set<string>();

  const readFiles = () =>
    savedFiles.map((file): FileRow => {
      const ids = savedRequests.filter(({ fileId }) => fileId === file.id).map(({ id }) => id);
      const last = savedRequests.findLast(({ fileId }) => fileId === file.id);

      return {
        ...file,
        envelopeId: last?.id ?? null,
        envelopeStatus: last?.status ?? null,
        earlierEnvelopeIds: ids.slice(0, -1),
      };
    });

  let beforeTagging: Pick<FileRow, "categories" | "unsureCategories"> = {
    categories: [],
    unsureCategories: [],
  };
  const namesOf = (ids: unknown) =>
    Array.isArray(ids)
      ? categories.filter(({ id }) => ids.includes(id)).map(({ name }) => name)
      : [];

  const readRequest = (id: unknown) => {
    const request = savedRequests.find((candidate) => candidate.id === id);

    return request ? makeEnvelopeRecord(request) : null;
  };

  const changeFile = (id: unknown, change: Partial<FileRow>) => {
    savedFiles = savedFiles.map((file) => (file.id === id ? { ...file, ...change } : file));

    return readFiles().find((file) => file.id === id);
  };

  const fate = createAnsweredFate({
    files: () => ({
      id: "files",
      files: listOf(readFiles()),
      categories: listOf([...categories]),
      vendorNames,
      filesEmail,
    }),
    file: ({ id }) => readFiles().find((file) => file.id === id) ?? null,
    fileSearch: ({ query }) => ({
      id: String(query),
      fileIds: Object.keys(words).filter((id) => words[id].includes(String(query))),
    }),
    fileCopy: ({ sha256 }) => {
      const copy = savedFiles.find(({ id }) => id === copies[String(sha256)]);

      return copy && { id: String(sha256), fileId: copy.id, name: copy.name };
    },
    envelope: ({ id }) => readRequest(id),
    documentAuditLogs: ({ envelopeId }) => makeAuditLogsPage(String(envelopeId), resentIn),
    "envelope.redistribute": ({ envelopeId }) => {
      resentIn.add(String(envelopeId));

      return readRequest(envelopeId);
    },
    "file.update": ({ id, description, vendor }) =>
      changeFile(id, {
        ...(typeof description === "string" && { description }),
        ...(typeof vendor === "string" && { vendor, vendorId: `vendor_${vendor}` }),
      }),
    "category.create": ({ name }) => {
      const category: CategoryRow = {
        id: `category_${String(name)}`,
        name: String(name),
        description: `Documents about ${String(name)}`,
        aliases: [],
        filingRules: [],
        rulesEnabled: true,
        color: "blue",
      };

      categories = [...categories, category];

      return category;
    },
    "file.setCategories": ({ id, add, remove, undoToken }) => {
      const file = savedFiles.find((each) => each.id === id);

      if (undoToken) {
        return changeFile(id, beforeTagging);
      }

      beforeTagging = {
        categories: file?.categories ?? [],
        unsureCategories: file?.unsureCategories ?? [],
      };

      const added = namesOf(add);
      const changed = new Set([...added, ...namesOf(remove)]);
      const keepRest = (names: ReadonlyArray<string>) => names.filter((name) => !changed.has(name));

      return changeFile(id, {
        categories: [...keepRest(beforeTagging.categories), ...added],
        unsureCategories: keepRest(beforeTagging.unsureCategories),
      });
    },
    "file.trash": ({ id }) =>
      changeFile(id, { deletedOn: TODAY, deletedBy: SESSION.user.name, goneOn: "2026-02-01" }),
    "envelope.cancel": ({ envelopeId }) => {
      savedRequests = savedRequests.map((request) =>
        request.id === envelopeId ? { ...request, status: DocumentStatus.CANCELLED } : request,
      );

      return readRequest(envelopeId);
    },
  });

  const pdf = await loadExamplePdf();

  vi.stubGlobal("fetch", async () => new Response(pdf));

  const team = {
    ...TEAM,
    access: {
      role,
      isAdmin: false,
    },
  };
  const session = {
    ...SESSION,
    team,
  };

  await renderPageInBrowser(
    <PageWithoutServer fate={fate} address={address}>
      <SessionProvider
        initialSession={session}
        loadSession={async () => session}
        loadTeam={async () => team}
        pathname="/files"
      >
        <TeamProvider team={team}>
          <EstateUploads takesDrops>
            <HeaderSearch />
            <Box component="main" p="md">
              <Suspense>
                <FilesAfterFullLoad />
              </Suspense>
            </Box>
            <EstateUploadsNotice />
          </EstateUploads>
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );

  await expect.element(page.getByRole("heading", { name: "Files" })).toBeVisible();
};

/**
 * Reads what's in the cache, as on a full page load. After a navigation the panel reads everything again as it opens,
 * which would hide what a change forgot to read again.
 */
const FilesAfterFullLoad = () => {
  const { files, categories, filesEmail, refetch } = useFilesPage("cache-first");

  return (
    <FilesList
      files={files}
      categories={categories}
      filesEmail={filesEmail}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};

/** Stands in for the search in the app's header, which puts its words in the address. */
const HeaderSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  return (
    <input
      aria-label="Search files"
      value={searchParams.get(SEARCH_PARAM) ?? ""}
      onChange={(event) => void setSearchParams({ [SEARCH_PARAM]: event.currentTarget.value })}
    />
  );
};

const TODAY = "2026-01-02";
const LONG_AGO = "2026-01-01T00:00:00.000Z";

/** An uploaded file nobody was asked to sign. */
export const makeFile = (file: NamedFile): FileRow => ({
  description: "",
  vendor: null,
  broker: null,
  brokerId: null,
  filingPattern: null,
  example: null,
  vendorId: null,
  categories: [],
  unsureCategories: [],
  areCategoriesChecked: true,
  addedOn: "2026-01-01",
  addedBy: SESSION.user.name,
  signedOn: null,
  deletedOn: null,
  deletedBy: null,
  goneOn: null,
  canDelete: true,
  pdfId: `pdf_${file.id}`,
  isPdf: !file.isPhoto,
  isPhoto: false,
  hasPreview: false,
  envelopeId: null,
  envelopeStatus: null,
  earlierEnvelopeIds: [],
  tenderId: null,
  lockedUntil: null,
  signedCount: 0,
  signerCount: 1,
  isYourTurn: false,
  signers: [],
  issues: [],
  activity: [],
  ...file,
});

const makeEnvelopeRecord = ({
  id,
  fileId,
  status,
  isByLinks,
  recipient,
  fields = [],
  typedSignatures = {},
}: SignatureRequest) => ({
  id: `${TEAM.id}:${id}`,
  envelopeId: id,
  fileId,
  estateId: TEAM.id,
  title: "Lease",
  status,
  userId: SESSION.user.id,
  ownerName: SESSION.user.name,
  ownerEmail: SESSION.user.email,
  createdAt: LONG_AGO,
  updatedAt: LONG_AGO,
  completedAt: null,
  deletedAt: null,
  leftRecipientIds: "[]",
  authOptions: "null",
  documentMeta: JSON.stringify({
    ...makeEnvelope({ recipients: [], fields: [] }).documentMeta,
    distributionMethod: isByLinks
      ? DocumentDistributionMethod.NONE
      : DocumentDistributionMethod.EMAIL,
  }),
  fields: listOf(
    fields.map((field) => ({
      ...field,
      envelopeId: id,
      envelopeItemId: `item_${id}`,
      fieldMeta: JSON.stringify(field.fieldMeta),
    })),
  ),
  fieldSignatures: listOf(
    Object.entries(typedSignatures).map(([fieldId, typedSignature]) => ({
      id: fieldId,
      signatureImageAsBase64: null,
      typedSignature,
    })),
  ),
  recipients: listOf([makeRecipient(id, recipient)]),
  envelopeItems: listOf([
    {
      id: `item_${id}`,
      envelopeId: id,
      title: "Lease",
      documentDataId: "data_1",
    },
  ]),
});

const makeRecipient = (envelopeId: string, recipient?: Partial<RecipientData>): RecipientData => ({
  userId: null,
  id: 1,
  envelopeId,
  email: "ann@example.com",
  name: "Ann",
  role: RecipientRole.SIGNER,
  token: `token_${envelopeId}`,
  readStatus: ReadStatus.NOT_OPENED,
  signingStatus: SigningStatus.NOT_SIGNED,
  sendStatus: SendStatus.SENT,
  signingOrder: 1,
  rejectionReason: null,
  authOptions: "null",
  signedAt: null,
  expiresAt: null,
  expirationNotifiedAt: null,
  documentDeletedAt: null,
  ...recipient,
});

/** Only resends are kept. */
const makeAuditLogsPage = (envelopeId: string, resentIn: ReadonlySet<string>) => ({
  id: `${envelopeId}:${resentIn.size}`,
  count: resentIn.has(envelopeId) ? 1 : 0,
  currentPage: 1,
  perPage: 10,
  totalPages: 1,
  nextCursor: null,
  logs: listOf(resentIn.has(envelopeId) ? [makeResendLog(envelopeId)] : []),
});

const makeResendLog = (envelopeId: string) => ({
  id: `log_${envelopeId}`,
  envelopeId,
  type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
  data: JSON.stringify({
    emailType: "SIGNING_REQUEST",
    recipientEmail: "ann@example.com",
    recipientName: "Ann",
    recipientRole: RecipientRole.SIGNER,
    recipientId: 1,
    isResending: true,
  }),
  name: SESSION.user.name,
  email: SESSION.user.email,
  userId: SESSION.user.id,
  userAgent: CHROME,
  ipAddress: "192.0.2.1",
  createdAt: LONG_AGO,
});

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
