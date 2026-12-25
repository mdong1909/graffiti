import { describe, expect, it } from "vite-plus/test";

import { FieldType, RecipientRole } from "../records/enums.ts";
import { describeMissingForSigning, getRecipientLabel } from "./signing-request.ts";

const NAMEY = {
  id: 1,
  name: "Namey McFakerson",
  email: "namey@example.com",
  role: RecipientRole.SIGNER,
};
const PAT = { id: 2, name: "", email: "pat@example.com", role: RecipientRole.SIGNER };
const COPIED = { id: 3, name: "Copied", email: "copied@example.com", role: RecipientRole.CC };

const signatureFor = (recipientId: number) => ({ recipientId, type: FieldType.SIGNATURE });

describe("getRecipientLabel", () => {
  it("falls back from the name to the email to the place in the list", () => {
    const nobody = { ...PAT, email: "" };
    const recipients = [NAMEY, PAT, nobody];

    expect(recipients.map((recipient) => getRecipientLabel(recipient, recipients))).toEqual([
      "Namey McFakerson",
      "pat@example.com",
      "Signer 3",
    ]);
  });
});

describe("describeMissingForSigning", () => {
  it("asks for a signer when there are only copies to send", () => {
    expect(describeMissingForSigning([COPIED], [])).toBe("Add someone who signs");
  });

  it("asks for an email before anything on the page", () => {
    expect(describeMissingForSigning([NAMEY, { ...PAT, email: "" }], [])).toBe(
      "Add an email for Signer 2",
    );
  });

  it("names every signer with no signature field, whatever else they fill in", () => {
    const fields = [{ recipientId: 1, type: FieldType.DATE }];

    expect(describeMissingForSigning([NAMEY, PAT, COPIED], fields)).toBe(
      "Add a signature field for Namey McFakerson and pat@example.com",
    );
  });

  it("is ready once every signer has one, with none needed for a copy", () => {
    expect(
      describeMissingForSigning([NAMEY, PAT, COPIED], [signatureFor(1), signatureFor(2)]),
    ).toBeNull();
  });
});
