import { describe, expect, it } from "vite-plus/test";

import { RecipientRole } from "../records/enums.ts";
import { findAccountRecipient, sortRecipientsForSigningOrder } from "./recipients.ts";

describe("findAccountRecipient", () => {
  it("prefers the place linked to the account to one with its address, and never takes another's", () => {
    const linked = { userId: 7, email: "old@example.com" };
    const addressed = { userId: null, email: "agent@example.com" };
    const others = { userId: 9, email: "agent@example.com" };
    const viewer = { userId: 7, userEmail: "agent@example.com" };

    expect(findAccountRecipient({ recipients: [addressed, linked], ...viewer })).toBe(linked);
    expect(findAccountRecipient({ recipients: [others, addressed], ...viewer })).toBe(addressed);
    expect(findAccountRecipient({ recipients: [others], ...viewer })).toBeUndefined();
  });
});

describe("recipient signing order helpers", () => {
  it("sorts CC recipients after ordered active recipients", () => {
    const recipients = [
      { id: 1, role: RecipientRole.CC, signingOrder: 1 },
      { id: 2, role: RecipientRole.SIGNER, signingOrder: 2 },
      { id: 3, role: RecipientRole.SIGNER, signingOrder: 1 },
    ];

    expect(sortRecipientsForSigningOrder(recipients).map((recipient) => recipient.id)).toEqual([
      3, 2, 1,
    ]);
  });

  it("keeps original order when recipients have the same signing order", () => {
    const recipients = [
      { id: 2, role: RecipientRole.SIGNER, signingOrder: 1 },
      { id: 1, role: RecipientRole.SIGNER, signingOrder: 1 },
    ];

    expect(sortRecipientsForSigningOrder(recipients).map((recipient) => recipient.id)).toEqual([
      2, 1,
    ]);
  });

  it("sorts CC recipients without a signing order after numbered ones, by id", () => {
    const recipients = [
      { id: 3, role: RecipientRole.CC, signingOrder: null },
      { id: 2, role: RecipientRole.CC, signingOrder: null },
      { id: 5, role: RecipientRole.SIGNER, signingOrder: 9 },
    ];

    expect(sortRecipientsForSigningOrder(recipients).map((recipient) => recipient.id)).toEqual([
      5, 2, 3,
    ]);
  });
});
