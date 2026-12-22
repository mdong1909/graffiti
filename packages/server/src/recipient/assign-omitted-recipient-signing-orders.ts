import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { hasSigningOrder, isCcRecipient } from "@graffiti/shared/utils/recipients.ts";

type OrderableRecipient = Pick<Recipient, "role"> & { signingOrder?: number | null };

type AssignOmittedRecipientSigningOrdersOptions<T> = {
  recipients: Array<T>;
  existingRecipients?: Array<OrderableRecipient>;
};

/**
 * Numbers signing recipients created without an order after the highest
 * explicit order on the envelope, in request order.
 */
export const assignOmittedRecipientSigningOrders = <T extends OrderableRecipient>({
  recipients,
  existingRecipients = [],
}: AssignOmittedRecipientSigningOrdersOptions<T>): Array<T> => {
  let highestOrder = 0;

  for (const recipient of [...existingRecipients, ...recipients]) {
    if (hasSigningOrder(recipient)) {
      highestOrder = Math.max(highestOrder, recipient.signingOrder);
    }
  }

  let nextOrder = highestOrder + 1;

  return recipients.map((recipient) => {
    if (isCcRecipient(recipient) || hasSigningOrder(recipient)) {
      return recipient;
    }

    const signingOrder = nextOrder;

    nextOrder += 1;

    return { ...recipient, signingOrder };
  });
};

type ReplacementRecipient = OrderableRecipient & { id?: number | null };

type ResolveReplacedRecipientSigningOrdersOptions<T> = {
  recipients: Array<T>;
  existingRecipients: Array<Pick<Recipient, "id" | "role" | "signingOrder">>;
};

/**
 * Resolves signing orders for a full recipient replacement (`set*Recipients`):
 * a persisted recipient whose order was omitted keeps it, and every other
 * signing recipient without one (new, or a CC turned into a signing role) is
 * numbered after the highest order.
 *
 * `requestedOrderRecipients` is the subset whose order differs from what was
 * persisted — the only entries that can form a new signing group.
 */
export const resolveReplacedRecipientSigningOrders = <T extends ReplacementRecipient>({
  recipients,
  existingRecipients,
}: ResolveReplacedRecipientSigningOrdersOptions<T>): {
  recipients: Array<T>;
  requestedOrderRecipients: Array<T>;
} => {
  const persistedById = new Map(existingRecipients.map((recipient) => [recipient.id, recipient]));

  const findPersisted = (recipient: T) =>
    typeof recipient.id === "number" ? persistedById.get(recipient.id) : undefined;

  const preserved = recipients.map((recipient) => {
    const persisted = findPersisted(recipient);

    if (!persisted || hasSigningOrder(recipient) || !hasSigningOrder(persisted)) {
      return recipient;
    }

    return { ...recipient, signingOrder: persisted.signingOrder };
  });

  const resolved = assignOmittedRecipientSigningOrders({ recipients: preserved });

  const requestedOrderRecipients = resolved.filter((_recipient, index) => {
    const requested = recipients[index];
    const persisted = findPersisted(requested);

    return (
      hasSigningOrder(requested) &&
      (!persisted || persisted.signingOrder !== requested.signingOrder)
    );
  });

  return { recipients: resolved, requestedOrderRecipients };
};
