import { describe, expect, it } from "vite-plus/test";

import { parseFieldsSave, parseRecipientsSave } from "./editor-envelope-record.ts";

const listOf = <Node>(nodes: Array<Node>) => ({
  items: nodes.map((node) => ({
    node,
  })),
});

const recipientRecord = (id: number, email: string) => ({
  id,
  envelopeId: "envelope_1",
  email,
  name: "",
  role: "SIGNER",
  token: `token-${id}`,
  readStatus: "NOT_OPENED",
  signingStatus: "NOT_SIGNED",
  sendStatus: "NOT_SENT",
  signingOrder: null,
  rejectionReason: null,
  authOptions: JSON.stringify({
    accessAuth: [],
  }),
  signedAt: "2026-01-02T03:04:05.000Z",
  expiresAt: null,
  expirationNotifiedAt: null,
  documentDeletedAt: null,
});

const fieldRecord = (fieldMeta: string) => ({
  id: "field_abcdefhiklmnorst",
  envelopeId: "envelope_1",
  envelopeItemId: "envelope_item_1",
  type: "SIGNATURE",
  recipientId: 7,
  page: 1,
  positionX: "10",
  positionY: "20",
  width: "30",
  height: "5",
  customText: "",
  inserted: false,
  fieldMeta,
});

describe("parseRecipientsSave", () => {
  it("pairs each saved recipient with the client id it was saved under and revives its dates", () => {
    const recipients = parseRecipientsSave({
      recipients: listOf([
        recipientRecord(7, "new@example.com"),
        recipientRecord(3, "kept@example.com"),
      ]),
      assignedIds: JSON.stringify([
        {
          clientId: "client-a",
          id: 7,
        },
      ]),
    });

    expect(recipients.map(({ id, clientId }) => ({ id, clientId }))).toEqual([
      {
        id: 7,
        clientId: "client-a",
      },
      {
        id: 3,
        clientId: null,
      },
    ]);
    expect(recipients[0]?.signedAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
  });

  it("refuses an answer whose assigned ids are not the expected shape", () => {
    expect(() =>
      parseRecipientsSave({
        recipients: listOf([recipientRecord(7, "new@example.com")]),
        assignedIds: JSON.stringify([
          {
            clientId: "client-a",
            id: "7",
          },
        ]),
      }),
    ).toThrow();
  });
});

describe("parseFieldsSave", () => {
  it("reads field meta from its JSON text with the schema defaults, keeping a field without meta as null", () => {
    const fields = parseFieldsSave({
      fields: listOf([
        fieldRecord("null"),
        fieldRecord(JSON.stringify({ type: "checkbox", required: true })),
      ]),
    });

    expect(fields.map((field) => field.fieldMeta)).toEqual([
      null,
      {
        type: "checkbox",
        required: true,
        direction: "vertical",
      },
    ]);
  });

  it("refuses a field whose meta is not JSON", () => {
    expect(() =>
      parseFieldsSave({
        fields: listOf([fieldRecord("{not json")]),
      }),
    ).toThrow();
  });
});
