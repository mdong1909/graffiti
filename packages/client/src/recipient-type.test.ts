import {
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getRecipientAvatarStatus, RecipientStatusType } from "./recipient-type.ts";

const signed = {
  role: RecipientRole.SIGNER,
  signingStatus: SigningStatus.SIGNED,
  readStatus: ReadStatus.OPENED,
  sendStatus: SendStatus.SENT,
};

describe("getRecipientAvatarStatus", () => {
  it("shows someone who signed as completed", () => {
    expect(getRecipientAvatarStatus(signed)).toBe(RecipientStatusType.COMPLETED);
  });

  it("never shows someone in CC as having signed, though they're stored as signed", () => {
    expect(getRecipientAvatarStatus({ ...signed, role: RecipientRole.CC })).toBe(
      RecipientStatusType.UNSIGNED,
    );
  });
});
