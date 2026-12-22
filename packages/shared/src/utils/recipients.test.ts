import { describe, expect, it } from "vite-plus/test";

import { RecipientRole } from "../records/enums.ts";
import { isAssistantLastSigner, sortRecipientsForSigningOrder } from "./recipients.ts";

describe("recipient signing order helpers", () => {
  it("sorts CC recipients after ordered active recipients", () => {
    const recipients = [
      { id: 1, role: RecipientRole.CC, signingOrder: 1 },
      { id: 2, role: RecipientRole.SIGNER, signingOrder: 2 },
      { id: 3, role: RecipientRole.APPROVER, signingOrder: 1 },
    ];

    expect(sortRecipientsForSigningOrder(recipients).map((recipient) => recipient.id)).toEqual([
      3, 2, 1,
    ]);
  });

  it("keeps original order when recipients have the same signing order", () => {
    const recipients = [
      { id: 2, role: RecipientRole.SIGNER, signingOrder: 1 },
      { id: 1, role: RecipientRole.APPROVER, signingOrder: 1 },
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

  it("detects an assistant anywhere in the last signing step (groups)", () => {
    expect(
      isAssistantLastSigner([
        { role: RecipientRole.SIGNER, signingOrder: 1 },
        { role: RecipientRole.ASSISTANT, signingOrder: 2 },
        { role: RecipientRole.SIGNER, signingOrder: 2 },
      ]),
    ).toBe(true);

    expect(
      isAssistantLastSigner([
        { role: RecipientRole.ASSISTANT, signingOrder: 1 },
        { role: RecipientRole.SIGNER, signingOrder: 1 },
        { role: RecipientRole.SIGNER, signingOrder: 2 },
      ]),
    ).toBe(false);
  });

  it("checks whether the last non-CC recipient is an assistant", () => {
    expect(
      isAssistantLastSigner([
        { role: RecipientRole.SIGNER },
        { role: RecipientRole.ASSISTANT },
        { role: RecipientRole.CC },
      ]),
    ).toBe(true);

    expect(
      isAssistantLastSigner([
        { role: RecipientRole.ASSISTANT },
        { role: RecipientRole.SIGNER },
        { role: RecipientRole.CC },
      ]),
    ).toBe(false);
  });
});
