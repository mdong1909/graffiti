import { optimiseLogo } from "@graffiti/server/images/avatar.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { getVendorWebsite } from "@graffiti/shared/vendors/website.ts";
import { and, asc, eq, isNull, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { avatarImages, vendorContacts, vendors } from "../../../db/schema/index";
import { lockVendor, refuse } from "./change-vendor.server";
import { requireVendorsTeam } from "./require-vendors-team.server";

/** Takes the logo someone picked, or their word that it has none. Nothing looks for another after that. */
export const setVendorLogo = async (
  userId: number,
  { id, bytes }: { id: string; bytes: Uint8Array | null },
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");

  // Before anything is stored for a vendor that isn't theirs.
  await db.transaction(async (tx) => await lockVendor(tx, estateId, id));

  const logoImageId = bytes && (await keepPicture(await redraw(bytes)));

  const oldImageId = await db.transaction(async (tx) => {
    const vendor = await lockVendor(tx, estateId, id);

    await tx
      .update(vendors)
      .set({
        logoImageId,
        isLogoChosen: true,
      })
      .where(eq(vendors.id, id));

    return vendor.logoImageId;
  });

  await deletePicture(oldImageId);

  return logoImageId;
};

/** The site to look for a vendor's logo on. Null when it was looked at already, or there is nothing to look for. */
export const findSiteToCheck = async (id: string) => {
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, id));

  if (!vendor || vendor.isLogoChosen) {
    return null;
  }

  const website = await readWebsite(db, id);

  return website === vendor.logoWebsite ? null : website;
};

const readWebsite = async (reader: Pick<Tx, "select">, id: string) => {
  const contacts = await reader
    .select({
      email: vendorContacts.email,
    })
    .from(vendorContacts)
    .where(eq(vendorContacts.vendorId, id))
    .orderBy(asc(vendorContacts.createdAt), asc(vendorContacts.id));

  return getVendorWebsite(contacts);
};

type FindIcon = (website: string) => Promise<Uint8Array | null>;

type SiteToCheck = {
  id: string;
  /** From `findSiteToCheck`. */
  website: string;
};

/** Gives a vendor the icon its site has. Throws when the site doesn't answer, to try again. */
export const findVendorLogo = async ({ id, website }: SiteToCheck, findIcon: FindIcon) => {
  const icon = await findIcon(website);

  await saveFoundLogo({ id, website }, icon && (await keepPicture(await optimiseLogo(icon))));
};

/** After the last try, so the site isn't asked again every day. */
export const recordNoLogo = async ({ id, website }: SiteToCheck) => {
  await saveFoundLogo({ id, website }, null);
};

/** Vendors whose site nobody has looked at: ones from before there were logos, or added by an invite. */
export const findVendorsToCheck = async (limit: number) => {
  const rows = await db
    .select({
      id: vendors.id,
      email: vendorContacts.email,
    })
    .from(vendors)
    .innerJoin(vendorContacts, eq(vendorContacts.vendorId, vendors.id))
    .where(
      and(
        isNull(vendors.logoWebsite),
        eq(vendors.isLogoChosen, false),
        isNull(vendors.archivedAt),
        ne(vendorContacts.email, ""),
      ),
    )
    .orderBy(asc(vendors.id));

  const ids = rows.flatMap(({ id, email }) => (getVendorWebsite([{ email }]) ? [id] : []));

  return [...new Set(ids)].slice(0, limit);
};

/** Deletes a picture nothing shows any more, and its file. */
export const deletePicture = async (imageId: string | null) => {
  if (imageId === null) {
    return;
  }

  const [deleted] = await db.delete(avatarImages).where(eq(avatarImages.id, imageId)).returning();

  if (!deleted) {
    return;
  }

  try {
    await getStorageProvider().deleteFile(deleted.key);
  } catch (error) {
    // What the person did is saved, and nothing links to the file.
    logger.warn({ err: error }, "Failed to delete a vendor's old logo");
  }
};

/**
 * While its site was being read, someone may have picked one, deleted the vendor or changed where its site is, or
 * another lookup may have finished.
 */
const saveFoundLogo = async ({ id, website }: SiteToCheck, imageId: string | null) => {
  const unusedImageId = await db.transaction(async (tx) => {
    const [vendor] = await tx.select().from(vendors).where(eq(vendors.id, id)).for("update");

    if (
      !vendor ||
      vendor.isLogoChosen ||
      vendor.logoWebsite === website ||
      (await readWebsite(tx, id)) !== website
    ) {
      return imageId;
    }

    await tx
      .update(vendors)
      .set({
        logoImageId: imageId,
        logoWebsite: website,
      })
      .where(eq(vendors.id, id));

    return vendor.logoImageId;
  });

  await deletePicture(unusedImageId);
};

const redraw = async (bytes: Uint8Array) => {
  try {
    return await optimiseLogo(bytes);
  } catch (error) {
    logger.warn({ err: error }, "Couldn't read an uploaded logo");

    throw refuse("That picture couldn’t be read. Try another one.");
  }
};

const keepPicture = async (body: Uint8Array) => {
  const { key } = await getStorageProvider().uploadFile({
    name: "logo.jpg",
    type: "image/jpeg",
    body,
  });
  const [{ id }] = await db
    .insert(avatarImages)
    .values({
      key,
    })
    .returning({
      id: avatarImages.id,
    });

  return id;
};
