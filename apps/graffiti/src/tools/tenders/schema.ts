import { z } from "zod";

/** In one go. More can be invited after. */
export const MAX_VENDORS = 50;

export const ZVendorSchema = z.object({
  name: z.string().trim().min(1).max(255),
  email: z.email().trim().toLowerCase().max(254),
});

const ZVendorsSchema = z
  .array(ZVendorSchema)
  .min(1)
  .max(MAX_VENDORS)
  .refine((vendors) => new Set(vendors.map(({ email }) => email)).size === vendors.length, {
    message: "Two vendors have the same email",
  });

export const ZCreateTenderSchema = z.object({
  title: z.string().trim().min(1).max(255),
  description: z.string().trim().max(5000),
  closesAt: z.iso.datetime(),
  vendors: ZVendorsSchema,
});

export const ZInviteVendorsSchema = z.object({
  id: z.string(),
  vendors: ZVendorsSchema,
});

export const ZResendInviteSchema = z.object({
  id: z.string(),
  inviteId: z.string(),
});

export type CreateTenderInput = z.infer<typeof ZCreateTenderSchema>;
export type InviteVendorsInput = z.infer<typeof ZInviteVendorsSchema>;
export type ResendInviteInput = z.infer<typeof ZResendInviteSchema>;
export type VendorInput = z.infer<typeof ZVendorSchema>;
