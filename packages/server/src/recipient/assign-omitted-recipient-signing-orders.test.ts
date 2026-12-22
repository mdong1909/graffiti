import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import {
  assignOmittedRecipientSigningOrders,
  resolveReplacedRecipientSigningOrders,
} from "./assign-omitted-recipient-signing-orders.ts";

const signer = (signingOrder?: number | null, id?: number) => ({
  id,
  role: RecipientRole.SIGNER,
  signingOrder,
});

const cc = () => ({ role: RecipientRole.CC, signingOrder: undefined });

const ordersOf = (recipients: Array<{ signingOrder?: number | null }>) =>
  recipients.map((recipient) => recipient.signingOrder);

describe("assignOmittedRecipientSigningOrders", () => {
  it("numbers omitted orders after the highest explicit order, in request order", () => {
    const result = assignOmittedRecipientSigningOrders({
      recipients: [signer(), signer(4), signer(), signer(1)],
    });

    expect(ordersOf(result)).toEqual([5, 4, 6, 1]);
  });

  it("continues after the highest order already on the envelope and never numbers CC recipients", () => {
    const result = assignOmittedRecipientSigningOrders({
      recipients: [cc(), signer(), signer()],
      existingRecipients: [signer(2), signer(7), cc()],
    });

    expect(ordersOf(result)).toEqual([undefined, 8, 9]);
  });

  it("numbers a signing recipient sent with a null order", () => {
    const result = assignOmittedRecipientSigningOrders({
      recipients: [signer(null)],
      existingRecipients: [signer(3)],
    });

    expect(ordersOf(result)).toEqual([4]);
  });
});

describe("resolveReplacedRecipientSigningOrders", () => {
  const existingRecipients: Array<{
    id: number;
    role: RecipientRole;
    signingOrder: number | null;
  }> = [
    {
      id: 10,
      role: RecipientRole.SIGNER,
      signingOrder: 1,
    },
    {
      id: 11,
      role: RecipientRole.SIGNER,
      signingOrder: 2,
    },
  ];

  it("keeps the persisted order of a recipient whose order was omitted", () => {
    const { recipients, requestedOrderRecipients } = resolveReplacedRecipientSigningOrders({
      recipients: [signer(undefined, 11), signer(undefined, 10)],
      existingRecipients,
    });

    expect(ordersOf(recipients)).toEqual([2, 1]);
    expect(requestedOrderRecipients).toEqual([]);
  });

  it("numbers new recipients after the kept ones and reports explicitly requested orders", () => {
    const { recipients, requestedOrderRecipients } = resolveReplacedRecipientSigningOrders({
      recipients: [signer(undefined, 10), signer(), signer(5, 11), signer()],
      existingRecipients,
    });

    expect(ordersOf(recipients)).toEqual([1, 6, 5, 7]);
    expect(requestedOrderRecipients).toEqual([recipients[2]]);
  });

  it("numbers a persisted CC turned into a signing role when its order is omitted", () => {
    const { recipients, requestedOrderRecipients } = resolveReplacedRecipientSigningOrders({
      recipients: [signer(undefined, 10), signer(undefined, 11), signer(undefined, 12)],
      existingRecipients: [
        ...existingRecipients,
        {
          id: 12,
          role: RecipientRole.CC,
          signingOrder: null,
        },
      ],
    });

    expect(ordersOf(recipients)).toEqual([1, 2, 3]);
    expect(requestedOrderRecipients).toEqual([]);
  });

  it("does not report an unchanged persisted order as requested", () => {
    const { requestedOrderRecipients } = resolveReplacedRecipientSigningOrders({
      recipients: [signer(1, 10), signer(3)],
      existingRecipients,
    });

    expect(ordersOf(requestedOrderRecipients)).toEqual([3]);
  });
});
