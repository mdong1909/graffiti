import type { MergeVendorsInput } from "@graffiti/shared/vendors/inputs.ts";
import { haveDifferentUens } from "@graffiti/shared/vendors/vendor.ts";
import { asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  equipment,
  estateMemberInvites,
  estateMembers,
  files,
  issueVendors,
  notifications,
  projectVendors,
  tenderInvites,
  vendorAliases,
  vendorCategories,
  vendorComments,
  vendorContacts,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { lockVendor, refuse } from "./change-vendor.server";
import { findContractorVendors } from "./contractor-vendors.server";
import { lockVendorNames } from "./find-or-create-vendor.server";
import { requireVendorsTeam } from "./require-vendors-team.server";
import { startFindingLogo } from "./start-finding-logo.server";
import { deletePicture } from "./vendor-logo.server";

/** Gives everything one vendor has to another, for good. Its name still finds the one that stays. */
export const mergeVendors = async (userId: number, { id, mergedId }: MergeVendorsInput) => {
  const estateId = await requireVendorsTeam(userId, "vendors.merge");

  if (id === mergedId) {
    throw refuse("Pick another vendor to merge.");
  }

  const unusedLogoId = await db.transaction(async (tx) => {
    await lockVendorNames(tx, estateId);
    await lockInvitesOf(tx, [id, mergedId]);

    const kept = await lockVendor(tx, estateId, id);
    const merged = await lockVendor(tx, estateId, mergedId);

    if (haveDifferentUens(kept, merged)) {
      throw refuse("They have different UENs, so they’re different companies.");
    }

    // Merging would show one company's contractors what is shared with the other.
    const contractorVendors = await findContractorVendors(tx, estateId);

    if (contractorVendors.some((vendor) => vendor.id === id || vendor.id === mergedId)) {
      throw refuse("People from one of these vendors have access. End it before you merge them.");
    }

    await moveLinks(tx, { id, mergedId });
    await tx.delete(vendors).where(eq(vendors.id, mergedId));
    await tx.insert(vendorAliases).values({
      estateId,
      vendorId: id,
      name: merged.name,
    });

    // Only once the other is gone, because no two can have one UEN.
    if (merged.uen !== null) {
      await tx
        .update(vendors)
        .set({
          uen: merged.uen,
        })
        .where(eq(vendors.id, id));
    }

    const takesLogo = !kept.isLogoChosen && (merged.isLogoChosen || kept.logoImageId === null);

    if (takesLogo) {
      await tx
        .update(vendors)
        .set({
          logoImageId: merged.logoImageId,
          logoWebsite: merged.logoWebsite,
          isLogoChosen: merged.isLogoChosen,
        })
        .where(eq(vendors.id, id));
    }

    await recordEvent(tx, {
      kind: "vendors.merged",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: kept.name,
        merged: merged.name,
      },
    });

    return takesLogo ? kept.logoImageId : merged.logoImageId;
  });

  await deletePicture(unusedLogoId);
  await startFindingLogo(id);
};

/** A bid locks its invite and then its vendor. In the other order here, a merge could cost a vendor their bid. */
const lockInvitesOf = async (tx: Tx, vendorIds: ReadonlyArray<string>) => {
  await tx
    .select({
      id: tenderInvites.id,
    })
    .from(tenderInvites)
    .where(inArray(tenderInvites.vendorId, [...vendorIds]))
    .orderBy(asc(tenderInvites.id))
    .for("no key update");
};

const moveLinks = async (tx: Tx, { id, mergedId }: MergeVendorsInput) => {
  const moved = { vendorId: id };

  await tx
    .update(files)
    .set({
      brokerId: id,
    })
    .where(eq(files.brokerId, mergedId));
  await tx.update(files).set(moved).where(eq(files.vendorId, mergedId));
  await tx
    .update(files)
    .set({
      uploadedByVendorId: id,
    })
    .where(eq(files.uploadedByVendorId, mergedId));
  await tx.update(estateMembers).set(moved).where(eq(estateMembers.vendorId, mergedId));
  await tx.update(estateMemberInvites).set(moved).where(eq(estateMemberInvites.vendorId, mergedId));
  await tx.update(equipment).set(moved).where(eq(equipment.vendorId, mergedId));
  await tx.update(tenderInvites).set(moved).where(eq(tenderInvites.vendorId, mergedId));
  await tx.update(vendorAliases).set(moved).where(eq(vendorAliases.vendorId, mergedId));

  await tx.update(vendorComments).set(moved).where(eq(vendorComments.vendorId, mergedId));
  await tx
    .update(notifications)
    .set({
      thingId: id,
    })
    .where(eq(notifications.thingId, mergedId));

  // What both have stays once.
  const onIssues = await tx
    .delete(issueVendors)
    .where(eq(issueVendors.vendorId, mergedId))
    .returning();

  if (onIssues.length > 0) {
    await tx
      .insert(issueVendors)
      .values(onIssues.map((link) => ({ ...link, ...moved })))
      .onConflictDoNothing();
  }

  // Only past ones, since nobody from either has access.
  const onProjects = await tx
    .delete(projectVendors)
    .where(eq(projectVendors.vendorId, mergedId))
    .returning();

  if (onProjects.length > 0) {
    await tx
      .insert(projectVendors)
      .values(onProjects.map((link) => ({ ...link, ...moved })))
      .onConflictDoNothing();
  }

  const inCategories = await tx
    .delete(vendorCategories)
    .where(eq(vendorCategories.vendorId, mergedId))
    .returning();

  if (inCategories.length > 0) {
    await tx
      .insert(vendorCategories)
      .values(inCategories.map((link) => ({ ...link, ...moved })))
      .onConflictDoNothing();
  }

  const contacts = await tx
    .delete(vendorContacts)
    .where(eq(vendorContacts.vendorId, mergedId))
    .returning();

  if (contacts.length > 0) {
    await tx
      .insert(vendorContacts)
      .values(contacts.map((contact) => ({ ...contact, ...moved })))
      .onConflictDoNothing();
  }
};
