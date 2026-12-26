import { MAX_VENDORS, ZVendorSchema } from "./schema";
import type { VendorInput } from "./schema";

/** What the server would refuse that the fields can't say themselves, or null. */
export const findVendorProblem = (vendors: ReadonlyArray<VendorInput>) => {
  if (vendors.length > MAX_VENDORS) {
    return `Up to ${MAX_VENDORS} vendors can be invited at a time.`;
  }

  if (vendors.some(({ name }) => name.trim() === "")) {
    return "Every vendor needs a company name.";
  }

  // The browser takes an address the server doesn't, such as one ending in ".c".
  const wrong = vendors.find(({ email }) => !ZVendorSchema.shape.email.safeParse(email).success);

  if (wrong) {
    return `Check ${wrong.name.trim()}’s email. “${wrong.email}” isn’t a valid address.`;
  }

  const emails = new Set(vendors.map(({ email }) => email.trim().toLowerCase()));

  return emails.size === vendors.length ? null : "Two vendors have the same email.";
};
