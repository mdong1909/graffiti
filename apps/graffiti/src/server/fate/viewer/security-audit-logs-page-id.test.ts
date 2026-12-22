import { describe, expect, it } from "vite-plus/test";

import {
  parseSecurityAuditLogsPageId,
  securityAuditLogsPageId,
} from "./security-audit-logs-page-id";

describe("securityAuditLogsPageId", () => {
  it("keys the page by user, page and page size", () => {
    expect(securityAuditLogsPageId(7, { page: 3, perPage: 20 })).toBe("[7,3,20]");
  });

  it("falls back to the first page of ten for missing or malformed arguments", () => {
    expect(securityAuditLogsPageId(7, undefined)).toBe("[7,1,10]");
    expect(securityAuditLogsPageId(7, { page: -2, perPage: 5000 })).toBe("[7,1,10]");
    expect(securityAuditLogsPageId(7, "page=2")).toBe("[7,1,10]");
  });
});

describe("parseSecurityAuditLogsPageId", () => {
  it("reads back the id it made", () => {
    expect(
      parseSecurityAuditLogsPageId(securityAuditLogsPageId(7, { page: 2, perPage: 50 })),
    ).toEqual({
      userId: 7,
      page: 2,
      perPage: 50,
    });
  });

  it("refuses ids that are not a user, page and page size", () => {
    expect(parseSecurityAuditLogsPageId("not json")).toBeNull();
    expect(parseSecurityAuditLogsPageId("[7,2]")).toBeNull();
    expect(parseSecurityAuditLogsPageId('["7",2,10]')).toBeNull();
    expect(parseSecurityAuditLogsPageId("[7,2,500]")).toBeNull();
  });
});
