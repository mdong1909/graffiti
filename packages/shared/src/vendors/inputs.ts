import { z } from "zod";

import { isUen, normalizeUen } from "./uen.ts";

/**
 * Far more than anyone types: merges and tender invites add contacts too, and a vendor over the limit couldn't be saved
 * at all.
 */
export const MAX_CONTACTS = 500;

export const ZVendorNameSchema = z
  .string()
  .trim()
  .min(1, { message: "Give the vendor a name" })
  .max(255);

const ZUenSchema = z
  .string()
  .transform(normalizeUen)
  .refine(isUen, { message: "That isn’t a UEN. One looks like 201912345K." });

const ZContactInputSchema = z
  .object({
    name: z.string().trim().max(255),
    role: z.string().trim().max(255),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .refine((email) => email === "" || z.email().safeParse(email).success, {
        message: "That isn’t an email address",
      }),
    phone: z.string().trim().max(50),
  })
  .refine(({ name, email, phone }) => name !== "" || email !== "" || phone !== "", {
    message: "Add a name, an email or a phone number",
    path: ["name"],
  });

const ZContactsSchema = z
  .array(ZContactInputSchema)
  .max(MAX_CONTACTS)
  .refine(
    (contacts) => {
      const emails = contacts.flatMap(({ email }) => (email === "" ? [] : [email]));

      return new Set(emails).size === emails.length;
    },
    { message: "Two contacts have the same email" },
  );

export const ZCreateVendorInputSchema = z.object({
  name: ZVendorNameSchema,
  uen: ZUenSchema.nullable(),
  categoryIds: z.array(z.string()).max(50),
  contacts: ZContactsSchema,
});

const ZContactEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  email: z.string(),
  phone: z.string(),
});

/** As it's typed. A contact with nothing in it is left out. */
export const ZVendorFormSchema = z
  .object({
    name: ZVendorNameSchema,
    /** Empty when it isn't known. */
    uen: z.string(),
    categoryIds: z.array(z.string()),
    contacts: z.array(ZContactEntrySchema),
  })
  .superRefine(({ uen, contacts }, context) => {
    if (uen.trim() !== "" && !isUen(uen)) {
      context.addIssue({
        code: "custom",
        message: "That isn’t a UEN. One looks like 201912345K.",
        path: ["uen"],
      });
    }

    for (const [index, contact] of contacts.entries()) {
      const problem = findContactProblem(contact);

      if (problem) {
        context.addIssue({
          code: "custom",
          message: problem.message,
          path: ["contacts", index, problem.part],
        });
      }
    }
  });

export type VendorFormValues = z.infer<typeof ZVendorFormSchema>;

export type ContactEntry = VendorFormValues["contacts"][number];

export const toVendorInput = ({ name, uen, categoryIds, contacts }: VendorFormValues) => ({
  name,
  uen: uen.trim() === "" ? null : uen,
  categoryIds,
  contacts: contacts
    .filter((contact) => !isBlankContact(contact))
    .map(({ name: contactName, role, email, phone }) => ({
      name: contactName,
      role,
      email,
      phone,
    })),
});

/** Nothing is typed in it, so it's left out when the vendor is saved. */
export const isBlankContact = ({ name, role, email, phone }: Omit<ContactEntry, "id">) =>
  [name, role, email, phone].every((part) => part.trim() === "");

/** Why a contact can't be saved as it's typed, and the part to change. */
export const findContactProblem = (contact: Omit<ContactEntry, "id">) => {
  const problem = isBlankContact(contact)
    ? undefined
    : ZContactInputSchema.safeParse(contact).error?.issues[0];

  return problem && { part: problem.path[0], message: problem.message };
};

/** Only what is given changes. Contacts and categories take the place of the ones there. */
export const ZUpdateVendorInputSchema = ZCreateVendorInputSchema.partial().extend({
  id: z.string(),
});

export const ZSetVendorArchivedInputSchema = z.object({
  id: z.string(),
  isArchived: z.boolean(),
});

export const ZDeleteVendorInputSchema = z.object({
  id: z.string(),
});

export const ZMergeVendorsInputSchema = z.object({
  /** The one that stays. */
  id: z.string(),
  /** The one that goes, once everything it has is the other's. */
  mergedId: z.string(),
});

export const ZContractorEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "That isn’t an email address" }).max(254));

export const ZInviteContractorsInputSchema = z.object({
  id: z.string(),
  emails: z
    .array(ZContractorEmailSchema)
    .min(1)
    .max(20)
    .transform((emails) => [...new Set(emails)]),
});

export const ZEndVendorAccessInputSchema = z.object({
  id: z.string(),
});

export const ZShareAgainInputSchema = z.object({
  id: z.string(),
  issueIds: z.array(z.string()).min(1).max(500),
});

export type InviteContractorsInput = z.infer<typeof ZInviteContractorsInputSchema>;
export type ContactInput = z.infer<typeof ZContactInputSchema>;
export type CreateVendorInput = z.infer<typeof ZCreateVendorInputSchema>;
export type UpdateVendorInput = z.infer<typeof ZUpdateVendorInputSchema>;
export type SetVendorArchivedInput = z.infer<typeof ZSetVendorArchivedInputSchema>;
export type MergeVendorsInput = z.infer<typeof ZMergeVendorsInputSchema>;
