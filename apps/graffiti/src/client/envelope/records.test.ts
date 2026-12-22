import { describe, expect, it } from "vite-plus/test";

import type { DocumentRowData } from "./records";
import {
  EMPTY_DOCUMENT_STATS,
  parseDocumentStats,
  toDocumentAuditLog,
  toDocumentRow,
} from "./records";

const recipient = {
  id: 7,
  envelopeId: "envelope_1",
  email: "signer@example.com",
  name: "Signer",
  role: "SIGNER",
  token: "token_1",
  readStatus: "OPENED",
  signingStatus: "NOT_SIGNED",
  sendStatus: "SENT",
  signingOrder: null,
  rejectionReason: null,
  authOptions: '{"accessAuth":[],"actionAuth":[]}',
  signedAt: null,
  expiresAt: "2026-03-01T10:00:00.000Z",
  expirationNotifiedAt: null,
  documentDeletedAt: null,
};

const row = (overrides: Partial<DocumentRowData> = {}): DocumentRowData => ({
  envelopeId: "envelope_1",
  teamId: 3,
  teamUrl: "acme",
  title: "Contract",
  status: "PENDING",
  visibility: "EVERYONE",
  source: "DOCUMENT",
  externalId: null,
  folderId: null,
  userId: 9,
  ownerName: "Owner",
  ownerEmail: "owner@example.com",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
  completedAt: null,
  deletedAt: null,
  recipients: JSON.stringify([recipient]),
  ...overrides,
});

describe("toDocumentRow", () => {
  it("rebuilds the owner, team, dates and recipients the table reads", () => {
    const document = toDocumentRow(row());

    expect(document.user).toEqual({
      id: 9,
      name: "Owner",
      email: "owner@example.com",
    });
    expect(document.team).toEqual({
      id: 3,
      url: "acme",
    });
    expect(document.createdAt).toEqual(new Date("2026-01-01T10:00:00.000Z"));
    expect(document.recipients[0]).toMatchObject({
      email: "signer@example.com",
      token: "token_1",
      expiresAt: new Date("2026-03-01T10:00:00.000Z"),
      authOptions: {
        accessAuth: [],
        actionAuth: [],
      },
    });
  });

  it("shows no recipients when their text does not parse", () => {
    expect(toDocumentRow(row({ recipients: "{broken" })).recipients).toEqual([]);
    expect(toDocumentRow(row({ recipients: '[{"id":"x"}]' })).recipients).toEqual([]);
  });
});

describe("parseDocumentStats", () => {
  it("counts nothing when the stats do not parse", () => {
    expect(parseDocumentStats("nope")).toEqual(EMPTY_DOCUMENT_STATS);
    expect(parseDocumentStats('{"DRAFT":1}')).toEqual(EMPTY_DOCUMENT_STATS);
  });
});

describe("toDocumentAuditLog", () => {
  it("drops an entry whose data does not match its event type", () => {
    expect(
      toDocumentAuditLog({
        id: "log_1",
        envelopeId: "envelope_1",
        type: "DOCUMENT_OPENED",
        data: '{"unexpected":true}',
        name: null,
        email: null,
        userId: null,
        userAgent: null,
        ipAddress: null,
        createdAt: "2026-01-01T10:00:00.000Z",
      }),
    ).toBeNull();
  });
});
