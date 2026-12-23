import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { describe, expect, it } from "vite-plus/test";

import {
  envelopeRecordId,
  parseEnvelopeRecordId,
  pageRecordId,
  parsePageRecordId,
  ZDocumentsPageFiltersSchema,
  ZInboxPageFiltersSchema,
} from "./record-ids.server";

describe("parseEnvelopeRecordId", () => {
  it("reads back the team and the envelope an id was made from", () => {
    expect(parseEnvelopeRecordId(envelopeRecordId(12, "envelope_abc:def"))).toEqual({
      teamId: 12,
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
    const first = pageRecordId(ZDocumentsPageFiltersSchema, {
      teamId: 1,
      page: 2,
      status: "PENDING",
    });
    const second = pageRecordId(ZDocumentsPageFiltersSchema, {
      status: "PENDING",
      page: 2,
      teamId: 1,
      folderId: undefined,
    });

    expect(first).toBe(second);
    expect(parsePageRecordId(ZDocumentsPageFiltersSchema, first)).toEqual({
      teamId: 1,
      page: 2,
      status: "PENDING",
    });
  });

  it("refuses filters out of range or a draft inbox, as tRPC refused them", () => {
    for (const filters of [{ perPage: 101 }, { perPage: 0 }, { page: 0 }, { status: "DRAFT" }]) {
      expect(() => pageRecordId(ZInboxPageFiltersSchema, filters)).toThrow(
        expect.objectContaining({
          code: AppErrorCode.INVALID_BODY,
        }),
      );
    }
  });
});

describe("parsePageRecordId", () => {
  it("answers null for an id that is not one of its pages", () => {
    expect(parsePageRecordId(ZInboxPageFiltersSchema, "not json")).toBeNull();
    expect(parsePageRecordId(ZInboxPageFiltersSchema, '{"status":"DRAFT"}')).toBeNull();
  });
});
