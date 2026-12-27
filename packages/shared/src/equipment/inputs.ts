import { z } from "zod";

import { isEquipmentIcon } from "./icons.ts";
import type { EquipmentIconName } from "./icons.ts";

/** The most that can be added at once, and the most a tile can count. */
export const MAX_ITEMS_AT_ONCE = 200;
export const MAX_COUNT = 9999;

export const ZShortTextSchema = z.string().trim().max(255);

const ZNameSchema = ZShortTextSchema.min(1, { message: "Give it a name" });

export const ZItemInputSchema = z.object({
  name: ZNameSchema,
  location: ZShortTextSchema,
  serialNumber: ZShortTextSchema,
});

const ZItemsInputSchema = z.array(ZItemInputSchema).max(MAX_ITEMS_AT_ONCE);

export const ZEquipmentDetailsSchema = z.object({
  name: ZNameSchema,
  icon: z.custom<EquipmentIconName>((name) => typeof name === "string" && isEquipmentIcon(name)),
  location: ZShortTextSchema,
  /** They take the place of the ones there. */
  categoryIds: z.array(z.string()).max(50),
  /** By name, made if there is none yet. Null when it isn't known. */
  vendor: ZShortTextSchema.min(1).nullable(),
  model: ZShortTextSchema,
  notes: z.string().trim().max(2000),
});

export const ZCountSchema = z.number().int().min(1).max(MAX_COUNT);

export const ZCreateEquipmentInputSchema = ZEquipmentDetailsSchema.extend({
  /** How many, when nobody tells them apart. Null when `items` lists them. */
  count: ZCountSchema.nullable(),
  /** A single thing is one item. */
  items: ZItemsInputSchema,
}).refine(({ count, items }) => (count === null) === items.length > 0, {
  message: "Say how many there are or list them, not both",
});

export const ZUpdateEquipmentInputSchema = ZEquipmentDetailsSchema.extend({
  id: z.string(),
  /** Only for ones that nobody tells apart. */
  count: ZCountSchema.optional(),
  /** Only for a single thing. */
  serialNumber: ZShortTextSchema.optional(),
});

export const ZAddItemsInputSchema = z.object({
  id: z.string(),
  items: ZItemsInputSchema.min(1),
});

export const ZUpdateItemInputSchema = ZItemInputSchema.extend({
  id: z.string(),
  itemId: z.string(),
});

export const ZReplaceUnitInputSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  serialNumber: ZShortTextSchema,
  replacedOn: z.iso.date({ message: "Pick a day" }),
});

export const ZSetRetiredInputSchema = z.object({
  id: z.string(),
  /** Null for the whole tile. */
  itemId: z.string().nullable(),
  isRetired: z.boolean(),
});

export const ZLinkFileInputSchema = z
  .object({
    id: z.string(),
    /** Null when it covers the whole tile. */
    itemId: z.string().nullable(),
    /** Only about what is there now, so it stays with it once that's replaced. */
    isOnlyThisUnit: z.boolean(),
    fileId: z.string(),
  })
  .refine(({ itemId, isOnlyThisUnit }) => itemId !== null || !isOnlyThisUnit, {
    message: "Say which one it is about",
  });

export const ZUnlinkFileInputSchema = z.object({
  id: z.string(),
  /** The link's id, not the file's. */
  linkId: z.string(),
});

export type ItemInput = z.infer<typeof ZItemInputSchema>;
export type CreateEquipmentInput = z.infer<typeof ZCreateEquipmentInputSchema>;
export type UpdateEquipmentInput = z.infer<typeof ZUpdateEquipmentInputSchema>;
export type AddItemsInput = z.infer<typeof ZAddItemsInputSchema>;
export type UpdateItemInput = z.infer<typeof ZUpdateItemInputSchema>;
export type ReplaceUnitInput = z.infer<typeof ZReplaceUnitInputSchema>;
export type SetRetiredInput = z.infer<typeof ZSetRetiredInputSchema>;
export type LinkFileInput = z.infer<typeof ZLinkFileInputSchema>;
export type UnlinkFileInput = z.infer<typeof ZUnlinkFileInputSchema>;
