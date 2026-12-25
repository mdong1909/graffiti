import type { SessionState } from "@graffiti/shared/types/session-user.ts";
import { FateRequestError } from "@nkzw/fate/server";
import { describe, expect, it } from "vite-plus/test";

import { createFateContext, requireViewer } from "./context";

const REQUEST_METADATA = {
  ipAddress: "203.0.113.7",
  userAgent: "test-agent",
};

const sessionFor = ({ banned = false }: { banned?: boolean } = {}): SessionState => ({
  session: {
    id: 1,
    expiresAt: new Date("2027-01-01T00:00:00.000Z"),
  },
  user: {
    id: 7,
    name: "Ada",
    email: "ada@example.com",
    emailVerified: true,
    avatarImageId: null,
    twoFactorEnabled: false,
    signature: null,
    whatsappNumber: null,
    banned,
  },
});

const createBannedContext = () =>
  createFateContext({
    sessionState: sessionFor({ banned: true }),
    sessionCreatedAt: null,
    requestMetadata: REQUEST_METADATA,
    loadMembership: async () => null,
  });

describe("createFateContext", () => {
  it("refuses a disabled user whose session is still alive", () => {
    expect(createBannedContext).toThrow(FateRequestError);
    expect(createBannedContext).toThrow(
      expect.objectContaining({
        code: "FORBIDDEN",
        issues: {
          appError: expect.objectContaining({
            code: "ACCOUNT_DISABLED",
          }),
        },
      }),
    );
  });

  it("records the signed-in user as the audit user of the request", () => {
    const ctx = createFateContext({
      sessionState: sessionFor(),
      sessionCreatedAt: null,
      requestMetadata: REQUEST_METADATA,
      loadMembership: async () => null,
    });

    expect(ctx.metadata).toEqual({
      requestMetadata: REQUEST_METADATA,
      source: "app",
      auth: "session",
      auditUser: {
        id: 7,
        name: "Ada",
        email: "ada@example.com",
      },
    });
  });
});

describe("requireViewer", () => {
  it("refuses a signed-out request as unauthorized", () => {
    const ctx = createFateContext({
      sessionState: null,
      sessionCreatedAt: null,
      requestMetadata: REQUEST_METADATA,
      loadMembership: async () => null,
    });

    expect(() => requireViewer(ctx)).toThrow(
      expect.objectContaining({
        code: "UNAUTHORIZED",
      }),
    );
  });
});
