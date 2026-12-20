import type { insertFieldInPDFV2 } from '@graffiti/lib/server-only/pdf/insert-field-in-pdf-v2';
import type { assertRecipientFieldsComplete } from '@graffiti/lib/utils/signing-items';

type PdfFields = Parameters<typeof insertFieldInPDFV2>[0]['fields'];
type SigningItemFields = Parameters<typeof assertRecipientFieldsComplete>[0]['fields'];

// The pdf and signing-item helpers still type fields as Prisma rows, whose positions are Decimals.
// Drizzle rows carry the same values as strings, which those helpers read through Number().
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const asPdfFields = (fields: unknown) => fields as PdfFields;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const asSigningItemFields = (fields: unknown) => fields as SigningItemFields;
