import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import type {
  ContactInput,
  CreateVendorInput,
  SetVendorArchivedInput,
  UpdateVendorInput,
} from "@graffiti/shared/vendors/inputs.ts";
import { and, eq, inArray, ne, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  vendorAliases,
  vendorCategories,
  vendorContacts,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { tellAdminsByEmail } from "../../server/team/end-memberships";
import { hasActivePermission } from "../../server/team/get-active-team";
import { hasContractors } from "./contractor-vendors.server";
import { findVendorByName, lockVendorNames } from "./find-or-create-vendor.server";
import { findLinkedVendorIds } from "./find-vendor-links.server";
import { lockVendorAccess } from "./lock-vendor-access.server";
import { requireVendorsTeam } from "./require-vendors-team.server";
import { startFindingLogo } from "./start-finding-logo.server";
import { endVendorAccessIn } from "./vendor-access.server";
import { deletePicture } from "./vendor-logo.server";

export const createVendor = async (
  userId: number,
  { name, uen, categoryIds, contacts }: CreateVendorInput,
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");
  const id = generateDatabaseId("vendor");

  await db.transaction(async (tx) => {
    await lockVendorNames(tx, estateId);
    await refuseTakenName(tx, { estateId, id, name });
    await refuseTakenUen(tx, { estateId, id, uen });

    await tx.insert(vendors).values({
      id,
      estateId,
      name,
      uen,
      status: SuggestionStatus.APPROVED,
    });
    await setCategories(tx, { estateId, id, categoryIds });
    await setContacts(tx, id, contacts);
    await recordEvent(tx, {
      kind: "vendors.added",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: name,
      },
    });
  });
  await startFindingLogo(id);

  return id;
};

export const updateVendor = async (
  userId: number,
  { id, name, uen, categoryIds, contacts }: UpdateVendorInput,
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");

  await db.transaction(async (tx) => {
    await lockVendorNames(tx, estateId);

    const vendor = await lockVendor(tx, estateId, id);

    if (name !== undefined && name !== vendor.name) {
      await refuseTakenName(tx, { estateId, id, name });
      await rename(tx, vendor, name);
    }

    if (uen !== undefined && uen !== vendor.uen) {
      await refuseTakenUen(tx, { estateId, id, uen });
      await tx
        .update(vendors)
        .set({
          uen,
        })
        .where(eq(vendors.id, id));
    }

    if (categoryIds) {
      await setCategories(tx, { estateId, id, categoryIds });
    }

    if (contacts) {
      await setContacts(tx, id, contacts);
    }
  });

  if (contacts) {
    await startFindingLogo(id);
  }
};

/**
 * Takes a vendor out of the lists to pick from, or puts it back. Doing it twice changes nothing. Archiving ends the
 * access of its people, which only someone who manages people may do.
 */
export const setVendorArchived = async (
  userId: number,
  { id, isArchived }: SetVendorArchivedInput,
  requestMetadata: ApiRequestMetadata,
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");
  const managesPeople = await hasActivePermission(userId, "people.manage");

  const ended = await db.transaction(async (tx) => {
    const vendor = await lockVendorAccess(tx, estateId, id);

    if ((vendor.archivedAt !== null) === isArchived) {
      return [];
    }

    if (isArchived && !managesPeople && (await hasContractors(tx, { estateId, vendorId: id }))) {
      throw refuse("Its people have access, so only an admin can archive it.");
    }

    const endedMembers = isArchived
      ? await endVendorAccessIn(tx, { estateId, id, userId, requestMetadata })
      : [];

    await tx
      .update(vendors)
      .set({
        archivedAt: isArchived ? new Date() : null,
        archivedById: isArchived ? userId : null,
      })
      .where(eq(vendors.id, id));
    await recordEvent(tx, {
      kind: isArchived ? "vendors.archived" : "vendors.returned",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: vendor.name,
      },
    });

    return endedMembers;
  });

  await tellAdminsByEmail(ended);
};

/** Deletes one made by mistake. Anything that links to it keeps it. */
export const deleteVendor = async (userId: number, id: string) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");

  const logoImageId = await db.transaction(async (tx) => {
    // Nothing new can link to it from here on, by its name or its id.
    await lockVendorNames(tx, estateId);

    const vendor = await lockVendor(tx, estateId, id);

    if ((await findLinkedVendorIds(tx, [id])).has(id)) {
      throw refuse(
        "Something links to this vendor, maybe a comment or a file in the trash, so it stays.",
      );
    }

    await tx.delete(vendors).where(eq(vendors.id, id));

    return vendor.logoImageId;
  });

  await deletePicture(logoImageId);
};

/** One of the team's vendors, which nobody else can change or link to until the transaction ends. */
export const lockVendor = async (tx: Tx, estateId: number, id: string) => {
  const [vendor] = await tx
    .select()
    .from(vendors)
    .where(and(eq(vendors.id, id), eq(vendors.estateId, estateId)))
    .for("update");

  if (!vendor) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Vendor not found",
    });
  }

  return vendor;
};

/** What can't be done, said to whoever tried. */
export const refuse = (userMessage: string) =>
  new AppError(AppErrorCode.INVALID_REQUEST, {
    message: userMessage,
    userMessage,
  });

/** The old name still finds it, unless only the case changed. */
const rename = async (tx: Tx, vendor: typeof vendors.$inferSelect, name: string) => {
  await tx
    .delete(vendorAliases)
    .where(
      and(
        eq(vendorAliases.vendorId, vendor.id),
        eq(sql`lower(${vendorAliases.name})`, sql`lower(${name})`),
      ),
    );
  await tx
    .update(vendors)
    .set({
      name,
    })
    .where(eq(vendors.id, vendor.id));

  if (name.toLowerCase() !== vendor.name.toLowerCase()) {
    await tx.insert(vendorAliases).values({
      estateId: vendor.estateId,
      vendorId: vendor.id,
      name: vendor.name,
    });
  }
};

type NameOwner = {
  estateId: number;
  id: string;
};

const refuseTakenName = async (
  tx: Tx,
  { estateId, id, name }: NameOwner & Pick<CreateVendorInput, "name">,
) => {
  const taken = await findVendorByName(tx, estateId, name);

  if (taken && taken.id !== id) {
    throw refuse(
      taken.name.toLowerCase() === name.toLowerCase()
        ? `There’s already a vendor called ${taken.name}.`
        : `${taken.name} was called ${name} before. Open that one instead.`,
    );
  }
};

const refuseTakenUen = async (
  tx: Tx,
  { estateId, id, uen }: NameOwner & Pick<CreateVendorInput, "uen">,
) => {
  if (uen === null) {
    return;
  }

  const [taken] = await tx
    .select({
      name: vendors.name,
    })
    .from(vendors)
    .where(and(eq(vendors.estateId, estateId), eq(vendors.uen, uen), ne(vendors.id, id)));

  if (taken) {
    throw refuse(`${taken.name} has this UEN already, so they may be the same company.`);
  }
};

const setCategories = async (
  tx: Tx,
  { estateId, id, categoryIds }: NameOwner & Pick<CreateVendorInput, "categoryIds">,
) => {
  await tx.delete(vendorCategories).where(eq(vendorCategories.vendorId, id));

  // Another estate's are left out, and so is one deleted while the form was open.
  const found = await tx
    .select({
      categoryId: categories.id,
    })
    .from(categories)
    .where(and(eq(categories.estateId, estateId), inArray(categories.id, [...categoryIds])))
    .for("key share");

  if (found.length > 0) {
    await tx.insert(vendorCategories).values(
      found.map(({ categoryId }) => ({
        vendorId: id,
        categoryId,
      })),
    );
  }
};

const setContacts = async (tx: Tx, vendorId: string, contacts: ReadonlyArray<ContactInput>) => {
  await tx.delete(vendorContacts).where(eq(vendorContacts.vendorId, vendorId));

  if (contacts.length > 0) {
    const now = Date.now();

    await tx.insert(vendorContacts).values(
      contacts.map((contact, index) => ({
        ...contact,
        vendorId,
        // They're listed by when they were added, which keeps the order they were typed in.
        createdAt: new Date(now + index),
      })),
    );
  }
};
