import { z } from "zod";

import { DocumentVisibility as DocumentVisibilityEnum } from "../records/enums.ts";

const ZDocumentVisibilitySchema = z.nativeEnum(DocumentVisibilityEnum);
export const DocumentVisibility = ZDocumentVisibilitySchema.enum;
export type TDocumentVisibility = z.infer<typeof ZDocumentVisibilitySchema>;
