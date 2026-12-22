import { DocumentVisibility as DocumentVisibilityEnum } from "@graffiti/db/enums";
import { z } from "zod";

const ZDocumentVisibilitySchema = z.nativeEnum(DocumentVisibilityEnum);
export const DocumentVisibility = ZDocumentVisibilitySchema.enum;
export type TDocumentVisibility = z.infer<typeof ZDocumentVisibilitySchema>;
