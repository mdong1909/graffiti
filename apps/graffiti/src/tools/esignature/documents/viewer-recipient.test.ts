import { DocumentStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { findViewerRecipient } from "./viewer-recipient";

const HOUR = 60 * 60 * 1000;

const asked = (
  email: string,
  changes: { userId?: number; signed?: boolean; expired?: boolean } = {},
) => ({
  email,
  userId: changes.userId ?? null,
  signingStatus: changes.signed ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
  expiresAt: new Date(Date.now() + (changes.expired ? -HOUR : HOUR)),
});

const AGENT = "agent@example.test";

const findFor = (
  recipients: Array<ReturnType<typeof asked>>,
  { status = DocumentStatus.PENDING }: { status?: DocumentStatus } = {},
) => {
  const { recipient, canOpenLink } = findViewerRecipient({
    status,
    recipients,
    userId: 7,
    userEmail: AGENT,
  });

  return { email: recipient?.email, canOpenLink };
};

describe("findViewerRecipient", () => {
  it("keeps the signing link with the account when the address changes hands", () => {
    expect(findFor([asked("old@example.test", { userId: 7 })])).toEqual({
      email: "old@example.test",
      canOpenLink: true,
    });
    expect(findFor([asked(AGENT, { userId: 9 })])).toEqual({
      email: undefined,
      canOpenLink: false,
    });
  });

  it("picks whichever of their two places is still to be signed", () => {
    const linked = "old@example.test";

    expect(findFor([asked(linked, { userId: 7, signed: true }), asked(AGENT)])).toEqual({
      email: AGENT,
      canOpenLink: true,
    });
    expect(findFor([asked(linked, { userId: 7 }), asked(AGENT, { signed: true })])).toEqual({
      email: linked,
      canOpenLink: true,
    });
  });

  it("offers no link once it ran out, they signed or the document is closed", () => {
    const closed = { email: AGENT, canOpenLink: false };

    expect(findFor([asked(AGENT, { expired: true })])).toEqual(closed);
    expect(findFor([asked(AGENT, { signed: true })])).toEqual(closed);
    expect(findFor([asked(AGENT)], { status: DocumentStatus.CANCELLED })).toEqual(closed);
  });
});
