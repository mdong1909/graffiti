import { MAX_MAP_FILE_LENGTH, ZMarkerSchema } from "@graffiti/shared/estate-map/map-file.ts";
import { isGeneratedDatabaseId } from "@graffiti/shared/id.ts";
import { z } from "zod";

export const ZImportMapInputSchema = z.object({
  /** The map file's text. */
  file: z.string().max(MAX_MAP_FILE_LENGTH),
});

export const ZMapPinInputSchema = ZMarkerSchema.omit({
  equipmentId: true,
}).extend({
  // The browser makes it, so sending the same new pin twice can't add two.
  id: z.string().refine((id) => isGeneratedDatabaseId("map_pin", id)),
  kind: z.enum(["note", "camera"]),
});

export const ZRemoveMapPinInputSchema = z.object({
  id: z.string(),
});

export type MapPinInput = z.infer<typeof ZMapPinInputSchema>;
