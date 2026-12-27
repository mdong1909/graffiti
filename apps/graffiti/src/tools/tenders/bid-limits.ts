import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";

export const MAX_BID_MB = 70;
export const MAX_BID_BYTES = megabytesToBytes(MAX_BID_MB);
export const BID_PART_BYTES = megabytesToBytes(5);
export const PDF_MAGIC = "%PDF-";
