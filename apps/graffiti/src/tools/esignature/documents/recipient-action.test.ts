import {
  DocumentDistributionMethod,
  DocumentSigningOrder,
  DocumentStatus,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { makeRecipient } from "../testing/make-recipient";
import { getRecipientAction } from "./recipient-action";

const ann = { ...makeRecipient({ id: 1, signingOrder: 1 }), userId: null };
const bob = { ...makeRecipient({ id: 2, signingOrder: 2 }), userId: null };

type Request = Parameters<typeof getRecipientAction>[0]["envelope"];

const sent = (overrides: Partial<Request> = {}): Request => ({
  status: DocumentStatus.PENDING,
  documentMeta: {
    signingOrder: DocumentSigningOrder.PARALLEL,
    distributionMethod: DocumentDistributionMethod.EMAIL,
  },
  leftRecipientIds: [],
  recipients: [ann, bob],
  ...overrides,
});

const inOrder = {
  signingOrder: DocumentSigningOrder.SEQUENTIAL,
  distributionMethod: DocumentDistributionMethod.EMAIL,
};
const byLinks = {
  signingOrder: DocumentSigningOrder.SEQUENTIAL,
  distributionMethod: DocumentDistributionMethod.NONE,
};

const actionFor = (envelope: Request, recipient = ann, canSend = true) =>
  getRecipientAction({ envelope, recipient, canSend });

describe("getRecipientAction", () => {
  it("resends an emailed request, only to someone whose turn it is", () => {
    expect(actionFor(sent(), bob)).toBe("resend");
    expect(actionFor(sent({ documentMeta: inOrder }), ann)).toBe("resend");
    expect(actionFor(sent({ documentMeta: inOrder }), bob)).toBeNull();

    const annSigned = { ...ann, signingStatus: SigningStatus.SIGNED };

    expect(actionFor(sent({ documentMeta: inOrder, recipients: [annSigned, bob] }), bob)).toBe(
      "resend",
    );
  });

  it("copies the link of a request shared by links, and renews one that ran out", () => {
    const expired = { ...ann, expiresAt: new Date("2020-01-01") };

    expect(actionFor(sent({ documentMeta: byLinks }), ann)).toBe("copy-link");
    expect(actionFor(sent({ documentMeta: byLinks }), bob)).toBe("copy-link");
    expect(actionFor(sent({ documentMeta: byLinks }), expired)).toBe("renew-link");
    expect(actionFor(sent(), expired)).toBe("resend");
  });

  it("replaces a signer whose account is off", () => {
    expect(actionFor(sent({ leftRecipientIds: [1] }))).toBe("replace");
  });

  it("offers nothing to someone who can't send, or once there's nobody to wait for", () => {
    expect(actionFor(sent(), ann, false)).toBeNull();
    expect(actionFor(sent({ documentMeta: byLinks }), ann, false)).toBeNull();
    expect(actionFor(sent(), { ...ann, signingStatus: SigningStatus.SIGNED })).toBeNull();
    expect(actionFor(sent(), { ...ann, role: RecipientRole.CC })).toBeNull();
    expect(actionFor(sent({ status: DocumentStatus.CANCELLED }))).toBeNull();
  });
});
