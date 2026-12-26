import {
  DocumentSigningOrder,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import {
  getRecipientsInActiveSigningStep,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { envelopes, notifications } from "../../../db/schema/index";
import type { events, recipients } from "../../../db/schema/index";
import { getEventActor, notify } from "../../server/notifications/notify";
import { esignatureEvents } from "./events";

/** Tells a contract's sender how signing goes, its signers how it ended, and whoever signs next that it's their turn. */
export const tellOfContract = async (tx: Tx, event: typeof events.$inferSelect) => {
  const { kind, teamId, thingId } = event;
  const envelope = await findContract(tx, thingId);
  const notice = {
    teamId,
    thingId,
    actor: getEventActor(event),
  };

  switch (kind) {
    case "esignature.sent":
    case "esignature.signerReplaced":
      await tellWhoseTurn(tx, event, envelope);
      break;

    case "esignature.signed":
      await notify(tx, {
        ...notice,
        kind,
        userIds: [envelope.userId],
        data: esignatureEvents.kinds[kind].data.parse(event.data),
      });
      await tellWhoseTurn(tx, event, envelope);
      break;

    case "esignature.refused":
    case "esignature.cancelled":
    case "esignature.completed":
      await notify(tx, {
        ...notice,
        kind,
        userIds: [envelope.userId, ...getAccounts(envelope.recipients)],
        data: esignatureEvents.kinds[kind].data.parse(event.data),
      });
      break;
    default:
  }
};

/** Tells a contract's sender that a signer's time ran out. */
export const tellOfExpiry = async (
  tx: Tx,
  { envelopeId, name, email }: Pick<RecipientRow, "envelopeId" | "name" | "email">,
) => {
  const { teamId, userId, title } = await findContract(tx, envelopeId);

  await notify(tx, {
    kind: "esignature.expired",
    teamId,
    userIds: [userId],
    actor: null,
    thingId: envelopeId,
    data: {
      title,
      signer: name || email,
    },
  });
};

type RecipientRow = typeof recipients.$inferSelect;

const findContract = async (tx: Tx, id: string) => {
  const envelope = await tx.query.envelopes.findFirst({
    where: eq(envelopes.id, id),
    with: {
      documentMeta: true,
      recipients: true,
    },
  });

  if (!envelope) {
    throw new Error(`There is no contract ${id}.`);
  }

  return envelope;
};

type Contract = Awaited<ReturnType<typeof findContract>>;

/** Tells the signers whose turn has just come. */
const tellWhoseTurn = async (
  tx: Tx,
  event: typeof events.$inferSelect,
  { id, teamId, title, documentMeta, signatureLevel, recipients: everyone }: Contract,
) => {
  const isSequential = documentMeta.signingOrder === DocumentSigningOrder.SEQUENTIAL;
  const strictlySequential = isTspEnvelope({ signatureLevel });
  const next = isSequential
    ? getRecipientsInActiveSigningStep(everyone, { strictlySequential }).filter((recipient) =>
        isRecipientTurnBySigningOrder(everyone, recipient, { strictlySequential }),
      )
    : everyone.filter(({ signingStatus }) => signingStatus === SigningStatus.NOT_SIGNED);

  if (event.kind === "esignature.signed") {
    const hasStarted = everyone.some(
      ({ signingStatus, signingOrder }) =>
        signingStatus === SigningStatus.SIGNED &&
        next.some((recipient) => recipient.signingOrder === signingOrder),
    );

    // It was already the turn of everyone who can sign at the same time as the one who just did.
    if (!isSequential || (hasStarted && !strictlySequential)) {
      return;
    }
  }

  const told = await tx
    .select({
      userId: notifications.userId,
    })
    .from(notifications)
    .where(and(eq(notifications.thingId, id), eq(notifications.kind, "esignature.yourTurn")));
  // Whoever sent it to themselves knows.
  const knowing = new Set([
    ...told.map(({ userId }) => userId),
    ...(event.kind === "esignature.signed" ? [] : [event.actorId]),
  ]);

  await notify(tx, {
    kind: "esignature.yourTurn",
    teamId,
    userIds: getAccounts(next).filter((userId) => !knowing.has(userId)),
    actor: null,
    thingId: id,
    data: {
      title,
    },
  });
};

/** The people who have to sign and have an account. A copy asks nothing of anyone. */
const getAccounts = (signers: ReadonlyArray<RecipientRow>) =>
  signers.flatMap(({ userId, role }) =>
    userId !== null && role !== RecipientRole.CC ? userId : [],
  );
