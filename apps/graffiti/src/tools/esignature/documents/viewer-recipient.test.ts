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
const ESTATE = "estate@example.test";

const findFor = (
  recipients: Array<ReturnType<typeof asked>>,
  {
    status = DocumentStatus.PENDING,
    teamEmail,
  }: { status?: DocumentStatus; teamEmail?: string } = {},
) => {
  const { recipient, canOpenLink } = findViewerRecipient({
    status,
    recipients,
    userId: 7,
    userEmail: AGENT,
    teamEmail,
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

  it("lets someone sign for the estate's email only when they may", () => {
    expect(findFor([asked(ESTATE)], { teamEmail: ESTATE })).toEqual({
      email: ESTATE,
      canOpenLink: true,
    });
    expect(findFor([asked(ESTATE)])).toEqual({ email: undefined, canOpenLink: false });
  });

  it("picks whichever of their two places is still to be signed", () => {
    expect(findFor([asked(ESTATE, { signed: true }), asked(AGENT)], { teamEmail: ESTATE })).toEqual(
      {
        email: AGENT,
        canOpenLink: true,
      },
    );
    expect(findFor([asked(ESTATE), asked(AGENT, { signed: true })], { teamEmail: ESTATE })).toEqual(
      {
        email: ESTATE,
        canOpenLink: true,
      },
    );
  });

  it("offers no link once it ran out, they signed or the document is closed", () => {
    const closed = { email: AGENT, canOpenLink: false };

    expect(findFor([asked(AGENT, { expired: true })])).toEqual(closed);
    expect(findFor([asked(AGENT, { signed: true })])).toEqual(closed);
    expect(findFor([asked(AGENT)], { status: DocumentStatus.CANCELLED })).toEqual(closed);
  });
});
