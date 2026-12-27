import { describe, expect, it } from "vite-plus/test";

import { RecipientRole } from "../records/enums.ts";
import { findAccountRecipient, sortRecipientsForSigningOrder } from "./recipients.ts";

describe("findAccountRecipient", () => {
  const team = { userId: null, email: "estate@example.com" };
  const agent = { userId: null, email: "agent@example.com" };

  it("prefers the person's own address to the team's, whichever comes first", () => {
    const options = { userId: 7, userEmail: agent.email, teamEmail: team.email };

    expect(findAccountRecipient({ recipients: [team, agent], ...options })).toBe(agent);
    expect(findAccountRecipient({ recipients: [team], ...options })).toBe(team);
  });

  it("leaves the team's place alone for someone who may not use it", () => {
    expect(
      findAccountRecipient({ recipients: [team], userId: 7, userEmail: agent.email }),
    ).toBeUndefined();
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
