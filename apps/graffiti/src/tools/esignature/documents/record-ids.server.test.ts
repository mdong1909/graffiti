import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { describe, expect, it } from "vite-plus/test";

import {
  envelopeRecordId,
  parseEnvelopeRecordId,
  pageRecordId,
  parsePageRecordId,
  ZDocumentAuditLogsPageFiltersSchema,
} from "./record-ids.server";

describe("parseEnvelopeRecordId", () => {
  it("reads back the team and the envelope an id was made from", () => {
    expect(parseEnvelopeRecordId(envelopeRecordId(12, "envelope_abc:def"))).toEqual({
      estateId: 12,
      envelopeId: "envelope_abc:def",
    });
  });

  it("refuses an id without a team or an envelope", () => {
    expect(parseEnvelopeRecordId("envelope_abc")).toBeNull();
    expect(parseEnvelopeRecordId("team:envelope_abc")).toBeNull();
    expect(parseEnvelopeRecordId("0:envelope_abc")).toBeNull();
    expect(parseEnvelopeRecordId("12:")).toBeNull();
  });
});

describe("pageRecordId", () => {
  it("gives the same id for the same filters in any key order", () => {
    const first = pageRecordId(ZDocumentAuditLogsPageFiltersSchema, {
      estateId: 1,
      page: 2,
      envelopeId: "envelope_1",
    });
    const second = pageRecordId(ZDocumentAuditLogsPageFiltersSchema, {
      envelopeId: "envelope_1",
      page: 2,
      estateId: 1,
    });

    expect(first).toBe(second);
    expect(parsePageRecordId(ZDocumentAuditLogsPageFiltersSchema, first)).toEqual({
      estateId: 1,
      page: 2,
      envelopeId: "envelope_1",
    });
  });

  it("refuses filters out of range", () => {
    for (const outOfRange of [{ perPage: 101 }, { perPage: 0 }, { page: 0 }]) {
      const filters = { estateId: 1, envelopeId: "envelope_1", ...outOfRange };

      expect(() => pageRecordId(ZDocumentAuditLogsPageFiltersSchema, filters)).toThrow(
        expect.objectContaining({
          code: AppErrorCode.INVALID_BODY,
        }),
      );
    }
  });
});

describe("parsePageRecordId", () => {
  it("answers null for an id that is not one of its pages", () => {
    expect(parsePageRecordId(ZDocumentAuditLogsPageFiltersSchema, "not json")).toBeNull();
    expect(parsePageRecordId(ZDocumentAuditLogsPageFiltersSchema, '{"estateId":1}')).toBeNull();
  });
});
