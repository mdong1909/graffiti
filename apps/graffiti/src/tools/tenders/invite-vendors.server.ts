import { sendMail } from "@graffiti/email/mailer";
import { TenderInviteEmailTemplate } from "@graffiti/email/templates/tender-invite";
import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createElement } from "react";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { tenderInvites, tenders } from "../../../db/schema/index";
import { getEmailContext } from "../../server/email/get-email-context";
import { recordEvent } from "../../server/events/record-event";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import {
  addVendorEmail,
  findOrCreateVendor,
  lockVendorNames,
} from "../vendors/find-or-create-vendor.server";
import { isClosed } from "./is-closed.server";
import { formatBidPath, formatDeclinePath } from "./paths";
import { requireTendersTeam } from "./require-tenders-team.server";
import type {
  CreateTenderInput,
  InviteVendorsInput,
  ResendInviteInput,
  VendorInput,
} from "./schema";
import { formatZonedTime } from "./zoned-time";

/** Opens a tender and emails each vendor a link of their own. Gives the tender's id. */
export const createTender = async (
  userId: number,
  { title, description, closesAt, vendors }: CreateTenderInput,
) => {
  const estateId = await requireTendersTeam(userId, "tenders.manage");
  const closes = new Date(closesAt);

  if (closes.getTime() <= Date.now()) {
    throw refused("The deadline has already passed.");
  }

  const { tender, invites } = await db.transaction(async (tx) => {
    await lockVendorNames(tx, estateId);

    const [tender] = await tx
      .insert(tenders)
      .values({
        estateId,
        createdById: userId,
        title,
        description,
        closesAt: closes,
      })
      .returning();

    await recordEvent(tx, {
      kind: "tenders.opened",
      estateId,
      actor: {
        userId,
      },
      thingId: tender.id,
      data: {
        title,
      },
    });

    return { tender, invites: await insertInvites(tx, tender, vendors) };
  });

  await sendInvites(tender, invites);

  return tender.id;
};

export const inviteVendors = async (userId: number, { id, vendors }: InviteVendorsInput) => {
  const tender = await requireOpenTender(userId, id);

  try {
    await sendInvites(
      tender,
      await db.transaction(async (tx) => {
        // Before the event, which may lock the tender's issue.
        await lockVendorNames(tx, tender.estateId);
        await recordEvent(tx, {
          kind: "tenders.invited",
          estateId: tender.estateId,
          actor: {
            userId,
          },
          thingId: tender.id,
          data: {
            title: tender.title,
            vendors: vendors.map(({ name }) => name),
          },
        });

        return await insertInvites(tx, tender, vendors);
      }),
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw refused("One of these vendors is already invited.");
    }

    throw error;
  }
};

/** Emails a vendor a new link, to the address they were invited at, and stops the old one. Their bid stays. */
export const resendInvite = async (userId: number, { id, inviteId }: ResendInviteInput) => {
  const tender = await requireOpenTender(userId, id);
  const token = nanoid(TOKEN_LENGTH);

  const invite = await db.transaction(async (tx) => {
    const [invite] = await tx
      .update(tenderInvites)
      .set({
        tokenHash: hashString(token),
        sentAt: null,
      })
      .where(and(eq(tenderInvites.id, inviteId), eq(tenderInvites.tenderId, tender.id)))
      .returning();

    if (!invite) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Invite not found",
      });
    }

    await recordEvent(tx, {
      kind: "tenders.resent",
      estateId: tender.estateId,
      actor: {
        userId,
      },
      thingId: tender.id,
      data: {
        title: tender.title,
        vendor: invite.vendorName,
      },
    });

    return invite;
  });

  await sendInvites(tender, [{ ...invite, token }]);
};

// Long enough that nobody can guess one.
const TOKEN_LENGTH = 32;

type NewInvite = {
  id: string;
  vendorName: string;
  email: string;
  /** Goes in the email and nowhere else. */
  token: string;
};

const insertInvites = async (
  tx: Tx,
  { id: tenderId, estateId }: Pick<typeof tenders.$inferSelect, "id" | "estateId">,
  vendors: ReadonlyArray<VendorInput>,
): Promise<Array<NewInvite>> => {
  const invites: Array<NewInvite> = [];

  for (const { name, email } of vendors) {
    const token = nanoid(TOKEN_LENGTH);
    const vendorId = await findOrCreateVendor(tx, estateId, name);

    await addVendorEmail(tx, vendorId, email);

    const [{ id }] = await tx
      .insert(tenderInvites)
      .values({
        tenderId,
        vendorId,
        vendorName: name,
        email,
        tokenHash: hashString(token),
      })
      .returning({
        id: tenderInvites.id,
      });

    invites.push({ id, vendorName: name, email, token });
  }

  return invites;
};

/**
 * Sends each link now rather than in a job, whose stored payload would keep the link where the estate could read it.
 * One that fails stays marked as not sent, for someone to send again.
 */
const sendInvites = async (
  tender: typeof tenders.$inferSelect,
  invites: ReadonlyArray<NewInvite>,
) => {
  const { emailsDisabled, teamName } = await getEmailContext({ estateId: tender.estateId });

  if (emailsDisabled) {
    return;
  }

  const closesAt = formatZonedTime(tender.closesAt, await getEstateTimeZone(tender.estateId));

  await Promise.all(
    invites.map(async ({ id, vendorName, email, token }) => {
      try {
        await sendMail({
          to: email,
          subject: `${teamName} invited you to bid: ${tender.title}`,
          react: createElement(TenderInviteEmailTemplate, {
            assetBaseUrl: getAppUrl(),
            teamName,
            vendorName,
            title: tender.title,
            closesAt,
            bidLink: `${getAppUrl()}${formatBidPath(token)}`,
            declineLink: `${getAppUrl()}${formatDeclinePath(token)}`,
          }),
        });

        await db
          .update(tenderInvites)
          .set({
            sentAt: new Date(),
          })
          .where(eq(tenderInvites.id, id));
      } catch (error) {
        logger.error({ inviteId: id, error }, "Couldn't send a tender invite");
      }
    }),
  );
};

const requireOpenTender = async (userId: number, id: string) => {
  const estateId = await requireTendersTeam(userId, "tenders.manage");

  const [found] = await db
    .select({
      tender: tenders,
      isClosed,
    })
    .from(tenders)
    .where(and(eq(tenders.id, id), eq(tenders.estateId, estateId)));

  if (!found) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Tender not found",
    });
  }

  if (found.isClosed) {
    throw refused("This tender has closed.");
  }

  return found.tender;
};

const refused = (message: string) =>
  new AppError(AppErrorCode.INVALID_REQUEST, {
    message,
    userMessage: message,
  });
